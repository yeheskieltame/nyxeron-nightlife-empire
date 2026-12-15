/* NYXERON venue renderer, v1.0: three.js.
   One building for all three clubs: venue.glb and the people (MPFB bodies + wardrobe) come from nyxeron-mobile
   (public/models/mobile). Reads sim state, never mutates it.
   - The venue is unlit: Blender baked the room light into vertex colour (stored as light / 4). Emissive parts glow
     through bloom. The LED floor and the beams are shaders driven by the music clock.
   - Coordinates: venue.gd uses Blender (x, y); here that is (x, 0, -y). Stage north (z = -41), door south-east.
   - People walk the aisle graph from venue.gd. A 2D overlay draws what must stay readable and clickable (drink
     bubbles, fight rings, pins, tags, zone labels); its hit zones feed main.ts. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DATA } from './sim.ts';
import type { BarOrder, ClubId, DrinkId, Guard, Guest, Sale, SegId, TalentId } from './sim.ts';
import { WARDROBE, HAIR_COLORS } from './look.ts';
import type { CharLook, PinAt, Upgrades, ZoneId } from './look.ts';

export interface Pin { id: number; at?: PinAt; gx?: number; gy?: number; z?: number; color: string }
export interface Hit { type: 'fight' | 'pin' | 'serve'; guestId?: number; alertId?: number; x: number; y: number; r: number }
export interface VenueOpts {
  time: number; live?: boolean; dj?: TalentId | null; djGenre?: string | null; labels?: boolean;
  staff?: { bartenders: number; security: number }; guests?: Guest[]; queue?: number; pins?: Pin[];
  bar?: BarOrder[]; sales?: Sale[]; happy?: boolean; zoom?: number; dx?: number; dy?: number;
  club?: { id: ClubId; name: string; neon: string }; guards?: Guard[]; beat?: { pos: number }; energy?: number; ai?: boolean; touch?: boolean;
  /** The player's avatar. It walks to a free spot in `zone` (null: stands by the bar aisle). */
  ceo?: { look: CharLook; zone: ZoneId | null; name?: string };
  /** 'ceo': character-creator camera, close orbit around the avatar (drag rotates). */
  focus?: 'ceo';
  /** Game speed multiplier (1, 2, 3). Guests walk faster with it; the CEO always arrives in about 1.5-2.5 s. Default 1. */
  pace?: number;
  /** Locked areas render dark behind a velvet rope; lights=false keeps only dim static beams. */
  upgrades?: Upgrades;
  /** Night: subtle floor labels so the player knows where to click. */
  zones?: boolean;
}

export const DRINKCOL: Record<DrinkId, string> = { beer: '#ffc24b', vodka: '#bfe9ff', whisky: '#c9813a', cocktail: '#ff6fae', soft: '#46d69a' };
/** One colour per music genre, used everywhere: guest shirts, crowd taste bar, DJ posters, promo chips. */
export const GENRE: Record<string, string> = { 'Hip-hop': '#ff7a45', House: '#4cc9f0', EDM: '#f25cc1', Techno: '#9b7bff' };
const lk = (body: CharLook['body'], hair: string, hairColor: string, top: string, topTint: string, bottom: string, shoes: string, acc: string[] = []): CharLook => ({ body, hair, hairColor, top, topTint, bottom, shoes, acc });
export const DJLOOK: Record<TalentId, { skin: string; hair: string; shirt: string; look: CharLook }> = {
  kalu: { skin: '#8d5a3b', hair: '#1c1c1c', shirt: GENRE['Hip-hop'], look: lk('male', 'afro', '#1c1c1c', 'tee', '#1d1d22', 'jeans', 'sneakers', ['necklace_chain', 'watch_gold']) },
  mira: { skin: '#e2b48f', hair: '#2b1a12', shirt: GENRE.House, look: lk('female', 'ponytail', '#2b1a12', 'camisole', GENRE.House, 'jeans', 'boots', ['earrings_hoops']) },
  rhea: { skin: '#f0c7a5', hair: '#f25cc1', shirt: GENRE.EDM, look: lk('female', 'long', '#f25cc1', 'dress', '#1d1d22', '', 'boots', ['glasses_frames']) },
  orion: { skin: '#c58c63', hair: '#111', shirt: GENRE.Techno, look: lk('male', 'crop', '#111111', 'shirt', '#1d1d22', 'trousers', 'boots', ['glasses_frames', 'watch_gold']) },
};
const GENRECOL: Record<string, string[]> = { 'Hip-hop': [GENRE['Hip-hop'], '#ffc24b', '#ff4f64'], House: [GENRE.House, '#9b7bff', '#3b6cff'], EDM: [GENRE.EDM, '#4cc9f0', '#9b7bff'], Techno: [GENRE.Techno, '#f3effa', '#3b6cff'] };
const SEGCOL: Record<SegId, string> = { locals: GENRE['Hip-hop'], genz: GENRE.EDM, urban: GENRE.House, community: GENRE.Techno, premium: '#e8eef2' };
const GUARD_TAG: Record<string, string> = { door: 'DOOR · ID', patrol: 'PATROL', respond: 'RESPOND', calm: 'CALM', return: 'RETURN' };
const AI_COL: Record<string, string> = { respond: '#ff5f6d', calm: '#f6c66b', return: '#6cc4ff', door: '#b7abd9', patrol: '#5fdca3' };
const PINK = '#f95a99';

function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }
const pick = <T,>(a: readonly T[], r: number) => a[Math.floor(r * a.length) % a.length];
/** Blender (x, y) on the floor -> three.js. */
const B = (x: number, y: number, h = 0) => new THREE.Vector3(x, h, -y);

// ---------------------------------------------------------------- venue layout (venue.gd, Blender x, y)
const NODES: Record<string, [number, number]> = {
  door: [16.0, 1.2], se: [16.4, 4.9], s: [11.15, 4.9], sw: [6.0, 4.9], w: [6.0, 11.5], nw: [6.0, 17.7], n: [11.15, 17.7], ne: [16.4, 17.7],
  e: [16.4, 11.5], e_up: [16.4, 29.6], w_up: [6.0, 29.6], mid_up: [11.1, 29.6], rope_e: [18.75, 30.6], stage_e: [18.85, 33.8], floor_e: [17.3, 33.8],
  floor_c: [11.9, 32.3], floor_w: [7.0, 32.3],
};
const EDGES = [['door', 'se'], ['se', 's'], ['s', 'sw'], ['sw', 'w'], ['w', 'nw'], ['nw', 'n'], ['n', 'ne'], ['ne', 'e'], ['e', 'se'], ['ne', 'e_up'], ['nw', 'w_up'],
  ['w_up', 'mid_up'], ['mid_up', 'e_up'], ['e_up', 'rope_e'], ['rope_e', 'stage_e'], ['stage_e', 'floor_e'], ['floor_e', 'floor_c'], ['floor_c', 'floor_w']];
const NV: Record<string, THREE.Vector3> = Object.fromEntries(Object.entries(NODES).map(([k, [x, y]]) => [k, B(x, y)]));
const ADJ: Record<string, string[]> = {};
for (const [a, b] of EDGES) { (ADJ[a] ||= []).push(b); (ADJ[b] ||= []).push(a); }
/** Guard patrol loops: around the island bar, and around the lounge up to the dance floor. */
const LOOPS = [['se', 's', 'sw', 'w', 'nw', 'n', 'ne', 'e'], ['nw', 'w_up', 'mid_up', 'e_up', 'ne', 'n']];

interface Spot { p: THREE.Vector3; face: number }
const sp = (x: number, y: number, deg: number): Spot => ({ p: B(x, y), face: deg * Math.PI / 180 });
const BAR1: [number, number, number][] = [[9.0, 18.7, 0], [10.4, 18.7, 0], [11.9, 18.7, 0], [13.3, 18.7, 0], [8.8, 4.45, 180], [10.3, 4.45, 180], [12.0, 4.45, 180], [13.5, 4.45, 180],
  [5.7, 8.6, 90], [5.7, 10.4, 90], [5.7, 12.6, 90], [5.7, 14.4, 90], [16.6, 8.6, -90], [16.6, 10.4, -90], [16.6, 12.6, -90], [16.6, 14.4, -90]];
