import * as S from '../src/sim.ts';
import { STRATEGIES, balanceRow } from '../src/bots.ts';
const D = S.DATA as any, n = +(process.argv[2] || 30);
const sets: [string, () => void][] = [
  ['rep40 p62/3.5 l2', () => { D.start.rep = 40; D.repGain.pivot = 62; D.repGain.per = 3.5; D.upgrades.lounge.sat = 2; }],
  ['rep40 p60/4 l2', () => { D.start.rep = 40; D.repGain.pivot = 60; D.repGain.per = 4; D.upgrades.lounge.sat = 2; }],
  ['rep42 p62/3.5 l2', () => { D.start.rep = 42; D.repGain.pivot = 62; D.repGain.per = 3.5; D.upgrades.lounge.sat = 2; }],
];
for (const [name, f] of sets) {
  const keep = JSON.stringify(D); f();
  const row: Record<string, string> = {};
  for (const k of ['smart', 'noUpgrades', 'noZones', 'barOnly', 'smart@relaxed', 'mismatch']) { const r = balanceRow(STRATEGIES[k], n); row[k] = `${r.victory}/${n} rep${r.avgRep}`; }
  console.log(name, JSON.stringify(row));
  const o = JSON.parse(keep); for (const k of ['pulse', 'repGain', 'ceo', 'start']) Object.assign(D[k], o[k]); Object.assign(D.upgrades.lounge, o.upgrades.lounge); Object.assign(D.upgrades.lights, o.upgrades.lights);
}
