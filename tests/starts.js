// Every ship must start in reach of the lamp, with time to be turned if it is bound for a rock.
const S = require('../sim.js'); let bad = 0, all = 0, worst = 1e9, bound = 0;
for (const asp of [.5, .6, 1, 1.33, 1.6, 2.2]) { const map = S.layout(asp);
  for (let k = 0; k < 60; k++) for (let n = 0; n < 7; n++) { const g = new S.Game({ map, night: n, seed: k * 13 + 1 }); g.queue.forEach(q => { const s = g.spawn(q.kind), t = g.grace(s.x, s.y, s.h, s.speed); all++; if (t < 1e9) bound++; worst = Math.min(worst, t); if (t < S.GRACE) bad++; if (g.ships.length > 4) g.ships.shift(); }); } }
console.log(`${all} starts, ${bound} bound for a rock, ${bad} unfair, least time to act ${worst.toFixed(1)} s`); process.exit(bad ? 1 : 0);