const SPOTS: Record<string, Spot[]> = {
  // guests at the bar stand behind the stools; a second row 0.8 m further out (not north: the lounge sofas start there)
  bar: [...BAR1.map(([x, y, d]) => sp(x, y, d)), ...BAR1.filter(b => b[2] !== 0).map(([x, y, d]) => sp(x + (d === 90 ? -.8 : d === -90 ? .8 : 0), y + (d === 180 ? -.8 : 0), d))],
  lounge: [[11.1, 21.0, 0], [11.1, 24.7, 0], [11.1, 28.4, 0], [8.0, 21.3, 30], [14.2, 21.3, -30], [8.0, 25.0, 30], [14.2, 25.0, -30], [3.0, 3.5, 0], [6.3, 3.5, 0], [9.7, 3.5, 0],
    [4.0, 8.0, -90], [18.3, 20.7, 90], [18.3, 24.6, 90], [18.3, 28.5, 90]].map(([x, y, d]) => sp(x, y, d)),
  vip: [[4.5, 16.8, -90], [4.5, 20.8, -90], [4.5, 24.8, -90], [4.5, 28.8, -90], [18.6, 15.9, 90]].map(([x, y, d]) => sp(x, y, d)),
  dance: [],
};
// dance grid on the LED floor (x 5.6..18.2, y 30.3..34.5), clear of the DJ booth notch, facing the stage
for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) {
  const x = 6.5 + i * .97 + (j % 2) * .45, y = 30.95 + j * .85;
  if (x > 17.6 || (y > 32.6 && x > 9.8 && x < 14.0)) continue;
  SPOTS.dance.push({ p: B(x + (hash(i * 7 + j) - .5) * .25, y + (hash(i + j * 13) - .5) * .2, .03), face: Math.PI + (hash(i * 3 + j * 5) - .5) * .7 });
}
/** Behind the island bar, facing out to the guests. */
const BARTEND: Spot[] = [sp(8.87, 9.8, -90), sp(13.43, 12.9, 90), sp(10.2, 7.62, 0), sp(12.2, 16.0, 180), sp(8.87, 13.6, -90), sp(13.43, 9.6, 90)];
/** The CEO's own place in every zone, never claimed by guests (a full zone must not send the avatar elsewhere). */
const CEO_SPOT: Record<ZoneId, Spot> = { bar: sp(11.8, 7.62, 0), door: sp(14.6, 2.3, 30), dance: sp(11.9, 30.35, 180), lounge: sp(11.1, 22.9, 0), vip: sp(4.4, 22.8, -90) };
const DJ_SPOT = sp(11.9, 35.25, 0); DJ_SPOT.p.y = 1.4;
const DOOR_GUARD = sp(17.3, 2.1, -20);
const FOCUS_SPOT = sp(11.9, 32.4, 0); FOCUS_SPOT.p.y = .03; // on the LED floor facing south: DJ booth and stage glow behind
/** Zone rectangles (Blender x0, y0, x1, y1) for clicks, labels and the locked darkening. */
const ZRECT: Record<ZoneId, [number, number, number, number][]> = {
  dance: [[5.4, 29.9, 18.6, 40.5]],
  bar: [[4.9, 3.7, 17.4, 19.3]],
  vip: [[0, 14.2, 5.2, 31.6], [18.6, 14.3, 22, 17.6]],
  lounge: [[6.8, 19.3, 15.4, 29.8], [17.5, 17.6, 22, 30.2], [0, 0, 10.6, 9.4]],
  door: [[12.5, 0, 19.5, 3.7]],
};
const ZLABEL: Record<ZoneId, [number, number, string]> = { dance: [11.9, 31.0, 'DANCE FLOOR'], bar: [11.15, 5.3, 'BAR'], vip: [2.6, 22.8, 'VIP'], lounge: [11.1, 26.6, 'LOUNGE'], door: [16.0, 2.2, 'DOOR'] };
const ROPES: Record<'lounge' | 'vip', [number, number, number, number][]> = {
  lounge: [[7.2, 19.5, 15.1, 19.5], [17.7, 18.0, 17.7, 29.8], [0.5, 9.3, 10.3, 9.3]],
  vip: [[5.3, 15.0, 5.3, 30.8], [18.7, 14.6, 18.7, 17.4]],
};
const PIN_AT: Record<PinAt, THREE.Vector3> = { bar: B(11.15, 11.6, 3.6), door: B(16.0, 1.4, 2.9), office: B(20.4, 38.6, 3.2) };

function nearest(p: THREE.Vector3, keys = Object.keys(NV)) { let best = keys[0], bd = Infinity; for (const k of keys) { const d = NV[k].distanceToSquared(p); if (d < bd) { bd = d; best = k; } } return best; }
function nodePath(a: string, b: string): string[] {
  const dist: Record<string, number> = { [a]: 0 }, prev: Record<string, string> = {}, open = new Set([a]);
  while (open.size) {
    let u = ''; for (const k of open) if (!u || dist[k] < dist[u]) u = k;
    open.delete(u); if (u === b) break;
    for (const v of ADJ[u]) { const d = dist[u] + NV[u].distanceTo(NV[v]); if (d < (dist[v] ?? Infinity)) { dist[v] = d; prev[v] = u; open.add(v); } }
  }
  const out = [b]; while (out[0] !== a && prev[out[0]]) out.unshift(prev[out[0]]);
  return out;
}
/** Points to walk through from `from` to `to`: along the aisles, then straight to the target (venue.gd route()). */
function route(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
  const pts = nodePath(nearest(from), nearest(to)).map(k => NV[k].clone());
  if (pts.length >= 2 && from.distanceTo(pts[1]) < from.distanceTo(pts[0]) + .5) pts.shift();
  if (pts.length >= 2 && to.distanceTo(pts[pts.length - 2]) < pts[pts.length - 1].distanceTo(pts[pts.length - 2])) pts.pop();
  pts.push(to.clone()); return pts;
}
const inRect = (p: THREE.Vector3, r: number[]) => p.x >= r[0] && p.x <= r[2] && -p.z >= r[1] && -p.z <= r[3];

// ---------------------------------------------------------------- module state
let R: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene, camera: THREE.PerspectiveCamera, composer: EffectComposer, bloom: UnrealBloomPass;
let ov: HTMLCanvasElement, ox: CanvasRenderingContext2D, canvasEl: HTMLCanvasElement;
let hemi: THREE.HemisphereLight, key: THREE.DirectionalLight, rim: THREE.DirectionalLight, dof: BokehPass, barLamp: THREE.PointLight, stageWash: THREE.PointLight;
const spots: THREE.SpotLight[] = [];
let venue: THREE.Group | null = null, ledFloor: THREE.ShaderMaterial | null = null;
const beams: { m: THREE.Mesh; u: Record<string, THREE.IUniform> }[] = [];
const accent: { mat: THREE.Material; base: THREE.Color; kind: 'neon' | 'pal0' | 'pal1' | 'keep' }[] = [];
let signMesh: THREE.Mesh | null = null, signKey = '', hazeMat: THREE.MeshBasicMaterial;
const hazes: THREE.Mesh[] = [];
let ropes: Record<'lounge' | 'vip', THREE.Group> | null = null;
let blobs: THREE.InstancedMesh;
let lastT = 0, frame = 0, warmUntil = 0;
/** Shared uniforms of every venue material. */
const VU = {
  uLight: { value: 1 }, uAdd: { value: 0 }, uEmiK: { value: 1 }, uCut: { value: 99 },
  uLock: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, -1, -1)) }, uLockK: { value: [0, 0, 0, 0, 0] }, uMute: { value: 0 },
  uClipA: { value: new THREE.Vector3() }, uClipB: { value: new THREE.Vector3() }, uClipR: { value: 0 },
};

export let hits: Hit[] = [];
/** QA hook (tools/shots): window.__nyxRender.force merges extra opts, .view is the player camera. */
const dbg: { force: Partial<VenueOpts> | null; view?: unknown } = ((globalThis as Record<string, unknown>).__nyxRender ||= { force: null }) as { force: Partial<VenueOpts> | null };
let floaters: { wx: THREE.Vector3; text: string; color: string; born: number; big?: boolean }[] = [];
const seenSales = new Set<string>();

// ---------------------------------------------------------------- assets
const BASE = import.meta.env.BASE_URL + 'models/mobile/';
const loader = new GLTFLoader();
interface CatItem { full_body: boolean; hide: [number, number]; lift: number; scalp?: number }
let catalog: { items: Record<string, Record<string, Record<string, CatItem>>> } | null = null;
const glbs = new Map<string, GLTF | null>(), failed = new Set<string>();
function glb(path: string): GLTF | null {
  if (!glbs.has(path)) {
    glbs.set(path, null);
    loader.loadAsync(BASE + path + '.glb').then(g => glbs.set(path, g)).catch(e => { failed.add(path); console.warn(path, e); });
  }
  return glbs.get(path)!;
}
/** 'top_mini_dress' -> catalog entry of slot 'top', id 'mini_dress'. */
function entry(body: string, file: string): CatItem | undefined { const i = file.indexOf('_'); return catalog?.items[body]?.[file.slice(0, i)]?.[file.slice(i + 1)]; }
function lookFiles(l: CharLook): string[] {
  const out: string[] = [];
  if (l.hair) out.push('hair_' + l.hair);
  if (l.top) out.push('top_' + l.top);
  if (l.bottom && !entry(l.body, 'top_' + l.top)?.full_body) out.push('bottom_' + l.bottom);
  if (l.shoes) out.push('shoes_' + l.shoes);
  out.push(...l.acc);
  return out.filter(f => entry(l.body, f) && !failed.has(`${l.body}/${f}`));
}
function preloadWardrobe() {
  for (const b of ['female', 'male'] as const) {
    glb(b + '/body'); const W = WARDROBE[b];
    for (const s of ['hair', 'top', 'bottom', 'shoes'] as const) for (const id of W[s]) glb(`${b}/${s}_${id}`);
    for (const a of W.acc) glb(`${b}/${a}`);
  }
}

