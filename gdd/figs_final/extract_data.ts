// Pulls every number the final GDD quotes straight from the game code, so a rebuild stays correct.
// Run by gdd/build_gdd_final.py:  node gdd/figs_final/extract_data.ts <out.json> [weeks=200] [sweepWeeks=100]
import { writeFileSync } from 'node:fs';
import * as S from '../../game/src/sim.ts';
import { STRATEGIES, playWeek } from '../../game/src/bots.ts';
import type { Strategy } from '../../game/src/bots.ts';

const out = process.argv[2], N = +(process.argv[3] || 200), NS = +(process.argv[4] || 100), SEED0 = 1000;
const D = S.DATA;

/** One row per strategy: outcome rates plus the per-week metrics the GDD discusses (stockouts, lost sales, fights). */
function row(st: Strategy, n: number) {
  const r = { victory: 0, survived: 0, defeat: 0, rep: 0, profitNight: 0, stockouts: 0, lostSales: 0, fights: 0, unresolved: 0, groove: 0, upgrades: 0, upgDay: 0, violations: 0, bottles: 0 };
  let upgN = 0;
  for (let i = 0; i < n; i++) {
    let so = 0, ls = 0, fi = 0, un = 0, gr = 0, bo = 0, first = 0;
    const s = playWeek(SEED0 + i, st, w => {
      const R = w.report!; so += R.stockouts; ls += R.lostSales; fi += R.fights; un += R.fightsUnresolved; gr += R.groovePct; bo += R.bottles;
      if (!first && R.upgrades.length) first = w.day;
    });
    r[s.outcome!.type]++; r.rep += s.rep / n; r.violations += s.violations / n;
    r.profitNight += s.history.reduce((a, h) => a + h.profit, 0) / s.history.length / n;
    r.stockouts += so / n; r.lostSales += ls / n; r.fights += fi / n; r.unresolved += un / n; r.groove += gr / s.history.length / n; r.bottles += bo / n;
    r.upgrades += S.UPGRADE_IDS.filter(u => s.upgrades[u]).length / n;
    if (first) { r.upgDay += first; upgN++; }
  }
  r.upgDay = upgN ? r.upgDay / upgN : 0;
  return { ...r, n };
}
function sweep<T extends object, K extends keyof T>(label: string, obj: T, key: K, values: T[K][], strategies: string[]) {
  const keep = obj[key];
  const rows = values.map(v => { obj[key] = v; return { label, value: v, current: v === keep, rows: Object.fromEntries(strategies.map(k => [k, row(STRATEGIES[k], NS)])) }; });
  obj[key] = keep; return rows;
}

const zones = S.ZONE_IDS;
const travel = Object.fromEntries(zones.map(a => [a, Object.fromEntries(zones.map(b => [b, S.travelTicks(a, b)]))]));
const zoneFx = Object.fromEntries(zones.map(z => [z, S.zoneFx(z)]));
// a fresh Monday at each club: the numbers a new player sees on Day 1
const day1 = Object.fromEntries(Object.keys(S.CLUBS).map(c => {
  const s = S.newGame(1, c as S.ClubId);
  return [c, { expected: S.expectedGuests(s), target: S.guestTarget(s), staff: S.recommendedStaff(s), forecast: S.forecastDrinks(s), recommended: S.recommendedOrder(s) }];
}));
S.useClub(S.newGame(1));

const t0 = Date.now();
const balance = Object.fromEntries(Object.keys(STRATEGIES).map(k => [k, row(STRATEGIES[k], N)]));
// sweep values always include the value now in DATA, so the table stays true after any retune
const withCur = (vals: number[], cur: number) => [...new Set([...vals, cur])].sort((a, b) => a - b);
const sweeps = [
  ...sweep('repGain.pivot', D.repGain, 'pivot', withCur([52], D.repGain.pivot), ['smart', 'smart@relaxed', 'noUpgrades']),
  ...sweep('venue.drinksPerGuest', D.venue, 'drinksPerGuest', withCur([4], D.venue.drinksPerGuest), ['smart', 'noZones']),
  ...sweep('venue.fightChance', D.venue, 'fightChance', withCur([0.008], D.venue.fightChance), ['smart', 'smart@relaxed']),
  ...sweep('ceo.barAuto', D.ceo, 'barAuto', withCur([0], D.ceo.barAuto), ['smart']),
  ...sweep('ai.guardSpeed', D.ai, 'guardSpeed', withCur([2.0, 3.5], D.ai.guardSpeed), ['smart']),
];

writeFileSync(out, JSON.stringify({
  generated: new Date().toISOString(), seconds: (Date.now() - t0) / 1000, weeks: N, sweepWeeks: NS, seed0: SEED0,
  DATA: D, WEEK: S.WEEK, CLUBS: S.CLUBS, ZONES: S.ZONES, PATROL: S.PATROL, BPM: S.BPM, UPGRADE_IDS: S.UPGRADE_IDS,
  zoneFx, travel, day1, balance, sweeps,
}, null, 1));
console.log('extract ok', ((Date.now() - t0) / 1000).toFixed(1) + 's');
