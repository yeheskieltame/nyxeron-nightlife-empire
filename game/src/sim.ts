/* NYXERON v1.0: simulation core.
   Week 1 Challenge (GDD 6.4) at one of three clubs: 7 days, each = Day (office) -> Night (real time) -> Report.
   Game AI lives here too (Devlog 02): Guest FSM, Security FSM (patrol / detect / respond / calm / return), Crowd Pulse.
   v1.0 adds CEO presence (the player's avatar stands in one zone at a time, each zone changes the night),
   club upgrades (Lounge, VIP Room, Light Rig) and two difficulties.
   Pure logic, no DOM, deterministic per seed (RNG state lives in the state, so saves resume identically). */
import { DEFAULT_LOOK } from './look.ts';
import type { CharLook, ZoneId, Upgrades } from './look.ts';
export type { CharLook, ZoneId, Upgrades };
export type UpgradeId = keyof Upgrades;
export type Difficulty = 'relaxed' | 'standard';

export type DrinkId = 'beer' | 'vodka' | 'whisky' | 'cocktail' | 'soft';
export type SegId = 'locals' | 'genz' | 'urban' | 'community' | 'premium';
export type ChannelId = 'instagram' | 'tiktok' | 'x' | 'posters' | 'influencer';
export type TalentId = 'kalu' | 'mira' | 'rhea' | 'orion';
export type PermitId = 'business' | 'liquorOnPremise' | 'crowd';
export type Genre = 'Hip-hop' | 'House' | 'EDM' | 'Techno';
export type ClubId = 'basement' | 'pier' | 'skyline';
export type GuestState = 'dance' | 'bar' | 'lounge' | 'rowdy' | 'fight';
export type GuardState = 'door' | 'patrol' | 'respond' | 'calm' | 'return';
export type DropQuality = 'perfect' | 'good' | 'miss';
type Kind = 'info' | 'good' | 'bad' | 'warn';

const drinks: Record<DrinkId, { name: string; cost: number; price: number; drunk: number }> = {
  beer: { name: 'Beer', cost: 12, price: 50, drunk: 9 },
  vodka: { name: 'Vodka Mix', cost: 18, price: 80, drunk: 15 },
  whisky: { name: 'Whisky', cost: 28, price: 110, drunk: 14 }, // GDD 9.2 #5: 17 -> 14
  cocktail: { name: 'Cocktail', cost: 18, price: 85, drunk: 13 },
  soft: { name: 'Soft Drink', cost: 5, price: 25, drunk: 0 },
};
const segments: Record<SegId, { name: string; genre: Genre; pref: Record<DrinkId, number> }> = {
  locals: { name: 'Locals', genre: 'Hip-hop', pref: { beer: .45, soft: .25, vodka: .15, cocktail: .15, whisky: 0 } },
  genz: { name: 'Gen-Z', genre: 'EDM', pref: { beer: .30, vodka: .35, cocktail: .20, soft: .15, whisky: 0 } },
  urban: { name: 'Urban 25+', genre: 'House', pref: { cocktail: .35, whisky: .25, beer: .25, vodka: .10, soft: .05 } },
  community: { name: 'Community', genre: 'Techno', pref: { beer: .50, vodka: .20, soft: .20, cocktail: .10, whisky: 0 } },
  premium: { name: 'Premium', genre: 'House', pref: { whisky: .45, cocktail: .35, vodka: .10, beer: .10, soft: 0 } },
};
const channels: Record<ChannelId, { name: string; cost: number; hype: number; seg: SegId; weight: number }> = {
  instagram: { name: 'Lumo', cost: 1500, hype: 10, seg: 'urban', weight: 30 }, // v0.4: fictional names, no real brands
  tiktok: { name: 'Reelr', cost: 2000, hype: 14, seg: 'genz', weight: 35 },
  x: { name: 'Buzzline', cost: 800, hype: 6, seg: 'community', weight: 20 },
  posters: { name: 'Posters', cost: 500, hype: 4, seg: 'locals', weight: 15 },
  influencer: { name: 'Influencer', cost: 5000, hype: 25, seg: 'premium', weight: 30 },
};
const talent: Record<TalentId, { name: string; genre: Genre; fee: number; fan: number; minLevel: number }> = {
  kalu: { name: 'DJ Kalu', genre: 'Hip-hop', fee: 4000, fan: 55, minLevel: 3 },
  mira: { name: 'DJ Mira', genre: 'House', fee: 5000, fan: 60, minLevel: 4 },
  rhea: { name: 'DJ Rhea', genre: 'EDM', fee: 6000, fan: 70, minLevel: 4 },
  orion: { name: 'DJ Orion', genre: 'Techno', fee: 9000, fan: 92, minLevel: 5 },
};
/** Track tempo per genre. The synth plays at this BPM and the Crowd Pulse leans toward faster music. */
export const BPM: Record<Genre, number> = { 'Hip-hop': 90, House: 124, EDM: 128, Techno: 130 }; // v1.0: tempos of the real CC0/CC-BY tracks in audio.ts
/** Multi-club (revisi Pak Dida): each location has its own size, rent, walk-in crowd and sign style. */
export const CLUBS: Record<ClubId, { name: string; area: string; blurb: string; capacity: number; baseDemand: number; cover: number; rent: number; local: SegId; neon: string; sign: 'neon' | 'wave' | 'marquee' }> = {
  basement: { name: 'The Basement', area: 'Old Town', blurb: 'Brick cellar under a noodle shop. Cheap rent, loyal locals who love hip-hop.', capacity: 190, baseDemand: 150, cover: 75, rent: 2500, local: 'locals', neon: '#ff4fb4', sign: 'neon' },
  pier: { name: 'Neon Pier', area: 'Harbor District', blurb: 'Old warehouse on the water. Big room, Gen-Z walk-ins who want EDM.', capacity: 230, baseDemand: 165, cover: 70, rent: 3400, local: 'genz', neon: '#35e0ff', sign: 'wave' },
  skyline: { name: 'Skyline 88', area: 'CBD Rooftop', blurb: 'Rooftop lounge on floor 88. Small, pricey, Urban 25+ who want house.', capacity: 160, baseDemand: 135, cover: 110, rent: 4000, local: 'urban', neon: '#ffc94a', sign: 'marquee' },
};
const permits: Record<PermitId, { name: string; cost: number }> = {
  business: { name: 'Business License', cost: 3000 },
  liquorOnPremise: { name: 'Liquor License (On-Premise)', cost: 5000 },
  crowd: { name: 'Crowd Permit (150+ guests)', cost: 4000 },
};

