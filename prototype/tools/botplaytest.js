// Automated bot playtest: runs the prototype's sim core headless with 5 player strategies.
// Usage: node tools/botplaytest.js [nightsPerStrategy=1000] > data/bot.json
const S = require('../src/sim.js');
const N = +process.argv[2] || 1000;

const strategies = {
  Balanced: {
    day(s) {
      S.setStaff(s, 'security', 4); S.setStaff(s, 'bartenders', 4);
      S.orderStock(s, { vodka: 40, cocktail: 30, beer: 40 }, true);
      S.bookTalent(s, 'rhea'); S.runPromo(s, 'tiktok'); S.runPromo(s, 'instagram');
      S.renewPermit(s, 'liquorOnPremise');
    }, delay: () => 1, restock: true,
  },
  Matched: {
    day(s) {
      S.setStaff(s, 'security', 4); S.setStaff(s, 'bartenders', 4);
      S.orderStock(s, { whisky: 60, cocktail: 40 }, true);
      S.bookTalent(s, 'sol'); S.runPromo(s, 'instagram'); S.runPromo(s, 'influencer');
      S.renewPermit(s, 'liquorOnPremise');
    }, delay: () => 1, restock: true,
  },
  Risky: {
    day(s) {
      S.setStaff(s, 'security', 2); S.setStaff(s, 'bartenders', 3);
      S.bookTalent(s, 'rhea'); S.runPromo(s, 'influencer'); S.runPromo(s, 'tiktok'); S.runPromo(s, 'instagram'); S.runPromo(s, 'x');
    }, delay: () => 2, restock: false,
  },
  Safe: {
    day(s) {
      S.setStaff(s, 'security', 6); S.setStaff(s, 'bartenders', 4);
      S.renewPermit(s, 'liquorOnPremise'); S.renewPermit(s, 'crowd');
      S.orderStock(s, { beer: 60, soft: 20 }, true); S.bookTalent(s, 'kalu'); S.runPromo(s, 'posters');
    }, delay: () => 0, restock: true,
  },
  Novice: {
    day(s) {
      const r = s.r;
      S.setStaff(s, 'security', 1 + Math.floor(r() * 4)); S.setStaff(s, 'bartenders', 2 + Math.floor(r() * 3));
      const acts = [
        () => S.orderStock(s, { beer: 30, vodka: 20 }, r() < 0.5),
        () => S.bookTalent(s, ['kalu', 'sol', 'rhea', 'orion'][Math.floor(r() * 4)]),
        () => S.runPromo(s, Object.keys(S.DATA.channels)[Math.floor(r() * 5)]),
        () => S.renewPermit(s, ['liquorOnPremise', 'crowd'][Math.floor(r() * 2)]),
      ];
      for (let i = 0; i < 7; i++) acts[Math.floor(r() * acts.length)]();
    }, delay: (r) => Math.floor(r() * 5), restock: 'half',
  },
};

function play(name, seed) {
  const st = strategies[name], s = S.createScenario(seed);
  st.day(s); S.openClub(s);
  const pending = new Map();
  while (s.phase === 'night') {
    for (const a of s.night.alerts) {
      if (a.done) continue;
      if (!pending.has(a.id)) pending.set(a.id, s.tick + st.delay(s.r));
      if (s.tick >= pending.get(a.id)) {
        if (a.type === 'stock') {
          const doIt = st.restock === true || (st.restock === 'half' && s.r() < 0.5);
          if (doIt) S.emergencyRestock(s, a.drink, a.id); else S.resolveAlert(s, a.id);
        } else S.resolveAlert(s, a.id);
      }
    }
    S.tick(s);
  }
  return Object.assign({ invalid: s.metrics.invalidActions }, s.report);
}

const keys = ['guests', 'avgSat', 'gross', 'profit', 'repDelta', 'stockouts', 'lostSales', 'fights', 'fightsUnresolved', 'violations', 'barBacklog', 'leftUnhappy', 'invalid'];
const out = {};
for (const name of Object.keys(strategies)) {
  const acc = Object.fromEntries(keys.map(k => [k, 0]));
  let loss = 0, allObj = 0, violNights = 0, insp = 0;
  for (let i = 0; i < N; i++) {
    const r = play(name, 1000 + i);
    for (const k of keys) acc[k] += r[k];
    if (r.profit < 0) loss++; if (r.objectivesDone === 4) allObj++;
    if (r.violations > 0) violNights++; if (r.inspection) insp++;
  }
  out[name] = Object.fromEntries(keys.map(k => [k, +(acc[k] / N).toFixed(2)]));
  Object.assign(out[name], { lossRate: +(loss / N * 100).toFixed(1), allObjectivesRate: +(allObj / N * 100).toFixed(1), violationNightRate: +(violNights / N * 100).toFixed(1), inspectionRate: +(insp / N * 100).toFixed(1) });
}
console.log(JSON.stringify(out, null, 1));
