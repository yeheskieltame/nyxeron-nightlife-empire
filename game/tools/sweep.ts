// Balance sweep: change one tuning value at a time, play n weeks per strategy, print a table.
// Run (from game/): node tools/sweep.ts [weeks=100] > ../docs/devlog/data/sweep_v10.txt
// v1.0 adds sweeps for the CEO zone effects (DATA.ceo), upgrade prices and the rep gain curve.
import * as S from '../src/sim.ts';
import { STRATEGIES, balanceRow } from '../src/bots.ts';

const n = +(process.argv[2] || 100);
const COLS = ['smart', 'noZones', 'noUpgrades', 'smart@relaxed'];
function run(label: string) {
  const row: Record<string, string | number> = { label };
  for (const k of COLS) { const r = balanceRow(STRATEGIES[k], n); row[`${k} win%`] = Math.round(r.victory / n * 100); if (k === 'smart') { row['smart rep'] = r.avgRep; row['smart upgrades'] = r.upgrades; row['smart fights'] = r.fights; } }
  return row;
}
function sweep<T extends object, K extends keyof T>(name: string, obj: T, key: K, values: T[K][]) {
  const keep = obj[key], rows = values.map(v => { obj[key] = v; return run(`${name}.${String(key)} = ${v}`); });
  obj[key] = keep; return rows;
}
const D = S.DATA;
console.table([run('final v1.0')]);
console.table(Object.fromEntries(Object.entries(STRATEGIES).map(([k, st]) => [k, balanceRow(st, n)])));
console.table(sweep('ceo', D.ceo, 'barAuto', [0, 2, 4, 6]));
console.table(sweep('ceo', D.ceo, 'danceDrop', [1, 1.5, 2]));
console.table(sweep('ceo', D.ceo, 'loungeSat', [0, 1.5, 3]));
console.table(sweep('lounge', D.upgrades.lounge, 'cost', [8000, 12000, 16000]));
console.table(sweep('vip', D.upgrades.vip, 'bottleChance', [0.002, 0.004, 0.008]));
console.table(sweep('repGain', D.repGain, 'pivot', [52, 60, 64]));
console.table(sweep('ai', D.ai, 'guardSpeed', [2.0, 2.6, 3.5]));