export const DATA = {
  drinks, segments, channels, talent, permits,
  venue: {
    name: 'The Basement', level: 4, capacity: 190, baseDemand: 150, cover: 75, permitDays: 30,
    rent: 2500, securityWage: 400, bartenderWage: 300, barPerBartender: 8,
    taxRate: 0.40, ticks: 72, tickMinutes: 5, startHour: 22,
    maxSecurity: 8, maxBartenders: 6, crowdPermitThreshold: 150,
    fine: 5000, liquorFine: 15000, // GDD 9.2 #2: liquor violations cost more
    inspectionBase: 0.15, inspectionExpired: 0.45, // 60% when the liquor license is dead
    barPatience: 3, ceoServesPerTick: 3, ceoTip: 1.15, drinksPerGuest: 5.5, // v1.0: measured 5.5 drinks per guest in bot weeks (was 4: stock ran out every night)
    fightChance: 0.010, fightTimer: 4, // Devlog 02 tuning: 3 -> 4 ticks, guards now have to walk there. v1.0: 0.008 -> 0.010 (Standard was too easy; Relaxed scales it by 0.6)
  },
  /** Security FSM tuning (Devlog 02). Distances in floor tiles, speed in tiles per 5-minute tick. */
  ai: { guardSpeed: 2.6, detectRadius: 3.2, rowdyDrunk: 65, fightDrunk: 80, calmDrunk: 30, reach: 0.7 },
  /** Crowd Pulse tuning (Devlog 02): energy 0..100, heart BPM = 70 + energy * 0.9. */
  pulse: { follow: 0.15, base: 25, match: 45, noDj: 15, chill: 40, hot: 76, /* v1.0: was 72; a matched EDM crowd (target 73) sat in 'hot' all night */ cooldown: 4, fanSat: 1.0, offSat: -0.5, noDjSat: -0.8, perfect: 16, good: 9, miss: -6, hotFights: 2.5, grooveSat: 0.25, chillSat: -0.4, hotSat: -0.2 },
  supplier: { safety: 1.15, expressMult: 1.4, emergencyMult: 2.0, emergencyQty: 40, emergencyDelay: 2 },
  energyPerDay: 5,
  start: { coin: 30000, rep: 40, hype: 25, safety: 80 },
  goal: { rep: 65, violations: 0 },
  /** Night rep gain when avg satisfaction >= 70: round((sat - pivot) / per), capped. v0.5 was pivot 52, per 6 (planners found Standard too easy). */
  repGain: { pivot: 62, per: 4, max: 8 },
  /** v1.0 CEO presence: where the player stands at night. One zone at a time; walking between zones takes ticks. */
  ceo: {
    speed: 5, start: 'door' as ZoneId,  // floor tiles per 5-min tick; the night starts at the door
    barAuto: 4,                          // Bar: the CEO pours 4 orders per tick by itself (+15% tip each)
    doorAdmit: 6, doorPatience: 3,       // Door: +6 guests through per tick, the line waits 3 ticks longer, every ID checked
    danceDecay: 0.5, danceDrop: 1.5, danceSat: 0.6, // Dance floor: pulse falls at half speed, DROP x1.5, fans +0.6 sat/tick
    loungeSat: 2.5, loungeSpend: 1.3,    // Lounge: seated guests +2.5 sat/tick and order 30% more
    vipSat: 2.5, vipBottle: 2.5,         // VIP: premium guests +2.5 sat/tick, bottle service x2.5
  },
  /** Door guard rushes when the line is long: some fake IDs slip through unless the CEO stands at the door. */
  door: { rushQueue: 15, rushCatch: 0.75 },
  /** v1.0 club upgrades: bought in the day (Coin + 1 energy), kept all week. best = the day the brief suggests it. */
  upgrades: {
    lounge: { name: 'Lounge', cost: 12000, best: 3, capacity: 30, sat: 2.0, blurb: 'Sofas and low tables along the wall.' },
    lights: { name: 'Light Rig', cost: 9000, best: 4, pulse: 5, drop: 1.25, hype: 4, blurb: 'Moving heads and lasers over the floor.' },
    vip: { name: 'VIP Room', cost: 15000, best: 5, weight: 15, bottleChance: 0.004, bottlePrice: 450, bottleCost: 110, blurb: 'Roped booth with bottle service.' },
  },
  difficulty: {
    relaxed: { name: 'Relaxed', coin: 40000, fightMult: 0.6, fightTimerAdd: 2, inspectWarn: 6, announce: true, missCooldown: 1, wideBeat: true, blurb: 'More coin, slower fights, inspectors announced in the morning.' },
    standard: { name: 'Standard', coin: 30000, fightMult: 1, fightTimerAdd: 0, inspectWarn: 3, announce: false, missCooldown: 2, wideBeat: false, blurb: 'The intended challenge. Surprise inspections.' },
  },
};
export const UPGRADE_IDS: UpgradeId[] = ['lounge', 'lights', 'vip'];
/** Zone anchors on the sim floor grid (tiles, same grid as PATROL). */
export const ZONES: Record<ZoneId, { name: string; key: string; x: number; y: number; needs?: UpgradeId }> = {
  door: { name: 'Door', key: 'Z', x: 9.1, y: 12.9 },
  bar: { name: 'Bar', key: 'X', x: 2, y: 10.5 },
  dance: { name: 'Dance floor', key: 'C', x: 9, y: 6 },
  lounge: { name: 'Lounge', key: 'V', x: 15.9, y: 6, needs: 'lounge' },
  vip: { name: 'VIP', key: 'B', x: 15.9, y: 11.2, needs: 'vip' },
};
export const ZONE_IDS = Object.keys(ZONES) as ZoneId[];
/** One short line per zone for the HUD, built from the numbers above so tuning and text never disagree. */
export function zoneFx(z: ZoneId): string {
  const C = DATA.ceo;
  return {
    door: `+${C.doorAdmit} entry per 5 min, every ID checked`,
    bar: `You pour ${C.barAuto} drinks per 5 min (+tip)`,
    dance: `Pulse holds, DROP ×${C.danceDrop}`,
    lounge: `Seated guests happier, order +${Math.round((C.loungeSpend - 1) * 100)}%`,
    vip: `Premium guests happier, bottles ×${C.vipBottle}`,
  }[z];
}
export const travelTicks = (a: ZoneId, b: ZoneId) => a === b ? 0 : Math.max(1, Math.round(Math.hypot(ZONES[a].x - ZONES[b].x, ZONES[a].y - ZONES[b].y) / DATA.ceo.speed));

// GDD 6.4 challenge flow: introduce -> practice -> escalate -> climax.
export interface DayPlan {
  weekday: string; bonus: number; stage: string; title: string; brief: string;
  noInspection?: boolean; forceFight?: boolean; noExpress?: boolean; rivalHype?: number; extraInspection?: number;
}
export const WEEK: DayPlan[] = [
  { weekday: 'Monday', bonus: .85, stage: 'Introduce', title: 'Opening Night', brief: 'Book your first DJ and match the crowd. No inspectors tonight.', noInspection: true },
  { weekday: 'Tuesday', bonus: .9, stage: 'Introduce', title: 'Rowdy Tuesday', brief: 'A fight WILL break out: keep guards on the floor. Express is sold out Wednesday, so order Standard today. Club tab: build the Lounge for +30 guests.', forceFight: true },
  { weekday: 'Wednesday', bonus: 1.15, stage: 'Practice', title: 'Midweek Rush', brief: '+15% guests and Express is sold out. A Lounge adds 30 spots for the rush.', noExpress: true },
  { weekday: 'Thursday', bonus: 1.0, stage: 'Practice', title: 'Paperwork Day', brief: 'Tonight is the liquor license’s last valid night. Renew it today or tomorrow before doors open.' },
  { weekday: 'Friday', bonus: 1.3, stage: 'Escalate', title: 'Friday Heat', brief: '+30% guests and inspectors are likely. Check the liquor license before you open.' },
  { weekday: 'Saturday', bonus: 1.3, stage: 'Escalate', title: 'Rival Move', brief: 'Rival club Obsidian ran a huge promo (Hype −15). A Light Rig or VIP Room wins the crowd back.', rivalHype: 15 },
  { weekday: 'Sunday', bonus: 1.6, stage: 'Climax', title: 'Finale: Closing Party', brief: '180+ guests: a crowd permit is required. Finish with Rep 65+ and zero strikes.', extraInspection: 0.3 },
];

export interface Guest {
  id: number; seg: SegId; sat: number; drunk: number; drinkMult: number; stay: number; inside: number;
  underage: boolean; waited: number; fighting?: boolean; state?: GuestState;
}
/** One security guard. Guard 0 stays at the door (ID checks); the rest run the FSM in guardsTick(). */
export interface Guard { id: number; state: GuardState; x: number; y: number; wp: number; target: number | null; since: number }
export interface BarOrder { guestId: number; drink: DrinkId; waited: number }
export interface Sale { guestId: number; drink: DrinkId; amount: number; by: 'bar' | 'ceo'; tick: number }
export interface Alert {
  id: number; type: 'queue' | 'stock' | 'fight' | 'inspection'; title: string; detail: string; timed: boolean;
  createdTick: number; expires?: number; drink?: DrinkId; guestId?: number; done?: boolean; missed?: boolean;
}
export interface FeedEvent { time: string; msg: string; kind: Kind }
export interface Night {
  demand: number; segW: Partial<Record<SegId, number>>; arrivalCurve: number[];
  guests: Guest[]; queue: Guest[]; barQueue: BarOrder[]; sales: Sale[]; deliveries: { drink: DrinkId; qty: number; tick: number }[];
  nextId: number; admitted: number; rejectedUnderage: number; peakInside: number; leftUnhappy: number;
  cover: number; bar: number; emergency: number; fines: number; cogs: number; ordersServed: number; barWalkouts: number;
  alerts: Alert[]; nextAlert: number; lowStockFlag: Partial<Record<DrinkId, boolean>>; outFlag: Partial<Record<DrinkId, boolean>>;
  startStock: Record<DrinkId, number>; openedWithLiquor: boolean;
  happyHourUntil: number; closedDoorUntil: number; events: FeedEvent[];
  inspection: { tick: number; state: 'pending' | 'warning' | 'done'; checkAt?: number; issues?: string[] } | null;
  ceoServesThisTick: number; satSum: number; satN: number;
  guards: Guard[]; energy: number; lastDrop: number; pulseSum: number; grooveTicks: number; hotTicks: number;
  /** CEO avatar: zone = where the CEO stands (null while walking to `to`, arriving at tick `arrive`). */
  ceo: { zone: ZoneId | null; to: ZoneId; arrive: number };
  vip: number; bottles: number; idSweep: number;
}
export interface Objective { id: string; text: string; done: boolean }
export interface Report {
  day: number; guests: number; guestTarget: number; peakInside: number; rejectedUnderage: number; leftUnhappy: number;
  avgSat: number; cover: number; bar: number; gross: number; tax: number; wages: number; rent: number; fines: number;
  emergency: number; cogs: number; permitShare: number; spend: Spend; profit: number; repDelta: number; rep: number;
  violations: number; inspection: string[] | null; stockouts: number; lostSales: number; fights: number;
  fightsUnresolved: number; ordersServed: number; barWalkouts: number; ceoServed: number;
  objectives: Objective[]; objectivesDone: number; dj: TalentId | null; promos: ChannelId[]; explain: string[];
  avgPulse: number; groovePct: number; calms: number; avgResponse: number;
  vip: number; bottles: number; ceoAuto: number; zoneTicks: Record<ZoneId, number>; walkTicks: number;
  drops: { perfect: number; good: number; miss: number }; upgrades: UpgradeId[]; built: UpgradeId[];
}
export interface Spend { stock: number; premium: number; talent: number; promo: number; permits: number; upgrades: number }
export interface Metrics {
  invalidActions: number; alertsTotal: number; alertsResolved: number; alertsMissed: number;
  stockouts: number; lostSales: number; fights: number; fightsUnresolved: number;
  ceoCallUsed: string | null; ceoServed: number; helpOpens: number;
  calms: number; autoResponses: number; responses: number; responseTicks: number; drops: number; perfectDrops: number;
  goodDrops: number; missDrops: number; ceoAuto: number; zoneTicks: Record<ZoneId, number>; walkTicks: number; zoneMoves: number;
  stockUnits: number; built: UpgradeId[];
}
export interface Outcome { type: 'victory' | 'survived' | 'defeat'; title: string; reason: string }
export interface State {
  version: 4; seed: number; club: { id: ClubId; name: string; neon: string }; rs: number; day: number; tick: number;
  difficulty: Difficulty; look: CharLook; upgrades: Upgrades;
  /** Relaxed only: rolled each morning so inspections never come unannounced. */
  inspectTonight: boolean;
  phase: 'day' | 'night' | 'report';
  coin: number; rep: number; hype: number; safety: number; energy: number; violations: number; negDays: number;
  stock: Record<DrinkId, number>; incoming: { drink: DrinkId; qty: number; day: number }[];
  permits: Record<PermitId, { expires: number }>; // valid while expires > day; 0 = never owned
  security: number; bartenders: number; booked: TalentId | null; promos: ChannelId[];
  spend: Spend; log: string[]; night: Night | null; report: Report | null;
  history: { day: number; profit: number; rep: number; guests: number; sat: number }[];
  metrics: Metrics; outcome: Outcome | null;
}
export interface Result { ok: boolean; msg: string }

