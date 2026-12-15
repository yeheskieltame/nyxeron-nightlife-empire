// Run: npm test   (BALANCE=1 npm test prints the bot balance table used in the devlog)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from './sim.ts';
import type { State } from './sim.ts';

import { STRATEGIES, playWeek, balanceRow, smartDay, smartNight } from './bots.ts';

test('a full week ends with an outcome and 7 or fewer reports', () => {
  const s = playWeek(1, STRATEGIES.smart);
  assert.ok(s.outcome);
  assert.ok(s.history.length >= 1 && s.history.length <= 7);
});

test('same seed = same week (deterministic), and a JSON save resumes identically', () => {
  const a = playWeek(42, STRATEGIES.smart), b = playWeek(42, STRATEGIES.smart);
  assert.deepEqual(a.history, b.history);
  const s = S.newGame(7); smartDay()(s); S.openClub(s); for (let i = 0; i < 30; i++) { smartNight(s); S.tick(s); }
  const copy: State = JSON.parse(JSON.stringify(s));
  while (s.phase === 'night') S.tick(s);
  while (copy.phase === 'night') S.tick(copy);
  assert.deepEqual(copy.report, s.report);
});

test('skill matters: strategies compared over 60 weeks each (BALANCE=1: 200 weeks + table)', () => {
  const N = process.env.BALANCE ? 200 : 60, res: Record<string, ReturnType<typeof balanceRow>> = {};
  for (const k of Object.keys(STRATEGIES)) res[k] = balanceRow(STRATEGIES[k], N);
  if (process.env.BALANCE) console.table(res);
  assert.ok(res.smart.victory / N >= 0.5, `smart victory rate too low: ${res.smart.victory}/${N}`);
  assert.ok(res.smart.victory / N <= 0.95, `smart bot should not win every week: ${res.smart.victory}/${N}`);
  assert.ok(res.mismatch.victory < res.smart.victory, 'crowd mismatch should hurt');
  assert.ok(res.idle.victory / N <= 0.05, `idle bot should not win: ${res.idle.victory}/${N}`);
  assert.ok(res.spamDrop.fights > res.smart.fights, 'spamming drops should overheat the floor and cause more fights');
  assert.ok(res.noDrop.groove < res.smart.groove, 'drops on the beat should keep the crowd in the groove longer');
  assert.ok(res.noZones.victory < res.smart.victory, 'walking the CEO to the right zone should beat standing at the door');
  assert.ok(res.noUpgrades.victory < res.smart.victory, 'club upgrades should pay off over the week');
  assert.ok(res.smart.upgrades >= 1 && res.smart.upgDay <= 4, `a decent player affords an upgrade by midweek (got ${res.smart.upgrades} by day ${res.smart.upgDay})`);
  assert.ok(res['smart@relaxed'].victory >= res.smart.victory, 'Relaxed should be at least as easy as Standard');
});

// ---------- Game AI behaviour tests (Devlog 02) ----------
function nightWith(security: number, seed = 5) {
  const s = S.newGame(seed); S.bookTalent(s, 'mira'); S.setStaff(s, 'security', security); S.openClub(s);
  while (s.night!.guests.length < 60) S.tick(s);
  return s;
}
function forceFight(s: State, where: { x: number; y: number }) {
  const N = s.night!, g = N.guests.reduce((a, b) => (Math.hypot(S.guestSpot(b).x - where.x, S.guestSpot(b).y - where.y) < Math.hypot(S.guestSpot(a).x - where.x, S.guestSpot(a).y - where.y) ? b : a));
  g.fighting = true; g.drunk = 90;
  N.alerts.push({ id: 999, type: 'fight', guestId: g.id, title: 'test', detail: '', timed: true, createdTick: s.tick, expires: s.tick + S.DATA.venue.fightTimer });
  return g;
}

test('security FSM: door guard never leaves, patrol guards walk the loop', () => {
  const s = nightWith(3), N = s.night!;
  assert.equal(N.guards[0].state, 'door');
  const before = N.guards.map(g => ({ x: g.x, y: g.y }));
  for (let i = 0; i < 3; i++) { for (const g of N.guests) g.drunk = 0; S.guardsTick(s); }
  assert.deepEqual({ x: N.guards[0].x, y: N.guards[0].y }, before[0]);
  assert.ok(N.guards.slice(1).every((g, i) => g.state === 'patrol' && (g.x !== before[i + 1].x || g.y !== before[i + 1].y)), 'patrol guards should move');
});

