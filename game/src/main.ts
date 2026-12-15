/* NYXERON v1.0: game UI layer.
   One full-screen 3D venue with a game HUD floating over it:
   Title -> Pick your club (+ difficulty) -> Your look (CEO avatar) -> Day (office popups from the dock) -> Night (live HUD)
   -> Night Report receipt, x7 -> Week result. All game rules live in sim.ts; the 3D venue in render.ts.
   Also here: the Day 1 coach-mark tutorial and the anonymous, local-only playtest logger (window.__nyx). */
import '@fontsource-variable/inter';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/big-shoulders-display'; // receipt header only
import '@fontsource/ibm-plex-mono/400.css'; // receipt body only
import '@fontsource/ibm-plex-mono/600.css';
import './style.css';
import * as S from './sim.ts';
import type { State, DrinkId, TalentId, ChannelId, PermitId, Alert, Result, Genre, Guest, ClubId, ZoneId, UpgradeId, Difficulty } from './sim.ts';
import * as R from './render.ts';
import { WARDROBE, HAIR_COLORS, TOP_TINTS, DEFAULT_LOOK } from './look.ts';
import type { CharLook, Upgrades } from './look.ts';
import { music } from './audio.ts';

const D = S.DATA, keys = S.keys, { DRINKCOL, GENRE } = R;
const VERSION = 'v1.0';
const SAVE = 'nyxeron-save-v4', LOOKKEY = 'nyxeron-look-v1', TUTKEY = 'nyxeron-tutorial-v1', LOGKEY = 'nyxeron-playtest-v1';
const TOUCH = matchMedia('(pointer: coarse)').matches;
const NEONS = ['#ff4fb4', '#35e0ff', '#ffc94a', '#3dff7a', '#a77bff', '#ff5a3c'];
const $app = document.getElementById('app')!;
const $world = document.getElementById('world') as HTMLCanvasElement;
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const signed = (n: number) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
const esc = (t: unknown) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GENRES: Genre[] = ['Hip-hop', 'House', 'EDM', 'Techno'];
const ALL_UP: Upgrades = { lounge: true, vip: true, lights: true };

// localStorage can be blocked inside some iframes: fail soft everywhere
const ls = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

let st: State | null = null;
let screen: 'title' | 'clubs' | 'look' | 'game' | 'end' = 'title';
let pick: ClubId = 'basement', clubName = '', clubNeon = '', aiView = false, difficulty: Difficulty = 'standard';
let lookFrom: 'new' | 'title' = 'new';
type Tab = 'stock' | 'talent' | 'promo' | 'staff' | 'permits' | 'club';
let tab: Tab = 'stock', win = false;
let speed = 1, paused = false, timer = 0, express = true, doorsCard = false;
let order: Record<DrinkId, number> = { beer: 0, vodka: 0, whisky: 0, cocktail: 0, soft: 0 };
const SPEEDS: Record<number, number> = { 1: 850, 2: 425, 3: 230 };

// ---------- save / load ----------
function save() { if (st && st.phase !== 'night') ls.set(SAVE, JSON.stringify(st)); }
function load(): State | null {
  try {
    const s = JSON.parse(ls.get(SAVE) || 'null') as State | null;
    // v4 only: older saves (v0.5 and before) are ignored cleanly, the title then offers a new week
    if (!(s && s.version === 4 && !s.outcome && s.phase !== 'night' && (!s.booked || s.booked in D.talent))) return null;
    if (!s.club.name?.trim()) s.club.name = S.CLUBS[s.club.id].name; // the venue sign must never be blank
    S.useClub(s); return s;
  } catch { return null; }
}
function clearSave() { ls.del(SAVE); }
function loadLook(): CharLook {
  try { const l = JSON.parse(ls.get(LOOKKEY) || 'null') as CharLook | null; if (l && l.body in WARDROBE) return l; } catch { /* ignore */ }
  return { ...DEFAULT_LOOK, acc: [...DEFAULT_LOOK.acc] };
}
let look: CharLook = loadLook();

