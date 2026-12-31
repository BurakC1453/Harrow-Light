// Screens, input and everything drawn on top of the sea.
'use strict';
const $ = id => document.getElementById(id), stage = $('stage'), over = $('over'), x = over.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const { INK, MAG, FONT } = Chart, { clamp } = Sim, PALE = '#dfe9e2';
let map, game, view, mode = 'title', bot = null, paused = false, dawn = 0, clock = 0, tracks = [], inkT = 0, marks = [], puffs = [], tips = [], sayT = 0, k = 1, big = 1;
const input = { aim: null, focus: false, turn: 0 }, keys = new Set();
const KEY = 'harrow-light', save = { week: [], best: 0, sound: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { }
// Each level keeps its own week and its own best long watch. Normal's stay where they were before there were levels.
const LEVELS = [{ name: 'Normal', crowd: 1, note: 'The watch as Pruett kept it.' }, { name: 'Hard', crowd: 2, note: 'Twice the ships.' }, { name: 'Impossible', crowd: 3, note: 'Three times the ships.' }, { name: 'Nightmare', crowd: 3, hungry: Sim.HUNGRY, note: 'Three times the ships. The lamp burns only while you hold it lit.' }];
// Nightmare comes in two kinds, each with its own saves: hold the lamp lit, or work a switch and turn the ships yourself.
const FLIP = { ...LEVELS[3], hungry: Sim.FLIP, note: 'Three times the ships, a lamp with a switch, and you turn the ships.' };
const flip = () => save.level === 3 && save.kind === 'switch', touch = matchMedia('(pointer:coarse)').matches;
if (!LEVELS[save.level]) save.level = 0;
if (!save.runs || typeof save.runs !== 'object') save.runs = {};
const run = () => save.level ? save.runs[flip() ? '3s' : save.level] ||= { week: [], best: 0 } : save, level = () => flip() ? FLIP : LEVELS[save.level], tag = () => save.level ? ', ' + level().name : '';
for (const w of [save, ...Object.values(save.runs)]) if (w && (!Array.isArray(w.week) || w.week.length > 7 || [...w.week].some(n => !n || !Array.isArray(n.ships)))) w.week = [];
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const souls = n => n === 1 ? '1 soul' : n + ' souls';
const hour = t => { const m = Math.round((21 + 9 * (1 - Math.exp(-t / 65))) * 60) % 1440, h = m / 60 | 0; return `${h % 12 || 12}.${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

function fit() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 2); over.width = w * dpr; over.height = h * dpr;
  const gd = Math.min(dpr, 1.5), g = $('gl'); g.width = w * gd; g.height = h * gd;
  map = Sim.layout(w / h); if (game) game.refit(map);
  k = w / map.W; big = clamp(1.05 / k, 1.25, 1.95);
  view.load(Chart.draw(map, Math.round(Math.min(w * dpr, view.max, h > w ? 1500 : 2600))));
}

/* screens */
function card(cls, html, acts) {
  const c = $('card'); c.className = cls; c.hidden = false; c.innerHTML = html + '<div class="row"></div>'; c.scrollTop = 0;
  const row = c.querySelector('.row'); acts.forEach(([label, fn], i) => { const b = document.createElement('button'); b.textContent = label; if (!i) b.className = 'go'; b.onclick = () => { Sound.start(); fn(); }; row.append(b); });
  if (cls === 'title') c.insertAdjacentHTML('beforeend', `<small>${flip() ? 'Aim with the mouse, a finger or the arrow keys. Press F, the mouse wheel or the lamp button to switch the lamp. Click a lit ship to turn it. Hold the right button or the space bar for a narrow beam.' : level().hungry ? 'Aim with the mouse, a finger or the arrow keys. Hold the left button, a finger or Enter to light the lamp, and the right button, Narrow or the space bar for a narrow beam. Let go to fill the oil.' : 'Aim with the mouse, a finger or the arrow keys. Click a ship, or light it and press Enter, to turn it for home. Hold the right button or the space bar to narrow the beam.'} Sound helps.</small>`);
  row.firstChild.focus({ preventScroll: true });
}
const play = on => { document.body.classList.toggle('play', on); $('pause').hidden = !on; if (on) { $('card').hidden = true; stage.focus({ preventScroll: true }); } };
function title() {
  mode = 'title'; play(false); dawn = 0; tracks = []; marks = []; game = new Sim.Game({ map, night: 3, seed: Date.now() % 1e6 }); bot = Sim.keeper(game, .6); for (let i = 0; i < 500; i++) game.step(.03, bot());
  Sound.weather(0, 0); $('day').textContent = 'Harrow Light'; $('clock').textContent = $('tally').textContent = ''; menu();
}
// The three level buttons, on the title screen and before a long watch. Choosing one draws that screen again.
const picker = () => `<div class="levels" role="group" aria-label="Difficulty">${LEVELS.map((l, i) => `<button aria-pressed="${i === save.level}">${l.name}</button>`).join('')}</div>${save.level === 3 ? `<div class="levels kinds" role="group" aria-label="Lamp"><button aria-pressed="${!flip()}">Hold</button><button aria-pressed="${flip()}">Switch</button></div>` : ''}`;
const pick = again => document.querySelectorAll('.levels button').forEach((b, i) => b.onclick = () => { Sound.start(); if (i < 4) save.level = i; else save.kind = i === 5 ? 'switch' : 'hold'; store(); again(); document.querySelectorAll('.levels button')[i].focus({ preventScroll: true }); });
function menu() {
  const n = run().week.length, best = run().best, acts = [];
  if (n && n < 7) acts.push([`Go on to ${STORY[n].day}`, () => log(n)]);
  if (n === 7) acts.push(['See the week', ending]);
  acts.push([n ? 'Start the week again' : 'Take the watch', () => log(0)], ['The long watch', longLog]);
  card('title', `<h1>Harrow Light</h1><p>You have the chart. The ships don't. Seven nights to light them home.</p>${picker()}<p class="note">${level().note}${best ? ` Your best long watch brought ${souls(best)} home.` : ''}</p>`, acts);
  pick(menu);
}
function calmSea(n) { game = new Sim.Game({ map, night: n }); game.queue = []; game.over = true; bot = null; marks = []; tracks = []; }
function log(n) {
  mode = 'log'; play(false); dawn = 0; calmSea(n); const s = STORY[n];
  $('day').textContent = s.day + tag(); $('clock').textContent = '9.00 pm'; $('tally').textContent = '';
  card('', `<h2>${s.day}</h2><p class="sky">${s.sky}</p>${s.log.map(p => `<p>${p}</p>`).join('')}<p class="how">${flip() && n < 2 ? 'Press F to switch the lamp on and off. It burns oil whenever it is on and fills when it is off. Click a lit ship to turn it.' : level().hungry && n < 2 ? 'Hold left for a wide beam, right for a narrow one, and let go to fill the oil. Any ship the light touches turns for home by itself.' : s.how}</p>`, [['Light the lamp', () => begin(n)], ['Leave the rock', title]]);
}
function longLog() {
  mode = 'log'; play(false); dawn = 0; calmSea(0); $('day').textContent = 'The long watch' + tag(); $('clock').textContent = $('tally').textContent = '';
  card('', `<h2>The long watch</h2><p class="sky">Worsening</p><p>No dawn and no story. Ships keep coming, faster all the time, and the weather comes with them.</p>${picker()}<p class="note">${['Ships at the usual pace.', 'Ships come twice as often.', 'Ships come three times as often.', flip() ? 'Ships come three times as often. The lamp has a switch, and you turn the ships.' : 'Ships come three times as often. The lamp burns only while you hold it lit.'][save.level]} ${run().best ? `Your best is ${souls(run().best)} home.` : 'No watch kept yet.'}</p><p class="how">Three wrecks and the watch is over.</p>`, [['Light the lamp', () => begin(-1)], ['Leave the rock', title]]);
  pick(longLog);
}
function begin(n) {
  mode = 'play'; game = new Sim.Game({ map, night: Math.max(n, 0), endless: n < 0, crowd: level().crowd, hungry: level().hungry, seed: Math.random() * 1e6 | 0 }); game.aim = -1.2; document.body.classList.toggle('flip', flip()); bot = null; marks = []; puffs = []; tracks = []; dawn = 0; paused = false; input.focus = input.wide = false; input.aim = null; input.turn = 0; keys.clear();
  Sound.tune(); Sound.play('horn'); play(true);
  tips = n === 0 ? [[1, 'Hold the left button on a ship to turn it. Let go when its course is clear.'], [9, 'Leave a ship alone and it goes straight on. The dotted line shows where. Pink means rocks.'], [19, 'A ringing ship is about to strike. Click it.'], [30, 'Once a ship has turned, leave it and find the next.']]
    : n === 1 ? [[2, matchMedia('(pointer:coarse)').matches ? 'Hold Narrow with your other thumb to reach the far edges.' : 'Hold the right mouse button or the space bar to reach the far edges.']] : [];
  if (flip()) tips = [[1, touch ? 'Tap Lamp off to save oil. The tank fills in the dark.' : 'Press F to switch the lamp off and save oil. The tank fills in the dark.'], [9, 'Turn ships yourself, but only while the lamp is on.']];
  else if (game.hungry) tips = touch ? [[1, 'Touch the sea to light the lamp. Any ship it finds turns for home by itself.'], [9, 'Lift your finger to put it out. The oil fills up in the dark.'], [17, 'Hold Narrow for a thin beam. It burns oil twice as fast.']]
    : [[1, 'Hold the left button to light the lamp. Any ship it finds turns for home by itself.'], [9, 'Let go to put it out. The oil fills up in the dark.'], [17, 'Hold the right button for a thin beam. It burns oil twice as fast.']];
}
function finish() {
  play(false); $('say').className = ''; input.focus = false; mode = 'dawn'; clock = 0; inkT = 0; Sound.weather(0, 0); Sound.play('dawn');
  const ships = game.done.map(s => ({ name: s.name, kind: s.kind, souls: s.souls, fate: s.fate, where: s.where || '', at: hour(s.at), track: s.track.filter((_, i, a) => i % 3 === 0 || i === a.length - 1).map(p => p.map(v => +v.toFixed(3))) }));
  tracks = ships; game.rec = { home: game.home, lost: game.lost, ships };
  if (game.endless) { game.record = game.home > run().best; run().best = Math.max(run().best, game.home); } else run().week[game.night] = game.rec, run().week.length = game.night + 1;
  store();
}
const roll = ships => `<ul>${ships.map(s => `<li class="${s.fate}"><span><i>${esc(s.name)}</i>, ${s.souls} aboard</span><span>${s.fate === 'home' ? 'home ' + s.at : 'lost on ' + esc(s.where).replace(/^The/, 'the')}</span></li>`).join('')}</ul>`;
function report() {
  mode = 'report'; const r = game.rec, n = game.night, sunk = r.ships.filter(s => s.fate === 'lost').length;
  if (game.endless) return card('', `<h2>${souls(r.home)} home</h2><p class="sky">${game.record ? 'Your best long watch yet' : 'Your best is ' + run().best}</p><p>You kept the light for ${Math.floor(game.t / 60)} min ${Math.floor(game.t % 60)} s. ${r.ships.length - sunk} ships came in.</p>`, [['Keep it again', () => begin(-1)], ['Leave the rock', title]]);
  const head = !sunk ? 'All home' : r.home ? `${souls(r.lost)} lost` : 'None came home';
  card('', `<h2>${head}</h2><p class="sky">${STORY[n].day} night. ${sunk ? souls(r.home) + ' brought in.' : souls(r.home) + ', and not one wet foot.'}</p>${roll(r.ships)}`,
    [n < 6 ? [`Go on to ${STORY[n + 1].day}`, () => log(n + 1)] : ['Close the log', ending], ['Keep it again', () => log(n)]]);
}
function ending() {
  mode = 'end'; play(false); if (!game || game.night !== 6) calmSea(6); game.fogs = []; dawn = 1; inkT = 0; tracks = run().week.flatMap(w => w.ships); marks = [];
  const home = run().week.reduce((a, w) => a + w.home, 0), lost = run().week.reduce((a, w) => a + w.lost, 0), t = tracks.find(s => s.kind === 'tender'), e = ENDINGS[t && t.fate === 'lost' ? 'lost' : 'home'];
  $('day').textContent = 'The week' + tag(); $('clock').textContent = ''; $('tally').textContent = '';
  card('', `<h2>${souls(home)} home</h2><p class="sky">${lost ? souls(lost) + ' lost' : 'Nobody lost, all week'}</p>${e.map(p => `<p>${p}</p>`).join('')}<ul>${run().week.map((w, i) => `<li class="${w.lost ? 'lost' : ''}"><span>${STORY[i].day}</span><span>${w.home} home${w.lost ? `, ${w.lost} lost` : ''}</span></li>`).join('')}</ul>`,
    [['Look at the chart', () => { $('card').hidden = true; mode = 'look'; say('Every course of the week. Click or press a key to come back.', 5); }], ['Leave the rock', title]]);
}
function pause(on) {
  if (mode !== 'play' || paused === on) return; paused = on; input.focus = input.wide = false; if (on) game.release(); $('narrow').className = ''; Sound.hush(on);
  if (on) card('', '<h2>Paused</h2><p>The ships are holding still for you.</p>', [['Back to the lamp', () => pause(false)], ['Give up the night', () => { paused = false; title(); }]]); else { $('card').hidden = true; stage.focus({ preventScroll: true }); }
}
function say(t, secs = 3.6) { $('say').textContent = t; $('say').className = 'on'; sayT = secs; }

/* input */
const point = e => { const r = stage.getBoundingClientRect(); input.aim = Math.atan2((e.clientY - r.top) / k - map.light.y, (e.clientX - r.left) / k - map.light.x); };
// The ship under the pointer, with some room for a shaky hand.
let hover = null;
function shipAt(e) {
  const r = stage.getBoundingClientRect(), X = (e.clientX - r.left) / k, Y = (e.clientY - r.top) / k; let best = null, bd = Math.max(34 * big, 26 / k);
  for (const s of game.ships) { const d = Math.hypot(X - s.x, Y - s.y); if (d < bd) { bd = d; best = s; } }
  return best;
}
const press = e => { if (mode === 'play' && !paused) game.press(shipAt(e)); return game.grip; };
let finger = null; const inCard = e => e.target.closest('#card,#narrow,#lamp');
stage.addEventListener('pointerdown', e => {
  if (mode === 'look') return ending(); if (inCard(e) || mode !== 'play' || e.pointerType === 'mouse') return; e.preventDefault(); stage.focus({ preventScroll: true });
  document.body.classList.add('touch'); if (finger === null) { finger = e.pointerId; point(e); press(e); input.wide = true; } else input.focus = true;
});
addEventListener('pointermove', e => { if (mode === 'play' && !paused && (e.pointerType === 'mouse' || e.pointerId === finger)) { point(e); hover = e.pointerType === 'mouse' ? e : null; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === finger) { finger = null; input.wide = false; if (n === 'pointerup' && !game.grip) press(e); game.release(); } else if (e.pointerType !== 'mouse' && !$('narrow').className) input.focus = false; });
// The mouse has two separate jobs. Left click on a ship turns it and leaves the beam alone.
// Holding it turns the ship only until the button comes up. The right button narrows the beam for as long as it is held.

// On Nightmare the left button holds the wide beam lit instead, wherever it is pressed.
const squeeze = e => { input.focus = !!(e.buttons & 2) || keys.has(' '); input.wide = !!(e.buttons & 1) || keys.has('enter'); };
stage.addEventListener('mousedown', e => { if (mode !== 'play' || paused || inCard(e)) return; e.preventDefault(); stage.focus({ preventScroll: true }); point(e); if (e.button === 0) press(e); if (e.button === 1) game.flick(); squeeze(e); });
addEventListener('mouseup', e => { if (e.button === 0 && game) game.release(); if (mode === 'play' && !$('narrow').className) squeeze(e); });
const nb = $('narrow'), rel = () => { nb.className = ''; input.focus = false; };
nb.addEventListener('pointerdown', e => { e.preventDefault(); nb.className = 'held'; input.focus = true; nb.setPointerCapture(e.pointerId); }); nb.addEventListener('pointerup', rel); nb.addEventListener('pointercancel', rel);
$('lamp').addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'play' && !paused) game.flick(); });
stage.addEventListener('contextmenu', e => e.preventDefault());
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
addEventListener('keydown', e => {
  if (mode === 'look') return ending(); if (mode !== 'play') return;
  if (e.key === 'Escape' || e.key === 'p') { e.preventDefault(); return pause(!paused); } if (paused || e.target.tagName === 'BUTTON') return;
  if (e.key === 'Enter' || e.key === 'y') { // turn the lit ship nearest the middle of the beam
    e.preventDefault(); if (e.repeat) return; if (game.hungry && !game.hungry.flip) { keys.add('enter'); input.wide = true; return; } const off = s => Math.abs(Sim.wrap(Math.atan2(s.y - map.light.y, s.x - map.light.x) - game.aim)), s = game.ships.filter(s => game.waiting(s)).sort((a, b) => off(a) - off(b))[0]; if (s) game.press(s); return;
  }
  if (/^Arrow|^ $/.test(e.key)) e.preventDefault();  if (e.key.toLowerCase() === 'f' && !e.repeat) game.flick(); keys.add(e.key.toLowerCase()); steer();
});
addEventListener('keyup', e => { if ((e.key === 'Enter' || e.key === 'y') && game) { game.release(); keys.delete('enter'); input.wide = false; } keys.delete(e.key.toLowerCase()); if (mode === 'play') steer(e.key === ' '); });
function steer(up) { const t = (keys.has('arrowright') || keys.has('d')) - (keys.has('arrowleft') || keys.has('a')); if (t || input.turn) input.aim = null; input.turn = t; if (t && !up) game.spin = t * 1.2; if (keys.has(' ')) input.focus = true; else if (up) input.focus = false; }
$('pause').onclick = () => pause(!paused);
const mute = () => { $('mute').textContent = save.sound ? 'Mute' : 'Unmute'; Sound.set(save.sound); }; $('mute').onclick = () => { save.sound = !save.sound; store(); Sound.start(); mute(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); }); addEventListener('blur', () => { if (game) game.release(); keys.clear(); input.focus = input.wide = false; input.turn = 0; });

