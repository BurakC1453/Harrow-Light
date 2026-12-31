// Everything you hear is made here: sea, wind, bells, horn, thunder. No recordings.
'use strict';
const Sound = (() => {
  let A = null, out, sea, wind, noiseBuf, on = true, vol = 1, step = 0;
  // the harbour bell plays the next note of this tune each time a ship gets home
  const TUNE = [0, 4, 7, 9, 7, 4, 2, 0, 4, 7, 12, 9, 7, 4, 2, 4, 0];
  const hz = n => 293.66 * 2 ** (n / 12);
  function start() {
    if (A) { A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    A = new C(); out = A.createGain(); out.gain.value = on ? .8 * vol : 0; const comp = A.createDynamicsCompressor(); out.connect(comp); comp.connect(A.destination);
    noiseBuf = A.createBuffer(1, A.sampleRate * 4, A.sampleRate); const d = noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .1; d[i] = b * 2.4; }
    const bed = (type, f, q, g, lfo, depth) => { const s = A.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = A.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const G = A.createGain(); G.gain.value = g; const o = A.createOscillator(), og = A.createGain(); o.frequency.value = lfo; og.gain.value = depth; o.connect(og); og.connect(G.gain); o.start(); s.connect(fl); fl.connect(G); G.connect(out); s.start(); return G; };
    sea = bed('lowpass', 520, .4, .20, .11, .08); wind = bed('bandpass', 700, 2.2, 0, .17, 0);
  }
  function tone(f, t, len, vol, type = 'sine', to) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .05); }
  function bell(f, t, vol, len = 3) { [[1, 1], [2.0, .5], [2.76, .32], [5.4, .13]].forEach(([k, v]) => tone(f * k, t, len / Math.sqrt(k), vol * v)); }
  function burst(t, len, vol, f0, f1) { const s = A.createBufferSource(); s.buffer = noiseBuf; const fl = A.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + len); const g = A.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 2, len); }
  function horn(t, vol) { for (const f of [87, 131, 174.6]) { const o = A.createOscillator(), g = A.createGain(), l = A.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = 420; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .35); g.gain.setValueAtTime(vol, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 2.3); o.connect(l); l.connect(g); g.connect(out); o.start(t); o.stop(t + 2.4); } }
  const say = {
    home: t => bell(hz(TUNE[step++ % TUNE.length]), t, .17),
    aye: t => { bell(hz(7) * 2, t, .05, .5); bell(hz(12) * 2, t + .11, .05, .7); },
    ring: (t, near) => { bell(1180, t, .025 + near * .05, .5); },
    lost: t => { burst(t, 1.5, 1.1, 900, 70); tone(82, t, 1.3, .4, 'triangle', 38); burst(t + .28, .5, .6, 2400, 300); },
    lure: t => { tone(196, t, .9, .06, 'triangle', 185); tone(207, t, .9, .06, 'triangle', 190); },
    doused: t => burst(t, .5, .5, 3800, 700),
    dry: t => tone(150, t, .5, .14, 'triangle', 90),
    gutter: t => { tone(220, t, .8, .08, 'triangle', 70); burst(t, .3, .3, 1500, 300); },
    bolt: t => { burst(t + .35, 3.4, 1.3, 420, 50); burst(t + .9, 2.4, .7, 260, 40); },
    horn: t => horn(t, .06),
    dawn: t => [0, 4, 7, 12, 16].forEach((n, i) => bell(hz(n) / 2, t + i * .42, .1, 4))
  };
  return {
    start, play(n, x) { if (A && on && say[n]) say[n](A.currentTime + .01, x); },
    weather(storm, fog) { if (!A) return; sea.gain.setTargetAtTime(.20 + storm * .22, A.currentTime, 1); wind.gain.setTargetAtTime(storm * .32 + (fog ? .03 : 0), A.currentTime, 1.5); },
    tune() { step = 0; }, hush(p) { if (A) p ? A.suspend() : A.resume(); },
    set(v, loud = vol) { on = v; vol = loud; if (A) out.gain.setTargetAtTime(v ? .8 * vol : 0, A.currentTime, .05); }, get on() { return on; }
  };
})();