// ---------- icons ----------
const P: Record<string, string> = {
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M9 9.5h4.5a2 2 0 0 1 0 4H10a2 2 0 0 0 0 4h5M12 7v2.5M12 17.5V17"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  flame: '<path d="M12 21c4 0 7-2.8 7-6.6 0-3.4-2.4-5.6-4-7.4-.4 2.2-1.6 3.4-3 4 .3-3.4-1.4-6.3-4-8 .3 3.5-3 5.8-3 11.4C5 18.2 8 21 12 21z"/>',
  shield: '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  alert: '<path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  phones: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-5h3zM3 15a2 2 0 0 0 2 2h1v-5H3z"/>',
  mega: '<path d="m3 11 15-6v14L3 13z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 15l2 2 4-4"/>',
  door: '<path d="M13 4h3a2 2 0 0 1 2 2v14M2 20h3M13 20h9M10 12v.01M13 4.6v16.2a1 1 0 0 1-1.2 1L5 20V5.6a2 2 0 0 1 1.5-1.9l4-1.1A2 2 0 0 1 13 4.6z"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  mute: '<path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  glass: '<path d="M6 4h12l-1.5 15a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2z"/><path d="M6.6 9h10.8"/>',
  truck: '<path d="M2 6h11v10H2zM13 10h5l3 3v3h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  camera: '<rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>',
  cocktail: '<path d="M4 4h16l-8 9z"/><path d="M12 13v7M8 20h8"/>',
  doorx: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 9l6 6M15 9l-6 6"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  heart: '<path d="M12 21s-7.5-4.6-9.5-9.3C1 8 3.3 4.5 6.8 4.5c2.1 0 3.5 1.1 5.2 3 1.7-1.9 3.1-3 5.2-3 3.5 0 5.8 3.5 4.3 7.2C19.5 16.4 12 21 12 21z"/>',
  pin: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  play: '<path d="M7 4v16l13-8z"/>',
};
const svg = (k: string, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
const STAR = (on: boolean) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" fill="${on ? '#f4f1ea' : 'rgba(255,255,255,.14)'}"/></svg>`;
const chip = (txt: string, c = '') => `<span class="chip${c && !c.startsWith('var') && !c.startsWith('#') ? ' ' + c : ''}"${c.startsWith('var') || c.startsWith('#') ? ` style="--c:${c}"` : ''}>${txt}</span>`;
const bottle = (d: DrinkId) => `<span class="bottle" style="--c:${DRINKCOL[d]}"><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12l-1.5 15a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2z" fill="${DRINKCOL[d]}"/><path d="M6.6 9h10.8" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/><path d="M8.5 11.5v6" stroke="#fff" stroke-opacity=".45" stroke-width="1.5" stroke-linecap="round"/></svg></span>`;
/** Our mark: a night moth (Nyx's creature, drawn to the club lights). Four swept wings, mirror-symmetric;
    a slanted body blade, point-symmetric. White only, soft glow, no letters. */
const MARK = `<svg class="mark" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><path d="M45.5 45.5 C 39 27, 25 13, 3 11 C 13 19, 20 31, 23 46.5 C 30.5 45, 38 44.6, 45.5 45.5 Z"/><path d="M54.5 45.5 C 61 27, 75 13, 97 11 C 87 19, 80 31, 77 46.5 C 69.5 45, 62 44.6, 54.5 45.5 Z"/><path d="M45.5 54.5 C 41 66, 31 79, 15 89 C 21 78, 24 66, 24.5 53.5 C 31.5 55, 38.5 55.4, 45.5 54.5 Z"/><path d="M54.5 54.5 C 59 66, 69 79, 85 89 C 79 78, 76 66, 75.5 53.5 C 68.5 55, 61.5 55.4, 54.5 54.5 Z"/><path d="M54 18 C 55.6 36, 53.4 60, 46 82 C 44.4 64, 46.6 40, 54 18 Z"/></svg>`;

// ---------- characters: portraits rendered from our Blender models (Oyen Render), see tools/blender/ ----------
const portrait = (name: string, alt: string) => `<img class="portrait" src="portraits/${name}.png" alt="${alt}" draggable="false">`;
const djAvatar = (id: TalentId) => portrait(id, D.talent[id].name);
const SECURITY = portrait('security', 'Security guard');
const BARTENDER = portrait('bartender', 'Bartender');

const ILLUS = {
  express: `<svg class="art" viewBox="0 0 320 92" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <rect x="34" y="18" width="150" height="74" rx="4" fill="#221c30"/><rect x="44" y="34" width="62" height="58" rx="2" fill="#0f0c17"/>
    ${[0, 1, 2].map(r => [0, 1, 2, 3, 4].map(c => `<rect x="${49 + c * 11}" y="${40 + r * 16}" width="6" height="11" rx="2" fill="${['#ffc24b', '#bfe9ff', '#ff6fae', '#46d69a', '#c9813a'][(r + c) % 5]}"/>`).join('')).join('')}
    <rect x="116" y="34" width="56" height="58" rx="2" fill="#2c2440"/><rect x="40" y="6" width="138" height="16" rx="8" fill="#ff3d8b" opacity=".22"/>
    <text x="109" y="18" text-anchor="middle" font-family="Inter Variable, sans-serif" font-weight="700" font-size="10" letter-spacing="1.5" fill="#ff7ab0">OPEN 24/7</text>
    <path d="M232 20 216 50h14l-5 26 26-36h-15l8-20z" fill="#ffc24b"/><circle cx="270" cy="30" r="3" fill="#fff" opacity=".5"/><circle cx="290" cy="62" r="2" fill="#fff" opacity=".4"/></svg>`,
  standard: `<svg class="art" viewBox="0 0 320 92" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <rect x="0" y="78" width="320" height="14" fill="#1d1b28"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${10 + i * 56}" y="84" width="28" height="3" rx="1.5" fill="#3a3550"/>`).join('')}
    <rect x="56" y="20" width="132" height="54" rx="6" fill="#2a2640"/>${[0, 1, 2].map(i => `<rect x="${66 + i * 40}" y="32" width="32" height="30" rx="3" fill="#8a5a33"/><path d="M${66 + i * 40} 47h32" stroke="#5e3c22" stroke-width="2"/>`).join('')}
    <path d="M188 36h34l16 18v20h-50z" fill="#4cc9f0"/><rect x="196" y="42" width="22" height="12" rx="2" fill="#0d1b26"/>
    <circle cx="90" cy="76" r="9" fill="#0d0b12"/><circle cx="90" cy="76" r="4" fill="#4a4560"/><circle cx="214" cy="76" r="9" fill="#0d0b12"/><circle cx="214" cy="76" r="4" fill="#4a4560"/>
    <path d="M250 50h40M256 58h30" stroke="#4cc9f0" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/></svg>`,
};
Object.assign(P, {
  club: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6"/>',
  sofa: '<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 18v2M19 18v2"/>',
  crown: '<path d="M3 7l4.5 4L12 5l4.5 6L21 7l-2 11H5z"/>',
  spot: '<path d="M9 3h6l-1 6h-4z"/><path d="M10 9 5 21M14 9l5 12M7.5 15h9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
});
const UP_ICON: Record<UpgradeId, string> = { lounge: 'sofa', lights: 'spot', vip: 'crown' };
const ZONE_ICON: Record<ZoneId, string> = { door: 'door', bar: 'glass', dance: 'music', lounge: 'sofa', vip: 'crown' };

// ---------- feedback ----------
let toastT = 0;
function toast(msg: string, err = false) {
  const el = document.getElementById('toast')!;
  el.innerHTML = `${svg(err ? 'alert' : 'check')}<span>${esc(msg)}</span>`; el.className = 'toast' + (err ? ' err' : '') + (st?.phase === 'night' && screen === 'game' ? ' low' : ''); el.hidden = false; // at night the top centre belongs to the fight/inspector banners
  clearTimeout(toastT); toastT = window.setTimeout(() => { el.hidden = true; }, 2400);
}
function act(res: Result) { toast(res.msg, !res.ok); render(); return res; }
/** Numbers on result screens count up, like a score tally. */
function countUp() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-count]')) {
    const to = +el.dataset.count!, sign = el.dataset.sign === '1', t0 = performance.now(), dur = reduce ? 0 : 900;
    const step = (now: number) => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1, v = to * (1 - Math.pow(1 - k, 3));
      el.textContent = sign ? signed(v) : fmt(v); if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
const count = (v: number, sign = false) => `<span data-count="${Math.round(v)}" data-sign="${sign ? 1 : 0}">${sign ? signed(v) : fmt(v)}</span>`;
/** A buy button that says why it cannot be pressed (energy, coin) instead of just greying out. */
function costBtn(s: State, cost: number, label: string, attrs: string, cls = 'sm yellow', energy = 1) {
  const why = s.energy < energy ? 'No energy left today' : s.coin < cost ? `Need ${fmt(cost - s.coin)} more` : '';
  return why ? `<button class="btn sm" disabled title="${why}">${why}</button>` : `<button class="btn ${cls}" ${attrs}>${label}</button>`;
}

// ---------- HUD ----------
function hud(s: State) {
  const night = s.phase === 'night', p = S.plan(s);
  const gem = (k: string, c: string) => `<span class="gem" style="--c:${c}">${svg(k)}</span>`;
  const dots = S.WEEK.map((_, i) => { const h = s.history.find(x => x.day === i + 1); return `<i class="${i + 1 === s.day && !h ? 'now' : h ? (h.profit >= 0 ? 'done' : 'lost') : ''}"></i>`; }).join('');
  return `<div class="hud">
    <div class="res">
      <div class="pill ${s.coin < 0 ? 'neg' : ''}" title="Coin">${gem('coin', 'var(--yellow)')}<div><div class="k">Coin</div><div class="v">${fmt(s.coin)}</div></div></div>
      <div class="pill" title="Reputation. Reach ${D.goal.rep} by Sunday to win">${gem('star', 'var(--hiphop)')}<div><div class="k">Rep · goal ${D.goal.rep}</div><div class="row" style="gap:6px"><span class="v">${s.rep}</span><span class="meter" style="--c:var(--hiphop)"><i style="width:${Math.min(100, s.rep / D.goal.rep * 100)}%"></i></span></div></div></div>
      <div class="pill" title="Hype brings guests">${gem('flame', 'var(--edm)')}<div><div class="k">Hype</div><div class="v">${s.hype}</div></div></div>
      <div class="pill" title="Safety">${gem('shield', 'var(--house)')}<div><div class="k">Safety</div><div class="v">${s.safety}</div></div></div>
      ${night ? '' : `<div class="pill" title="CEO Energy: each office action costs 1">${gem('bolt', 'var(--green)')}<div><div class="k">Energy ${s.energy}/${D.energyPerDay}</div><div class="pips">${Array.from({ length: D.energyPerDay }, (_, i) => `<i class="${i < s.energy ? 'on' : ''}"></i>`).join('')}</div></div></div>`}
      <div class="pill" title="Three strikes (violations) close the club">${gem('alert', 'var(--red)')}<div><div class="k">Strikes</div><div class="strikes">${[0, 1, 2].map(i => `<i class="${i < s.violations ? 'on' : ''}">✕</i>`).join('')}</div></div></div>
    </div>
    <div class="center"><div class="ribbon ${night ? 'clock' : 'day'}">${night ? `<b>${S.clock(s.tick)}</b><small>${p.weekday} night</small>` : `<b>Day ${s.day} · ${p.weekday}</b><small>${esc(p.title)}</small>`}<div class="weekdots">${dots}</div></div></div>
    <div class="sys">${night ? `<button class="btn ${aiView ? 'green' : 'dark'} round" data-a="ai" aria-pressed="${aiView}" aria-label="AI view: show security states" title="AI view (I)">${svg('eye')}</button>` : ''}<button class="btn dark round" data-a="mute" aria-label="${music.muted ? 'Turn music on' : 'Mute music'}" title="Music (M)">${svg(music.muted ? 'mute' : 'music')}</button><button class="btn dark round" data-a="help" aria-label="How to play" title="How to play (Esc)">${svg('help')}</button></div>
  </div>`;
}

// ---------- Title ----------
const TICKER = ['Veltra City', 'Seven nights', 'Three clubs', 'One week to win', 'Rated 18+', 'Made by Kelompok Empuy'];
function renderTitle() {
  const saved = load();
  const line = `<span>${TICKER.map(t => `${esc(t)}<i></i>`).join('')}</span>`;
  $app.innerHTML = `<div class="marquee" aria-hidden="true"><div>${line.repeat(6)}</div></div>
    <section class="title"><div class="in">
      <div class="logo">${MARK}<h1>NYXERON</h1><span class="ver">${VERSION}</span></div>
      <div class="sub">Nightlife Empire. <em>Own the night.</em></div>
      <p>Take over a club in Veltra City. Plan by day, run the party by night, walk the floor where you are needed and grow the club from a bare room to a VIP venue. Seven nights to win the Veltra Night Awards.</p>
      <ol class="goals">
        <li>Day: stock the bar, book a DJ your crowd wants, post a promo</li>
        <li>Night: walk to the Door, Bar, Dance floor, Lounge or VIP to boost it</li>
        <li>Hit DROP on the beat and send security to fights</li>
        <li>Spend your profit on a Lounge, a Light Rig and a VIP Room</li>
        <li>Finish Sunday with ${D.goal.rep}+ reputation and zero strikes</li>
      </ol>
      <div class="actions">
        ${saved ? `<button class="btn xl yellow pulse" data-a="continue">${svg('play')}Continue day ${saved.day}</button><button class="btn xl" data-a="start">New week</button>`
          : `<button class="btn xl yellow pulse" data-a="start">${svg('play')}Play</button>`}
        <button class="linkbtn" data-a="lookedit">Your look</button><button class="linkbtn" data-a="help">How to play</button><button class="linkbtn" data-a="credits">Credits</button>
      </div>
      <div class="credits"><span class="age" title="Rated 18+">18+</span><span>Contains selling alcoholic drinks, drunk guests and fights shown as icons. Play money only. No account, no ads, no tracking.<br>${VERSION} · Kelompok Empuy · Desain Game IT9063 UKDW</span></div>
    </div></section>`;
}

// ---------- Club select (multi-club) + difficulty ----------
function renderClubs() {
  const C = S.CLUBS[pick], neon = clubNeon || C.neon;
  $app.innerHTML = `<section class="clubs"><div class="in">
    <header><span class="tagline">New week · step 1 of 2</span><h1 class="d">Pick your club</h1><p class="dim">Every club has its own size, rent and walk-in crowd. Name it, pick its neon and how hard the week should be.</p></header>
    <div class="clubgrid">${keys(S.CLUBS).map(id => { const c = S.CLUBS[id], seg = D.segments[c.local], on = id === pick;
      return `<button class="clubcard ${on ? 'on' : ''}" data-a="pickclub" data-v="${id}" aria-pressed="${on}" style="--c:${c.neon}">
        <span class="sign sign-${c.sign}">${esc(on && clubName ? clubName : c.name)}</span>
        <span class="area">${svg('pin')}${esc(c.area)}</span>
        <small>${esc(c.blurb)}</small>
        <span class="stats"><span><b>${c.capacity}</b>capacity</span><span><b>${fmt(c.rent)}</b>rent/night</span><span><b>${c.cover}</b>cover</span></span>
        <span class="row">${chip(`walk-ins: ${seg.name}`, GENRE[seg.genre])}${chip(`want ${seg.genre}`, 'ghost')}</span>
      </button>`; }).join('')}</div>
    <div class="custom frame">
      <label><span>Club name</span><input id="clubname" maxlength="18" placeholder="${esc(C.name)}" value="${esc(clubName)}" autocomplete="off"></label>
      <div><span>Neon colour</span><div class="swatches">${NEONS.map(n => `<button class="sw ${n === neon ? 'on' : ''}" data-a="neon" data-v="${n}" style="--c:${n}" aria-label="Neon ${n}"></button>`).join('')}</div></div>
      <div><span>Difficulty</span><div class="seg">${(['relaxed', 'standard'] as Difficulty[]).map(d => `<button class="${d === difficulty ? 'on' : ''}" data-a="diff" data-v="${d}" aria-pressed="${d === difficulty}">${D.difficulty[d].name}</button>`).join('')}</div><em class="segnote">${esc(D.difficulty[difficulty].blurb)}</em></div>
      <div class="row" style="margin-left:auto"><button class="btn dark" data-a="title">Back</button><button class="btn xl yellow pulse" data-a="go">${svg('user')}Next: your look</button></div>
    </div></div></section>`;
}

// ---------- Character creator ("Your look") ----------
const pretty = (id: string) => id.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
function fixLook(l: CharLook): CharLook {
  const W = WARDROBE[l.body], ok = (list: readonly string[], v: string) => (list.includes(v) ? v : list[0]);
  return { ...l, hair: ok(W.hair, l.hair), top: ok(W.top, l.top), bottom: ok(W.bottom, l.bottom), shoes: ok(W.shoes, l.shoes), acc: l.acc.filter(a => (W.acc as readonly string[]).includes(a)) };
}
function randomLook(): CharLook {
  const r = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
  const body = r(['female', 'male'] as const), W = WARDROBE[body];
  return { body, hair: r(W.hair), hairColor: r(HAIR_COLORS), top: r(W.top), topTint: r(TOP_TINTS), bottom: r(W.bottom), shoes: r(W.shoes), acc: W.acc.filter(() => Math.random() < 0.35) };
}
function renderLook() {
  const W = WARDROBE[look.body], dress = look.top === 'dress';
  const opts = (k: keyof CharLook, list: readonly string[]) => `<div class="opts">${list.map(id => `<button class="opt ${look[k] === id ? 'on' : ''}" data-a="look" data-k="${k}" data-v="${id}" aria-pressed="${look[k] === id}">${pretty(id)}</button>`).join('')}</div>`;
  const sws = (k: 'hairColor' | 'topTint', list: string[]) => `<div class="swatches sm">${list.map(c => `<button class="sw ${look[k] === c ? 'on' : ''} ${c ? '' : 'none'}" data-a="look" data-k="${k}" data-v="${c}" style="--c:${c || 'transparent'}" aria-label="${c ? `Colour ${c}` : 'Original colour'}" title="${c || 'Original fabric'}"></button>`).join('')}</div>`;
  $app.innerHTML = `<section class="creator">
    <header class="ctitle"><span class="tagline">${lookFrom === 'new' ? 'New week · step 2 of 2' : 'The CEO'}</span><h1 class="d">Your look</h1><p class="dim">This is you on the club floor. At night you walk to a zone and boost it.</p></header>
    <aside class="wardrobe frame" aria-label="Wardrobe">
      <div class="grp"><span class="cap">Body</span><div class="seg">${(['female', 'male'] as const).map(b => `<button class="${look.body === b ? 'on' : ''}" data-a="look" data-k="body" data-v="${b}" aria-pressed="${look.body === b}">${pretty(b)}</button>`).join('')}</div></div>
      <div class="grp"><span class="cap">Hair</span>${opts('hair', W.hair)}${sws('hairColor', HAIR_COLORS)}</div>
      <div class="grp"><span class="cap">Top</span>${opts('top', W.top)}${sws('topTint', TOP_TINTS)}</div>
      <div class="grp"><span class="cap">Bottom</span>${dress ? '<p class="mute" style="font-size:12px">The dress covers the legs.</p>' : opts('bottom', W.bottom)}</div>
      <div class="grp"><span class="cap">Shoes</span>${opts('shoes', W.shoes)}</div>
      <div class="grp"><span class="cap">Accessories</span><div class="opts">${W.acc.map(a => `<button class="opt ${look.acc.includes(a) ? 'on' : ''}" data-a="lookacc" data-v="${a}" aria-pressed="${look.acc.includes(a)}">${pretty(a)}</button>`).join('')}</div></div>
      <div class="foot"><button class="btn dark" data-a="lookrand">${svg('shuffle')}Randomize</button><span class="grow"></span><button class="btn dark" data-a="lookback">Back</button><button class="btn xl yellow" data-a="lookdone">${lookFrom === 'new' ? `${svg('door')}Open ${esc(clubName.trim() || S.CLUBS[pick].name)}` : 'Done'}</button></div>
    </aside></section>`;
}
function finishLook() {
  ls.set(LOOKKEY, JSON.stringify(look));
  if (lookFrom === 'new') { clearSave(); return startWeek(S.newGame(undefined, pick, clubName, clubNeon || S.CLUBS[pick].neon, difficulty, look), true); }
  const saved = load(); if (saved) { saved.look = { ...look, acc: [...look.acc] }; ls.set(SAVE, JSON.stringify(saved)); }
  screen = 'title'; toast('Look saved'); render();
}

// ---------- Day ----------
function crowdMix(s: State) {
  const w = S.segmentWeights(s); let tot = 0; for (const k in w) tot += w[k as keyof typeof w] || 0;
  const g: Record<string, number> = {};
  for (const k in w) { const gen = D.segments[k as keyof typeof D.segments].genre; g[gen] = (g[gen] || 0) + (w[k as keyof typeof w] || 0) / tot; }
  return g;
}
/** The DJ whose genre most of tonight's crowd wants (unlocked only). */
function bestDj(s: State): TalentId {
  const mix = crowdMix(s);
  return keys(D.talent).filter(id => D.talent[id].minLevel <= D.venue.level).sort((a, b) => (mix[D.talent[b].genre] || 0) - (mix[D.talent[a].genre] || 0) || D.talent[a].fee - D.talent[b].fee)[0];
}
const TABS: Record<Tab, { name: string; icon: string; c: string; desc: string }> = {
  stock: { name: 'Stock', icon: 'box', c: 'var(--yellow)', desc: 'Tap Recommended order, then Order. Drinks carry over to the next day.' },
  talent: { name: 'DJ', icon: 'phones', c: 'var(--techno)', desc: 'Book the DJ your crowd wants. Swap or cancel any time before doors open.' },
  promo: { name: 'Promo', icon: 'mega', c: 'var(--edm)', desc: 'Each channel pulls a crowd with its own music taste.' },
  staff: { name: 'Staff', icon: 'users', c: 'var(--house)', desc: 'One guard works the door for free. Extra guards patrol the floor.' },
  permits: { name: 'Permits', icon: 'file', c: 'var(--green)', desc: 'Inspectors check licenses, crowd size and IDs. Three strikes and you are closed.' },
  club: { name: 'Club', icon: 'club', c: 'var(--accent)', desc: 'Build once, keep all week. Each upgrade opens a new zone or effect at night.' },
};
interface Todo { text: string; level: 'ok' | 'warn' | 'bad'; tab: Tab }
function todos(s: State): Todo[] {
  const mix = crowdMix(s), expG = S.expectedGuests(s), dj = s.booked ? D.talent[s.booked] : null;
  const short = keys(S.shortfall(s)).filter(d => S.shortfall(s)[d] > 0).length, patrol = Math.max(0, s.security - 1);
  const out: Todo[] = [];
  out.push(dj ? { text: `${dj.name} booked`, level: 'ok', tab: 'talent' } : { text: 'Book a DJ', level: 'warn', tab: 'talent' });
  if (dj) { const m = Math.round((mix[dj.genre] || 0) * 100); out.push({ text: m >= 50 ? `${m}% of the crowd loves the music` : `Only ${m}% like ${dj.genre}: promote to fans`, level: m >= 50 ? 'ok' : 'warn', tab: 'promo' }); }
  const lq = S.permitValid(s, 'liquorOnPremise'), soon = s.permits.liquorOnPremise.expires === s.day + 1;
  out.push(!lq ? { text: 'Liquor license is dead: renew it', level: 'bad', tab: 'permits' } : soon ? { text: 'Liquor license expires tomorrow', level: 'warn', tab: 'permits' } : { text: 'Liquor license valid', level: 'ok', tab: 'permits' });
  if (expG > D.venue.crowdPermitThreshold) out.push(S.permitValid(s, 'crowd') ? { text: 'Crowd permit ready', level: 'ok', tab: 'permits' } : { text: `${expG} guests: get a crowd permit`, level: 'bad', tab: 'permits' });
  if (s.inspectTonight) out.push({ text: 'Inspector visits tonight', level: 'warn', tab: 'permits' });
  out.push(short ? { text: `${short} drink${short > 1 ? 's' : ''} will run out`, level: 'warn', tab: 'stock' } : { text: 'Bar stocked for tonight', level: 'ok', tab: 'stock' });
  const rec = S.recommendedStaff(s);
  out.push(patrol === 0 || s.security < rec.security ? { text: `Too few guards: hire ${rec.security} (fights ×3)`, level: 'warn', tab: 'staff' } : s.bartenders < rec.bartenders ? /* v1.0 playtest: same rule as the Staff tab, which said ok while this said hire */ { text: `Staff for ~${expG}: ${rec.security} guards, ${rec.bartenders} bartenders`, level: 'warn', tab: 'staff' } : { text: 'Staff ok for tonight', level: 'ok', tab: 'staff' });
  return out;
}
function badge(s: State, k: Tab) {
  const t = todos(s).filter(x => x.tab === k && x.level !== 'ok');
  if (t.length) return `<span class="badge">!</span>`;
  if (k === 'promo' && s.promos.length) return `<span class="badge ok">${s.promos.length}</span>`;
  if (k === 'club') { // a first-timer may never open this tab: flag it as soon as an upgrade is affordable
    if (s.day >= 2 && s.energy > 0 && S.UPGRADE_IDS.some(u => !s.upgrades[u] && s.coin >= D.upgrades[u].cost)) return `<span class="badge" title="You can afford a club upgrade">!</span>`;
    const n = S.UPGRADE_IDS.filter(u => s.upgrades[u]).length; return n ? `<span class="badge ok">${n}</span>` : ''; }
  return '';
}
/** The one thing to do next and why. Always visible above the dock in the day (playtest: players opened with nothing booked). */
function nextStep(s: State): { text: string; why: string; tab: Tab | null } {
  const expG = S.expectedGuests(s), sf = S.shortfall(s), shortN = keys(sf).reduce((a, d) => a + sf[d], 0), mix = crowdMix(s);
  const tomorrow = S.WEEK[s.day], energy = s.energy > 0;
  if (energy && !S.permitValid(s, 'liquorOnPremise')) return { text: 'Renew the liquor license', why: `Serving without it is a ${fmt(D.venue.liquorFine)} fine and a strike.`, tab: 'permits' };
  if (energy && expG > D.venue.crowdPermitThreshold && !S.permitValid(s, 'crowd')) return { text: 'Get a crowd permit', why: `~${expG} guests expected. Over ${D.venue.crowdPermitThreshold} without it is a strike.`, tab: 'permits' };
  if (!s.booked && (energy || s.coin)) { const b = D.talent[bestDj(s)]; return { text: `Book ${b.name} (${b.genre})`, why: `${Math.round((mix[b.genre] || 0) * 100)}% of tonight's crowd wants ${b.genre}. No DJ = satisfaction drops all night.`, tab: 'talent' }; }
  if (energy && !s.promos.length) { const g = D.talent[s.booked!].genre; return { text: 'Post one promo', why: `Hype brings guests. Pick a channel whose crowd wants ${g}.`, tab: 'promo' }; }
  if (energy && shortN > 0 && (!plan0(s).noExpress || !s.metrics.stockUnits)) return { text: 'Order stock: tap Recommended order', why: `~${fmt(shortN)} drinks would be missing tonight. Empty taps make guests leave.`, tab: 'stock' };
  if (energy && s.permits.liquorOnPremise.expires === s.day + 1) return { text: 'Renew the liquor license today', why: 'It expires tomorrow, and tomorrow has less energy to spare.', tab: 'permits' };
  if (energy && tomorrow?.noExpress && !s.incoming.length) return { text: 'Order Standard stock for tomorrow', why: `${tomorrow.weekday}: Express is sold out. Standard arrives tomorrow at normal price.`, tab: 'stock' };
  const up = S.UPGRADE_IDS.find(u => !s.upgrades[u] && s.coin - D.upgrades[u].cost >= 6000);
  if (energy && up) return { text: UP_PITCH[up], why: `${upFx(up)}. You can afford it and it lasts all week.`, tab: 'club' };
  return { text: 'Open the club', why: 'Doors at 22:00. At night walk to the zone that needs you and hit DROP on the beat.', tab: null };
}
const UP_PITCH: Record<S.UpgradeId, string> = { lounge: 'Build the Lounge: +30 guests, happier crowd', lights: 'Build the Light Rig: a hotter floor, bigger DROPs', vip: 'Build the VIP Room: bottle service for big spenders' };
/** Missing items before opening (playtest AI-P5: opened Day 1 and 2 with no DJ and no stock). */
function readiness(s: State): { text: string; tab: Tab }[] {
  const out: { text: string; tab: Tab }[] = [], sf = S.shortfall(s), short = keys(sf).filter(d => sf[d] > 0);
  if (!s.booked) out.push({ text: 'No DJ booked: guests lose satisfaction all night and DROP does nothing.', tab: 'talent' });
  if (short.length) out.push({ text: `Short on ${short.map(d => D.drinks[d].name).join(', ')}: about ${fmt(short.reduce((a, d) => a + sf[d], 0))} drinks missing.`, tab: 'stock' });
  if (!S.permitValid(s, 'liquorOnPremise')) out.push({ text: `Liquor license is dead: ${fmt(D.venue.liquorFine)} fine and a strike if inspected.`, tab: 'permits' });
  if (S.expectedGuests(s) > D.venue.crowdPermitThreshold && !S.permitValid(s, 'crowd')) out.push({ text: 'No crowd permit for 150+ guests: a strike if inspected.', tab: 'permits' });
  if (s.security < 2) out.push({ text: 'No guard on the floor: nobody can stop a fight.', tab: 'staff' });
  return out;
}
const plan0 = S.plan;
const upFx = (u: UpgradeId) => ({
  lounge: `+${D.upgrades.lounge.capacity} capacity, seated guests happier, opens the Lounge zone`,
  lights: `Crowd pulse +${D.upgrades.lights.pulse}, DROP ×${D.upgrades.lights.drop}, +${D.upgrades.lights.hype} hype every morning`,
  vip: `Premium guests walk in and buy bottle service (${D.upgrades.vip.bottlePrice} each), opens the VIP zone`,
}[u]);

