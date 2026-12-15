/* NYXERON venue renderer, v0.5: real-time 3D with three.js.
   Reads sim state, never mutates it. Same API as the old Canvas 2D renderer (docs/legacy/render2d_v04.ts),
   so main.ts did not change.
   - Characters (rigged, animated) and furniture are built by our own Blender scripts (tools/blender/) and
     loaded from public/models/. Until they load (or if they fail) people are drawn as plain capsules.
   - Room shell, LED dance floor, LED wall, signs, lights, beams and haze are built here in code.
   - A 2D overlay canvas on top draws the UI that lives in the world (drink bubbles, fight rings, alert pins,
     AI view, room labels, +coin floaters, the DROP shout). Its hit zones feed main.ts clicks.
   Sim positions are floor tiles (18 x 14); one tile is S = 1.5 m, so the club is 27 m x 21 m. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DATA, PATROL, guestSpot } from './sim.ts';
import type { BarOrder, ClubId, DrinkId, Guard, Guest, Sale, SegId, TalentId } from './sim.ts';

export interface Pin { id: number; gx: number; gy: number; z: number; color: string }
export interface Hit { type: 'fight' | 'pin' | 'serve'; guestId?: number; alertId?: number; x: number; y: number; r: number }
export interface VenueOpts {
  time: number; live?: boolean; dj?: TalentId | null; djGenre?: string | null; labels?: boolean;
  staff?: { bartenders: number; security: number }; guests?: Guest[]; queue?: number; pins?: Pin[];
  bar?: BarOrder[]; sales?: Sale[]; happy?: boolean; zoom?: number; dx?: number; dy?: number;
  club?: { id: ClubId; name: string; neon: string }; guards?: Guard[]; beat?: { pos: number }; energy?: number; ai?: boolean; touch?: boolean;
}

export const DRINKCOL: Record<DrinkId, string> = { beer: '#ffc24b', vodka: '#bfe9ff', whisky: '#c9813a', cocktail: '#ff6fae', soft: '#46d69a' };
/** One colour per music genre, used everywhere: guest shirts, crowd taste bar, DJ posters, promo chips. */
export const GENRE: Record<string, string> = { 'Hip-hop': '#ff7a45', House: '#4cc9f0', EDM: '#f25cc1', Techno: '#9b7bff' };
export const DJLOOK: Record<TalentId, { skin: string; hair: string; shirt: string }> = {
  kalu: { skin: '#8d5a3b', hair: '#1c1c1c', shirt: GENRE['Hip-hop'] },
  mira: { skin: '#e2b48f', hair: '#2b1a12', shirt: GENRE.House },
  rhea: { skin: '#f0c7a5', hair: '#f25cc1', shirt: GENRE.EDM },
  orion: { skin: '#c58c63', hair: '#111', shirt: GENRE.Techno },
};
const DJFEMALE: Record<TalentId, boolean> = { kalu: false, mira: true, rhea: true, orion: false };
const GENRECOL: Record<string, string[]> = { 'Hip-hop': [GENRE['Hip-hop'], '#ffc24b'], House: [GENRE.House, '#9b7bff'], EDM: [GENRE.EDM, '#4cc9f0'], Techno: [GENRE.Techno, '#f3effa'] };
const SEGCOL: Record<SegId, string> = { locals: GENRE['Hip-hop'], genz: GENRE.EDM, urban: GENRE.House, community: GENRE.Techno, premium: '#e8eef2' };
const SKINS = ['#f1c9a8', '#e0b08b', '#c68e66', '#8f5b3c', '#f6d8c0', '#a8704b', '#6e432b'];
const HAIRS = ['#1b1512', '#3b2416', '#6b4428', '#c9a15b', '#121212', '#7a3b1e', '#d8d2c8', '#2a1d16'];
const PANTS = ['#23232b', '#1f2a40', '#3a2c22', '#2b2b2f', '#4a4f5a', '#161618'];
const GUARD_TAG: Record<string, string> = { door: 'DOOR · ID', patrol: 'PATROL', respond: 'RESPOND', calm: 'CALM', return: 'RETURN' };
const AI_COL: Record<string, string> = { respond: '#ff5f6d', calm: '#f6c66b', return: '#6cc4ff', door: '#b7abd9', patrol: '#5fdca3' };

const GW = 18, GH = 14, S = 1.5, WALL = 5.2;
const P = (gx: number, gy: number, y = 0) => new THREE.Vector3(gx * S, y, gy * S);
function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }
const pick = <T,>(a: T[], r: number) => a[Math.floor(r * a.length) % a.length];

/** Per-club look. Sign colour comes from the player's chosen neon. */
const THEME: Record<ClubId, { floor: 'concrete' | 'planks' | 'marble'; wall: 'brick' | 'metal' | 'glass'; sofa: string; sign: 'neon' | 'wave' | 'marquee'; fog: string }> = {
  basement: { floor: 'concrete', wall: 'brick', sofa: '#6e1a40', sign: 'neon', fog: '#0a0509' },
  pier: { floor: 'planks', wall: 'metal', sofa: '#1d5568', sign: 'wave', fog: '#05080d' },
  skyline: { floor: 'marble', wall: 'glass', sofa: '#6b5520', sign: 'marquee', fog: '#07060d' },
};

// ---------------------------------------------------------------- textures drawn in code
function tex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, rep: [number, number] = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function grain(x: CanvasRenderingContext2D, w: number, h: number, amt: number, seed = 1) {
  const d = x.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) { const n = (hash(i * 7 + seed) - .5) * amt; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  x.putImageData(d, 0, 0);
}
const TEX: Record<string, () => THREE.Texture> = {
  concrete: () => tex(512, 512, x => {
    x.fillStyle = '#2a2830'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) { const g = x.createRadialGradient(hash(i) * 512, hash(i + 9) * 512, 0, hash(i) * 512, hash(i + 9) * 512, 40 + hash(i + 3) * 90); g.addColorStop(0, `rgba(${hash(i + 5) > .5 ? '0,0,0' : '255,255,255'},.06)`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); }
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.strokeRect(1, 1, 510, 510); grain(x, 512, 512, 18);
  }, [GW * S / 4, GH * S / 4]),
  planks: () => tex(512, 512, x => {
    for (let r = 0; r < 8; r++) { const y = r * 64, c = 52 + hash(r) * 22; x.fillStyle = `rgb(${c + 18},${c + 6},${c - 8})`; x.fillRect(0, y, 512, 64);
      for (let k = 0; k < 18; k++) { x.strokeStyle = `rgba(30,18,8,${.15 + hash(r * 9 + k) * .2})`; x.lineWidth = 1; x.beginPath(); x.moveTo(0, y + 6 + k * 3.2); x.bezierCurveTo(170, y + 8 + k * 3.2 + hash(k) * 6, 340, y + 2 + k * 3.2, 512, y + 6 + k * 3.2); x.stroke(); }
      x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, y, 512, 2); x.fillRect(((r * 197) % 512), y, 2, 64); }
    grain(x, 512, 512, 14);
  }, [GW * S / 5, GH * S / 5]),
  marble: () => tex(512, 512, x => {
    x.fillStyle = '#17151d'; x.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 26; k++) { x.strokeStyle = `rgba(200,190,170,${.05 + hash(k) * .1})`; x.lineWidth = .6 + hash(k + 1) * 1.6; x.beginPath(); let px = hash(k + 2) * 512, py = 0; x.moveTo(px, py); for (let s = 0; s < 12; s++) { px += (hash(k * 13 + s) - .5) * 90; py += 46; x.lineTo(px, py); } x.stroke(); }
    x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256); x.strokeRect(256, 256, 256, 256); x.strokeRect(256, 0, 256, 256); x.strokeRect(0, 256, 256, 256);
    grain(x, 512, 512, 8);
  }, [GW * S / 3, GH * S / 3]),
  brick: () => tex(512, 512, x => {
    x.fillStyle = '#231719'; x.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 16; r++) for (let c = -1; c < 9; c++) {
      const bx = c * 64 + (r % 2) * 32 + 3, by = r * 32 + 3, h = hash(r * 31 + c * 7);
      x.fillStyle = `rgb(${92 + h * 40},${38 + h * 16},${36 + h * 12})`; x.fillRect(bx, by, 58, 26);
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(bx, by + 20, 58, 6);
    }
    grain(x, 512, 512, 26);
  }, [GW * S / 3, WALL / 3]),
  metal: () => tex(256, 256, x => {
    for (let i = 0; i < 32; i++) { const g = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0); g.addColorStop(0, '#1a2a3c'); g.addColorStop(.5, '#2c4058'); g.addColorStop(1, '#142233'); x.fillStyle = g; x.fillRect(i * 8, 0, 8, 256); }
    grain(x, 256, 256, 12);
  }, [GW * S / 2, 1]),
};
function cityTexture() {
  return tex(2048, 512, x => {
    const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#070a1e'); g.addColorStop(.6, '#22173f'); g.addColorStop(1, '#4b2450'); x.fillStyle = g; x.fillRect(0, 0, 2048, 512);
    x.fillStyle = '#fff3d2'; x.beginPath(); x.arc(1720, 110, 34, 0, 7); x.fill();
    for (let b = 0; b < 70; b++) {
      const bx = b * 30 + hash(b) * 12, w = 22 + hash(b * 3) * 40, h = 120 + hash(b * 9) * 300;
      x.fillStyle = '#05060f'; x.fillRect(bx, 512 - h, w, h);
      for (let k = 0; k < h / 12; k++) for (let c = 0; c < w / 8; c++) if (hash(b * 911 + k * 31 + c) > .62) { x.fillStyle = hash(k + c) > .3 ? 'rgba(255,214,140,.85)' : 'rgba(140,200,255,.8)'; x.fillRect(bx + 3 + c * 8, 512 - h + 6 + k * 12, 4, 6); }
    }
  });
}
function radialTex(inner = 'rgba(255,255,255,1)') {
  return tex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, [1, 1], false);
}