test('security FSM: Send security -> nearest guard responds, walks, breaks up the fight, returns', () => {
  const s = nightWith(4), N = s.night!;
  for (const g of N.guests) g.drunk = 0;
  const g = forceFight(s, { x: 9, y: 6 }), at = S.guestSpot(g);
  const nearest = N.guards.filter(x => x.state !== 'door').sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0];
  assert.equal(S.resolveAlert(s, 999).ok, true);
  assert.equal(nearest.state, 'respond'); assert.equal(nearest.target, g.id);
  const states: string[] = [];
  for (let i = 0; i < 6 && !g.fighting === false; i++) { S.guardsTick(s); states.push(nearest.state); }
  assert.equal(g.fighting, false, 'fight should be broken up');
  assert.ok(states.includes('return'), states.join(','));
  assert.equal(N.alerts.find(a => a.id === 999)!.done, true);
  assert.equal(s.metrics.responses, 1);
});

test('security FSM: a patrolling guard detects a fight inside its radius without any order', () => {
  const s = nightWith(2), N = s.night!, gd = N.guards[1];
  for (const g of N.guests) g.drunk = 0;
  const g = forceFight(s, gd);
  assert.ok(Math.hypot(S.guestSpot(g).x - gd.x, S.guestSpot(g).y - gd.y) <= S.DATA.ai.detectRadius + S.DATA.ai.guardSpeed);
  for (let i = 0; i < 4 && g.fighting; i++) S.guardsTick(s);
  assert.equal(g.fighting, false); assert.ok(s.metrics.autoResponses >= 1);
});

test('security FSM: rowdy guest nearby gets calmed down (prevention)', () => {
  const s = nightWith(2), N = s.night!, gd = N.guards[1];
  for (const g of N.guests) g.drunk = 0;
  const g = N.guests.reduce((a, b) => (Math.hypot(S.guestSpot(b).x - gd.x, S.guestSpot(b).y - gd.y) < Math.hypot(S.guestSpot(a).x - gd.x, S.guestSpot(a).y - gd.y) ? b : a));
  g.drunk = 75; assert.equal(S.guestState(g, false), 'rowdy');
  for (let i = 0; i < 4 && s.metrics.calms === 0; i++) S.guardsTick(s);
  assert.equal(s.metrics.calms, 1); assert.ok(g.drunk < S.DATA.ai.rowdyDrunk);
});

test('security FSM: with only the door guard, Send security fails and the fight escalates', () => {
  const s = nightWith(1);
  forceFight(s, { x: 9, y: 6 });
  assert.equal(S.resolveAlert(s, 999).ok, false);
  for (let i = 0; i < S.DATA.venue.fightTimer + 1; i++) S.tick(s);
  assert.equal(s.metrics.fightsUnresolved, 1);
});

test('crowd pulse: matched DJ settles in the groove, no DJ stays chill, drops have a cooldown', () => {
  const a = S.newGame(8); S.runPromo(a, 'instagram'); S.bookTalent(a, 'mira'); S.openClub(a);
  for (let i = 0; i < 30; i++) S.tick(a);
  assert.equal(S.pulseZone(a.night!.energy), 'groove');
  const b = S.newGame(8); S.openClub(b); for (let i = 0; i < 30; i++) S.tick(b);
  assert.equal(S.pulseZone(b.night!.energy), 'chill');
  assert.equal(S.drop(b, 'perfect').ok, false, 'no DJ, no drop');
  const e = a.night!.energy; assert.equal(S.drop(a, 'perfect').ok, true); assert.ok(a.night!.energy > e);
  assert.equal(S.drop(a, 'perfect').ok, false, 'cooldown');
});

