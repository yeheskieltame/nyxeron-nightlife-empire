// Plays whole weeks with the in-page bot (no live nights) to compare with the node sim.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('../../node_modules/playwright');
const b = await chromium.launch({ headless: true, args: ['--use-angle=metal'] });
const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
const src = readFileSync(new URL('./capture.mjs', import.meta.url), 'utf8');
const init = src.slice(src.indexOf('await p.addInitScript('), src.indexOf('// ---------- live helpers'));
await eval(`(async () => { ${init} })()`);
await p.goto('http://127.0.0.1:5195/'); await p.waitForTimeout(1500);
for (const seed of [4, 11, 3]) {
  const r = await p.evaluate(seed => { const n = window.__nyx; n.startClub(seed, 'basement', 'Club Empuy', '#ff4fb4', 'standard'); const s = n.state(), reps = [];
    for (;;) { window.__vid.simDay(true); reps.push(s.rep + (s.upgrades.vip ? 'V' : '') ); if (s.outcome) break; n.S.nextDay(s); } return { o: s.outcome.type, reps: reps.join(',') }; }, seed);
  console.log(seed, JSON.stringify(r));
}
await b.close();