// ---------------------------------------------------------------- module state
let R: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene, camera: THREE.PerspectiveCamera, composer: EffectComposer, bloom: UnrealBloomPass;
let ov: HTMLCanvasElement, ox: CanvasRenderingContext2D;
let hemi: THREE.HemisphereLight, key: THREE.DirectionalLight, stageWash: THREE.PointLight;
let roomG: THREE.Group | null = null, builtClub = '', signKey = '', placed = false;
let floorTiles: THREE.InstancedMesh, ledWall: THREE.InstancedMesh, signMesh: THREE.Mesh, barSign: THREE.Mesh;
let disco: THREE.Mesh, sparkles: THREE.Points, haze: THREE.Mesh;
const warmLights: THREE.PointLight[] = [], candles: THREE.Mesh[] = [], ledMats: THREE.MeshStandardMaterial[] = [];
const heads: { light: THREE.SpotLight; beam: THREE.Mesh; fixture: THREE.Vector3; tgt: THREE.Vector3 }[] = [];
const lasers: THREE.Mesh[] = [];
let furniture: GLTF | null = null;
const humans: { m: GLTF | null; f: GLTF | null } = { m: null, f: null };
let lastT = 0, frame = 0;

export let hits: Hit[] = [];
let floaters: { wx: THREE.Vector3; text: string; color: string; born: number; big?: boolean }[] = [];
const seenSales = new Set<string>();

// ---------------------------------------------------------------- people
type Role = 'guest' | 'guard' | 'bar' | 'dj' | 'queue';
interface Look { female: boolean; skin: string; hair: string; shirt: string; pants: string; hairStyle: string; acc: string[] }
interface Actor { root: THREE.Group; real: boolean; mixer?: THREE.AnimationMixer; acts: Map<string, THREE.AnimationAction>; cur: string;
  x: number; z: number; yaw: number; seen: number; speed: number; cone?: THREE.Mesh; pool?: THREE.Mesh; aim: number }
const actors = new Map<number, Actor>();
const ACCESSORIES = ['Hair_Short', 'Hair_Buzz', 'Hair_Long', 'Hair_Bun', 'Cap', 'Vest', 'Apron', 'Headphones', 'Flashlight'];
const matCache = new Map<string, THREE.Material>();
let blobTex: THREE.Texture, poolTex: THREE.Texture;

export function resetVenue() { for (const a of actors.values()) scene?.remove(a.root); actors.clear(); seenSales.clear(); floaters = []; }
/** Big centre-screen text for DROP feedback ("PERFECT!"). */
export function shout(text: string, color: string, time: number) { floaters.push({ wx: new THREE.Vector3(), text, color, born: time, big: true }); }

function recolour(src: THREE.Material, hex: string) {
  const k = `${src.uuid}|${hex}`; let m = matCache.get(k);
  if (!m) { m = src.clone(); (m as THREE.MeshStandardMaterial).color.set(hex); matCache.set(k, m); }
  return m;
}
function makeActor(look: Look): Actor {
  const root = new THREE.Group(), g = look.female ? humans.f : humans.m;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, color: 0x000000, opacity: .55 }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = .015; root.add(blob);
  const a: Actor = { root, real: !!g, acts: new Map(), cur: '', x: 0, z: 0, yaw: 0, seen: frame, speed: 0, aim: 0 };
  if (g) {
    const model = SkeletonUtils.clone(g.scene);
    model.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const name = (m.material as THREE.Material).name, col = name === 'Shirt' ? look.shirt : name === 'Pants' ? look.pants : name === 'Skin' ? look.skin : name === 'Hair' ? look.hair : '';
      if (col) m.material = recolour(m.material as THREE.Material, col);
    });
    for (const n of ACCESSORIES) { const o = model.getObjectByName(n); if (o) o.visible = n === look.hairStyle || look.acc.includes(n); }
    root.add(model);
    a.mixer = new THREE.AnimationMixer(model);
    for (const clip of g.animations) a.acts.set(clip.name, a.mixer.clipAction(clip));
  } else { // placeholder until the Blender models load
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.22, 1.05, 4, 10), recolour(PH_MAT, look.shirt)); body.position.y = .75; root.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), recolour(PH_MAT, look.skin)); head.position.y = 1.58; root.add(head);
  }
  scene.add(root); return a;
}
const PH_MAT = new THREE.MeshStandardMaterial({ roughness: .7 });
function play(a: Actor, name: string, fade = .3) {
  if (a.cur === name || !a.mixer) return;
  const next = a.acts.get(name) || a.acts.get('Idle'); if (!next) return;
  const prev = a.acts.get(a.cur);
  next.reset(); next.timeScale = 1; next.play();
  if (prev && prev !== next) next.crossFadeFrom(prev, fade, false);
  a.cur = name;
}
function actor(id: number, look: () => Look): Actor {
  let a = actors.get(id);
  if (a && !a.real && humans.m && humans.f) { scene.remove(a.root); a = undefined; actors.delete(id); }
  if (!a) { a = makeActor(look()); actors.set(id, a); a.x = NaN; }
  a.seen = frame; return a;
}
function guestLook(id: number, shirt: string): Look {
  const female = hash(id * 3 + 1) > .5;
  return { female, skin: pick(SKINS, hash(id * 31)), hair: pick(HAIRS, hash(id * 17)), shirt, pants: pick(PANTS, hash(id * 5)),
    hairStyle: female ? (hash(id * 11) > .45 ? 'Hair_Long' : 'Hair_Bun') : (hash(id * 11) > .4 ? 'Hair_Short' : 'Hair_Buzz'), acc: [] };
}
/** Move an actor toward a floor target (metres), turn it, and choose its animation. */
function drive(a: Actor, tx: number, tz: number, k: number, dt: number, idle: string, face?: number, y = 0) {
  if (Number.isNaN(a.x)) { a.x = tx; a.z = tz; }
  const px = a.x, pz = a.z; a.x += (tx - a.x) * k; a.z += (tz - a.z) * k;
  const vx = a.x - px, vz = a.z - pz, sp = Math.hypot(vx, vz) / Math.max(dt, 1e-3);
  a.speed += (sp - a.speed) * .25;
  const walking = a.speed > .35;
  const want = walking ? Math.atan2(vx, vz) : face ?? a.yaw;
  a.yaw += Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)) * Math.min(1, dt * 8);
  a.root.position.set(a.x, y, a.z); a.root.rotation.y = a.yaw;
  play(a, walking ? 'Walk' : idle);
  const w = a.acts.get('Walk'); if (w && a.cur === 'Walk') w.timeScale = Math.min(2, Math.max(.6, a.speed / .87));
}

