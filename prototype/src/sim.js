/* NYXERON conceptual prototype: simulation core (Level 4 "The Basement", one day + one night).
   Pure logic, no DOM. Works in browser (window.NyxSim) and Node (module.exports). */
(function (root) {
  'use strict';

  const DATA = {
    drinks: {
      beer:     { name: 'Beer',       cost: 12, price: 50,  drunk: 9 },
      vodka:    { name: 'Vodka Mix',  cost: 18, price: 80,  drunk: 15 },
      whisky:   { name: 'Whisky',     cost: 28, price: 110, drunk: 17 },
      cocktail: { name: 'Cocktail',   cost: 18, price: 85,  drunk: 13 },
      soft:     { name: 'Soft Drink', cost: 5,  price: 25,  drunk: 0 },
    },
    segments: {
      locals:    { name: 'Locals',    genre: 'Hip-hop', pref: { beer: .45, soft: .25, vodka: .15, cocktail: .15, whisky: 0 } },
      genz:      { name: 'Gen-Z',     genre: 'EDM',     pref: { beer: .30, vodka: .35, cocktail: .20, soft: .15, whisky: 0 } },
      urban:     { name: 'Urban 25+', genre: 'House',   pref: { cocktail: .35, whisky: .25, beer: .25, vodka: .10, soft: .05 } },
      community: { name: 'Community', genre: 'Techno',  pref: { beer: .50, vodka: .20, soft: .20, cocktail: .10, whisky: 0 } },
      premium:   { name: 'Premium',   genre: 'House',   pref: { whisky: .45, cocktail: .35, vodka: .10, beer: .10, soft: 0 } },
    },
    channels: {
      instagram:  { name: 'Instagram',  cost: 1500, hype: 10, seg: 'urban',     weight: 30 },
      tiktok:     { name: 'TikTok',     cost: 2000, hype: 14, seg: 'genz',      weight: 35 },
      x:          { name: 'X',          cost: 800,  hype: 6,  seg: 'community', weight: 20 },
      posters:    { name: 'Posters',    cost: 500,  hype: 4,  seg: 'locals',    weight: 15 },
      influencer: { name: 'Influencer', cost: 5000, hype: 25, seg: 'premium',   weight: 30 },
    },
    talent: {
      kalu:  { name: 'DJ Kalu',  genre: 'Hip-hop', fee: 4000, fan: 55, minLevel: 3 },
      sol:   { name: 'DJ Sol',   genre: 'House',   fee: 5000, fan: 60, minLevel: 4 },
      rhea:  { name: 'DJ Rhea',  genre: 'EDM',     fee: 6000, fan: 70, minLevel: 4 },
      orion: { name: 'DJ Orion', genre: 'Techno',  fee: 9000, fan: 92, minLevel: 5 },
    },
    permits: {
      business:        { name: 'Business License',        cost: 3000 },
      liquorOnPremise: { name: 'Liquor License (On-Premise)', cost: 5000 },
      crowd:           { name: 'Crowd Permit (150+ guests)',  cost: 4000 },
    },
    venue: {
      name: 'The Basement', level: 4, capacity: 190, baseDemand: 150, cover: 75, permitDays: 30,
      rent: 2500, securityWage: 400, bartenderWage: 300, barPerBartender: 8,
      taxRate: 0.40, ticks: 72, tickMinutes: 5, startHour: 22,
      maxSecurity: 8, maxBartenders: 6, crowdPermitThreshold: 150,
      fine: 5000, inspectionBase: 0.15, inspectionExpired: 0.25,
    },
    supplier: { standardMult: 1.0, expressMult: 1.4, emergencyMult: 2.0, emergencyQty: 40, emergencyDelay: 2 },
    energyPerDay: 5,
  };

  // ---------- RNG (mulberry32) ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pickWeighted(r, weights) {
    let total = 0; for (const k in weights) total += weights[k];
    let x = r() * total;
    for (const k in weights) { x -= weights[k]; if (x <= 0) return k; }
    return Object.keys(weights)[0];
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- Scenario ----------
  function createScenario(seed) {
    seed = seed == null ? Math.floor(Math.random() * 1e9) : seed;
    return {
      seed, r: rng(seed),
      day: 5, weekday: 'Friday', dayBonus: 1.3, phase: 'day',
      coin: 60000, rep: 55, hype: 30, safety: 80, energy: DATA.energyPerDay,
      violations: 0,
      stock: { beer: 260, vodka: 110, whisky: 60, cocktail: 110, soft: 110 },
      incoming: [],                     // {drink, qty, tick}
      permits: {
        business: { valid: true, note: 'Valid until Day 40' },
        liquorOnPremise: { valid: false, note: 'Expires today' },
        crowd: { valid: false, note: 'Not owned' },
      },
      security: 2, bartenders: 3,
      booked: null, promos: [],
      spend: { stock: 0, premium: 0, talent: 0, promo: 0, permits: 0 },
      log: [],
      metrics: {
        startedAt: Date.now(), openedAt: null, invalidActions: 0, invalidReasons: {},
        helpOpens: 0, alertsTotal: 0, alertsResolved: 0, alertsMissed: 0, responseTicks: [],
        stockouts: 0, lostSales: 0, fights: 0, fightsUnresolved: 0, ceoCallUsed: null,
      },
    };
  }

  function fail(s, reason, msg) {
    s.metrics.invalidActions++;
    s.metrics.invalidReasons[reason] = (s.metrics.invalidReasons[reason] || 0) + 1;
    return { ok: false, msg };
  }
  function spend(s, amount, energy, bucket) {
    s.coin -= amount; s.energy -= energy; if (bucket) s.spend[bucket] += amount;
  }

  // ---------- Day actions (R1, R3, R5, R18-lite) ----------
  function orderStock(s, qty, express) {
    if (s.phase !== 'day') return fail(s, 'phase', 'Orders are placed during the day.');
    let cost = 0, units = 0;
    for (const d in qty) { const q = Math.max(0, qty[d] | 0); cost += q * DATA.drinks[d].cost; units += q; }
    if (units === 0) return fail(s, 'empty', 'Choose at least one drink to order.');
    cost = Math.round(cost * (express ? DATA.supplier.expressMult : DATA.supplier.standardMult));
    if (s.energy < 1) return fail(s, 'energy', 'Not enough CEO Energy.');
    if (s.coin < cost) return fail(s, 'coin', `Not enough Coin: ${cost - s.coin} short.`);
    const base = Math.round(cost / (express ? DATA.supplier.expressMult : 1));
    spend(s, cost, 1, null); s.spend.stock += base; s.spend.premium += cost - base;
    if (express) { for (const d in qty) s.stock[d] += Math.max(0, qty[d] | 0); }
    else { for (const d in qty) if (qty[d] > 0) s.incoming.push({ drink: d, qty: qty[d] | 0, tick: 'tomorrow' }); }
    s.log.push({ t: 'day', msg: `${express ? 'Express' : 'Standard'} order placed: ${units} units for ${cost} Coin${express ? ' (arrives tonight)' : ' (arrives tomorrow)'}.` });
    return { ok: true, msg: express ? `Express order delivered: ${units} units.` : `Standard order will arrive tomorrow.` };
  }

  function bookTalent(s, id) {
    const t = DATA.talent[id];
    if (s.phase !== 'day') return fail(s, 'phase', 'Booking happens during the day.');
    if (t.minLevel > DATA.venue.level) return fail(s, 'locked', `${t.name} requires Level ${t.minLevel}.`);
    if (s.booked) return fail(s, 'already', 'A DJ is already booked for tonight.');
    if (s.energy < 1) return fail(s, 'energy', 'Not enough CEO Energy.');
    if (s.coin < t.fee) return fail(s, 'coin', `Not enough Coin: ${t.fee - s.coin} short.`);
    spend(s, t.fee, 1, 'talent'); s.booked = id;
    s.hype = clamp(s.hype + Math.round(t.fan * 0.15), 0, 100);
    s.log.push({ t: 'day', msg: `${t.name} (${t.genre}) booked. Hype +${Math.round(t.fan * 0.15)}.` });
    return { ok: true, msg: `${t.name} booked.` };
  }

  function runPromo(s, id) {
    const c = DATA.channels[id];
    if (s.phase !== 'day') return fail(s, 'phase', 'Promos are posted during the day.');
    if (s.promos.includes(id)) return fail(s, 'already', `${c.name} promo already running.`);
    if (s.energy < 1) return fail(s, 'energy', 'Not enough CEO Energy.');
    if (s.coin < c.cost) return fail(s, 'coin', `Not enough Coin: ${c.cost - s.coin} short.`);
    spend(s, c.cost, 1, 'promo'); s.promos.push(id);
    s.hype = clamp(s.hype + c.hype, 0, 100);
    s.log.push({ t: 'day', msg: `${c.name} promo posted. Hype +${c.hype} (${DATA.segments[c.seg].name}).` });
    return { ok: true, msg: `${c.name} promo posted.` };
  }

  function renewPermit(s, id) {
    const p = DATA.permits[id];
    if (s.phase !== 'day') return fail(s, 'phase', 'Permits are handled during the day.');
    if (s.permits[id].valid) return fail(s, 'already', `${p.name} is already valid.`);
    if (s.energy < 1) return fail(s, 'energy', 'Not enough CEO Energy.');
    if (s.coin < p.cost) return fail(s, 'coin', `Not enough Coin: ${p.cost - s.coin} short.`);
    spend(s, p.cost, 1, 'permits');
    s.permits[id] = { valid: true, note: 'Valid for 30 days' };
    s.log.push({ t: 'day', msg: `${p.name} ${id === 'crowd' ? 'obtained' : 'renewed'}.` });
    return { ok: true, msg: `${p.name} secured.` };
  }

  function setStaff(s, kind, n) {
    if (s.phase !== 'day') return fail(s, 'phase', 'Staff schedules are set during the day.');
    const max = kind === 'security' ? DATA.venue.maxSecurity : DATA.venue.maxBartenders;
    s[kind] = clamp(n | 0, kind === 'bartenders' ? 1 : 0, max);
    return { ok: true, msg: `${kind === 'security' ? 'Security' : 'Bartenders'} set to ${s[kind]}.` };
  }

  // ---------- Night ----------
  function segmentWeights(s) {
    const w = { locals: 25 };
    for (const c of s.promos) { const ch = DATA.channels[c]; w[ch.seg] = (w[ch.seg] || 0) + ch.weight; }
    return w;
  }
  function expectedGuests(s) {
    const v = DATA.venue;
    return Math.round(v.baseDemand * (0.4 + s.hype / 100) * (0.7 + (s.rep / 100) * 0.6) * s.dayBonus);
  }

  function openClub(s) {
    if (s.phase !== 'day') return fail(s, 'phase', 'Club is already open.');
    const v = DATA.venue;
    s.phase = 'night'; s.tick = 0; s.metrics.openedAt = Date.now();
    s.night = {
      demand: expectedGuests(s), segW: segmentWeights(s),
      guests: [], queue: [], nextId: 1,
      admitted: 0, rejectedUnderage: 0, peakInside: 0, left: 0, leftUnhappy: 0,
      cover: 0, bar: 0, emergency: 0, fines: 0, cogs: 0, ordersServed: 0, barBacklog: 0,
      alerts: [], nextAlert: 1, lowStockFlag: {}, outFlag: {},
      startStock: Object.assign({}, s.stock), openedWithLiquor: s.permits.liquorOnPremise.valid,
      happyHourUntil: -1, closedDoorUntil: -1, events: [],
      inspection: null, safetyStart: s.safety,
    };
    // arrival curve: gaussian centred on 00:30 (tick 30)
    const w = []; let sum = 0;
    for (let t = 0; t < v.ticks; t++) { const x = Math.exp(-Math.pow(t - 30, 2) / (2 * 14 * 14)); w.push(x); sum += x; }
    s.night.arrivalCurve = w.map(x => x / sum);
    // inspection roll (R6)
    const pIns = v.inspectionBase + (s.permits.liquorOnPremise.valid ? 0 : v.inspectionExpired);
    if (s.r() < pIns) s.night.inspection = { tick: 24 + Math.floor(s.r() * 30), state: 'pending' };
    event(s, `Doors open at The Basement. Expected guests: ~${s.night.demand}.`);
    return { ok: true, msg: 'Club is open!' };
  }

  function clock(tick) {
    const m = DATA.venue.startHour * 60 + tick * DATA.venue.tickMinutes;
    const h = Math.floor(m / 60) % 24, mm = m % 60;
    return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }
  function event(s, msg, kind) { s.night.events.unshift({ time: clock(s.tick || 0), msg, kind: kind || 'info' }); }
  function addAlert(s, a) {
    a.id = s.night.nextAlert++; a.createdTick = s.tick; s.night.alerts.push(a);
    s.metrics.alertsTotal++; return a;
  }

  function newGuest(s) {
    const seg = pickWeighted(s.r, s.night.segW);
    return {
      id: s.night.nextId++, seg, sat: 60, drunk: 0,
      drinkMult: 0.6 + s.r() * 1.2, stay: 18 + Math.floor(s.r() * 26), inside: 0,
      underage: s.r() < 0.04, waited: 0,
    };
  }

  function dominantGenre(s) {
    const g = {};
    for (const x of s.night.guests) { const k = DATA.segments[x.seg].genre; g[k] = (g[k] || 0) + 1; }
    let best = null, n = -1; for (const k in g) if (g[k] > n) { best = k; n = g[k]; }
    return best;
  }

  function tick(s) {
    if (s.phase !== 'night') return;
    const v = DATA.venue, N = s.night, r = s.r;
    // deliveries from emergency restock
    for (const inc of s.incoming) if (inc.tick === s.tick) { s.stock[inc.drink] += inc.qty; event(s, `Emergency delivery: +${inc.qty} ${DATA.drinks[inc.drink].name}.`, 'good'); }

    // arrivals
    const exp = N.demand * N.arrivalCurve[s.tick];
    let n = Math.floor(exp) + (r() < exp % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) N.queue.push(newGuest(s));

    // door (R8, R10)
    const doorOpen = s.tick >= N.closedDoorUntil;
    const throughput = 8 + (s.security > 0 ? 4 : 0);
    let admitted = 0;
    while (doorOpen && N.queue.length && N.guests.length < v.capacity && admitted < throughput) {
      const g = N.queue.shift(); admitted++;
      if (g.underage && s.security > 0) { N.rejectedUnderage++; continue; }
      N.guests.push(g); N.admitted++; N.cover += v.cover;
    }
    for (const g of N.queue) { g.waited++; }
    // impatient queue leaves
    const before = N.queue.length;
    N.queue = N.queue.filter(g => g.waited < 6);
    if (before - N.queue.length > 0) { N.leftUnhappy += before - N.queue.length; }
    if (N.queue.length > 20 && !N.alerts.some(a => a.type === 'queue' && !a.done)) {
      addAlert(s, { type: 'queue', title: 'Long queue at the door', detail: `${N.queue.length} people waiting. Capacity ${v.capacity}.`, timed: false });
    }
    N.peakInside = Math.max(N.peakInside, N.guests.length);

    // ordering at the bar (R2)
    const happy = s.tick < N.happyHourUntil;
    const barCap = s.bartenders * v.barPerBartender;
    let served = 0;
    const orderers = [];
    for (const g of N.guests) {
      const p = 0.13 * g.drinkMult * (happy ? 1.3 : 1);
      if (r() < p) orderers.push(g);
    }
    for (const g of orderers) {
      if (served >= barCap) { g.sat -= 2; N.barBacklog++; continue; }
      const d = pickWeighted(r, DATA.segments[g.seg].pref);
      if (s.stock[d] > 0) {
        s.stock[d]--; served++; N.ordersServed++; N.cogs += DATA.drinks[d].cost;
        N.bar += Math.round(DATA.drinks[d].price * (happy ? 0.7 : 1));
        g.drunk += DATA.drinks[d].drunk;
      } else {
        g.sat -= 10; s.metrics.lostSales++;
        if (!N.outFlag[d]) {
          N.outFlag[d] = true; s.metrics.stockouts++;
          event(s, `OUT OF STOCK: ${DATA.drinks[d].name}.`, 'bad');
          addAlert(s, { type: 'stock', drink: d, title: `Out of stock: ${DATA.drinks[d].name}`, detail: 'Guests are leaving the bar unhappy.', timed: false });
        }
      }
    }
    if (orderers.length > barCap && s.tick % 6 === 0) event(s, `Bar is backed up (${orderers.length - barCap} waiting). Consider more bartenders.`, 'warn');
    // low stock warnings
    for (const d in s.stock) {
      const start = N.startStock[d];
      if (start > 0 && s.stock[d] > 0 && s.stock[d] < start * 0.2 && !N.lowStockFlag[d]) {
        N.lowStockFlag[d] = true;
        addAlert(s, { type: 'stock', drink: d, title: `${DATA.drinks[d].name} running low`, detail: `${s.stock[d]} left. Emergency restock costs 2x.`, timed: false });
      }
    }

    // DJ / satisfaction (R4)
    const dj = s.booked ? DATA.talent[s.booked] : null;
    const crowded = N.guests.length > v.capacity * 0.9;
    for (const g of N.guests) {
      g.inside++; g.drunk = Math.max(0, g.drunk - 0.5);
      if (dj) g.sat += (DATA.segments[g.seg].genre === dj.genre ? 1.2 : -0.5); else g.sat -= 0.8;
      if (crowded) g.sat -= 0.5;
      g.sat = clamp(g.sat, 0, 100);
    }

    // fights (R9)
    const patrol = Math.max(0, s.security - 1);
    const ratioLow = N.guests.length > 0 && (patrol === 0 || N.guests.length / patrol > 40);
    for (const g of N.guests) {
      if (g.drunk >= 80 && !g.fighting && r() < 0.008 * (ratioLow ? 3 : 1)) {
        g.fighting = true; s.metrics.fights++;
        event(s, 'Fight broke out on the dance floor!', 'bad');
        addAlert(s, { type: 'fight', guestId: g.id, title: 'Fight on the dance floor', detail: 'Send security within 3 updates (15 min) or Safety and Reputation drop.', timed: true, expires: s.tick + 3 });
        break;
      }
    }
    // expire timed alerts
    for (const a of N.alerts) {
      if (!a.done && a.timed && s.tick >= a.expires) {
        a.done = true; a.missed = true; s.metrics.alertsMissed++;
        if (a.type === 'fight') {
          s.metrics.fightsUnresolved++; s.safety = clamp(s.safety - 15, 0, 100);
          N.guests = N.guests.filter(g => g.id !== a.guestId);
          for (const g of N.guests) if (r() < 0.1) g.sat -= 10;
          event(s, 'Fight escalated. Safety -15, guests upset.', 'bad');
        }
      }
    }

    // inspection (R6, R7, R8, R16)
    if (N.inspection && N.inspection.state === 'pending' && s.tick === N.inspection.tick) {
      N.inspection.state = 'warning'; N.inspection.checkAt = s.tick + 3;
      event(s, 'Inspector has arrived! Check in 15 minutes.', 'warn');
      addAlert(s, { type: 'inspection', title: 'Inspector has arrived', detail: 'Compliance check in 3 updates. Make sure permits and capacity are in order.', timed: false, info: true });
    }
    if (N.inspection && N.inspection.state === 'warning' && s.tick === N.inspection.checkAt) {
      const issues = [];
      if (!s.permits.liquorOnPremise.valid) issues.push('Serving alcohol without a valid on-premise liquor license');
      if (!s.permits.crowd.valid && N.guests.length > v.crowdPermitThreshold) issues.push(`Over ${v.crowdPermitThreshold} guests without a crowd permit`);
      if (N.guests.some(g => g.underage)) issues.push('Underage guests inside (no ID check)');
      N.inspection.state = 'done'; N.inspection.issues = issues;
      if (issues.length) {
        s.violations += issues.length; N.fines += issues.length * v.fine;
        event(s, `Inspection failed: ${issues.length} violation(s), fine ${issues.length * v.fine} Coin.`, 'bad');
      } else event(s, 'Inspection passed. Clean record.', 'good');
    }

    // leaving
    const stay = [];
    for (const g of N.guests) {
      if (g.inside >= g.stay || (g.sat < 25 && r() < 0.2)) { N.left++; if (g.sat < 40) N.leftUnhappy++; s.metrics._satSum = (s.metrics._satSum || 0) + g.sat; s.metrics._satN = (s.metrics._satN || 0) + 1; }
      else stay.push(g);
    }
    N.guests = stay;

    s.tick++;
    if (s.tick >= v.ticks) finishNight(s);
  }

  // player night actions
  function resolveAlert(s, id) {
    const N = s.night; const a = N && N.alerts.find(x => x.id === id && !x.done);
    if (!a) return { ok: false, msg: 'Alert already closed.' };
    if (a.type === 'fight') {
      if (s.security - 1 < 1) return fail(s, 'nosecurity', 'No security available on the floor. Hire more for tomorrow.');
      a.done = true; s.metrics.alertsResolved++; s.metrics.responseTicks.push(s.tick - a.createdTick);
      const g = N.guests.find(x => x.id === a.guestId); if (g) { g.fighting = false; g.drunk = 40; }
      s.safety = clamp(s.safety - 2, 0, 100);
      event(s, 'Security broke up the fight.', 'good');
      return { ok: true, msg: 'Fight resolved.' };
    }
    a.done = true; s.metrics.alertsResolved++; s.metrics.responseTicks.push(s.tick - a.createdTick);
    return { ok: true, msg: 'Dismissed.' };
  }
  function emergencyRestock(s, drink, alertId) {
    const q = DATA.supplier.emergencyQty, cost = Math.round(q * DATA.drinks[drink].cost * DATA.supplier.emergencyMult);
    if (s.coin < cost) return fail(s, 'coin', `Not enough Coin: ${cost - s.coin} short.`);
    s.coin -= cost; s.night.emergency += cost - Math.round(cost / DATA.supplier.emergencyMult);
    s.incoming.push({ drink, qty: q, tick: s.tick + DATA.supplier.emergencyDelay });
    s.night.outFlag[drink] = false; s.night.lowStockFlag[drink] = false;
    if (alertId) resolveAlert(s, alertId);
    event(s, `Emergency restock ordered: ${q} ${DATA.drinks[drink].name} (${cost} Coin).`, 'warn');
    return { ok: true, msg: `Restock arriving in ${DATA.supplier.emergencyDelay * 5} min.` };
  }
  function ceoCall(s, kind) {
    if (s.metrics.ceoCallUsed) return fail(s, 'ceocall', 'CEO Call already used tonight.');
    s.metrics.ceoCallUsed = kind;
    if (kind === 'happyhour') { s.night.happyHourUntil = s.tick + 6; for (const g of s.night.guests) g.sat = clamp(g.sat + 10, 0, 100); event(s, 'CEO Call: Happy Hour! Prices -30% for 30 min.', 'good'); }
    if (kind === 'closedoor') { s.night.closedDoorUntil = s.tick + 6; event(s, 'CEO Call: Door closed for 30 min.', 'warn'); }
    return { ok: true, msg: 'CEO Call used.' };
  }

  // ---------- Night Report (R11, R12, R15) ----------
  function finishNight(s) {
    const v = DATA.venue, N = s.night;
    for (const g of N.guests) { s.metrics._satSum = (s.metrics._satSum || 0) + g.sat; s.metrics._satN = (s.metrics._satN || 0) + 1; }
    const avgSat = s.metrics._satN ? s.metrics._satSum / s.metrics._satN : 0;
    for (const a of N.alerts) if (!a.done && a.timed) { a.done = true; a.missed = true; s.metrics.alertsMissed++; }
    const gross = N.cover + N.bar;
    const tax = Math.round(gross * v.taxRate);
    const wages = s.security * v.securityWage + s.bartenders * v.bartenderWage;
    // accounting: inventory valued at base cost; COGS = units sold x base cost; supplier premiums are expenses
    const permitShare = Math.round(s.spend.permits / v.permitDays); // licenses last 30 days
    const dayCosts = s.spend.premium + s.spend.talent + s.spend.promo + permitShare;
    const nightCosts = tax + wages + v.rent + N.fines + N.emergency + N.cogs;
    const profit = gross - dayCosts - nightCosts;
    s.coin += gross - tax - wages - v.rent - N.fines; // purchases already paid in cash
    let repDelta;
    if (avgSat >= 70) repDelta = Math.min(8, 3 + Math.round((avgSat - 70) / 6));
    else if (avgSat >= 55) repDelta = 1;
    else if (avgSat >= 40) repDelta = 0;
    else repDelta = -5;
    repDelta -= 5 * s.metrics.fightsUnresolved;
    repDelta -= 3 * (N.inspection && N.inspection.issues ? N.inspection.issues.length : 0);
    s.rep = clamp(s.rep + repDelta, 0, 100);
    const objectives = [
      { id: 'liquor', text: 'Open with a valid liquor license', done: N.openedWithLiquor },
      { id: 'guests', text: 'Welcome 120+ guests', done: N.admitted >= 120 },
      { id: 'fights', text: 'No fight left unresolved', done: s.metrics.fightsUnresolved === 0 },
      { id: 'profit', text: 'End the night with a profit', done: profit > 0 },
    ];
    s.report = {
      guests: N.admitted, peakInside: N.peakInside, rejectedUnderage: N.rejectedUnderage, leftUnhappy: N.leftUnhappy,
      avgSat: Math.round(avgSat), cover: N.cover, bar: N.bar, gross, tax, wages, rent: v.rent, fines: N.fines,
      emergency: N.emergency, cogs: N.cogs, permitShare, dayCosts, spend: Object.assign({}, s.spend), profit, repDelta, rep: s.rep,
      violations: s.violations, inspection: N.inspection ? (N.inspection.issues || []) : null,
      stockouts: s.metrics.stockouts, lostSales: s.metrics.lostSales, fights: s.metrics.fights,
      fightsUnresolved: s.metrics.fightsUnresolved, ordersServed: N.ordersServed, barBacklog: N.barBacklog,
      objectives, objectivesDone: objectives.filter(o => o.done).length,
      dj: s.booked, promos: s.promos.slice(), security: s.security, bartenders: s.bartenders,
      explain: explain(s, avgSat, profit),
    };
    s.phase = 'report';
    return s.report;
  }

  function explain(s, avgSat, profit) {
    const N = s.night, out = [];
    const dj = s.booked ? DATA.talent[s.booked] : null;
    if (!dj) out.push('No DJ was booked, so satisfaction slowly dropped all night.');
    else {
      out.push(`${dj.name} played ${dj.genre}. Guests whose taste matched gained satisfaction; others lost it.`);
    }
    if (s.metrics.stockouts) out.push(`Stock ran out ${s.metrics.stockouts} time(s), causing ${s.metrics.lostSales} lost sales.`);
    if (N.barBacklog > 50) out.push(`The bar was overloaded (${N.barBacklog} delayed orders). More bartenders would help.`);
    if (s.metrics.fightsUnresolved) out.push(`${s.metrics.fightsUnresolved} fight(s) were not handled in time (-5 Reputation each).`);
    if (N.inspection && N.inspection.issues && N.inspection.issues.length) out.push(`Inspection found: ${N.inspection.issues.join('; ')}.`);
    if (N.leftUnhappy > 15) out.push(`${N.leftUnhappy} people left unhappy (long queue or poor experience).`);
    out.push(`Entertainment tax took 40% of gross revenue.`);
    if (profit < 0) out.push('Costs exceeded revenue tonight. Review promo and talent spending.');
    return out;
  }

  const api = { DATA, createScenario, orderStock, bookTalent, runPromo, renewPermit, setStaff, openClub, tick,
    resolveAlert, emergencyRestock, ceoCall, finishNight, expectedGuests, segmentWeights, clock, dominantGenre };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NyxSim = api;
})(typeof window !== 'undefined' ? window : globalThis);

