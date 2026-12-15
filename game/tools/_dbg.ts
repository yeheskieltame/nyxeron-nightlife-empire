import { STRATEGIES, playWeek } from '../src/bots.ts';
const byDay = [0, 0, 0, 0, 0, 0, 0, 0];
for (let i = 0; i < 20; i++) playWeek(2000 + i, STRATEGIES.smart, s => { byDay[s.day] += s.report!.lostSales / 20; });
console.log(byDay.map(Math.round));