// ---------------------------------------------------------------- setup
function init(cv: HTMLCanvasElement) {
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  scene = new THREE.Scene(); scene.background = new THREE.Color('#050409');
  const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .35;
  camera = new THREE.PerspectiveCamera(28, 1, 1, 260);
  composer = new EffectComposer(R); composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .85, .55, .78); composer.addPass(bloom); composer.addPass(new OutputPass());
  ov = document.createElement('canvas'); Object.assign(ov.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
  cv.after(ov); ox = ov.getContext('2d')!; bindControls(cv);
  blobTex = radialTex('rgba(255,255,255,.9)'); poolTex = radialTex();

  hemi = new THREE.HemisphereLight('#6a5a9a', '#0b0710', .5); scene.add(hemi);
  key = new THREE.DirectionalLight('#c9c4ff', .5); key.position.set(GW * S * .2, 22, GH * S * 1.1); key.target.position.set(GW * S / 2, 0, GH * S / 2);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 60 }); key.shadow.bias = -.0005; key.shadow.normalBias = .02;
  scene.add(key, key.target);
  stageWash = new THREE.PointLight('#ff4fb4', 30, 16, 1.6); stageWash.position.copy(P(9, 3.4, 3)); scene.add(stageWash);

  const loader = new GLTFLoader(), base = import.meta.env.BASE_URL + 'models/';
  loader.loadAsync(base + 'furniture.glb').then(g => { furniture = g; placed = false; }).catch(e => console.warn('furniture.glb', e));
  loader.loadAsync(base + 'human_m.glb').then(g => { humans.m = g; }).catch(e => console.warn('human_m.glb', e));
  loader.loadAsync(base + 'human_f.glb').then(g => { humans.f = g; }).catch(e => console.warn('human_f.glb', e));
}

const std = (color: string, rough = .7, metal = 0, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const glow = (color: string, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });
function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; roomG!.add(m); return m;
}

