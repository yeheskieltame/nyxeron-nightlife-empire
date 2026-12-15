// Devlog 02 evidence: plays the built game in Chromium (desktop + iPad) and saves shots + an AI GIF to game/shots/v03/.
// Usage (from game/): npm run build && npx vite preview --port 4173 & node tools/shots_v03.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
const { chromium, devices } = createRequire(import.meta.url)('../../node_modules/playwright');
const URL = process.env.URL || 'http://localhost:4173/';
const out = new globalThis.URL('../shots/v03/', import.meta.url).pathname;
const errs = [], b = await chromium.launch();
const page = async (opts) => { const c = await b.newContext(opts), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(700); return p; };
const snap = async (p, n) => { await p.waitForTimeout(350); await p.screenshot({ path: out + n + '.png' }); console.log('shot', n); };
const plan = (p, club, dj, promo) => p.evaluate(([club, dj, promo]) => { const n = window.__nyx, S = n.S; n.startClub(11, club, club === 'pier' ? 'Club Empuy' : undefined, club === 'pier' ? '#3dff7a' : undefined); const s = n.st; S.runPromo(s, promo); S.bookTalent(s, dj); S.setStaff(s, 'security', 4); n.render(); }, [club, dj, promo]);

// ---- desktop ----
let p = await page({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
await snap(p, '01_title');
await p.click('[data-a=start]'); await p.click('[data-a=pickclub][data-v=pier]'); await p.fill('#clubname', 'Club Empuy'); await p.click('[data-a=neon][data-v="#3dff7a"]');
await snap(p, '02_club_select_custom');
await plan(p, 'basement', 'mira', 'instagram'); await p.click('.dockbtn[data-v=staff]'); await snap(p, '03_day_staff_security');
await p.keyboard.press('Escape'); await p.click('[data-a=open]');
await p.waitForTimeout(14000); await snap(p, '04_night_groove');
// DROP on the beat: wait until the music clock is right on a kick, then press F
const dropAt = async () => { await p.waitForFunction(() => { const b = window.__nyx.music.beat(); const f = b.pos % 1; return b.on && (f < 0.03 || f > 0.985); }, null, { timeout: 5000, polling: 5 }); await p.keyboard.press('f'); };
await p.waitForFunction(() => { const s = window.__nyx.st; return s.tick - s.night.lastDrop >= 4; }); await dropAt(); await p.waitForTimeout(150);
await p.screenshot({ path: out + '05_drop_perfect.png' }); console.log('drop:', await p.evaluate(() => window.__nyx.st.night.events[0].msg));
// AI view: pause, start a fight far from every guard, press Send security, then resume and record the guard walking there
await p.evaluate(() => { const n = window.__nyx, s = n.st, N = s.night, S = n.S; n.pause(); n.setAi(true);
  const far = g => Math.min(...N.guards.filter(x => x.state !== 'door').map(x => Math.hypot(S.guestSpot(g).x - x.x, S.guestSpot(g).y - x.y)));
  const g = N.guests.filter(x => !x.fighting && x.state === 'dance').sort((a, b) => far(b) - far(a))[0]; g.fighting = true; g.drunk = 90; s.metrics.fights++;
  N.alerts.push({ id: 900, type: 'fight', guestId: g.id, title: 'Fight on the dance floor', detail: 'A guard must reach it within 20 min or Safety and Reputation drop.', timed: true, createdTick: s.tick, expires: s.tick + S.DATA.venue.fightTimer }); n.render(); });
await snap(p, '06_ai_fight_alert');
await p.click('[data-a=resolve][data-v="900"]'); await p.waitForTimeout(900);
console.log('guard states:', await p.evaluate(() => window.__nyx.st.night.guards.map(g => g.state).join(',')));
await snap(p, '07_ai_guard_respond');
await p.click('[data-a=pause]');
const tmp = out + 'gif/'; rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);
for (let i = 0; i < 36; i++) { await p.screenshot({ path: `${tmp}${String(i).padStart(3, '0')}.png`, clip: { x: 240, y: 140, width: 960, height: 600 } }); await p.waitForTimeout(110); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '8', '-i', tmp + '%03d.png', '-vf', 'scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer', out + 'ai_security_fsm.gif']);
rmSync(tmp, { recursive: true });
await p.evaluate(() => { const n = window.__nyx, S = n.S, s = n.st; n.pause(); while (s.phase === 'night') { for (const a of s.night.alerts) if (!a.done) a.type === 'stock' ? S.emergencyRestock(s, a.drink, a.id) : S.resolveAlert(s, a.id); S.tick(s); } n.setAi(false); n.render(); });
await snap(p, '08_report_pulse_security');
await p.context().close();

// ---- tablet (iPad Pro 11, landscape, touch) ----
p = await page({ ...devices['iPad Pro 11 landscape'] });
await p.tap('[data-a=start]'); await p.tap('[data-a=pickclub][data-v=skyline]'); await snap(p, '09_tablet_club_select');
await plan(p, 'skyline', 'mira', 'instagram'); await snap(p, '10_tablet_day');
await p.tap('[data-a=open]'); await p.waitForTimeout(12000);
let tapped = 0;
for (let i = 0; i < 6; i++) { const h = await p.evaluate(() => window.__nyx.hits().find(x => x.type === 'serve')); if (h) { await p.touchscreen.tap(h.x, h.y); tapped++; } await p.waitForTimeout(400); }
console.log('tablet taps on drink bubbles:', tapped, 'served:', await p.evaluate(() => window.__nyx.st.metrics.ceoServed));
await snap(p, '11_tablet_night');
await p.context().close();
console.log('errors:', JSON.stringify(errs)); await b.close();
if (errs.length) process.exit(1);