function stockView(s: State) {
  const noEx = !!S.plan(s).noExpress, mult = express ? D.supplier.expressMult : 1;
  const { units, cost } = S.orderCost(order, express), need = S.forecastDrinks(s), sf = S.shortfall(s, express ? order : {});
  const incoming = s.incoming.reduce((a, i) => a + i.qty, 0), shortN = keys(sf).reduce((a, d) => a + sf[d], 0);
  const sup = (on: boolean, v: string, art: string, name: string, line: string, when: string, dis = false) =>
    `<button class="supplier ${on ? 'on' : ''}" data-a="express" data-v="${v}" aria-pressed="${on}" ${dis ? 'disabled title="Sold out today"' : ''}>${art}
      <span class="flag">${on ? chip(`${svg('check')}Selected`, 'yellow') : chip(dis ? 'Sold out' : when, 'ghost')}</span>
      <span class="in"><b>${name}</b><small>${line}</small></span></button>`;
  return `<div class="suppliers">
      ${sup(express, '1', ILLUS.express, 'Express', noEx ? 'Sold out today. Use Standard.' : 'Corner store · arrives tonight · ×1.4 price', 'Tonight', noEx)}
      ${sup(!express, '0', ILLUS.standard, 'Standard', 'Wholesale truck · arrives tomorrow · normal price', 'Tomorrow')}
    </div>
    <div class="stack">${keys(D.drinks).map(d => {
      const max = Math.max(need[d] * 1.35, s.stock[d] + order[d], 1), short = sf[d] > 0;
      return `<div class="drink slot">${bottle(d)}
        <div class="nm"><b>${D.drinks[d].name}</b><small>sells for ${D.drinks[d].price}</small></div>
        <div class="gauge ${short ? 'short' : ''}"><span><b>${s.stock[d]}</b> on shelf · need ~${need[d]}${order[d] ? ` · <span class="gold">+${order[d]} ${express ? 'tonight' : 'tomorrow'}</span>` : ''}${short ? ` · <span class="bad">short ${sf[d]}</span>` : ''}</span>
          <div class="tube"><i style="width:${s.stock[d] / max * 100}%;--c:${short ? 'var(--red)' : DRINKCOL[d]}"></i>${order[d] ? `<i class="cart" style="left:${s.stock[d] / max * 100}%;width:${order[d] / max * 100}%"></i>` : ''}<span class="need" style="left:${need[d] / max * 100}%"></span></div></div>
        <div class="unit">${Math.round(D.drinks[d].cost * mult * 10) / 10}<small>per unit</small></div>
        <div class="qty"><button class="btn sm round red" data-a="step" data-k="${d}" data-v="-10" aria-label="10 fewer ${D.drinks[d].name}" ${order[d] ? '' : 'disabled title="Nothing in the cart"'}>−</button><input type="number" id="q-${d}" min="0" step="10" value="${order[d]}" aria-label="Order ${D.drinks[d].name}"><button class="btn sm round green" data-a="step" data-k="${d}" data-v="10" aria-label="10 more ${D.drinks[d].name}">+</button></div>
      </div>`;
    }).join('')}</div>
    <div class="cart slot">
      <div class="sum"><b>${fmt(cost)}</b><small>${units ? `${units} units · ${express ? 'arrives tonight' : 'arrives tomorrow'}` : 'Cart is empty. Tap Recommended order.'}${incoming ? ` · ${incoming} already on the way` : ''}<br>${shortN ? `<span class="bad">Expected shortfall tonight: ${fmt(shortN)} drinks</span>` : `<span class="good">${express || !units ? 'Covers tonight’s forecast' : 'Shelf covers tonight; this order is for tomorrow'}</span>`}</small></div>
      <div class="row"><button class="btn" data-a="recommend">${svg('zap')}Recommended order</button>${units ? '<button class="btn dark" data-a="clear">Clear</button>' : ''}${units ? costBtn(s, cost, `${svg('truck')}Order · 1 energy`, 'data-a="order"', 'yellow') : '<button class="btn" disabled title="Cart is empty">Cart is empty</button>'}</div>
    </div>`;
}
function talentView(s: State) {
  const mix = crowdMix(s), cur = s.booked ? D.talent[s.booked].fee : 0;
  return `<div class="djs">${keys(D.talent).map(id => {
    const t = D.talent[id], locked = t.minLevel > D.venue.level, on = s.booked === id, m = Math.round((mix[t.genre] || 0) * 100), c = GENRE[t.genre];
    const fame = Math.round(t.fan / 20);
    const btn = locked ? `<button class="btn sm" disabled title="Your club is Level ${D.venue.level}">${svg('lock')}Needs Level ${t.minLevel}</button>`
      : on ? `<button class="btn sm red" data-a="cancel">Cancel</button>`
      : s.booked ? (s.coin + cur >= t.fee ? `<button class="btn sm" data-a="book" data-v="${id}">Swap</button>` : `<button class="btn sm" disabled>Need ${fmt(t.fee - s.coin - cur)} more</button>`)
      : costBtn(s, t.fee, 'Book · 1 energy', `data-a="book" data-v="${id}"`);
    return `<article class="dj ${on ? 'on' : ''} ${locked ? 'locked' : ''}" style="--c:${c}">
      <div class="flags">${chip(t.genre, c)}${on ? chip(`${svg('check')}Booked`, 'green') : locked ? chip(`${svg('lock')}`, 'ghost') : ''}</div>
      <div class="stagelight">${djAvatar(id)}</div>
      <div class="info"><h3>${t.name}</h3><div class="stars" title="Fame ${t.fan}">${[0, 1, 2, 3, 4].map(i => STAR(i < fame)).join('')}</div>
        <div class="kv"><span>Fee</span><b class="gold">${fmt(t.fee)}</b></div>
        <div class="kv"><span>Crowd likes</span><b class="${m >= 50 ? 'good' : m ? '' : 'bad'}">${m}%</b></div>
        ${btn}</div></article>`;
  }).join('')}</div>`;
}
function promoView(s: State) {
  const icon: Record<ChannelId, string> = { instagram: 'camera', tiktok: 'music', x: 'hash', posters: 'file', influencer: 'star' };
  return `<div class="cards3">${keys(D.channels).map(c => {
    const ch = D.channels[c], seg = D.segments[ch.seg], on = s.promos.includes(c), col = GENRE[seg.genre];
    return `<div class="card ${on ? 'on' : ''}"><div class="top"><span class="badgeic" style="--c:${col}">${svg(icon[c])}</span><div><h3>${ch.name}</h3><small>Brings ${seg.name}</small></div></div>
      <div class="row">${chip(`wants ${seg.genre}`, col)}${chip(`+${ch.hype} hype`, 'var(--edm)')}</div>
      <div class="kv"><span>Cost</span><b class="gold">${fmt(ch.cost)}</b></div>
      ${on ? `<button class="btn sm green" disabled>${svg('check')}Posted</button>` : costBtn(s, ch.cost, 'Post · 1 energy', `data-a="promo" data-v="${c}"`)}</div>`;
  }).join('')}</div>`;
}
function staffView(s: State) {
  const patrol = Math.max(0, s.security - 1), rec = S.recommendedStaff(s);
  const card = (k: 'security' | 'bartenders', name: string, art: string, c: string, lines: [string, string][]) => {
    lines = [[k === 'security' ? `Rule: door + 1 per 40 guests (~${S.expectedGuests(s)})` : `Rule: 1 per ~57 guests inside (~${S.expectedGuests(s)})`, `${rec[k]}${s[k] < rec[k] ? ' · hire more' : ' · ok'}`], ...lines];
    const min = k === 'bartenders' ? 1 : 0, max = k === 'security' ? D.venue.maxSecurity : D.venue.maxBartenders;
    return `<div class="staffcard"><div class="stagelight" style="--c:${c}">${art}</div>
    <div class="info"><h3 class="d" style="font-size:20px">${name}</h3>
      <div class="stepper"><button class="btn round red" data-a="staff" data-k="${k}" data-v="-1" aria-label="Fewer ${name}" ${s[k] <= min ? `disabled title="Minimum ${min}"` : ''}>−</button><b>${s[k]}</b><button class="btn round green" data-a="staff" data-k="${k}" data-v="1" aria-label="More ${name}" ${s[k] >= max ? `disabled title="Maximum ${max}"` : ''}>+</button></div>
      ${lines.map(([a, b], i) => `<div class="kv"><span>${a}</span><b class="${i === 0 ? (s[k] < rec[k] ? 'gold' : 'good') : ''}">${b}</b></div>`).join('')}</div></div>`;
  };
  return `<div class="staff">
    ${card('security', 'Security', SECURITY, 'var(--house)', [['Wage per guard', `${fmt(D.venue.securityWage)} (door guard free)`], ['Wages tonight', fmt(S.securityWages(s.security))], ['On the floor', patrol ? `1 per ${Math.round(S.capacity(s) / patrol)} guests` : 'nobody']])}
    ${card('bartenders', 'Bartenders', BARTENDER, 'var(--yellow)', [['Wage per bartender', fmt(D.venue.bartenderWage)], ['Wages tonight', fmt(s.bartenders * D.venue.bartenderWage)], ['Drinks per 5 min', String(s.bartenders * D.venue.barPerBartender)]])}
  </div><p class="dim" style="font-size:12.5px">Hiring is free and costs no energy. Total wages tonight: <b class="gold">${fmt(S.wagesFor(s))}</b>.</p>`;
}
function permitsView(s: State) {
  return `<div class="cards3">${keys(D.permits).map(pid => {
    const Pm = D.permits[pid], ok = S.permitValid(s, pid), soon = s.permits[pid].expires === s.day + 1, canRenew = !ok || soon;
    const c = ok && !soon ? 'var(--green)' : soon ? 'var(--yellow)' : pid === 'crowd' && !s.permits[pid].expires ? '#7a6fa6' : 'var(--red)';
    return `<div class="card"><div class="top"><span class="badgeic" style="--c:${c}">${svg('file')}</span><div><h3>${Pm.name}</h3><small>Lasts 30 days</small></div></div>
      <div>${chip(esc(S.permitNote(s, pid)), c)}</div><div class="kv"><span>Cost</span><b class="gold">${fmt(Pm.cost)}</b></div>
      ${canRenew ? costBtn(s, Pm.cost, `${s.permits[pid].expires ? 'Renew' : 'Apply'} · 1 energy`, `data-a="permit" data-v="${pid}"`) : `<button class="btn sm green" disabled>${svg('check')}Valid</button>`}</div>`;
  }).join('')}</div>
  <p class="dim" style="font-size:12.5px">${s.difficulty === 'relaxed' ? (s.inspectTonight ? '<b class="gold">An inspector visits tonight.</b> ' : 'No inspector tonight (Relaxed announces every visit in the morning). ') : 'Inspectors come about 15% of nights, 60% when the liquor license is dead. '}Fines: ${fmt(D.venue.liquorFine)} for liquor, ${fmt(D.venue.fine)} for anything else.</p>`;
}
function clubView(s: State) {
  return `<div class="cards3 ups">${S.UPGRADE_IDS.map(u => {
    const U = D.upgrades[u], on = s.upgrades[u], best = S.WEEK[U.best - 1].weekday;
    return `<div class="card up ${on ? 'on' : ''}"><div class="top"><span class="badgeic" style="--c:${on ? 'var(--green)' : 'var(--ink)'}">${svg(UP_ICON[u])}</span><div><h3>${U.name}</h3><small>${esc(U.blurb)}</small></div></div>
      <p class="fx">${esc(upFx(u))}.</p>
      <div class="kv"><span>Best by</span><b>${best}</b></div><div class="kv"><span>Cost</span><b class="gold">${fmt(U.cost)}</b></div>
      ${on ? `<button class="btn sm green" disabled>${svg('check')}Built</button>` : costBtn(s, U.cost, 'Build · 1 energy', `data-a="build" data-v="${u}"`)}</div>`;
  }).join('')}</div>
  <p class="dim" style="font-size:12.5px">Upgrades stay for the whole week and show up in the venue. Locked zones stay dark behind a rope until built.</p>`;
}
function windowView(s: State) {
  const T = TABS[tab], body = { stock: stockView, talent: talentView, promo: promoView, staff: staffView, permits: permitsView, club: clubView }[tab](s);
  return `<div class="modal" data-a="closewin"><div class="window frame" style="--c:${T.c}" role="dialog" aria-modal="true" aria-label="${T.name}">
    <header><span class="ic" style="color:${T.c}">${svg(T.icon)}</span><div class="grow"><h2>${T.name}</h2><p>${T.desc}</p></div><button class="btn round dark" data-a="closewin" aria-label="Close">${svg('x')}</button></header>
    <div class="tabs" role="tablist">${keys(TABS).map(k => `<button role="tab" aria-selected="${tab === k}" data-a="tab" data-v="${k}">${TABS[k].name}</button>`).join('')}</div>
    <div class="body">${body}</div></div></div>`;
}
function renderDay(s: State) {
  const p = S.plan(s), mix = crowdMix(s), dj = s.booked ? D.talent[s.booked] : null, expG = S.expectedGuests(s);
  const match = dj ? Math.round((mix[dj.genre] || 0) * 100) : 0, list = todos(s), nx = nextStep(s);
  const mark = { ok: 'check', warn: 'alert', bad: 'x' } as const;
  $app.innerHTML = hud(s) + `
    <aside class="quest frame"><span class="tagline">${esc(p.stage)} · today's challenge</span><h2>${esc(p.title)}</h2><p>${esc(p.brief)}</p>
      <div class="goalline"><span class="cap">Week goal</span><b>Rep ${D.goal.rep}+ and 0 strikes by Sunday</b><span class="dim">now ${s.rep} · ${s.violations} strike${s.violations === 1 ? '' : 's'}</span></div>
      <ul class="todo">${list.map(t => `<li class="slot ${t.level}" data-a="tab" data-v="${t.tab}" style="cursor:pointer"><span class="box">${svg(mark[t.level])}</span>${esc(t.text)}</li>`).join('')}</ul></aside>
    <aside class="tonight frame"><h3>Tonight's forecast</h3>
      <div class="kv"><span>Expected guests</span><b>~${expG}</b></div><div class="kv"><span>Guest goal</span><b>${S.guestTarget(s)}+</b></div>
      <div class="kv"><span>Capacity</span><b>${S.capacity(s)}</b></div>
      <div class="kv"><span>DJ</span><b style="color:${dj ? GENRE[dj.genre] : 'inherit'}">${dj ? esc(dj.name) : 'none'}</b></div>
      <div class="kv"><span>Crowd match</span><b class="${dj ? (match >= 50 ? 'good' : 'gold') : 'dim'}">${dj ? match + '%' : '—'}</b></div>
      <div class="kv"><span>Difficulty</span><b>${D.difficulty[s.difficulty].name}</b></div>
      <span class="dim" style="font-size:12px;margin-top:2px">Crowd's music taste</span>
      <div class="taste">${GENRES.filter(g => mix[g]).map(g => `<i class="${dj?.genre === g ? 'mine' : ''}" style="--c:${GENRE[g]};width:${mix[g] * 100}%"></i>`).join('')}</div>
      <div class="legend">${GENRES.filter(g => mix[g]).map(g => `<span><i class="dot" style="--c:${GENRE[g]}"></i>${g} ${Math.round(mix[g] * 100)}%</span>`).join('')}</div>
      ${s.log.length ? `<p class="dim" style="font-size:11.5px;margin-top:4px">${s.log.slice(-2).map(esc).join(' ')}</p>` : ''}</aside>
    ${tutOn && s.day === 1 ? '' : `<button class="nexthint frame" data-a="hint" data-v="${nx.tab || 'open'}"><span class="cap">Next</span><b>${esc(nx.text)}</b><span class="why">${esc(nx.why)}</span></button>`}
    <nav class="dock frame" aria-label="Office">${keys(TABS).map(k => `<button class="dockbtn" style="--c:${TABS[k].c}" data-a="tab" data-v="${k}" data-tab="${k}" aria-label="${TABS[k].name}">${svg(TABS[k].icon)}${TABS[k].name}${badge(s, k)}</button>`).join('')}</nav>
    <div class="opengo"><small>Doors at 22:00</small><button class="btn xl yellow ${nx.tab ? '' : 'pulse'}" data-a="open">${svg('door')}Open club</button></div>
    ${win ? windowView(s) : ''}`;
}
function showReady(s: State, issues: { text: string; tab: Tab }[]) {
  const o = document.getElementById('overlay')!;
  o.innerHTML = `<div class="window frame ready" role="dialog" aria-modal="true" aria-labelledby="rd-h">
    <header><span class="ic">${svg('alert')}</span><div class="grow"><h2 id="rd-h">Ready to open?</h2><p>${issues.length} thing${issues.length > 1 ? 's' : ''} will hurt tonight. You can still open.</p></div><button class="btn round dark" data-a="closehelp" aria-label="Close">${svg('x')}</button></header>
    <div class="body"><ul class="readylist">${issues.map(i => `<li><span>${esc(i.text)}</span><button class="btn sm" data-a="fix" data-v="${i.tab}">Fix</button></li>`).join('')}</ul>
    <div class="row" style="justify-content:flex-end;margin-top:4px"><button class="btn dark" data-a="openanyway">Open anyway</button><button class="btn yellow" data-a="fix" data-v="${issues[0].tab}">Fix first: ${TABS[issues[0].tab].name}</button></div></div></div>`;
  o.hidden = false; (o.querySelector('[data-a=fix]') as HTMLElement).focus();
}

