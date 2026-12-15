/* NYXERON functional prototype: game UI layer.
   One full-screen world canvas (the venue) with a game HUD floating over it:
   Title -> Day (office popups from the action dock) -> Night (live HUD) -> Results, x7 -> Week result.
   All game rules live in sim.ts. No image assets: venue on canvas, characters and props as inline SVG. */
import '@fontsource-variable/inter';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/big-shoulders-display'; // receipt header only
import '@fontsource/ibm-plex-mono/400.css'; // receipt body only
import '@fontsource/ibm-plex-mono/600.css';
import './style.css';
import * as S from './sim.ts';
import type { State, DrinkId, TalentId, ChannelId, PermitId, Alert, Result, Genre, Guest, ClubId } from './sim.ts';
import { renderVenue, resetVenue, hits, shout, DRINKCOL, GENRE } from './render.ts';
import type { Pin } from './render.ts';
import { music } from './audio.ts';

const D = S.DATA, keys = S.keys;
const VERSION = 'v0.5';
const SAVE = 'nyxeron-save-v3';
const TOUCH = matchMedia('(pointer: coarse)').matches;
const NEONS = ['#ff4fb4', '#35e0ff', '#ffc94a', '#3dff7a', '#a77bff', '#ff5a3c'];
const $app = document.getElementById('app')!;
const $world = document.getElementById('world') as HTMLCanvasElement;
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const signed = (n: number) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
const esc = (t: unknown) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GENRES: Genre[] = ['Hip-hop', 'House', 'EDM', 'Techno'];

let st: State | null = null;
let screen: 'title' | 'clubs' | 'game' | 'end' = 'title';
let pick: ClubId = 'basement', clubName = '', clubNeon = '', aiView = false;
type Tab = 'stock' | 'talent' | 'promo' | 'staff' | 'permits';
let tab: Tab = 'stock', win = false;
let speed = 1, paused = false, timer = 0, express = true;
let order: Record<DrinkId, number> = { beer: 0, vodka: 0, whisky: 0, cocktail: 0, soft: 0 };
const SPEEDS: Record<number, number> = { 1: 850, 2: 425, 3: 230 };

// ---------- save / load (localStorage can be blocked inside some iframes: fail soft) ----------
function save() { try { if (st && st.phase !== 'night') localStorage.setItem(SAVE, JSON.stringify(st)); } catch { /* ignore */ } }
function load(): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) || 'null') as State | null;
    if (!(s && s.version === 3 && !s.outcome && s.phase !== 'night' && (!s.booked || s.booked in D.talent))) return null;
    S.useClub(s); return s;
  } catch { return null; }
}
function clearSave() { try { localStorage.removeItem(SAVE); } catch { /* ignore */ } }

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

