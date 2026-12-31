// Draws the nautical chart of Harrow Sound at the size of the screen.
'use strict';
const Chart = (() => {
  const INK = '#1d2c35', MAG = '#b3246b', FONT = '"Old Standard TT", "Times New Roman", serif';
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const shore = (m, x) => m.coastY(x) + (noise(x * .05, 3) - .5) * 9 + (noise(x * .16, 8) - .5) * 5;
  function depth(m, x, y) {
    let d = m.coastY(x) - y;
    for (const k of m.solid) d = Math.min(d, Math.hypot(x - k.x, y - k.y) - k.r * .95);
    return d + (noise(x * .012, y * .012) - .5) * 60 * Sim.clamp(d / 45, 0, 1) + (noise(x * .035, y * .035) - .5) * 14;
  }
  function blob(c, k, grow, seed) {
    c.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = k.r * grow * (.86 + .28 * noise(Math.cos(a) * 1.9 + seed, Math.sin(a) * 1.9 + seed)); c[i ? 'lineTo' : 'moveTo'](k.x + Math.cos(a) * q, k.y + Math.sin(a) * q); }
    c.closePath();
  }
  function draw(m, pw) {
    const S = pw / m.W, ph = Math.round(m.H * S), cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
    const c = cv.getContext('2d'), G = 7, gw = Math.ceil(m.W / G) + 2, gh = Math.ceil(m.H / G) + 2, g = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) g[j * gw + i] = depth(m, i * G, j * G);
    // depth tints and contour lines, pixel by pixel
    const im = c.createImageData(pw, ph), D = im.data, lv = [15, 42, 88], tint = [[142, 199, 209], [190, 221, 222], [224, 235, 226], [245, 241, 227]];
    for (let y = 0, o = 0; y < ph; y++) {
      const v = y / S / G, j = v | 0, b = v - j;
      for (let x = 0; x < pw; x++, o += 4) {
        const u = x / S / G, i = u | 0, a = u - i, q = j * gw + i, A = g[q], B = g[q + 1], C = g[q + gw], E = g[q + gw + 1];
        const h = (A * (1 - a) + B * a) * (1 - b) + (C * (1 - a) + E * a) * b, gx = B - A, gy = C - A, sl = Math.sqrt(gx * gx + gy * gy) / (G * S) + 1e-4;
        let t = h < lv[0] ? 0 : h < lv[1] ? 1 : h < lv[2] ? 2 : 3, line = 0;
        for (let n = 0; n < 3; n++) { const e = Math.abs(h - lv[n]) / sl; if (e < 1.1) line = Math.max(line, (1.1 - e) * (n ? .42 : .6)); }
        const p = tint[t]; D[o] = p[0] * (1 - line) + 40 * line; D[o + 1] = p[1] * (1 - line) + 80 * line; D[o + 2] = p[2] * (1 - line) + 96 * line; D[o + 3] = 255;
      }
    }
    c.putImageData(im, 0, 0); c.scale(S, S);
    const small = m.W < 1000, fs = small ? 1.35 : 1;

    // compass rose with its rhumb lines
    const rose = { x: m.W * (small ? .80 : .91), y: m.H * (small ? .36 : .18), r: small ? 74 : 82 };
    c.lineWidth = .5; c.strokeStyle = 'rgba(29,44,53,.2)';
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; c.beginPath(); c.moveTo(rose.x + Math.cos(a) * rose.r * 1.1, rose.y + Math.sin(a) * rose.r * 1.1); c.lineTo(rose.x + Math.cos(a) * 2600, rose.y + Math.sin(a) * 2600); c.stroke(); }
    c.save(); c.translate(rose.x, rose.y); c.strokeStyle = c.fillStyle = MAG; c.globalAlpha = .8;
    for (const [R, n, big] of [[rose.r, 72, 6], [rose.r * .68, 32, 4]]) {
      c.lineWidth = .8; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, l = i % big ? 4 : 9; c.beginPath(); c.moveTo(Math.cos(a) * R, Math.sin(a) * R); c.lineTo(Math.cos(a) * (R - l), Math.sin(a) * (R - l)); c.stroke(); }
    }
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, L = i % 2 ? rose.r * .36 : rose.r * .6, w = .32; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * L, Math.sin(a) * L); c.lineTo(Math.cos(a + s * w) * L * .28, Math.sin(a + s * w) * L * .28); c.closePath(); s > 0 ? c.fill() : c.stroke(); } }
    c.font = `700 17px ${FONT}`; c.textAlign = 'center'; c.fillText('N', 0, -rose.r - 6); c.restore();

    // soundings
    c.fillStyle = 'rgba(29,44,53,.72)'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const step = 62 * fs;
    for (let y = step * .6; y < m.H; y += step) for (let x = step * .5; x < m.W; x += step) {
      const X = x + (hash(x, y) - .5) * step * .75, Y = y + (hash(y, x) - .5) * step * .75, d = depth(m, X, Y);
      if (d < 10 || Math.hypot(X - rose.x, Y - rose.y) < rose.r * 1.15 || (X < (small ? 290 : 300) && Y < 105)) continue;
      if (m.rocks.some(k => k.name && Math.abs(X - k.x) < 70 * fs && Math.abs(Y - k.y - k.r - 13) < 16)) continue;
      c.font = `italic ${12.5 * fs}px ${FONT}`; c.fillText(Math.max(1, Math.round(d / 7 + hash(X, 1) * 3)), X, Y);
    }

    // the shore
    c.beginPath(); c.moveTo(-9, m.H + 9); for (let x = -9; x <= m.W + 9; x += 3) c.lineTo(x, shore(m, x)); c.lineTo(m.W + 9, m.H + 9); c.closePath();
    c.fillStyle = '#ecd693'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    c.lineWidth = .7; c.strokeStyle = 'rgba(29,44,53,.55)';
    for (let x = 0; x < m.W; x += 5) { const y = shore(m, x), s = shore(m, x + 4) - shore(m, x - 4); c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x - s * .7, y + 7 + hash(x, 2) * 6); c.stroke(); }
    // the town, its church and its two piers
    const h = m.harbour; c.fillStyle = INK;
    for (let i = 0; i < 46; i++) { const x = h.x + (hash(i, 5) - .5) * 270, y = shore(m, x) + 15 + hash(i, 6) * 32; if (Math.abs(x - h.x) < m.W * .046 || y > m.H - 6) continue; c.save(); c.translate(x, y); c.rotate((hash(i, 7) - .5) * .7); c.fillRect(-4, -2.5, 6 + hash(i, 8) * 5, 5); c.restore(); }
    for (const s of [-1, 1]) { const x = h.x + s * m.W * .043; c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, shore(m, x) + 6); c.lineTo(h.x + s * 25, h.y + 5); c.stroke(); c.strokeStyle = '#ecd693'; c.lineWidth = 2; c.stroke(); }
    c.fillStyle = INK; c.font = `700 ${17 * fs}px ${FONT}`; c.textAlign = 'left';
    const land = m.H - Math.max(16, (m.H - h.y) * .22);
    c.fillText('Harrow', h.x + m.W * .06, Math.min(land, shore(m, h.x + 90) + 60));

    // the rocks
    m.solid.forEach((k, i) => {
      blob(c, k, 1, i * 3.7); c.fillStyle = '#ecd693'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke();
      c.lineWidth = .7; c.strokeStyle = 'rgba(29,44,53,.6)';
      if (k.r > 17) for (let a = 0; a < 6.28; a += 5 / k.r) { const q = k.r * (.62 + hash(a, i) * .1), e = k.r * .34; c.beginPath(); c.moveTo(k.x + Math.cos(a) * q, k.y + Math.sin(a) * q); c.lineTo(k.x + Math.cos(a) * e, k.y + Math.sin(a) * e); c.stroke(); }
      c.fillStyle = 'rgba(29,44,53,.5)'; for (let n = 0; n < k.r * .9; n++) { const a = hash(n, i) * 6.28, q = k.r * (1.08 + hash(i, n) * .22); c.beginPath(); c.arc(k.x + Math.cos(a) * q, k.y + Math.sin(a) * q, .8, 0, 7); c.fill(); }
    });
    c.textAlign = 'center'; c.fillStyle = INK; c.strokeStyle = 'rgba(245,241,227,.85)'; c.lineWidth = 3.5; c.lineJoin = 'round';
    for (const k of m.rocks) if (k.name) { c.font = `italic ${15.5 * fs}px ${FONT}`; c.strokeText(k.name, k.x, k.y + k.r + 15 * fs); c.fillText(k.name, k.x, k.y + k.r + 15 * fs); }

    // title, in the clear water at the top left
    c.textAlign = 'left'; const tx = small ? 30 : 40, ty = small ? 52 : 56;
    c.font = `700 ${small ? 33 : 36}px ${FONT}`; c.strokeText('Harrow Sound', tx, ty); c.fillText('Harrow Sound', tx, ty);
    c.font = `italic ${15 * fs}px ${FONT}`; c.strokeText('Soundings in fathoms', tx + 1, ty + 28); c.fillText('Soundings in fathoms', tx + 1, ty + 28);

    // neatline with a scale of minutes
    c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(4, 4, m.W - 8, m.H - 8); c.strokeRect(12, 12, m.W - 24, m.H - 24);
    c.fillStyle = INK; for (let i = 0; i * 40 < m.W - 24; i += 2) for (const y of [6, m.H - 10]) c.fillRect(12 + i * 40, y, Math.min(40, m.W - 24 - i * 40), 4);
    for (let i = 0; i * 40 < m.H - 24; i += 2) for (const x of [6, m.W - 10]) c.fillRect(x, 12 + i * 40, 4, Math.min(40, m.H - 24 - i * 40));
    return cv;
  }
  return { draw, INK, MAG, FONT };
})();
