import { STRATEGIES, balanceRow } from '../src/bots.ts';
const n = +(process.argv[2] || 40), only = process.argv.slice(3);
const res: Record<string, unknown> = {};
for (const k of Object.keys(STRATEGIES)) if (!only.length || only.includes(k)) res[k] = balanceRow(STRATEGIES[k], n);
console.table(res);
