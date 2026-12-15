// Plays the built game in Chromium and saves devlog screenshots to game/shots/. Fails on any page error.
// Usage (from game/): npm run build && npx vite preview --port 4173 & node tools/shots.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('../../node_modules/playwright');
const URL = process.env.URL || 'http://localhost:4173/';
const out = new globalThis.URL('../shots/', import.meta.url).pathname;
const errs = [];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const snap = async (n, full = false) => { await p.waitForTimeout(400); await p.screenshot({ path: out + n + '.png', fullPage: full }); console.log('shot', n); };

await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(800);
await snap('01_title');
await p.evaluate(() => window.__nyx.startWeek(7));
await snap('02_office_stock');
await p.click('.dockbtn[data-v=promo]'); await p.click('[data-a=promo][data-v=instagram]');
await snap('03_office_promo');
await p.click('.window .tabs [data-v=talent]'); await p.click('[data-a=book][data-v=mira]');
await snap('04_office_talent');
await p.click('.window .tabs [data-v=stock]'); await p.click('[data-a=fill]'); await snap('02b_office_cart');
await p.click('[data-a=express][data-v="0"]'); await snap('02c_office_standard');
await p.click('[data-a=express][data-v="1"]'); await p.click('[data-a=order]');
await p.click('.window .tabs [data-v=staff]'); await p.click('[data-a=staff][data-k=security][data-v="1"]'); await p.click('[data-a=staff][data-k=bartenders][data-v="1"]');
await snap('05_office_staff');
await p.keyboard.press('Escape'); await p.waitForTimeout(200); await snap('05b_day_hud'); await p.click('[data-a=open]');
// real-time night: wait for the party, then click a few drink bubbles like a player would
await p.waitForTimeout(9000);
let served = 0;
for (let i = 0; i < 8; i++) {
  await p.waitForTimeout(500);
  const h = await p.evaluate(() => { const z = window.__nyx.hits().find(x => x.type === 'serve'); const rc = document.getElementById('world').getBoundingClientRect(); return z && { x: rc.left + z.x, y: rc.top + z.y }; });
  if (h) { await p.mouse.click(h.x, h.y); served = await p.evaluate(() => window.__nyx.st.metrics.ceoServed); }
}
console.log('drinks served by clicking bubbles:', served);
await p.click('[data-a=speed][data-v="3"]');
await p.waitForFunction(() => window.__nyx.st.night.barQueue.length >= 8 || window.__nyx.st.tick > 40, null, { timeout: 60000 });
await p.click('[data-a=speed][data-v="1"]'); await p.waitForTimeout(600);
await snap('06_night_party');
await p.evaluate(() => { const n = window.__nyx, s = n.st; n.pause(); for (let i = 0; i < 70 && s.phase === 'night'; i++) { n.S.tick(s); if (s.night.alerts.some(a => !a.done && a.type !== 'inspection')) break; } n.render(); });
await p.waitForTimeout(1500);
await snap('07_night_alert');
await p.evaluate(() => { const n = window.__nyx, s = n.st; while (s.phase === 'night') { for (const a of s.night.alerts) if (!a.done) { if (a.type === 'stock') n.S.emergencyRestock(s, a.drink, a.id); else n.S.resolveAlert(s, a.id); } n.S.tick(s); } n.render(); });
await snap('08_report', true);
await p.click('[data-a=next]');
await snap('09_day2_office');
// play out the rest of the week with the same plan, then show the result screen
await p.evaluate(() => {
  const n = window.__nyx, S = n.S, s = n.st;
  while (!s.outcome) {
    if (s.phase === 'report') S.nextDay(s);
    S.runPromo(s, 'instagram'); S.bookTalent(s, 'mira');
    if (s.permits.liquorOnPremise.expires <= s.day + 1) S.renewPermit(s, 'liquorOnPremise');
    if (S.expectedGuests(s) > 150 && !S.permitValid(s, 'crowd')) S.renewPermit(s, 'crowd');
    const f = S.forecastDrinks(s), q = {}; for (const d in f) q[d] = Math.max(0, Math.ceil((f[d] * 1.1 - s.stock[d]) / 10) * 10);
    S.orderStock(s, q, !S.plan(s).noExpress); S.openClub(s);
    while (s.phase === 'night') { for (const a of s.night.alerts) if (!a.done) { if (a.type === 'stock') S.emergencyRestock(s, a.drink, a.id); else S.resolveAlert(s, a.id); } S.tick(s); }
  }
  n.render();
});
await snap('10_week_report');
await p.click('[data-a=end]');
await snap('11_week_result');
// defeat path: no permits, no DJ -> inspection fines
await p.evaluate(() => { const n = window.__nyx, S = n.S; n.startWeek(99); const s = n.st; s.violations = 2; s.permits.liquorOnPremise.expires = 0; s.day = 5; S.openClub(s); s.night.inspection = { tick: 10, state: 'pending' }; while (s.phase === 'night') S.tick(s); n.render(); });
await p.click('[data-a=end]').catch(() => {});
await snap('12_defeat');
console.log('errors:', JSON.stringify(errs));
await b.close();
if (errs.length) process.exit(1);