function buildRoom(club: { id: ClubId }) {
  if (roomG) { scene.remove(roomG); roomG.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); } }); }
  roomG = new THREE.Group(); scene.add(roomG); placed = false; signKey = ''; heads.length = 0; lasers.length = 0; warmLights.length = 0; candles.length = 0; ledMats.length = 0;
  const T = THEME[club.id], RW = GW * S, RD = GH * S;
  scene.fog = new THREE.FogExp2(T.fog, .008);

  // floor + street outside the open front
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), std('#ffffff', T.floor === 'marble' ? .28 : T.floor === 'planks' ? .6 : .45, 0, { map: TEX[T.floor]() }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(RW / 2, 0, RD / 2); fl.receiveShadow = true; roomG.add(fl);
  const street = new THREE.Mesh(new THREE.PlaneGeometry(RW + 20, 9), std('#101014', .9)); street.rotation.x = -Math.PI / 2; street.position.set(RW / 2, -.02, RD + 4.5); street.receiveShadow = true; roomG.add(street);
  box(RW, .12, .3, std('#2a2a30', .8), RW / 2, .06, RD + .15, false); // threshold / curb
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1.5 * S, 4.6 * S), std('#5c0c20', .95)); carpet.rotation.x = -Math.PI / 2; carpet.position.copy(P(9.15, 14.1, .012)); carpet.receiveShadow = true; roomG.add(carpet);

  // walls (back along x at z=0, left along z at x=0); front and right are cut away for the camera
  const wallMat = T.wall === 'glass' ? std('#0d0c16', .2, .2) : std('#ffffff', T.wall === 'metal' ? .45 : .85, T.wall === 'metal' ? .55 : 0, { map: TEX[T.wall]() });
  const leftMat = T.wall === 'glass' ? std('#18142a', .55) : wallMat.clone(); if (T.wall !== 'glass') (leftMat as THREE.MeshStandardMaterial).map = TEX[T.wall]();
  if ((leftMat as THREE.MeshStandardMaterial).map) (leftMat as THREE.MeshStandardMaterial).map!.repeat.set(RD / 3, WALL / 3);
  box(RW + .3, WALL, .3, wallMat, RW / 2 - .15, WALL / 2, -.15);
  box(.3, WALL, RD, leftMat, -.15, WALL / 2, RD / 2);
  box(RW + .3, .18, .34, std('#0b0a10', .5, .4), RW / 2 - .15, WALL + .09, -.15); box(.34, .18, RD, std('#0b0a10', .5, .4), -.15, WALL + .09, RD / 2);
  box(RW, .14, .04, std('#0b0a10', .5), RW / 2, .07, .02, false); box(.04, .14, RD, std('#0b0a10', .5), .02, .07, RD / 2, false);
  if (T.wall === 'glass') { // floor-to-ceiling windows over the CBD
    const city = new THREE.Mesh(new THREE.PlaneGeometry(RW, WALL - .6), new THREE.MeshBasicMaterial({ map: cityTexture(), toneMapped: false, color: '#9a8fb8' })); city.position.set(RW / 2, WALL / 2 + .3, .02); roomG.add(city);
    for (let i = 0; i <= 9; i++) box(.08, WALL - .6, .12, std('#2c2b38', .3, .8), i * RW / 9, WALL / 2 + .3, .06, false);
  }
  if (T.wall === 'brick') for (const y of [WALL - .45, WALL - .7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, RW, 12), std('#3a3436', .4, .8)); p.rotation.z = Math.PI / 2; p.position.set(RW / 2, y, .35); roomG.add(p); }
  if (T.wall === 'metal') for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.55, .09, 10, 28), std('#8a9bb0', .3, .9)); r.rotation.y = Math.PI / 2; r.position.copy(P(0, 10.8 + i * 1.1, 3.4)); r.position.x = .05; roomG.add(r);
    const sea = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), new THREE.MeshBasicMaterial({ color: '#16406a', toneMapped: false })); sea.rotation.y = Math.PI / 2; sea.position.set(.02, 3.4, r.position.z); roomG.add(sea); }

  // partition rooms: office (back-left), stock (front-left), WC (front-right)
  const room = (x0: number, z0: number, x1: number, z1: number, h: number, col: string) => {
    const w = (x1 - x0) * S, d = (z1 - z0) * S, m = T.wall === 'glass' ? std('#2a2536', .6) : std('#ffffff', .85, T.wall === 'metal' ? .5 : 0, { map: TEX[T.wall]() });
    if (m.map) m.map.repeat.set(Math.max(w, d) / 3, h / 3);
    box(w, h, d, m, (x0 + x1) / 2 * S, h / 2, (z0 + z1) / 2 * S);
    box(w + .1, .1, d + .1, std('#3a3644', .55, .2), (x0 + x1) / 2 * S, h + .05, (z0 + z1) / 2 * S);
    const strip = glow(col, 1.6); box(w, .03, .03, strip, (x0 + x1) / 2 * S, h - .08, z1 * S + .02, false); box(.03, .03, d, strip, x1 * S + .02, h - .08, (z0 + z1) / 2 * S, false);
  };
  room(.2, .2, 3.6, 2.6, 3.0, '#8f6bff'); room(.2, 10.2, 2.8, 13.6, 2.8, '#f6c66b'); room(14.2, 10.2, 17.8, 12.8, 2.8, '#6cc4ff');
  // office window with a warm desk lamp glow
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(.9), toneMapped: false })); win.position.set(1.2 * S, 1.7, 2.6 * S + .01); roomG.add(win);

  // DJ riser with a lit edge
  box(5.6 * S, .45, 2.6 * S, std('#15131c', .5, .2), 9 * S, .225, 1.6 * S);
  const edge = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff4fb4', emissiveIntensity: 3 }); ledMats.push(edge);
  box(5.6 * S, .04, .04, edge, 9 * S, .43, 2.9 * S + .02, false);
  // VIP platform
  box(3.6 * S, .14, 2.2 * S, std('#1d1424', .35, .1), 16 * S, .07, 1.5 * S);
  box(3.6 * S, .025, .025, glow('#f6c66b', 1.5), 16 * S, .14, 2.6 * S + .01, false); box(.025, .025, 2.2 * S, glow('#f6c66b', 1.5), 14.2 * S - .01, .14, 1.5 * S, false);

  // LED dance floor: 16 x 12 tiles over gx 5..13, gy 3..9
  const tg = new THREE.BoxGeometry(.7, .05, .7);
  floorTiles = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ toneMapped: false }), 16 * 12);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 16; i++) for (let j = 0; j < 12; j++) { m4.makeTranslation(5 * S + .375 + i * .75, .03, 3 * S + .375 + j * .75); floorTiles.setMatrixAt(i * 12 + j, m4); floorTiles.setColorAt(i * 12 + j, new THREE.Color(0)); }
  roomG.add(floorTiles);
  box(8 * S + .1, .02, 6 * S + .1, std('#050508', .2, .6), 9 * S, .01, 6 * S, false);
  // LED wall behind the DJ: 28 x 9 cells
  ledWall = new THREE.InstancedMesh(new THREE.PlaneGeometry(.26, .22), new THREE.MeshBasicMaterial({ toneMapped: false }), 28 * 9);
  for (let c = 0; c < 28; c++) for (let r = 0; r < 9; r++) { m4.makeTranslation(9 * S - 3.9 + c * .289, 1.0 + r * .255, .04); ledWall.setMatrixAt(c * 9 + r, m4); ledWall.setColorAt(c * 9 + r, new THREE.Color(0)); }
  roomG.add(ledWall); box(8.4, 2.5, .06, std('#050407', .6), 9 * S, 2.02, .02, false);

  // neon BAR sign on the left wall
  barSign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .9), new THREE.MeshBasicMaterial({ map: signTexture('BAR', '#ff5fae', 'neon'), transparent: true, toneMapped: false, depthWrite: false }));
  barSign.rotation.y = Math.PI / 2; barSign.position.set(.04, 4.25, 6.6 * S); roomG.add(barSign);
  // gig posters on the back wall
  ['Kalu', 'Mira', 'Rhea', 'Orion'].forEach((n, i) => {
    const g = Object.values(GENRE)[i], m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), std('#ffffff', .6, 0, { map: posterTexture(n, g) }));
    m.position.set((i < 2 ? 4.3 + i * .8 : 12.2 + (i - 2) * .8) * S, 2.0, .03); roomG!.add(m);
  });

  // trusses, moving heads (real spot lights), beams
  for (let i = 0; i < 4; i++) {
    const fixture = P(5.6 + i * 2.25, 2.6, WALL - .85);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(.14, .18, .34, 14), std('#121216', .4, .6)); head.position.copy(fixture); roomG.add(head);
    const light = new THREE.SpotLight('#ffffff', 300, 30, .2, .55, 1.2); light.position.copy(fixture); roomG.add(light, light.target);
    const beam = new THREE.Mesh(beamGeo, beamMat('#ffffff')); beam.position.copy(fixture); roomG.add(beam);
    heads.push({ light, beam, fixture, tgt: new THREE.Vector3() });
  }
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 4, 1, true), new THREE.MeshBasicMaterial({ color: '#3dff7a', toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.visible = false; roomG.add(l); lasers.push(l); }
  // disco ball + sparkles
  disco = new THREE.Mesh(new THREE.IcosahedronGeometry(.42, 3), std('#ffffff', .12, 1, { flatShading: true, envMapIntensity: 2.5 })); disco.position.copy(P(9, 6, WALL - .7)); roomG.add(disco);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .5), std('#888', .5, .5)); cord.position.copy(P(9, 6, WALL - .2)); roomG.add(cord);
  const sp = new Float32Array(240 * 3); for (let i = 0; i < 240; i++) { const a = hash(i) * 7, r = 3 + hash(i + 7) * 9; sp[i * 3] = Math.cos(a) * r; sp[i * 3 + 1] = hash(i + 3) * 4 - 2.4; sp[i * 3 + 2] = Math.sin(a) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sparkles = new THREE.Points(sg, new THREE.PointsMaterial({ size: .07, map: poolTex, color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); sparkles.position.copy(disco.position); roomG.add(sparkles);
  haze = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .12, toneMapped: false }));
  haze.rotation.x = -Math.PI / 2; haze.position.copy(P(9, 6, 2.6)); roomG.add(haze);

  // warm practicals: back bar wash, lounge pendants
  for (const gy of [4.5, 6.6, 8.7]) { const l = new THREE.PointLight('#ffb36b', 14, 9, 1.8); l.position.copy(P(.9, gy, 2.8)); roomG.add(l); warmLights.push(l); }
  for (let i = 0; i < 3; i++) { const l = new THREE.PointLight('#ffcf8a', 9, 6, 1.8); l.position.copy(P(16.05, 4.3 + i * 1.9, 2.2)); roomG.add(l); warmLights.push(l); }
  const street1 = new THREE.PointLight('#ffd9a0', 12, 10, 1.6); street1.position.copy(P(9.15, 15.6, 3)); roomG.add(street1);
  builtClub = club.id; R!.shadowMap.needsUpdate = true;
}