// ---------------------------------------------------------------- characters
interface Char { root: THREE.Group; mixer: THREE.AnimationMixer; acts: Map<string, THREE.AnimationAction>; cur: string; skel: THREE.Skeleton; acc: number }
const SPHERE = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.25);
const bodyMats = new Map<string, THREE.Material>(), itemMats = new Map<string, THREE.Material>();
type Uni = Record<string, THREE.IUniform>;
function bodyHook(s: THREE.WebGLProgramParametersWithUniforms, u: Uni) {
  Object.assign(s.uniforms, u);
  s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 aCode; uniform int uLo; uniform int uHi; varying float vFlag;\nvoid main() {')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      int code = int(aCode.x + .5), region = code - (code / 64) * 64; vFlag = float(code / 64);
      int bit = region < 31 ? (uLo >> region) & 1 : (uHi >> (region - 31)) & 1;
      if (bit == 1) transformed = vec3(0.);`);
  s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uHair; uniform float uScalp; varying float vFlag;\nvoid main() {')
    .replace('#include <map_fragment>', `#include <map_fragment>
      if (vFlag > .5 && vFlag < 1.5) diffuseColor.rgb *= uHair * 1.25; else if (vFlag > 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, uHair * .8, uScalp);`);
}
/** Skin + eyes + brows in one atlas. Regions under clothes collapse (catalog 'hide' bits), brows and scalp take the hair colour. */
function bodyMat(src: THREE.MeshStandardMaterial, lo: number, hi: number, hair: string, scalp: number) {
  const k = `${src.uuid}|${lo}|${hi}|${hair}|${scalp}`; let m = bodyMats.get(k);
  if (!m) {
    const c = src.clone(), u: Uni = { uLo: { value: lo }, uHi: { value: hi }, uHair: { value: new THREE.Color(hair) }, uScalp: { value: scalp } };
    c.onBeforeCompile = s => bodyHook(s, u); c.customProgramCacheKey = () => 'nyx-body';
    bodyMats.set(k, m = c);
  }
  return m;
}
/** Wardrobe material, optionally tinted. Tops are pushed out along their normals so the bust never pokes through. */
function itemMat(src: THREE.MeshStandardMaterial, tint: string, push = 0) {
  if (!tint && !push) return src;
  const k = `${src.uuid}|${tint}|${push}`; let m = itemMats.get(k);
  if (!m) {
    const c = src.clone(); if (tint) c.color.set(tint);
    if (push) { c.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normal * ${push.toFixed(4)};`); }; c.customProgramCacheKey = () => 'nyx-push' + push; }
    itemMats.set(k, m = c);
  }
  return m;
}
/** Crowd shirt tints never in the skin hue band, or a tee reads as a bare torso from the iso camera. */
function fabric(hex: string) {
  const c = new THREE.Color(hex), hsl = { h: 0, s: 0, l: 0 }, S = THREE.SRGBColorSpace; c.getHSL(hsl, S);
  if ((hsl.h < .13 || hsl.h > .97) && hsl.l > .3) c.setHSL(hsl.h < .5 ? .01 : hsl.h, Math.max(.8, hsl.s), .32, S); // skin-like oranges -> deep brick red
  return '#' + c.getHexString();
}
const PUSH = { female: .006, male: .004 };
const ARMBAND = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb547').multiplyScalar(2.2) });
const ARMBAND_GEO = new THREE.CylinderGeometry(.068, .068, .07, 14, 1, true);
/** Body + wardrobe items skinned to one skeleton. Null until every file has loaded. */
function dress(l: CharLook, armband = false): Char | null {
  if (!catalog) return null;
  const body = glb(l.body + '/body'), files = lookFiles(l), items = files.map(f => glb(`${l.body}/${f}`));
  if (!body || items.some(g => !g)) return null;
  const model = SkeletonUtils.clone(body.scene) as THREE.Group;
  let bm: THREE.SkinnedMesh | null = null;
  model.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) bm = o as THREE.SkinnedMesh; });
  if (!bm) return null;
  const bodyMesh = bm as THREE.SkinnedMesh, geo = bodyMesh.geometry;
  if (!geo.getAttribute('aCode') && geo.getAttribute('uv1')) geo.setAttribute('aCode', geo.getAttribute('uv1'));
  let lo = 0, hi = 0, lift = 0, scalp = 0;
  files.forEach((f, i) => {
    const e = entry(l.body, f)!; lo |= e.hide?.[0] ?? 0; hi |= e.hide?.[1] ?? 0; lift = Math.max(lift, e.lift || 0); if (f.startsWith('hair_')) scalp = e.scalp ?? 0;
    items[i]!.scene.traverse(o => {
      const src = o as THREE.SkinnedMesh; if (!src.isSkinnedMesh) return;
      const sm = src.material as THREE.MeshStandardMaterial, top = f.startsWith('top_'), tint = f.startsWith('hair_') ? l.hairColor : top ? l.topTint : '';
      const m = new THREE.SkinnedMesh(src.geometry, itemMat(sm, tint, top ? PUSH[l.body] : 0));
      m.bind(bodyMesh.skeleton, src.bindMatrix); m.boundingSphere = SPHERE; bodyMesh.parent!.add(m);
    });
  });
  bodyMesh.material = bodyMat(bodyMesh.material as THREE.MeshStandardMaterial, lo, hi, l.hairColor, scalp);
  bodyMesh.boundingSphere = SPHERE;
  model.position.y = lift;
  if (armband) { const arm = model.getObjectByName('LeftUpperArm'); if (arm) { const b = new THREE.Mesh(ARMBAND_GEO, ARMBAND); b.position.y = .13; arm.add(b); } }
  const root = new THREE.Group(); root.add(model);
  const mixer = new THREE.AnimationMixer(model), acts = new Map<string, THREE.AnimationAction>();
  for (const c of body.animations) acts.set(c.name, mixer.clipAction(c));
  scene.add(root);
  return { root, mixer, acts, cur: '', skel: bodyMesh.skeleton, acc: 0 };
}
function dropChar(c: Char | null) { if (!c) return; scene.remove(c.root); c.mixer.stopAllAction(); c.skel.dispose(); }
/** Dance1/Cheer are 4 beats, Dance2 8 beats: their time comes from the music clock so the crowd moves on the beat. */
const BEATS: Record<string, number> = { Dance1: 4, Dance2: 8, Cheer: 4 };
function play(c: Char, name: string, rate: number, bp: number | null, off: number) {
  const next = c.acts.get(name) || c.acts.get('Idle'); if (!next) return;
  if (c.cur !== name) {
    const prev = c.acts.get(c.cur);
    next.reset(); next.play(); if (prev && prev !== next) next.crossFadeFrom(prev, .3, false);
    c.cur = name;
  }
  const beats = BEATS[name];
  if (bp != null && beats) { next.timeScale = 0; next.time = (((bp + off) / beats) % 1 + 1) % 1 * next.getClip().duration; }
  else next.timeScale = rate;
}

// ---------------------------------------------------------------- movers: anyone who walks the venue
interface Mover {
  key: string; ch: Char | null; look: CharLook; lookKey: string; armband: boolean;
  pos: THREE.Vector3; yaw: number; path: THREE.Vector3[]; face: number; zone: string; spot: string;
  leaving: boolean; seen: number; since: number; speed: number; moving: boolean; idx: number;
}
const movers = new Map<string, Mover>();
const taken = new Map<string, string>();
let moverIdx = 0;
function mover(key: string, look: CharLook, at: THREE.Vector3, armband = false): Mover {
  let m = movers.get(key);
  const lkk = JSON.stringify(look);
  if (!m) { m = { key, ch: null, look, lookKey: lkk, armband, pos: at.clone(), yaw: 0, path: [], face: 0, zone: '', spot: '', leaving: false, seen: frame, since: -1e9, speed: 1.8, moving: false, idx: moverIdx++ }; movers.set(key, m); }
  if (m.lookKey !== lkk) { m.look = look; m.lookKey = lkk; const c = dress(look, armband); if (c) { dropChar(m.ch); m.ch = c; } else m.lookKey = ''; }
  if (!m.ch) m.ch = dress(m.look, m.armband);
  m.seen = frame; return m;
}
function freeSpot(m: Mover) { if (m.spot && taken.get(m.spot) === m.key) taken.delete(m.spot); m.spot = ''; }
/** Claim a free spot in `zone`, starting at a seeded index so each guest has a favourite place. */
function claim(m: Mover, zone: string, seed: number): Spot | null {
  const list = SPOTS[zone]; if (!list?.length) return null;
  const n = list.length, s0 = Math.floor(seed * n);
  for (let k = 0; k < n; k++) {
    const i = zone === 'bar' && k < n ? (s0 + k) % n : (s0 + k) % n, id = zone + i;
    if (taken.has(id) && taken.get(id) !== m.key) continue;
    freeSpot(m); taken.set(id, m.key); m.spot = id; return list[i];
  }
  return null;
}
function goTo(m: Mover, to: THREE.Vector3, face: number, instant = false) {
  m.face = face;
  if (instant) { m.pos.copy(to); m.path = []; m.yaw = face; return; }
  if (m.pos.distanceTo(to) < .05) { m.path = []; return; }
  m.path = route(m.pos, to); lane(m, m.path);
}
/** Each walker keeps its own lane (up to 0.45 m off the aisle line) so a group never walks inside one another. */
function lane(m: Mover, pts: THREE.Vector3[]) { for (let i = 0; i < pts.length - 1; i++) { pts[i].x += (hash(m.idx * 7 + 1) - .5) * .7; pts[i].z += (hash(m.idx * 13 + 5) - .5) * .7; } return pts; }
/** Walk along the path, turn, and pick the clip. */
/** Push a mover away along (ux, uz); a walker only steps aside, never backward, so a queue cannot jam. */
function nudge(m: Mover, ux: number, uz: number, k: number) {
  if (!k) return;
  if (m.moving && m.path.length) {
    const tx = m.path[0].x - m.pos.x, tz = m.path[0].z - m.pos.z, tl = Math.hypot(tx, tz) || 1, fx = tx / tl, fz = tz / tl, along = ux * fx + uz * fz;
    ux -= along * fx; uz -= along * fz; let l = Math.hypot(ux, uz);
    if (l < .3) { const sgn = m.idx % 2 ? 1 : -1; ux = -fz * sgn; uz = fx * sgn; l = 1; }
    ux /= l; uz /= l;
  }
  m.pos.x += ux * k; m.pos.z += uz * k;
}
function step(m: Mover, dt: number) {
  m.moving = false;
  while (m.path.length) {
    const to = m.path[0], dx = to.x - m.pos.x, dz = to.z - m.pos.z, d = Math.hypot(dx, dz), st = m.speed * dt;
    if (d <= st) { m.pos.x = to.x; m.pos.z = to.z; m.path.shift(); if (!m.path.length) m.pos.y = to.y; continue; }
    m.pos.x += dx / d * st; m.pos.z += dz / d * st; m.pos.y = onLed(m.pos) ? .03 : 0; m.moving = true;
    const want = Math.atan2(dx, dz); m.yaw += Math.atan2(Math.sin(want - m.yaw), Math.cos(want - m.yaw)) * Math.min(1, dt * 10);
    break;
  }
  if (!m.moving) m.yaw += Math.atan2(Math.sin(m.face - m.yaw), Math.cos(m.face - m.yaw)) * Math.min(1, dt * 6);
}
const LED_BOX = [5.6, 30.3, 18.2, 34.5];
const onLed = (p: THREE.Vector3) => inRect(p, LED_BOX);