// ---------- Night ----------
function alertCard(s: State, a: Alert) {
  const left = a.timed ? Math.max(0, (a.expires ?? 0) - s.tick) : 0;
  const icon = { fight: 'shield', stock: 'glass', queue: 'users', inspection: 'file' }[a.type];
  let actions = '';
  const onWay = a.type === 'fight' && s.night!.guards.some(g => g.state === 'respond' && g.target === a.guestId);
  if (a.type === 'fight') actions = onWay ? `${chip(`${svg('shield')}Guard on the way`, 'var(--house)')}<span class="dim" style="font-size:11.5px">${left * 5} min left</span>` : `<button class="btn sm red" data-a="resolve" data-v="${a.id}">Send security · S</button><span class="dim" style="font-size:11.5px">${left * 5} min left</span>`;
  else if (a.type === 'stock' && a.drink) actions = s.coin >= S.emergencyCost(a.drink) ? `<button class="btn sm yellow" data-a="restock" data-v="${a.id}">Rush +40 · ${fmt(S.emergencyCost(a.drink))}</button><button class="btn sm dark" data-a="resolve" data-v="${a.id}" aria-label="Dismiss">${svg('x')}</button>` : `<button class="btn sm" disabled>Need ${fmt(S.emergencyCost(a.drink) - s.coin)} more</button><button class="btn sm dark" data-a="resolve" data-v="${a.id}" aria-label="Dismiss">${svg('x')}</button>`;
  else if (a.type === 'queue') actions = `<button class="btn sm" data-a="zone" data-v="door">Walk to Door · Z</button><button class="btn sm dark" data-a="resolve" data-v="${a.id}">OK</button>`;
  else actions = `<button class="btn sm" data-a="zone" data-v="door">Walk to Door · Z</button><button class="btn sm dark" data-a="resolve" data-v="${a.id}">OK</button>`;
  return `<div class="alert ${a.type}"><span class="aic">${svg(icon)}</span><div class="tx"><b>${esc(a.title)}</b><p>${esc(a.detail)}</p><div class="row">${actions}</div></div>${a.timed ? `<span class="timer" style="width:${left / S.fightTimer(s) * 100}%"></span>` : ''}</div>`;
}
function zoneBar(s: State) {
  const N = s.night!, here = N.ceo.zone, to = N.ceo.to;
  return `<div class="zonebar frame" aria-label="Where you stand">
    <div class="zchips">${S.ZONE_IDS.map(z => { const Z = S.ZONES[z], locked = !!Z.needs && !s.upgrades[Z.needs], on = here === z, go = !here && to === z;
      return `<button class="zchip ${on ? 'on' : ''} ${go ? 'go' : ''} ${locked ? 'locked' : ''}" data-a="zone" data-v="${z}" data-zone="${z}" aria-pressed="${on}" ${locked ? `aria-disabled="true" title="Build the ${D.upgrades[Z.needs!].name} in the Club tab"` : `title="Walk to ${Z.name} (${Z.key})"`}>${svg(locked ? 'lock' : ZONE_ICON[z])}<span>${Z.name}</span><span class="key">${Z.key}</span></button>`; }).join('')}</div>
    <div class="zline">${here ? `<span class="cap">You · ${S.ZONES[here].name}</span><span>${esc(S.zoneFx(here))}</span>` : `<span class="cap">Walking</span><span>to the ${S.ZONES[to].name} · ${Math.max(1, N.ceo.arrive - s.tick) * 5} min</span>`}</div>
  </div>`;
}
function renderNight(s: State) {
  const N = s.night!, open = N.alerts.filter(a => !a.done), ins = N.inspection?.state === 'warning';
  const dj = s.booked ? D.talent[s.booked] : null, target = S.guestTarget(s);
  const late = N.barQueue.filter(o => o.waited >= 2).length, used = s.metrics.ceoCallUsed;
  const fight = open.find(a => a.type === 'fight'), fightOnWay = fight && N.guards.some(g => g.state === 'respond' && g.target === fight.guestId);
  const objs: [string, boolean][] = [['Valid liquor license', N.openedWithLiquor], [`${target}+ guests (${N.admitted})`, N.admitted >= target], ['No fight left unresolved', s.metrics.fightsUnresolved === 0], ['Profit tonight', false]];
  $app.innerHTML = hud(s) + `
    <div class="banners">
      ${fight ? `<div class="banner-alert fight">${svg('shield')}<span>Fight on the floor · ${Math.max(0, (fight.expires ?? 0) - s.tick) * 5} min to stop it</span>${fightOnWay ? '<b>Guard on the way</b>' : `<button class="btn sm red" data-a="resolve" data-v="${fight.id}">Send security · S</button>`}</div>` : ''}
      ${ins ? `<div class="banner-alert">${svg('alert')}<span>Inspector in the club. Check at ${S.clock(N.inspection!.checkAt!)}</span>${N.ceo.to === 'door' ? '<b>You are sweeping IDs</b>' : '<button class="btn sm" data-a="zone" data-v="door">Walk to Door · Z</button>'}</div>` : ''}
    </div>
    <div class="alertstack" aria-live="polite">${open.map(a => alertCard(s, a)).join('')}</div>
    <aside class="monitors">
      <div class="mon frame"><h3>Bar line ${late ? chip(`${late} leaving`, 'red') : ''}</h3><div class="row" style="align-items:baseline"><span class="bigv ${late ? 'bad' : ''}">${N.barQueue.length}</span><span class="dim">waiting</span></div>
        <div class="kv"><span>Served by you</span><b class="good">${s.metrics.ceoServed + s.metrics.ceoAuto}</b></div><div class="kv"><span>Gave up</span><b class="${N.barWalkouts ? 'bad' : ''}">${N.barWalkouts}</b></div></div>
      ${aiView ? aiMonitor(s) : `<div class="mon frame"><h3>Goals</h3><ul class="objs">${objs.map(o => `<li class="${o[1] ? 'done' : ''}"><span class="box">${o[1] ? svg('check') : ''}</span>${o[0]}</li>`).join('')}</ul></div>`}
      <div class="mon frame shelfmon"><h3>Shelves · ${N.guests.length}/${S.capacity(s)} inside</h3><div class="shelf">${keys(D.drinks).map(d => { const s0 = Math.max(1, N.startStock[d]), pct = Math.min(100, s.stock[d] / s0 * 100);
        return `<div class="s"><span>${D.drinks[d].name}</span><span class="tube"><i style="width:${pct}%;--c:${pct < 1 ? 'var(--red)' : pct < 20 ? 'var(--yellow)' : DRINKCOL[d]}"></i></span><b class="${s.stock[d] ? '' : 'bad'}">${s.stock[d]}</b></div>`; }).join('')}</div></div>
    </aside>
    <div class="ticker">${N.events.slice(0, 3).map(e => `<div class="k-${e.kind}"><span class="t">${e.time}</span><span>${esc(e.msg)}</span></div>`).join('')}</div>
    ${zoneBar(s)}
    ${doorsCard ? doorsView(s) : ''}
    <nav class="dock frame" aria-label="Night controls">
      <div class="speed"><button class="btn ${paused && !doorsCard ? 'yellow' : 'dark'} round" data-a="pause" aria-label="${paused ? 'Resume' : 'Pause'}" title="Pause (Space)">${svg(paused ? 'play' : 'pause')}</button>${[1, 2, 3].map(n => `<button class="btn sm ${!paused && speed === n ? 'blue' : 'dark'}" data-a="speed" data-v="${n}" title="Speed ${n}× (${n})">${n}×</button>`).join('')}</div>
      <span class="sep"></span>
      <div class="ability"><button class="btn ${used ? '' : 'purple'}" data-a="ceo" data-v="happyhour" ${used ? `disabled title="One CEO Call per night: ${used === 'happyhour' ? 'Happy hour' : 'Close door'} used"` : 'title="Happy hour: drinks −30% for 30 min (Q)"'} aria-label="Happy hour">${svg('cocktail')}</button><span class="key">Q</span>${used === 'happyhour' ? 'Used' : 'Happy hour'}</div>
      <div class="ability"><button class="btn ${used ? '' : 'red'}" data-a="ceo" data-v="closedoor" ${used ? 'disabled title="One CEO Call per night"' : 'title="Close the door for 30 min"'} aria-label="Close the door">${svg('doorx')}</button>${used === 'closedoor' ? 'Used' : 'Close door'}</div>
      <span class="sep"></span>
      <div class="nowplay" style="--c:${dj ? GENRE[dj.genre] : '#5a4c8a'}"><span class="face">${dj ? djAvatar(s.booked!) : ''}</span><div><b>${dj ? esc(dj.name) : 'Playlist'}</b><small>${dj ? `${dj.genre} · ${S.BPM[dj.genre]} BPM` : 'no DJ'}</small></div></div>
      <span class="sep"></span>
      ${pulseWidget(s)}
      <span class="sep"></span>
      <div class="cash"><b>${fmt(N.cover + N.bar + N.vip)}</b><small>takings tonight</small></div>
    </nav>`;
  // the dock height changes with screen and touch sizing: stack the zone chips right above it (iPad check: they overlapped by 6px)
  const dk = $app.querySelector<HTMLElement>('nav.dock'), zb = $app.querySelector<HTMLElement>('.zonebar');
  if (dk && zb) zb.style.bottom = `${innerHeight - dk.getBoundingClientRect().top + 8}px`;
}