/** Furniture from furniture.glb, cloned into the layout once the file has loaded. */
function placeFurniture(club: { id: ClubId }) {
  if (!furniture || !roomG || placed) return;
  placed = true;
  const T = THEME[club.id], src = (n: string) => furniture!.scene.getObjectByName(n);
  const put = (name: string, gx: number, gy: number, rot = 0, y = 0, sx = 1) => {
    const s = src(name); if (!s) return null;
    const o = s.clone(true); o.position.copy(P(gx, gy, y)); o.rotation.set(0, rot, 0); o.scale.x *= sx;
    o.traverse(c => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat.name === 'SofaFabric') m.material = recolour(mat, T.sofa);
      if (['LedStrip', 'BoothLED', 'DoorSign'].includes(mat.name)) { const c2 = mat.clone(); m.material = c2; ledMats.push(c2); if (mat.name === 'DoorSign') c2.userData.fixed = true; }
      if (mat.name === 'Candle') candles.push(m);
    });
    roomG!.add(o); return o;
  };
  // bar: counter modules along the room (rotated so the guest side faces +x), back bar on the wall, stools
  const n = 10, span = 6.6 * S;
  for (let i = 0; i < n; i++) put('BarCounter', 2.55, 3.2 + (i + .5) * 6.6 / n, Math.PI / 2, 0, span / n / 1.0);
  for (let i = 0; i < 5; i++) put('BackBar', .2 + .4 / S / 2 + .02, 3.3 + (i + .5) * 6.6 / 5, Math.PI / 2, 0, 6.6 * S / 5 / 2.0);
  for (let i = 0; i < 9; i++) put('BarStool', 3.12, 3.55 + i * .75);
  // DJ stage
  put('DJBooth', 9, 2.35, 0, .45); put('Speaker', 6.75, 1.0, 0, .45); put('Speaker', 11.25, 1.0, 0, .45);
  put('Speaker', 4.85, 3.05, Math.PI / 6); put('Speaker', 13.15, 3.05, -Math.PI / 6);
  for (let i = 0; i < 4; i++) put('MovingHead', 5.6 + i * 2.25, 2.6, 0, WALL - .7);
  put('Truss', 9, 2.6, 0, WALL - .5);
  // lounge: sofas facing +x, marble tables, armchairs across, rugs, pendant lamps
  for (let i = 0; i < 3; i++) {
    const gy = 4.3 + i * 1.9;
    put('Rug', 15.6, gy, Math.PI / 2, .005); put('Sofa', 14.47, gy, Math.PI / 2); put('LoungeTable', 16.05, gy); put('Armchair', 16.95, gy, -Math.PI / 2);
    put('PendantLamp', 16.05, gy, 0, 2.2);
  }
  // VIP
  put('Rug', 16, 1.5, 0, .145); put('Sofa', 16, .75, 0, .14); put('LoungeTable', 16, 1.75, 0, .14); put('Armchair', 14.9, 1.6, Math.PI / 2, .14); put('Armchair', 17.15, 1.6, -Math.PI / 2, .14);
  for (const [a, b] of [[14.25, 2.55], [15.5, 2.55], [17.2, 2.55]] as const) put('Stanchion', a, b, 0, .14);
  // entrance rope line
  for (const [a, b] of [[8.2, 12.4], [8.2, 13.6], [10.1, 12.4], [10.1, 13.6]] as const) put('Stanchion', a, b);
  put('Rope', 8.2, 13.0, Math.PI / 2, 0, 1.2 * S / 1.2); put('Rope', 10.1, 13.0, Math.PI / 2, 0, 1.2 * S / 1.2);
  // doors on the partition rooms
  put('Door', 1.9, 2.6, 0); put('Door', 2.8, 11.9, Math.PI / 2); put('Door', 16, 12.8, 0);
  // decor: plants, high tables around the floor
  for (const [a, b] of [[4.4, .6], [13.6, .6], [4.4, 12.9], [13.7, 12.9], [.7, 2.95], [17.4, 9.6], [3.3, 12.9], [13.9, 3.0]] as const) put('Plant', a, b, hash(a * 9 + b) * 6);
  for (const [a, b] of [[4.2, 10.3], [6.4, 10.6], [11.8, 10.6], [13.6, 9.7]] as const) put('CocktailTable', a, b);
  R!.shadowMap.needsUpdate = true;
}