// ---------- feedback ----------
let toastT = 0;
function toast(msg: string, err = false) {
  const el = document.getElementById('toast')!;
  el.innerHTML = `${svg(err ? 'alert' : 'check')}<span>${esc(msg)}</span>`; el.className = 'toast' + (err ? ' err' : ''); el.hidden = false;
  clearTimeout(toastT); toastT = window.setTimeout(() => { el.hidden = true; }, 2200);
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
      ${night ? '' : `<div class="pill" title="CEO Energy: each office action costs 1">${gem('bolt', 'var(--green)')}<div><div class="k">Energy</div><div class="pips">${Array.from({ length: D.energyPerDay }, (_, i) => `<i class="${i < s.energy ? 'on' : ''}"></i>`).join('')}</div></div></div>`}
      <div class="pill" title="Three violations close the club">${gem('alert', 'var(--red)')}<div><div class="k">Strikes</div><div class="strikes">${[0, 1, 2].map(i => `<i class="${i < s.violations ? 'on' : ''}">✕</i>`).join('')}</div></div></div>
    </div>
    <div class="center"><div class="ribbon ${night ? 'clock' : 'day'}">${night ? `<b>${S.clock(s.tick)}</b><small>${p.weekday} night</small>` : `<b>Day ${s.day} · ${p.weekday}</b><small>${esc(p.title)}</small>`}<div class="weekdots">${dots}</div></div></div>
    <div class="sys">${night ? `<button class="btn ${aiView ? 'green' : 'dark'} round" data-a="ai" aria-pressed="${aiView}" aria-label="AI view: show security states" title="AI view (V)">${svg('eye')}</button>` : ''}<button class="btn dark round" data-a="mute" aria-label="${music.muted ? 'Turn music on' : 'Mute music'}" title="Music (M)">${svg(music.muted ? 'mute' : 'music')}</button><button class="btn dark round" data-a="help" aria-label="How to play" title="How to play (Esc)">${svg('help')}</button></div>
  </div>`;
}

// ---------- Title ----------
const TICKER = ['Veltra City', 'Seven nights', 'Three clubs', 'One week to win', 'Rated 18+', 'Made by Kelompok Empuy'];
function renderTitle() {
  const saved = load();
  const line = `<span>${TICKER.map(t => `${esc(t)}<i></i>`).join('')}</span>`;
  $app.innerHTML = `<div class="marquee" aria-hidden="true"><div>${line.repeat(6)}</div></div>
    <section class="title"><div class="in">
      <div class="logo">${MARK}<h1>NYXERON</h1></div>
      <div class="sub">Nightlife Empire. <em>Own the night.</em></div>
      <p>Take over a club in Veltra City. Plan by day, run the party by night, keep the crowd in the groove and let your security handle the floor. Seven nights to win the Veltra Night Awards.</p>
      <ol class="goals">
        <li>Book a DJ your crowd wants to hear</li>
        <li>Hit DROP on the beat to keep the crowd pulse in the groove</li>
        <li>Tap drink bubbles to serve guests yourself</li>
        <li>Security patrols, spots fights and calms rowdy guests</li>
        <li>Finish Sunday with ${D.goal.rep}+ reputation and zero strikes</li>
      </ol>
      <div class="actions">
        ${saved ? `<button class="btn xl yellow pulse" data-a="continue">${svg('play')}Continue day ${saved.day}</button><button class="btn xl" data-a="start">New week</button>`
          : `<button class="btn xl yellow pulse" data-a="start">${svg('play')}Play</button>`}
        <button class="linkbtn" data-a="help">How to play</button><button class="linkbtn" data-a="credits">Credits</button>
      </div>
      <div class="credits"><span class="age" title="Rated 18+">18+</span><span>Contains selling alcoholic drinks, drunk guests and fights shown as icons. No account, no ads, no tracking.<br>${VERSION} · Kelompok Empuy · Desain Game IT9063 UKDW</span></div>
    </div></section>`;
}

// ---------- Club select (multi-club, revisi Pak Dida) ----------
function renderClubs() {
  const C = S.CLUBS[pick], neon = clubNeon || C.neon;
  $app.innerHTML = `<section class="clubs"><div class="in">
    <header><span class="tagline">New week · choose your venue</span><h1 class="d">Pick your club</h1><p class="dim">Every club has its own location, size, rent and walk-in crowd. Name it and pick its neon: the sign over the DJ changes with you.</p></header>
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
      <div class="row" style="margin-left:auto"><button class="btn dark" data-a="title">Back</button><button class="btn xl yellow pulse" data-a="go">${svg('door')}Open ${esc(clubName || C.name)}</button></div>
    </div></div></section>`;
}

// ---------- Day ----------
function crowdMix(s: State) {
  const w = S.segmentWeights(s); let tot = 0; for (const k in w) tot += w[k as keyof typeof w] || 0;
  const g: Record<string, number> = {};
  for (const k in w) { const gen = D.segments[k as keyof typeof D.segments].genre; g[gen] = (g[gen] || 0) + (w[k as keyof typeof w] || 0) / tot; }
  return g;
}
const TABS: Record<Tab, { name: string; icon: string; c: string; desc: string }> = {
  stock: { name: 'Stock', icon: 'box', c: 'var(--yellow)', desc: 'Pick a supplier, fill the cart, place one order. Drinks carry over.' },
  talent: { name: 'DJ', icon: 'phones', c: 'var(--techno)', desc: 'Pick tonight’s DJ. Swap or cancel any time before doors open.' },
  promo: { name: 'Promo', icon: 'mega', c: 'var(--edm)', desc: 'Each channel pulls a crowd with its own music taste.' },
  staff: { name: 'Staff', icon: 'users', c: 'var(--house)', desc: 'One guard works the door for free. Extra guards patrol the floor.' },
  permits: { name: 'Permits', icon: 'file', c: 'var(--green)', desc: 'Inspectors check licenses, crowd size and IDs. Three strikes and you are closed.' },
};
interface Todo { text: string; level: 'ok' | 'warn' | 'bad'; tab: Tab }
function todos(s: State): Todo[] {
  const mix = crowdMix(s), expG = S.expectedGuests(s), dj = s.booked ? D.talent[s.booked] : null;
  const need = S.forecastDrinks(s), short = keys(need).filter(d => s.stock[d] < need[d]).length, patrol = Math.max(0, s.security - 1);
  const out: Todo[] = [];
  out.push(dj ? { text: `${dj.name} booked`, level: 'ok', tab: 'talent' } : { text: 'Book a DJ', level: 'warn', tab: 'talent' });
  if (dj) { const m = Math.round((mix[dj.genre] || 0) * 100); out.push({ text: m >= 50 ? `${m}% of the crowd loves the music` : `Only ${m}% like ${dj.genre}: promote to fans`, level: m >= 50 ? 'ok' : 'warn', tab: 'promo' }); }
  const lq = S.permitValid(s, 'liquorOnPremise'), soon = s.permits.liquorOnPremise.expires === s.day + 1;
  out.push(!lq ? { text: 'Liquor license is dead: renew it', level: 'bad', tab: 'permits' } : soon ? { text: 'Liquor license expires tomorrow', level: 'warn', tab: 'permits' } : { text: 'Liquor license valid', level: 'ok', tab: 'permits' });
  if (expG > D.venue.crowdPermitThreshold) out.push(S.permitValid(s, 'crowd') ? { text: 'Crowd permit ready', level: 'ok', tab: 'permits' } : { text: `${expG} guests: get a crowd permit`, level: 'bad', tab: 'permits' });
  out.push(short ? { text: `${short} drink${short > 1 ? 's' : ''} will run out`, level: 'warn', tab: 'stock' } : { text: 'Bar stocked for tonight', level: 'ok', tab: 'stock' });
  out.push(patrol === 0 || Math.min(expG, D.venue.capacity) / patrol > 40 ? { text: 'Too few guards: fights ×3', level: 'warn', tab: 'staff' } : { text: 'Floor security ok', level: 'ok', tab: 'staff' });
  return out;
}
function badge(s: State, k: Tab) {
  const t = todos(s).filter(x => x.tab === k && x.level !== 'ok');
  if (t.length) return `<span class="badge">!</span>`;
  if (k === 'promo' && s.promos.length) return `<span class="badge ok">${s.promos.length}</span>`;
  return '';
}

function stockView(s: State) {
  const noEx = !!S.plan(s).noExpress, mult = express ? D.supplier.expressMult : 1;
  const { units, cost } = S.orderCost(order, express), need = S.forecastDrinks(s);
  const incoming = s.incoming.reduce((a, i) => a + i.qty, 0);
  const sup = (on: boolean, v: string, art: string, name: string, line: string, when: string, dis = false) =>
    `<button class="supplier ${on ? 'on' : ''}" data-a="express" data-v="${v}" aria-pressed="${on}" ${dis ? 'disabled' : ''}>${art}
      <span class="flag">${on ? chip(`${svg('check')}Selected`, 'yellow') : chip(when, 'ghost')}</span>
      <span class="in"><b>${name}</b><small>${line}</small></span></button>`;
  return `<div class="suppliers">
      ${sup(express, '1', ILLUS.express, 'Express', noEx ? 'Sold out today. Use Standard.' : 'Corner store · arrives tonight · ×1.4 price', 'Tonight', noEx)}
      ${sup(!express, '0', ILLUS.standard, 'Standard', 'Wholesale truck · arrives tomorrow · normal price', 'Tomorrow')}
    </div>
    <div class="stack">${keys(D.drinks).map(d => {
      const max = Math.max(need[d] * 1.25, s.stock[d] + order[d], 1), short = s.stock[d] < need[d];
      return `<div class="drink slot">${bottle(d)}
        <div class="nm"><b>${D.drinks[d].name}</b><small>sells for ${D.drinks[d].price}</small></div>
        <div class="gauge ${short ? 'short' : ''}"><span><b>${s.stock[d]}</b> on shelf · need ~${need[d]}${order[d] ? ` · <span class="gold">+${order[d]} coming</span>` : ''}</span>
          <div class="tube"><i style="width:${s.stock[d] / max * 100}%;--c:${short ? 'var(--red)' : DRINKCOL[d]}"></i>${order[d] ? `<i class="cart" style="left:${s.stock[d] / max * 100}%;width:${order[d] / max * 100}%"></i>` : ''}<span class="need" style="left:${need[d] / max * 100}%"></span></div></div>
        <div class="unit">${Math.round(D.drinks[d].cost * mult * 10) / 10}<small>per unit</small></div>
        <div class="qty"><button class="btn sm round red" data-a="step" data-k="${d}" data-v="-10" aria-label="10 fewer ${D.drinks[d].name}" ${order[d] ? '' : 'disabled'}>−</button><input type="number" id="q-${d}" min="0" step="10" value="${order[d]}" aria-label="Order ${D.drinks[d].name}"><button class="btn sm round green" data-a="step" data-k="${d}" data-v="10" aria-label="10 more ${D.drinks[d].name}">+</button></div>
      </div>`;
    }).join('')}</div>
    <div class="cart slot">
      <div class="sum"><b>${fmt(cost)}</b><small>${units ? `${units} units · ${express ? 'arrives tonight' : 'arrives tomorrow'}` : 'Cart is empty. Tap + or Auto-fill.'}${incoming ? ` · ${incoming} already on the way` : ''}</small></div>
      <div class="row"><button class="btn blue" data-a="fill">${svg('zap')}Auto-fill</button>${units ? '<button class="btn dark" data-a="clear">Clear</button>' : ''}<button class="btn yellow" data-a="order" ${units ? '' : 'disabled'}>${svg('truck')}Order · 1 energy</button></div>
    </div>`;
}
function talentView(s: State) {
  const mix = crowdMix(s);
  return `<div class="djs">${keys(D.talent).map(id => {
    const t = D.talent[id], locked = t.minLevel > D.venue.level, on = s.booked === id, m = Math.round((mix[t.genre] || 0) * 100), c = GENRE[t.genre];
    const fame = Math.round(t.fan / 20);
    const btn = locked ? `<button class="btn sm dark" data-a="book" data-v="${id}">${svg('lock')}Level ${t.minLevel}</button>`
      : on ? `<button class="btn sm red" data-a="cancel">Cancel</button>`
      : `<button class="btn sm ${s.booked ? 'blue' : 'yellow'}" data-a="book" data-v="${id}">${s.booked ? 'Swap' : 'Book · 1 energy'}</button>`;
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
      ${on ? `<button class="btn sm green" disabled>${svg('check')}Posted</button>` : `<button class="btn sm yellow" data-a="promo" data-v="${c}">Post · 1 energy</button>`}</div>`;
  }).join('')}</div>`;
}
function staffView(s: State) {
  const patrol = Math.max(0, s.security - 1);
  const card = (k: 'security' | 'bartenders', name: string, art: string, c: string, lines: [string, string][]) => `<div class="staffcard"><div class="stagelight" style="--c:${c}">${art}</div>
    <div class="info"><h3 class="d" style="font-size:20px">${name}</h3>
      <div class="stepper"><button class="btn round red" data-a="staff" data-k="${k}" data-v="-1" aria-label="Fewer ${name}">−</button><b>${s[k]}</b><button class="btn round green" data-a="staff" data-k="${k}" data-v="1" aria-label="More ${name}">+</button></div>
      ${lines.map(([a, b]) => `<div class="kv"><span>${a}</span><b>${b}</b></div>`).join('')}</div></div>`;
  return `<div class="staff">
    ${card('security', 'Security', SECURITY, 'var(--house)', [['Wages tonight', fmt(S.securityWages(s.security))], ['On the floor', patrol ? `1 per ${Math.round(D.venue.capacity / patrol)} guests` : 'nobody']])}
    ${card('bartenders', 'Bartenders', BARTENDER, 'var(--yellow)', [['Wages tonight', fmt(s.bartenders * D.venue.bartenderWage)], ['Drinks per 5 min', String(s.bartenders * D.venue.barPerBartender)]])}
  </div><p class="dim" style="font-size:12.5px">Hiring is free. Total wages tonight: <b class="gold">${fmt(S.wagesFor(s))}</b>.</p>`;
}
function permitsView(s: State) {
  return `<div class="cards3">${keys(D.permits).map(pid => {
    const Pm = D.permits[pid], ok = S.permitValid(s, pid), soon = s.permits[pid].expires === s.day + 1, canRenew = !ok || soon;
    const c = ok && !soon ? 'var(--green)' : soon ? 'var(--yellow)' : pid === 'crowd' && !s.permits[pid].expires ? '#7a6fa6' : 'var(--red)';
    return `<div class="card"><div class="top"><span class="badgeic" style="--c:${c}">${svg('file')}</span><div><h3>${Pm.name}</h3><small>Lasts 30 days</small></div></div>
      <div>${chip(esc(S.permitNote(s, pid)), c)}</div><div class="kv"><span>Cost</span><b class="gold">${fmt(Pm.cost)}</b></div>
      ${canRenew ? `<button class="btn sm ${!ok ? 'yellow' : 'blue'}" data-a="permit" data-v="${pid}">${s.permits[pid].expires ? 'Renew' : 'Apply'} · 1 energy</button>` : `<button class="btn sm green" disabled>${svg('check')}Valid</button>`}</div>`;
  }).join('')}</div>
  <p class="dim" style="font-size:12.5px">Inspectors come about 15% of nights, 60% when the liquor license is dead. Fines: ${fmt(D.venue.liquorFine)} for liquor, ${fmt(D.venue.fine)} for anything else.</p>`;
}
function windowView(s: State) {
  const T = TABS[tab], body = { stock: stockView, talent: talentView, promo: promoView, staff: staffView, permits: permitsView }[tab](s);
  return `<div class="modal" data-a="closewin"><div class="window frame" style="--c:${T.c}" role="dialog" aria-modal="true" aria-label="${T.name}">
    <header><span class="ic" style="color:${T.c}">${svg(T.icon)}</span><div class="grow"><h2>${T.name}</h2><p>${T.desc}</p></div><button class="btn round dark" data-a="closewin" aria-label="Close">${svg('x')}</button></header>
    <div class="tabs" role="tablist">${keys(TABS).map(k => `<button role="tab" aria-selected="${tab === k}" data-a="tab" data-v="${k}">${TABS[k].name}</button>`).join('')}</div>
    <div class="body">${body}</div></div></div>`;
}
function renderDay(s: State) {
  const p = S.plan(s), mix = crowdMix(s), dj = s.booked ? D.talent[s.booked] : null, expG = S.expectedGuests(s);
  const match = dj ? Math.round((mix[dj.genre] || 0) * 100) : 0, list = todos(s);
  const mark = { ok: 'check', warn: 'alert', bad: 'x' } as const;
  $app.innerHTML = hud(s) + `
    <aside class="quest frame"><span class="tagline">${esc(p.stage)} · today's challenge</span><h2>${esc(p.title)}</h2><p>${esc(p.brief)}</p>
      <ul class="todo">${list.map(t => `<li class="slot ${t.level}" data-a="tab" data-v="${t.tab}" style="cursor:pointer"><span class="box">${svg(mark[t.level])}</span>${esc(t.text)}</li>`).join('')}</ul></aside>
    <aside class="tonight frame"><h3>Tonight's forecast</h3>
      <div class="kv"><span>Expected guests</span><b>~${expG}</b></div><div class="kv"><span>Guest goal</span><b>${S.guestTarget(s)}+</b></div>
      <div class="kv"><span>DJ</span><b style="color:${dj ? GENRE[dj.genre] : 'inherit'}">${dj ? esc(dj.name) : 'none'}</b></div>
      <div class="kv"><span>Crowd match</span><b class="${dj ? (match >= 50 ? 'good' : 'gold') : 'dim'}">${dj ? match + '%' : '—'}</b></div>
      <span class="dim" style="font-size:12px;margin-top:2px">Crowd's music taste</span>
      <div class="taste">${GENRES.filter(g => mix[g]).map(g => `<i class="${dj?.genre === g ? 'mine' : ''}" style="--c:${GENRE[g]};width:${mix[g] * 100}%"></i>`).join('')}</div>
      <div class="legend">${GENRES.filter(g => mix[g]).map(g => `<span><i class="dot" style="--c:${GENRE[g]}"></i>${g} ${Math.round(mix[g] * 100)}%</span>`).join('')}</div>
      ${s.log.length ? `<p class="dim" style="font-size:11.5px;margin-top:4px">${s.log.slice(-2).map(esc).join(' ')}</p>` : ''}</aside>
    <nav class="dock frame" aria-label="Office">${keys(TABS).map(k => `<button class="dockbtn" style="--c:${TABS[k].c}" data-a="tab" data-v="${k}" aria-label="${TABS[k].name}">${svg(TABS[k].icon)}${TABS[k].name}${badge(s, k)}</button>`).join('')}</nav>
    <div class="opengo"><small>Doors at 22:00</small><button class="btn xl yellow pulse" data-a="open">${svg('door')}Open club</button></div>
    ${win ? windowView(s) : ''}`;
}

// ---------- Night ----------
function alertCard(s: State, a: Alert) {
  const left = a.timed ? Math.max(0, (a.expires ?? 0) - s.tick) : 0;
  const icon = { fight: 'shield', stock: 'glass', queue: 'users', inspection: 'file' }[a.type];
  let actions = '';
  const onWay = a.type === 'fight' && s.night!.guards.some(g => g.state === 'respond' && g.target === a.guestId);
  if (a.type === 'fight') actions = onWay ? `${chip(`${svg('shield')}Guard on the way`, 'var(--house)')}<span class="dim" style="font-size:11.5px">${left * 5} min left</span>` : `<button class="btn sm red" data-a="resolve" data-v="${a.id}">Send security</button><span class="dim" style="font-size:11.5px">${left * 5} min</span>`;
  else if (a.type === 'stock' && a.drink) actions = `<button class="btn sm yellow" data-a="restock" data-v="${a.id}">Rush +40 · ${fmt(S.emergencyCost(a.drink))}</button><button class="btn sm dark" data-a="resolve" data-v="${a.id}">${svg('x')}</button>`;
  else actions = `<button class="btn sm dark" data-a="resolve" data-v="${a.id}">OK</button>`;
  return `<div class="alert ${a.type}"><span class="aic">${svg(icon)}</span><div class="tx"><b>${esc(a.title)}</b><p>${esc(a.detail)}</p><div class="row">${actions}</div></div>${a.timed ? `<span class="timer" style="width:${left / 3 * 100}%"></span>` : ''}</div>`;
}
function renderNight(s: State) {
  const N = s.night!, v = D.venue, open = N.alerts.filter(a => !a.done), ins = N.inspection?.state === 'warning';
  const dj = s.booked ? D.talent[s.booked] : null, target = S.guestTarget(s);
  const late = N.barQueue.filter(o => o.waited >= 2).length, used = !!s.metrics.ceoCallUsed;
  const objs: [string, boolean][] = [['Valid liquor license', N.openedWithLiquor], [`${target}+ guests (${N.admitted})`, N.admitted >= target], ['No fight left unresolved', s.metrics.fightsUnresolved === 0], ['Profit tonight', false]];
  $app.innerHTML = hud(s) + `
    ${ins ? `<div class="banner-alert">${svg('alert')}Inspector in the club! Check at ${S.clock(N.inspection!.checkAt!)}</div>` : ''}
    <div class="alertstack" aria-live="polite">${open.map(a => alertCard(s, a)).join('')}</div>
    <aside class="monitors">
      <div class="mon frame"><h3>Bar line ${late ? chip(`${late} leaving`, 'red') : ''}</h3><div class="row" style="align-items:baseline"><span class="bigv ${late ? 'bad' : ''}">${N.barQueue.length}</span><span class="dim">waiting</span></div>
        <div class="kv"><span>Served by you</span><b class="good">${s.metrics.ceoServed}</b></div><div class="kv"><span>Gave up</span><b class="${N.barWalkouts ? 'bad' : ''}">${N.barWalkouts}</b></div></div>
      ${aiView ? aiMonitor(s) : `<div class="mon frame"><h3>Goals</h3><ul class="objs">${objs.map(o => `<li class="${o[1] ? 'done' : ''}"><span class="box">${o[1] ? svg('check') : ''}</span>${o[0]}</li>`).join('')}</ul></div>`}
      <div class="mon frame shelfmon"><h3>Shelves · ${N.guests.length}/${v.capacity} inside</h3><div class="shelf">${keys(D.drinks).map(d => { const s0 = Math.max(1, N.startStock[d]), pct = Math.min(100, s.stock[d] / s0 * 100);
        return `<div class="s"><span>${D.drinks[d].name}</span><span class="tube"><i style="width:${pct}%;--c:${pct < 1 ? 'var(--red)' : pct < 20 ? 'var(--yellow)' : DRINKCOL[d]}"></i></span><b class="${s.stock[d] ? '' : 'bad'}">${s.stock[d]}</b></div>`; }).join('')}</div></div>
    </aside>
    <div class="ticker">${N.events.slice(0, 3).map(e => `<div class="k-${e.kind}"><span class="t">${e.time}</span><span>${esc(e.msg)}</span></div>`).join('')}</div>
    <div class="stagetip"><span><i class="dot" style="--c:var(--yellow)"></i>Tap drink bubbles to serve</span><span><i class="dot" style="--c:var(--red)"></i>Tap fights to stop them</span></div>
    <nav class="dock frame" aria-label="Night controls">
      <div class="speed"><button class="btn ${paused ? 'yellow' : 'dark'} round" data-a="pause" aria-label="${paused ? 'Resume' : 'Pause'}" title="Space">${svg(paused ? 'play' : 'pause')}</button>${[1, 2, 3].map(n => `<button class="btn sm ${!paused && speed === n ? 'blue' : 'dark'}" data-a="speed" data-v="${n}">${n}×</button>`).join('')}</div>
      <span class="sep"></span>
      <div class="ability"><button class="btn ${used ? '' : 'purple'}" data-a="ceo" data-v="happyhour" ${used ? 'disabled' : ''} aria-label="Happy hour">${svg('cocktail')}</button><span class="key">Q</span>Happy hour</div>
      <div class="ability"><button class="btn ${used ? '' : 'red'}" data-a="ceo" data-v="closedoor" ${used ? 'disabled' : ''} aria-label="Close the door">${svg('doorx')}</button>Close door</div>
      <span class="sep"></span>
      <div class="nowplay" style="--c:${dj ? GENRE[dj.genre] : '#5a4c8a'}"><span class="face">${dj ? djAvatar(s.booked!) : ''}</span><div><b>${dj ? esc(dj.name) : 'Playlist'}</b><small>${dj ? `${dj.genre} · ${S.BPM[dj.genre]} BPM` : 'no DJ'}</small></div></div>
      <span class="sep"></span>
      ${pulseWidget(s)}
      <span class="sep"></span>
      <div class="cash"><b>${fmt(N.cover + N.bar)}</b><small>takings tonight</small></div>
    </nav>`;
}

const ZONE_TXT = { chill: 'Chill', groove: 'In the groove', hot: 'Overheated' } as const;
function pulseWidget(s: State) {
  const N = s.night!, z = S.pulseZone(N.energy), cd = Math.max(0, N.lastDrop + D.pulse.cooldown - s.tick), noDj = !s.booked;
  return `<div class="pulsew z-${z}" id="pulse">
    <span class="heart" id="heart">${svg('heart')}</span>
    <div class="pv"><b id="bpm">${S.heartBpm(N.energy)}</b><small>crowd BPM<br><span>${ZONE_TXT[z]}</span></small>
      <span class="zbar"><i style="left:${N.energy}%"></i></span></div>
    <button class="dropbtn ${cd || noDj ? 'cool' : ''}" data-a="drop" aria-label="Drop the beat (F)"><span class="ring" id="ring"></span><b>DROP</b><small>${noDj ? 'no DJ' : cd ? `${cd * 5} min` : 'on the beat'}</small><span class="key">F</span></button>
  </div>`;
}
function aiMonitor(s: State) {
  const N = s.night!, gs: Record<string, number> = { dance: 0, bar: 0, lounge: 0, rowdy: 0, fight: 0 };
  for (const g of N.guests) gs[g.fighting ? 'fight' : g.state || 'dance']++;
  const col: Record<string, string> = { door: '#b7abd9', patrol: 'var(--green)', respond: 'var(--red)', calm: 'var(--yellow)', return: 'var(--blue)' };
  return `<div class="mon frame aimon"><h3>AI monitor ${chip('FSM', 'var(--green)')}</h3>
    <div class="dim" style="font-size:11px;font-weight:800;letter-spacing:.06em">SECURITY (${N.guards.length})</div>
    <ul class="gl">${N.guards.map(g => `<li><span class="dot" style="--c:${col[g.state]}"></span>Guard ${g.id + 1}<b style="color:${col[g.state]}">${g.state.toUpperCase()}</b></li>`).join('')}</ul>
    <div class="dim" style="font-size:11px;font-weight:800;letter-spacing:.06em">GUESTS</div>
    <div class="gsx">${Object.entries(gs).map(([k, v]) => `<span class="${k}"><b>${v}</b>${k}</span>`).join('')}</div>
    <div class="kv"><span>Calmed / responses</span><b>${s.metrics.calms} / ${s.metrics.responses}</b></div>
    <div class="kv"><span>Avg response</span><b>${s.metrics.responses ? Math.round(s.metrics.responseTicks / s.metrics.responses * 5) + ' min' : '—'}</b></div></div>`;
}

// ---------- Results ----------
const starsFor = (done: number) => (done >= 4 ? 3 : done === 3 ? 2 : done === 2 ? 1 : 0);
function renderReport(s: State) {
  const r = s.report!, o = s.outcome, wd = S.WEEK[r.day - 1].weekday, stars = starsFor(r.objectivesDone);
  const lines: [string, number][] = ([
    ['Door (cover)', r.cover], ['Bar sales', r.bar], ['Entertainment tax 40%', -r.tax], ['Drinks poured', -r.cogs], ['Wages', -r.wages], ['Rent', -r.rent],
    ['DJ fee', -r.spend.talent], ['Promos', -r.spend.promo], ['Permits (daily share)', -r.permitShare], ['Express premium', -r.spend.premium], ['Rush restock', -r.emergency], ['Fines', -r.fines],
  ] as [string, number][]).filter(x => x[1] !== 0 || x[0] === 'Bar sales');
  const head = stars === 3 ? 'What a night!' : r.profit >= 0 ? 'Night complete' : 'Rough night';
  $app.innerHTML = hud(s) + `<div class="results">
    <section class="resultcard frame" style="--c:${stars >= 2 ? 'var(--yellow)' : r.profit >= 0 ? 'var(--purple)' : 'var(--red)'}">
      <header><small>${wd} night · day ${r.day} of 7</small><h1>${head}</h1><div class="bigstars">${[0, 1, 2].map(i => STAR(i < stars)).join('')}</div></header>
      <div class="tiles">
        <div class="slot"><small>Profit</small><b class="${r.profit >= 0 ? 'gold' : 'bad'}">${count(r.profit, true)}</b><small>${s.negDays ? `<span class="bad">debt ${s.negDays}/3 days</span>` : `${fmt(s.coin)} in bank`}</small></div>
        <div class="slot"><small>Reputation</small><b class="${r.repDelta >= 0 ? 'good' : 'bad'}">${r.repDelta >= 0 ? '+' : '−'}${Math.abs(r.repDelta)}</b><small>now ${r.rep} · goal ${D.goal.rep}</small></div>
        <div class="slot"><small>Guests</small><b>${count(r.guests)}</b><small>${r.ordersServed} drinks · ${r.ceoServed} by you</small></div>
      </div>
      <div class="tiles" style="margin-top:10px">
        <div class="slot"><small>Crowd pulse</small><b>${r.avgPulse}</b><small>avg BPM · groove ${r.groovePct}%</small></div>
        <div class="slot"><small>Security</small><b>${r.calms}</b><small>rowdy guests calmed</small></div>
        <div class="slot"><small>Response</small><b>${r.avgResponse ? r.avgResponse * 1 + 'm' : '—'}</b><small>avg to reach a fight</small></div>
      </div>
      <div class="sec"><h3>Goals</h3><ul class="objs">${r.objectives.map(x => `<li class="${x.done ? 'done' : ''}"><span class="box">${x.done ? svg('check') : ''}</span>${x.text}</li>`).join('')}</ul></div>
      <div class="sec"><h3>Why it went this way</h3><ul class="why">${r.explain.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
        ${r.inspection ? `<p style="font-size:13px" class="${r.inspection.length ? 'bad' : 'good'}">Inspection: ${r.inspection.length ? esc(r.inspection.join('. ')) : 'passed, clean record'}.</p>` : ''}</div>
      <div class="cta">${o ? `<button class="btn xl yellow pulse" data-a="end">${svg('star')}Week result</button>` : `<button class="btn xl yellow pulse" data-a="next">${svg('play')}Next day: ${S.WEEK[r.day].weekday}</button>`}</div>
    </section>
    <aside class="receipt" aria-label="Money breakdown">
      <div class="hd"><b>${esc(s.club.name.toUpperCase())}</b>${esc(S.CLUBS[s.club.id].area)}, Veltra City<br>${wd} night, day ${r.day}</div><hr>
      ${lines.map(([k, v]) => `<div class="ln ${v < 0 ? 'minus' : ''}"><span>${k}</span><span>${signed(v)}</span></div>`).join('')}<hr>
      <div class="ln tot"><span>Net</span><span>${signed(r.profit)}</span></div>
      <div class="ft">${r.guests} guests, ${r.ordersServed} drinks<br>Thank you, come again</div>
    </aside></div>`;
}
function renderEnd(s: State) {
  const o = s.outcome!, max = Math.max(1, ...s.history.map(h => Math.abs(h.profit)));
  const total = s.history.reduce((a, h) => a + h.profit, 0), stars = o.type === 'victory' ? 3 : o.type === 'survived' ? (s.rep >= D.goal.rep - 5 ? 2 : 1) : 0;
  const c = o.type === 'victory' ? 'var(--yellow)' : o.type === 'defeat' ? 'var(--red)' : 'var(--house)';
  $app.innerHTML = `<div class="results" style="align-items:center">
    <section class="resultcard frame" style="--c:${c}">
      <header><small>${o.type === 'victory' ? 'Victory' : o.type === 'defeat' ? `Game over · day ${s.day}` : 'Week complete'}</small><h1 style="color:${c}">${esc(o.title)}</h1><div class="bigstars">${[0, 1, 2].map(i => STAR(i < stars)).join('')}</div>
        <p class="dim" style="margin-top:10px;font-size:14px">${esc(o.reason)}</p></header>
      <div class="tiles">
        <div class="slot"><small>Reputation</small><b>${count(s.rep)}</b><small>goal ${D.goal.rep}</small></div>
        <div class="slot"><small>Week profit</small><b class="${total >= 0 ? 'gold' : 'bad'}">${count(total, true)}</b><small>${fmt(s.coin)} in bank</small></div>
        <div class="slot"><small>Strikes</small><b class="${s.violations ? 'bad' : 'good'}">${s.violations}</b><small>goal 0</small></div></div>
      <div class="sec"><h3>Profit per night</h3></div>
      <div class="chart slot">${S.WEEK.map((w, i) => { const h = s.history.find(x => x.day === i + 1);
        return `<div>${h ? `<span>${signed(h.profit)}</span><i class="${h.profit < 0 ? 'neg' : ''}" style="height:${Math.round(Math.abs(h.profit) / max * 84)}px"></i>` : '<i class="none"></i>'}<span>${w.weekday.slice(0, 3)}</span></div>`; }).join('')}</div>
      <div class="cta"><button class="btn xl yellow pulse" data-a="start">${svg('play')}Play again</button><button class="btn dark" data-a="title">Title</button></div>
    </section></div>`;
}

function render() {
  if (screen === 'clubs') renderClubs();
  else if (screen === 'title' || !st) renderTitle();
  else if (screen === 'end') renderEnd(st);
  else if (st.phase === 'day') renderDay(st);
  else if (st.phase === 'night') renderNight(st);
  else renderReport(st);
  $world.classList.toggle('dim', screen === 'end' || (screen === 'game' && (st?.phase === 'report' || win)));
  $world.classList.toggle('soft', screen === 'clubs');
  countUp(); save();
}

// ---------- the world: one canvas, always the venue ----------
const t0 = performance.now();
const crowd = (n: number, t: number): Guest[] => Array.from({ length: n }, (_, i) => ({ id: 500 + i, seg: (['genz', 'urban', 'locals', 'premium', 'community'] as const)[i % 5], sat: 72, drunk: 0, drinkMult: 1, stay: 99, underage: false, waited: 0, inside: Math.floor(t / 900) + i * 3 }));
let lastEnergy = -1;
function drawWorld(now: number) {
  const t = reduce ? 0 : now - t0, W = innerWidth, narrow = W < 760, beat = music.beat();
  const dj = st?.booked ?? null, g = dj ? D.talent[dj].genre : null;
  const staff = st ? { bartenders: st.bartenders, security: st.security } : { bartenders: 3, security: 3 };
  const club = screen === 'title' || screen === 'clubs' || !st ? { id: pick, name: (screen === 'clubs' && clubName) || S.CLUBS[pick].name, neon: clubNeon || S.CLUBS[pick].neon } : st.club;
  const base = { time: t, club, beat, touch: TOUCH };
  if (screen === 'title' || screen === 'clubs' || !st) renderVenue($world, { ...base, live: true, dj: 'rhea', djGenre: 'EDM', energy: 70, staff, guests: crowd(70, t), zoom: narrow ? 1.3 : 1.05, dx: narrow || screen === 'clubs' ? 0 : W * .2 });
  else if (st.phase === 'night' && st.night) {
    const N = st.night;
    const pins: Pin[] = N.alerts.filter(a => !a.done && a.type !== 'fight').map(a => a.type === 'stock' ? { id: a.id, gx: 1.2, gy: 11.5, z: 2.4, color: '#ffcc33' } : a.type === 'queue' ? { id: a.id, gx: 9.5, gy: 13.2, z: 2, color: '#ffcc33' } : { id: a.id, gx: 1.9, gy: 1.4, z: 2.6, color: '#8f6bff' });
    renderVenue($world, { ...base, live: !paused, dj, djGenre: g, staff, guests: N.guests, guards: N.guards, energy: N.energy, ai: aiView, queue: N.queue.length, pins, bar: N.barQueue, sales: N.sales, labels: true, zoom: narrow ? 1.25 : .98, dy: narrow ? -20 : 4 }, true);
    if (Math.abs(N.energy - lastEnergy) > 1) { lastEnergy = N.energy; music.setEnergy(N.energy); }
    // heart beats with the music; the ring closes in on every kick so the player can time the DROP
    const f = beat.pos % 1, heart = document.getElementById('heart'), ring = document.getElementById('ring');
    if (heart) heart.style.transform = `scale(${1 + Math.exp(-f * 6) * .28})`;
    if (ring) { ring.style.transform = `scale(${1 + (1 - f) * .45})`; ring.style.opacity = String(.25 + f * .75); }
  } else if (st.phase === 'day') renderVenue($world, { ...base, live: !!dj, dj, djGenre: g, energy: 30, staff, labels: true, zoom: narrow ? 1.25 : .98, dy: 4 });
  else renderVenue($world, { ...base, live: true, dj, djGenre: g, energy: 60, staff, guests: crowd(50, t), zoom: 1 });
  requestAnimationFrame(drawWorld);
}

// ---------- game flow ----------
function loop() {
  clearTimeout(timer);
  if (!st || st.phase !== 'night') return;
  if (!paused) {
    S.tick(st);
    if ((st.phase as State['phase']) === 'report') { music.start(null); music.setEnergy(35); resetVenue(); render(); return; }
    renderNight(st);
  }
  timer = window.setTimeout(loop, SPEEDS[speed]);
}
function setPaused(p: boolean) { paused = p; music.pause(p); if (st?.phase === 'night') { renderNight(st); if (!p) loop(); } }
function emptyOrder() { order = { beer: 0, vodka: 0, whisky: 0, cocktail: 0, soft: 0 }; }
function startWeek(s: State) { st = s; screen = 'game'; tab = 'stock'; win = false; speed = 1; paused = false; express = true; emptyOrder(); resetVenue(); music.start(null); music.setEnergy(35); render(); }
function doDrop() {
  if (!st || st.phase !== 'night') return;
  const j = music.judge(), r = S.drop(st, j.q);
  if (r.ok || j.q === 'miss' && !r.msg.startsWith('DJ') && !r.msg.startsWith('No DJ')) {
    music.dropFx(j.q); shout(j.q === 'perfect' ? 'PERFECT!' : j.q === 'good' ? 'GOOD!' : 'OFF BEAT', j.q === 'perfect' ? '#ffcc33' : j.q === 'good' ? '#3fd98a' : '#ff4f64', reduce ? 0 : performance.now() - t0);
    toast(`${r.msg} (${j.ms > 0 ? '+' : ''}${j.ms} ms)`, j.q === 'miss');
  } else toast(r.msg, true);
  renderNight(st);
}

let helpWasPaused = false;
function showHelp() {
  if (st) st.metrics.helpOpens++;
  helpWasPaused = paused; if (st?.phase === 'night') setPaused(true);
  const o = document.getElementById('overlay')!;
  o.innerHTML = `<div class="window frame" role="dialog" aria-modal="true" aria-labelledby="help-h">
    <header><span class="ic">${svg('help')}</span><div class="grow"><h2 id="help-h">How to play</h2><p>${VERSION}. Progress saves at the start of every day.</p></div><button class="btn round dark" data-a="closehelp" aria-label="Close">${svg('x')}</button></header>
    <div class="body"><dl class="help">
      <dt>Goal</dt><dd>Survive seven nights. Finish Sunday with ${D.goal.rep}+ reputation and zero strikes to win the Veltra Night Awards.</dd>
      <dt>Game over</dt><dd>Three strikes (violations), reputation at zero, or three days in a row in debt.</dd>
      <dt>Daytime</dt><dd>Use the dock at the bottom. You get 5 energy: a stock order, a DJ, each promo and each permit cost 1. Staff is free. The checklist on the left shows what still needs doing.</dd>
      <dt>Crowd</dt><dd>Each promo brings people who want a certain music; their shirt colour shows it. Book a DJ who plays it.</dd>
      <dt>Bar</dt><dd>Guests queue with a drink bubble. Tap a bubble to serve it yourself for a 15% tip. Red bubble = about to leave.</dd>
      <dt>Stock</dt><dd>Express arrives tonight at 1.4× price. Standard arrives tomorrow at normal price. Rushing stock during the night costs double.</dd>
      <dt>Pulse</dt><dd>The crowd's heart rate follows the music. Book a DJ your crowd likes to stay <b>In the groove</b> (100–135 BPM: more drinks, happier fans). Tap <b>DROP</b> exactly when the ring closes on the beat to push the pulse up. Too many drops overheat the floor (fights ×2.5).</dd>
      <dt>Security</dt><dd>Guards in hi-vis vests with flashlights. One works the door (ID checks), the rest patrol. A guard who sees a fight or a rowdy guest nearby handles it alone. Tap a fight or press Send security to send the nearest guard; it must arrive within ${D.venue.fightTimer * 5} minutes. The eye button (V) shows each guard's AI state.</dd>
      <dt>Abilities</dt><dd>Once a night: Happy hour (cheaper drinks, more orders, happier guests) or Close the door (no entry for 30 minutes).</dd>
      <dt>Camera</dt><dd>Scroll (or pinch) to zoom in on the crowd, drag to turn the view.</dd>
      <dt>Keys</dt><dd><span class="kbd">F</span> drop · <span class="kbd">V</span> AI view · <span class="kbd">Space</span> pause · <span class="kbd">1</span> <span class="kbd">2</span> <span class="kbd">3</span> speed · <span class="kbd">Q</span> happy hour · <span class="kbd">M</span> music · <span class="kbd">Esc</span> close. On a tablet everything is a tap.</dd>
    </dl></div></div>`;
  o.hidden = false; (o.querySelector('[data-a=closehelp]') as HTMLElement).focus();
}
function showCredits() {
  const o = document.getElementById('overlay')!;
  o.innerHTML = `<div class="window frame" role="dialog" aria-modal="true" aria-labelledby="cr-h">
    <header><span class="ic">${MARK}</span><div class="grow"><h2 id="cr-h">Credits</h2><p>NYXERON: Nightlife Empire ${VERSION}. A student project for Desain Game IT9063, UKDW.</p></div><button class="btn round dark" data-a="closehelp" aria-label="Close">${svg('x')}</button></header>
    <div class="body"><dl class="help">
      <dt>Team</dt><dd>Kelompok Empuy: <b>Yeheskiel Yunus Tame</b>, <b>Gabriel Sachio Atmadjaja</b>, <b>Benedictus Karol Wojtyfa Putra Santoso</b>.</dd>
      <dt>Made by us</dt><dd>Game code, icons and the moth logo are ours. The 3D characters, their animations and all furniture are built by our own Blender scripts (no downloaded or AI-generated models); previews and portraits were rendered on Oyen Render. The club music and sound effects are synthesised live in the browser. Veltra City, every club, DJ and promo channel are fictional.</dd>
      <dt>Fonts</dt><dd>Inter, Instrument Serif, Big Shoulders Display and IBM Plex Mono, all under the <b>SIL Open Font License 1.1</b> (scripts.sil.org/OFL), bundled via Fontsource.</dd>
      <dt>Tools</dt><dd>three.js (MIT, © three.js authors), TypeScript (Apache 2.0), Vite (MIT) and Blender (GPL; files made with it are ours).</dd>
      <dt>Rating</dt><dd><b>18+.</b> The game is about running a nightclub: it includes selling alcoholic drinks, drunk guests and fights (shown as icons, no graphic violence). It does not show real drink brands.</dd>
      <dt>Privacy</dt><dd>No account, no ads, no analytics, no network requests. Your save lives only in this browser (localStorage) and is replaced when you start a new week.</dd>
    </dl></div></div>`;
  o.hidden = false; (o.querySelector('[data-a=closehelp]') as HTMLElement).focus();
}
function closeHelp() { document.getElementById('overlay')!.hidden = true; if (st?.phase === 'night') setPaused(helpWasPaused); }

// ---------- input ----------
document.addEventListener('input', e => {
  const el = e.target as HTMLInputElement;
  if (el.id?.startsWith('q-')) order[el.id.slice(2) as DrinkId] = Math.max(0, parseInt(el.value || '0', 10) || 0);
  if (el.id === 'clubname') { clubName = el.value; const go = document.querySelector('[data-a=go]'); if (go) go.lastChild!.textContent = `Open ${clubName.trim() || S.CLUBS[pick].name}`; const sg = document.querySelector('.clubcard.on .sign'); if (sg) sg.textContent = clubName.trim() || S.CLUBS[pick].name; }
});
document.addEventListener('change', e => { if ((e.target as HTMLElement).id?.startsWith('q-')) render(); });
$world.addEventListener('mousemove', e => {
  if (st?.phase !== 'night') { $world.style.cursor = 'default'; return; }
  $world.style.cursor = hits.some(z => Math.hypot(z.x - e.clientX, z.y - e.clientY) <= z.r) ? 'pointer' : 'default';
});
$world.addEventListener('click', e => {
  if (st?.phase !== 'night') return;
  const h = [...hits].reverse().find(z => Math.hypot(z.x - e.clientX, z.y - e.clientY) <= z.r);
  if (!h) return;
  const N = st.night!;
  if (h.type === 'serve') { const r = S.serveDrink(st, h.guestId!); if (r.ok) music.blip(); else toast(r.msg, true); renderNight(st); }
  else if (h.type === 'fight') { const a = N.alerts.find(z => !z.done && z.type === 'fight' && z.guestId === h.guestId); if (a) act(S.resolveAlert(st, a.id)); }
  else { const a = N.alerts.find(z => z.id === h.alertId); if (a?.type === 'stock' && a.drink) act(S.emergencyRestock(st, a.drink, a.id)); else if (a) act(S.resolveAlert(st, a.id)); }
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
  if (a === 'go') { clearSave(); return startWeek(S.newGame(undefined, pick, clubName, clubNeon || S.CLUBS[pick].neon)); }
  if (a === 'ai') { aiView = !aiView; toast(aiView ? 'AI view on: guard states + detection radius' : 'AI view off'); return st?.phase === 'night' ? renderNight(st) : render(); }
  if (a === 'drop') return doDrop();
  if (a === 'continue') { const s = load(); return s ? startWeek(s) : render(); }
  if (a === 'title') { screen = 'title'; return render(); }
  if (a === 'help') return showHelp();
  if (a === 'credits') return showCredits();
  if (a === 'closehelp') return closeHelp();
  if (a === 'mute') { toast(music.toggleMute() ? 'Music off' : 'Music on'); return render(); }
  if (!st) return;
  if (a === 'tab') { tab = v as Tab; win = true; return render(); }
  if (a === 'closewin') { win = false; return render(); }
  if (a === 'express') { express = v === '1'; toast(express ? 'Express: arrives tonight, ×1.4 price' : 'Standard: arrives tomorrow, normal price'); return render(); }
  if (a === 'step') { const d = b.dataset.k as DrinkId; order[d] = Math.max(0, order[d] + parseInt(v, 10)); return render(); }
  if (a === 'clear') { emptyOrder(); return render(); }
  if (a === 'fill') {
    const f = S.forecastDrinks(st); let n = 0;
    for (const d of keys(f)) { order[d] = Math.max(0, Math.ceil((f[d] * 1.1 - st.stock[d]) / 10) * 10); n += order[d]; }
    toast(n ? `Cart filled: ${n} units` : 'Shelves already cover tonight', !n); return render();
  }
  if (a === 'order') { const r = act(S.orderStock(st, order, express)); if (r.ok) { emptyOrder(); render(); } return; }
  if (a === 'book') { if (st.booked && D.talent[v as TalentId].minLevel <= D.venue.level) S.cancelTalent(st); return act(S.bookTalent(st, v as TalentId)); }
  if (a === 'cancel') return act(S.cancelTalent(st));
  if (a === 'promo') return act(S.runPromo(st, v as ChannelId));
  if (a === 'permit') return act(S.renewPermit(st, v as PermitId));
  if (a === 'staff') { const k = b.dataset.k as 'security' | 'bartenders'; return act(S.setStaff(st, k, st[k] + parseInt(v, 10))); }
  if (a === 'open') { win = false; act(S.openClub(st)); paused = false; music.start(st.booked ? D.talent[st.booked].genre : null); loop(); return; }
  if (a === 'pause') return setPaused(!paused);
  if (a === 'speed') { speed = parseInt(v, 10); return setPaused(false); }
  if (a === 'resolve') return act(S.resolveAlert(st, parseInt(v, 10)));
  if (a === 'restock') { const al = st.night?.alerts.find(z => z.id === parseInt(v, 10)); if (al?.drink) act(S.emergencyRestock(st, al.drink, al.id)); return; }
  if (a === 'ceo') return act(S.ceoCall(st, v as 'happyhour' | 'closedoor'));
  if (a === 'next') { act(S.nextDay(st)); tab = 'stock'; win = false; express = true; emptyOrder(); return; }
  if (a === 'end') { screen = 'end'; return render(); }
});
document.addEventListener('keydown', e => {
  if ((e.target as HTMLElement).matches('input, textarea')) return;
  if (e.key === 'Escape') {
    if (!document.getElementById('overlay')!.hidden) closeHelp(); else if (win) { win = false; render(); } else showHelp();
    return;
  }
  if (e.key === 'm' || e.key === 'M') { toast(music.toggleMute() ? 'Music off' : 'Music on'); render(); return; }
  if (!st || st.phase !== 'night') return;
  if (e.code === 'Space') { e.preventDefault(); setPaused(!paused); }
  if (['1', '2', '3'].includes(e.key)) { speed = +e.key; setPaused(false); }
  if (e.key === 'q' || e.key === 'Q') act(S.ceoCall(st, 'happyhour'));
  if (e.key === 'f' || e.key === 'F') doDrop();
  if (e.key === 'v' || e.key === 'V') { aiView = !aiView; renderNight(st); }
});

// test hook for automated screenshots / playtests
Object.assign(window, { __nyx: { get st() { return st; }, set st(v: State | null) { st = v; }, S, render, music, setAi: (v: boolean) => { aiView = v; render(); }, pickClub: (id: ClubId, name = '', neon = '') => { pick = id; clubName = name; clubNeon = neon; screen = 'clubs'; render(); }, startClub: (seed: number, id: ClubId, name?: string, neon?: string) => startWeek(S.newGame(seed, id, name, neon)), startWeek: (seed?: number) => startWeek(S.newGame(seed)), hits: () => hits, pause: () => { paused = true; clearTimeout(timer); }, setScreen: (x: typeof screen) => { screen = x; render(); } } });
render();
requestAnimationFrame(drawWorld);
