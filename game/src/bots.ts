// Bot players for the playtest (sim.test.ts) and the balance sweep (tools/sweep.ts). Pure sim, no DOM.
import * as S from './sim.ts';
import type { State, ZoneId, UpgradeId } from './sim.ts';

export type Bot = (s: State) => void;
export interface Strategy { day: Bot; night: Bot; club?: S.ClubId; difficulty?: S.Difficulty }

/** Upgrade order the smart bot follows; it keeps a cash cushion so a bad night cannot bankrupt it. */
const BUILD: UpgradeId[] = ['lounge', 'lights', 'vip'];
const buildOne = (s: State, reserve = 9000) => {
  const id = BUILD.find(u => !s.upgrades[u]);
  if (id && s.energy > 0 && s.coin - S.DATA.upgrades[id].cost >= reserve) S.buildUpgrade(s, id);
};
/** Promo + DJ that match (House: Lumo + Mira), permits when needed, staff, stock from the forecast. */
export const smartDay = (upgrades = true): Bot => s => {
  S.runPromo(s, 'instagram'); S.bookTalent(s, 'mira');
  if (s.permits.liquorOnPremise.expires <= s.day + 1) S.renewPermit(s, 'liquorOnPremise');
  if (S.expectedGuests(s) > 150 && !S.permitValid(s, 'crowd')) S.renewPermit(s, 'crowd');
  if (s.energy > 0) S.orderStock(s, S.recommendedOrder(s), !S.plan(s).noExpress); // stock first: an empty bar loses the night
  if (s.energy > 1 && S.WEEK[s.day]?.noExpress) S.orderStock(s, S.recommendedOrder(s, true), false); // Tuesday: Standard for Wednesday
  if (upgrades) buildOne(s);
  S.setStaff(s, 'security', s.upgrades.lounge ? 5 : 4); S.setStaff(s, 'bartenders', 4);
};
/** Same as smart, but promotes a Techno crowd under a House DJ: crowd matching (R4) should punish it. */
export const mismatchDay: Bot = s => { smartDay()(s); if (s.energy > 0) S.runPromo(s, 'x'); };

const handleAlerts = (s: State) => {
  for (const a of s.night!.alerts) if (!a.done) a.type === 'stock' && a.drink ? S.emergencyRestock(s, a.drink, a.id) : S.resolveAlert(s, a.id);
};
const serve3 = (s: State) => { for (const o of s.night!.barQueue.slice(0, 3)) S.serveDrink(s, o.guestId); };
/** A human hits about 70% of drops perfect; never drop into an already hot floor. */
const dropOnBeat = (s: State) => {
  const N = s.night!;
  if (S.pulseZone(N.energy) !== 'hot' && N.energy < 60 && s.tick - N.lastDrop >= S.DATA.pulse.cooldown) S.drop(s, s.tick % 10 < 7 ? 'perfect' : 'good');
};
/** Zone choice, in priority order: inspector -> door, line at the door -> door, bar backed up -> bar,
    cold floor -> dance, premium crowd -> VIP, otherwise lounge if built, else bar. */
export function pickZone(s: State): ZoneId {
  const N = s.night!, barCap = s.bartenders * S.DATA.venue.barPerBartender;
  if (N.inspection?.state === 'warning') return 'door';
  if (N.queue.length > 12) return 'door';
  if (N.barQueue.length > barCap) return 'bar';
  if (S.pulseZone(N.energy) === 'chill' && s.booked) return 'dance';
  if (s.upgrades.vip && N.guests.filter(g => g.seg === 'premium').length >= 12) return 'vip';
  if (s.upgrades.lounge && N.guests.length > 60) return 'lounge';
  return 'bar';
}
const walk = (s: State) => { const z = pickZone(s); if (s.night!.ceo.to !== z) S.moveCeo(s, z); };
export const smartNight: Bot = s => { handleAlerts(s); walk(s); serve3(s); dropOnBeat(s); };
/** Ignores the CEO avatar: stays at the door all night. */
export const noZoneNight: Bot = s => { handleAlerts(s); serve3(s); dropOnBeat(s); };
/** Parks the CEO behind the bar and never moves. */
export const barOnlyNight: Bot = s => { handleAlerts(s); if (s.night!.ceo.to !== 'bar') S.moveCeo(s, 'bar'); serve3(s); dropOnBeat(s); };
/** Spams the DROP button every time it is ready: the pulse should overheat and cause more fights. */
export const spamNight: Bot = s => { smartNight(s); if (s.tick - s.night!.lastDrop >= S.DATA.pulse.cooldown) S.drop(s, 'perfect'); };
export const noDropNight: Bot = s => { handleAlerts(s); walk(s); serve3(s); };
export const idle: Bot = () => {};

