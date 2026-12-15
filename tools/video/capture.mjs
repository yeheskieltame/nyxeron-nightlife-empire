// UAS demo video, step 1: plays the real built game in Chrome and records CDP screencast frames per segment.
// Frames -> tools/video/frames/<segment>/NNNNN.jpg + index.json (CDP timestamps). Edit + encode: build.mjs.
// Usage: serve game/dist on :5195, then  node tools/video/capture.mjs   (W/H env for a small test run, SEED to change the week)
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFile, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('../../node_modules/playwright');
const URL = process.env.URL || 'http://127.0.0.1:5195/';
const W = +(process.env.W || 1920), H = +(process.env.H || 1080), SEED = +(process.env.SEED || 4);
const OUT = new globalThis.URL('./frames/', import.meta.url).pathname;
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });

const b = await chromium.launch({ headless: !!process.env.HEADLESS, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--autoplay-policy=no-user-gesture-required', '--mute-audio',
  '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-position=0,0'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

// ---------- recorder ----------
const cdp = await ctx.newCDPSession(p);
let seg = null;
cdp.on('Page.screencastFrame', f => {
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  if (!seg) return;
  const i = seg.list.length; seg.list.push(f.metadata.timestamp);
  writeFile(`${OUT}${seg.name}/${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64'), () => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
const marks = {};
function start(name) { mkdirSync(OUT + name, { recursive: true }); seg = { name, list: [], t0: Date.now() }; marks[name] = {}; console.log('rec', name); }
function mark(label) { if (seg) marks[seg.name][label] = seg.list.length ? seg.list.at(-1) : null; }
function stop() { if (!seg) return; const s = seg; seg = null; writeFileSync(`${OUT}${s.name}/index.json`, JSON.stringify({ ts: s.list, marks: marks[s.name] })); const d = s.list.at(-1) - s.list[0]; console.log('stop', s.name, s.list.length, 'frames', d.toFixed(1), 's', (s.list.length / d).toFixed(1), 'fps'); }
const wait = ms => p.waitForTimeout(ms);
const st = () => p.evaluate(() => { const s = window.__nyx.state(); return s && { day: s.day, phase: s.phase, tick: s.tick, coin: s.coin, rep: s.rep, energy: s.energy, viol: s.violations, outcome: s.outcome?.type, up: s.upgrades, guests: s.night?.guests.length }; });

// ---------- the smart bot (game/src/bots.ts), ported to run in the page on the live state ----------
await p.addInitScript(() => {
  window.__vid = {
    day(s, allowVip = true, build = true) {
      const S = window.__nyx.S;
      S.runPromo(s, 'instagram'); S.bookTalent(s, 'mira');
      if (s.permits.liquorOnPremise.expires <= s.day + 1) S.renewPermit(s, 'liquorOnPremise');
      if (S.expectedGuests(s) > 150 && !S.permitValid(s, 'crowd')) S.renewPermit(s, 'crowd');
      if (s.energy > 0) S.orderStock(s, S.recommendedOrder(s), !S.plan(s).noExpress);
      if (s.energy > 1 && S.WEEK[s.day]?.noExpress) S.orderStock(s, S.recommendedOrder(s, true), false);
      if (build) { const id = ['lounge', 'lights', 'vip'].find(u => !s.upgrades[u]); if (id && (id !== 'vip' || allowVip) && s.energy > 0 && s.coin - S.DATA.upgrades[id].cost >= 9000) S.buildUpgrade(s, id); }
      window.__vid.staff(s);
    },
    staff(s) { const S = window.__nyx.S; S.setStaff(s, 'security', s.upgrades.lounge ? 5 : 4); S.setStaff(s, 'bartenders', 4); },
    zone(s) {
      const S = window.__nyx.S, N = s.night, barCap = s.bartenders * S.DATA.venue.barPerBartender;
      if (N.inspection?.state === 'warning' || N.queue.length > 12) return 'door';
      if (N.barQueue.length > barCap) return 'bar';
      if (S.pulseZone(N.energy) === 'chill' && s.booked) return 'dance';
      if (s.upgrades.vip && N.guests.filter(g => g.seg === 'premium').length >= 12) return 'vip';
      if (s.upgrades.lounge && N.guests.length > 60) return 'lounge';
      return 'bar';
    },
    night(s) { // one bot step: alerts, walk, serve 3, drop
      const S = window.__nyx.S, N = s.night;
      for (const a of N.alerts) if (!a.done) a.type === 'stock' && a.drink ? S.emergencyRestock(s, a.drink, a.id) : S.resolveAlert(s, a.id);
      const z = window.__vid.zone(s); if (N.ceo.to !== z) S.moveCeo(s, z);
      for (const o of N.barQueue.slice(0, 3)) S.serveDrink(s, o.guestId);
      if (S.pulseZone(N.energy) !== 'hot' && N.energy < 60 && s.tick - N.lastDrop >= S.DATA.pulse.cooldown) S.drop(s, s.tick % 10 < 7 ? 'perfect' : 'good');
    },
    hold: false, // keeps a staged fight on screen until the player presses S
    assist(s) {
      const S = window.__nyx.S, N = s.night; if (!N) return;
      for (const a of N.alerts) if (!a.done && !(a.type === 'fight' && window.__vid.hold)) a.type === 'stock' && a.drink ? S.emergencyRestock(s, a.drink, a.id) : S.resolveAlert(s, a.id);
      for (const o of N.barQueue.slice(0, 3)) S.serveDrink(s, o.guestId);
    },
    simDay(allowVip) { // a whole day + night in the sim, off camera
      const n = window.__nyx, s = n.state(), S = n.S;
      window.__vid.day(s, allowVip); S.openClub(s);
      while (s.phase === 'night') { window.__vid.night(s); S.tick(s); }
    },
  };
});

// ---------- live helpers ----------
async function tap(sel) { // a real mouse click at the element's centre, without Playwright's wait for animations to settle (pulsing buttons)
  const el = await p.waitForSelector(sel, { state: 'visible', timeout: 5000 });
  const r = await el.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 4 }); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
}
const serveOne = async () => { const h = await p.evaluate(() => window.__nyx.hits().find(x => x.type === 'serve')); if (h) await p.mouse.click(h.x, h.y); return !!h; };
async function dropOnBeat() {
  const ready = await p.evaluate(() => { const s = window.__nyx.state(), N = s.night; return !!document.querySelector('.dropbtn:not(.cool)') && window.__nyx.S.pulseZone(N.energy) !== 'hot'; });
  if (!ready) return false;
  await p.waitForFunction(() => { const b = window.__nyx.music.beat(); const f = b.pos % 1; return b.on && (f < 0.03 || f > 0.985); }, null, { timeout: 3000, polling: 4 }).catch(() => {});
  await p.keyboard.press('f'); return true;
}
async function fastForwardNight() { // finish the live night at 3x with the bot, off camera
  await p.click('[data-a=speed][data-v="3"]');
  while ((await st()).phase === 'night') { await p.evaluate(() => { const s = window.__nyx.state(); if (s.night) window.__vid.night(s); }); await wait(120); }
}
async function liveNight(ms, script = {}) { // plays the night like a player for ms: serve bubbles, follow the bot's zone choice with keys
  const t0 = Date.now(); let lastServe = 0, lastWalk = 0;
  while (Date.now() - t0 < ms && (await st()).phase === 'night') {
    const t = Date.now() - t0;
    for (const [at, fn] of Object.entries(script)) if (t >= +at) { delete script[at]; await fn(); }
    if (t - lastServe > 650) { lastServe = t; await serveOne(); }
    await p.evaluate(() => window.__vid.assist(window.__nyx.state())); // a quick player's hands: pour, restock, answer alerts
    if (!script.noWalk && t - lastWalk > 1500) { lastWalk = t; const k = await p.evaluate(() => { const s = window.__nyx.state(), z = window.__vid.zone(s); return s.night.ceo.to === z ? null : { door: 'z', bar: 'x', dance: 'c', lounge: 'v', vip: 'b' }[z]; }); if (k) await p.keyboard.press(k); }
    if (!script.noDrop && await p.evaluate(() => { const s = window.__nyx.state(); return s.night.energy < 58; })) await dropOnBeat();
    await wait(90);
  }
}

// ================= the shoot =================
await p.goto(URL);
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('nyxeron-tutorial-v1', 'skipped'); });
await p.reload(); await wait(3500);

// A: title
start('a_title'); await wait(6500); stop();

// B: pick club + difficulty, then Your look
start('b_setup');
await wait(300); mark('play'); await tap('[data-a=start]'); await wait(900);
await tap('#clubname'); await p.keyboard.type('Club Empuy', { delay: 70 }); await wait(250);
await tap('[data-a=neon][data-v="#ff4fb4"]'); await wait(300);
await tap('[data-a=diff][data-v=standard]'); await wait(700);
mark('go'); await tap('[data-a=go]'); await wait(1300);
await tap('[data-a=look][data-k=hair][data-v=ponytail]'); await wait(600);
await tap('[data-a=look][data-k=topTint][data-v="#f95a99"]'); await wait(1100);
mark('lookdone'); await tap('[data-a=lookdone]'); await wait(200); stop();
// the same week every run: restart it on a known seed (same club, name, neon, look)
await p.evaluate(seed => { window.__nyx.startClub(seed, 'basement', 'Club Empuy', '#ff4fb4', 'standard'); }, SEED); await wait(1500);

// C+D: Day 1 planning through the UI, then the first night live
start('c_day1');
await wait(1600);
mark('dj'); await tap('.dockbtn[data-tab=talent]'); await wait(1400);
mark('book'); await tap('[data-a=book][data-v=mira]'); await wait(1100);
mark('promo'); await tap('.window .tabs [data-v=promo]'); await wait(1000);
mark('post'); await tap('[data-a=promo][data-v=instagram]'); await wait(1100);
mark('stock'); await tap('.window .tabs [data-v=stock]'); await wait(900);
mark('rec'); await tap('[data-a=recommend]'); await wait(1000);
mark('order'); await tap('[data-a=order]'); await wait(1200);
await p.evaluate(() => { const n = window.__nyx, s = n.state(); if (s.permits.liquorOnPremise.expires <= s.day + 1) n.S.renewPermit(s, 'liquorOnPremise'); window.__vid.staff(s); n.render(); });
await tap('.window [data-a=closewin]'); await wait(1000);
mark('open'); await tap('[data-a=open]'); await wait(400);
if (await p.$('.ready >> visible=true')) { console.log('ready check shown on day 1'); await tap('[data-a=openanyway]'); }
await wait(1500); mark('startnight'); await tap('[data-a=startnight]');
await liveNight(38000, { 2500: async () => { await p.keyboard.press('x'); } });
stop();
console.log('night 1 at stop', await st());
await fastForwardNight(); await wait(500);
console.log('day 1 report', await st());

// days 2-5 off camera, in the sim (VIP waits for the on-camera day)
await tap('[data-a=next]'); await wait(300);
for (let d = 2; d <= 5; d++) {
  const r = await p.evaluate(() => { const n = window.__nyx, s = n.state(); window.__vid.simDay(false); const o = s.outcome?.type; if (!o) n.S.nextDay(s); n.render(); return { day: s.day, rep: s.rep, coin: s.coin, up: s.upgrades, o }; });
  console.log('sim day', d, JSON.stringify(r)); if (r.o) break;
}
// day 6: everything but the build off camera; the build happens on camera through the Club tab
const pre = await p.evaluate(() => { const n = window.__nyx, s = n.state(); window.__vid.day(s, true, false); n.render(); return { day: s.day, coin: s.coin, energy: s.energy, up: s.upgrades }; });
console.log('day 6 prep', JSON.stringify(pre));
await wait(1200);

// F: grow the club
start('f_club');
await wait(1300);
mark('club'); await tap('.dockbtn[data-tab=club]'); await wait(2600);
const btn = await p.$('[data-a=build]'); mark('build');
if (btn) { console.log('building', await btn.getAttribute('data-v')); await tap('[data-a=build]'); } else console.log('nothing to build');
await wait(1800);
await p.evaluate(() => { const n = window.__nyx, s = n.state(), S = n.S, sf = S.shortfall(s); if (Object.values(sf).some(v => v > 0) && s.energy > 0) S.orderStock(s, S.recommendedOrder(s), !S.plan(s).noExpress); window.__vid.staff(s); n.render(); });
await tap('.window [data-a=closewin]'); await wait(2200);
mark('open'); await tap('[data-a=open]'); await wait(400);
if (await p.$('.ready >> visible=true')) { console.log('ready check shown on day 6:', await p.evaluate(() => document.querySelector('.readylist')?.textContent)); await tap('[data-a=openanyway]'); }
await wait(1200); mark('startnight'); await tap('[data-a=startnight]');
// G: night 6 live: AI view, a fight, security responds
await liveNight(30000, {
  1500: async () => { await p.keyboard.press('i'); mark('ai'); },
  9000: async () => { const r = await p.evaluate(() => { window.__vid.hold = true; return window.__nyx.S.provokeFight(window.__nyx.state(), 3); }); mark('fight'); console.log('provoke', JSON.stringify(r)); },
  11000: async () => { await p.keyboard.press('s'); mark('send'); await p.evaluate(() => { window.__vid.hold = false; }); },
});
stop();
console.log('night 6 at stop', await st());
await p.keyboard.press('i');
await fastForwardNight();

// H: Night Report receipt
await wait(250); start('h_report'); await wait(7000); stop();
console.log('day 6 report', await st());

// day 7 off camera, then the week result
await tap('[data-a=next]'); await wait(300);
const r7 = await p.evaluate(() => { const n = window.__nyx, s = n.state(); window.__vid.simDay(true); n.render(); return { day: s.day, rep: s.rep, viol: s.violations, o: s.outcome?.type }; });
console.log('day 7', JSON.stringify(r7)); await wait(800);
start('i_result');
await wait(300); mark('end'); await tap('[data-a=end]'); await wait(9000); stop();

console.log('final', JSON.stringify(await st()));
writeFileSync(OUT + 'run.json', JSON.stringify({ seed: SEED, W, H, final: await st(), errs: errs.slice(0, 20) }, null, 1));
console.log('errors', errs.length, JSON.stringify(errs.slice(0, 5)));
await cdp.send('Page.stopScreencast').catch(() => {});
await b.close();
