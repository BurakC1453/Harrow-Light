// The daily watch: the same for everyone on one date, different the next day, and fair to play.
const S = require('../sim.js'), map = S.layout(+process.argv[2] || 1.6), DAYS = +process.argv[3] || 60;
let same = 0, unfair = 0, ships = 0, home = 0, worst = 1, dup = 0; const seen = new Set(), skies = {};
const play = (d, skill) => { const g = new S.Game({ map, night: 0, seed: d.seed, rules: d.rules }), f = S.keeper(g, skill), names = [], spawn = g.spawn; g.spawn = function (k) { const s = spawn.call(this, k); names.push(s.kind + s.name); if (this.grace(s.x, s.y, s.h, s.speed) < S.GRACE) unfair++; return s; }; while (!g.over && g.t < 300) g.step(1 / 30, f()); return { g, names: names.join() }; };
for (let i = 0; i < DAYS; i++) {
  const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), d = S.daily(day), a = play(d, 1), b = play(S.daily(day), -1);
  if (a.names === b.names) same++; if (new Set(a.names.split(',')).size !== a.g.total) dup++; seen.add(JSON.stringify(d.rules)); skies[d.sky] = (skies[d.sky] || 0) + 1;
  const h = a.g.done.filter(s => s.fate === 'home').length; home += h; ships += a.g.total; worst = Math.min(worst, h / a.g.total);
}
console.log(`${DAYS} days: ${same} with the same ships for a good and a poor keeper, ${seen.size} different nights, ${unfair} unfair starts, ${dup} with a repeated name`);
console.log(`a good keeper saves ${(100 * home / ships).toFixed(0)}% on average, ${(100 * worst).toFixed(0)}% on the worst day`); console.log(skies);