/* what the sea has to say */
function hear(e) {
  const s = e.ship;
  if (e.type === 'lost') marks.push({ x: s.x / map.W, y: s.y / map.H, t: 0, bad: 1 }); if (e.type === 'home') marks.push({ x: s.x / map.W, y: s.y / map.H, t: 0, n: s.souls });
  if (mode !== 'play') return; Sound.play(e.type, s && s.danger);
  if (e.type === 'home') say(`${s.name} is home with ${s.souls}`, 2.6);
  if (e.type === 'lost') say(`${s.name} struck ${e.ship.where.replace(/^The/, 'the')}, ${s.souls} aboard`, 4.5);
  if (e.type === 'unlit') say('Switch the lamp on first. Nobody turns in the dark.', 2.2);
  if (e.type === 'dry') say(flip() ? touch ? 'Out of oil. It is filling. Tap Lamp on to light it early.' : 'Out of oil. It is filling. Press F to light it early.' : game.hungry ? 'Out of oil. Let go and it fills. Light it again whenever you like.' : 'Out of oil. Let the lamp run wide for a while.');
  if (e.type === 'lure' && !game.lured) { game.lured = 1; say('A false light, out on the rocks. Put yours on it.', 4); }
  if (e.type === 'sighted' && s.kind === 'tender') say('That is the Constance, with the new lamp aboard.', 5);
  if (e.type === 'over') { const g = game; setTimeout(() => { if (mode === 'play' && game === g) finish(); }, 900); };
}

