// v1.0 evidence: plays the game in Chromium. Day 1 through the tutorial to the Night Report, then the rest of the week at 3x
// to the result screen. Screenshots -> game/shots/v10/ui_*.png. Usage (from game/): npx vite --port 5178 & node tools/shots_v10.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('../../node_modules/playwright');
const URL = process.env.URL || 'http://localhost:5178/';
const out = new globalThis.URL('../shots/v10/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const W = +(process.env.W || 1600), H = +(process.env.H || 1000);
const errs = [], b = await chromium.launch({ args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), p = await c.newPage();
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(1500);
const snap = async n => { await p.waitForTimeout(400); await p.screenshot({ path: `${out}ui_${n}.png` }); console.log('shot', n); };
const st = () => p.evaluate(() => { const s = window.__nyx.state(); return s && { day: s.day, phase: s.phase, tick: s.tick, coin: s.coin, rep: s.rep, outcome: s.outcome?.type, zone: s.night?.ceo.zone, served: s.metrics.ceoServed, drops: s.metrics.drops, fights: s.metrics.fights, moves: s.metrics.zoneMoves }; });
const coach = () => p.evaluate(() => document.querySelector('#coach .coachtip p')?.textContent || null);

await snap('01_title');
await p.click('[data-a=start]'); await p.click('[data-a=pickclub][data-v=pier]'); await p.fill('#clubname', 'Club Empuy');
await p.click('[data-a=diff][data-v=standard]');
await snap('02_clubs_difficulty');
await p.click('[data-a=go]'); await p.waitForTimeout(800);
await p.click('[data-a=look][data-k=hair][data-v=ponytail]'); await p.click('[data-a=look][data-k=topTint][data-v="#f95a99"]');
await snap('03_look');
await p.click('[data-a=lookdone]'); await p.waitForTimeout(800);
console.log('coach 1:', await coach());
await snap('04_day1_tutorial_stock');
// tutorial: DJ -> Promo -> Stock (Recommended + Order) -> Open
const ringAt = sel => p.evaluate(sel => { const r = document.querySelector('.coachring')?.getBoundingClientRect(); if (!r) return null; const el = [...document.querySelectorAll(sel)].find(b => { const q = b.getBoundingClientRect(); return q.x >= r.x && q.right <= r.right && q.y >= r.y && q.bottom <= r.bottom; }); return el?.dataset.v || null; }, sel);
await p.click('.dockbtn[data-tab=talent]'); await p.waitForTimeout(300); console.log('coach:', await coach()); await snap('05_tutorial_dj');
await p.click(`[data-a=book][data-v=${(await ringAt('[data-a=book]')) || 'rhea'}]`); await p.waitForTimeout(300);
await p.click('.window .tabs [data-v=promo]'); await p.waitForTimeout(300); console.log('coach:', await coach()); await snap('06_tutorial_promo');
await p.click(`[data-a=promo][data-v=${(await ringAt('[data-a=promo]')) || 'tiktok'}]`); await p.waitForTimeout(300);
await p.click('.window .tabs [data-v=stock]'); await p.waitForTimeout(300); console.log('coach:', await coach()); await snap('07_tutorial_stock_recommended');
await p.click('[data-a=recommend]'); await p.waitForTimeout(200); await snap('07b_stock_cart');
await p.click('[data-a=order]'); await p.waitForTimeout(300);
console.log('after order:', await st(), 'coach:', await coach());
await p.click('.window .tabs [data-v=staff]'); await p.waitForTimeout(300); await snap('08_staff_rule');
await p.click('.window .tabs [data-v=club]'); await p.waitForTimeout(300); await snap('09_club_upgrades');
await p.click('.window [data-a=closewin]'); await p.waitForTimeout(300);
console.log('coach:', await coach()); await snap('10_day1_ready_open');
await p.click('[data-a=open]'); await p.waitForTimeout(500);
if (await p.$('.ready >> visible=true')) { await snap('10b_ready_check'); await p.click('[data-a=openanyway]'); }
await p.waitForTimeout(600); await snap('11_night_doors_open');
await p.click('[data-a=startnight]');
// tutorial night: serve a bubble, walk to the bar, DROP, stop a fight
for (let i = 0; i < 120; i++) {
  const s = await st(); if (s.phase !== 'night') break;
  const cm = await coach();
  if (i === 6) await snap('12_night_tutorial_serve');
  if (cm?.startsWith('Guests want drinks')) { const h = await p.evaluate(() => window.__nyx.hits().find(x => x.type === 'serve')); if (h) await p.mouse.click(h.x, h.y); }
  else if (cm?.startsWith('You stand')) { await snap('13_night_tutorial_zone'); await p.click('.zchip[data-zone=bar]'); }
  else if (cm?.startsWith('Tap DROP')) {
    await snap('14_night_tutorial_drop');
    await p.waitForFunction(() => { const b = window.__nyx.music.beat(); const f = b.pos % 1; return !b.on || f < 0.04 || f > 0.97; }, null, { timeout: 4000, polling: 5 }).catch(() => {});
    await p.keyboard.press('f');
  } else if (cm?.startsWith('A fight')) { await snap('15_night_tutorial_fight'); const btn = await p.$('.banner-alert.fight [data-a=resolve]'); if (btn) await btn.click(); }
  else if (!cm && i > 8 && await p.evaluate(() => localStorage.getItem('nyxeron-tutorial-v1'))) break;
  await p.waitForTimeout(700);
}
console.log('tutorial night:', await st(), 'tutorial flag', await p.evaluate(() => localStorage.getItem('nyxeron-tutorial-v1')));
await snap('16_night_after_tutorial');
await p.click('[data-a=speed][data-v="3"]');
while ((await st()).phase === 'night') { // a player answers fight banners
  const btn = await p.$('.banner-alert.fight [data-a=resolve]'); if (btn) await btn.click().catch(() => {});
  await p.waitForTimeout(400);
}
await snap('17_report_day1');

// rest of the week at 3x: plan each day through the UI (Next hint + Recommended order), walk zones at night
for (let day = 2; day <= 7; day++) {
  const s0 = await st(); if (s0.outcome) break;
  await p.click('[data-a=next]'); await p.waitForTimeout(400);
  if (day === 2) await snap('18_day2_hint');
  // follow the Next hint a few times: it opens the right tab
  for (let k = 0; k < 8; k++) {
    const hint = await p.evaluate(() => document.querySelector('.nexthint b')?.textContent || '');
    if (/^Open the club/.test(hint)) break;
    await p.click('.nexthint'); await p.waitForTimeout(250);
    if (await p.$('.window')) {
      const t = await p.evaluate(() => document.querySelector('.window .tabs [aria-selected=true]')?.dataset.v);
      if (t === 'stock') { if (/Standard/.test(hint)) await p.click('[data-a=express][data-v="0"]'); await p.click('[data-a=recommend]'); const o = await p.$('[data-a=order]'); if (o) await o.click(); else break; }
      else if (t === 'talent') { // book the DJ the hint names, like a player reading it
        const name = (hint.match(/Book (?:DJ )?(.+?) \(/) || [])[1] || '';
        const cards = await p.$$('.dj:not(.locked)'); let bb = null;
        for (const c of cards) if (name && (await c.textContent()).includes(name)) { bb = await c.$('[data-a=book]'); break; }
        bb = bb || await p.$('.dj:not(.locked) [data-a=book]'); if (bb) await bb.click(); else break; }
      else if (t === 'promo') { const bb = await p.$('[data-a=promo]'); if (bb) await bb.click(); else break; }
      else if (t === 'permits') { const bb = await p.$('[data-a=permit]'); if (bb) await bb.click(); else break; }
      else if (t === 'club') { const bb = await p.$('[data-a=build]'); if (bb) await bb.click(); else break; if (day >= 3) await snap(`19_day${day}_built`); }
      else break;
      await p.waitForTimeout(250);
      if (await p.$('.window')) await p.click('.window [data-a=closewin]');
    }
  }
  for (let k = 0; k < 3 && await p.$('.window >> visible=true'); k++) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
  if (await p.$('.window >> visible=true')) { console.log('window stuck open:', await p.evaluate(() => document.querySelector('.window').className + ' | ' + document.querySelector('.window').textContent.slice(0, 200))); await snap(`stuck_day${day}`); }
  if (!(await p.$('#overlay[hidden]'))) await p.keyboard.press('Escape');
  await p.evaluate(() => { const s = window.__nyx.state(), S = window.__nyx.S, r = S.recommendedStaff(s); S.setStaff(s, 'security', r.security); S.setStaff(s, 'bartenders', r.bartenders); window.__nyx.render(); });
  if (day === 4) await snap('20_day4_office');
  await p.click('[data-a=open]'); await p.waitForTimeout(300);
  if (await p.$('.ready >> visible=true')) { if (day === 2) await snap('21_ready_check'); await p.click('[data-a=openanyway]'); }
  await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.click('[data-a=speed][data-v="3"]');
  let shot = false;
  let lastTick = -1, still = 0;
  while ((await st()).phase === 'night') {
    const tk = (await st()).tick; still = tk === lastTick ? still + 1 : 0; lastTick = tk;
    if (still > 8) { console.log('night stalled at tick', tk, 'doors card:', !!(await p.$('[data-a=startnight]')), 'overlay open:', !(await p.$('#overlay[hidden]'))); await snap(`stall_day${day}`);
      const sb = await p.$('[data-a=startnight]'); if (sb) await sb.click(); else { if (!(await p.$('#overlay[hidden]'))) await p.keyboard.press('Escape'); await p.keyboard.press('3'); } still = 0; }
    await p.evaluate(() => { const n = window.__nyx, s = n.state(), N = s.night, S = n.S; if (!N) return;
      for (const a of N.alerts) if (!a.done && a.type === 'fight') S.resolveAlert(s, a.id);
      const z = N.inspection?.state === 'warning' || N.queue.length > 12 ? 'door' : N.barQueue.length > s.bartenders * 8 ? 'bar' : S.pulseZone(N.energy) === 'chill' ? 'dance' : s.upgrades.vip ? 'vip' : s.upgrades.lounge ? 'lounge' : 'bar';
      if (N.ceo.to !== z) S.moveCeo(s, z); });
    const h = await p.evaluate(() => window.__nyx.hits().find(x => x.type === 'serve')); if (h) await p.mouse.click(h.x, h.y);
    const t = (await st()).tick;
    if (t > 34 && !shot && day >= 5) { shot = true; await snap(`22_night_day${day}`); }
    if (t % 4 === 0) { const ok = await p.$('.dropbtn:not(.cool)'); if (ok) await p.keyboard.press('f'); }
    await p.waitForTimeout(250);
  }
  console.log('day', day, await st());
  if (day === 5) await snap('23_report_day5');
}
await p.click('[data-a=end]'); await p.waitForTimeout(1200);
await snap('24_week_result');
await p.click('[data-a=title]'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await snap('25_help');
const log = await p.evaluate(() => JSON.parse(window.__nyx.exportLog()));
console.log('log sessions', log.sessions.length, 'days', log.sessions.at(-1).days.length, 'totals', JSON.stringify(log.sessions.at(-1).totals));
console.log('errors:', JSON.stringify(errs.slice(0, 10)), errs.length); await b.close();
