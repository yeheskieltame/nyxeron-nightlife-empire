/* Isometric club renderer. Reads sim state, never mutates it. Canvas 2D, no image assets.
   v0.3 (Devlog 02): three club themes (brick cellar / harbor warehouse / glass rooftop), the club's own neon sign,
   beat-synced lights (LED floor, LED wall, moving heads, lasers, disco ball, haze), real furniture instead of plain
   boxes, security with hi-vis vest + flashlight cone, and an AI view that shows each guard's FSM state and radius. */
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
const GENRECOL: Record<string, string[]> = {
  'Hip-hop': [GENRE['Hip-hop'], '#ffc24b'], House: [GENRE.House, '#9b7bff'], EDM: [GENRE.EDM, '#4cc9f0'], Techno: [GENRE.Techno, '#f3effa'],
};
/** Per-club look: walls, floor, furniture accent. The sign colour comes from the player's chosen neon. */
const THEME: Record<ClubId, { wallA: string; wallB: string; line: string; floorA: string; floorB: string; sofa: string; wood: string; sign: 'neon' | 'wave' | 'marquee' }> = {
  basement: { wallA: '#2a1420', wallB: '#20101a', line: 'rgba(255,140,120,.10)', floorA: '#16101c', floorB: '#1a1222', sofa: '#7a1f4a', wood: '#6b3f26', sign: 'neon' },
  pier: { wallA: '#12233a', wallB: '#0d1a2c', line: 'rgba(120,200,255,.09)', floorA: '#0f1620', floorB: '#121b27', sofa: '#1f5e74', wood: '#5a4632', sign: 'wave' },
  skyline: { wallA: '#1a1830', wallB: '#141226', line: 'rgba(255,220,150,.08)', floorA: '#17131f', floorB: '#1c1726', sofa: '#6b5520', wood: '#3a2a20', sign: 'marquee' },
};
const GW = 18, GH = 14;
// shirt = the genre that guest wants to hear; premium wears white-ish House so they still stand out
const SEGCOL: Record<SegId, string> = { locals: GENRE['Hip-hop'], genz: GENRE.EDM, urban: GENRE.House, community: GENRE.Techno, premium: '#c9f0fb' };
const SKINS = ['#f0c7a5', '#e2b48f', '#c58c63', '#8d5a3b', '#f6d6bd', '#a46a45'];
const HAIRS = ['#1c1c1c', '#3b2416', '#c9a15b', '#e86ad0', '#5cc8e8', '#7a3b1e', '#f1edff'];
const PANTS = ['#2a2440', '#1f2f4d', '#3a2a22', '#24242a'];
const HIVIS = '#d8ff2e';
const GUARD_TAG: Record<string, string> = { door: 'DOOR · ID', patrol: 'PATROL', respond: 'RESPOND', calm: 'CALM', return: 'RETURN' };

function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }
export function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.min(255, Math.max(0, Math.round(v * f))));
  return '#' + ((1 << 24) + (c[0] << 16) + (c[1] << 8) + c[2]).toString(16).slice(1);
}
const alpha = (hex: string, a: number) => hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');

interface Drawable { x0: number; x1: number; y0: number; y1: number; draw: () => void }
/** Isometric painter's order from floor footprints: A is behind B when A ends before B starts on the x or the y axis.
    Pairs that cannot overlap on screen are skipped; touching footprints fall back to depth of the centres. O(n²), n ≈ 250. */
export function isoSort<T extends Omit<Drawable, 'draw'>>(list: T[]): T[] {
  const n = list.length, behind: number[][] = list.map(() => []);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = list[i], b = list[j];
    if (a.x1 - a.y0 <= b.x0 - b.y1 || b.x1 - b.y0 <= a.x0 - a.y1) continue; // apart on screen
    const ab = a.x1 <= b.x0 || a.y1 <= b.y0, ba = b.x1 <= a.x0 || b.y1 <= a.y0;
    if (ab && !ba) behind[j].push(i);
    else if (ba && !ab) behind[i].push(j);
    else if (!ab && !ba) { if (a.x0 + a.x1 + a.y0 + a.y1 < b.x0 + b.x1 + b.y0 + b.y1) behind[j].push(i); else behind[i].push(j); }
  }
  const state = new Uint8Array(n), out: T[] = [];
  const visit = (i: number) => { if (state[i]) return; state[i] = 1; for (const k of behind[i]) visit(k); state[i] = 2; out.push(list[i]); };
  for (let i = 0; i < n; i++) visit(i);
  return out;
}

const pos = new Map<number, { x: number; y: number; a: number }>();
const seenSales = new Set<string>();
let floaters: { x: number; y: number; text: string; color: string; born: number; big?: boolean }[] = [];
export let hits: Hit[] = [];
export function resetVenue() { pos.clear(); seenSales.clear(); floaters = []; }
/** Big centre-screen text for DROP feedback ("PERFECT!"). */
export function shout(text: string, color: string, time: number) { floaters.push({ x: -1, y: -1, text, color, born: time, big: true }); }

interface Person {
  gx: number; gy: number; look: { skin: string; hair: string; shirt: string; pants: string; cap?: string; phones?: boolean; vest?: boolean; apron?: boolean };
  opt: { bob?: number; id?: number; mood?: 'sad' | 'happy' | 'rowdy' | null; fight?: boolean; z?: number; fy?: number; order?: BarOrder; hands?: boolean; sit?: boolean; guard?: { state: string; a: number; target?: { x: number; y: number } } };
}