// ---------------------------------------------------------------- setup
function init(cv: HTMLCanvasElement) {
  canvasEl = cv;
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = 1.15;
  scene = new THREE.Scene(); scene.background = new THREE.Color('#040306');
  const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .25;
  camera = new THREE.PerspectiveCamera(30, 1, .3, 220);
  composer = new EffectComposer(R); composer.addPass(new RenderPass(scene, camera));
  dof = new BokehPass(scene, camera, { focus: 4.5, aperture: .0035, maxblur: .012 }); dof.enabled = false;
  const dofRender = dof.render.bind(dof); // beams and haze are see-through: keep them out of the depth map
  dof.render = (...a: Parameters<BokehPass['render']>) => { const v = [...beams.map(b => b.m), ...hazes].map(m => [m, m.visible] as const); v.forEach(([m]) => m.visible = false); dofRender(...a); v.forEach(([m, on]) => m.visible = on); };
  composer.addPass(dof);
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .7, .5, .9); composer.addPass(bloom); composer.addPass(new OutputPass());
  ov = document.createElement('canvas'); Object.assign(ov.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
  cv.after(ov); ox = ov.getContext('2d')!; bindControls(cv);
  (dbg as Record<string, unknown>).scene = scene; (dbg as Record<string, unknown>).camera = camera;
  // QA: material name under a screen point
  (dbg as Record<string, unknown>).pick = (x: number, y: number) => { ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, -(y / H) * 2 + 1), camera); return ray.intersectObject(scene, true).filter(h => ((h.object as THREE.Mesh).material as THREE.Material)?.name).slice(0, 3).map(h => `${(h.object as THREE.Mesh).material && ((h.object as THREE.Mesh).material as THREE.Material).name}@${h.point.toArray().map(v => v.toFixed(2))}`); };

  // lights touch only the people (the venue is unlit); fixed count so materials never recompile
  hemi = new THREE.HemisphereLight('#b9a6ff', '#2a1a24', 1.1); scene.add(hemi);
  key = new THREE.DirectionalLight('#fff1e6', 1.2); scene.add(key, key.target);
  rim = new THREE.DirectionalLight('#ff6fc8', 0); scene.add(rim, rim.target); // back light, focus view only
  barLamp = new THREE.PointLight('#ffc993', 40, 14, 1.5); barLamp.position.copy(B(11.15, 11.6, 3.6)); scene.add(barLamp);
  stageWash = new THREE.PointLight('#ff4fb4', 30, 16, 1.5); stageWash.position.copy(B(11.9, 36.5, 4)); scene.add(stageWash);
  for (const [x, y, h] of [[12.1, 32.2, 8.3], [9.7, 35.8, 6.9]]) { const s = new THREE.SpotLight('#ffffff', 0, 16, .42, .6, 1.2); s.position.copy(B(x, y, h)); s.target.position.copy(B(x, y)); scene.add(s, s.target); spots.push(s); }

  const blobTex = radialTex('rgba(255,255,255,.85)');
  blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(.95, .95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, color: 0x000000, opacity: .5 }), 96);
  blobs.count = 0; blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs);

  fetch(BASE + 'catalog.json').then(r => r.json()).then(c => { catalog = c; }).catch(e => console.warn('catalog', e));
  loader.loadAsync(BASE + 'venue.glb').then(g => { buildVenue(g); preloadWardrobe(); }).catch(e => console.warn('venue.glb', e));
  glb('female/body'); glb('male/body');
}
function radialTex(inner: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------- the building
function venueHook(s: THREE.WebGLProgramParametersWithUniforms, u: Uni) {
  Object.assign(s.uniforms, VU, u);
  s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vWp;\nvoid main() {')
    .replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vWp; uniform vec3 uEmi; uniform float uLight, uAdd, uEmiK, uCut, uMute, uClipR; uniform vec3 uClipA, uClipB; uniform vec4 uLock[5]; uniform float uLockK[5];
void main() { if (vWp.y > uCut) discard;
  if (uClipR > 0. && vWp.y > .06) { // focus view: nothing stands between the camera and the avatar (the floor stays)
    vec2 ab = uClipB.xz - uClipA.xz, ap = vWp.xz - uClipA.xz; float k = clamp(dot(ap, ab) / dot(ab, ab), 0., 1.);
    if (k < .88 && length(ap - ab * k) < uClipR) discard;
  }`)
    .replace('#include <color_fragment>', '#ifdef USE_COLOR\n diffuseColor.rgb *= vColor.rgb * 4. * uLight + uAdd;\n#endif')
    .replace('#include <opaque_fragment>', `outgoingLight += uEmi * uEmiK;
      float dark = 1.;
      for (int i = 0; i < 5; i++) { vec4 r = uLock[i]; if (vWp.x > r.x && vWp.x < r.z && -vWp.z > r.y && -vWp.z < r.w) dark = min(dark, 1. - uLockK[i]); }
      outgoingLight *= dark;
      // speaker stack LED rings (west x 6.3..7.2, east 16.9..17.5, front at y 37.6): off in the focus view
      if (uMute > .5 && -vWp.z > 37.3 && -vWp.z < 37.9 && vWp.y > 1.45 && ((vWp.x > 6. && vWp.x < 7.5) || (vWp.x > 16.6 && vWp.x < 17.8))) outgoingLight *= .04;
      #include <opaque_fragment>`);
}
const EMI_MAT = /^(Led|Screen|Tube|Neon|SignWarm|BulbWarm|AcrylicGlow|PosScreen|CoveAmber|AmberGlow|LampShade|BarPanel)/;
function buildVenue(g: GLTF) {
  venue = g.scene; scene.add(venue);
  const cache = new Map<THREE.Material, THREE.Material>(), box = new THREE.Box3(), tmp = new THREE.Box3();
  venue.traverse(o => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
    if (/^BEAM_/.test(o.name) || /^BEAM_/.test(o.parent?.name || '')) return;
    const src = mesh.material as THREE.MeshStandardMaterial;
    if (src.name === 'LedFloor') { mesh.geometry.computeBoundingBox(); tmp.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld); box.union(tmp); }
    let m = cache.get(src);
    if (!m) {
      if (src.name === 'LedFloor') m = ledFloor = ledFloorMat();
      else {
        const emi = src.emissive.clone().multiplyScalar(src.emissiveIntensity), u: Uni = { uEmi: { value: emi } };
        const b = new THREE.MeshBasicMaterial({ name: src.name, color: src.color, map: src.map, vertexColors: !src.emissiveMap, side: THREE.FrontSide });
        if (src.emissiveMap) { b.map = src.emissiveMap; b.color.copy(emi); u.uEmi.value = new THREE.Color(0); }
        b.onBeforeCompile = s => venueHook(s, u); b.customProgramCacheKey = () => 'nyx-venue';
        if (EMI_MAT.test(src.name) && !src.emissiveMap) {
          const kind = src.name === 'LedPink' ? 'neon' : src.name === 'LedViolet' ? 'pal1' : src.name === 'LedCyan' || src.name === 'LedBlue' ? 'pal0' : 'keep';
          accent.push({ mat: b, base: emi.clone(), kind }); b.userData.emi = u.uEmi;
        }
        m = b;
      }
      cache.set(src, m);
    }
    mesh.material = m; mesh.matrixAutoUpdate = false;
  });
  venue.updateMatrixWorld(true);
  if (ledFloor && !box.isEmpty()) {
    const w = box.max.x - box.min.x, d = box.max.z - box.min.z;
    ledFloor.uniforms.uBox.value.set(box.min.x, box.min.z, w, d); ledFloor.uniforms.uN.value.set(Math.round(w / .92), Math.round(d / .92));
    LED_BOX.splice(0, 4, box.min.x, -box.max.z, box.max.x, -box.min.z);
  }
  for (let i = 0; i < 12; i++) {
    const b = venue.getObjectByName('BEAM_' + i); if (!b) continue;
    let mesh: THREE.Mesh | null = null; b.traverse(o => { if ((o as THREE.Mesh).isMesh && !mesh) mesh = o as THREE.Mesh; });
    if (!mesh) continue;
    const mm = mesh as THREE.Mesh; mm.geometry.computeBoundingBox();
    const u = { uColor: { value: new THREE.Color('#ff2bd6') }, uStrength: { value: .09 }, uLen: { value: Math.max(1, -mm.geometry.boundingBox!.min.y) } };
    mm.material = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'uniform float uLen; varying float vAlong; varying vec3 vN; varying vec3 vV; void main(){ vAlong = clamp(-position.y / uLen, 0., 1.); vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uStrength; varying float vAlong; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); gl_FragColor = vec4(uColor * uStrength * edge * (1. - vAlong) * (1. - vAlong * .4), 1.); }',
    });
    mm.renderOrder = 2; beams.push({ m: b as THREE.Mesh, u });
  }
  // haze: two soft sheets over the dance floor, drifting
  const ht = hazeTexture(); hazeMat = new THREE.MeshBasicMaterial({ map: ht, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .0, color: '#ffffff' });
  for (const [h, s] of [[2.3, 1], [4.2, 1.4]] as const) { const p = new THREE.Mesh(new THREE.PlaneGeometry(16, 11), hazeMat); p.rotation.x = -Math.PI / 2; p.position.copy(B(11.9, 33.5, h)); p.scale.setScalar(s); p.renderOrder = 3; scene.add(p); hazes.push(p); }
  ropes = { lounge: ropeGroup(ROPES.lounge), vip: ropeGroup(ROPES.vip) };
}
function hazeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!;
  for (let i = 0; i < 60; i++) { const px = 40 + hash(i) * 176, py = 40 + hash(i + 50) * 176, r = 30 + hash(i + 90) * 60, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function ledFloorMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uBeat: { value: 0 }, uKick: { value: 0 }, uE: { value: .5 }, uOn: { value: 0 }, uPat: { value: 0 }, uLvl: { value: 1 },
      uC0: { value: new THREE.Color('#a855f7') }, uC1: { value: new THREE.Color('#ff2bd6') }, uC2: { value: new THREE.Color('#3b82ff') },
      uBox: { value: new THREE.Vector4(5.6, -34.5, 12.6, 4.2) }, uN: { value: new THREE.Vector2(14, 5) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT, uBeat, uKick, uE, uOn, uPat, uLvl; uniform vec3 uC0, uC1, uC2; uniform vec4 uBox; uniform vec2 uN; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 uv = (vW.xz - uBox.xy) / uBox.zw * uN, cell = floor(uv), f = fract(uv), cc = cell - (uN - 1.) * .5;
        float hh = h(cell), beat = floor(uBeat), k;
        vec3 c = hh < .34 ? uC0 : hh < .67 ? uC1 : uC2;
        if (uPat < .5) k = mod(floor(cell.x / 2.) + floor(cell.y / 2.) + beat, 2.);
        else if (uPat < 1.5) k = step(fract(length(cc * vec2(1., 1.6)) / 4. - uBeat * .25), .32);
        else if (uPat < 2.5) k = step(fract((cell.x + cell.y * 1.5) / 7. - uBeat * .25), .3);
        else k = step(.7, h(cell + beat * 1.7));
        float idle = .35 + .65 * pow(.5 + .5 * sin(uT * 1.6 + hh * 6.283), 2.);
        float lvl = mix(idle * .45, (k * (.55 + 1.4 * uKick) + .07) * (.55 + .9 * uE), uOn);
        float seam = smoothstep(0., .06, min(min(f.x, f.y), min(1. - f.x, 1. - f.y)));
        gl_FragColor = vec4(c * lvl * seam * uLvl, 1.);
        #include <colorspace_fragment>
      }`,
  });
}
function ropeGroup(lines: [number, number, number, number][]) {
  const g = new THREE.Group(), brass = new THREE.MeshStandardMaterial({ color: '#c9a45c', metalness: .9, roughness: .3 }), velvet = new THREE.MeshStandardMaterial({ color: '#7a1238', roughness: .7 });
  const post = new THREE.CylinderGeometry(.035, .05, .95, 10), foot = new THREE.CylinderGeometry(.16, .18, .04, 16), knob = new THREE.SphereGeometry(.06, 10, 8);
  for (const [x0, y0, x1, y1] of lines) {
    const a = B(x0, y0), b = B(x1, y1), n = Math.max(1, Math.round(a.distanceTo(b) / 2.4)), pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n); pts.push(p);
      const m = new THREE.Mesh(post, brass); m.position.copy(p).setY(.475); g.add(m);
      const f = new THREE.Mesh(foot, brass); f.position.copy(p).setY(.02); g.add(f);
      const k = new THREE.Mesh(knob, brass); k.position.copy(p).setY(.97); g.add(k);
    }
    for (let i = 0; i < n; i++) {
      const p0 = pts[i].clone().setY(.88), p1 = pts[i + 1].clone().setY(.88), mid = p0.clone().lerp(p1, .5).setY(.62);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p1), 16, .025, 6), velvet));
    }
  }
  g.visible = false; scene.add(g); return g;
}
function signTexture(text: string, neon: string) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d')!;
  const fs = text.length > 14 ? 104 : 136;
  x.font = `italic ${fs}px "Instrument Serif", Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = neon; for (const b of [36, 16, 0]) { x.shadowBlur = b; x.fillStyle = b ? neon : '#fff4fb'; x.fillText(text, 512, 132, 980); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------------------------------------------------------------- camera
/** iso: whole hall, drag pans, wheel zooms. title: slow dolly through the club. focus: close orbit around the avatar. */
const view = { zoom: 1, panX: 0, panZ: 0, orbit: 0, dragged: 0 };
dbg.view = view; (dbg as Record<string, unknown>).movers = movers;
let mode: 'iso' | 'title' | 'focus' = 'title';
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let camInit = false;
function bindControls(cv: HTMLCanvasElement) {
  const clamp = () => { view.zoom = Math.min(mode === 'focus' ? 2.2 : 3.2, Math.max(mode === 'focus' ? .6 : .8, view.zoom)); view.panX = Math.max(-9, Math.min(9, view.panX)); view.panZ = Math.max(-18, Math.min(18, view.panZ)); };
  cv.addEventListener('wheel', e => { if (mode === 'title') return; e.preventDefault(); view.zoom *= Math.exp(-e.deltaY * .0015); clamp(); }, { passive: false });
  const pts = new Map<number, { x: number; y: number }>();
  cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); view.dragged = 0; });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); p.x = e.clientX; p.y = e.clientY; const [c, d] = [...pts.values()], d1 = Math.hypot(c.x - d.x, c.y - d.y); if (d0 > 0) view.zoom *= d1 / d0; view.dragged += 99; clamp(); return; }
    p.x = e.clientX; p.y = e.clientY; view.dragged += Math.hypot(dx, dy);
    if (mode === 'focus') view.orbit -= dx * .008;
    else if (mode === 'iso' && view.dragged > 6) {
      const k = 46 / Math.max(.8, view.zoom) / Math.max(1, H), yaw = ISO_YAW;
      view.panX -= (dx * Math.cos(yaw) + dy * Math.sin(yaw) * 1.3) * k; view.panZ -= (-dx * Math.sin(yaw) + dy * Math.cos(yaw) * 1.3) * k;
    }
    clamp();
  });
  const up = (e: PointerEvent) => pts.delete(e.pointerId);
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.style.touchAction = 'none';
}
const ISO_YAW = .34, ISO_PITCH = .92;
let W = 0, H = 0;
function placeCamera(o: VenueOpts, t: number, dt: number, ceo: Mover | undefined) {
  camera.aspect = W / H;
  const P = new THREE.Vector3(), L = new THREE.Vector3(); let fov = 30;
  if (mode === 'focus' && ceo) {
    // frame head to toe with headroom for either body (1.61 / 1.81 m); zoom in walks the frame up to the face
    const h = ceo.look.body === 'male' ? 1.86 : 1.66, span = h * 1.25 / view.zoom, half = Math.tan(fov / 2 * Math.PI / 180);
    const d = span / 2 / half * Math.max(1, .8 / camera.aspect), yaw = Math.sin(t / 7000) * .35 + view.orbit;
    L.set(ceo.pos.x, ceo.pos.y + Math.max(span / 2 - .08, h - span * .3), ceo.pos.z); P.set(L.x + Math.sin(yaw) * d, L.y + .25, L.z + Math.cos(yaw) * d);
    const du = dof.uniforms as Record<string, THREE.IUniform>; du.focus.value = d; du.aspect.value = camera.aspect;
    VU.uClipA.value.copy(camPos); VU.uClipB.value.copy(ceo.pos); VU.uClipR.value = 1.1;
  } else if (mode === 'iso') {
    const zoom = (o.zoom || 1) * view.zoom, d = 68 / zoom * Math.max(1, 1.45 / camera.aspect);
    L.set(11 + view.panX, 0, -19.5 + view.panZ);
    P.set(L.x + Math.sin(ISO_YAW) * Math.cos(ISO_PITCH) * d, Math.sin(ISO_PITCH) * d, L.z + Math.cos(ISO_YAW) * Math.cos(ISO_PITCH) * d);
  } else { // title: dolly from the door end toward the stage and back, slow sway
    const u = (t / 52000) % 2, k = u < 1 ? u : 2 - u, s = k * k * (3 - 2 * k);
    P.copy(B(17.2, 2.5, 3.4)).lerp(B(13.4, 25.5, 2.7), s); P.x += Math.sin(t / 9000) * .8;
    L.copy(B(11.6, 37, 2.4)).lerp(B(10.8, 38, 1.8), s); L.x += Math.sin(t / 11000 + 1) * 1.5; fov = 50;
  }
  const k = camInit ? 1 - Math.exp(-dt * 5) : 1; camInit = true;
  camPos.lerp(P, k); camLook.lerp(L, k);
  camera.fov += (fov - camera.fov) * k; camera.position.copy(camPos); camera.lookAt(camLook);
  camera.setViewOffset(W, H, -(o.dx || 0), -(o.dy || 0), W, H); camera.updateProjectionMatrix();
  key.position.copy(camPos).add(new THREE.Vector3(-6, 10, 2)); key.target.position.copy(camLook);
  if (mode === 'focus') { // warm key from the front-left, coloured rim from behind
    V.subVectors(camPos, camLook).setY(0).normalize();
    key.position.copy(camLook).addScaledVector(V, 4).add(new THREE.Vector3(-V.z * 2.5, 3, V.x * 2.5));
    rim.position.copy(camLook).addScaledVector(V, -4).add(new THREE.Vector3(V.z * 1.5, 2.6, -V.x * 1.5)); rim.target.position.copy(camLook);
  }
}
const V = new THREE.Vector3();
const scr = (v: THREE.Vector3): [number, number] => { V.copy(v).project(camera); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H]; };
const ray = new THREE.Raycaster(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

/** Which zone of the floor is under the pointer (locked zones still return their id; main.ts decides). Null after a drag. */
export function pickZone(clientX: number, clientY: number): ZoneId | null {
  if (!R || view.dragged > 8 || mode !== 'iso') return null;
  const r = canvasEl.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
  const p = ray.ray.intersectPlane(floorPlane, new THREE.Vector3()); if (!p) return null;
  for (const z of ['dance', 'door', 'vip', 'lounge', 'bar'] as ZoneId[]) if (ZRECT[z].some(r => inRect(p, r))) return z;
  return null;
}

export function resetVenue() { for (const m of movers.values()) dropChar(m.ch); movers.clear(); taken.clear(); seenSales.clear(); floaters = []; warmUntil = frame + 30; }
/** Big centre-screen text for DROP feedback ("PERFECT!"). */
export function shout(text: string, color: string, time: number) { floaters.push({ wx: new THREE.Vector3(), text, color, born: time, big: true }); }

// ---------------------------------------------------------------- looks
function guestLook(id: number, seg: SegId | null): CharLook {
  const body = hash(id * 3 + 1) > .5 ? 'female' : 'male', Wd = WARDROBE[body], r = (k: number) => hash(id * 31 + k * 977);
  const top = pick(Wd.top, r(1)), tinted = seg && seg !== 'premium' && r(7) < .7;
  const tint = tinted ? fabric('#' + new THREE.Color(SEGCOL[seg!]).lerp(new THREE.Color('#9a94a6'), .28).getHexString()) : '';
  return { body, hair: pick(Wd.hair, r(2)), hairColor: pick(HAIR_COLORS.slice(0, 6), r(3)), top, topTint: tint, bottom: pick(Wd.bottom, r(4)), shoes: pick(Wd.shoes, r(5)),
    acc: Wd.acc.filter((_, i) => r(10 + i) < .22) };
}
(dbg as Record<string, unknown>).guestLook = guestLook; // QA: close-ups of crowd looks
function guardLook(id: number): CharLook {
  return id % 3 === 2 ? lk('female', 'ponytail', '#1b1512', 'shirt', '#1d1d22', 'trousers', 'boots') : lk('male', id % 2 ? 'short' : 'crop', '#1b1512', 'blazer', '#2a2a30', 'suit_trousers', 'boots');
}
function staffLook(i: number): CharLook { return i % 2 ? lk('female', 'bob', pick(HAIR_COLORS.slice(0, 5), hash(i * 5)), 'shirt', '', 'trousers', 'loafers', ['earrings_hoops']) : lk('male', 'short', pick(HAIR_COLORS.slice(0, 4), hash(i * 7)), 'shirt', '', 'trousers', 'loafers', ['watch_gold']); }

// ---------------------------------------------------------------- the frame
export function renderVenue(cv: HTMLCanvasElement, o: VenueOpts, collectHits = false) {
  if (dbg.force) o = { ...o, ...dbg.force };
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  if (!R) init(cv);
  const pr = Math.min(o.touch ? 1.25 : 1.5, window.devicePixelRatio || 1);
  if (w !== W || h !== H || R!.getPixelRatio() !== pr) {
    W = w; H = h; R!.setPixelRatio(pr); R!.setSize(W, H, false); composer.setPixelRatio(pr); composer.setSize(W, H);
    bloom.resolution.set(W * pr / 2, H * pr / 2);
    ov.width = Math.round(W * pr); ov.height = Math.round(H * pr);
  }
  ov.style.filter = getComputedStyle(cv).filter;
  frame++;
  const t = o.time, dt = Math.min(.1, Math.max(0, (t - lastT) / 1000)) || 1 / 60; lastT = t;
  if (collectHits) hits = [];
  const club = o.club || { id: 'basement' as ClubId, name: 'NYXERON', neon: '#ff4fb4' };
  const was = mode; mode = o.focus === 'ceo' && o.ceo ? 'focus' : o.labels ? 'iso' : 'title';
  if (mode !== was) { view.zoom = 1; view.orbit = 0; dof.enabled = mode === 'focus'; }
  const night = !o.labels || !!o.guards || !!o.guests, live = o.live !== false, party = night && live && !!o.dj;
  const up: Upgrades = o.upgrades || { lounge: true, vip: true, lights: true };
  const e = (o.energy ?? (party ? 55 : 15)) / 100;
  const bp = o.beat ? o.beat.pos : t / 470, kick = party ? Math.exp(-(((bp % 1) + 1) % 1) * 5) : 0, beatI = Math.floor(bp), barI = Math.floor(bp / 4);
  const pal = (o.djGenre && GENRECOL[o.djGenre]) || [club.neon, '#8c6dff', '#3b6cff'];
  const c0 = new THREE.Color(pal[0]), c1 = new THREE.Color(pal[1]), c2 = new THREE.Color(pal[2]), cn = new THREE.Color(club.neon);

  // ---- venue look: house lights by day, club lights at night
  VU.uLight.value = night ? 1 : 1.55; VU.uAdd.value = night ? 0 : .025; VU.uEmiK.value = night ? 1 : .7;
  VU.uCut.value = mode === 'iso' ? 5.4 : 99; VU.uMute.value = mode === 'focus' ? 1 : 0; VU.uClipR.value = 0;
  const lockRects = [...(up.lounge ? [] : ZRECT.lounge), ...(up.vip ? [] : ZRECT.vip)];
  for (let i = 0; i < 5; i++) {
    const r = lockRects[i]; VU.uLock.value[i].set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : -1, r ? r[3] : -1);
    VU.uLockK.value[i] += ((r ? .72 : 0) - VU.uLockK.value[i]) * Math.min(1, dt * 4);
  }
  if (ropes) { ropes.lounge.visible = !up.lounge && mode !== 'title'; ropes.vip.visible = !up.vip && mode !== 'title'; }
  for (const a of accent) {
    const u = a.mat.userData.emi as THREE.IUniform<THREE.Color>; if (!u) continue;
    if (a.kind === 'neon') u.value.copy(cn).multiplyScalar(2.2 * (party ? .85 + .5 * kick : 1));
    else if (a.kind === 'pal1' && party) u.value.copy(c1).multiplyScalar(1.8);
    else if (a.kind === 'pal0' && party) u.value.copy(c0).multiplyScalar(1.6 + .6 * kick);
    else u.value.copy(a.base);
  }
  if (ledFloor) {
    const U = ledFloor.uniforms; U.uT.value = t / 1000; U.uBeat.value = bp; U.uKick.value = kick; U.uE.value = e; U.uPat.value = barI % 4;
    U.uOn.value += ((party ? 1 : 0) - U.uOn.value) * Math.min(1, dt * 3); U.uLvl.value = night ? 1 : .45;
    U.uC0.value.copy(party ? c0 : new THREE.Color('#a855f7')); U.uC1.value.copy(party ? c1 : cn); U.uC2.value.copy(party ? c2 : new THREE.Color('#3b6cff'));
  }
  const show = party && up.lights;
  beams.forEach((b, k) => {
    b.m.visible = night && (party || mode === 'title');
    const sw = show ? .26 + .22 * e : 0, a = show ? bp * Math.PI / 4 : t / 4000;
    b.m.rotation.set(Math.sin(a + k * 1.7) * (show ? sw : .3), 0, Math.cos(a * .74 + k * 2.3) * (show ? sw : .3));
    b.u.uColor.value.copy(k % 3 === 0 ? c0 : k % 3 === 1 ? c1 : c2);
    b.u.uStrength.value = show ? .06 + .07 * e + .09 * kick : up.lights ? .05 : .03;
  });
  spots.forEach((s, i) => {
    const b = beams[i ? 8 : 3]; s.intensity = show ? 70 + 90 * kick : night ? 25 : 0; s.color.copy(i ? c1 : c0);
    if (b) { V.set(0, -1, 0).applyEuler(b.m.rotation); s.target.position.copy(s.position).addScaledVector(V, s.position.y / Math.max(.3, -V.y)); }
  });
  if (hazeMat) { hazeMat.opacity = mode !== 'title' ? 0 : show ? .35 + .35 * e : party ? .2 : 0; hazeMat.color.copy(c0).lerp(c1, .5 + .5 * Math.sin(t / 3000)); hazeMat.map!.offset.set(t / 90000, t / 140000); }
  hemi.intensity = night ? 1.0 : 1.9; hemi.color.set(night ? '#b9a6ff' : '#fff4ea');
  key.intensity = mode === 'focus' ? 3.2 : night ? 1.1 : 1.8; key.color.set(mode === 'focus' ? '#ffcf9e' : '#fff1e6');
  rim.intensity = mode === 'focus' ? 6 : 0; rim.color.copy(cn).lerp(new THREE.Color('#ffffff'), .25);
  if (mode === 'focus') { hemi.intensity = .55; hemi.color.set('#c9b8ff'); }
  barLamp.intensity = night ? 45 : 30; stageWash.color.copy(party ? c0 : cn); stageWash.intensity = party ? 14 + 26 * kick : night ? 10 : 6;
  bloom.strength = mode === 'focus' ? .3 : night ? .55 + .2 * kick : .3; bloom.threshold = mode === 'focus' ? .95 : night ? .85 : 1; bloom.radius = mode === 'focus' ? .2 : .5;
  R!.toneMappingExposure = night ? 1.15 : 1.25;

  // ---- club sign: the club name in neon on the west wall, facing the room
  const sk = `${club.name}|${club.neon}`;
  if (venue && sk !== signKey) {
    signKey = sk; if (signMesh) { scene.remove(signMesh); (signMesh.material as THREE.MeshBasicMaterial).map?.dispose(); }
    signMesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: signTexture(club.name, club.neon), transparent: true, depthWrite: false, toneMapped: false }));
    signMesh.position.copy(B(.5, 22.8, 4.3)); signMesh.rotation.y = Math.PI / 2; scene.add(signMesh);
  }
  if (signMesh) { const fl = party && hash(Math.floor(t / 700)) > .95 ? .75 + .25 * Math.sin(t / 50) : 1; (signMesh.material as THREE.MeshBasicMaterial).color.setScalar((party ? 1.5 + .4 * kick : night ? 1.3 : .9) * fl); }

  // ---- people
  const cap = o.touch ? 22 : 40;
  const instant = frame < warmUntil || !night;
  // bartenders behind the island bar, the DJ on stage
  if (o.staff) for (let i = 0; i < Math.min(o.staff.bartenders, BARTEND.length); i++) {
    const s = BARTEND[i], m = mover('bar' + i, staffLook(i), s.p); m.face = s.face; if (!m.path.length && m.pos.distanceTo(s.p) > .01) goTo(m, s.p, s.face, true);
    m.zone = night ? 'Bartend' : 'Idle';
  }
  if (o.dj) { const m = mover('dj', DJLOOK[o.dj].look, DJ_SPOT.p); goTo(m, DJ_SPOT.p, DJ_SPOT.face, true); m.zone = party ? (barI % 16 === 15 ? 'Cheer' : 'Bartend') : 'Idle'; }
  // guests: up to `cap` drawn, fights and drink orders first; the rest of the crowd is counted only
  const orders = new Map((o.bar || []).map(b => [b.guestId, b]));
  const moods: { m: Mover; id: number; mood: string | null; fight?: boolean; order?: BarOrder }[] = [];
  if (o.guests) {
    // sticky: whoever is drawn stays drawn; fights and drink orders push in, evicting a calm dancer if the cap is full
    const must = (g: Guest) => !!g.fighting || orders.has(g.id), shown = (g: Guest) => { const m = movers.get('g' + g.id); return !!m && !m.leaving; };
    const vis = o.guests.filter(must).slice(0, cap);
    for (const g of o.guests) if (vis.length < cap && !must(g) && shown(g)) vis.push(g);
    for (const g of o.guests) if (vis.length < cap && !must(g) && !shown(g)) vis.push(g);
    for (const g of vis) {
      const st = g.state ?? (g.fighting ? 'fight' : g.drunk >= DATA.ai.rowdyDrunk ? 'rowdy' : Math.floor((g.inside + g.id) / 5) % 6 === 4 ? 'lounge' : 'dance');
      const ordered = orders.has(g.id), m = mover('g' + g.id, guestLook(g.id, g.seg), NV.door);
      // The hall is 41 m long and the sim ticks fast, so people do not run after every state flip: new arrivals
      // often grab a drink first (the bar is by the door), then settle in their home zone and stay a while.
      // A drink order on the dance floor or in the lounge shows its bubble in place.
      const home = st === 'lounge' ? (g.seg === 'premium' && up.vip ? 'vip' : up.lounge ? 'lounge' : 'dance') : 'dance', mm = m as Mover & { barUntil?: number };
      if (m.leaving) { m.leaving = false; m.zone = ''; }
      let want = m.zone;
      if (!m.zone) { want = ordered || st === 'bar' || hash(g.id * 5 + 3) < .35 ? 'bar' : home; mm.barUntil = t + (instant ? 40000 : 12000) + hash(g.id * 11) * (instant ? 90000 : 20000); }
      else if (st === 'fight' || st === 'rowdy') want = m.zone;
      else if (m.zone === 'bar') { if (ordered) mm.barUntil = Math.max(mm.barUntil ?? 0, t + 4000); if (t > (mm.barUntil ?? 0)) want = home; }
      else if (home !== m.zone && t - m.since > 20000 && !m.path.length && (m.zone === 'bar' || hash(g.id * 17) < .4)) want = home; // most of the floor ignores a lounge break
      if (want !== m.zone) {
        let s = claim(m, want, hash(g.id * 7 + want.length));
        if (!s && !m.zone) { s = claim(m, 'dance', hash(g.id)) || claim(m, 'bar', hash(g.id)); want = m.spot.replace(/\d+$/, ''); }
        if (s) { goTo(m, s.p, s.face, instant && !m.zone); m.zone = want; }
        m.since = t; // full: stay put and try again later
      }
      const matched = !!o.djGenre && DATA.segments[g.seg]?.genre === o.djGenre, rowdy = st === 'rowdy';
      moods.push({ m, id: g.id, mood: g.sat < 35 ? 'sad' : rowdy ? 'rowdy' : matched && party ? 'happy' : null, fight: !!g.fighting, order: orders.get(g.id) });
      (m as Mover & { st?: string }).st = st;
    }
  }
  // guards: the sim's Security FSM at night, mapped onto the aisle graph; a door guard and patrols by day
  const gdraw: { m: Mover; state: string; target?: Mover }[] = [];
  const gl = o.guards ? o.guards.map(g => ({ id: g.id, state: g.state as string, target: g.target })) : Array.from({ length: o.staff?.security ?? 0 }, (_, i) => ({ id: i, state: i ? 'patrol' : 'door', target: null as number | null }));
  for (const gd of gl) {
    const m = mover('guard' + gd.id, guardLook(gd.id), gd.state === 'door' ? DOOR_GUARD.p : NV[LOOPS[gd.id % 2][gd.id % 6 % LOOPS[gd.id % 2].length]], true);
    const tg = gd.target != null ? movers.get('g' + gd.target) : undefined, mm = m as Mover & { gs?: string; li?: number; tp?: THREE.Vector3 };
    if (gd.state === 'door') { if (mm.gs !== 'door') goTo(m, DOOR_GUARD.p, DOOR_GUARD.face, instant); m.speed = 1.8; }
    else if ((gd.state === 'respond' || gd.state === 'calm') && tg) {
      m.speed = gd.state === 'respond' ? 3.4 : 2.2;
      if (mm.gs !== gd.state || !mm.tp || mm.tp.distanceTo(tg.pos) > 1) { // stop 0.75 m short, on the side they came from
        mm.tp = tg.pos.clone(); const dir = V.subVectors(m.pos, tg.pos).setY(0); if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
        const to = tg.pos.clone().addScaledVector(dir.normalize(), .75); goTo(m, to, Math.atan2(tg.pos.x - to.x, tg.pos.z - to.z)); }
    } else { // patrol / return: node to node around a loop
      const loop = LOOPS[gd.id % 2]; m.speed = 1.35;
      if (mm.gs !== 'patrol' && mm.gs !== 'return' || mm.li == null) { mm.li = loop.indexOf(nearest(m.pos, loop)); m.path = route(m.pos, NV[loop[mm.li]]); }
      if (!m.path.length) { mm.li = (mm.li + 1) % loop.length; m.path = lane(m, [NV[loop[mm.li]].clone(), NV[loop[mm.li]].clone()]).slice(0, 1); }
    }
    mm.gs = gd.state === 'return' ? 'patrol' : gd.state;
    gdraw.push({ m, state: gd.state, target: tg });
  }
  // the CEO avatar
  let ceo: Mover | undefined;
  if (o.ceo) {
    ceo = mover('ceo', o.ceo.look, NV.se);
    const z = mode === 'focus' ? 'focus' : o.ceo.zone || 'aisle', mm = ceo as Mover & { cz?: string };
    if (mm.cz !== z) {
      mm.cz = z; freeSpot(ceo);
      const s = z === 'focus' ? FOCUS_SPOT : CEO_SPOT[z as ZoneId] || sp(16.4, 7.2, 180);
      goTo(ceo, s.p, s.face, z === 'focus' || frame < warmUntil);
      // the sim walks the hall in 1-3 ticks (0.7-2.5 s): arrive in about 2.4 s at 1x, 1.5 s at 3x, whatever the distance
      let len = 0, a = ceo.pos; for (const q of ceo.path) { len += a.distanceTo(q); a = q; }
      ceo.speed = Math.max(2.3, len / Math.min(2.4, Math.max(1.5, 2.4 / (o.pace || 1))));
    }
    ceo.zone = z === 'bar' && night ? 'Bartend' : z === 'dance' && party ? 'Dance1' : 'Idle';
  }
  // keep people from walking through each other: walkers step aside from anyone closer than 0.6 m
  const ms = [...movers.values()];
  for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
    const a = ms[i], b = ms[j], ga = a.moving || a.key.startsWith('guard'), gb = b.moving || b.key.startsWith('guard'); if (!ga && !gb) continue;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d > .6 || d < 1e-4) continue;
    const k = (.6 - d) * Math.min(1, dt * 6), ka = ga ? (gb ? .5 : 1) : 0, kb = gb ? (ga ? .5 : 1) : 0;
    nudge(a, -dx / d, -dz / d, k * ka); nudge(b, dx / d, dz / d, k * kb);
  }
  // leave, walk, animate
  let nb = 0; const m4 = new THREE.Matrix4(), camP = camera.position;
  for (const [k, m] of movers) {
    if (m.seen < frame && !m.leaving) {
      freeSpot(m);
      if (k.startsWith('g') && night && !instant) { m.leaving = true; m.path = route(m.pos, NV.door); lane(m, m.path); m.speed = 1.8; }
      else { dropChar(m.ch); movers.delete(k); continue; }
    }
    const pace = k.startsWith('g') ? Math.max(1, o.pace || 1) : 1; // guests keep up with the game speed
    step(m, dt * pace);
    if (m.leaving && !m.path.length) { dropChar(m.ch); movers.delete(k); continue; }
    const c = m.ch; if (!c) continue;
    c.root.position.copy(m.pos); c.root.rotation.y = m.yaw;
    c.root.visible = !(mode === 'focus' && ceo && m !== ceo && m.pos.distanceTo(ceo.pos) < 2.6);
    const st = (m as Mover & { st?: string }).st, isG = k.startsWith('g');
    let clip = m.moving ? 'Walk' : isG ? (st === 'fight' ? 'Cheer' : m.zone === 'dance' && party ? (hash(m.idx) > .5 ? 'Dance2' : 'Dance1') : st === 'rowdy' ? 'Dance2' : 'Idle') : k.startsWith('guard') ? 'Idle' : m.zone || 'Idle';
    if (isG && clip === 'Dance1' && e > .75 && (barI + m.idx) % 8 === 0) clip = 'Cheer';
    const sync = clip === 'Walk' ? null : party && clip !== 'Idle' && clip !== 'Bartend' && st !== 'fight' ? bp : null;
    play(c, clip, clip === 'Walk' ? Math.min(4.5, m.speed * pace / 1.091) : st === 'fight' ? 1.7 : 1, sync, hash(m.idx * 3) * .5);
    c.root.rotation.z = st === 'rowdy' || st === 'fight' ? Math.sin(t / 200 + m.idx) * .06 : 0;
    // far people animate every 2nd / 3rd frame (club.gd does the same on phones)
    c.acc += dt; const dist = camP.distanceTo(m.pos), every = mode !== 'iso' || dist < 26 ? 1 : dist < 45 ? 2 : 3;
    if ((frame + m.idx) % every === 0) { c.mixer.update(c.acc); c.acc = 0; }
    if (nb < 96 && c.root.visible) { m4.makeTranslation(m.pos.x, m.pos.y + .012, m.pos.z); blobs.setMatrixAt(nb++, m4); }
  }
  blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;

  // ---- render 3D
  placeCamera(o, t, dt, ceo);
  const fl = (dbg as { flags?: Record<string, boolean> }).flags || {};
  if (fl.noPeople) for (const m of movers.values()) if (m.ch) m.ch.root.visible = false;
  if (fl.noBloom) R!.render(scene, camera); else composer.render(dt);
  (dbg as Record<string, unknown>).info = { calls: R!.info.render.calls, tris: R!.info.render.triangles, movers: movers.size, progs: R!.info.programs?.length };

  // ---- 2D overlay
  ox.setTransform(ov.width / W, 0, 0, ov.height / H, 0, 0); ox.clearRect(0, 0, W, H);
  const hitK = o.touch ? 1.6 : 1, u = Math.max(.7, Math.min(1.4, H / 900));
  const text = (s: string, x: number, y: number, size: number, col: string, weight = 600, spacing = 2) => { ox.font = `${weight} ${Math.round(size * u)}px "Inter Variable", system-ui, sans-serif`; ox.textAlign = 'center'; ox.fillStyle = col; ox.letterSpacing = `${spacing}px`; ox.fillText(s, x, y); ox.letterSpacing = '0px'; };
  if (mode === 'iso') {
    for (const z of ['lounge', 'vip'] as const) if (!up[z]) { const [x, y] = scr(B(ZLABEL[z][0], ZLABEL[z][1], .05)); text(`${ZLABEL[z][2]} · LOCKED`, x, y, 10, 'rgba(244,241,234,.6)', 700, 3); }
    if (o.zones && night) for (const z of Object.keys(ZLABEL) as ZoneId[]) {
      if ((z === 'lounge' || z === 'vip') && !up[z]) continue;
      const [x, y] = scr(B(ZLABEL[z][0], ZLABEL[z][1], .05)); text(ZLABEL[z][2], x, y, 11, 'rgba(244,241,234,.5)', 600, 4);
    }
  }
  if (mode === 'focus') return; // the creator view shows only the avatar
  if (o.ai) for (const g of gdraw) {
    const col = AI_COL[g.state] || '#5fdca3', c = g.m.pos, r = DATA.ai.detectRadius * 1.5;
    if (g.state !== 'door') { ox.setLineDash([5, 5]); ox.strokeStyle = col; ox.lineWidth = 1.5; ox.beginPath(); for (let k = 0; k <= 40; k++) { const [x, y] = scr(V.set(c.x + Math.cos(k / 40 * 6.283) * r, .03, c.z + Math.sin(k / 40 * 6.283) * r)); k ? ox.lineTo(x, y) : ox.moveTo(x, y); } ox.stroke(); ox.setLineDash([]); }
    if (g.target) { const [x0, y0] = scr(c), [x1, y1] = scr(g.target.pos); ox.setLineDash([2, 4]); ox.strokeStyle = col; ox.lineWidth = 2; ox.beginPath(); ox.moveTo(x0, y0); ox.lineTo(x1, y1); ox.stroke(); ox.setLineDash([]); }
    const tag = GUARD_TAG[g.state] || g.state, fs = Math.round(10 * u), [x, y] = scr(V.set(c.x, 2.3, c.z));
    ox.font = `700 ${fs}px "Inter Variable", system-ui, sans-serif`; const tw = ox.measureText(tag).width + 12;
    ox.fillStyle = 'rgba(8,8,12,.85)'; ox.beginPath(); ox.roundRect(x - tw / 2, y - fs - 4, tw, fs + 8, 5); ox.fill(); ox.strokeStyle = col; ox.lineWidth = 1; ox.stroke();
    ox.fillStyle = col; ox.textAlign = 'center'; ox.fillText(tag, x, y);
  }
  for (const md of moods) {
    const p = md.m.pos, [x, y] = scr(V.set(p.x, p.y + 2.05, p.z));
    if (md.order) {
      const R0 = 11 * u, cy = scr(V.set(p.x, p.y + 2.4, p.z))[1], col = DRINKCOL[md.order.drink], late = md.order.waited >= 2;
      ox.fillStyle = 'rgba(10,10,16,.92)'; ox.beginPath(); ox.arc(x, cy, R0, 0, 7); ox.fill(); ox.lineWidth = 2; ox.strokeStyle = late ? '#ff5f6d' : col; ox.stroke();
      ox.fillStyle = col; ox.beginPath(); ox.moveTo(x - R0 * .42, cy - R0 * .42); ox.lineTo(x + R0 * .42, cy - R0 * .42); ox.lineTo(x + R0 * .28, cy + R0 * .48); ox.lineTo(x - R0 * .28, cy + R0 * .48); ox.closePath(); ox.fill();
      if (collectHits) hits.push({ type: 'serve', guestId: md.id, x, y: cy, r: (R0 + 8) * hitK });
    } else if (md.fight) {
      const [fx, fy] = scr(V.set(p.x, p.y + .9, p.z)), Rr = 26 * u + Math.abs(Math.sin(t / 160)) * 6;
      ox.strokeStyle = '#ff5f6d'; ox.lineWidth = 2; ox.beginPath(); ox.arc(fx, fy, Rr, 0, 7); ox.stroke();
      ox.fillStyle = '#ff5f6d'; ox.beginPath(); ox.arc(x, y - 8, 10 * u, 0, 7); ox.fill(); ox.fillStyle = '#1a0306'; ox.font = `800 ${Math.round(13 * u)}px "Inter Variable", sans-serif`; ox.textAlign = 'center'; ox.textBaseline = 'middle'; ox.fillText('!', x, y - 7); ox.textBaseline = 'alphabetic';
      if (collectHits) hits.push({ type: 'fight', guestId: md.id, x: fx, y: fy, r: (Rr + 18) * hitK });
    } else if (md.mood === 'sad') { ox.fillStyle = '#ff6b6b'; ox.font = `800 ${Math.round(13 * u)}px "Inter Variable", sans-serif`; ox.textAlign = 'center'; ox.fillText('!', x, y); }
    else if (md.mood === 'rowdy') { ox.strokeStyle = '#f6c66b'; ox.lineWidth = 1.6; ox.beginPath(); for (let k = 0; k < 4; k++) ox.lineTo(x - 6 + k * 4, y - (k % 2) * 5); ox.stroke(); }
    else if (md.mood === 'happy' && ((t / 900 + md.id) % 7) < 1.1) { ox.fillStyle = '#f5b544'; ox.font = `600 ${Math.round(13 * u)}px sans-serif`; ox.textAlign = 'center'; ox.fillText('♪', x + 6, y); }
    if (o.ai && (md.mood === 'rowdy' || md.fight)) { const [lx, ly] = scr(V.set(p.x, p.y + .02, p.z)); text(md.fight ? 'FIGHT' : 'ROWDY', lx, ly + 14, 9, md.fight ? '#ff5f6d' : '#f6c66b', 700, 1); }
  }
  // the player: pink ring on the floor and a name tag
  if (ceo?.ch && mode === 'iso') {
    const p = ceo.pos; ox.strokeStyle = PINK; ox.lineWidth = 2.2; ox.beginPath();
    for (let k = 0; k <= 36; k++) { const [x, y] = scr(V.set(p.x + Math.cos(k / 36 * 6.283) * .55, p.y + .02, p.z + Math.sin(k / 36 * 6.283) * .55)); k ? ox.lineTo(x, y) : ox.moveTo(x, y); }
    ox.stroke();
    const name = (o.ceo?.name || 'YOU').toUpperCase(), [x, y] = scr(V.set(p.x, p.y + 2.25, p.z)), fs = Math.round(10 * u);
    ox.font = `700 ${fs}px "Inter Variable", system-ui, sans-serif`; ox.letterSpacing = '1.5px'; const tw = ox.measureText(name).width + 16;
    ox.fillStyle = 'rgba(10,8,12,.88)'; ox.beginPath(); ox.roundRect(x - tw / 2, y - fs - 5, tw, fs + 10, 9); ox.fill(); ox.strokeStyle = PINK; ox.lineWidth = 1.2; ox.stroke();
    ox.fillStyle = '#fff'; ox.textAlign = 'center'; ox.fillText(name, x, y); ox.letterSpacing = '0px';
  }
  // floating sale feedback (+coin) and DROP shouts
  if (o.sales) for (const s of o.sales) {
    const k = `${s.tick}:${s.guestId}:${s.amount}`; if (seenSales.has(k)) continue; seenSales.add(k);
    const m = movers.get('g' + s.guestId); if (!m || floaters.length > 40) continue;
    floaters.push({ wx: m.pos.clone().setY(m.pos.y + 2.1), text: `+${s.amount}`, color: s.by === 'ceo' ? '#5fdca3' : '#f6c66b', born: t });
  }
  if (seenSales.size > 600) seenSales.clear();
  floaters = floaters.filter(f => t - f.born < (f.big ? 1100 : 1300));
  for (const f of floaters) {
    if (f.big) {
      const k = (t - f.born) / 1100, s = 1 + (1 - Math.min(1, k * 4)) * .5;
      ox.save(); ox.globalAlpha = 1 - k * k; ox.translate(W / 2, H * .34); ox.scale(s, s); ox.font = `italic ${Math.round(Math.min(W, 1400) * .07)}px "Instrument Serif", Georgia, serif`; ox.textAlign = 'center';
      ox.lineWidth = 8; ox.strokeStyle = 'rgba(0,0,0,.6)'; ox.strokeText(f.text, 0, 0); ox.shadowColor = f.color; ox.shadowBlur = 24; ox.fillStyle = f.color; ox.fillText(f.text, 0, 0); ox.restore(); continue;
    }
    const k = (t - f.born) / 1300, [x, y] = scr(f.wx);
    ox.globalAlpha = 1 - k; ox.fillStyle = f.color; ox.font = `700 ${Math.round(14 * u)}px "Inter Variable", system-ui, sans-serif`; ox.textAlign = 'center'; ox.fillText(f.text, x, y - k * 34); ox.globalAlpha = 1;
  }
  if (o.pins) for (const pin of o.pins) {
    const at: PinAt = pin.at ?? ((pin.gy ?? 0) >= 12 ? 'door' : (pin.gx ?? 9) < 3 && (pin.gy ?? 0) > 8 ? 'bar' : 'office');
    const [x, y] = scr(PIN_AT[at]), R0 = 12 * u;
    ox.fillStyle = pin.color; ox.beginPath(); ox.arc(x, y, R0, 0, 7); ox.fill();
    ox.fillStyle = '#1a1000'; ox.font = `800 ${Math.round(R0 * 1.3)}px "Inter Variable", system-ui, sans-serif`; ox.textAlign = 'center'; ox.textBaseline = 'middle'; ox.fillText('!', x, y + 1); ox.textBaseline = 'alphabetic';
    if (collectHits) hits.push({ type: 'pin', alertId: pin.id, x, y, r: (R0 + 6) * hitK });
  }
}