// ---------- helpers ----------
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const keys = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];

/** mulberry32 with its state stored on s, so a saved game continues the same random sequence. */
function rand(s: State): number {
  const a = (s.rs + 0x6D2B79F5) | 0; s.rs = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function pickWeighted<K extends string>(s: State, w: Partial<Record<K, number>>): K {
  const ks = Object.keys(w) as K[];
  let total = 0; for (const k of ks) total += w[k] || 0;
  let x = rand(s) * total;
  for (const k of ks) { x -= w[k] || 0; if (x <= 0) return k; }
  return ks[0];
}
const zeroSpend = (): Spend => ({ stock: 0, premium: 0, talent: 0, promo: 0, permits: 0, upgrades: 0 });
const zeroZones = (): Record<ZoneId, number> => ({ door: 0, bar: 0, dance: 0, lounge: 0, vip: 0 });
const freshMetrics = (): Metrics => ({ invalidActions: 0, alertsTotal: 0, alertsResolved: 0, alertsMissed: 0, stockouts: 0, lostSales: 0, fights: 0, fightsUnresolved: 0, ceoCallUsed: null, ceoServed: 0, helpOpens: 0, calms: 0, autoResponses: 0, responses: 0, responseTicks: 0, drops: 0, perfectDrops: 0,
  goodDrops: 0, missDrops: 0, ceoAuto: 0, zoneTicks: zeroZones(), walkTicks: 0, zoneMoves: 0, stockUnits: 0, built: [] });
export const diffOf = (s: State) => DATA.difficulty[s.difficulty];
/** Club capacity including the Lounge upgrade. */
export const capacity = (s: State) => DATA.venue.capacity + (s.upgrades.lounge ? DATA.upgrades.lounge.capacity : 0);
export const fightTimer = (s: State) => DATA.venue.fightTimer + diffOf(s).fightTimerAdd;
/** Where the CEO stands right now (null = walking). */
export const ceoZone = (s: State): ZoneId | null => s.night ? s.night.ceo.zone : null;

export const plan = (s: State) => WEEK[s.day - 1];
export const permitValid = (s: State, id: PermitId) => s.permits[id].expires > s.day;
export function permitNote(s: State, id: PermitId): string {
  const e = s.permits[id].expires;
  if (e === 0) return 'Not owned';
  if (e <= s.day) return 'Expired'; // valid while expires > day (v1.0 fix: v0.5 said "Expires today" for a dead license)
  if (e === s.day + 1) return 'Last night: expires tomorrow';
  return `Valid until Day ${e}`;
}
export const securityWages = (n: number) => Math.max(0, n - 1) * DATA.venue.securityWage; // GDD 9.2 #5: first guard free
export const wagesFor = (s: State) => securityWages(s.security) + s.bartenders * DATA.venue.bartenderWage;
export const guestTarget = (s: State) => Math.round(100 * plan(s).bonus);

// ---------- new game ----------
/** Copies the club's numbers into DATA.venue. Call after newGame/load.
    ponytail: one global venue because one club runs at a time; make venue a State field if two clubs ever simulate together. */
export function useClub(s: State) {
  const c = CLUBS[s.club.id];
  Object.assign(DATA.venue, { name: s.club.name, capacity: c.capacity, baseDemand: c.baseDemand, cover: c.cover, rent: c.rent });
  loungeOpen = s.upgrades.lounge;
}
export function newGame(seed: number = Math.floor(Math.random() * 1e9), club: ClubId = 'basement', name?: string, neon?: string, difficulty: Difficulty = 'standard', look: CharLook = DEFAULT_LOOK): State {
  const st = DATA.start;
  const s: State = {
    version: 4, seed, club: { id: club, name: (name || '').trim().slice(0, 18) || CLUBS[club].name, neon: neon || CLUBS[club].neon },
    rs: seed | 0, day: 1, tick: 0, phase: 'day',
    difficulty, look: { ...look, acc: [...look.acc] }, upgrades: { lounge: false, vip: false, lights: false }, inspectTonight: false,
    coin: DATA.difficulty[difficulty].coin, rep: st.rep, hype: st.hype, safety: st.safety, energy: DATA.energyPerDay, violations: 0, negDays: 0,
    stock: { beer: 220, vodka: 100, whisky: 50, cocktail: 90, soft: 90 }, incoming: [],
    permits: { business: { expires: 40 }, liquorOnPremise: { expires: 5 }, crowd: { expires: 0 } },
    security: 2, bartenders: 3, booked: null, promos: [],
    spend: zeroSpend(), log: [], night: null, report: null, history: [], metrics: freshMetrics(), outcome: null,
  };
  useClub(s);
  return s;
}

function fail(s: State, msg: string): Result { s.metrics.invalidActions++; return { ok: false, msg }; }
function pay(s: State, amount: number, energy: number, bucket: keyof Spend | null) {
  s.coin -= amount; s.energy -= energy; if (bucket) s.spend[bucket] += amount;
}

// ---------- Day actions (R1, R3, R5) ----------
export function orderCost(qty: Partial<Record<DrinkId, number>>, express: boolean) {
  let cost = 0, units = 0;
  for (const d of keys(drinks)) { const q = Math.max(0, qty[d] || 0); cost += q * drinks[d].cost; units += q; }
  return { units, base: cost, cost: Math.round(cost * (express ? DATA.supplier.expressMult : 1)) };
}
export function orderStock(s: State, qty: Partial<Record<DrinkId, number>>, express: boolean): Result {
  if (s.phase !== 'day') return fail(s, 'Orders are placed during the day.');
  if (express && plan(s).noExpress) return fail(s, 'Express supplier is sold out today. Use Standard.');
  const { units, base, cost } = orderCost(qty, express);
  if (units === 0) return fail(s, 'Choose at least one drink to order.');
  if (s.energy < 1) return fail(s, 'Not enough CEO Energy.');
  if (s.coin < cost) return fail(s, `Not enough Coin: ${cost - s.coin} short.`);
  pay(s, cost, 1, null); s.spend.stock += base; s.spend.premium += cost - base; s.metrics.stockUnits += units;
  for (const d of keys(drinks)) {
    const q = Math.max(0, qty[d] || 0); if (!q) continue;
    if (express) s.stock[d] += q; else s.incoming.push({ drink: d, qty: q, day: s.day + 1 });
  }
  s.log.push(`${express ? 'Express' : 'Standard'} order: ${units} units for ${cost} Coin.`);
  return { ok: true, msg: express ? `Express order delivered: ${units} units.` : 'Standard order arrives tomorrow.' };
}
export function bookTalent(s: State, id: TalentId): Result {
  const t = talent[id];
  if (s.phase !== 'day') return fail(s, 'Booking happens during the day.');
  if (t.minLevel > DATA.venue.level) return fail(s, `${t.name} requires Level ${t.minLevel}.`);
  if (s.booked) return fail(s, 'A DJ is already booked for tonight.');
  if (s.energy < 1) return fail(s, 'Not enough CEO Energy.');
  if (s.coin < t.fee) return fail(s, `Not enough Coin: ${t.fee - s.coin} short.`);
  pay(s, t.fee, 1, 'talent'); s.booked = id;
  const h = Math.round(t.fan * 0.15); s.hype = clamp(s.hype + h, 0, 100);
  s.log.push(`${t.name} (${t.genre}) booked. Hype +${h}.`);
  return { ok: true, msg: `${t.name} booked.` };
}
/** Change of mind before doors open: fee and energy come back. */
export function cancelTalent(s: State): Result {
  if (s.phase !== 'day' || !s.booked) return fail(s, 'No DJ to cancel.');
  const t = talent[s.booked], h = Math.round(t.fan * 0.15);
  s.coin += t.fee; s.energy += 1; s.spend.talent -= t.fee; s.hype = clamp(s.hype - h, 0, 100); s.booked = null;
  s.log.push(`${t.name} booking cancelled, fee refunded.`);
  return { ok: true, msg: `${t.name} cancelled. Fee and energy refunded.` };
}
export function runPromo(s: State, id: ChannelId): Result {
  const c = channels[id];
  if (s.phase !== 'day') return fail(s, 'Promos are posted during the day.');
  if (s.promos.includes(id)) return fail(s, `${c.name} promo already running.`);
  if (s.energy < 1) return fail(s, 'Not enough CEO Energy.');
  if (s.coin < c.cost) return fail(s, `Not enough Coin: ${c.cost - s.coin} short.`);
  pay(s, c.cost, 1, 'promo'); s.promos.push(id); s.hype = clamp(s.hype + c.hype, 0, 100);
  s.log.push(`${c.name} promo posted. Hype +${c.hype}.`);
  return { ok: true, msg: `${c.name} promo posted.` };
}
export function renewPermit(s: State, id: PermitId): Result {
  const p = permits[id];
  if (s.phase !== 'day') return fail(s, 'Permits are handled during the day.');
  if (permitValid(s, id) && s.permits[id].expires > s.day + 1) return fail(s, `${p.name} is already valid.`);
  if (s.energy < 1) return fail(s, 'Not enough CEO Energy.');
  if (s.coin < p.cost) return fail(s, `Not enough Coin: ${p.cost - s.coin} short.`);
  pay(s, p.cost, 1, 'permits'); s.permits[id] = { expires: s.day + DATA.venue.permitDays };
  s.log.push(`${p.name} secured for 30 days.`);
  return { ok: true, msg: `${p.name} secured.` };
}
export function setStaff(s: State, kind: 'security' | 'bartenders', n: number): Result {
  if (s.phase !== 'day') return fail(s, 'Staff schedules are set during the day.');
  const max = kind === 'security' ? DATA.venue.maxSecurity : DATA.venue.maxBartenders;
  s[kind] = clamp(Math.round(n), kind === 'bartenders' ? 1 : 0, max);
  return { ok: true, msg: `${kind === 'security' ? 'Security' : 'Bartenders'} set to ${s[kind]}.` };
}

/** v1.0 progression: build a club upgrade. Persists all week, shows up in the 3D venue. */
export function buildUpgrade(s: State, id: UpgradeId): Result {
  const u = DATA.upgrades[id];
  if (s.phase !== 'day') return fail(s, 'Builders work during the day.');
  if (s.upgrades[id]) return fail(s, `${u.name} is already built.`);
  if (s.energy < 1) return fail(s, 'Not enough CEO Energy.');
  if (s.coin < u.cost) return fail(s, `Not enough Coin: ${u.cost - s.coin} short.`);
  pay(s, u.cost, 1, 'upgrades'); s.upgrades[id] = true; s.metrics.built.push(id);
  if (id === 'lounge') loungeOpen = true;
  if (id === 'lights') s.hype = clamp(s.hype + DATA.upgrades.lights.hype, 0, 100);
  s.log.push(`${u.name} built.`);
  return { ok: true, msg: `${u.name} built. It stays all week.` };
}
/** Stock the forecast asks for tonight plus a safety margin, rounded up to tens.
    The "Recommended order" button and the bots use it. v1.0: margin 10% -> 30% (playtester AI-P5 still ran dry every night). */
export function recommendedOrder(s: State, forTomorrow = false): Record<DrinkId, number> {
  const f = forecastDrinks(s), out = { beer: 0, vodka: 0, whisky: 0, cocktail: 0, soft: 0 }, k = DATA.supplier.safety;
  // Standard arrives tomorrow: cover tomorrow's night (scaled by its guest bonus) with what is left after tonight
  const next = WEEK[s.day], scale = next ? next.bonus / plan(s).bonus : 1;
  const incoming = (d: DrinkId) => s.incoming.filter(i => i.drink === d).reduce((a, i) => a + i.qty, 0);
  for (const d of keys(f)) {
    const need = forTomorrow ? f[d] * scale * k - Math.max(0, s.stock[d] - f[d]) - incoming(d) : f[d] * k - s.stock[d];
    out[d] = Math.max(0, Math.ceil(need / 10) * 10);
  }
  return out;
}
/** Units each drink is expected to be short tonight (forecast vs shelf + what is in the cart if it arrives tonight). */
export function shortfall(s: State, cart: Partial<Record<DrinkId, number>> = {}): Record<DrinkId, number> {
  const f = forecastDrinks(s), out = { beer: 0, vodka: 0, whisky: 0, cocktail: 0, soft: 0 };
  for (const d of keys(f)) out[d] = Math.max(0, f[d] - s.stock[d] - (cart[d] || 0));
  return out;
}
/** Relaxed: roll tonight's inspection in the morning so the day HUD can announce it. */
function rollInspection(s: State) {
  const p = plan(s), v = DATA.venue;
  s.inspectTonight = !!diffOf(s).announce && !p.noInspection && rand(s) < v.inspectionBase + (s.permits.liquorOnPremise.expires <= s.day ? v.inspectionExpired : 0) + (p.extraInspection || 0);
}

// ---------- forecasts ----------
/** Simple staffing rule shown next to the steppers (AI-P1: "how many guards is enough?").
    Guards: the free door guard + 1 patrol per 40 guests inside. Bartenders: peak orders per 5 min / 8. */
export function recommendedStaff(s: State) {
  const peak = Math.min(capacity(s), expectedGuests(s) * 0.7);
  return {
    security: clamp(1 + Math.ceil(peak / 40), 2, DATA.venue.maxSecurity),
    bartenders: clamp(Math.ceil(peak * 0.14 / DATA.venue.barPerBartender), 2, DATA.venue.maxBartenders),
  };
}
export function segmentWeights(s: State): Partial<Record<SegId, number>> {
  const w: Partial<Record<SegId, number>> = { [CLUBS[s.club.id].local]: 25 };
  for (const c of s.promos) { const ch = channels[c]; w[ch.seg] = (w[ch.seg] || 0) + ch.weight; }
  if (s.upgrades.vip) w.premium = (w.premium || 0) + DATA.upgrades.vip.weight;
  return w;
}
export function expectedGuests(s: State) {
  return Math.round(DATA.venue.baseDemand * (0.4 + s.hype / 100) * (0.7 + (s.rep / 100) * 0.6) * plan(s).bonus);
}
/** GDD 9.2 #4: show drink demand per type from the crowd mix so stock planning is learnable. */
export function forecastDrinks(s: State): Record<DrinkId, number> {
  const w = segmentWeights(s); let tot = 0; for (const k of keys(w as Record<SegId, number>)) tot += w[k] || 0;
  const g = Math.min(expectedGuests(s), capacity(s) * 1.6) * DATA.venue.drinksPerGuest; // guests turn over, so a night can see more than capacity
  const out = { beer: 0, vodka: 0, whisky: 0, cocktail: 0, soft: 0 };
  for (const k of keys(w as Record<SegId, number>)) for (const d of keys(drinks)) out[d] += g * ((w[k] || 0) / tot) * segments[k].pref[d];
  for (const d of keys(out)) out[d] = Math.round(out[d]);
  return out;
}

// ---------- Night ----------
export function clock(tick: number) {
  const m = DATA.venue.startHour * 60 + tick * DATA.venue.tickMinutes;
  return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
function event(s: State, msg: string, kind: Kind = 'info') { s.night!.events.unshift({ time: clock(s.tick), msg, kind }); }
function addAlert(s: State, a: Omit<Alert, 'id' | 'createdTick'>) {
  const N = s.night!; const al: Alert = { ...a, id: N.nextAlert++, createdTick: s.tick };
  N.alerts.push(al); s.metrics.alertsTotal++; return al;
}

export function openClub(s: State): Result {
  if (s.phase !== 'day') return fail(s, 'Club is already open.');
  const v = DATA.venue, p = plan(s);
  s.phase = 'night'; s.tick = 0;
  const w: number[] = []; let sum = 0; // arrival curve: gaussian centred on 00:30
  for (let t = 0; t < v.ticks; t++) { const x = Math.exp(-Math.pow(t - 30, 2) / (2 * 14 * 14)); w.push(x); sum += x; }
  s.night = {
    demand: expectedGuests(s), segW: segmentWeights(s), arrivalCurve: w.map(x => x / sum),
    guests: [], queue: [], barQueue: [], sales: [], deliveries: [], nextId: 1,
    admitted: 0, rejectedUnderage: 0, peakInside: 0, leftUnhappy: 0,
    cover: 0, bar: 0, emergency: 0, fines: 0, cogs: 0, ordersServed: 0, barWalkouts: 0,
    alerts: [], nextAlert: 1, lowStockFlag: {}, outFlag: {}, startStock: { ...s.stock },
    openedWithLiquor: permitValid(s, 'liquorOnPremise'),
    happyHourUntil: -1, closedDoorUntil: -1, events: [], inspection: null, ceoServesThisTick: 0, satSum: 0, satN: 0,
    guards: Array.from({ length: s.security }, (_, i): Guard => i === 0
      ? { id: 0, state: 'door', ...DOOR, wp: 0, target: null, since: 0 }
      : { id: i, state: 'patrol', x: PATROL[(i * 3) % PATROL.length][0], y: PATROL[(i * 3) % PATROL.length][1], wp: (i * 3 + 1) % PATROL.length, target: null, since: 0 }),
    energy: 20, lastDrop: -99, pulseSum: 0, grooveTicks: 0, hotTicks: 0,
    ceo: { zone: DATA.ceo.start, to: DATA.ceo.start, arrive: 0 }, vip: 0, bottles: 0, idSweep: 0,
  };
  loungeOpen = s.upgrades.lounge;
  // R6: inspection roll (Relaxed: decided in the morning and announced)
  const pIns = p.noInspection ? 0 : v.inspectionBase + (permitValid(s, 'liquorOnPremise') ? 0 : v.inspectionExpired) + (p.extraInspection || 0);
  if (diffOf(s).announce ? s.inspectTonight : rand(s) < pIns) s.night.inspection = { tick: 24 + Math.floor(rand(s) * 30), state: 'pending' };
  event(s, `Doors open at ${s.club.name}. Expected guests: ~${s.night.demand}.`);
  return { ok: true, msg: 'Club is open!' };
}

function newGuest(s: State): Guest {
  const N = s.night!;
  return {
    id: N.nextId++, seg: pickWeighted(s, N.segW), sat: 60, drunk: 0,
    drinkMult: 0.6 + rand(s) * 1.2, stay: 18 + Math.floor(rand(s) * 26), inside: 0, underage: rand(s) < 0.04, waited: 0,
  };
}
function sell(s: State, g: Guest, d: DrinkId, by: 'bar' | 'ceo') {
  const N = s.night!, happy = s.tick < N.happyHourUntil;
  const amount = Math.round(drinks[d].price * (happy ? 0.7 : 1) * (by === 'ceo' ? DATA.venue.ceoTip : 1));
  s.stock[d]--; N.ordersServed++; N.cogs += drinks[d].cost; N.bar += amount; g.drunk += drinks[d].drunk;
  N.sales.push({ guestId: g.id, drink: d, amount, by, tick: s.tick });
}
function stockout(s: State, g: Guest, d: DrinkId) {
  const N = s.night!; g.sat -= 10; s.metrics.lostSales++;
  if (!N.outFlag[d]) {
    N.outFlag[d] = true; s.metrics.stockouts++;
    event(s, `OUT OF STOCK: ${drinks[d].name}.`, 'bad');
    addAlert(s, { type: 'stock', drink: d, title: `Out of stock: ${drinks[d].name}`, detail: 'Guests are leaving the bar unhappy.', timed: false });
  }
}

export function tick(s: State) {
  if (s.phase !== 'night' || !s.night) return;
  const v = DATA.venue, N = s.night, C = DATA.ceo, U = DATA.upgrades, cap0 = capacity(s);
  N.ceoServesThisTick = 0; loungeOpen = s.upgrades.lounge;
  const Z = N.ceo.zone;
  N.sales = N.sales.filter(x => x.tick >= s.tick - 1);
  for (const inc of N.deliveries) if (inc.tick === s.tick) {
    s.stock[inc.drink] += inc.qty; N.outFlag[inc.drink] = false; N.lowStockFlag[inc.drink] = false;
    event(s, `Emergency delivery: +${inc.qty} ${drinks[inc.drink].name}.`, 'good');
  }

  // arrivals + door (R8, R10)
  const exp = N.demand * N.arrivalCurve[s.tick];
  const n = Math.floor(exp) + (rand(s) < exp % 1 ? 1 : 0);
  for (let i = 0; i < n; i++) N.queue.push(newGuest(s));
  const atDoor = Z === 'door', doorOpen = s.tick >= N.closedDoorUntil, throughput = 8 + (s.security > 0 ? 4 : 0) + (atDoor ? C.doorAdmit : 0);
  let admitted = 0;
  while (doorOpen && N.queue.length && N.guests.length < cap0 && admitted < throughput) {
    const g = N.queue.shift()!; admitted++;
    // the door guard checks every ID unless the line is long; the CEO at the door never misses one
    if (g.underage && (atDoor || (s.security > 0 && (N.queue.length < DATA.door.rushQueue || rand(s) < DATA.door.rushCatch)))) { N.rejectedUnderage++; continue; }
    N.guests.push(g); N.admitted++; N.cover += v.cover;
  }
  for (const g of N.queue) g.waited++;
  const before = N.queue.length;
  N.queue = N.queue.filter(g => g.waited < 6 + (atDoor ? C.doorPatience : 0));
  N.leftUnhappy += before - N.queue.length;
  if (N.queue.length > 20 && !N.alerts.some(a => a.type === 'queue' && !a.done))
    addAlert(s, { type: 'queue', title: 'Long queue at the door', detail: `${N.queue.length} waiting. Walk to the Door (Z) to let them in faster.`, timed: false });
  N.peakInside = Math.max(N.peakInside, N.guests.length);

  // bar (R2). Guests decide to buy, join the bar queue, bartenders serve FIFO; the CEO can serve by hand.
  // Orders placed this tick are served from the next tick on, so the player can see (and click) every order.
  const byId = new Map(N.guests.map(g => [g.id, g]));
  let cap = s.bartenders * v.barPerBartender, ceoCap = Z === 'bar' ? C.barAuto : 0;
  const rest: BarOrder[] = [];
  for (const o of N.barQueue) {
    const g = byId.get(o.guestId); if (!g) continue;
    if (cap > 0) { cap--; if (s.stock[o.drink] > 0) sell(s, g, o.drink, 'bar'); else stockout(s, g, o.drink); continue; }
    if (ceoCap > 0) { ceoCap--; if (s.stock[o.drink] > 0) { sell(s, g, o.drink, 'ceo'); s.metrics.ceoAuto++; g.sat = clamp(g.sat + 3, 0, 100); } else stockout(s, g, o.drink); continue; }
    o.waited++; g.sat -= 1.5;
    if (o.waited > v.barPatience) { g.sat -= 8; N.barWalkouts++; s.metrics.lostSales++; } else rest.push(o);
  }
  N.barQueue = rest;
  const happy = s.tick < N.happyHourUntil;
  const waiting = new Set(rest.map(o => o.guestId));
  for (const g of N.guests) {
    if (waiting.has(g.id) || g.fighting) continue;
    const p = 0.13 * g.drinkMult * (happy ? 1.3 : 1) * (0.7 + 0.6 * g.sat / 100) * PULSE_DRINKS[pulseZone(N.energy)] // GDD 9.2 #3 + pulse
      * (Z === 'lounge' && g.state === 'lounge' ? C.loungeSpend : 1);
    if (rand(s) >= p) continue;
    const d = pickWeighted(s, segments[g.seg].pref);
    if (s.stock[d] > 0) N.barQueue.push({ guestId: g.id, drink: d, waited: 0 }); else stockout(s, g, d);
  }
  // VIP Room: premium guests order bottle service (high margin, no shelf stock used)
  if (s.upgrades.vip) for (const g of N.guests) {
    if (g.seg !== 'premium' || g.fighting || rand(s) >= U.vip.bottleChance * (Z === 'vip' ? C.vipBottle : 1)) continue;
    N.vip += U.vip.bottlePrice; N.cogs += U.vip.bottleCost; N.bottles++; g.sat = clamp(g.sat + 6, 0, 100);
    if (N.bottles === 1) event(s, `First VIP bottle sold: +${U.vip.bottlePrice} Coin.`, 'good');
  }
  if (rest.length > 12 && s.tick % 6 === 0) event(s, `Bar is backed up (${rest.length} waiting). Serve by hand or hire bartenders.`, 'warn');
  for (const d of keys(drinks)) {
    const start = N.startStock[d];
    if (start > 0 && s.stock[d] > 0 && s.stock[d] < start * 0.2 && !N.lowStockFlag[d]) {
      N.lowStockFlag[d] = true;
      addAlert(s, { type: 'stock', drink: d, title: `${drinks[d].name} running low`, detail: `${s.stock[d]} left. Emergency restock costs 2x.`, timed: false });
    }
  }

  // DJ / satisfaction (R4) + Crowd Pulse: the floor's heart rate follows how many guests love the music
  const dj = s.booked ? talent[s.booked] : null, crowded = N.guests.length > cap0 * 0.9, P = DATA.pulse;
  const matched = dj && N.guests.length ? N.guests.filter(g => segments[g.seg].genre === dj.genre).length / N.guests.length : 0;
  const pTarget = dj ? P.base + P.match * matched + (BPM[dj.genre] - 120) * 0.4 + (s.upgrades.lights ? U.lights.pulse : 0) : P.noDj;
  // the CEO on the dance floor keeps the crowd up: the pulse falls at half speed
  N.energy = clamp(N.energy + (pTarget - N.energy) * P.follow * (Z === 'dance' && pTarget < N.energy ? C.danceDecay : 1), 0, 100);
  const zone = pulseZone(N.energy), zoneSat = zone === 'groove' ? P.grooveSat : zone === 'hot' ? P.hotSat : P.chillSat;
  N.pulseSum += heartBpm(N.energy); if (zone === 'groove') N.grooveTicks++; if (zone === 'hot') N.hotTicks++;
  for (const g of N.guests) {
    g.inside++; g.drunk = Math.max(0, g.drunk - 0.5);
    const fan = !!dj && segments[g.seg].genre === dj.genre; // only fans ride the groove; chill/hot hits everyone
    g.sat += (dj ? (fan ? P.fanSat : P.offSat) : P.noDjSat) + (zone === 'groove' && !fan ? 0 : zoneSat);
    if (g.state === 'lounge') g.sat += U.lounge.sat + (Z === 'lounge' ? C.loungeSat : 0); // only exists once the Lounge is built
    if (Z === 'vip' && g.seg === 'premium') g.sat += C.vipSat;
    if (Z === 'dance' && fan) g.sat += C.danceSat;
    if (crowded) g.sat -= 0.5;
    g.sat = clamp(g.sat, 0, 100);
  }

  // fights (R9); Tuesday guarantees one (GDD 6.4 Day 2)
  const patrol = Math.max(0, s.security - 1);
  const ratioLow = N.guests.length > 0 && (patrol === 0 || N.guests.length / patrol > 40);
  const startFight = (g: Guest) => fightStarts(s, g);
  let fought = false;
  const hotMult = pulseZone(N.energy) === 'hot' ? DATA.pulse.hotFights : 1;
  for (const g of N.guests) if (g.drunk >= DATA.ai.fightDrunk && !g.fighting && rand(s) < v.fightChance * (ratioLow ? 3 : 1) * hotMult * diffOf(s).fightMult) { startFight(g); fought = true; break; }
  if (!fought && plan(s).forceFight && s.tick === 34 && s.metrics.fights === 0 && N.guests.length) {
    startFight(N.guests.reduce((a, b) => (b.drunk > a.drunk ? b : a)));
  }
  for (const a of N.alerts) {
    if (a.done || !a.timed || s.tick < (a.expires ?? 0)) continue;
    a.done = true; a.missed = true; s.metrics.alertsMissed++;
    if (a.type === 'fight') {
      s.metrics.fightsUnresolved++; s.safety = clamp(s.safety - 15, 0, 100);
      N.guests = N.guests.filter(g => g.id !== a.guestId);
      for (const gd of N.guards) if (gd.target === a.guestId) { gd.state = 'return'; gd.target = null; }
      for (const g of N.guests) if (rand(s) < 0.1) g.sat -= 10;
      event(s, 'Fight escalated. Safety −15, guests upset.', 'bad');
    }
  }

  guardsTick(s);

  // inspection (R6, R7, R8, R16)
  const I = N.inspection;
  if (I && I.state === 'pending' && s.tick === I.tick) {
    const w = diffOf(s).inspectWarn; I.state = 'warning'; I.checkAt = s.tick + w;
    event(s, `Inspector has arrived! Check in ${w * 5} minutes.`, 'warn');
    addAlert(s, { type: 'inspection', title: 'Inspector has arrived', detail: `Check in ${w * 5} min: liquor license, crowd permit, IDs. Walk to the Door (Z) to sweep IDs.`, timed: false });
  }
  // CEO at the door while the inspector waits: walk the floor and escort out anyone underage
  if (I && I.state === 'warning' && atDoor) {
    const kids = N.guests.filter(g => g.underage && !g.fighting);
    if (kids.length) { const ids = new Set(kids.map(g => g.id)); N.guests = N.guests.filter(g => !ids.has(g.id)); N.barQueue = N.barQueue.filter(o => !ids.has(o.guestId)); N.idSweep += kids.length; N.rejectedUnderage += kids.length; event(s, `ID sweep: ${kids.length} underage guest${kids.length > 1 ? 's' : ''} escorted out.`, 'good'); }
  }
  if (I && I.state === 'warning' && s.tick === I.checkAt) {
    const issues: string[] = []; let fine = 0;
    if (!permitValid(s, 'liquorOnPremise')) { issues.push('Serving alcohol without a valid liquor license'); fine += v.liquorFine; }
    if (!permitValid(s, 'crowd') && N.guests.length > v.crowdPermitThreshold) { issues.push(`Over ${v.crowdPermitThreshold} guests without a crowd permit`); fine += v.fine; }
    if (N.guests.some(g => g.underage)) { issues.push('Underage guests inside (no ID check)'); fine += v.fine; }
    I.state = 'done'; I.issues = issues;
    if (issues.length) { s.violations += issues.length; N.fines += fine; event(s, `Inspection failed: ${issues.length} violation(s), fine ${fine} Coin.`, 'bad'); }
    else event(s, 'Inspection passed. Clean record.', 'good');
  }

  // leaving
  const stay: Guest[] = [];
  for (const g of N.guests) {
    if (!g.fighting && (g.inside >= g.stay || (g.sat < 25 && rand(s) < 0.2))) { if (g.sat < 40) N.leftUnhappy++; N.satSum += g.sat; N.satN++; }
    else stay.push(g);
  }
  if (stay.length !== N.guests.length) { const ids = new Set(stay.map(g => g.id)); N.barQueue = N.barQueue.filter(o => ids.has(o.guestId)); }
  N.guests = stay;
  const atBar = new Set(N.barQueue.map(o => o.guestId));
  for (const g of N.guests) g.state = guestState(g, atBar.has(g.id));
  if (Z) s.metrics.zoneTicks[Z]++; else s.metrics.walkTicks++;

  s.tick++;
  if (N.ceo.zone === null && s.tick >= N.ceo.arrive) { N.ceo.zone = N.ceo.to; event(s, `You reached the ${ZONES[N.ceo.to].name}.`); }
  if (s.tick >= v.ticks) finishNight(s);
}

function fightStarts(s: State, g: Guest) {
  const N = s.night!;
  g.fighting = true; s.metrics.fights++;
  N.barQueue = N.barQueue.filter(o => o.guestId !== g.id);
  event(s, 'Fight broke out on the dance floor!', 'bad');
  addAlert(s, { type: 'fight', guestId: g.id, title: 'Fight on the dance floor', detail: `A guard must reach it within ${fightTimer(s) * 5} min or Safety and Reputation drop.`, timed: true, expires: s.tick + fightTimer(s) });
}
/** Tutorial: start a fight now (on the drunkest guest) so the first night teaches Send security. */
export function provokeFight(s: State, extraTicks = 0): Result {
  const N = s.night; if (!N || !N.guests.length) return { ok: false, msg: 'Nobody inside yet.' };
  if (N.alerts.some(a => a.type === 'fight' && !a.done)) return { ok: false, msg: 'A fight is already on.' };
  fightStarts(s, N.guests.filter(g => !g.fighting).reduce((a, b) => (b.drunk > a.drunk ? b : a)));
  const a = N.alerts[N.alerts.length - 1]; // the tutorial fight gets extra time so a first-timer can win it
  if (extraTicks && a.expires !== undefined) { a.expires += extraTicks; a.detail = `A guard must reach it within ${(a.expires - s.tick) * 5} min or Safety and Reputation drop.`; }
  return { ok: true, msg: 'Fight!' };
}

// ---------- player night actions ----------
export function serveDrink(s: State, guestId: number): Result {
  const N = s.night; if (s.phase !== 'night' || !N) return fail(s, 'The bar is closed.');
  const i = N.barQueue.findIndex(o => o.guestId === guestId); if (i < 0) return { ok: false, msg: 'Already served.' };
  if (N.ceoServesThisTick >= DATA.venue.ceoServesPerTick) return fail(s, 'Your hands are full. Wait a moment.');
  const o = N.barQueue[i], g = N.guests.find(x => x.id === guestId)!;
  if (s.stock[o.drink] <= 0) { N.barQueue.splice(i, 1); stockout(s, g, o.drink); return fail(s, `Out of ${drinks[o.drink].name}.`); }
  N.barQueue.splice(i, 1); N.ceoServesThisTick++; s.metrics.ceoServed++;
  sell(s, g, o.drink, 'ceo'); g.sat = clamp(g.sat + 5, 0, 100);
  return { ok: true, msg: `Served ${drinks[o.drink].name} (+tip)` };
}
export function resolveAlert(s: State, id: number): Result {
  const N = s.night, a = N && N.alerts.find(x => x.id === id && !x.done);
  if (!N || !a) return { ok: false, msg: 'Alert already closed.' };
  if (a.type === 'fight') return dispatchGuard(s, a.guestId!);
  a.done = true; s.metrics.alertsResolved++;
  return { ok: true, msg: 'Dismissed.' };
}
export const emergencyCost = (d: DrinkId) => Math.round(DATA.supplier.emergencyQty * drinks[d].cost * DATA.supplier.emergencyMult);
export function emergencyRestock(s: State, drink: DrinkId, alertId?: number): Result {
  const N = s.night; if (s.phase !== 'night' || !N) return fail(s, 'Only during the night.');
  const q = DATA.supplier.emergencyQty, cost = emergencyCost(drink);
  if (s.coin < cost) return fail(s, `Not enough Coin: ${cost - s.coin} short.`);
  s.coin -= cost; N.emergency += cost - Math.round(cost / DATA.supplier.emergencyMult);
  N.deliveries.push({ drink, qty: q, tick: s.tick + DATA.supplier.emergencyDelay });
  // flags stay set until the delivery lands, so no second "out of stock" alert pops up while the van is on its way
  N.outFlag[drink] = true; N.lowStockFlag[drink] = true;
  for (const a of N.alerts) if (!a.done && a.type === 'stock' && a.drink === drink) { a.done = true; s.metrics.alertsResolved++; }
  if (alertId) resolveAlert(s, alertId);
  event(s, `Emergency restock ordered: ${q} ${drinks[drink].name} (${cost} Coin).`, 'warn');
  return { ok: true, msg: `Restock arriving in ${DATA.supplier.emergencyDelay * 5} min.` };
}
export function ceoCall(s: State, kind: 'happyhour' | 'closedoor'): Result {
  const N = s.night; if (s.phase !== 'night' || !N) return fail(s, 'Only during the night.');
  if (s.metrics.ceoCallUsed) return fail(s, 'CEO Call already used tonight.');
  s.metrics.ceoCallUsed = kind;
  if (kind === 'happyhour') { N.happyHourUntil = s.tick + 6; for (const g of N.guests) g.sat = clamp(g.sat + 10, 0, 100); event(s, 'CEO Call: Happy Hour! Prices −30% for 30 min.', 'good'); }
  else { N.closedDoorUntil = s.tick + 6; event(s, 'CEO Call: Door closed for 30 min.', 'warn'); }
  return { ok: true, msg: 'CEO Call used.' };
}

/** v1.0 CEO presence: walk the avatar to a zone. Travel takes ticks by distance; no zone bonus while walking. */
export function moveCeo(s: State, z: ZoneId): Result {
  const N = s.night; if (s.phase !== 'night' || !N) return fail(s, 'You walk the floor at night.');
  const Zn = ZONES[z];
  if (Zn.needs && !s.upgrades[Zn.needs]) return fail(s, `${Zn.name} is locked. Build it in the Club tab during the day.`);
  if (N.ceo.to === z) return { ok: true, msg: N.ceo.zone ? `You are at the ${Zn.name}.` : `Already walking to the ${Zn.name}.` };
  const t = travelTicks(N.ceo.zone ?? N.ceo.to, z);
  N.ceo = { zone: null, to: z, arrive: s.tick + t }; s.metrics.zoneMoves++;
  return { ok: true, msg: `Walking to the ${Zn.name} · ${t * 5} min` };
}

// ---------- Night Report (R11, R12, R13, R14-week, R15) ----------
export function finishNight(s: State): Report {
  const v = DATA.venue, N = s.night!;
  for (const g of N.guests) { N.satSum += g.sat; N.satN++; }
  const avgSat = N.satN ? N.satSum / N.satN : 0;
  for (const a of N.alerts) if (!a.done && a.timed) { a.done = true; a.missed = true; s.metrics.alertsMissed++; }
  const gross = N.cover + N.bar + N.vip, tax = Math.round(gross * v.taxRate), wages = wagesFor(s);
  const permitShare = Math.round(s.spend.permits / v.permitDays);
  const dayCosts = s.spend.premium + s.spend.talent + s.spend.promo + permitShare;
  const profit = gross - dayCosts - (tax + wages + v.rent + N.fines + N.emergency + N.cogs);
  s.coin += gross - tax - wages - v.rent - N.fines; // purchases were already paid in cash
  s.negDays = s.coin < 0 ? s.negDays + 1 : 0;
  const RP = DATA.repGain; // v1.0: steeper above 70 so a well-run club (zones, upgrades) clearly outgrows an average one
  let repDelta = avgSat >= 70 ? Math.min(RP.max, Math.round((avgSat - RP.pivot) / RP.per)) : avgSat >= 55 ? 1 : avgSat >= 40 ? 0 : -5;
  repDelta -= 5 * s.metrics.fightsUnresolved;
  repDelta -= 3 * (N.inspection?.issues?.length || 0);
  s.rep = clamp(s.rep + repDelta, 0, 100);
  const target = guestTarget(s);
  const objectives: Objective[] = [
    { id: 'liquor', text: 'Open with a valid liquor license', done: N.openedWithLiquor },
    { id: 'guests', text: `Welcome ${target}+ guests`, done: N.admitted >= target },
    { id: 'fights', text: 'No fight left unresolved', done: s.metrics.fightsUnresolved === 0 },
    { id: 'profit', text: 'End the night with a profit', done: profit > 0 },
  ];
  s.report = {
    day: s.day, guests: N.admitted, guestTarget: target, peakInside: N.peakInside, rejectedUnderage: N.rejectedUnderage, leftUnhappy: N.leftUnhappy,
    avgSat: Math.round(avgSat), cover: N.cover, bar: N.bar, gross, tax, wages, rent: v.rent, fines: N.fines,
    emergency: N.emergency, cogs: N.cogs, permitShare, spend: { ...s.spend }, profit, repDelta, rep: s.rep,
    violations: s.violations, inspection: N.inspection ? (N.inspection.issues || []) : null,
    stockouts: s.metrics.stockouts, lostSales: s.metrics.lostSales, fights: s.metrics.fights, fightsUnresolved: s.metrics.fightsUnresolved,
    ordersServed: N.ordersServed, barWalkouts: N.barWalkouts, ceoServed: s.metrics.ceoServed,
    objectives, objectivesDone: objectives.filter(o => o.done).length, dj: s.booked, promos: s.promos.slice(),
    explain: explain(s, avgSat, profit),
    avgPulse: Math.round(N.pulseSum / v.ticks), groovePct: Math.round(N.grooveTicks / v.ticks * 100), calms: s.metrics.calms,
    avgResponse: s.metrics.responses ? Math.round(s.metrics.responseTicks / s.metrics.responses * 50) / 10 : 0,
    vip: N.vip, bottles: N.bottles, ceoAuto: s.metrics.ceoAuto, zoneTicks: { ...s.metrics.zoneTicks }, walkTicks: s.metrics.walkTicks,
    drops: { perfect: s.metrics.perfectDrops, good: s.metrics.goodDrops, miss: s.metrics.missDrops },
    upgrades: UPGRADE_IDS.filter(u => s.upgrades[u]), built: s.metrics.built.slice(),
  };
  s.history.push({ day: s.day, profit, rep: s.rep, guests: N.admitted, sat: Math.round(avgSat) });
  s.phase = 'report';
  s.outcome = judge(s);
  return s.report;
}

/** R13 defeat at any report; end of Day 7 = Week 1 result (GDD 6.4 goal, section 2 termination "Survived"). */
export function judge(s: State): Outcome | null {
  if (s.violations >= 3) return { type: 'defeat', title: 'Club Sealed', reason: `Three violations. The city shut ${s.club.name} down.` };
  if (s.rep <= 0) return { type: 'defeat', title: 'Nobody Comes Anymore', reason: 'Reputation hit zero.' };
  if (s.negDays >= 3) return { type: 'defeat', title: 'Bankrupt', reason: 'Coin stayed below zero for three days in a row.' };
  if (s.day < WEEK.length) return null;
  const g = DATA.goal;
  if (s.rep >= g.rep && s.violations <= g.violations) return { type: 'victory', title: 'Veltra Night Awards', reason: `Week one done with Rep ${s.rep} and a clean record. Level 5 is within reach.` };
  // ponytail: same thresholds on both difficulties; Relaxed only softens the night, never the goal
  return { type: 'survived', title: 'Survived the Week', reason: s.rep < g.rep ? `Rep ${s.rep}/${g.rep}. The club lives on, but the city is not talking about you yet.` : `${s.violations} violation(s) on record. The award needs a clean week.` };
}

export function nextDay(s: State): Result {
  if (s.phase !== 'report' || s.outcome) return { ok: false, msg: 'The week is over.' };
  s.day++; s.phase = 'day'; s.tick = 0; s.energy = DATA.energyPerDay;
  s.hype = clamp(s.hype - 10 + (s.upgrades.lights ? DATA.upgrades.lights.hype : 0), 0, 100);
  s.booked = null; s.promos = []; s.spend = zeroSpend(); s.metrics = freshMetrics(); s.night = null; s.report = null; s.log = [];
  const arrived = s.incoming.filter(i => i.day <= s.day);
  for (const i of arrived) s.stock[i.drink] += i.qty;
  s.incoming = s.incoming.filter(i => i.day > s.day);
  if (arrived.length) s.log.push(`Standard delivery arrived: ${arrived.reduce((a, b) => a + b.qty, 0)} units.`);
  const rival = plan(s).rivalHype;
  if (rival) { s.hype = clamp(s.hype - rival, 0, 100); s.log.push(`Obsidian's promo stole the spotlight. Hype −${rival}.`); }
  rollInspection(s);
  return { ok: true, msg: `${plan(s).weekday}, day ${s.day}` };
}

function explain(s: State, avgSat: number, profit: number): string[] {
  const N = s.night!, out: string[] = [], dj = s.booked ? talent[s.booked] : null;
  out.push(dj ? `${dj.name} played ${dj.genre}. Guests whose taste matched gained satisfaction; others lost it.` : 'No DJ was booked, so satisfaction slowly dropped all night.');
  if (s.metrics.stockouts) out.push(`Stock ran out ${s.metrics.stockouts} time(s), causing ${s.metrics.lostSales} lost sales.`);
  if (N.barWalkouts > 15) out.push(`${N.barWalkouts} guests gave up waiting at the bar. More bartenders or serving by hand would help.`);
  if (s.metrics.ceoServed) out.push(`You served ${s.metrics.ceoServed} drink${s.metrics.ceoServed > 1 ? 's' : ''} by hand (+15% tip each).`);
  const zt = s.metrics.zoneTicks, top = ZONE_IDS.reduce((a, b) => (zt[b] > zt[a] ? b : a));
  if (zt[top] > 0) out.push(`You spent most of the night at the ${ZONES[top].name} (${zt[top] * 5} min)${top === 'bar' && s.metrics.ceoAuto ? `, pouring ${s.metrics.ceoAuto} drinks` : ''}${N.idSweep ? `. ID sweep removed ${N.idSweep} underage guest(s)` : ''}.`);
  if (N.bottles) out.push(`VIP bottle service: ${N.bottles} bottle(s), +${N.vip} Coin.`);
  if (s.metrics.fightsUnresolved) out.push(`${s.metrics.fightsUnresolved} fight(s) were not reached in time (−5 Reputation each). More guards = shorter walks.`);
  if (s.metrics.calms) out.push(`Security calmed ${s.metrics.calms} rowdy guest(s) before they started a fight.`);
  const gp = Math.round(N.grooveTicks / DATA.venue.ticks * 100), hp = Math.round(N.hotTicks / DATA.venue.ticks * 100);
  out.push(hp > 25 ? `The floor overheated ${hp}% of the night: fights get ${DATA.pulse.hotFights}× likelier above ${heartBpm(DATA.pulse.hot)} BPM. Fewer drops, or step off the dance floor.` : gp >= 50 ? `The crowd was in the groove ${gp}% of the night (more drinks, happier guests).` : `The crowd was only in the groove ${gp}% of the night. Match the DJ to the crowd and drop on the beat.`);
  if (N.inspection?.issues?.length) out.push(`Inspection found: ${N.inspection.issues.join('; ')}.`);
  if (N.leftUnhappy > 15) out.push(`${N.leftUnhappy} people left unhappy (long queue or poor experience).`);
  out.push(`Satisfaction averaged ${Math.round(avgSat)}%. Reputation = tomorrow's guests.`);
  if (profit < 0) out.push('Costs exceeded revenue tonight. Review promo and talent spending.');
  return out;
}

// ---------- Game AI (Devlog 02) ----------
/** Floor coordinates shared with the renderer (tiles). */
const DOOR = { x: 9.1, y: 12.9 };
const ZONE = { dance: [5.4, 3.4, 7.2, 5.2], seat: [14.3, 3.4, 3.2, 5.2] };
/** Patrol loop around the dance floor and lounge, walked in order. */
export const PATROL: [number, number][] = [[4.6, 3.2], [9, 2.9], [13.4, 3.2], [13.8, 6], [13.4, 9.2], [9, 9.8], [4.6, 9.2], [4.3, 6]];
function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; }
/** Where a guest stands right now. Changes every 5 ticks (a song), 1 in 6 songs they sit in the lounge (once it is built). */
/** ponytail: one global flag like DATA.venue (one club simulates at a time); set from s.upgrades.lounge by useClub/openClub/tick. */
let loungeOpen = false;
export function guestSpot(g: Guest) {
  const phase = Math.floor((g.inside + g.id) / 5) % 6, seat = loungeOpen && phase === 4, z = seat ? ZONE.seat : ZONE.dance;
  return { x: z[0] + hash(g.id * 7 + phase) * z[2], y: z[1] + hash(g.id * 13 + phase * 3) * z[3], seat };
}
/** Guest FSM. Priority order = transition rules: fight > bar > rowdy > lounge/dance. */
export function guestState(g: Guest, atBar: boolean): GuestState {
  if (g.fighting) return 'fight';
  if (atBar) return 'bar';
  if (g.drunk >= DATA.ai.rowdyDrunk) return 'rowdy';
  return guestSpot(g).seat ? 'lounge' : 'dance';
}
export const heartBpm = (energy: number) => Math.round(70 + energy * 0.9);
export const pulseZone = (energy: number): 'chill' | 'groove' | 'hot' => energy < DATA.pulse.chill ? 'chill' : energy > DATA.pulse.hot ? 'hot' : 'groove';
const PULSE_DRINKS = { chill: 0.85, groove: 1.2, hot: 1.3 };

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** Moves a guard straight at the target (the floor is open, no walls between zones). True when within reach. */
function step(gd: Guard, to: { x: number; y: number }) {
  const d = dist(gd, to), sp = DATA.ai.guardSpeed;
  if (d <= sp) { gd.x = to.x; gd.y = to.y; } else { gd.x += (to.x - gd.x) / d * sp; gd.y += (to.y - gd.y) / d * sp; }
  return dist(gd, to) <= DATA.ai.reach;
}
const free = (gd: Guard) => gd.state === 'patrol' || gd.state === 'return' || gd.state === 'calm';
/** Player order "Send security": the nearest guard that is not already on a fight takes it (greedy assignment). */
export function dispatchGuard(s: State, guestId: number, auto = false): Result {
  const N = s.night; if (!N) return fail(s, 'Only during the night.');
  if (N.guards.some(gd => gd.state === 'respond' && gd.target === guestId)) return { ok: true, msg: 'A guard is already on the way.' };
  const g = N.guests.find(x => x.id === guestId); if (!g) return { ok: false, msg: 'Fight is over.' };
  const at = guestSpot(g), pool = N.guards.filter(free).sort((a, b) => dist(a, at) - dist(b, at));
  if (!pool.length) return fail(s, N.guards.length > 1 ? 'Every guard is busy. Hire more for tomorrow.' : 'No security on the floor. Hire more for tomorrow.');
  const gd = pool[0]; gd.state = 'respond'; gd.target = guestId; gd.since = s.tick;
  if (auto) s.metrics.autoResponses++;
  const eta = Math.max(1, Math.ceil((dist(gd, at) - DATA.ai.reach) / DATA.ai.guardSpeed));
  event(s, `${auto ? 'Guard spotted the fight' : 'Guard dispatched'}: ETA ${eta * 5} min.`, 'info');
  return { ok: true, msg: `Guard on the way · ${eta * 5} min` };
}
/** Security FSM, one step per tick.
    door: checks IDs, never leaves. patrol: walks PATROL; sees a fight within detectRadius -> respond, a rowdy guest -> calm.
    respond: walk to the fight, break it up on arrival -> return. calm: walk to the rowdy guest, sober them up -> return.
    return: walk back to the nearest patrol point -> patrol. Target gone at any time -> return. */
export function guardsTick(s: State) {
  const N = s.night!, A = DATA.ai, byId = new Map(N.guests.map(g => [g.id, g]));
  for (const gd of N.guards) {
    if (gd.state === 'door') continue;
    if (gd.state === 'patrol' || gd.state === 'return') {
      if (gd.state === 'patrol') { if (step(gd, { x: PATROL[gd.wp][0], y: PATROL[gd.wp][1] })) gd.wp = (gd.wp + 1) % PATROL.length; }
      else {
        let best = 0; PATROL.forEach((p, i) => { if (Math.hypot(p[0] - gd.x, p[1] - gd.y) < Math.hypot(PATROL[best][0] - gd.x, PATROL[best][1] - gd.y)) best = i; });
        gd.wp = best; if (step(gd, { x: PATROL[best][0], y: PATROL[best][1] })) gd.state = 'patrol';
      }
      // perception: fights first, then the drunkest rowdy guest nobody is handling yet
      const taken = new Set(N.guards.map(x => x.target));
      const seen = N.guests.filter(g => !taken.has(g.id) && dist(gd, guestSpot(g)) <= A.detectRadius);
      const fight = seen.find(g => g.fighting);
      if (fight) { const al = N.alerts.find(a => !a.done && a.type === 'fight' && a.guestId === fight.id); if (al) { dispatchGuardFrom(s, gd, fight.id); continue; } }
      const rowdy = seen.filter(g => !g.fighting && g.drunk >= A.rowdyDrunk).sort((a, b) => b.drunk - a.drunk)[0];
      if (rowdy) { gd.state = 'calm'; gd.target = rowdy.id; gd.since = s.tick; }
      continue;
    }
    const g = gd.target != null ? byId.get(gd.target) : undefined;
    if (!g) { gd.state = 'return'; gd.target = null; continue; }
    if (!step(gd, guestSpot(g))) continue;
    if (gd.state === 'respond') {
      const al = N.alerts.find(a => !a.done && a.type === 'fight' && a.guestId === g.id);
      g.fighting = false; g.drunk = 40; s.safety = clamp(s.safety - 2, 0, 100);
      if (al) { al.done = true; s.metrics.alertsResolved++; }
      s.metrics.responses++; s.metrics.responseTicks += s.tick - gd.since + 1;
      event(s, `Security broke up the fight (${(s.tick - gd.since + 1) * 5} min).`, 'good');
    } else {
      g.drunk = Math.max(0, g.drunk - A.calmDrunk); s.metrics.calms++;
      if (s.metrics.calms <= 3) event(s, 'Security calmed a rowdy guest down.', 'good');
    }
    gd.state = 'return'; gd.target = null;
  }
}
/** A patrolling guard that saw the fight takes it itself (auto-detect), instead of the nearest-guard rule. */
function dispatchGuardFrom(s: State, gd: Guard, guestId: number) {
  gd.state = 'respond'; gd.target = guestId; gd.since = s.tick; s.metrics.autoResponses++;
  event(s, 'A patrolling guard spotted the fight and moved in.', 'info');
}

/** DROP button: the player hits it on the beat (the UI judges timing against the music clock). */
export function drop(s: State, q: DropQuality): Result {
  const N = s.night; if (s.phase !== 'night' || !N) return fail(s, 'Only during the night.');
  if (!s.booked) return fail(s, 'No DJ tonight. Nobody to drop the beat.');
  const P = DATA.pulse, left = N.lastDrop + P.cooldown - s.tick;
  if (left > 0) return fail(s, `DJ is building up: next drop in ${left * 5} min.`);
  // a miss only costs a short build-up (playtest AI-P1: first press missed and locked DROP for 20 min)
  N.lastDrop = q === 'miss' ? s.tick - P.cooldown + diffOf(s).missCooldown : s.tick; s.metrics.drops++; if (q === 'perfect') s.metrics.perfectDrops++; else if (q === 'good') s.metrics.goodDrops++; else s.metrics.missDrops++;
  const boost = q === 'miss' ? 1 : (N.ceo.zone === 'dance' ? DATA.ceo.danceDrop : 1) * (s.upgrades.lights ? DATA.upgrades.lights.drop : 1);
  N.energy = clamp(N.energy + P[q] * boost, 0, 100);
  if (q !== 'miss') for (const g of N.guests) if (segments[g.seg].genre === talent[s.booked].genre) g.sat = clamp(g.sat + (q === 'perfect' ? 3 : 1.5), 0, 100);
  event(s, q === 'perfect' ? 'PERFECT DROP! The floor goes wild.' : q === 'good' ? 'Good drop. Hands up.' : 'Missed the beat. The crowd lost the groove.', q === 'miss' ? 'bad' : 'good');
  return { ok: q !== 'miss', msg: q === 'perfect' ? 'PERFECT DROP!' : q === 'good' ? 'Good drop' : 'Off beat!' };
}