/** Every night starts paused on this card (AI-P3/P4: the night ran out before they had read the HUD). */
function doorsView(s: State) {
  const p = S.plan(s), k = (x: string) => `<span class="kbd">${x}</span>`;
  return `<div class="doors frame" role="dialog" aria-label="Doors open"><span class="cap">${p.weekday} night · ${esc(p.title)}</span><h2>Doors open at 22:00</h2>
    <ul><li>Tap the drink bubbles over the bar to serve.</li><li>Walk where you are needed: ${k('Z')} Door ${k('X')} Bar ${k('C')} Floor${s.upgrades.lounge ? ` ${k('V')} Lounge` : ''}${s.upgrades.vip ? ` ${k('B')} VIP` : ''}, or tap the floor.</li><li>${k('F')} DROP when the ring closes on the beat. ${k('S')} sends security to a fight.</li></ul>
    <div class="row"><button class="btn xl yellow" data-a="startnight">${svg('play')}Start the night</button><span class="mute" style="font-size:12px">or press Space · the night lasts about a minute at 1×</span></div></div>`;
}
const ZONE_TXT = { chill: 'Crowd cooling off', groove: 'In the groove', hot: 'Overheated' } as const;
function pulseWidget(s: State) {
  const N = s.night!, z = S.pulseZone(N.energy), cd = Math.max(0, N.lastDrop + D.pulse.cooldown - s.tick), noDj = !s.booked;
  const call = !noDj && !cd && z === 'chill' && !paused; // playtest AI-P5 never pressed DROP: it now pulses when the crowd cools
  return `<div class="pulsew z-${z}" id="pulse">
    <span class="heart" id="heart">${svg('heart')}</span>
    <span class="beatdots" id="beatdots" title="The beat: DROP lands on a lit dot">${'<i></i>'.repeat(4)}</span>
    <div class="pv"><b id="bpm">${S.heartBpm(N.energy)}</b><small>crowd BPM<br><span>${ZONE_TXT[z]}</span></small>
      <span class="zbar"><i style="left:${N.energy}%"></i></span></div>
    <button class="dropbtn ${cd || noDj ? 'cool' : ''} ${call ? 'call' : ''}" data-a="drop" aria-label="Drop the beat (F)" ${noDj ? 'title="No DJ booked tonight"' : cd ? `title="DJ is building up: ${cd * 5} min"` : 'title="Tap when the ring closes on the beat (F)"'}><span class="ring" id="ring"></span><b>DROP</b><small>${noDj ? 'no DJ' : cd ? `${cd * 5} min` : call ? 'now!' : 'on the beat'}</small><span class="key">F</span></button>
  </div>`;
}
function aiMonitor(s: State) {
  const N = s.night!, gs: Record<string, number> = { dance: 0, bar: 0, lounge: 0, rowdy: 0, fight: 0 };
  for (const g of N.guests) gs[g.fighting ? 'fight' : g.state || 'dance']++;
  const col: Record<string, string> = { door: '#b7abd9', patrol: 'var(--green)', respond: 'var(--red)', calm: 'var(--yellow)', return: 'var(--blue)' };
  return `<div class="mon frame aimon"><h3>AI monitor ${chip('FSM', 'var(--green)')}</h3>
    <div class="cap">Security (${N.guards.length})</div>
    <ul class="gl">${N.guards.map(g => `<li><span class="dot" style="--c:${col[g.state]}"></span>Guard ${g.id + 1}<b style="color:${col[g.state]}">${g.state.toUpperCase()}</b></li>`).join('')}</ul>
    <div class="cap">Guests</div>
    <div class="gsx">${Object.entries(gs).map(([k, v]) => `<span class="${k}"><b>${v}</b>${k}</span>`).join('')}</div>
    <div class="kv"><span>Calmed / responses</span><b>${s.metrics.calms} / ${s.metrics.responses}</b></div>
    <div class="kv"><span>Avg response</span><b>${s.metrics.responses ? Math.round(s.metrics.responseTicks / s.metrics.responses * 5) + ' min' : '—'}</b></div></div>`;
}

