// Balance sweep for Devlog 02: change one tuning value at a time, play 200 weeks with the smart bot, print a table.
// Run (from game/): node tools/sweep.ts > ../docs/devlog/data/sweep.txt
import * as S from '../src/sim.ts';

const smartDay = (s: S.State) => {
  S.runPromo(s, 'instagram'); S.bookTalent(s, 'mira');
  if (s.permits.liquorOnPremise.expires <= s.day + 1) S.renewPermit(s, 'liquorOnPremise');
  if (S.expectedGuests(s) > 150 && !S.permitValid(s, 'crowd')) S.renewPermit(s, 'crowd');
  S.setStaff(s, 'security', 4); S.setStaff(s, 'bartenders', 4);
  const f = S.forecastDrinks(s), q: Partial<Record<S.DrinkId, number>> = {};
  for (const d of S.keys(f)) q[d] = Math.max(0, Math.ceil((f[d] * 1.1 - s.stock[d]) / 10) * 10);
  if (s.energy > 0) S.orderStock(s, q, !S.plan(s).noExpress);
};
const smartNight = (s: S.State) => {
  const N = s.night!;
  for (const a of N.alerts) if (!a.done) a.type === 'stock' && a.drink ? S.emergencyRestock(s, a.drink, a.id) : S.resolveAlert(s, a.id);
  for (const o of N.barQueue.slice(0, 3)) S.serveDrink(s, o.guestId);
  if (S.pulseZone(N.energy) !== 'hot' && N.energy < 60 && s.tick - N.lastDrop >= S.DATA.pulse.cooldown) S.drop(s, s.tick % 10 < 7 ? 'perfect' : 'good');
};
function run(label: string) {
  const n = 200; let win = 0, fights = 0, unres = 0, resp = 0, respN = 0, calms = 0, auto = 0, groove = 0, nights = 0;
  for (let i = 0; i < n; i++) {
    const s = S.newGame(1000 + i);
    for (;;) {
      smartDay(s); S.openClub(s);
      while (s.phase === 'night') { smartNight(s); S.tick(s); }
      fights += s.metrics.fights; unres += s.metrics.fightsUnresolved; resp += s.metrics.responseTicks; respN += s.metrics.responses;
      calms += s.metrics.calms; auto += s.metrics.autoResponses; groove += s.report!.groovePct; nights++;
      if (s.outcome) break; S.nextDay(s);
    }
    if (s.outcome!.type === 'victory') win++;
  }
  const r = (x: number) => Math.round(x * 10) / 10;
  return { label, 'win%': r(win / n * 100), 'fights/wk': r(fights / n), 'unresolved/wk': r(unres / n), 'resolved%': r((1 - unres / Math.max(1, fights)) * 100), 'response min': r(resp / Math.max(1, respN) * 5), 'auto%': r(auto / Math.max(1, respN) * 100), 'calms/night': r(calms / nights), 'groove%': r(groove / nights) };
}
function sweep<T extends object, K extends keyof T>(obj: T, key: K, values: T[K][]) {
  const keep = obj[key], rows = values.map(v => { obj[key] = v; return run(`${String(key)} = ${v}`); });
  obj[key] = keep; return rows;
}
const A = S.DATA.ai, V = S.DATA.venue, P = S.DATA.pulse;
console.table([run('final v0.3')]);
console.table(sweep(A, 'guardSpeed', [1.5, 2.0, 2.6, 3.5]));
console.table(sweep(A, 'detectRadius', [0, 2.0, 3.2, 5.0]));
console.table(sweep(V, 'fightTimer', [2, 3, 4, 5]));
console.table(sweep(A, 'rowdyDrunk', [55, 65, 75, 80]));
console.table(sweep(P, 'hotFights', [1, 2.5, 4]));
console.table(sweep(S.DATA.goal, 'rep', [60, 65, 68]));
