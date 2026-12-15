// Run: npm test   (BALANCE=1 npm test prints the bot balance table used in the devlog)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from './sim.ts';
import type { State, TalentId, ChannelId } from './sim.ts';

type Bot = (s: State) => void;
const smartDay: Bot = s => {
  // promo + DJ that match each other (House: Lumo promo + Mira), permits when needed, stock from the forecast
  S.runPromo(s, 'instagram'); S.bookTalent(s, 'mira' as TalentId);
  if (s.permits.liquorOnPremise.expires <= s.day + 1) S.renewPermit(s, 'liquorOnPremise');
  if (S.expectedGuests(s) > 150 && !S.permitValid(s, 'crowd')) S.renewPermit(s, 'crowd');
  S.setStaff(s, 'security', 4); S.setStaff(s, 'bartenders', 4);
  const f = S.forecastDrinks(s), q: Partial<Record<S.DrinkId, number>> = {};
  for (const d of S.keys(f)) q[d] = Math.max(0, Math.ceil((f[d] * 1.1 - s.stock[d]) / 10) * 10);
  if (s.energy > 0) S.orderStock(s, q, !S.plan(s).noExpress);
};
// Same as smart, but promotes a Techno crowd under a House DJ: crowd matching (R4) should punish it.
const mismatchDay: Bot = s => { smartDay(s); if (s.energy > 0) S.runPromo(s, 'x' as ChannelId); };
const smartNight: Bot = s => {
  const N = s.night!;
  for (const a of N.alerts) if (!a.done) a.type === 'stock' && a.drink ? S.emergencyRestock(s, a.drink, a.id) : S.resolveAlert(s, a.id);
  for (const o of N.barQueue.slice(0, 3)) S.serveDrink(s, o.guestId);
  // drop on the beat only while the floor is not already hot (a human hits ~70% perfect)
  if (S.pulseZone(N.energy) !== 'hot' && N.energy < 60 && s.tick - N.lastDrop >= S.DATA.pulse.cooldown) S.drop(s, s.tick % 10 < 7 ? 'perfect' : 'good');
};
// Spams the DROP button every time it is ready: the pulse should overheat and cause more fights.
const spamNight: Bot = s => { smartNight(s); if (s.tick - s.night!.lastDrop >= S.DATA.pulse.cooldown) S.drop(s, 'perfect'); };
const idle: Bot = () => {};

function playWeek(seed: number, day: Bot, night: Bot, club: S.ClubId = 'basement'): State {
  const s = S.newGame(seed, club);
  for (;;) {
    day(s); S.openClub(s);
    while (s.phase === 'night') { night(s); S.tick(s); }
    if (s.outcome) return s;
    S.nextDay(s);
  }
}

test('a full week ends with an outcome and 7 or fewer reports', () => {
  const s = playWeek(1, smartDay, smartNight);
  assert.ok(s.outcome);
  assert.ok(s.history.length >= 1 && s.history.length <= 7);
});

test('same seed = same week (deterministic), and a JSON save resumes identically', () => {
  const a = playWeek(42, smartDay, smartNight), b = playWeek(42, smartDay, smartNight);
  assert.deepEqual(a.history, b.history);
  const s = S.newGame(7); smartDay(s); S.openClub(s); for (let i = 0; i < 30; i++) S.tick(s);
  const copy: State = JSON.parse(JSON.stringify(s));
  while (s.phase === 'night') S.tick(s);
  while (copy.phase === 'night') S.tick(copy);
  assert.deepEqual(copy.report, s.report);
});

test('skill matters: smart bot wins far more often than an idle bot', () => {
  const N = 200, row = () => ({ victory: 0, survived: 0, defeat: 0, avgProfit: 0, avgRep: 0, fights: 0, unresolved: 0, calms: 0, response: 0, groove: 0 });
  const res = { smart: row(), mismatch: row(), spamDrop: row(), noDrop: row(), idle: row(), 'smart@pier': row(), 'smart@skyline': row() };
  const noDrop: Bot = s => { const N = s.night!; for (const a of N.alerts) if (!a.done) a.type === 'stock' && a.drink ? S.emergencyRestock(s, a.drink, a.id) : S.resolveAlert(s, a.id); for (const o of N.barQueue.slice(0, 3)) S.serveDrink(s, o.guestId); };
  const bots: Record<keyof typeof res, [Bot, Bot, S.ClubId?]> = { smart: [smartDay, smartNight], mismatch: [mismatchDay, smartNight], spamDrop: [smartDay, spamNight], noDrop: [smartDay, noDrop], idle: [idle, idle], 'smart@pier': [smartDay, smartNight, 'pier'], 'smart@skyline': [smartDay, smartNight, 'skyline'] };
  for (const k of S.keys(res)) for (let i = 0; i < N; i++) {
    const [d, n, club] = bots[k], r = res[k];
    let fights = 0, unresolved = 0, calms = 0, resp = 0, respN = 0, groove = 0;
    const s = S.newGame(1000 + i, club || 'basement');
    for (;;) {
      d(s); S.openClub(s);
      while (s.phase === 'night') { n(s); S.tick(s); }
      fights += s.metrics.fights; unresolved += s.metrics.fightsUnresolved; calms += s.metrics.calms; resp += s.metrics.responseTicks; respN += s.metrics.responses; groove += s.report!.groovePct;
      if (s.outcome) break; S.nextDay(s);
    }
    r[s.outcome!.type]++; r.avgRep += s.rep / N;
    r.avgProfit += s.history.reduce((a, h) => a + h.profit, 0) / s.history.length / N;
    r.fights += fights / N; r.unresolved += unresolved / N; r.calms += calms / N; r.response += (respN ? resp / respN * 5 : 0) / N; r.groove += groove / s.history.length / N;
  }
  for (const r of Object.values(res)) for (const k of S.keys(r)) if (!['victory', 'survived', 'defeat'].includes(k)) r[k] = Math.round(r[k] * 10) / 10;
  S.useClub(S.newGame(1)); // back to The Basement for the other tests
  if (process.env.BALANCE) console.table(res);
  assert.ok(res.smart.victory / N >= 0.5, `smart victory rate too low: ${res.smart.victory}/${N}`);
  assert.ok(res.mismatch.victory < res.smart.victory, 'crowd mismatch should hurt');
  assert.ok(res.idle.victory / N <= 0.05, `idle bot should not win: ${res.idle.victory}/${N}`);
  assert.ok(res.smart.victory / N <= 0.95, `smart bot should not win every week: ${res.smart.victory}/${N}`);
  assert.ok(res.spamDrop.fights > res.smart.fights, 'spamming drops should overheat the floor and cause more fights');
  assert.ok(res.noDrop.groove < res.smart.groove, 'drops on the beat should keep the crowd in the groove longer');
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