// ---------- Results ----------
const starsFor = (done: number) => (done >= 4 ? 3 : done === 3 ? 2 : done === 2 ? 1 : 0);
function topZone(z: Record<ZoneId, number>) { const k = S.ZONE_IDS.reduce((a, b) => (z[b] > z[a] ? b : a)); return z[k] ? k : null; }
function renderReport(s: State) {
  const r = s.report!, o = s.outcome, wd = S.WEEK[r.day - 1].weekday, stars = starsFor(r.objectivesDone), tz = topZone(r.zoneTicks);
  const lines: [string, number][] = ([
    ['Door (cover)', r.cover], ['Bar sales', r.bar], ['VIP bottles', r.vip], ['Entertainment tax 40%', -r.tax], ['Drinks poured', -r.cogs], ['Wages', -r.wages], ['Rent', -r.rent],
    ['DJ fee', -r.spend.talent], ['Promos', -r.spend.promo], ['Permits (daily share)', -r.permitShare], ['Express premium', -r.spend.premium], ['Rush restock', -r.emergency], ['Fines', -r.fines],
  ] as [string, number][]).filter(x => x[1] !== 0 || x[0] === 'Bar sales');
  const head = stars === 3 ? 'What a night!' : r.profit >= 0 ? 'Night complete' : 'Rough night';
  const next = o ? null : S.WEEK[r.day];
  $app.innerHTML = hud(s) + `<div class="results">
    <section class="resultcard frame" style="--c:${stars >= 2 ? 'var(--yellow)' : r.profit >= 0 ? 'var(--purple)' : 'var(--red)'}">
      <header><small>${wd} night · day ${r.day} of 7</small><h1>${head}</h1><div class="bigstars">${[0, 1, 2].map(i => STAR(i < stars)).join('')}</div></header>
      <div class="tiles">
        <div class="slot"><small>Profit</small><b class="${r.profit >= 0 ? 'gold' : 'bad'}">${count(r.profit, true)}</b><small>${s.negDays ? `<span class="bad">debt ${s.negDays}/3 days</span>` : `${fmt(s.coin)} in bank`}</small></div>
        <div class="slot"><small>Reputation</small><b class="${r.repDelta >= 0 ? 'good' : 'bad'}">${r.repDelta >= 0 ? '+' : '−'}${Math.abs(r.repDelta)}</b><small>now ${r.rep} · goal ${D.goal.rep}</small></div>
        <div class="slot"><small>Guests</small><b>${count(r.guests)}</b><small>${r.ordersServed} drinks · sat ${r.avgSat}%</small></div>
      </div>
      <div class="tiles" style="margin-top:10px">
        <div class="slot"><small>Crowd pulse</small><b>${r.avgPulse}</b><small>avg BPM · groove ${r.groovePct}% · ${r.drops.perfect + r.drops.good} drops</small></div>
        <div class="slot"><small>Security</small><b>${r.calms}</b><small>calmed · ${r.avgResponse ? `${r.avgResponse}m to a fight` : 'no fights reached'}</small></div>
        <div class="slot"><small>You</small><b>${tz ? esc(S.ZONES[tz].name) : '—'}</b><small>${tz ? `${r.zoneTicks[tz] * 5} min there · ${r.ceoServed + r.ceoAuto} drink${r.ceoServed + r.ceoAuto === 1 ? '' : 's'} by you` : 'you stayed put'}</small></div>
      </div>
      <div class="sec"><h3>Goals</h3><ul class="objs">${r.objectives.map(x => `<li class="${x.done ? 'done' : ''}"><span class="box">${x.done ? svg('check') : ''}</span>${x.text}</li>`).join('')}</ul></div>
      <div class="sec"><h3>Why it went this way</h3><ul class="why">${r.explain.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
        ${r.inspection ? `<p style="font-size:13px" class="${r.inspection.length ? 'bad' : 'good'}">Inspection: ${r.inspection.length ? esc(r.inspection.join('. ')) : 'passed, clean record'}.</p>` : ''}</div>
      ${next ? `<div class="sec"><h3>Tomorrow · ${next.weekday}</h3><p class="dim" style="font-size:13px"><b style="color:var(--ink)">${esc(next.title)}.</b> ${esc(next.brief)}</p></div>` : ''}
      <div class="cta">${o ? `<button class="btn xl yellow pulse" data-a="end">${svg('star')}Week result</button>` : `<button class="btn xl yellow pulse" data-a="next">${svg('play')}Next day: ${next!.weekday}</button>`}</div>
    </section>
    <aside class="receipt" aria-label="Money breakdown">
      <div class="hd"><b>${esc(s.club.name.toUpperCase())}</b>${esc(S.CLUBS[s.club.id].area)}, Veltra City<br>${wd} night, day ${r.day}</div><hr>
      ${lines.map(([k, v]) => `<div class="ln ${v < 0 ? 'minus' : ''}"><span>${k}</span><span>${signed(v)}</span></div>`).join('')}<hr>
      <div class="ln tot"><span>Net</span><span>${signed(r.profit)}</span></div>
      ${r.built.length ? `<div class="ln minus" style="margin-top:8px"><span>Built: ${r.built.map(u => D.upgrades[u].name).join(', ')}</span><span>${signed(-r.spend.upgrades)}</span></div>` : ''}
      <div class="ft">${r.guests} guests, ${r.ordersServed} drinks${r.bottles ? `, ${r.bottles} bottles` : ''}<br>Thank you, come again</div>
    </aside></div>`;
}
function renderEnd(s: State) {
  const o = s.outcome!, max = Math.max(1, ...s.history.map(h => Math.abs(h.profit)));
  const total = s.history.reduce((a, h) => a + h.profit, 0), stars = o.type === 'victory' ? 3 : o.type === 'survived' ? (s.rep >= D.goal.rep - 5 ? 2 : 1) : 0;
  const c = o.type === 'victory' ? 'var(--yellow)' : o.type === 'defeat' ? 'var(--red)' : 'var(--house)';
  const built = S.UPGRADE_IDS.filter(u => s.upgrades[u]);
  $app.innerHTML = `<div class="results" style="align-items:center">
    <section class="resultcard frame" style="--c:${c}">
      <header><small>${o.type === 'victory' ? 'Victory' : o.type === 'defeat' ? `Game over · day ${s.day}` : 'Week complete'} · ${D.difficulty[s.difficulty].name}</small><h1 style="color:${c}">${esc(o.title)}</h1><div class="bigstars">${[0, 1, 2].map(i => STAR(i < stars)).join('')}</div>
        <p class="dim" style="margin-top:10px;font-size:14px">${esc(o.reason)}</p></header>
      <div class="tiles">
        <div class="slot"><small>Reputation</small><b>${count(s.rep)}</b><small>goal ${D.goal.rep}</small></div>
        <div class="slot"><small>Week profit</small><b class="${total >= 0 ? 'gold' : 'bad'}">${count(total, true)}</b><small>${fmt(s.coin)} in bank</small></div>
        <div class="slot"><small>Strikes</small><b class="${s.violations ? 'bad' : 'good'}">${s.violations}</b><small>goal 0</small></div></div>
      <div class="sec"><h3>Profit per night</h3></div>
      <div class="chart slot">${S.WEEK.map((w, i) => { const h = s.history.find(x => x.day === i + 1);
        return `<div>${h ? `<span>${signed(h.profit)}</span><i class="${h.profit < 0 ? 'neg' : ''}" style="height:${Math.round(Math.abs(h.profit) / max * 84)}px"></i>` : '<i class="none"></i>'}<span>${w.weekday.slice(0, 3)}</span></div>`; }).join('')}</div>
      <div class="sec"><h3>Your club</h3><div class="row">${S.UPGRADE_IDS.map(u => chip(`${svg(built.includes(u) ? 'check' : 'lock')}${D.upgrades[u].name}`, built.includes(u) ? 'green' : 'ghost')).join('')}${chip(esc(s.club.name), 'ghost')}${chip(D.difficulty[s.difficulty].name, 'ghost')}</div></div>
      <div class="cta"><button class="btn xl yellow pulse" data-a="start">${svg('play')}Play again</button><button class="btn dark" data-a="title">Title</button></div>
      <p class="logline"><button class="linkbtn" data-a="exportlog">${svg('download')}Download playtest log (JSON)</button><span class="mute">Anonymous, stays in this browser until you download it.</span></p>
    </section></div>`;
}

function render() {
  if (screen === 'clubs') renderClubs();
  else if (screen === 'look') renderLook();
  else if (screen === 'title' || !st) renderTitle();
  else if (screen === 'end') renderEnd(st);
  else if (st.phase === 'day') renderDay(st);
  else if (st.phase === 'night') renderNight(st);
  else renderReport(st);
  $world.classList.toggle('dim', screen === 'end' || (screen === 'game' && (st?.phase === 'report' || win)));
  $world.classList.toggle('soft', screen === 'clubs');
  countUp(); save(); coach(true);
}

// ---------- the world: one 3D canvas, always the venue ----------
const t0 = performance.now();
const crowd = (n: number, t: number): Guest[] => Array.from({ length: n }, (_, i) => ({ id: 500 + i, seg: (['genz', 'urban', 'locals', 'premium', 'community'] as const)[i % 5], sat: 72, drunk: 0, drinkMult: 1, stay: 99, underage: false, waited: 0, inside: Math.floor(t / 900) + i * 3 }));
let lastEnergy = -1;
const PIN_AT = { stock: 'bar', queue: 'door', inspection: 'office' } as const;
const PIN_OLD = { stock: [1.2, 11.5, 2.4], queue: [9.5, 13.2, 2], inspection: [1.9, 1.4, 2.6] } as const;
function drawWorld(now: number) {
  const t = reduce ? 0 : now - t0, W = innerWidth, narrow = W < 760, beat = music.beat();
  const dj = st?.booked ?? null, g = dj ? D.talent[dj].genre : null;
  const staff = st ? { bartenders: st.bartenders, security: st.security } : { bartenders: 3, security: 3 };
  const club = screen === 'title' || screen === 'clubs' || screen === 'look' || !st ? { id: pick, name: (screen !== 'title' && clubName.trim()) || S.CLUBS[pick].name, neon: clubNeon || S.CLUBS[pick].neon } : st.club;
  const base = { time: t, club, beat, touch: TOUCH };
  const draw = (o: Omit<R.VenueOpts, keyof typeof base>, hits = false) => R.renderVenue($world, { ...base, ...o }, hits);
  if (screen === 'look') draw({ live: true, dj: 'mira', djGenre: 'House', energy: 45, staff, guests: [], upgrades: ALL_UP, ceo: { look, zone: 'dance', name: 'You' }, focus: 'ceo', zoom: 1, dx: narrow ? 0 : -W * .14 });
  else if (screen === 'title' || screen === 'clubs' || !st) draw({ live: true, dj: 'rhea', djGenre: 'EDM', energy: 70, staff, guests: crowd(70, t), upgrades: ALL_UP, ceo: { look, zone: 'bar', name: 'You' }, zoom: narrow ? 1.3 : 1.05, dx: narrow || screen === 'clubs' ? 0 : W * .2 });
  else if (st.phase === 'night' && st.night) {
    const N = st.night;
    const pins = N.alerts.filter(a => !a.done && a.type !== 'fight').map(a => { const k = a.type as keyof typeof PIN_AT; return { id: a.id, at: PIN_AT[k], gx: PIN_OLD[k][0], gy: PIN_OLD[k][1], z: PIN_OLD[k][2], color: a.type === 'inspection' ? '#8f6bff' : '#ffcc33' }; });
    draw({ live: !paused, dj, djGenre: g, staff, guests: N.guests, guards: N.guards, energy: N.energy, ai: aiView, queue: N.queue.length, pins, bar: N.barQueue, sales: N.sales, labels: true, zones: true, upgrades: st.upgrades, ceo: { look: st.look, zone: N.ceo.to, name: 'You' }, happy: st.tick < N.happyHourUntil, pace: speed, zoom: narrow ? 1.25 : .98, dy: narrow ? -20 : 4 }, true);
    if (Math.abs(N.energy - lastEnergy) > 1) { lastEnergy = N.energy; music.setEnergy(N.energy); }
    // heart beats with the music; the ring closes in on every kick so the player can time the DROP
    const f = beat.pos % 1, heart = document.getElementById('heart'), ring = document.getElementById('ring');
    if (heart) heart.style.transform = `scale(${1 + Math.exp(-f * 6) * .28})`;
    if (ring) { ring.style.transform = `scale(${1 + (1 - f) * .45})`; ring.style.opacity = String(.25 + f * .75); }
    const bd = document.getElementById('beatdots'); // visible beat (AI-P2): one dot per kick, the lit one is now
    if (bd) { const n = Math.floor(beat.pos) % 4; bd.querySelectorAll('i').forEach((el, i) => el.classList.toggle('on', beat.on && i === n && f < .5)); }
  } else if (st.phase === 'day') draw({ live: !!dj, dj, djGenre: g, energy: 30, staff, labels: true, upgrades: st.upgrades, ceo: { look: st.look, zone: 'bar', name: 'You' }, zoom: narrow ? 1.25 : .98, dy: 4 });
  else draw({ live: true, dj, djGenre: g, energy: 60, staff, guests: crowd(50, t), upgrades: st.upgrades, ceo: { look: st.look, zone: 'dance', name: 'You' }, zoom: 1 });
  coach(false);
  requestAnimationFrame(drawWorld);
}

// ---------- Day 1 tutorial: coach marks on the real controls. Skippable, never blocks, remembered. ----------
interface Step { phase: 'day' | 'night'; text: string; done: (s: State) => boolean; target: (s: State) => string | { x: number; y: number; w: number; h: number } | null; hide?: () => boolean }
const winOn = (t: Tab) => win && tab === t;
const tabTarget = (t: Tab) => (win ? `.window .tabs [data-v=${t}]` : `.dockbtn[data-tab=${t}]`);
const STEPS: Step[] = [
  { phase: 'day', text: 'Book a DJ. The green % is how much of tonight’s crowd likes the music.', done: s => !!s.booked,
    target: s => !winOn('talent') ? tabTarget('talent') : `.dj:has([data-a=book][data-v=${bestDj(s)}])` },
  { phase: 'day', text: 'Post one promo for a crowd that likes your DJ’s music.', done: s => s.promos.length > 0,
    target: s => { if (!winOn('promo')) return tabTarget('promo'); const g = s.booked ? D.talent[s.booked].genre : null; const c = keys(D.channels).find(c => D.segments[D.channels[c].seg].genre === g && s.coin >= D.channels[c].cost); return c ? `.card:has([data-a=promo][data-v=${c}])` : '[data-a=promo]'; } },
  { phase: 'day', text: 'Now stock the bar for that crowd: open Stock, tap Recommended order, then Order.', done: s => s.metrics.stockUnits > 0,
    target: () => !winOn('stock') ? tabTarget('stock') : keys(order).some(d => order[d]) ? '[data-a=order]' : '[data-a=recommend]' },
  { phase: 'day', text: 'Ready. Open the club.', done: s => s.phase !== 'day', target: () => '[data-a=open]', hide: () => win }, // shows once the window is closed
  { phase: 'night', text: 'Guests want drinks. Tap a drink bubble over the bar to serve it (+15% tip).', done: s => s.metrics.ceoServed > 0,
    target: () => { const h = R.hits.find(z => z.type === 'serve'); return h ? { x: h.x - h.r, y: h.y - h.r, w: h.r * 2, h: h.r * 2 } : null; } },
  { phase: 'night', text: 'You stand in one zone at a time. Walk to the Bar (X) and you pour drinks yourself.', done: s => s.metrics.zoneMoves > 0, target: () => '.zchip[data-zone=bar]' },
  { phase: 'night', text: 'Tap DROP (F) when the ring closes on the beat. It lifts the crowd pulse.', done: s => s.metrics.drops > 0, target: () => '.dropbtn' },
  { phase: 'night', text: 'A fight! Tap Send security (S). The nearest guard walks over.', done: s => s.metrics.fights > 0 && !s.night!.alerts.some(a => a.type === 'fight' && !a.done),
    target: () => '.banner-alert.fight [data-a=resolve], .banner-alert.fight' },
];
let tutOn = false, tutFight = false, coachKey = '';
const tutSeen = () => !!ls.get(TUTKEY);
function endTutorial(how: 'done' | 'skipped') {
  tutOn = false; ls.set(TUTKEY, how); if (sess) { sess.tutorial = how; saveLog(); }
  if (how === 'done') toast('Tutorial done. Seven nights, good luck!');
  coach(true);
}
function tutStep(): number {
  if (!tutOn || !st || screen !== 'game') return -1;
  if (st.phase === 'report') { endTutorial('done'); return -1; }
  const i = STEPS.findIndex(x => x.phase === st!.phase && !x.done(st!));
  if (i < 0 && st.phase === 'night') { endTutorial('done'); return -1; }
  return i;
}
function coach(force: boolean) {
  const el = document.getElementById('coach')!, i = tutStep();
  if (i < 0) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; coachKey = ''; } return; }
  const s = st!, step = STEPS[i];
  if (step === STEPS[7] && !tutFight && s.night && s.night.guests.length > 12) { tutFight = true; S.provokeFight(s, 3); renderNight(s); }
  if ((step === STEPS[7] && !tutFight) || step.hide?.()) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; coachKey = ''; } return; } // wait for a crowd before the tutorial fight
  const tg = step.target(s);
  let r: { x: number; y: number; w: number; h: number } | null = null;
  if (typeof tg === 'string') { const t = document.querySelector(tg); if (t) { const b = t.getBoundingClientRect(); if (b.width) r = { x: b.left, y: b.top, w: b.width, h: b.height }; } } else r = tg;
  const key = `${i}|${r ? [r.x, r.y, r.w, r.h].map(Math.round).join(',') : '-'}|${innerWidth}`;
  if (!force && key === coachKey) return;
  coachKey = key; el.hidden = false;
  if (!el.firstChild || el.dataset.step !== String(i)) {
    el.dataset.step = String(i);
    el.innerHTML = `<div class="coachring"></div><div class="coachtip frame" role="note"><span class="cap">Tutorial · ${i + 1}/${STEPS.length}</span><p>${esc(step.text)}</p><button class="linkbtn" data-a="tutskip">Skip tutorial</button></div>`;
  }
  const ring = el.querySelector<HTMLElement>('.coachring')!, tip = el.querySelector<HTMLElement>('.coachtip')!;
  ring.hidden = !r;
  if (r) { const p = 6; Object.assign(ring.style, { left: `${r.x - p}px`, top: `${r.y - p}px`, width: `${r.w + p * 2}px`, height: `${r.h + p * 2}px` }); }
  const tw = Math.min(300, innerWidth - 24); tip.style.width = `${tw}px`; tip.style.bottom = '';
  const th = tip.offsetHeight, g = 16, W = innerWidth, H = innerHeight;
  if (!r) { tip.style.left = `${(W - tw) / 2}px`; tip.style.top = '150px'; return; }
  // try below / above / right / left of the target; keep the spot that covers the least HUD data (playtest: the card hid the forecast)
  const cx = r.x + r.w / 2 - tw / 2, cy = r.y + r.h / 2 - th / 2;
  const spots = [[cx, r.y + r.h + g], [cx, r.y - g - th], [r.x + r.w + g, cy], [r.x - g - tw, cy]].map(([x, y]) => [Math.max(12, Math.min(W - tw - 12, x)), Math.max(12, Math.min(H - th - 12, y))]);
  const tgt = typeof tg === 'string' ? document.querySelector(tg) : null;
  const avoid = [...document.querySelectorAll<HTMLElement>('.frame, .ticker')].filter(e => !el.contains(e) && e.getClientRects().length && !e.closest('[hidden]')).map(e => ({ b: e.getBoundingClientRect(), w: tgt && e.contains(tgt) ? 0.3 : 1 }));
  avoid.push({ b: new DOMRect(r.x - 6, r.y - 6, r.w + 12, r.h + 12), w: 10 });
  const cover = ([x, y]: number[]) => avoid.reduce((a, { b, w }) => a + w * Math.max(0, Math.min(x + tw, b.right) - Math.max(x, b.left)) * Math.max(0, Math.min(y + th, b.bottom) - Math.max(y, b.top)), 0);
  const best = spots.reduce((a, b) => (cover(b) < cover(a) ? b : a));
  tip.style.left = `${best[0]}px`; tip.style.top = `${best[1]}px`;
}