test('multi-club: each club has its own capacity, walk-in crowd and custom name', () => {
  const p = S.newGame(1, 'pier', 'Club Empuy', '#00ff99');
  assert.equal(S.DATA.venue.capacity, S.CLUBS.pier.capacity);
  assert.equal(p.club.name, 'Club Empuy'); assert.equal(p.club.neon, '#00ff99');
  assert.ok((S.segmentWeights(p).genz || 0) >= 25);
  S.useClub(S.newGame(1));
  assert.equal(S.DATA.venue.capacity, 190);
});

test('rules: express sold out on Wednesday, liquor license expires Friday, CEO serve sells with tip', () => {
  const s = S.newGame(3);
  s.day = 3; assert.equal(S.orderStock(s, { beer: 10 }, true).ok, false);
  s.day = 5; assert.equal(S.permitValid(s, 'liquorOnPremise'), false);
  s.day = 4; assert.equal(S.permitValid(s, 'liquorOnPremise'), true);
  s.day = 1; S.openClub(s);
  while (!s.night!.barQueue.length && s.phase === 'night') S.tick(s);
  const o = s.night!.barQueue[0], bar0 = s.night!.bar, stock0 = s.stock[o.drink];
  assert.equal(S.serveDrink(s, o.guestId).ok, true);
  const c = S.newGame(4), coin = c.coin; S.bookTalent(c, 'kalu'); assert.equal(S.cancelTalent(c).ok, true);
  assert.equal(c.coin, coin); assert.equal(c.energy, S.DATA.energyPerDay); assert.equal(c.booked, null);
  assert.equal(s.stock[o.drink], stock0 - 1);
  assert.equal(s.night!.bar - bar0, Math.round(S.DATA.drinks[o.drink].price * S.DATA.venue.ceoTip));
});

// ---------- v1.0: CEO presence, upgrades, difficulty ----------
function night(seed = 9, prep?: (s: State) => void) {
  const s = S.newGame(seed); S.runPromo(s, 'instagram'); S.bookTalent(s, 'mira'); prep?.(s); S.openClub(s);
  return s;
}
const until = (s: State, ok: () => boolean, max = 72) => { for (let i = 0; i < max && s.phase === 'night' && !ok(); i++) S.tick(s); };

test('CEO: walking takes ticks by distance, no bonus on the way, locked zones refuse', () => {
  const s = night();
  assert.equal(S.ceoZone(s), 'door');
  assert.equal(S.moveCeo(s, 'vip').ok, false, 'VIP is locked until built');
  assert.equal(S.moveCeo(s, 'bar').ok, true);
  assert.equal(S.ceoZone(s), null, 'walking');
  const t = S.travelTicks('door', 'bar');
  assert.ok(t >= 1);
  for (let i = 0; i < t; i++) S.tick(s);
  assert.equal(S.ceoZone(s), 'bar');
  assert.ok(S.travelTicks('bar', 'lounge') > S.travelTicks('dance', 'lounge'), 'far zones take longer');
  assert.ok(s.metrics.walkTicks >= 1 && s.metrics.zoneMoves === 1);
});

test('CEO at the bar pours drinks by itself; at the door the line moves faster', () => {
  const run = (z: S.ZoneId) => { const s = night(11, x => S.setStaff(x, 'bartenders', 1)); S.moveCeo(s, z); until(s, () => false, 40); return s; };
  const bar = run('bar'), dance = run('dance');
  assert.ok(bar.metrics.ceoAuto > 20, `CEO poured ${bar.metrics.ceoAuto}`);
  assert.equal(dance.metrics.ceoAuto, 0);
  assert.ok(bar.night!.ordersServed > dance.night!.ordersServed, 'the bar serves more drinks with the CEO behind it');
  const rush = (x: State) => { x.day = 7; x.hype = 100; x.rep = 80; }; // Sunday rush: a long line at the door
  const door = night(12, rush), away = night(12, rush);
  S.moveCeo(away, 'bar');
  until(door, () => false, 36); until(away, () => false, 36);
  assert.ok(door.night!.admitted > away.night!.admitted, `door ${door.night!.admitted} vs away ${away.night!.admitted}`);
});