export const STRATEGIES: Record<string, Strategy> = {
  smart: { day: smartDay(), night: smartNight },
  noUpgrades: { day: smartDay(false), night: smartNight },
  noZones: { day: smartDay(), night: noZoneNight },
  barOnly: { day: smartDay(), night: barOnlyNight },
  mismatch: { day: mismatchDay, night: smartNight },
  spamDrop: { day: smartDay(), night: spamNight },
  noDrop: { day: smartDay(), night: noDropNight },
  idle: { day: idle, night: idle },
  'idle@relaxed': { day: idle, night: idle, difficulty: 'relaxed' },
  'smart@relaxed': { day: smartDay(), night: smartNight, difficulty: 'relaxed' },
  'smart@pier': { day: smartDay(), night: smartNight, club: 'pier' },
  'smart@skyline': { day: smartDay(), night: smartNight, club: 'skyline' },
};

export function playWeek(seed: number, st: Strategy, each?: (s: State) => void): State {
  const s = S.newGame(seed, st.club || 'basement', undefined, undefined, st.difficulty || 'standard');
  for (;;) {
    st.day(s); S.openClub(s);
    while (s.phase === 'night') { st.night(s); S.tick(s); }
    each?.(s);
    if (s.outcome) break;
    S.nextDay(s);
  }
  S.useClub(S.newGame(1)); // leave the global venue on The Basement
  return s;
}

/** Plays n weeks per strategy and returns one balance row each (the table in BALANCE=1 npm test). */
export function balanceRow(st: Strategy, n = 200, seed0 = 1000) {
  const r = { victory: 0, survived: 0, defeat: 0, avgProfit: 0, avgRep: 0, fights: 0, unresolved: 0, groove: 0, upgrades: 0, upgDay: 0, ceoAuto: 0, bottles: 0, violations: 0 };
  let upgN = 0;
  for (let i = 0; i < n; i++) {
    let fights = 0, unresolved = 0, groove = 0, auto = 0, bottles = 0, first = 0;
    const s = playWeek(seed0 + i, st, w => {
      fights += w.metrics.fights; unresolved += w.metrics.fightsUnresolved; groove += w.report!.groovePct; auto += w.metrics.ceoAuto; bottles += w.report!.bottles;
      if (!first && w.report!.upgrades.length) first = w.day;
    });
    r[s.outcome!.type]++; r.avgRep += s.rep / n; r.violations += s.violations / n;
    r.avgProfit += s.history.reduce((a, h) => a + h.profit, 0) / s.history.length / n;
    r.fights += fights / n; r.unresolved += unresolved / n; r.groove += groove / s.history.length / n;
    r.upgrades += S.UPGRADE_IDS.filter(u => s.upgrades[u]).length / n; r.ceoAuto += auto / n; r.bottles += bottles / n;
    if (first) { r.upgDay += first; upgN++; }
  }
  r.upgDay = upgN ? r.upgDay / upgN : 0;
  for (const k of S.keys(r)) if (!['victory', 'survived', 'defeat'].includes(k)) r[k] = Math.round(r[k] * 10) / 10;
  return r;
}