// ---------- playtest logger: anonymous, local only (localStorage + a manual JSON download) ----------
interface DayLog {
  day: number; weekday: string;
  decisions: { stockUnits: number; dj: string | null; promos: string[]; security: number; bartenders: number; upgrades: string[]; permitsCoin: number };
  after: { coin: number; rep: number; hype: number }; profit: number; guests: number; avgSat: number; stockouts: number; lostSales: number; alertsMissed: number; fightsUnresolved: number;
  drops: { perfect: number; good: number; miss: number }; ceoZoneSec: Record<string, number>; ceoZoneTicks: Record<string, number>;
  daySec: number; nightSec: number; helpOpens: number; invalidActions: number;
}
interface Session {
  id: string; version: string; started: string; seed: number; difficulty: Difficulty; club: ClubId; tutorial: string;
  days: DayLog[]; totals: Record<string, number>; outcome: string | null; dayReached: number; helpBeforeStart: number;
}
interface PlayLog { about: string; sessions: Session[] }
const plog: PlayLog = (() => { try { const p = JSON.parse(ls.get(LOGKEY) || 'null') as PlayLog | null; if (p && Array.isArray(p.sessions)) return p; } catch { /* ignore */ } return { about: 'NYXERON anonymous playtest log. Recorded and stored only in this browser; nothing is sent anywhere.', sessions: [] }; })();
let sess: Session | null = null, helpBeforeStart = 0; // AI-P4: help opened on the title was never counted
const zeroZ = () => ({ door: 0, bar: 0, dance: 0, lounge: 0, vip: 0, walk: 0 });
const clk = { dayStart: performance.now(), nightStart: 0, daySec: 0, zoneSec: zeroZ() as Record<string, number>, help: 0 };
function saveLog() { plog.sessions = plog.sessions.slice(-20); ls.set(LOGKEY, JSON.stringify(plog)); }
function beginSession(s: State, fresh: boolean) {
  sess = fresh ? null : plog.sessions.find(x => x.seed === s.seed && !x.outcome) || null;
  if (!sess) {
    sess = { id: Math.random().toString(36).slice(2, 10), version: VERSION, started: new Date().toISOString(), seed: s.seed, difficulty: s.difficulty, club: s.club.id, tutorial: tutOn ? 'on' : tutSeen() ? 'seen before' : 'off', days: [], totals: {}, outcome: null, dayReached: s.day, helpBeforeStart };
    helpBeforeStart = 0;
    plog.sessions.push(sess);
  }
  clk.dayStart = performance.now(); clk.help = 0; clk.zoneSec = zeroZ(); saveLog();
}
function logNight(s: State) {
  if (!sess || !s.report) return;
  const r = s.report, m = s.metrics, sec = (x: number) => Math.round(x * 10) / 10;
  const d: DayLog = {
    day: r.day, weekday: S.WEEK[r.day - 1].weekday,
    decisions: { stockUnits: m.stockUnits, dj: r.dj, promos: r.promos, security: s.security, bartenders: s.bartenders, upgrades: r.built, permitsCoin: r.spend.permits },
    after: { coin: s.coin, rep: s.rep, hype: s.hype }, profit: r.profit, guests: r.guests, avgSat: r.avgSat, stockouts: r.stockouts, lostSales: r.lostSales, alertsMissed: m.alertsMissed, fightsUnresolved: m.fightsUnresolved,
    drops: { ...r.drops }, ceoZoneSec: Object.fromEntries(Object.entries(clk.zoneSec).map(([k, v]) => [k, sec(v)])), ceoZoneTicks: { ...r.zoneTicks, walk: r.walkTicks },
    daySec: sec(clk.daySec), nightSec: sec((performance.now() - clk.nightStart) / 1000), helpOpens: clk.help, invalidActions: m.invalidActions,
  };
  sess.days = sess.days.filter(x => x.day !== d.day).concat(d);
  // whole-week sums (playtest AI-P5: the v0.5 save only kept the last night)
  const T: Record<string, number> = {}, add = (k: string, v: number) => { T[k] = Math.round(((T[k] || 0) + v) * 10) / 10; };
  for (const x of sess.days) {
    add('profit', x.profit); add('guests', x.guests); add('alertsMissed', x.alertsMissed); add('fightsUnresolved', x.fightsUnresolved); add('stockUnits', x.decisions.stockUnits);
    add('dropsPerfect', x.drops.perfect); add('dropsGood', x.drops.good); add('dropsMiss', x.drops.miss); add('daySec', x.daySec); add('nightSec', x.nightSec);
    add('helpOpens', x.helpOpens); add('invalidActions', x.invalidActions); add('upgrades', x.decisions.upgrades.length);
    for (const [k, v] of Object.entries(x.ceoZoneSec)) add(`zoneSec_${k}`, v);
  }
  T.avgSat = Math.round(sess.days.reduce((a, x) => a + x.avgSat, 0) / sess.days.length);
  sess.totals = T; sess.dayReached = r.day; if (s.outcome) sess.outcome = s.outcome.type;
  clk.help = 0; clk.zoneSec = zeroZ(); saveLog();
}
const exportLog = () => JSON.stringify(plog, null, 2);
function downloadLog() {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([exportLog()], { type: 'application/json' }));
  a.href = url; a.download = `nyxeron-playtest-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000); toast('Playtest log downloaded');
}

// ---------- game flow ----------
function loop() {
  clearTimeout(timer);
  if (!st || st.phase !== 'night') return;
  if (!paused) {
    const z = st.night!.ceo.zone ?? 'walk'; clk.zoneSec[z] = (clk.zoneSec[z] || 0) + SPEEDS[speed] * (tutOn ? 1.6 : 1) / 1000;
    S.tick(st);
    if ((st.phase as State['phase']) === 'report') { logNight(st); music.start(null); music.setEnergy(35); R.resetVenue(); render(); return; }
    renderNight(st);
  }
  timer = window.setTimeout(loop, SPEEDS[speed] * (tutOn ? 1.6 : 1)); // the tutorial night runs slower so the coach marks can be read
}
function setPaused(p: boolean) { paused = p; if (!p) doorsCard = false; music.pause(p); if (st?.phase === 'night') { renderNight(st); if (!p) loop(); } }
function emptyOrder() { order = { beer: 0, vodka: 0, whisky: 0, cocktail: 0, soft: 0 }; }
function startWeek(s: State, fresh: boolean) {
  st = s; screen = 'game'; tab = 'stock'; win = false; speed = 1; paused = false; express = !S.plan(s).noExpress; emptyOrder();
  tutOn = !tutSeen() && s.day === 1; tutFight = false;
  beginSession(s, fresh); R.resetVenue(); music.start(null); music.setEnergy(35); render();
}
function openClub(s: State) {
  document.getElementById('overlay')!.hidden = true;
  win = false; speed = 1; clk.daySec = (performance.now() - clk.dayStart) / 1000; clk.nightStart = performance.now(); // every night starts at 1x (AI-P1: 3x carried over)
  act(S.openClub(s)); doorsCard = true; music.start(s.booked ? D.talent[s.booked].genre : null); setPaused(true);
}
function doDrop() {
  if (!st || st.phase !== 'night') return;
  if (paused) { toast('Paused. Press Space to play, then DROP on the beat.', true); return; } // AI-P3: F while paused was judged a miss
  const j = music.judge(S.diffOf(st).wideBeat), r = S.drop(st, j.q);
  if (r.ok || j.q === 'miss' && !r.msg.startsWith('DJ') && !r.msg.startsWith('No DJ')) {
    music.dropFx(j.q); R.shout(j.q === 'perfect' ? 'PERFECT!' : j.q === 'good' ? 'GOOD!' : 'OFF BEAT', j.q === 'perfect' ? '#ffcc33' : j.q === 'good' ? '#3fd98a' : '#ff4f64', reduce ? 0 : performance.now() - t0);
    toast(`${r.msg} (${j.ms > 0 ? '+' : ''}${j.ms} ms)`, j.q === 'miss');
  } else toast(r.msg, true);
  renderNight(st);
}
function walkTo(z: ZoneId) {
  if (!st || st.phase !== 'night') return;
  const r = S.moveCeo(st, z); toast(r.ok ? r.msg : r.msg, !r.ok); if (r.ok) music.blip(); renderNight(st);
}
function sendSecurity() {
  const a = st?.night?.alerts.find(x => x.type === 'fight' && !x.done);
  if (a) act(S.resolveAlert(st!, a.id)); else toast('No fight right now.');
}

let helpWasPaused = false;
function showHelp() {
  clk.help++; if (st) st.metrics.helpOpens++; else helpBeforeStart++;
  helpWasPaused = paused; if (st?.phase === 'night') setPaused(true);
  const o = document.getElementById('overlay')!, k = (x: string) => `<span class="kbd">${x}</span>`;
  o.innerHTML = `<div class="window frame" role="dialog" aria-modal="true" aria-labelledby="help-h">
    <header><span class="ic">${svg('help')}</span><div class="grow"><h2 id="help-h">How to play</h2><p>${VERSION} · the game is paused while this is open. Progress saves every morning.</p></div><button class="btn round dark" data-a="closehelp" aria-label="Close">${svg('x')}</button></header>
    <div class="body"><dl class="help">
      <dt>Goal</dt><dd>Seven nights. Finish Sunday with <b>Rep ${D.goal.rep}+</b> and <b>zero strikes</b>. Lose on three strikes, Rep 0, or three days in debt.</dd>
      <dt>Day</dt><dd>5 energy. Stock, DJ, promo, permits and club upgrades cost 1 each; staff is free. Follow the <b>Next</b> hint above the dock.</dd>
      <dt>Night</dt><dd>Tap drink bubbles to serve. Hit <b>DROP</b> when the ring closes on the beat. Send security to fights before the timer runs out.</dd>
      <dt>You</dt><dd>Tap a zone on the floor or a zone button to walk there. <b>Door</b>: faster entry, every ID checked. <b>Bar</b>: you pour drinks. <b>Dance floor</b>: pulse holds, bigger DROP. <b>Lounge</b> and <b>VIP</b>: happier, bigger spenders (build them first).</dd>
      <dt>Club</dt><dd>Lounge, Light Rig and VIP Room last all week. Build them from profit, ideally by midweek.</dd>
      <dt>Keys</dt><dd>${k('F')} drop · ${k('Z')} ${k('X')} ${k('C')} ${k('V')} ${k('B')} walk to Door, Bar, Floor, Lounge, VIP · ${k('S')} send security · ${k('Space')} pause · ${k('1')} ${k('2')} ${k('3')} speed · ${k('Q')} happy hour · ${k('I')} AI view · ${k('M')} music · ${k('Esc')} help. On a tablet everything is a tap.</dd>
    </dl>
    <div class="row helpfoot"><button class="btn sm dark" data-a="tutreplay">Replay tutorial</button><span class="grow"></span><button class="linkbtn" data-a="exportlog">${svg('download')}Download playtest log (JSON)</button></div></div></div>`;
  o.hidden = false; (o.querySelector('[data-a=closehelp]') as HTMLElement).focus();
}
function showCredits() {
  const o = document.getElementById('overlay')!;
  o.innerHTML = `<div class="window frame" role="dialog" aria-modal="true" aria-labelledby="cr-h">
    <header><span class="ic">${MARK}</span><div class="grow"><h2 id="cr-h">Credits</h2><p>NYXERON: Nightlife Empire ${VERSION}. A student project for Desain Game IT9063, UKDW.</p></div><button class="btn round dark" data-a="closehelp" aria-label="Close">${svg('x')}</button></header>
    <div class="body"><dl class="help">
      <dt>Team</dt><dd>Kelompok Empuy: <b>Yeheskiel Yunus Tame</b>, <b>Gabriel Sachio Atmadjaja</b>, <b>Benedictus Karol Wojtyfa Putra Santoso</b>.</dd>
      <dt>Made by us</dt><dd>Game code, icons and the moth logo are ours, and so is the 3D club, built by our own Blender scripts. Character bodies and several clothes come from MPFB / MakeHuman assets (CC0). Sound effects are synthesised live in the browser.</dd><dt>Music</dt><dd>From OpenGameArt.org: Starting Over, Flying Temple and Ascend by Tricks &amp; Traps (CC0), Coffee House Bump by OatCog (CC0), and Gang$tazz by Alexandr Zhelanov (CC BY 4.0, https://opengameart.org/content/gangtazz), cut into loops by us. Veltra City, every club, DJ and promo channel are fictional.</dd>
      <dt>Fonts</dt><dd>Inter, Instrument Serif, Big Shoulders Display and IBM Plex Mono, all under the <b>SIL Open Font License 1.1</b> (scripts.sil.org/OFL), bundled via Fontsource.</dd>
      <dt>Tools</dt><dd>three.js (MIT, © three.js authors), TypeScript (Apache 2.0), Vite (MIT) and Blender (GPL; files made with it are ours).</dd>
      <dt>Rating</dt><dd><b>18+.</b> The game is about running a nightclub: it includes selling alcoholic drinks, drunk guests and fights (shown as icons, no graphic violence). Play money only, no gambling. No real drink brands.</dd>
      <dt>Privacy</dt><dd>No account, no ads, no analytics, no network requests. Your save and an anonymous playtest log (choices and timings, no personal data) live only in this browser (localStorage). The log leaves the browser only if you download it yourself.</dd>
    </dl></div></div>`;
  o.hidden = false; (o.querySelector('[data-a=closehelp]') as HTMLElement).focus();
}
function closeHelp() { document.getElementById('overlay')!.hidden = true; if (st?.phase === 'night') setPaused(helpWasPaused); }

// ---------- input ----------
document.addEventListener('input', e => {
  const el = e.target as HTMLInputElement;
  if (el.id?.startsWith('q-')) order[el.id.slice(2) as DrinkId] = Math.max(0, parseInt(el.value || '0', 10) || 0);
  if (el.id === 'clubname') { clubName = el.value; const sg = document.querySelector('.clubcard.on .sign'); if (sg) sg.textContent = clubName.trim() || S.CLUBS[pick].name; }
});
// AI-P3: the first Order click did nothing. Blurring the qty input fired change -> render, which replaced the button
// between mousedown and click. Now the re-render waits until the click is done.
let pointerDown = false, pendingRender = false;
document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
document.addEventListener('pointerup', () => { pointerDown = false; if (pendingRender) setTimeout(() => { if (pendingRender) { pendingRender = false; render(); } }, 0); }, true);
document.addEventListener('change', e => { if ((e.target as HTMLElement).id?.startsWith('q-')) { if (pointerDown) pendingRender = true; else render(); } });
const pickZoneAt = R.pickZone;
$world.addEventListener('mousemove', e => {
  if (st?.phase !== 'night') { $world.style.cursor = 'default'; return; }
  $world.style.cursor = R.hits.some(z => Math.hypot(z.x - e.clientX, z.y - e.clientY) <= z.r) || pickZoneAt(e.clientX, e.clientY) ? 'pointer' : 'default';
});
$world.addEventListener('click', e => {
  if (st?.phase !== 'night') return;
  const h = [...R.hits].reverse().find(z => Math.hypot(z.x - e.clientX, z.y - e.clientY) <= z.r);
  if (!h) { const z = pickZoneAt(e.clientX, e.clientY); if (z) walkTo(z); return; }
  const N = st.night!;
  if (h.type === 'serve') { const r = S.serveDrink(st, h.guestId!); if (r.ok) music.blip(); else toast(r.msg, true); renderNight(st); }
  else if (h.type === 'fight') { const a = N.alerts.find(z => !z.done && z.type === 'fight' && z.guestId === h.guestId); if (a) act(S.resolveAlert(st, a.id)); }
  else { const a = N.alerts.find(z => z.id === h.alertId); if (a?.type === 'stock' && a.drink) act(S.emergencyRestock(st, a.drink, a.id)); else if (a?.type === 'queue' || a?.type === 'inspection') walkTo('door'); else if (a) act(S.resolveAlert(st, a.id)); }
});
document.addEventListener('click', e => {
  const target = e.target as HTMLElement;
  const b = target.closest<HTMLElement>('[data-a]');
  if (!b) { if (target.id === 'overlay') closeHelp(); return; }
  if ((b as HTMLButtonElement).disabled) return;
  const a = b.dataset.a!, v = b.dataset.v!;
  // clicks inside the popup bubble up to the backdrop; only a click on the backdrop itself closes it
  if (a === 'closewin' && b.classList.contains('modal') && target !== b) return;
  if (b.tagName === 'BUTTON' || b.tagName === 'LI') music.click();
  if (a === 'start') { screen = 'clubs'; music.start(null); return render(); }
  if (a === 'pickclub') { if (pick !== v) { pick = v as ClubId; clubNeon = ''; } return render(); }
  if (a === 'neon') { clubNeon = v; return render(); }
  if (a === 'diff') { difficulty = v as Difficulty; return render(); }
  if (a === 'go') { lookFrom = 'new'; screen = 'look'; return render(); }
  if (a === 'lookedit') { lookFrom = 'title'; const s = load(); if (s) look = { ...s.look, acc: [...s.look.acc] }; screen = 'look'; return render(); }
  if (a === 'look') { const k = b.dataset.k as keyof CharLook; look = fixLook({ ...look, [k]: v }); return render(); }
  if (a === 'lookacc') { look = { ...look, acc: look.acc.includes(v) ? look.acc.filter(x => x !== v) : [...look.acc, v] }; return render(); }
  if (a === 'lookrand') { look = randomLook(); return render(); }
  if (a === 'lookback') { screen = lookFrom === 'new' ? 'clubs' : 'title'; return render(); }
  if (a === 'lookdone') return finishLook();
  if (a === 'ai') { aiView = !aiView; toast(aiView ? 'AI view on: guard states + detection radius' : 'AI view off'); return st?.phase === 'night' ? renderNight(st) : render(); }
  if (a === 'drop') return doDrop();
  if (a === 'continue') { const s = load(); return s ? startWeek(s, false) : render(); }
  if (a === 'title') { screen = 'title'; return render(); }
  if (a === 'help') return showHelp();
  if (a === 'credits') return showCredits();
  if (a === 'closehelp') return closeHelp();
  if (a === 'exportlog') return downloadLog();
  if (a === 'tutskip') return endTutorial('skipped');
  if (a === 'tutreplay') { ls.del(TUTKEY); tutOn = !!st && screen === 'game'; tutFight = false; closeHelp(); toast(tutOn ? 'Tutorial on' : 'The tutorial runs when your next week starts'); return render(); }
  if (a === 'mute') { toast(music.toggleMute() ? 'Music off' : 'Music on'); return render(); }
  if (!st) return;
  if (a === 'tab') { tab = v as Tab; win = true; return render(); }
  if (a === 'hint') { if (v === 'open') return openWithCheck(st); tab = v as Tab; win = true; return render(); }
  if (a === 'fix') { closeHelp(); tab = v as Tab; win = true; return render(); }
  if (a === 'openanyway') return openClub(st);
  if (a === 'closewin') { win = false; return render(); }
  if (a === 'express') { express = v === '1'; toast(express ? 'Express: arrives tonight, ×1.4 price' : 'Standard: arrives tomorrow, normal price'); return render(); }
  if (a === 'step') { const d = b.dataset.k as DrinkId; order[d] = Math.max(0, order[d] + parseInt(v, 10)); return render(); }
  if (a === 'clear') { emptyOrder(); return render(); }
  if (a === 'recommend') {
    order = S.recommendedOrder(st, !express); const n = keys(order).reduce((x, d) => x + order[d], 0);
    toast(n ? `Cart filled for ${express ? 'tonight' : 'tomorrow'} (forecast +${Math.round((D.supplier.safety - 1) * 100)}% margin): ${n} units` : express ? 'Shelves already cover tonight' : 'Tomorrow is already covered', !n); return render();
  }
  if (a === 'order') { const r = act(S.orderStock(st, order, express)); if (r.ok) { emptyOrder(); render(); } return; }
  if (a === 'book') { if (st.booked) S.cancelTalent(st); return act(S.bookTalent(st, v as TalentId)); }
  if (a === 'cancel') return act(S.cancelTalent(st));
  if (a === 'promo') return act(S.runPromo(st, v as ChannelId));
  if (a === 'permit') return act(S.renewPermit(st, v as PermitId));
  if (a === 'build') return act(S.buildUpgrade(st, v as UpgradeId));
  if (a === 'staff') { const k = b.dataset.k as 'security' | 'bartenders'; return act(S.setStaff(st, k, st[k] + parseInt(v, 10))); }
  if (a === 'open') return openWithCheck(st);
  if (a === 'pause') return setPaused(!paused);
  if (a === 'startnight') return setPaused(false);
  if (a === 'speed') { speed = parseInt(v, 10); return setPaused(false); }
  if (a === 'zone') return walkTo(v as ZoneId);
  if (a === 'resolve') return act(S.resolveAlert(st, parseInt(v, 10)));
  if (a === 'restock') { const al = st.night?.alerts.find(z => z.id === parseInt(v, 10)); if (al?.drink) act(S.emergencyRestock(st, al.drink, al.id)); return; }
  if (a === 'ceo') return act(S.ceoCall(st, v as 'happyhour' | 'closedoor'));
  if (a === 'next') { act(S.nextDay(st)); tab = 'stock'; win = false; express = !S.plan(st).noExpress; emptyOrder(); clk.dayStart = performance.now(); return; }
  if (a === 'end') { screen = 'end'; return render(); }
});
function openWithCheck(s: State) { const issues = readiness(s); if (issues.length) return showReady(s, issues); openClub(s); }
const ZKEY: Record<string, ZoneId> = { z: 'door', x: 'bar', c: 'dance', v: 'lounge', b: 'vip' };
document.addEventListener('keydown', e => {
  if ((e.target as HTMLElement).matches('input, textarea')) return;
  const key = e.key.toLowerCase();
  if (e.key === 'Escape') {
    if (!document.getElementById('overlay')!.hidden) closeHelp(); else if (win) { win = false; render(); } else if (screen === 'look') { screen = lookFrom === 'new' ? 'clubs' : 'title'; render(); } else showHelp();
    return;
  }
  if (key === 'm') { toast(music.toggleMute() ? 'Music off' : 'Music on'); render(); return; }
  if (!st || st.phase !== 'night' || screen !== 'game' || !document.getElementById('overlay')!.hidden) return;
  if (e.code === 'Space') { e.preventDefault(); setPaused(!paused); }
  if (['1', '2', '3'].includes(e.key)) { speed = +e.key; setPaused(false); }
  if (key in ZKEY) walkTo(ZKEY[key]);
  if (key === 'q') act(S.ceoCall(st, 'happyhour'));
  if (key === 'f') doDrop();
  if (key === 's') sendSecurity();
  if (key === 'i') { aiView = !aiView; renderNight(st); }
});
addEventListener('resize', () => coach(true));

// playtest + screenshot hooks: state(), metrics(), exportLog() for the AI playtesters; the rest drives tools/shots_v10.mjs
Object.assign(window, { __nyx: {
  state: () => st, metrics: () => (st ? { day: st.day, phase: st.phase, ...st.metrics } : null), exportLog,
  get st() { return st; }, set st(v: State | null) { st = v; }, S, render, music, log: plog,
  setAi: (v: boolean) => { aiView = v; render(); },
  pickClub: (id: ClubId, name = '', neon = '') => { pick = id; clubName = name; clubNeon = neon; screen = 'clubs'; render(); },
  startClub: (seed: number, id: ClubId, name?: string, neon?: string, diff: Difficulty = 'standard') => startWeek(S.newGame(seed, id, name, neon, diff, look), true),
  startWeek: (seed?: number) => startWeek(S.newGame(seed, 'basement', undefined, undefined, 'standard', look), true),
  hits: () => R.hits, pause: () => { paused = true; clearTimeout(timer); }, setScreen: (x: typeof screen) => { screen = x; render(); },
  tutorial: (on: boolean) => { if (!on) ls.set(TUTKEY, 'skipped'); else ls.del(TUTKEY); tutOn = on && !!st; render(); },
} });
render();
requestAnimationFrame(drawWorld);
