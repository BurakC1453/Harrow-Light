// A ship in the dark must hold its heading exactly, unless it has been told to turn, or a false light, the edge of the chart or the harbour turns it.
const S = require('../sim.js'); let steps = 0, bad = 0;
for (const asp of [.6, 1, 1.6]) { const map = S.layout(asp);
  for (let n = 0; n < 7; n++) for (let k = 0; k < 6; k++) { const g = new S.Game({ map, night: n, seed: k * 31 + 5, crowd: 1 + k % 4 }), f = S.keeper(g, 0);
    while (!g.over && g.t < 240) { const was = new Map(g.ships.map(s => [s, s.h])), told = new Set(g.ships.filter(s => s.guided || s.leg || s.hold)); g.step(1 / 30, f());
      for (const [s, h] of was) { if (s.guided || s.leg || s.hold || told.has(s) || s.lured || s.x < 32 || s.y < 32 || s.x > map.W - 32) continue; steps++; if (Math.abs(S.wrap(s.h - h)) > 1e-9) bad++; } } } }
console.log(`${steps} moments without an order, ${bad} with any turn`); process.exit(bad ? 1 : 0);
