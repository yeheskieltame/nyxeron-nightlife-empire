// Captures storyboard screenshots of the prototype (used by GDD §7.2 and the pitch deck).
// Usage: node prototype/tools/shots.js   (needs: npm i -D playwright && npx playwright install chromium)
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const F = path.resolve(ROOT, '..', 'fonts') + '/';
const css = ['400', '500', '600', '700', '800'].map(w => `@font-face{font-family:'Plus Jakarta Sans';font-weight:${w};src:url(file://${F}plus-jakarta-sans-${w}-normal.ttf)}`).join('')
  + ['400', '500', '700'].map(w => `@font-face{font-family:'JetBrains Mono';font-weight:${w};src:url(file://${F}jetbrains-mono-${w}-normal.ttf)}`).join('')
  + `@font-face{font-family:'Anton';src:url(file://${F}anton-400-normal.ttf)}`;
(async () => {
  const out = path.join(ROOT, 'shots');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await p.addStyleTag({ content: css }); await p.waitForTimeout(900);
  const snap = async (n, full) => { await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, n + '.png'), fullPage: !!full }); };
  await snap('01_briefing');
  await p.evaluate(() => window.__nyx.newGame(7));
  await snap('02_office_stock');
  await p.click('[data-a=tab][data-v=promo]'); await p.click('[data-a=promo][data-v=instagram]'); await p.click('[data-a=promo][data-v=influencer]');
  await snap('03_office_promo');
  await p.click('[data-a=tab][data-v=talent]'); await p.click('[data-a=book][data-v=orion]'); await p.waitForTimeout(150);
  await snap('04_office_talent_locked');
  await p.click('[data-a=book][data-v=sol]'); await p.click('[data-a=tab][data-v=stock]');
  await p.fill('#q-whisky', '60'); await p.dispatchEvent('#q-whisky', 'change'); await p.click('[data-a=order]');
  await p.click('[data-a=tab][data-v=permits]');
  await snap('05_office_permits');
  await p.click('[data-a=permit][data-v=liquorOnPremise]'); await p.click('[data-a=tab][data-v=staff]');
  await p.click('[data-a=staff][data-k=security][data-v="1"]'); await p.click('[data-a=staff][data-k=security][data-v="1"]'); await p.click('[data-a=staff][data-k=bartenders][data-v="1"]');
  await snap('06_office_staff');
  await p.click('[data-a=open]'); await p.evaluate(() => window.__nyx.pause());
  await p.evaluate(() => { const n = window.__nyx, s = n.st; for (let i = 0; i < 70 && s.phase === 'night'; i++) { n.S.tick(s); if (s.tick > 26 && s.night.alerts.some(a => !a.done && a.type === 'fight')) break; } n.render(); });
  await p.waitForTimeout(2500); await p.evaluate(() => scrollTo(0, 0));
  await snap('07_night_alert');
  const btn = await p.$('[data-a=resolve]'); if (btn) await btn.click();
  await p.waitForTimeout(800); await p.evaluate(() => scrollTo(0, 0));
  await snap('08_night_resolved');
  await p.evaluate(() => { const n = window.__nyx, s = n.st; while (s.phase === 'night') { for (const a of s.night.alerts) if (!a.done) { if (a.type === 'stock') n.S.emergencyRestock(s, a.drink, a.id); else n.S.resolveAlert(s, a.id); } n.S.tick(s); } s.metrics.endedAt = Date.now(); n.render(); });
  await snap('09_report', true);
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})();
