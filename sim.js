// Harrow Light: the rules of the sea. No drawing in here, so it can run headless.
'use strict';
const Sim = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // The chart. Positions are fractions of the sea, radii are world units.
  const AREA = 1.5e6;
  const LIGHT = { u: 0.5, v: 0.45, r: 40 };
  const HARBOUR = { u: 0.57, v: 0.905 };
  // Few and large, with wide water between. The lamp cannot shine through any of them.
  const ROCKS = [
    { u: .26, v: .36, r: 46, name: 'The Widow' },
    { u: .42, v: .19, r: 32, name: "Parson's Teeth" },
    { u: .69, v: .27, r: 48, name: 'Old Tom' },
    { u: .83, v: .55, r: 44, name: 'The Anvil' },
    { u: .16, v: .63, r: 40, name: 'Grey Sisters' },
    { u: .36, v: .72, r: 38, name: 'The Ploughman' }
  ];
  function coast(u) {
    let v = .905 + .018 * Math.sin(u * 9 + 1) + .010 * Math.sin(u * 23 + 2) + .005 * Math.sin(u * 61);
    v -= .06 * smooth(.22, 0, u) + .045 * smooth(.82, 1, u);
    const d = Math.abs(u - HARBOUR.u);
    v -= .02 * smooth(.12, .05, d);                 // headlands either side of the harbour
    v += .075 * smooth(.042, .026, d);              // the harbour itself
    return v;
  }

  const TYPES = {
    smack:   { speed: 21, turn: 1.0, len: 26, souls: [3, 6], what: 'fishing smack' },
    coaster: { speed: 26, turn: .75, len: 34, souls: [7, 14], what: 'coaster' },
    steamer: { speed: 37, turn: .60, len: 48, souls: [38, 90], what: 'steamer' },
    tender:  { speed: 24, turn: .80, len: 32, souls: [4, 4], what: 'relief tender' }
  };
  const NAMES = {
    smack: ['Marigold', 'Two Brothers', 'Nancy Pell', 'Petrel', 'Good Intent', 'Speedwell', 'Little Ada', 'Wren', 'Provider', 'Bonny Jean', 'Samphire', 'Kittiwake', 'Our Margaret', 'Sprat', 'Patience', 'Tern', 'Morning Star', 'Curlew', 'Sea Pink', 'Three Sisters', 'Dunlin', 'Merry Annie', 'Plover', 'Silver Spray', 'Guillemot', 'Honest Tom'],
    coaster: ['Hester Vane', 'Alderney', 'Lady Moss', 'Calloway', 'Bright Penny', 'Thomas Orr', 'Winterbourne', 'Persevere', 'Eliza Crane', 'Fairlight', 'Rosamund', 'Gannet', 'Old Dominion', 'Silver Thaw', 'Margaret Rose', 'Penhallow', 'Ellen Vannin', 'Caradoc', 'Annie Lisle', 'Westering', 'Tamsin Gray', 'Morwenna', 'Isolde', 'Harbinger', 'Kestrel', 'Lowland Lass', 'Grace Tully', 'Ironbridge'],
    steamer: ['Princess Maud', 'City of Ely', 'Corinthia', 'Northern Star', 'Duke of Rothes', 'Empress Hilda', 'Saint Brannock', 'Aurelia', 'Queen Adelaide', 'Lord Tennant', 'Minerva', 'Caledonia', 'Lady Ermintrude', 'Pride of Harrow', 'Belvedere'],
    tender: ['Constance']
  };

  // What each night brings.
  const NIGHTS = [
    { ships: 'sssc', gap: 11 },
    { ships: 'scsscs', gap: 7.6 },
    { ships: 'scscscs', gap: 7.4, fog: 3 },
    { ships: 'scsSscsSc', gap: 5.4 },
    { ships: 'csscSscscs', gap: 5, wreckers: 8 },
    { ships: 'scScscsScscs', gap: 5, storm: 1, fog: 1 },
    { ships: 'scScsscSscScscT', gap: 4.6, fog: 2, wreckers: 10, storm: .6, gutter: 1 }
  ];
  const KIND = { s: 'smack', c: 'coaster', S: 'steamer', T: 'tender' };

  // How much of the lamp gets past the islands to a point: 1 in open water, 0 in the shadow behind a rock.
  function open(m, x, y) {
    const { light } = m, dx = x - light.x, dy = y - light.y, dd = dx * dx + dy * dy + .01; let I = 1;
    for (const k of m.rocks) {
      const p = clamp(((k.x - light.x) * dx + (k.y - light.y) * dy) / dd, 0, 1);
      if (p < 1) I *= smooth(k.r * .55, k.r * .95, Math.hypot(light.x + dx * p - k.x, light.y + dy * p - k.y));
    }
    return I;
  }

  function layout(aspect) {
    const W = Math.sqrt(AREA * aspect), H = AREA / W;
    const rocks = ROCKS.map(k => ({ ...k, x: k.u * W, y: k.v * H }));
    const light = { x: LIGHT.u * W, y: LIGHT.v * H, r: LIGHT.r };
    const harbour = { x: HARBOUR.u * W, y: HARBOUR.v * H };
    const coastY = x => coast(clamp(x / W, 0, 1)) * H;
    const solid = rocks.concat({ ...light, name: 'your own rock' });
    const map = { W, H, rocks, light, harbour, coastY, solid };
    map.field = pilot(map);
    return map;
  }

  // Distance home from every square of water: what a captain can see to do when the light is on them.
  function pilot(m) {
    const C = 16, w = Math.ceil(m.W / C) + 1, h = Math.ceil(m.H / C) + 1, n = w * h;
    const cost = new Float32Array(n), dist = new Float64Array(n).fill(1e12);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i * C, y = j * C; let c = 1;
      for (const k of m.solid) { const d = Math.hypot(x - k.x, y - k.y) - k.r; if (d < 20) c = 1e6; else if (d < 52) c = Math.max(c, 1 + (52 - d) / 13); }
      const dc = m.coastY(x) - y;
      const nearHarbour = Math.hypot(x - m.harbour.x, y - m.harbour.y) < 70;
      if (!nearHarbour) { if (dc < 20) c = 1e6; else if (dc < 60) c = Math.max(c, 1 + (60 - dc) / 14); }
      else if (dc < 2) c = 1e6;
      cost[j * w + i] = c;
    }
    const heap = [], push = (d, i) => { let k = heap.length; heap.push([d, i]); while (k) { const p = k - 1 >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let k = 0; for (;;) { let a = 2 * k + 1; if (a >= heap.length) break; if (a + 1 < heap.length && heap[a + 1][0] < heap[a][0]) a++; if (heap[k][0] <= heap[a][0]) break; [heap[a], heap[k]] = [heap[k], heap[a]]; k = a; } } return top; };
    const s = Math.round(m.harbour.y / C) * w + Math.round(m.harbour.x / C);
    dist[s] = 0; push(0, s);
    while (heap.length) {
      const [d, i] = pop(); if (d > dist[i]) continue;
      const x = i % w, y = i / w | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const q = Y * w + X, nd = d + cost[q] * (dx && dy ? 1.414 : 1); if (nd < dist[q]) { dist[q] = nd; push(nd, q); }
      }
    }
    const clear = (x0, y0, x1, y1) => {
      const L = Math.hypot(x1 - x0, y1 - y0), k = Math.ceil(L / 10);
      for (let a = 1; a <= k; a++) { const c = cost[Math.round((y0 + (y1 - y0) * a / k) / C) * w + Math.round((x0 + (x1 - x0) * a / k) / C)]; if (!(c < 3)) return false; }
      return true;
    };
    // the furthest point on the way home that can be reached in a straight line
    function mark(x, y) {
      let i = clamp(Math.round(x / C), 0, w - 1), j = clamp(Math.round(y / C), 0, h - 1), best = null;
      for (let a = 0; a < 26; a++) {
        let bi = i, bj = j, bd = dist[j * w + i];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = i + dx, Y = j + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; if (dist[Y * w + X] < bd) { bd = dist[Y * w + X]; bi = X; bj = Y; } }
        if (bi === i && bj === j) break; i = bi; j = bj;
        if (!best || a < 2 || clear(x, y, i * C, j * C)) best = { x: i * C, y: j * C }; 
      }
      return best || m.harbour;
    }
    // What a captain picks when they can see: the clear bearing that gets them home soonest,
    // counting the time lost in turning. Without that cost they would double back for no reason.
    function plot(x, y, h, radius) {
      let best = null, bs = 1e9;
      const weigh = (X, Y) => {
        if (X < 0 || Y < 0 || X > m.W || Y > m.H || !clear(x, y, X, Y)) return;
        const v = dist[Math.round(Y / C) * w + Math.round(X / C)] + Math.hypot(X - x, Y - y) / C + Math.abs(wrap(Math.atan2(Y - y, X - x) - h)) * radius / C * 1.3;
        if (v < bs) { bs = v; best = { x: X, y: Y }; }
      };
      weigh(m.harbour.x, m.harbour.y);
      for (let i = 0; i < 40; i++) { const a = h + i * TAU / 40, c = Math.cos(a), n = Math.sin(a); for (const L of [radius * 1.5 + 20, radius + 110, radius + 200, radius + 300]) weigh(x + c * L, y + n * L); }
      return best || mark(x, y);
    }
    return { plot, clear };
  }

  const GRACE = 9; // seconds
  // Nightmare's oil, per second. Wide burns what a narrow beam burns on other levels, and narrow burns twice that.
  // The tank, and the speed it fills at, are the same as everywhere else. The lamp burns only while the keeper holds it lit, and the tank fills while
  // it is dark. Nobody gives orders here: a ship the lamp touches turns for home by itself.
  // With `flip` the lamp has a switch instead: it stays as it was left, and ships wait to be told, which takes a lit lamp.
  const HUNGRY = { wide: 15, thin: 30, tank: 100, refill: 5, douse: .5 }; // douse: seconds of light that put out a false one
  // Turning every ship by hand takes more light, so the switch has half as much oil again, and a second dark buys a second lit.
  const FLIP = { ...HUNGRY, flip: true, tank: 150, refill: 15 };
  // Harder levels put more ships in the same length of night. The tender still comes once, and last.
  const crowd = (list, times) => { const one = list.endsWith('T'), a = one ? list.slice(0, -1) : list; return Array.from({ length: Math.round(a.length * times) }, (_, i) => a[Math.min(a.length - 1, i / times | 0)]).join('') + (one ? 'T' : ''); };

  // One night for each calendar day, the same ships and weather for everybody. `day` is a date such as 2026-12-31.
  function daily(day) {
    const seed = [...day].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) >>> 0, 7), r = rng(seed), rules = { gap: 3 + r() * .6 }, sky = [];
    rules.ships = Array.from({ length: 22 + Math.floor(r() * 7) }, () => { const q = r(); return q < .42 ? 's' : q < .8 ? 'c' : 'S'; }).join('');
    const weather = [['fog', 'fog', 2 + Math.floor(r() * 2)], ['wreckers', 'false lights', 9], ['storm', 'a gale', .8], ['gutter', 'a failing lamp', 1]];
    for (let n = 1 + Math.floor(r() * 2.4); n--;) { const [k, name, v] = weather.splice(Math.floor(r() * weather.length), 1)[0]; rules[k] = v; sky.push(name); }
    const s = sky.length > 1 ? sky.slice(0, -1).join(', ') + ' and ' + sky.at(-1) : sky[0]; return { seed, rules, sky: s[0].toUpperCase() + s.slice(1) };
  }

  class Game {
    constructor(o) {
      this.map = o.map || layout(o.aspect || 1.5);
      this.night = o.night; this.endless = !!o.endless; this.crowd = o.crowd || 1;
      // Nightmare: a lamp that must be held lit, and ships that turn when it finds them.
      this.hungry = o.hungry || null; this.lamp = true; this.out = false; this.tank = this.hungry ? this.hungry.tank : 100; this.douse = this.hungry ? this.hungry.douse : 1.1;
      this.fixed = o.rules ? o.seed : null; this.count = 0;
      const n = this.rules = o.rules ? { ...o.rules } : o.endless ? { ships: '', gap: 8, fog: 0, wreckers: 0, storm: 0 } : { ...NIGHTS[o.night] };
      this.rand = rng(o.seed ?? 1000 + o.night * 77);
      this.t = 0; this.aim = -Math.PI / 2; this.spin = 0; this.focus = 0; this.oil = this.tank; this.power = 1; this.flash = 0;
      this.ships = []; this.done = []; this.events = []; this.fogs = []; this.lures = []; this.used = new Set();
      this.over = false; this.home = 0; this.lost = 0; this.wrecks = 0; this.nextBolt = 6; this.nextLure = 7; this.guttered = 0; this.nextGutter = 14;
      n.ships = crowd(n.ships, this.crowd); n.gap /= this.crowd;
      this.queue = [...n.ships].map((c, i) => ({ at: 1.5 + i * n.gap + (this.rand() - .5) * 2, kind: KIND[c] }));
      this.total = this.queue.length;
      for (let i = 0; i < (n.fog || 0); i++) this.addFog(true);
    }
    addFog(anywhere) {
      const r = this.rand, { W, H } = this.map, R = 130 + r() * 60, right = r() < .5;
      this.fogs.push({ x: anywhere ? (.12 + r() * .76) * W : right ? -R : W + R, y: (.12 + r() * .6) * H, r: R, vx: (right ? 1 : -1) * (5 + r() * 6), vy: (r() - .5) * 3, seed: r() * 99 });
    }
    // how brightly a point is lit, 0..1. The shader repeats this sum for every pixel.
    lightAt(x, y) {
      const { light } = this.map, dx = x - light.x, dy = y - light.y, d = Math.hypot(dx, dy);
      const glow = smooth(130, 70, d) * (this.hungry ? this.power : 1);
      const f = this.focus, half = .23 - .155 * f, reach = 640 + 560 * f;
      let I = smooth(half, half * .55, Math.abs(wrap(Math.atan2(dy, dx) - this.aim))) * smooth(reach, reach * .55, d) * this.power;
      if (I > .01) {
        I *= open(this.map, x, y);
        let through = 0;
        for (const c of this.fogs) { const ex = c.x - light.x, ey = c.y - light.y, along = (ex * dx + ey * dy) / d, q2 = c.r * c.r - (ex * ex + ey * ey - along * along); if (q2 > 0) { const h = Math.sqrt(q2); through += Math.max(0, Math.min(d, along + h) - Math.max(0, along - h)) / c.r; } }
        I *= Math.exp(-through * (1.0 - .72 * f));
      }
      return Math.max(I, glow, this.flash);
    }
    strike(x, y, pad = 0) {
      const m = this.map;
      for (const k of m.solid) { const dx = x - k.x, dy = y - k.y, q = k.r + pad; if (dx * dx + dy * dy < q * q) return k.name || this.near(k); }
      if (y > m.coastY(x) - pad && Math.hypot(x - m.harbour.x, y - m.harbour.y) > 45) return 'the shore';
      return null;
    }
    near(k) { let b = null, bd = 1e9; for (const r of this.map.rocks) if (r.name) { const d = Math.hypot(r.x - k.x, r.y - k.y); if (d < bd) { bd = d; b = r.name; } } return b; }
    // look along the bow: how far until something hard
    ahead(s, max) {
      const c = Math.cos(s.h), n = Math.sin(s.h), { W, H, harbour } = this.map;
      for (let d = 8; d < max; d += 8) { const x = s.x + c * d, y = s.y + n * d; if (Math.hypot(x - harbour.x, y - harbour.y) < 95) return { d, home: true }; if (x < 0 || y < 0 || x > W) return { d, off: true }; if (this.strike(x, y, 5)) return { d, hit: true }; }
      return { d: max };
    }
    // Seconds in which the lamp could reach a ship before it strikes, if it is left to hold this course.
    // Nothing if it starts in shadow, and no limit if the course is clear.
    grace(x, y, h, speed) {
      const m = this.map, c = Math.cos(h), n = Math.sin(h); if (open(m, x, y) < .8) return 0;
      let seen = 0;
      for (let d = 0; d < 2400; d += 8) { const X = x + c * d, Y = y + n * d; if (Math.hypot(X - m.harbour.x, Y - m.harbour.y) < 95) break; if (d && (X < 0 || Y < 0 || X > m.W)) break; if (this.strike(X, Y, 5)) return seen; if (open(m, X, Y) > .6) seen += 8 / speed; }
      return 1e9;
    }
    spawn(kind) {
      // on a daily watch each ship has its own dice, so nothing the keeper does changes who comes next
      const r = this.fixed == null ? this.rand : rng(this.fixed + ++this.count * 7919), m = this.map, T = TYPES[kind], tall = m.H / (m.W + m.H);
      const all = NAMES[kind], unused = all.filter(n => !this.used.has(n)), ashore = all.filter(n => !this.ships.some(s => s.name === n)), pool = unused.length ? unused : ashore.length ? ashore : all, name = pool[r() * pool.length | 0]; this.used.add(name);
      const speed = T.speed * (.93 + r() * .14); let x, y, h, best = null;
      // Every ship must start where the lamp can reach it, and if it is bound for a rock there must be
      // time to put that right. Keep looking until a fair place turns up; failing that, take the fairest seen.
      for (let tries = 0; tries < 80; tries++) {
        if (r() < tall * 1.1) { x = r() < .5 ? 6 : m.W - 6; y = (.08 + r() * .52) * m.H; } else { x = (.06 + r() * .88) * m.W; y = 6; }
        h = Math.atan2(m.harbour.y - y, m.harbour.x - x) + (r() - .5) * .5;
        const crowded = tries < 30 && this.ships.some(s => Math.hypot(s.x - x, s.y - y) < 190), grace = this.grace(x, y, h, speed);
        if (!crowded && (!best || grace > best.grace)) best = { x, y, h, grace };
        if (!crowded && grace >= GRACE) break;
      }
      ({ x, y, h } = best);
      const s = { kind, name, souls: T.souls[0] + Math.round(r() * (T.souls[1] - T.souls[0])), len: T.len, x, y, h, speed, sight: 0, lit: 0, track: [[x / m.W, y / m.H]], tick: 0, danger: 0, ring: 0, pace: 1, boost: 0, born: this.t };
      this.ships.push(s); this.events.push({ type: 'sighted', ship: s });
      return s;
    }
    // The keeper's word. Light lets a captain see; only a yes makes them turn. Said a moment early, it waits for the light.
    // A quick click makes the whole turn for home. Held longer, the ship turns only until it is let go, then runs straight on.
    // Either way, letting go gives it a short burst of speed.
    press(s) { this.release(); if (!s || s.fate) return; if (this.hungry && !this.hungry.flip) return; if (this.out) { this.events.push({ type: 'unlit', ship: s }); return; } this.grip = s; this.gripAt = this.t; if (s.sees) this.obey(s); else s.asked = this.t + 2; }
    release() {
      const s = this.grip; this.grip = null; if (!s || s.fate) return;
      if (this.t - this.gripAt > .35 && (s.yes || s.leg || s.hold)) { s.yes = false; s.mark = s.leg = s.hold = null; s.asked = 0; this.burst(s); } else s.due = true;
    }
    flick() { if (!this.hungry || !this.hungry.flip) return; if (this.out) { this.dry = false; this.lamp = true; } else { this.lamp = false; this.release(); } }
    order(s) { this.press(s); this.release(); }
    burst(s) { s.due = false; if (this.t - (s.burstAt ?? -99) > 5) { s.burstAt = this.t; s.boost = 1; } }
    obey(s) { s.asked = 0; if (s.yes) return; s.yes = true; s.yesAt = this.t; s.mark = null; this.events.push({ type: 'aye', ship: s }); }
    // Is this ship lit, and waiting to be told what to do?
    waiting(s) { return s.sees && !s.guided && !s.yes && !s.leg && !s.hold && !(s.look && s.look.home); }
    finish(s, fate, where) {
      const m = this.map; s.fate = fate; s.where = where; s.at = this.t; s.track.push([s.x / m.W, s.y / m.H]);
      this.ships.splice(this.ships.indexOf(s), 1); this.done.push(s);
      if (fate === 'home') { this.home += s.souls; this.oil = Math.min(this.tank, this.oil + 14); } else { this.lost += s.souls; this.wrecks++; }
      this.events.push({ type: fate, ship: s });
    }
    step(dt, input) {
      if (this.over) return; const m = this.map, r = this.rand, n = this.rules; this.t += dt;
      // the lamp is heavy: it follows the hand but takes a moment to swing
      if (input.aim != null) { const want = clamp(wrap(input.aim - this.aim) * 9, -3.4, 3.4); this.spin += (want - this.spin) * Math.min(1, dt * 12); }
      else { const want = (input.turn || 0) * 2.4; this.spin += (want - this.spin) * Math.min(1, dt * 9); }
      this.aim = wrap(this.aim + this.spin * dt);
      const want = input.focus && this.oil > 0 && !this.dry ? 1 : 0;
      this.focus += (want - this.focus) * Math.min(1, dt * 7);
      const u = this.hungry, on = !u || (u.flip ? this.lamp : !!(input.wide || input.focus)); if (u && !u.flip && !on) this.dry = false; const out = this.out = !on || (!!u && this.dry);
      this.oil = clamp(this.oil + (out ? u.refill : want ? (u ? -u.thin : -15) : u ? -u.wide : 5) * dt, 0, this.tank);
      if (this.oil <= 0 && !this.dry) { this.dry = true; if (u) this.release(); this.events.push({ type: 'dry' }); } if (u ? this.oil >= this.tank : this.oil > 22) this.dry = false;
      // a failing lamp, on the last night
      if (n.gutter) { this.nextGutter -= dt; if (this.nextGutter < 0) { this.guttered = 1.5; this.nextGutter = 13 + r() * 5; this.events.push({ type: 'gutter' }); } }
      this.guttered = Math.max(0, this.guttered - dt);
      this.power += ((out ? 0 : this.guttered > 0 ? .08 : 1) - this.power) * Math.min(1, dt * 9);

      if (this.endless) this.escalate(dt);
      while (this.queue.length && (this.queue[0].at <= this.t || (!this.ships.length && this.queue[0].at - this.t > 2.5 && this.t > 5))) this.spawn(this.queue.shift().kind);

      for (const f of this.fogs) { f.x += f.vx * dt; f.y += f.vy * dt; if (f.x < -f.r * 1.2) f.vx = Math.abs(f.vx); if (f.x > m.W + f.r * 1.2) f.vx = -Math.abs(f.vx); if (f.y < m.H * .1) f.vy = Math.abs(f.vy); if (f.y > m.H * .75) f.vy = -Math.abs(f.vy); }
      this.flash = Math.max(0, this.flash - dt * 1.5);
      let sx = 0, sy = 0;
      if (n.storm) {
        this.nextBolt -= dt; if (this.nextBolt < 0) { this.flash = 1; this.nextBolt = 8 + r() * 7; this.events.push({ type: 'bolt' }); }
        const w = this.t * .11 + 1; sx = Math.cos(w) * 7 * n.storm; sy = Math.sin(w) * 5 * n.storm;
      }
      this.wind = [sx, sy];
      if (n.wreckers) {
        this.nextLure -= dt;
        if (this.nextLure < 0 && this.lures.length < 2) {
          const c = m.rocks.filter(k => k.name && !this.lures.some(l => l.rock === k) && Math.hypot(k.x - m.harbour.x, k.y - m.harbour.y) > 180), k = c[r() * c.length | 0];
          const a = Math.atan2(m.light.y - k.y, m.light.x - k.x); // they stand on the side you can reach
          this.lures.push({ rock: k, x: k.x + Math.cos(a) * k.r * .5, y: k.y + Math.sin(a) * k.r * .5, heat: 0, age: 0 }); this.nextLure = n.wreckers * (.8 + r() * .5); this.events.push({ type: 'lure', rock: k });
        }
        for (let i = this.lures.length; i--;) { const l = this.lures[i]; l.age += dt; const I = this.lightAt(l.x, l.y); l.heat = clamp(l.heat + (I > .3 ? 1 : -.25) * dt, 0, 2); if (l.heat >= this.douse) { this.lures.splice(i, 1); this.events.push({ type: 'doused', x: l.x, y: l.y }); } }
      }

      for (const s of [...this.ships]) {
        s.lit = this.lightAt(s.x, s.y);
        const dh = Math.hypot(s.x - m.harbour.x, s.y - m.harbour.y);
        // captains keep their bearings for a second or so after the light has passed
        s.sight = clamp(s.sight + (s.lit > .28 ? 5 : -.85) * dt, 0, 1);
        const sees = s.sight > .05 || dh < 130, T = TYPES[s.kind];
        s.sees = sees; s.lured = null; if (this.grip === s) s.asked = this.t + .1; if (sees && (u && !u.flip ? !out && !this.flash && s.lit > .28 : s.asked > this.t && !out)) this.obey(s);
        if (s.due) { if (s.yes) this.burst(s); else if (!(s.asked > this.t)) s.due = false; }
        const guided = s.guided = dh < 130 || (sees && !!s.yes);
        let turn = 0, wantH = null; // nobody touches the wheel in the dark: dead ahead
        if (guided) {
          s.leg = s.hold = null;
          // hold to one mark until it is reached, shut off, or slipping past abeam
          const R = s.speed / T.turn; let k = s.mark;
          if (k) { const d = Math.hypot(k.x - s.x, k.y - s.y), off = Math.abs(wrap(Math.atan2(k.y - s.y, k.x - s.x) - s.h)); if (d < 34 || (d < R * 2 && off > .9) || !m.field.clear(s.x, s.y, k.x, k.y)) k = null; }
          if (!k) k = s.mark = m.field.plot(s.x, s.y, s.h, R);
          wantH = Math.atan2(k.y - s.y, k.x - s.x); }
        else {
          // Told to turn and then left in the dark, a captain sails to the point they had picked, puts the bow
          // on the harbour, and holds that heading. The time limit means nobody can circle a point they missed.
          const bearing = p => Math.atan2(p.y - s.y, p.x - s.x);
          if (s.mark) s.leg = { x: s.mark.x, y: s.mark.y, until: this.t + Math.hypot(s.mark.x - s.x, s.mark.y - s.y) / s.speed + 2 };
          s.mark = null; if (!sees) s.yes = false;
          if (s.leg) { const d = Math.hypot(s.leg.x - s.x, s.leg.y - s.y); if (d < 34 || this.t > s.leg.until || (d < s.speed / T.turn * 2.5 && Math.abs(wrap(bearing(s.leg) - s.h)) > .9)) { s.leg = null; s.hold = true; } }
          if (s.hold && Math.abs(wrap(bearing(m.harbour) - s.h)) < .02) s.hold = null;
          let best = sees || s.leg || s.hold ? 0 : 430; for (const l of this.lures) { const d = Math.hypot(l.x - s.x, l.y - s.y), off = Math.abs(wrap(Math.atan2(l.y - s.y, l.x - s.x) - s.h)); if (d < best && off < 1.3) { best = d; s.lured = l; } }
          if (s.lured) wantH = Math.atan2(s.lured.y - s.y, s.lured.x - s.x);
          else if (s.leg || s.hold) wantH = bearing(s.leg || m.harbour);
          else { const e = 30, out = (s.x < e && Math.cos(s.h) < .1) || (s.x > m.W - e && Math.cos(s.h) > -.1) || (s.y < e && Math.sin(s.h) < .1); if (out) wantH = Math.atan2(m.harbour.y - s.y, m.harbour.x - s.x); }
        }
        if (wantH != null) turn = clamp(wrap(wantH - s.h) * 4, -1, 1) * T.turn * (s.lured ? .45 : dh < 190 && guided ? 1.7 : 1); // near home the harbour pilot helps the big ones round
        // A burst fades in a second and a half. With the harbour open ahead a ship keeps up a faster pace all the way.
        // The wheel answers in step with the speed, so a fast ship turns no wider than a slow one.
        s.boost = Math.max(0, (s.boost || 0) - dt / 1.5);
        s.pace += ((s.homing && !s.lured ? 1.35 : 1) + .9 * s.boost - s.pace) * Math.min(1, dt * 6);
        s.h = wrap(s.h + turn * s.pace * dt);
        const slack = sees ? .25 : 1, v = s.speed * s.pace * (guided && dh < 150 ? .62 : 1);
        s.x += (Math.cos(s.h) * v + sx * slack) * dt; s.y += (Math.sin(s.h) * v + sy * slack) * dt;
        s.x = clamp(s.x, 2, m.W - 2); s.y = Math.max(s.y, 2);
        s.tick += dt; if (s.tick > .4) { s.tick = 0; s.track.push([s.x / m.W, s.y / m.H]); }
        if (!(s.watch > this.t)) { s.watch = this.t + .1; s.look = this.ahead(s, 340); s.homing = Math.abs(wrap(Math.atan2(m.harbour.y - s.y, m.harbour.x - s.x) - s.h)) < Math.atan2(80, dh) && m.field.clear(s.x, s.y, m.harbour.x, m.harbour.y); }
        s.danger = s.look.hit ? clamp(1 - (s.look.d / v - 1) / 7, 0, 1) : 0;
        if (s.danger > 0 && !guided) { s.ring -= dt; if (s.ring <= 0) { s.ring = 1.7 - s.danger; this.events.push({ type: 'ring', ship: s }); } }
        if (dh < 42) { this.finish(s, 'home'); continue; }
        const hit = this.strike(s.x, s.y, 5); if (hit) this.finish(s, 'lost', hit);
      }
      if (this.endless ? this.wrecks >= 3 : !this.queue.length && !this.ships.length) { this.over = true; this.events.push({ type: 'over' }); }
    }
    escalate(dt) {
      const n = this.rules, r = this.rand, k = this.t / 60;
      if (!this.queue.length) { const roll = r(); this.queue.push({ at: this.t + Math.max(3.4, 8.5 - k * .95) / this.crowd * (.8 + r() * .4), kind: roll < .5 ? 'smack' : roll < .82 ? 'coaster' : 'steamer' }); }
      if (this.fogs.length < Math.min(4, Math.floor(k / 1.1))) this.addFog();
      n.wreckers = k > 2 ? Math.max(9, 17 - k) : 0; n.storm = k > 3.2 ? Math.min(1.2, (k - 3.2) * .5) : 0;
    }
    // ships and fog keep their place on the chart when the window changes shape
    refit(map) {
      const a = map.W / this.map.W, b = map.H / this.map.H; this.map = map;
      for (const o of [...this.ships, ...this.fogs]) { o.x *= a; o.y *= b; o.mark = null; if (o.leg) { o.leg = null; o.hold = true; } }
      this.lures = this.lures.map(l => { const k = map.rocks.find(q => q.name === l.rock.name), g = Math.atan2(map.light.y - k.y, map.light.x - k.x); return { ...l, rock: k, x: k.x + Math.cos(g) * k.r * .5, y: k.y + Math.sin(g) * k.r * .5 }; });
    }
  }

  // A competent stand-in keeper: used for balancing and for the title screen.
  function keeper(g, skill = 1) {
    let next = 0, target = null, hold = false, asked = null, since = 0;
    return () => {
      if (g.t >= next || (target && target.fate)) {
        next = g.t + .9 - .5 * skill; let best = -1; const { light } = g.map; target = null; hold = false;
        for (const l of g.lures) { const v = 3 + l.heat * 2; if (v > best) { best = v; target = l; } }
        for (const s of g.ships) {
          const d = Math.hypot(s.x - light.x, s.y - light.y);
          const v = (s.look && s.look.hit ? 2 + s.danger * 6 : .4) + (s.lured ? 3 : 0) + s.souls * .004 - (s.guided || s.leg || s.hold ? 3 : 0) - Math.abs(wrap(Math.atan2(s.y - light.y, s.x - light.x) - g.aim)) * .25;
          if (v > best) { best = v; target = s; }
        }
        if (target) { const d = Math.hypot(target.x - light.x, target.y - light.y); hold = (d > 500 || (g.fogs.length && g.lightAt(target.x, target.y) < .3)) && g.oil > 12; }
      }
      // finding the ship and saying yes takes a hand a moment
      if ((!g.hungry || g.hungry.flip) && target && target.kind && g.waiting(target)) { if (asked !== target) { asked = target; since = g.t; } if (g.t - since > .5 - .25 * skill) { g.order(target); next = Math.min(next, g.t + .3); } } else asked = null;
      if (g.hungry && g.hungry.flip) { // switch the lamp off while nobody needs it
        const need = g.lures.length || g.ships.some(s => s.look && s.look.hit && !s.guided && !s.leg && !s.hold), worst = Math.max(0, ...g.ships.map(s => s.guided || s.leg || s.hold ? 0 : s.danger));
        if (g.out ? need && g.oil > (worst > .3 ? 12 : 40) : !need) g.flick();
      } else if (g.hungry) { // hold the lamp lit only on a ship or a false light that needs it
        if (!target) return { aim: g.aim + .3 }; const a = Math.atan2(target.y - g.map.light.y, target.x - g.map.light.x), need = !target.kind || !(target.yes || target.leg || target.hold), on = need && Math.abs(wrap(a - g.aim)) < .4;
        return { aim: a, wide: on && !hold, focus: on && hold };
      }
      return target ? { aim: Math.atan2(target.y - g.map.light.y, target.x - g.map.light.x), focus: hold } : { aim: g.aim + .3 };
    };
  }
  return { Game, daily, layout, open, GRACE, HUNGRY, FLIP, keeper, TYPES, NIGHTS, ROCKS, coast, HARBOUR, LIGHT, clamp, smooth, wrap, rng };
})();
if (typeof module !== 'undefined') module.exports = Sim;
