// Smart bot weeks on Standard (Basement): outcome and the day each club upgrade gets built.
import * as S from '../../game/src/sim.ts';
import { smartDay, smartNight } from '../../game/src/bots.ts';
for (let seed = 1; seed <= 15; seed++) {
  const s = S.newGame(seed, 'basement', 'Club Empuy', undefined, 'standard'); const built: string[] = [];
  for (;;) {
    const before = S.UPGRADE_IDS.filter(u => s.upgrades[u]).length;
    smartDay()(s);
    for (const u of S.UPGRADE_IDS) if (s.upgrades[u] && !built.some(b => b.startsWith(u))) built.push(`${u}@d${s.day}`);
    S.openClub(s); while (s.phase === 'night') { smartNight(s); S.tick(s); }
    if (s.outcome) break; S.nextDay(s);
  }
  console.log(seed, s.outcome!.type, 'rep', s.rep, 'viol', s.violations, built.join(' '), 'reps', s.history.map(h => h.rep ?? '').join(','));
}