export function renderVenue(cv: HTMLCanvasElement, o: VenueOpts, collectHits = false) {
  const W = cv.clientWidth, H = cv.clientHeight || Math.round(W * .6), dpr = Math.min(2, window.devicePixelRatio || 1);
  if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const x = cv.getContext('2d')!; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const club = o.club || { id: 'basement' as ClubId, name: 'NYXERON', neon: '#ff4fb4' }, T = THEME[club.id];
  const bg = x.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, Math.max(W, H) * .75);
  bg.addColorStop(0, '#120c22'); bg.addColorStop(1, '#05030b'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
  if (collectHits) hits = [];
  const zoom = o.zoom || 1, hitK = o.touch ? 1.6 : 1;
  const tw = Math.min(W / ((GW + GH) / 2 + 1.2), (H / ((GW + GH) / 4 + 3.2)) * 2) * zoom, th = tw / 2;
  const ox = W / 2 + (GH - GW) * tw / 4 + (o.dx || 0), oy = (H - (GW + GH) * th / 2) / 2 + th * 2.2 + (o.dy || 0);
  const iso = (gx: number, gy: number, z = 0): [number, number] => [ox + (gx - gy) * tw / 2, oy + (gx + gy) * th / 2 - z * th];
  const path = (pts: [number, number][]) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); };
  const poly = (pts: [number, number][], fill: string | CanvasGradient, stroke?: string) => {
    path(pts); x.fillStyle = fill; x.fill(); if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1; x.stroke(); }
  };
  const line = (a: [number, number], b: [number, number], c: string, w: number) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); };
  const t = o.time, live = !!o.live, party = live && !!o.dj, e = (o.energy ?? (party ? 55 : 15)) / 100;
  const bp = o.beat ? o.beat.pos : t / 470, beatI = Math.floor(bp), kick = Math.exp(-(bp % 1) * 5) * (party ? 1 : 0), barI = Math.floor(bp / 4);
  const pal = (o.djGenre && GENRECOL[o.djGenre]) || [club.neon, '#8c6dff'];
  const neon = club.neon;

  // ---------- walls (club theme) ----------
  const WH = 3.4;
  poly([iso(0, 0, 0), iso(GW, 0, 0), iso(GW, 0, WH), iso(0, 0, WH)], T.wallA, 'rgba(255,255,255,.05)');
  poly([iso(0, 0, 0), iso(0, GH, 0), iso(0, GH, WH), iso(0, 0, WH)], T.wallB, 'rgba(255,255,255,.05)');
  x.save(); path([iso(0, 0, 0), iso(GW, 0, 0), iso(GW, 0, WH), iso(0, 0, WH)]); x.clip();
  if (club.id === 'basement') { // brick courses
    for (let r = 0; r < 14; r++) { const z = r * .25; line(iso(0, 0, z), iso(GW, 0, z), T.line, 1); for (let c = 0; c < 36; c++) { const gx = c * .5 + (r % 2) * .25; line(iso(gx, 0, z), iso(gx, 0, z + .25), T.line, 1); } }
    for (const z of [3.05, 3.2]) line(iso(0, 0, z), iso(GW, 0, z), '#3a2a2a', Math.max(2, th * .14)); // pipes
  } else if (club.id === 'pier') { // corrugated metal
    for (let c = 0; c < 72; c++) line(iso(c * .25, 0, 0), iso(c * .25, 0, WH), c % 2 ? T.line : 'rgba(0,0,0,.18)', 1.2);
  } else { // floor-to-ceiling glass with the CBD skyline behind it
    const sky = x.createLinearGradient(0, iso(0, 0, WH)[1], 0, iso(0, 0, 0)[1]); sky.addColorStop(0, '#0b1030'); sky.addColorStop(.7, '#2a1e4a'); sky.addColorStop(1, '#4a2550');
    poly([iso(0, 0, .35), iso(GW, 0, .35), iso(GW, 0, WH), iso(0, 0, WH)], sky);
    for (let b = 0; b < 26; b++) {
      const gx0 = b * .7, h = .9 + hash(b * 9) * 1.9, w = .4 + hash(b * 3) * .35;
      poly([iso(gx0, 0, .35), iso(gx0 + w, 0, .35), iso(gx0 + w, 0, .35 + h), iso(gx0, 0, .35 + h)], '#0a0a1c');
      for (let k = 0; k < 10; k++) if (hash(b * 31 + k) > .55) { const [wx, wy] = iso(gx0 + .08 + (k % 3) * .11, 0, .5 + Math.floor(k / 3) * .25); if (wy > iso(gx0, 0, .35 + h)[1]) { x.fillStyle = 'rgba(255,214,120,.6)'; x.fillRect(wx, wy, Math.max(1, tw * .04), Math.max(1, th * .07)); } }
    }
    for (let c = 1; c < 9; c++) line(iso(c * 2, 0, .35), iso(c * 2, 0, WH), 'rgba(200,210,255,.18)', 2);
    const [mx, my] = iso(15.5, 0, 3); x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(mx, my, tw * .22, 0, 7); x.fill();
  }
  x.restore();
  x.save(); path([iso(0, 0, 0), iso(0, GH, 0), iso(0, GH, WH), iso(0, 0, WH)]); x.clip();
  if (club.id === 'pier') for (let i = 0; i < 3; i++) { // portholes with the sea and a moon
    const c = iso(0, 10.6 + i * 1.1, 2.7), r = tw * .24;
    x.fillStyle = '#0c2a46'; x.beginPath(); x.ellipse(c[0], c[1], r * .7, r, -0.46, 0, 7); x.fill();
    x.fillStyle = 'rgba(120,200,255,.35)'; x.fillRect(c[0] - r, c[1] + r * .2, r * 2, Math.max(1, r * .12));
    x.strokeStyle = '#8a9bb0'; x.lineWidth = Math.max(2, r * .18); x.beginPath(); x.ellipse(c[0], c[1], r * .7, r, -0.46, 0, 7); x.stroke();
  }
  if (club.id === 'basement') for (let r = 0; r < 14; r++) line(iso(0, 0, r * .25), iso(0, GH, r * .25), T.line, 1);
  x.restore();

  // LED wall behind the DJ: equalizer bars that jump on the kick
  {
    const cols = 16, rows = 6, gx0 = 6.5, gx1 = 11.5, z0 = .95, z1 = 2.35;
    poly([iso(gx0 - .1, 0, z0 - .08), iso(gx1 + .1, 0, z0 - .08), iso(gx1 + .1, 0, z1 + .08), iso(gx0 - .1, 0, z1 + .08)], '#050308');
    for (let c = 0; c < cols; c++) {
      const lvl = party ? Math.floor((0.35 + 0.65 * Math.abs(Math.sin(c * 1.7 + beatI * 2.3))) * (0.45 + 0.55 * kick + e * .3) * rows) : live ? 1 : 0;
      for (let r = 0; r < rows; r++) {
        const a = gx0 + (c / cols) * (gx1 - gx0), b = a + (gx1 - gx0) / cols * .82, zz = z0 + (r / rows) * (z1 - z0), zt = zz + (z1 - z0) / rows * .78;
        const on = r < lvl, col = r >= rows - 2 ? '#ff4f64' : r >= rows - 3 ? '#ffcc33' : pal[c % 2];
        poly([iso(a, 0, zz), iso(b, 0, zz), iso(b, 0, zt), iso(a, 0, zt)], on ? col : 'rgba(255,255,255,.05)');
      }
    }
  }
  // the club's sign: player-named, neon colour chosen at club select, style per location
  {
    const a = iso(8.6, 0, 2.85), b = iso(9.6, 0, 2.85), flick = live ? 0.85 + 0.15 * Math.sin(t / 90) * (hash(Math.floor(t / 700)) > .93 ? 1 : 0) : 1;
    x.save(); x.translate(a[0], a[1]); x.transform(1, (b[1] - a[1]) / (b[0] - a[0]), 0, 1, 0, 0);
    const fs = Math.round(th * (club.name.length > 12 ? .85 : 1.1)), font = T.sign === 'marquee' ? `${fs}px "Big Shoulders Display Variable", Impact, sans-serif` : `700 ${fs}px "Inter Variable", system-ui, sans-serif`;
    x.font = T.sign === 'marquee' ? `800 ${font}` : font; x.textAlign = 'center'; x.textBaseline = 'middle';
    const w = x.measureText(club.name).width, glow = (party ? 16 + 14 * kick : 10) * flick;
    if (T.sign === 'neon') { x.strokeStyle = neon; x.lineWidth = Math.max(2, th * .12); x.shadowColor = neon; x.shadowBlur = glow; x.beginPath(); x.roundRect(-w / 2 - th * .6, -fs * .75, w + th * 1.2, fs * 1.5, fs * .5); x.stroke(); }
    if (T.sign === 'wave') { x.strokeStyle = neon; x.lineWidth = Math.max(2, th * .1); x.shadowColor = neon; x.shadowBlur = glow; x.beginPath(); for (let i = 0; i <= 40; i++) { const px = -w / 2 + w * i / 40, py = fs * .72 + Math.sin(i / 3 + t / 300) * th * .12; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
    if (T.sign === 'marquee') {
      x.fillStyle = '#1a1208'; x.fillRect(-w / 2 - th * .7, -fs * .8, w + th * 1.4, fs * 1.6);
      const n = Math.max(12, Math.round(w / (th * .45)));
      for (let i = 0; i < n; i++) for (const yy of [-fs * .8, fs * .8]) { const on = (i + beatI) % 2 === 0 || !live; x.fillStyle = on ? '#fff2b0' : '#5a4a20'; x.shadowColor = '#ffd36b'; x.shadowBlur = on ? 8 : 0; x.beginPath(); x.arc(-w / 2 - th * .5 + (w + th) * i / (n - 1), yy, Math.max(1.5, th * .09), 0, 7); x.fill(); }
    }
    x.shadowColor = neon; x.shadowBlur = glow; x.fillStyle = T.sign === 'marquee' ? '#ffe7a8' : '#fff4fb'; x.fillText(club.name, 0, 0);
    x.shadowBlur = 0; x.globalAlpha = .35 * flick; x.fillStyle = neon; x.fillText(club.name, 0, 0); x.globalAlpha = 1; x.restore();
  }
  // back bar: two lit shelves of bottles on the left wall, behind the bartenders, and a neon BAR sign
  for (const z of [1.45, 2.15]) {
    const a = iso(0, 3.3, z), b = iso(0, 9.9, z);
    x.strokeStyle = '#3a2a1c'; x.lineWidth = Math.max(2, th * .12); x.lineCap = 'butt'; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke();
    x.save(); x.strokeStyle = 'rgba(255,190,90,.55)'; x.lineWidth = Math.max(1, th * .05); x.shadowColor = '#ffb85c'; x.shadowBlur = live ? 10 : 4;
    const a2 = iso(0, 3.3, z - .06), b2 = iso(0, 9.9, z - .06); x.beginPath(); x.moveTo(a2[0], a2[1]); x.lineTo(b2[0], b2[1]); x.stroke(); x.restore();
    const cols = Object.values(DRINKCOL);
    for (let i = 0; i < 19; i++) {
      const gy = 3.55 + i * .33, [bx, by] = iso(0, gy, z), c = cols[(i * 3 + Math.round(z * 10)) % 5];
      const bw = tw * .085, bh = th * (.5 + (i % 3) * .08);
      x.fillStyle = shade(c, .75); x.fillRect(bx - bw / 2, by - bh, bw, bh);
      x.fillRect(bx - bw / 5, by - bh - th * .2, bw / 2.5, th * .2);
      x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(bx - bw / 2 + 1, by - bh + 2, Math.max(1, bw * .22), bh * .55);
    }
  }
  {
    const a = iso(0, 7.4, 2.95), b = iso(0, 6.4, 2.95);
    x.save(); x.translate(a[0], a[1]); x.transform(1, (b[1] - a[1]) / (b[0] - a[0]), 0, 1, 0, 0);
    x.font = `700 ${Math.round(th * .9)}px "Inter Variable", system-ui, sans-serif`; x.textAlign = 'left'; x.textBaseline = 'middle';
    x.shadowColor = party ? pal[0] : '#ff5fae'; x.shadowBlur = live ? 16 + 8 * kick : 8;
    x.fillStyle = '#ffe3f2'; x.fillText('BAR', 0, 0); x.restore();
  }
  // string lights (pier) / pendant lamps (skyline) along the top of the left wall
  if (club.id !== 'basement') for (let i = 0; i < 22; i++) {
    const gy = .6 + i * .6, sag = Math.sin((i % 6) / 5 * Math.PI) * .25, [lx, ly] = iso(0, gy, 3.25 - sag);
    x.fillStyle = club.id === 'pier' ? ['#ffd36b', '#35e0ff', '#ff6fae'][i % 3] : '#ffe4a8'; x.shadowColor = x.fillStyle; x.shadowBlur = 8;
    x.beginPath(); x.arc(lx, ly, Math.max(1.6, th * .09), 0, 7); x.fill(); x.shadowBlur = 0;
  }

  // ---------- floor ----------
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const inDance = gx >= 5 && gx < 13 && gy >= 3 && gy < 9;
    let fill = (gx + gy) % 2 ? T.floorA : T.floorB;
    if (inDance) {
      const fp = [pal[0], pal[1], neon, '#f5b544', '#5fd39a'], cx = gx - 8.5, cy = gy - 5.5;
      // the pattern changes every bar: checker, ripple from the centre, diagonal sweep, sparkle
      const pat = barI % 4, k = pat === 0 ? (gx + gy + beatI) % 2 : pat === 1 ? Math.floor(Math.hypot(cx, cy) - bp * 2) & 1 : pat === 2 ? ((gx - gy + beatI * 2) % 5 + 5) % 5 === 0 ? 1 : 0 : hash(gx * 31 + gy * 7 + beatI) > .7 ? 1 : 0;
      const ci = fp[(gx * 3 + gy * 5 + (live ? beatI : 0)) % fp.length];
      fill = party ? shade(ci, k ? .55 + .4 * kick * (.6 + e) : .22) : shade(ci, .18);
    }
    poly([iso(gx, gy), iso(gx + 1, gy), iso(gx + 1, gy + 1), iso(gx, gy + 1)], fill, inDance ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.03)');
  }
  // entrance: red carpet + the street outside
  poly([iso(6, GH), iso(13, GH), iso(13, GH + 1.6), iso(6, GH + 1.6)], '#0c0a16', '#221b3d');
  poly([iso(8.4, 12.2), iso(9.9, 12.2), iso(9.9, GH + 1.6), iso(8.4, GH + 1.6)], '#5a0f22');
  // light pools (washes) on the floor, additive
  if (live) {
    x.save(); x.globalCompositeOperation = 'lighter';
    const pools: [number, number, string, number][] = [[3.2, 6.5, '#ffb85c', .16], [15.8, 6, T.sofa, .22], [9.1, 12.8, neon, .14]];
    if (party) pools.push([9 + Math.cos(t / 1700) * 2.6, 6 + Math.sin(t / 1300) * 1.6, pal[0], .18 + .2 * kick], [9 - Math.cos(t / 1900) * 2.6, 6 - Math.sin(t / 1500) * 1.6, pal[1], .16 + .18 * kick]);
    for (const [gx, gy, c, a] of pools) { const [px, py] = iso(gx, gy), r = tw * 2.6; const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, alpha(c, a)); gr.addColorStop(1, alpha(c, 0)); x.fillStyle = gr; x.beginPath(); x.ellipse(px, py, r, r / 2, 0, 0, 7); x.fill(); }
    x.restore();
  }

  // ---------- furniture (every drawable has a floor footprint; isoSort orders them back-to-front) ----------
  const items: Drawable[] = [];
  const label = (gx: number, gy: number, z: number, text: string, col = 'rgba(241,237,255,.75)') => {
    if (!o.labels) return; const c = iso(gx, gy, z);
    x.font = `800 ${Math.max(9, Math.round(tw * .28))}px "Inter Variable", system-ui, sans-serif`; x.textAlign = 'center'; x.fillStyle = col; x.fillText(text, c[0], c[1] + 3);
  };
  const faces = (gx: number, gy: number, w: number, d: number, h: number, top: string, z0 = 0) => {
    poly([iso(gx, gy + d, z0), iso(gx + w, gy + d, z0), iso(gx + w, gy + d, z0 + h), iso(gx, gy + d, z0 + h)], shade(top, .62));
    poly([iso(gx + w, gy, z0), iso(gx + w, gy + d, z0), iso(gx + w, gy + d, z0 + h), iso(gx + w, gy, z0 + h)], shade(top, .45));
    poly([iso(gx, gy, z0 + h), iso(gx + w, gy, z0 + h), iso(gx + w, gy + d, z0 + h), iso(gx, gy + d, z0 + h)], top, 'rgba(255,255,255,.08)');
  };
  const add = (gx: number, gy: number, w: number, d: number, draw: () => void) => items.push({ x0: gx, x1: gx + w, y0: gy, y1: gy + d, draw });
  const room = (gx: number, gy: number, w: number, d: number, h: number, text: string, sign: string) => add(gx, gy, w, d, () => {
    faces(gx, gy, w, d, h, '#241c40');
    // a door on the front face and a small lit sign over it
    const dx0 = gx + w * .35, dx1 = gx + w * .6;
    poly([iso(dx0, gy + d, 0), iso(dx1, gy + d, 0), iso(dx1, gy + d, h * .62), iso(dx0, gy + d, h * .62)], '#0f0b1c', 'rgba(255,255,255,.12)');
    const [sx, sy] = iso((dx0 + dx1) / 2, gy + d, h * .8); x.fillStyle = sign; x.shadowColor = sign; x.shadowBlur = 8; x.fillRect(sx - tw * .2, sy - th * .12, tw * .4, th * .24); x.shadowBlur = 0;
    label(gx + w / 2, gy + d / 2, h, text);
  });
  room(0.2, 0.2, 3.4, 2.4, 1.6, 'OFFICE', '#8f6bff');
  room(0.2, 10.2, 2.6, 3.4, 1.4, 'STOCK', '#ffcc33');
  room(14.2, 10.2, 3.6, 2.6, 1.3, 'WC', '#4cc9f0');
  // DJ stage riser with an LED edge
  add(6.2, 0.4, 5.6, 1.4, () => {
    faces(6.2, 0.4, 5.6, 1.4, 0.7, '#2c2350');
    x.save(); x.strokeStyle = party ? pal[(beatI % 2)] : alpha(neon, .6); x.lineWidth = Math.max(2, th * .1); x.shadowColor = x.strokeStyle; x.shadowBlur = live ? 12 : 4;
    const a = iso(6.2, 1.8, .7), b = iso(11.8, 1.8, .7); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); x.restore();
  });
  // speaker stacks on the stage: woofers pump on every kick
  for (const sx0 of [6.35, 10.75]) add(sx0, 0.5, 0.9, 0.9, () => {
    faces(sx0, 0.5, 0.9, 0.9, 2.1, '#18141f', 0.7);
    for (const zc of [1.25, 2.15]) {
      const [cx, cy] = iso(sx0 + .45, 1.4, zc), r = tw * .2 * (1 + kick * .12);
      x.fillStyle = '#060509'; x.beginPath(); x.ellipse(cx, cy, r * 1.05, r * 1.15, 0, 0, 7); x.fill();
      x.fillStyle = '#2a2633'; x.beginPath(); x.ellipse(cx, cy, r * .7, r * .78, 0, 0, 7); x.fill();
      x.fillStyle = '#4a4458'; x.beginPath(); x.ellipse(cx, cy, r * .25, r * .28, 0, 0, 7); x.fill();
    }
  });
  // DJ booth: LED front panel, two decks and a mixer on top
  add(7.6, 1.6, 2.8, 1.1, () => {
    faces(7.6, 1.6, 2.8, 1.1, 1.1, '#1c1636');
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = 7.75 + i * .18, on = party && (i + beatI) % 3 !== 0;
      poly([iso(a, 2.7, .25), iso(a + .13, 2.7, .25), iso(a + .13, 2.7, .85), iso(a, 2.7, .85)], on ? alpha(pal[i % 2], .55 + .45 * kick) : 'rgba(255,255,255,.05)');
    }
    for (const dx of [8.2, 9.8]) { const [cx, cy] = iso(dx, 2.15, 1.1); x.fillStyle = '#0b0a10'; x.beginPath(); x.ellipse(cx, cy, tw * .28, th * .28, 0, 0, 7); x.fill(); x.strokeStyle = party ? pal[0] : '#3a3450'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(cx, cy, tw * .2, th * .2, (t / 300) % 7, 0, 5); x.stroke(); }
    const [mx, my] = iso(9, 2.15, 1.1); x.fillStyle = '#26203a'; x.fillRect(mx - tw * .12, my - th * .3, tw * .24, th * .5);
  });
  // bar counter (wood with a marble top), neon strip, glasses, stools in front
  add(2.2, 3.2, 0.7, 6.6, () => {
    faces(2.2, 3.2, 0.7, 6.6, 0.92, T.wood);
    poly([iso(2.15, 3.15, 1.0), iso(2.95, 3.15, 1.0), iso(2.95, 9.85, 1.0), iso(2.15, 9.85, 1.0)], '#d9d4e6', 'rgba(255,255,255,.3)');
    poly([iso(2.95, 3.15, .92), iso(2.95, 9.85, .92), iso(2.95, 9.85, 1.0), iso(2.95, 3.15, 1.0)], '#a39cb8');
    const a = iso(2.95, 3.25, .16), b = iso(2.95, 9.75, .16);
    x.save(); x.strokeStyle = party ? pal[0] : neon; x.lineWidth = Math.max(2, th * .1); x.shadowColor = x.strokeStyle; x.shadowBlur = live ? 14 : 6;
    x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); x.restore();
    for (let i = 0; i < 6; i++) {
      const [gx2, gy2] = iso(2.55, 3.9 + i * 1.05, 1.0), gw = tw * .07, gh = th * .26;
      x.fillStyle = 'rgba(220,240,255,.3)'; x.fillRect(gx2 - gw / 2, gy2 - gh, gw, gh);
      x.fillStyle = alpha(Object.values(DRINKCOL)[i % 5], .8); x.fillRect(gx2 - gw / 2, gy2 - gh * .55, gw, gh * .55);
    }
  });
  for (let i = 0; i < 6; i++) { const sy = 3.7 + i * 1.1; add(3.1, sy, .3, .3, () => { const [cx, cy] = iso(3.25, sy + .15, 0), [tx, ty] = iso(3.25, sy + .15, .55); line([cx, cy], [tx, ty], '#8a8496', Math.max(1.5, tw * .03)); x.fillStyle = T.sofa; x.beginPath(); x.ellipse(tx, ty, tw * .13, th * .13, 0, 0, 7); x.fill(); }); }
  // lounge: velvet sofas with a backrest, round tables with a candle
  for (let i = 0; i < 3; i++) {
    const sy = 3.6 + i * 1.9;
    add(14.15, sy, 0.3, 1.4, () => faces(14.15, sy, 0.3, 1.4, 0.95, shade(T.sofa, .8)));
    add(14.45, sy, 0.6, 1.4, () => { faces(14.45, sy, 0.6, 1.4, 0.42, T.sofa); for (let k = 0; k < 2; k++) { const [cx, cy] = iso(14.75, sy + .35 + k * .7, .42); x.fillStyle = alpha('#ffffff', .1); x.beginPath(); x.ellipse(cx, cy, tw * .16, th * .16, 0, 0, 7); x.fill(); } });
    const tx = 16.05, ty = sy + .7;
    add(tx - .4, ty - .4, .8, .8, () => {
      const [cx, cy] = iso(tx, ty, .5), [bx, by] = iso(tx, ty, 0);
      x.fillStyle = '#100c18'; x.fillRect(bx - tw * .05, cy, tw * .1, by - cy);
      x.fillStyle = '#2b2347'; x.beginPath(); x.ellipse(cx, cy, tw * .42, th * .42, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.12)'; x.stroke();
      const fl = .8 + .2 * Math.sin(t / 120 + i); x.fillStyle = '#ffd27a'; x.shadowColor = '#ffb347'; x.shadowBlur = 12 * fl; x.beginPath(); x.ellipse(cx, cy - th * .12, tw * .035, th * .1 * fl, 0, 0, 7); x.fill(); x.shadowBlur = 0;
    });
  }
  // VIP corner behind a velvet rope
  add(14.2, 0.4, 3.6, 2.2, () => {
    poly([iso(14.2, 0.4, .02), iso(17.8, 0.4, .02), iso(17.8, 2.6, .02), iso(14.2, 2.6, .02)], '#22123a');
    x.setLineDash([4, 4]); x.strokeStyle = 'rgba(245,181,68,.6)'; path([iso(14.2, 0.4, .02), iso(17.8, 0.4, .02), iso(17.8, 2.6, .02), iso(14.2, 2.6, .02)]); x.stroke(); x.setLineDash([]);
    label(16, 1.5, .2, 'VIP · LV5', 'rgba(245,181,68,.85)');
  });
  // stanchions + velvet rope at the door
  for (const [a, b] of [[8.2, 12.4], [8.2, 13.6], [10.1, 12.4], [10.1, 13.6]] as const) add(a, b, .2, .2, () => { const [px, py] = iso(a + .1, b + .1), [qx, qy] = iso(a + .1, b + .1, .8); line([px, py], [qx, qy], '#d8b45a', Math.max(2, tw * .04)); x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(qx, qy, tw * .05, 0, 7); x.fill(); });
  add(8.2, 12.5, .2, 1.2, () => { const p = iso(8.3, 12.5, .7), q = iso(8.3, 13.7, .7), m = iso(8.3, 13.1, .45); x.strokeStyle = '#a3102e'; x.lineWidth = Math.max(2, tw * .05); x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(m[0], m[1], q[0], q[1]); x.stroke(); });
  ([[4.5, 0.6], [13.4, 0.6], [4.5, 12.8], [13.6, 12.8]] as const).forEach(([a, b]) => add(a, b, .5, .5, () => {
    faces(a, b, .5, .5, .45, '#3a2a40');
    for (let k = 0; k < 5; k++) { const c = iso(a + .25, b + .25, .9 + k * .12); x.fillStyle = shade('#2f8f68', .7 + k * .08); x.beginPath(); x.ellipse(c[0] + Math.cos(k * 2.4) * tw * .15, c[1], tw * (.32 - k * .04), th * (.5 - k * .05), k, 0, 7); x.fill(); }
  }));

  // ---------- people ----------
  const people: Person[] = [];
  const sc = tw * .082;
  const person = (gx: number, gy: number, look: Person['look'], opt: Person['opt'] = {}) => people.push({ gx, gy, look, opt });
  const SEC = { skin: SKINS[3], hair: '#111', shirt: '#0e0e12', pants: '#0e0e12', cap: '#0e0e12', vest: true };
  if (o.staff) {
    const nb = o.staff.bartenders;
    for (let i = 0; i < nb; i++) person(1.5, 3.8 + i * (5.6 / Math.max(1, nb)), { skin: SKINS[i % 6], hair: HAIRS[i % 7], shirt: '#f1edff', pants: '#1c1c1c', apron: true }, { bob: .3 });
    if (o.dj) { const L = DJLOOK[o.dj]; person(9, 2.0, { ...L, pants: '#1c1c1c', phones: true }, { bob: live ? 1 : 0, z: 1.1, fy: 1.4, hands: party && kick > .6 && barI % 2 === 1 }); }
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
  for (const gd of guards) {
    let p = pos.get(-1 - gd.id);
    if (!p) { p = { x: gd.x, y: gd.y, a: 0 }; pos.set(-1 - gd.id, p); }
    const vx = gd.x - p.x, vy = gd.y - p.y, k = o.guards ? .09 : 1;
    p.x += vx * k; p.y += vy * k;
    // flashlight aim: where the guard walks; door guard sweeps the queue; standing guards scan slowly
    const moving = Math.hypot(vx, vy) > .05, sweep = Math.sin(t / 900 + gd.id * 2) * .9;
    const want = gd.state === 'door' ? Math.PI / 2 + sweep * .6 : moving ? Math.atan2(vy, vx) : p.a + Math.sin(t / 700 + gd.id) * .02;
    p.a += Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a)) * .12;
    person(p.x, p.y, SEC, { guard: { state: gd.state, a: p.a, target: gd.target }, id: 7000 + gd.id, bob: gd.state === 'respond' ? .5 : 0 });
  }
  if (o.guests) {
    const alive = new Set<number>();
    const barIdx = new Map((o.bar || []).map((b, i) => [b.guestId, { b, i }]));
    for (const g of o.guests) {
      alive.add(g.id);
      const bq = barIdx.get(g.id), spot = guestSpot(g);
      // spread the bar line along the whole counter (gy 3.4..9.6), second row behind when it gets long
      const tg = bq ? { x: 3.45 + Math.floor(bq.i / 9) * .55, y: 3.6 + ((bq.i * 2.35) % 6.0) } : { x: spot.seat ? 14.75 : spot.x, y: spot.seat ? 3.95 + Math.round((spot.y - 3.4) / 5.2 * 5) * .7 + (g.id % 2) * .35 : spot.y };
      let p = pos.get(g.id);
      if (!p) { p = { x: 9.15, y: 13.4, a: 0 }; pos.set(g.id, p); }
      const sp = bq ? .16 : .06; p.x += (tg.x - p.x) * sp; p.y += (tg.y - p.y) * sp;
      const r1 = hash(g.id * 31), r2 = hash(g.id * 17), r3 = hash(g.id * 5);
      const look = { skin: SKINS[Math.floor(r1 * 6)], hair: HAIRS[Math.floor(r2 * 7)], shirt: SEGCOL[g.seg], pants: PANTS[Math.floor(r3 * 4)] };
      const matched = !!o.djGenre && DATA.segments[g.seg].genre === o.djGenre, dancing = !bq && !spot.seat;
      const rowdy = g.drunk >= DATA.ai.rowdyDrunk && !g.fighting;
      person(p.x, p.y, look, { bob: dancing ? (matched ? .7 + e * .6 : .3) : 0, id: g.id, mood: g.sat < 35 ? 'sad' : rowdy ? 'rowdy' : matched ? 'happy' : null, fight: g.fighting, order: bq?.b, hands: dancing && matched && party && e > .45 && (beatI + g.id) % 4 < 2, sit: !bq && spot.seat });
    }
    for (const id of pos.keys()) if (id >= 0 && !alive.has(id)) pos.delete(id);
  }
  if (o.queue) for (let i = 0; i < Math.min(o.queue, 28); i++) {
    const r1 = hash(i * 31 + 7); person(8.2 + (i % 7) * .62, 14.35 + Math.floor(i / 7) * .45, { skin: SKINS[Math.floor(r1 * 6)], hair: HAIRS[i % 7], shirt: '#4a4170', pants: PANTS[i % 4] }, { id: 9000 + i });
  }
  // fy: sort as if standing at this y (the DJ stands behind the decks, so the booth covers their legs)
  for (const p of people) { const fy = p.opt.fy ?? p.gy; items.push({ x0: p.gx - .15, x1: p.gx + .15, y0: fy - .15, y1: fy + .15, draw: () => drawPerson(p) }); }
  for (const it of isoSort(items)) it.draw();

  // ---------- lights over everything ----------
  // darkness: the room is dim, lights punch through (additive) on top
  { const v = x.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .2, W / 2, H * .5, Math.max(W, H) * .7); v.addColorStop(0, `rgba(4,2,10,${live ? .12 : .05})`); v.addColorStop(1, 'rgba(4,2,10,.65)'); x.fillStyle = v; x.fillRect(0, 0, W, H); }
  x.save(); x.globalCompositeOperation = 'lighter';
  // flashlight cones: the clearest "this is security" signal in a dark club
  for (const p of people) {
    const gd = p.opt.guard; if (!gd) continue;
    const [hx, hy] = iso(p.gx, p.gy, .55), L = 2.4, sp = .38;
    const tip = (da: number) => iso(p.gx + Math.cos(gd.a + da) * L, p.gy + Math.sin(gd.a + da) * L, 0);
    const [ax, ay] = tip(-sp), [bx2, by2] = tip(sp), [cx, cy] = tip(0);
    const gr = x.createLinearGradient(hx, hy, cx, cy); gr.addColorStop(0, 'rgba(255,250,215,.55)'); gr.addColorStop(1, 'rgba(255,250,215,0)');
    x.fillStyle = gr; x.beginPath(); x.moveTo(hx, hy); x.lineTo(ax, ay); x.quadraticCurveTo(cx, cy, bx2, by2); x.closePath(); x.fill();
    const sg = x.createRadialGradient(cx, cy, 0, cx, cy, tw * .7); sg.addColorStop(0, 'rgba(255,250,215,.28)'); sg.addColorStop(1, 'rgba(255,250,215,0)'); x.fillStyle = sg; x.beginPath(); x.ellipse(cx, cy, tw * .7, th * .7, 0, 0, 7); x.fill();
  }
  if (party) {
    // haze over the dance floor
    const [hx, hy] = iso(9, 6, 1.5), hz = x.createRadialGradient(hx, hy, 0, hx, hy, tw * 5); hz.addColorStop(0, alpha(pal[0], .07 + .08 * e)); hz.addColorStop(1, alpha(pal[0], 0)); x.fillStyle = hz; x.fillRect(hx - tw * 5, hy - tw * 5, tw * 10, tw * 10);
    // moving heads on a truss
    line(iso(5, 1.3, 3.35), iso(13, 1.3, 3.35), 'rgba(160,150,190,.35)', Math.max(2, th * .1));
    const heads = 6;
    for (let i = 0; i < heads; i++) {
      const sx = 5.6 + i * 1.36, src = iso(sx, 1.3, 3.3), a = t / (1500 + i * 230) + i * 1.3 + (barI % 2) * Math.PI;
      const c = iso(9 + Math.cos(a) * 3.4, 6 + Math.sin(a * 1.2) * 2.4), r = tw * (.6 + .3 * e), col = pal[i % 2], k = .22 + .35 * e + .25 * kick;
      const gr = x.createLinearGradient(src[0], src[1], c[0], c[1]); gr.addColorStop(0, alpha(col, k)); gr.addColorStop(1, alpha(col, k * .25));
      x.fillStyle = gr; x.beginPath(); x.moveTo(src[0] - 2, src[1]); x.lineTo(c[0] - r, c[1]); x.lineTo(c[0] + r, c[1]); x.lineTo(src[0] + 2, src[1]); x.closePath(); x.fill();
      x.fillStyle = alpha(col, k * .7); x.beginPath(); x.ellipse(c[0], c[1], r, r / 2, 0, 0, 7); x.fill();
    }
    // lasers fan out from behind the DJ when the floor is in the groove or hotter
    if (e > .4) {
      const src = iso(9, 0.4, 2.6), n = 9;
      for (let i = 0; i < n; i++) {
        const tgt = iso(4.5 + i / (n - 1) * 9 + Math.sin(t / 600 + i) * .9, 10 + Math.cos(t / 800 + i * .7) * 1.2, 0);
        line(src, tgt, alpha(i % 2 ? '#3dff7a' : pal[1], .25 + .45 * kick), 1.2);
      }
    }
    // disco ball + sparkles
    const [bx, by] = iso(9, 6, 3.05), R = tw * .32;
    line(iso(9, 6, 3.4), [bx, by - R], 'rgba(200,200,220,.4)', 1);
    const dg = x.createRadialGradient(bx - R * .3, by - R * .3, 0, bx, by, R); dg.addColorStop(0, '#ffffff'); dg.addColorStop(.5, '#9aa0b8'); dg.addColorStop(1, '#3a3e55');
    x.globalCompositeOperation = 'source-over'; x.fillStyle = dg; x.beginPath(); x.arc(bx, by, R, 0, 7); x.fill();
    x.strokeStyle = 'rgba(20,20,40,.35)'; x.lineWidth = 1; for (let k = -2; k <= 2; k++) { x.beginPath(); x.ellipse(bx, by + k * R * .33, R * Math.sqrt(1 - (k * .33) ** 2), R * .1, 0, 0, 7); x.stroke(); }
    x.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 40; s++) {
      const a = s * 2.4 + t / 2200, rr = 2 + hash(s * 7) * 6, [sx, sy] = iso(9 + Math.cos(a) * rr * .9, 6 + Math.sin(a) * rr * .7, hash(s) * 2.6);
      const tw2 = .4 + .6 * Math.abs(Math.sin(t / 200 + s)); x.fillStyle = `rgba(255,255,255,${.25 * tw2 + .3 * kick})`; x.fillRect(sx, sy, 2, 2);
    }
  }
  x.restore();

  // ---------- AI view: FSM state tag, detection radius, line to target ----------
  if (o.ai) for (const p of people) {
    const gd = p.opt.guard; if (!gd) continue;
    const [px, py] = iso(p.gx, p.gy), r = DATA.ai.detectRadius;
    const col = gd.state === 'respond' ? '#ff4f64' : gd.state === 'calm' ? '#ffcc33' : gd.state === 'return' ? '#4cc0ff' : gd.state === 'door' ? '#b7abd9' : '#3fd98a';
    if (gd.state !== 'door') { x.setLineDash([5, 5]); x.strokeStyle = alpha(col, .7); x.lineWidth = 1.5; x.beginPath(); x.ellipse(px, py, r * tw / Math.SQRT2, r * th / Math.SQRT2, 0, 0, 7); x.stroke(); x.setLineDash([]); }
    if (gd.target) { const [qx, qy] = iso(gd.target.x, gd.target.y); x.strokeStyle = col; x.lineWidth = 2; x.setLineDash([2, 4]); line([px, py], [qx, qy], col, 2); x.setLineDash([]); }
    const tag = GUARD_TAG[gd.state] || gd.state, fs = Math.max(10, Math.round(tw * .26));
    x.font = `900 ${fs}px "Inter Variable", system-ui, sans-serif`; const w = x.measureText(tag).width + 10;
    const ty = py - sc * 19; x.fillStyle = 'rgba(8,5,18,.85)'; x.beginPath(); x.roundRect(px - w / 2, ty - fs, w, fs + 6, 6); x.fill(); x.strokeStyle = col; x.lineWidth = 1.5; x.stroke();
    x.fillStyle = col; x.textAlign = 'center'; x.fillText(tag, px, ty);
  }
  if (o.ai) for (const p of people) if (p.opt.mood === 'rowdy' || p.opt.fight) {
    const [px, py] = iso(p.gx, p.gy); x.font = `900 ${Math.max(9, Math.round(tw * .22))}px "Inter Variable", system-ui, sans-serif`; x.textAlign = 'center';
    x.fillStyle = p.opt.fight ? '#ff4f64' : '#ffcc33'; x.fillText(p.opt.fight ? 'FIGHT' : 'ROWDY', px, py + sc * 3.4);
  }

  // floating sale feedback (+Coin) and DROP shouts
  if (o.sales) for (const s of o.sales) {
    const key = `${s.tick}:${s.guestId}:${s.amount}`; if (seenSales.has(key)) continue; seenSales.add(key);
    const p = pos.get(s.guestId); if (!p || floaters.length > 40) continue;
    const [fx, fy] = iso(p.x, p.y, 1.6);
    floaters.push({ x: fx, y: fy, text: `+${s.amount}`, color: s.by === 'ceo' ? '#5fd39a' : '#f5b544', born: t });
  }
  if (seenSales.size > 600) seenSales.clear();
  floaters = floaters.filter(f => t - f.born < (f.big ? 1100 : 1300));
  for (const f of floaters) {
    if (f.big) {
      const k = (t - f.born) / 1100, s = 1 + (1 - Math.min(1, k * 4)) * .5;
      x.save(); x.globalAlpha = 1 - k * k; x.translate(W / 2, H * .34); x.scale(s, s); x.font = `italic ${Math.round(Math.min(W, 1400) * .07)}px "Instrument Serif", Georgia, serif`; x.textAlign = 'center';
      x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.6)'; x.strokeText(f.text, 0, 0); x.shadowColor = f.color; x.shadowBlur = 24; x.fillStyle = f.color; x.fillText(f.text, 0, 0); x.restore(); continue;
    }
    const k = (t - f.born) / 1300;
    x.globalAlpha = 1 - k; x.fillStyle = f.color; x.font = `800 ${Math.round(tw * .34)}px "Inter Variable", system-ui, sans-serif`; x.textAlign = 'center';
    x.fillText(f.text, f.x, f.y - k * th * 2.4); x.globalAlpha = 1;
  }

  if (o.pins) for (const pin of o.pins) {
    const [px, py] = iso(pin.gx, pin.gy, pin.z); const R = Math.max(10, tw * .32);
    x.fillStyle = pin.color; x.beginPath(); x.arc(px, py, R, 0, 7); x.fill();
    x.fillStyle = '#1a1000'; x.font = `900 ${Math.round(R * 1.2)}px "Inter Variable", system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', px, py + 1); x.textBaseline = 'alphabetic';
    if (collectHits) hits.push({ type: 'pin', alertId: pin.id, x: px, y: py, r: (R + 6) * hitK });
  }

  function drawPerson(p: Person) {
    const L = p.look, op = p.opt; const [px, py0] = iso(p.gx, p.gy, op.z || 0);
    const ph = (op.id || 1) * .7, u = sc, rr = (X: number, Y: number, w: number, h: number, r: number) => { x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); };
    // dancers bounce on the actual beat of the music (phase-shifted per guest so the floor ripples)
    const beatBob = Math.pow(Math.max(0, Math.cos(((bp + ph * .05) % 1) * Math.PI * 2)), 2);
    const bob = op.bob ? (party ? beatBob : Math.abs(Math.sin(t / 180 + ph))) * u * 1.6 * op.bob : 0, sit = op.sit ? u * 2.6 : 0, py = py0 - bob + sit;
    const wob = op.mood === 'rowdy' ? Math.sin(t / 140 + ph) * u * .8 : 0;
    x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(px, py0, u * 2.6, u * 1.1, 0, 0, 7); x.fill();
    const sw = op.bob && op.bob > .5 ? Math.sin(t / 180 + ph) * u * .8 : 0;
    x.fillStyle = L.pants; if (!op.sit) { rr(px - u * 1.6, py - u * 4, u * 1.4, u * 4, u * .5); rr(px + u * .2, py - u * 4, u * 1.4, u * 4, u * .5); } else rr(px - u * 1.6, py - u * 4, u * 3.2, u * 1.6, u * .6);
    const bx = px + wob;
    x.fillStyle = L.shirt; rr(bx - u * 2, py - u * 8.4, u * 4, u * 4.7, u * 1.1);
    if (L.vest) { // hi-vis stripes + a lit badge: reads as "security" even at tablet size
      x.fillStyle = HIVIS; x.fillRect(bx - u * 2, py - u * 7.3, u * 4, u * .7); x.fillRect(bx - u * 2, py - u * 5.7, u * 4, u * .7);
      x.fillStyle = '#fff'; x.fillRect(bx + u * .6, py - u * 8.1, u * 1, u * .7);
    }
    if (L.apron) { x.fillStyle = '#1d1a26'; rr(bx - u * 1.5, py - u * 6.8, u * 3, u * 3, u * .4); }
    x.fillStyle = shade(L.shirt === '#0e0e12' ? '#2a2a33' : L.shirt, .82);
    if (op.hands) { rr(bx - u * 3, py - u * 12.6 - sw, u * 1.1, u * 4.6, u * .5); rr(bx + u * 1.9, py - u * 12.6 + sw, u * 1.1, u * 4.6, u * .5); x.fillStyle = L.skin; rr(bx - u * 3, py - u * 13.4 - sw, u * 1.1, u * 1, u * .5); rr(bx + u * 1.9, py - u * 13.4 + sw, u * 1.1, u * 1, u * .5); }
    else {
      rr(bx - u * 3.1, py - u * 8.2 - sw, u * 1.1, u * 4, u * .5); rr(bx + u * 2, py - u * 8.2 + sw, u * 1.1, u * 4, u * .5);
      x.fillStyle = L.skin; rr(bx - u * 3.1, py - u * 4.4 - sw, u * 1.1, u * .9, u * .4); rr(bx + u * 2, py - u * 4.4 + sw, u * 1.1, u * .9, u * .4);
    }
    if (op.guard) { x.fillStyle = '#c8c8d0'; x.fillRect(bx + u * 2.1, py - u * 5.2, u * 1.6, u * .8); x.fillStyle = '#fffbe0'; x.fillRect(bx + u * 3.5, py - u * 5.3, u * .5, u * 1); }
    x.fillStyle = L.skin; rr(bx - u * 1.8, py - u * 12, u * 3.6, u * 3.6, u * 1);
    x.fillStyle = L.cap || L.hair; rr(bx - u * 1.9, py - u * 12.6, u * 3.8, u * 1.5, u * .6);
    if (L.cap) x.fillRect(bx, py - u * 11.4, u * 2.6, u * .5);
    x.fillStyle = '#1a1230'; x.fillRect(bx - u * 1.1, py - u * 10.4, u * .6, u * .8); x.fillRect(bx + u * .5, py - u * 10.4, u * .6, u * .8);
    if (L.phones) { x.fillStyle = '#111'; x.fillRect(bx - u * 2.4, py - u * 11, u * .7, u * 1.8); x.fillRect(bx + u * 1.7, py - u * 11, u * .7, u * 1.8); }
    if (op.guard) { // earpiece LED; responding guards flash red/blue
      const on = op.guard.state === 'respond' ? Math.floor(t / 160) % 2 : Math.floor(t / 600) % 2;
      x.fillStyle = op.guard.state === 'respond' ? (on ? '#ff3344' : '#3388ff') : on ? '#ff3344' : '#550a12';
      x.beginPath(); x.arc(bx + u * 2.1, py - u * 10.2, u * .55, 0, 7); x.fill();
      if (op.guard.state === 'respond') { x.fillStyle = '#ff4f64'; x.font = `900 ${Math.round(u * 4.2)}px "Inter Variable", sans-serif`; x.textAlign = 'center'; x.fillText('!', bx, py - u * 13.6); }
      if (op.guard.state === 'calm') { x.fillStyle = '#ffcc33'; x.font = `900 ${Math.round(u * 3.6)}px "Inter Variable", sans-serif`; x.textAlign = 'center'; x.fillText('shh', bx, py - u * 13.6); }
    }
    if (op.mood === 'sad') { x.fillStyle = '#ff6b6b'; x.fillRect(bx - u * .4, py - u * 15.5, u * .8, u * 2); x.fillRect(bx - u * .4, py - u * 13.2, u * .8, u * .7); }
    if (op.mood === 'rowdy') { x.strokeStyle = '#ffcc33'; x.lineWidth = Math.max(1.5, u * .5); x.beginPath(); for (let k = 0; k < 4; k++) x.lineTo(bx - u * 1.5 + k * u, py - u * 14 - (k % 2) * u * 1.2); x.stroke(); }
    if (op.mood === 'happy' && !op.order && ((t / 900 + (op.id || 0)) % 7) < 1.2) { x.fillStyle = '#f5b544'; x.font = `700 ${Math.round(u * 4)}px sans-serif`; x.textAlign = 'center'; x.fillText('♪', bx + u * 2, py - u * 13.4); }
    if (op.order) {
      // drink bubble: click to serve personally
      const R = Math.max(7, u * 3.2), cx = px, cy = py - u * 17.5, col = DRINKCOL[op.order.drink], late = op.order.waited >= 2;
      x.fillStyle = 'rgba(10,7,22,.9)'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
      x.lineWidth = 2; x.strokeStyle = late ? '#ff6b6b' : col; x.stroke();
      x.beginPath(); x.moveTo(cx - R * .2, cy + R * 1.0); x.lineTo(cx + R * .2, cy + R * 1.0); x.lineTo(cx, cy + R * 1.35); x.closePath(); x.fillStyle = late ? '#ff6b6b' : col; x.fill();
      x.fillStyle = col; x.beginPath(); x.moveTo(cx - R * .45, cy - R * .45); x.lineTo(cx + R * .45, cy - R * .45); x.lineTo(cx + R * .3, cy + R * .5); x.lineTo(cx - R * .3, cy + R * .5); x.closePath(); x.fill();
      if (collectHits) hits.push({ type: 'serve', guestId: op.id, x: cx, y: cy, r: (R + 7) * hitK });
    }
    if (op.fight) {
      const R = u * 5 + Math.abs(Math.sin(t / 160)) * u * 1.5;
      x.strokeStyle = '#ff6b6b'; x.lineWidth = 2; x.beginPath(); x.arc(px, py - u * 6, R, 0, 7); x.stroke();
      x.fillStyle = '#ff6b6b'; x.beginPath(); x.arc(px, py - u * 17, u * 2.6, 0, 7); x.fill();
      x.fillStyle = '#2a0606'; x.font = `900 ${Math.round(u * 4)}px "Inter Variable", system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', px, py - u * 16.8); x.textBaseline = 'alphabetic';
      if (collectHits) hits.push({ type: 'fight', guestId: op.id, x: px, y: py - u * 8, r: (R + u * 6) * hitK });
    }
  }
}