test('CEO on the dance floor: pulse falls slower and DROP hits harder', () => {
  const a = night(13), b = night(13);
  S.moveCeo(a, 'dance'); until(a, () => S.ceoZone(a) === 'dance'); until(b, () => b.tick >= a.tick);
  a.night!.energy = b.night!.energy = 95; S.tick(a); S.tick(b);
  assert.ok(a.night!.energy > b.night!.energy, 'pulse decays slower with the CEO dancing');
  a.night!.energy = b.night!.energy = 40; a.night!.lastDrop = b.night!.lastDrop = -99;
  S.drop(a, 'perfect'); S.drop(b, 'perfect');
  assert.ok(a.night!.energy - 40 > b.night!.energy - 40);
});

test('CEO at the door during an inspection sweeps out underage guests', () => {
  const s = night(14);
  until(s, () => s.night!.guests.length > 40);
  s.night!.guests[3].underage = true; s.night!.guests[7].underage = true;
  s.night!.inspection = { tick: s.tick, state: 'pending' };
  S.tick(s); // inspector arrives, CEO already at the door
  S.tick(s);
  assert.equal(s.night!.guests.filter(g => g.underage).length, 0);
  assert.ok(s.night!.idSweep >= 2);
});

test('upgrades: cost coin + energy, persist all week, change the club', () => {
  const s = S.newGame(15), coin = s.coin, cap = S.capacity(s);
  assert.equal(S.moveCeo(s, 'bar').ok, false, 'no walking during the day');
  assert.equal(S.buildUpgrade(s, 'lounge').ok, true);
  assert.equal(s.coin, coin - S.DATA.upgrades.lounge.cost); assert.equal(s.energy, S.DATA.energyPerDay - 1);
  assert.equal(S.capacity(s), cap + S.DATA.upgrades.lounge.capacity);
  assert.equal(S.buildUpgrade(s, 'lounge').ok, false, 'only once');
  S.buildUpgrade(s, 'vip');
  assert.ok((S.segmentWeights(s).premium || 0) >= S.DATA.upgrades.vip.weight, 'VIP brings premium walk-ins');
  S.openClub(s); while (s.phase === 'night') S.tick(s);
  assert.ok(s.report!.bottles > 0 && s.report!.vip > 0, 'bottle service sells');
  assert.ok(s.report!.profit > -1e9 && !s.report!.explain.some(e => e.includes('NaN')));
  S.nextDay(s);
  assert.deepEqual(s.upgrades, { lounge: true, vip: true, lights: false });
  const poor = S.newGame(16); poor.coin = 100;
  assert.equal(S.buildUpgrade(poor, 'vip').ok, false);
  assert.equal(poor.metrics.invalidActions, 1);
});

test('upgrades: Light Rig raises the pulse and adds hype every morning', () => {
  const a = night(17, x => S.buildUpgrade(x, 'lights')), b = night(17);
  until(a, () => a.tick >= 30); until(b, () => b.tick >= 30);
  assert.ok(a.night!.energy > b.night!.energy);
  const c = S.newGame(18), d = S.newGame(18); S.buildUpgrade(c, 'lights');
  for (const x of [c, d]) { S.openClub(x); while (x.phase === 'night') S.tick(x); S.nextDay(x); }
  assert.ok(c.hype > d.hype);
});

test('difficulty: Relaxed gives more coin, slower fights and announced inspections', () => {
  const r = S.newGame(19, 'basement', undefined, undefined, 'relaxed'), st = S.newGame(19);
  assert.ok(r.coin > st.coin);
  assert.equal(S.fightTimer(r), S.DATA.venue.fightTimer + S.DATA.difficulty.relaxed.fightTimerAdd);
  let announced = 0, surprise = 0;
  for (let i = 0; i < 60; i++) {
    const s = S.newGame(500 + i, 'basement', undefined, undefined, 'relaxed');
    s.day = 4; s.phase = 'report'; S.nextDay(s); // Friday morning roll (liquor license expired: high chance)
    const said = s.inspectTonight; S.openClub(s);
    if (said) announced++; if (!!s.night!.inspection !== said) surprise++;
  }
  assert.ok(announced > 0, 'some inspections are announced');
  assert.equal(surprise, 0, 'Relaxed never inspects without the morning warning');
  assert.equal(st.difficulty, 'standard'); assert.equal(st.version, 4);
});