const beamGeo = (() => { const g = new THREE.ConeGeometry(1, 1, 32, 1, true); g.translate(0, -.5, 0); return g; })();
function beamMat(color: string) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: .5 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 color; uniform float opacity; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge=pow(abs(dot(normalize(vN),normalize(vV))),2.); float along=pow(vUv.y,1.6); gl_FragColor=vec4(color*opacity*edge*along,1.); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}
function aimCone(m: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, radius: number) {
  const d = to.clone().sub(from), L = d.length(); m.position.copy(from);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); m.scale.set(radius, L, radius);
}
function signTexture(text: string, neon: string, style: 'neon' | 'wave' | 'marquee') {
  return tex(1024, 384, x => {
    const fs = text.length > 12 ? 110 : 150;
    x.font = style === 'marquee' ? `800 ${fs}px "Big Shoulders Display Variable", Impact, sans-serif` : `italic ${fs + 20}px "Instrument Serif", Georgia, serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const w = Math.min(980, x.measureText(text).width);
    if (style === 'marquee') { x.fillStyle = '#140f08'; x.fillRect(512 - w / 2 - 50, 80, w + 100, 224); for (let i = 0; i < 26; i++) for (const yy of [92, 292]) { x.fillStyle = '#fff2b0'; x.shadowColor = '#ffd36b'; x.shadowBlur = 14; x.beginPath(); x.arc(512 - w / 2 - 36 + (w + 72) * i / 25, yy, 7, 0, 7); x.fill(); } }
    x.shadowColor = neon; x.lineWidth = 7; x.strokeStyle = neon;
    if (style === 'neon') { x.shadowBlur = 30; x.beginPath(); x.roundRect(512 - w / 2 - 50, 70, w + 100, 244, 60); x.stroke(); }
    if (style === 'wave') { x.shadowBlur = 24; x.beginPath(); for (let i = 0; i <= 60; i++) { const px = 512 - w / 2 + w * i / 60, py = 300 + Math.sin(i / 4) * 12; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
    for (const b of [40, 18, 0]) { x.shadowBlur = b; x.fillStyle = b ? neon : style === 'marquee' ? '#ffe7a8' : '#fff4fb'; x.fillText(text, 512, 192, 980); }
  }, [1, 1]);
}
function posterTexture(name: string, col: string) {
  return tex(256, 360, x => {
    const g = x.createLinearGradient(0, 0, 0, 360); g.addColorStop(0, col); g.addColorStop(1, '#0b0a12'); x.fillStyle = g; x.fillRect(0, 0, 256, 360);
    x.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 12; i++) x.fillRect(0, i * 30, 256, 2);
    x.fillStyle = '#fff'; x.font = '600 18px "Inter Variable", sans-serif'; x.fillText('VELTRA CITY · LIVE', 20, 40);
    x.font = 'italic 76px "Instrument Serif", Georgia, serif'; x.fillText(name, 20, 300); x.font = '600 16px "Inter Variable", sans-serif'; x.fillText('DJ SET · 22:00', 20, 335);
  });
}

// ---------------------------------------------------------------- camera + overlay helpers
const target = new THREE.Vector3(9.2 * S, .4, 7.2 * S), V = new THREE.Vector3();
/** Player camera: wheel / pinch zooms, drag turns the view (clamped so the cutaway walls stay behind). */
const view = { zoom: 1, yaw: 0, pinch: 0 };
function bindControls(cv: HTMLCanvasElement) {
  const clamp = () => { view.zoom = Math.min(2.4, Math.max(.75, view.zoom)); view.yaw = Math.min(.55, Math.max(-.55, view.yaw)); };
  cv.addEventListener('wheel', e => { e.preventDefault(); view.zoom *= Math.exp(-e.deltaY * .0015); clamp(); }, { passive: false });
  const pts = new Map<number, { x: number; y: number }>();
  cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); p.x = e.clientX; p.y = e.clientY; const [c, d] = [...pts.values()], d1 = Math.hypot(c.x - d.x, c.y - d.y); if (d0 > 0) view.zoom *= d1 / d0; clamp(); return; }
    view.yaw -= (e.clientX - p.x) * .004; p.x = e.clientX; p.y = e.clientY; clamp();
  });
  const up = (e: PointerEvent) => pts.delete(e.pointerId);
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.style.touchAction = 'none';
}
let W = 0, H = 0;
function placeCamera(o: VenueOpts, t: number) {
  camera.aspect = W / H;
  const zoom = (o.zoom || 1) * (o.labels ? view.zoom : 1), dist = 44 / zoom * Math.max(1, 1.5 / camera.aspect);
  const drift = o.labels ? view.yaw : Math.sin(t / 9000) * .18; // title and club select: a slow cinematic sway
  const dir = new THREE.Vector3(Math.cos(.8 + drift), .86, Math.sin(.8 + drift) + .1).normalize();
  camera.position.copy(target).addScaledVector(dir, dist); camera.lookAt(target);
  camera.setViewOffset(W, H, -(o.dx || 0), -(o.dy || 0), W, H); camera.updateProjectionMatrix();
}
const scr = (v: THREE.Vector3): [number, number] => { V.copy(v).project(camera); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H]; };

// ---------------------------------------------------------------- the frame
export function renderVenue(cv: HTMLCanvasElement, o: VenueOpts, collectHits = false) {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  if (!R) init(cv);
  const pr = Math.min(o.touch ? 1.25 : 1.6, window.devicePixelRatio || 1);
  if (w !== W || h !== H || R!.getPixelRatio() !== pr) {
    W = w; H = h; R!.setPixelRatio(pr); R!.setSize(W, H, false); composer.setPixelRatio(pr); composer.setSize(W, H);
    ov.width = Math.round(W * pr); ov.height = Math.round(H * pr);
  }
  ov.style.filter = getComputedStyle(cv).filter;
  frame++;
  const t = o.time, dt = Math.min(.1, Math.max(0, (t - lastT) / 1000)) || 1 / 60; lastT = t;
  const club = o.club || { id: 'basement' as ClubId, name: 'NYXERON', neon: '#ff4fb4' }, T = THEME[club.id];
  if (builtClub !== club.id) buildRoom(club);
  placeFurniture(club);
  if (collectHits) hits = [];
  const live = !!o.live, party = live && !!o.dj, e = (o.energy ?? (party ? 55 : 15)) / 100;
  const bp = o.beat ? o.beat.pos : t / 470, beatI = Math.floor(bp), kick = Math.exp(-(bp % 1) * 5) * (party ? 1 : 0), barI = Math.floor(bp / 4);
  const pal = (o.djGenre && GENRECOL[o.djGenre]) || [club.neon, '#8c6dff'], neon = club.neon;
  const c0 = new THREE.Color(pal[0]), c1 = new THREE.Color(pal[1]), cn = new THREE.Color(neon);

  // ---- club sign (rebuilt only when the name / neon / style changes)
  const sk = `${club.id}|${club.name}|${neon}`;
  if (sk !== signKey) {
    signKey = sk; if (signMesh) roomG!.remove(signMesh);
    signMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.15), new THREE.MeshBasicMaterial({ map: signTexture(club.name, neon, T.sign), transparent: true, toneMapped: false, depthWrite: false }));
    signMesh.position.set(9 * S, 4.2, .06); roomG!.add(signMesh);
  }
  const flick = live ? .85 + .15 * (hash(Math.floor(t / 700)) > .93 ? Math.sin(t / 60) : 1) : 1;
  (signMesh.material as THREE.MeshBasicMaterial).color.setScalar((party ? 1.25 + kick * .5 : 1.05) * flick);
  (barSign.material as THREE.MeshBasicMaterial).color.setScalar(live ? 1.2 : .9);

  // ---- lighting: house lights by day, club lights at night
  hemi.intensity = live ? .55 : 1.2; key.intensity = live ? .6 : 1.5; scene.environmentIntensity = live ? .3 : .6;
  stageWash.color.copy(party ? c0 : cn); stageWash.intensity = party ? 25 + 50 * kick : live ? 14 : 6;
  for (const l of warmLights) l.intensity = live ? 11 : 6;
  for (const m of ledMats) if (!m.userData.fixed) { m.emissive.copy(party ? (beatI % 2 ? c1 : c0) : cn); m.emissiveIntensity = (party ? .9 + 1.4 * kick : live ? .8 : .5) * (m.name === 'BoothLED' ? .55 : 1); }
  for (const m of candles) { const mat = m.material as THREE.MeshStandardMaterial; mat.emissiveIntensity = 2 + Math.sin(t / 120 + m.id) * .4; }
  bloom.strength = live ? .6 + .2 * kick : .4;

  // ---- LED floor: pattern changes every bar (checker, ripple, sweep, sparkle)
  const fp = [c0, c1, cn, new THREE.Color('#f5b544'), new THREE.Color('#5fd39a')], tmp = new THREE.Color();
  for (let i = 0; i < 16; i++) for (let j = 0; j < 12; j++) {
    const cx = i - 7.5, cy = j - 5.5, pat = barI % 4;
    const k = pat === 0 ? (Math.floor(i / 2) + Math.floor(j / 2) + beatI) % 2 : pat === 1 ? Math.floor(Math.hypot(cx, cy) / 2 - bp * 2) & 1 : pat === 2 ? ((Math.floor(i / 2) - Math.floor(j / 2) + beatI * 2) % 5 + 5) % 5 === 0 ? 1 : 0 : hash(i * 31 + j * 7 + beatI) > .72 ? 1 : 0;
    tmp.copy(fp[(Math.floor(i / 2) * 3 + Math.floor(j / 2) * 5 + (live ? beatI : 0)) % fp.length]);
    tmp.multiplyScalar(party ? (k ? .32 + .75 * kick * (.6 + e) : .06) : live ? .05 : .03);
    floorTiles.setColorAt(i * 12 + j, tmp);
  }
  floorTiles.instanceColor!.needsUpdate = true;
  // ---- LED wall: equaliser bars jumping on the kick
  for (let c = 0; c < 28; c++) {
    const lvl = party ? Math.floor((.35 + .65 * Math.abs(Math.sin(c * 1.7 + beatI * 2.3))) * (.45 + .55 * kick + e * .3) * 9) : live ? 1 : 0;
    for (let r = 0; r < 9; r++) { tmp.set(r >= 7 ? '#ff4f64' : r >= 6 ? '#ffcc33' : pal[c % 2]).multiplyScalar(r < lvl ? 1.6 : .03); ledWall.setColorAt(c * 9 + r, tmp); }
  }
  ledWall.instanceColor!.needsUpdate = true;

  // ---- moving heads, lasers, disco ball, haze
  heads.forEach((hd, i) => {
    const on = party, a = t / (1500 + i * 230) + i * 1.3 + (barI % 2) * Math.PI;
    hd.tgt.copy(P(9 + Math.cos(a) * 3.4, 6 + Math.sin(a * 1.2) * 2.4, 0));
    hd.light.visible = on; hd.beam.visible = on;
    if (!on) return;
    const col = i % 2 ? c1 : c0; hd.light.color.copy(col); hd.light.intensity = 160 + 260 * e + 200 * kick; hd.light.target.position.copy(hd.tgt);
    aimCone(hd.beam, hd.fixture, hd.tgt, .9 + .5 * e); const u = (hd.beam.material as THREE.ShaderMaterial).uniforms; u.color.value.copy(col); u.opacity.value = .16 + .22 * e + .25 * kick;
  });
  lasers.forEach((l, i) => {
    l.visible = party && e > .4; if (!l.visible) return;
    const from = P(9, .1, 3.2), to = P(4.5 + i / 8 * 9 + Math.sin(t / 600 + i) * .9, 10 + Math.cos(t / 800 + i * .7) * 1.2, .1);
    const d = to.clone().sub(from); l.position.copy(from).addScaledVector(d, .5); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); l.scale.y = d.length();
    (l.material as THREE.MeshBasicMaterial).color.set(i % 2 ? '#3dff7a' : pal[1]).multiplyScalar(1.5 + 2 * kick);
  });
  disco.visible = sparkles.visible = party || !!o.dj; disco.rotation.y = t / 2400; sparkles.rotation.y = t / 2200;
  (sparkles.material as THREE.PointsMaterial).opacity = party ? .5 + .5 * kick : .2;
  haze.visible = party; (haze.material as THREE.MeshBasicMaterial).color.copy(c0).multiplyScalar(.6 + .8 * e);

  // ---- people
  const seenFirst = frame;
  if (o.staff) {
    const nb = o.staff.bartenders;
    for (let i = 0; i < nb; i++) {
      const a = actor(8000 + i, () => ({ female: i % 2 === 1, skin: pick(SKINS, hash(i * 7 + 3)), hair: pick(HAIRS, hash(i * 5 + 1)), shirt: '#ece8f6', pants: '#151517', hairStyle: i % 2 ? 'Hair_Bun' : 'Hair_Short', acc: ['Apron'] }));
      const p = P(2.55 - .62 / S, 3.6 + (i + .5) * (5.8 / Math.max(1, nb))); // behind the counter (Blender notes: origin 0.62 m back)
      drive(a, p.x, p.z, 1, dt, live ? 'Serve' : 'Idle', Math.PI / 2);
    }
    if (o.dj) {
      const L = DJLOOK[o.dj], id = 8100 + Object.keys(DJLOOK).indexOf(o.dj);
      const a = actor(id, () => ({ female: DJFEMALE[o.dj!], skin: L.skin, hair: L.hair, shirt: L.shirt, pants: '#141416', hairStyle: DJFEMALE[o.dj!] ? 'Hair_Long' : o.dj === 'kalu' ? 'Hair_Buzz' : 'Hair_Short', acc: o.dj === 'kalu' ? ['Headphones', 'Cap'] : ['Headphones'] }));
      const p = P(9, 2.35 - .78 / S); drive(a, p.x, p.z, 1, dt, live ? 'DJ' : 'Idle', 0, .45);
      beatSync(a, 'DJ', bp, 0);
    }
  }
  // guards: from the sim's Security FSM at night, a fake patrol during the day / title
  const guards: { id: number; x: number; y: number; state: string; target?: { x: number; y: number } }[] = [];
  if (o.guards) {
    const byId = new Map((o.guests || []).map(g => [g.id, g]));
    for (const gd of o.guards) { const tg = gd.target != null ? byId.get(gd.target) : undefined; guards.push({ id: gd.id, x: gd.x, y: gd.y, state: gd.state, target: tg ? guestSpot(tg) : undefined }); }
  } else if (o.staff && o.staff.security > 0) {
    guards.push({ id: 0, x: 9.1, y: 12.9, state: 'door' });
    for (let i = 1; i < o.staff.security; i++) {
      const k = ((t / 2400 + i * 3) % PATROL.length), a = PATROL[Math.floor(k)], b = PATROL[(Math.floor(k) + 1) % PATROL.length], f = k % 1;
      guards.push({ id: i, x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, state: 'patrol' });
    }
  }
  const guardDraw: { a: Actor; state: string; target?: { x: number; y: number } }[] = [];
  for (const gd of guards) {
    const a = actor(-1 - gd.id, () => ({ female: false, skin: pick(SKINS, hash(gd.id * 13 + 2)), hair: '#111', shirt: '#141418', pants: '#141418', hairStyle: 'Hair_Buzz', acc: ['Vest', 'Cap', 'Flashlight'] }));
    const p = P(gd.x, gd.y), door = gd.state === 'door';
    drive(a, p.x, p.z, o.guards ? .09 : 1, dt, gd.state === 'calm' ? 'Calm' : 'Idle', door ? Math.PI + Math.sin(t / 900 + gd.id * 2) * .5 : a.yaw + Math.sin(t / 700 + gd.id) * .01);
    if (!a.cone) {
      a.cone = new THREE.Mesh(beamGeo, beamMat('#fff6d6')); scene.add(a.cone);
      a.pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: poolTex, color: new THREE.Color('#fff2cc').multiplyScalar(.28), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      a.pool.rotation.x = -Math.PI / 2; scene.add(a.pool);
    }
    const from = new THREE.Vector3(a.x + Math.sin(a.yaw) * .35, 1.1, a.z + Math.cos(a.yaw) * .35), to = new THREE.Vector3(a.x + Math.sin(a.yaw) * 3.2, 0, a.z + Math.cos(a.yaw) * 3.2);
    a.cone.visible = a.pool!.visible = live; aimCone(a.cone, from, to, .55); (a.cone.material as THREE.ShaderMaterial).uniforms.opacity.value = .22;
    a.pool!.position.set(to.x, .02, to.z); a.pool!.scale.setScalar(1.5);
    guardDraw.push({ a, state: gd.state, target: gd.target });
  }
  // guests
  const moods: { a: Actor; mood: string | null; fight?: boolean; order?: BarOrder; id: number }[] = [];
  if (o.guests) {
    const barIdx = new Map((o.bar || []).map((b, i) => [b.guestId, { b, i }]));
    const seats = seatSlots(), taken = new Set<number>();
    for (const g of o.guests) {
      const bq = barIdx.get(g.id), spot = guestSpot(g);
      const a = actor(g.id, () => guestLook(g.id, SEGCOL[g.seg]));
      const matched = !!o.djGenre && DATA.segments[g.seg].genre === o.djGenre, rowdy = g.drunk >= DATA.ai.rowdyDrunk && !g.fighting;
      if (bq) {
        const p = P(3.55 + Math.floor(bq.i / 9) * .45, 3.6 + ((bq.i * 2.35) % 6.0));
        drive(a, p.x, p.z, .16, dt, 'Idle', -Math.PI / 2);
      } else if (spot.seat) {
        let si = Math.floor(hash(g.id * 7) * seats.length); for (let k = 0; k < seats.length && taken.has(si); k++) si = (si + 1) % seats.length; taken.add(si);
        const st = seats[si]; drive(a, st.x, st.z, .08, dt, 'Sit', st.face, 0);
      } else {
        const p = P(spot.x, spot.y);
        drive(a, p.x, p.z, .06, dt, g.fighting ? 'Fight' : matched && party && e > .45 && (beatI + g.id) % 8 < 4 ? 'DanceHype' : party || matched ? 'Dance' : 'Idle', Math.PI + (hash(g.id) - .5) * .9);
        beatSync(a, a.cur, bp, hash(g.id * 3) * .25);
      }
      a.root.rotation.z = rowdy ? Math.sin(t / 220 + g.id) * .08 : 0;
      moods.push({ a, id: g.id, mood: g.sat < 35 ? 'sad' : rowdy ? 'rowdy' : matched && party ? 'happy' : null, fight: g.fighting, order: bq?.b });
    }
  }
  if (o.queue) for (let i = 0; i < Math.min(o.queue, 28); i++) {
    const a = actor(9000 + i, () => guestLook(9000 + i, '#3e3a52')), p = P(8.3 + (i % 7) * .55, 14.5 + Math.floor(i / 7) * .5);
    drive(a, p.x, p.z, 1, dt, 'Idle', Math.PI);
  }
  // drop actors that are gone, advance animations
  for (const [k, a] of actors) {
    if (a.seen < seenFirst) { scene.remove(a.root); if (a.cone) scene.remove(a.cone, a.pool!); actors.delete(k); continue; }
    a.mixer?.update(dt);
  }

  // ---- render 3D
  placeCamera(o, t);
  composer.render(dt);

  // ---- 2D overlay: things that must stay readable and clickable
  ox.setTransform(ov.width / W, 0, 0, ov.height / H, 0, 0); ox.clearRect(0, 0, W, H);
  const hitK = o.touch ? 1.6 : 1, u = Math.max(.7, Math.min(1.4, H / 900));
  if (o.labels) {
    const label = (gx: number, gy: number, y: number, text: string, col = 'rgba(244,241,234,.8)') => { const [x, yy] = scr(P(gx, gy, y)); ox.font = `600 ${Math.round(11 * u)}px "Inter Variable", system-ui, sans-serif`; ox.textAlign = 'center'; ox.fillStyle = col; ox.letterSpacing = '2px'; ox.fillText(text, x, yy); ox.letterSpacing = '0px'; };
    label(1.9, 1.4, 3.35, 'OFFICE'); label(1.5, 11.9, 3.15, 'STOCK'); label(16, 11.5, 3.15, 'WC'); label(16, 1.5, 1.4, 'VIP · LV5', 'rgba(246,198,107,.9)');
  }
  if (o.ai) for (const g of guardDraw) {
    const col = AI_COL[g.state] || '#5fdca3', c = new THREE.Vector3(g.a.x, .03, g.a.z), r = DATA.ai.detectRadius * S;
    if (g.state !== 'door') { ox.setLineDash([5, 5]); ox.strokeStyle = col; ox.lineWidth = 1.5; ox.beginPath(); for (let k = 0; k <= 40; k++) { const [x, y] = scr(V.set(c.x + Math.cos(k / 40 * 6.283) * r, .03, c.z + Math.sin(k / 40 * 6.283) * r)); k ? ox.lineTo(x, y) : ox.moveTo(x, y); } ox.stroke(); ox.setLineDash([]); }
    if (g.target) { const [x0, y0] = scr(c), [x1, y1] = scr(P(g.target.x, g.target.y, .03)); ox.setLineDash([2, 4]); ox.strokeStyle = col; ox.lineWidth = 2; ox.beginPath(); ox.moveTo(x0, y0); ox.lineTo(x1, y1); ox.stroke(); ox.setLineDash([]); }
    const tag = GUARD_TAG[g.state] || g.state, fs = Math.round(10 * u), [x, y] = scr(V.set(g.a.x, 2.35, g.a.z));
    ox.font = `700 ${fs}px "Inter Variable", system-ui, sans-serif`; const tw = ox.measureText(tag).width + 12;
    ox.fillStyle = 'rgba(8,8,12,.85)'; ox.beginPath(); ox.roundRect(x - tw / 2, y - fs - 4, tw, fs + 8, 5); ox.fill(); ox.strokeStyle = col; ox.lineWidth = 1; ox.stroke();
    ox.fillStyle = col; ox.textAlign = 'center'; ox.fillText(tag, x, y);
  }
  for (const m of moods) {
    const [x, y] = scr(V.set(m.a.x, 2.05, m.a.z));
    if (m.order) {
      const R0 = 11 * u, cy = scr(V.set(m.a.x, 2.45, m.a.z))[1], col = DRINKCOL[m.order.drink], late = m.order.waited >= 2;
      ox.fillStyle = 'rgba(10,10,16,.92)'; ox.beginPath(); ox.arc(x, cy, R0, 0, 7); ox.fill(); ox.lineWidth = 2; ox.strokeStyle = late ? '#ff5f6d' : col; ox.stroke();
      ox.fillStyle = col; ox.beginPath(); ox.moveTo(x - R0 * .42, cy - R0 * .42); ox.lineTo(x + R0 * .42, cy - R0 * .42); ox.lineTo(x + R0 * .28, cy + R0 * .48); ox.lineTo(x - R0 * .28, cy + R0 * .48); ox.closePath(); ox.fill();
      if (collectHits) hits.push({ type: 'serve', guestId: m.id, x, y: cy, r: (R0 + 8) * hitK });
    } else if (m.fight) {
      const [fx, fy] = scr(V.set(m.a.x, .9, m.a.z)), Rr = 26 * u + Math.abs(Math.sin(t / 160)) * 6;
      ox.strokeStyle = '#ff5f6d'; ox.lineWidth = 2; ox.beginPath(); ox.arc(fx, fy, Rr, 0, 7); ox.stroke();
      ox.fillStyle = '#ff5f6d'; ox.beginPath(); ox.arc(x, y - 8, 10 * u, 0, 7); ox.fill(); ox.fillStyle = '#1a0306'; ox.font = `800 ${Math.round(13 * u)}px "Inter Variable", sans-serif`; ox.textAlign = 'center'; ox.textBaseline = 'middle'; ox.fillText('!', x, y - 7); ox.textBaseline = 'alphabetic';
      if (collectHits) hits.push({ type: 'fight', guestId: m.id, x: fx, y: fy, r: (Rr + 18) * hitK });
    } else if (m.mood === 'sad') { ox.fillStyle = '#ff6b6b'; ox.font = `800 ${Math.round(13 * u)}px "Inter Variable", sans-serif`; ox.textAlign = 'center'; ox.fillText('!', x, y); }
    else if (m.mood === 'rowdy') { ox.strokeStyle = '#f6c66b'; ox.lineWidth = 1.6; ox.beginPath(); for (let k = 0; k < 4; k++) ox.lineTo(x - 6 + k * 4, y - (k % 2) * 5); ox.stroke(); }
    else if (m.mood === 'happy' && ((t / 900 + m.id) % 7) < 1.1) { ox.fillStyle = '#f5b544'; ox.font = `600 ${Math.round(13 * u)}px sans-serif`; ox.textAlign = 'center'; ox.fillText('♪', x + 6, y); }
    if (o.ai && (m.mood === 'rowdy' || m.fight)) { const [lx, ly] = scr(V.set(m.a.x, .02, m.a.z)); ox.font = `700 ${Math.round(9 * u)}px "Inter Variable", sans-serif`; ox.textAlign = 'center'; ox.fillStyle = m.fight ? '#ff5f6d' : '#f6c66b'; ox.fillText(m.fight ? 'FIGHT' : 'ROWDY', lx, ly + 14); }
  }
  // floating sale feedback (+coin) and DROP shouts
  if (o.sales) for (const s of o.sales) {
    const k = `${s.tick}:${s.guestId}:${s.amount}`; if (seenSales.has(k)) continue; seenSales.add(k);
    const a = actors.get(s.guestId); if (!a || floaters.length > 40) continue;
    floaters.push({ wx: new THREE.Vector3(a.x, 2.1, a.z), text: `+${s.amount}`, color: s.by === 'ceo' ? '#5fdca3' : '#f6c66b', born: t });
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
    const [x, y] = scr(P(pin.gx, pin.gy, pin.z + .6)), R0 = 12 * u;
    ox.fillStyle = pin.color; ox.beginPath(); ox.arc(x, y, R0, 0, 7); ox.fill();
    ox.fillStyle = '#1a1000'; ox.font = `800 ${Math.round(R0 * 1.3)}px "Inter Variable", system-ui, sans-serif`; ox.textAlign = 'center'; ox.textBaseline = 'middle'; ox.fillText('!', x, y + 1); ox.textBaseline = 'alphabetic';
    if (collectHits) hits.push({ type: 'pin', alertId: pin.id, x, y, r: (R0 + 6) * hitK });
  }
}

/** Dancing and DJ clips are 2 beats long: drive their time from the music clock so the crowd moves on the beat. */
function beatSync(a: Actor, clip: string, bp: number, offset: number) {
  if (!a.mixer || (clip !== 'Dance' && clip !== 'DanceHype' && clip !== 'DJ')) return;
  const act = a.acts.get(clip); if (!act) return;
  act.timeScale = 0; act.time = (((bp + offset) / 2) % 1) * act.getClip().duration;
}
/** Seats in the lounge: three per sofa (facing +x), one per armchair (facing -x), plus the VIP sofa. */
let seatCache: { x: number; z: number; face: number }[] | null = null;
function seatSlots() {
  if (seatCache) return seatCache;
  const out: { x: number; z: number; face: number }[] = [];
  for (let i = 0; i < 3; i++) { const gy = 4.3 + i * 1.9; for (const dz of [-.6, 0, .6]) out.push({ x: 14.47 * S + .075, z: gy * S + dz, face: Math.PI / 2 }); out.push({ x: 16.95 * S - .075, z: gy * S, face: -Math.PI / 2 }); }
  return (seatCache = out);
}