/* drawing */
function hull(L, w, stern) { x.beginPath(); x.moveTo(L * .52, 0); x.bezierCurveTo(L * .3, -w, -L * .1, -w, -L * .46, -w * stern); x.lineTo(-L * .46, w * stern); x.bezierCurveTo(-L * .1, w, L * .3, w, L * .52, 0); x.closePath(); }
function ship(s) {
  const I = clamp(s.lit * 1.3, 0, 1), L = s.len, w = L * (s.kind === 'steamer' ? .17 : .21);
  x.save(); x.translate(s.x, s.y); x.scale(big, big); x.save(); x.rotate(s.h);
  // wake: longer and brighter the faster the ship runs
  const P = s.pace || 1;
  x.strokeStyle = I > .4 ? `rgba(29,80,96,${Math.min(1, .5 * I * P)})` : `rgba(190,220,220,${Math.min(1, .38 * P)})`; x.lineWidth = P * P;
  for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(L * (.3 - i * .34), q * w * .9); x.quadraticCurveTo(-L * (.1 + i * .4) * P, q * w * 1.5, -L * (.75 + i * .42) * P * P, q * w * (2.1 + i * .7)); x.stroke(); }
  x.globalAlpha = .5 + .5 * I;
  x.save(); x.translate(3, 4); hull(L, w, .7); x.fillStyle = 'rgba(8,24,30,.35)'; x.fill(); x.restore();
  hull(L, w, .7); x.fillStyle = s.kind === 'tender' ? '#7a1a4a' : '#22343d'; x.fill(); hull(L * .84, w * .72, .7); x.fillStyle = '#c9a871'; x.fill();
  if (s.kind === 'smack') { x.fillStyle = '#6d5334'; x.fillRect(-L * .3, -w * .4, L * .16, w * .8); x.fillStyle = '#fbf4dd'; x.strokeStyle = INK; x.lineWidth = .7; for (const [a, b] of [[.38, .02], [.04, -.42]]) { x.beginPath(); x.moveTo(L * a, 0); x.quadraticCurveTo(L * (a + b) / 2, w * 1.9, L * b, w * 1.15); x.lineTo(L * a, 0); x.fill(); x.stroke(); } }
  else if (s.kind === 'steamer') { x.fillStyle = '#f7f1e0'; x.fillRect(-L * .28, -w * .52, L * .5, w * 1.04); x.strokeStyle = INK; x.lineWidth = .6; x.strokeRect(-L * .28, -w * .52, L * .5, w * 1.04); for (const a of [-.12, .08]) { x.beginPath(); x.arc(L * a, 0, w * .36, 0, 7); x.fillStyle = MAG; x.fill(); x.beginPath(); x.arc(L * a, 0, w * .2, 0, 7); x.fillStyle = '#14191c'; x.fill(); } }
  else { x.fillStyle = '#6d5334'; x.fillRect(L * .02, -w * .42, L * .22, w * .84); x.fillStyle = '#f7f1e0'; x.fillRect(-L * .34, -w * .5, L * .22, w); x.beginPath(); x.arc(-L * .08, 0, w * .3, 0, 7); x.fillStyle = s.kind === 'tender' ? '#f7f1e0' : '#22343d'; x.fill(); }
  x.globalAlpha = 1; x.restore();
  // masthead lamp: all that shows of a ship in the dark
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 24); g.addColorStop(0, `rgba(255,240,200,${.95 - I * .6})`); g.addColorStop(.18, `rgba(255,226,160,${.5 - I * .35})`); g.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 24, 0, 7); x.fill();
  if (I > .25) { x.font = `italic ${15}px ${FONT}`; x.textAlign = 'center'; x.globalAlpha = clamp((I - .25) * 2, 0, 1); const y = Math.sin(s.h) < 0 && s.y > 60 ? L * .6 + 18 : -L * .6 - 8; x.lineWidth = 3.5; x.lineJoin = 'round'; x.strokeStyle = 'rgba(245,241,227,.9)'; const edge = clamp(s.x, 55, map.W - 55) - s.x; x.strokeText(s.name, edge, y); x.fillStyle = INK; x.fillText(s.name, edge, y); }
  x.restore();
}
// A thin ring marks the ship a click would turn; it closes in on the ship when the captain answers.
function ring(s, on) {
  const since = game.t - (s.yesAt ?? -9), R = s.len * .72 * big; if (since > .7 && !on) return;
  x.save(); x.lineWidth = 2 * Math.sqrt(big); x.strokeStyle = s.lit > .4 ? '#0b5a41' : '#8fe0bf';
  if (since <= .7) { x.globalAlpha = 1 - since / .7; x.lineWidth *= 1.8; x.beginPath(); x.arc(s.x, s.y, R * (1.35 - since * .6), 0, 7); x.stroke(); }
  else { x.globalAlpha = .85; x.beginPath(); x.arc(s.x, s.y, R, 0, 7); x.stroke(); }
  x.restore();
}
function course(s) {
  const I = clamp(s.lit * 1.4, 0, 1); if (I < .2 || !s.look) return; const c = Math.cos(s.h), n = Math.sin(s.h), a = s.len * .7 * big, d = s.look.d; if (d < a) return;
  x.save(); x.globalAlpha = I; x.setLineDash([2, 8]); x.lineCap = 'round'; x.lineWidth = 3 * Math.sqrt(big); x.strokeStyle = s.look.hit ? MAG : INK; x.beginPath(); x.moveTo(s.x + c * a, s.y + n * a); x.lineTo(s.x + c * d, s.y + n * d); x.stroke();
  if (s.look.hit) { x.setLineDash([]); x.lineWidth = 3; const X = s.x + c * d, Y = s.y + n * d, r = 7 * big; x.beginPath(); x.moveTo(X - r, Y - r); x.lineTo(X + r, Y + r); x.moveTo(X + r, Y - r); x.lineTo(X - r, Y + r); x.stroke(); } x.restore();
}
function tower() {
  const { x: X, y: Y } = map.light, g = game; x.save(); x.translate(X, Y); x.scale(Math.sqrt(big), Math.sqrt(big));
  x.fillStyle = 'rgba(8,24,30,.4)'; x.beginPath(); x.ellipse(4, 6, 19, 19, 0, 0, 7); x.fill();
  x.fillStyle = '#e9e4d4'; x.fillRect(-32, 7, 17, 11); x.fillStyle = '#7b3550'; x.fillRect(-32, 7, 17, 5.5);
  for (const [r, c] of [[18, '#f7f3e6'], [14.5, MAG], [11.5, '#f7f3e6'], [8, '#26383f']]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.fillStyle = c; x.fill(); x.lineWidth = .8; x.strokeStyle = INK; x.stroke(); }
  x.save(); x.rotate(g.aim); x.globalAlpha = .25 + .75 * g.power; x.fillStyle = '#fffbe6'; x.beginPath(); x.moveTo(-3, -5); x.quadraticCurveTo(12, -5 + g.focus * 2, 12, 0); x.quadraticCurveTo(12, 5 - g.focus * 2, -3, 5); x.closePath(); x.fill(); x.restore();
  if (mode === 'play') { const o = g.oil / g.tank; x.lineWidth = 4.5; x.strokeStyle = 'rgba(8,24,30,.55)'; x.beginPath(); x.arc(0, 0, 25, 0, 7); x.stroke(); x.strokeStyle = o < .25 || g.dry ? '#ff5ca4' : '#fff6d8'; x.beginPath(); x.arc(0, 0, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * o); x.stroke(); }
  x.restore();
}
function glow(X, Y, R, rgb, a) { const g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.2, `rgba(${rgb},${a * .45})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); }
function ink() {
  // the night's courses, drawn on the chart by daylight
  const each = tracks.length > 14 ? .13 : .3; x.lineJoin = 'round';
  tracks.forEach((s, i) => {
    const p = calm ? 1 : clamp((inkT - i * each) / 1.3, 0, 1); if (!p) return; const T = s.track, n = Math.max(2, Math.ceil(T.length * p)), bad = s.fate === 'lost';
    x.strokeStyle = bad ? MAG : '#17455a'; x.lineWidth = bad ? 2.4 : 1.8; x.globalAlpha = bad ? 1 : tracks.length > 14 ? .62 : .85; x.setLineDash(bad ? [] : [9, 5]); x.beginPath(); for (let j = 0; j < n && j < T.length; j++) x[j ? 'lineTo' : 'moveTo'](T[j][0] * map.W, T[j][1] * map.H); x.stroke(); x.setLineDash([]);
    if (bad && p === 1) { const [u, v] = T[T.length - 1], X = u * map.W, Y = v * map.H, r = 8 * big; x.lineWidth = 3.5; x.beginPath(); x.moveTo(X - r, Y - r); x.lineTo(X + r, Y + r); x.moveTo(X + r, Y - r); x.lineTo(X - r, Y + r); x.stroke(); x.font = `italic 700 ${16 * Math.sqrt(big)}px ${FONT}`; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(245,241,227,.92)'; const lx = clamp(X, 70, map.W - 70); x.strokeText(s.name, lx, Y - 14 * big); x.fillStyle = MAG; x.fillText(s.name, lx, Y - 14 * big); }
    x.globalAlpha = 1;
  });
}
function draw(dt) {
  const g = game, n = g.rules, t = clock; view.draw(g, { dawn, time: t, flash: calm ? .35 : .85 });
  const dpr = over.width / stage.clientWidth; x.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); x.clearRect(0, 0, map.W, map.H);
  const dark = 1 - clamp(dawn * 1.6, 0, 1);
  if (dark > 0) { const h = map.harbour; for (const [s, c] of [[-1, '255,92,120'], [1, '120,235,190']]) glow(h.x + s * 25, h.y + 5, 24, c, .85 * dark); }
  if (dawn > .5) ink();
  for (const l of g.lures) { const f = .75 + .25 * Math.sin(t * 17 + l.rock.r) * Math.sin(t * 7.3), a = Math.min(1, l.age * 1.5) * dark * (1 - l.heat * .6); glow(l.x, l.y, 62 * big, '150,255,90', .8 * f * a); glow(l.x, l.y, 13 * big, '240,255,200', a); if (l.heat > .02) { x.strokeStyle = '#2c6b12'; x.lineWidth = 4; x.beginPath(); x.arc(l.x, l.y, 20 * big, -1.57, -1.57 + 6.283 * Math.min(1, l.heat / 1.1)); x.stroke(); } }
  for (const p of puffs) { p.t += dt; const a = clamp(1 - p.t / 2.6, 0, 1), I = p.lit; x.fillStyle = I > .4 ? `rgba(60,70,76,${.24 * a})` : `rgba(150,175,178,${.10 * a})`; x.beginPath(); x.arc(p.x + p.t * 4, p.y - p.t * 5, 3 + p.t * 5, 0, 7); x.fill(); } puffs = puffs.filter(p => p.t < 2.6);
  for (const s of g.ships) course(s);
  for (const s of g.ships) { if (s.kind !== 'smack' && !paused && Math.random() < dt * 7) puffs.push({ x: s.x, y: s.y, t: 0, lit: s.lit }); ship(s); }
  for (const s of g.ships) if (s.danger > 0 && !s.guided) { const q = (t * (1 + s.danger)) % 1; for (const o of [q, (q + .5) % 1]) { x.strokeStyle = `rgba(255,110,175,${(1 - o) * (.35 + .65 * s.danger)})`; x.lineWidth = 2.5; x.beginPath(); x.arc(s.x, s.y, (12 + o * 30) * big, 0, 7); x.stroke(); } }
  if (mode === 'play') { const under = hover && !paused ? shipAt(hover) : null, at = under && under.sees && (!game.hungry || (game.hungry.flip && !game.out)) ? under : null; stage.style.cursor = at ? 'pointer' : ''; for (const s of g.ships) ring(s, s === at); } else stage.style.cursor = '';
  if (dawn < 1) tower(); else { game.power = 0; tower(); }
  for (const m of marks) { m.t += dt; const X = m.x * map.W, Y = m.y * map.H; if (m.bad) { const a = clamp(1 - m.t / 9, 0, 1) * dark; x.fillStyle = `rgba(214,190,150,${a})`; for (let i = 0; i < 7; i++) { const q = i * 2.4, r = 5 + m.t * (1.5 + i * .5); x.save(); x.translate(X + Math.cos(q) * r, Y + Math.sin(q) * r); x.rotate(q * 3 + m.t * .2); x.fillRect(-5, -1.2, 10, 2.4); x.restore(); } if (m.t < 1.2) { x.strokeStyle = `rgba(255,92,164,${1 - m.t / 1.2})`; x.lineWidth = 5; x.beginPath(); x.arc(X, Y, m.t * 90, 0, 7); x.stroke(); } } else if (m.t < 2.2) { x.globalAlpha = 1 - m.t / 2.2; x.font = `700 ${24 * big}px ${FONT}`; x.textAlign = 'center'; x.fillStyle = '#fff6d8'; x.fillText('+' + m.n, X, Y - 26 - m.t * 22); x.globalAlpha = 1; } } marks = marks.filter(m => m.t < 9);
  if (n.storm && dark > 0) { const [wx, wy] = g.wind || [0, 0]; x.strokeStyle = `rgba(200,225,228,${.2 * dark * Math.min(1, n.storm)})`; x.lineWidth = 1.2; x.beginPath(); for (let i = 0; i < 130; i++) { const a = (i * 97.13 + t * (240 + wx * 14)) % (map.W + 80) - 40, b = (i * 61.7 + t * (760 + i % 5 * 40)) % (map.H + 60) - 30; x.moveTo(a, b); x.lineTo(a - 6 - wx * .5, b - 22); } x.stroke(); }
}

/* the clock */
let last = 0, hud = '';
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!paused) clock += dt; tick(dt); draw(paused ? 0 : dt);
}
function tick(dt) {
  if (sayT > 0 && !paused && (sayT -= dt) <= 0) $('say').className = '';
  if (mode === 'title') { game.step(dt, bot()); game.events.splice(0).forEach(hear); if (game.over) { game = new Sim.Game({ map, night: 3, seed: Date.now() % 1e6 }); bot = Sim.keeper(game, .6); } }
  else if (mode === 'log') { game.aim = Sim.wrap(game.aim + dt * .25); }
  else if (mode === 'play' && !paused) {
    for (let r = dt; r > 0; r -= 1 / 60) game.step(Math.min(r, 1 / 60), input);
    game.events.splice(0).forEach(hear); if (tips.length && game.t > tips[0][0]) say(tips.shift()[1], 6.5); Sound.weather(game.rules.storm || 0, game.fogs.length);
    const s = `${game.endless ? `${Math.floor(game.t / 60)}.${String(Math.floor(game.t % 60)).padStart(2, '0')}` : hour(game.t)}|${game.home}|${game.lost}|${game.wrecks}`;
    if (s !== hud) { hud = s; const [c] = s.split('|'); $('clock').textContent = c; $('tally').innerHTML = `${game.home} home${game.lost ? ` <i>${game.endless ? game.wrecks + ' of 3 wrecks' : game.lost + ' lost'}</i>` : ''}`; }
    if (flip()) { const w = game.out ? 'Lamp on' : 'Lamp off'; if ($('lamp').textContent !== w) $('lamp').textContent = w; }
    $('day').textContent = (game.endless ? 'The long watch' : STORY[game.night].day) + tag();
  } else if (mode === 'dawn') { dawn = Math.min(1, dawn + dt / 3.2); game.fogs.forEach(f => f.r *= 1 - dt * .9); if (dawn > .6) inkT += dt; if (dawn >= 1 && inkT > Math.min(3.4, tracks.length * .3 + 1)) report(); }
  else inkT += dt;
}
async function boot() {
  view = Light($('gl')); if (!view) { $('card').innerHTML = '<h1>Harrow Light</h1><p>This game draws its light with WebGL, which this browser has turned off. Try another browser, or turn on hardware acceleration.</p>'; return; }
  try { await Promise.race([Promise.all(['400', '700', 'italic 400'].map(f => document.fonts.load(f + ' 16px "Old Standard TT"'))), new Promise(r => setTimeout(r, 2500))]); } catch { }
  fit(); mute(); title(); let rt; const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(fit, 140); }); ro.observe(stage); requestAnimationFrame(frame);
}
boot();
