import { build } from './engine.js';
import { Plate, arrange } from './plate.js';
import { fillNotes } from './notes.js';

const $ = (q) => document.querySelector(q);
const el = (t, a = {}, ...kids) => { const e = Object.assign(document.createElement(t), a); e.append(...kids.filter((k) => k != null)); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const PLACES = { marsh: 'Everglades marsh', bay: 'Florida Bay', swamp: 'Cypress swamp', chesapeake: 'Chesapeake Bay' };
const SLIME = 2, KITE = 58, PANTHER = 54, BASS = 32, BAT = 51;
const PUZZLES = [
  { place: 'marsh', ask: 'Which one holds up the marsh?', won: (s) => s.lost.length >= 20, yes: 'The slime. Everything stands on it.' },
  { place: 'marsh', ask: 'Lose the snail kite. Don’t touch it.', aim: KITE, pins: [KITE, SLIME], yes: 'It eats one thing. So it has one weakness.' },
  { place: 'marsh', ask: 'Lose the panther. Don’t touch it.', aim: PANTHER, pins: [PANTHER, SLIME], yes: 'Muskrat, bobcat, panther. One pull, two steps away.' },
  { place: 'chesapeake', ask: 'Lose the striped bass. Leave the fish alone.', aim: BASS, pins: [19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32], yes: 'Big fish hang from specks.' },
  { place: 'marsh', ask: 'Take out the slime. Put it back before 10 are lost.', only: SLIME, slow: 1.7, back: 10, yes: 'In time. A year in, it is already too late.' },
  { place: 'bay', ask: 'The bay has back-ups. Sink it in three.', won: (s) => s.lost.length >= 40 && s.taken.size <= 3, yes: 'Each loss was fine. Until it wasn’t.' },
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

const state = { place: 'marsh', web: null, cur: null, taken: new Set(), lost: [], deaths: new Map(), sel: -1, puzzle: -1, playing: false, u: 1, run: null, base: 0, weigh: false, demo: 0, tough: 2 };
const won = new Set(JSON.parse(localStorage.getItem('extinction-won') || '[]'));
let art, plate, spots = [], S = 60, sheetAlpha, labels = [], W = 0, H = 0;
const webs = {}, prints = new Float32Array(160 * 12), threads = new Float32Array(2600 * 8);
const anim = Array.from({ length: 160 }, () => ({ s: 0, vs: 0, life: 1, dx: 0, dy: 0, vx: 0, vy: 0, lit: 0, want: 0 }));
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
const waiting = new Map(); let ticket = 0;
worker.onmessage = ({ data }) => waiting.get(data.id)?.(data);
const ask = (m, f) => { const id = ++ticket; waiting.set(id, f); worker.postMessage({ ...m, id, key: state.place }); return id; };

// ---------- time ----------
const YEARS = 60, T0 = 0.05;
const yearAt = (u) => T0 * (Math.pow(YEARS / T0 + 1, u) - 1);
const uAt = (t) => Math.log(t / T0 + 1) / Math.log(YEARS / T0 + 1);
const sayYear = (t) => (t < 1 ? (Math.round(t * 12) <= 0 ? 'Now' : Math.round(t * 12) === 12 ? 'Year 1' : `Month ${Math.round(t * 12)}`) : `Year ${Math.floor(t)}`);

function popAt(t, out) {
  const f = state.run?.frames;
  if (!f) { out.set(state.cur); return out; }
  let a = 0, b = f.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (f[m].t <= t) a = m; else b = m; }
  const k = f[b].t > f[a].t ? clamp((t - f[a].t) / (f[b].t - f[a].t), 0, 1) : 1;
  for (let i = 0; i < out.length; i++) out[i] = f[a].b[i] + (f[b].b[i] - f[a].b[i]) * k;
  return out;
}
const now = new Float32Array(160);

// ---------- acting on the web ----------
const name = (i) => state.web.label[i];
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const plural = (i) => / and |fish( |$)/i.test(name(i)) || /(s|algae|bacteria|mice|litter|life|shrimp|roots|leaves|frogs)$/i.test(name(i).replace(/ \(.*/, '')) && !/(grass|bass|bladderwort|cichlid)$/i.test(name(i));
const short = (i) => name(i).replace(/ \(.*/, '');

function act(events, after) {
  popAt(yearAt(state.u), now);
  const start = Array.from(now.subarray(0, state.web.n));
  for (const i of state.lost.concat([...state.taken])) if (!events.some((e) => e.restore?.includes(i))) start[i] = 0;
  const past = state.deaths;
  ask({ type: 'run', events, start, params: { v: state.tough } }, (r) => {
    waiting.clear();
    state.run = r; state.u = 0; state.playing = true; state.past = new Map(past);
    state.speed = 1 / (PUZZLES[state.puzzle]?.slow ? 15 : r.deaths.length > 6 ? 9.5 : 6);
    for (const d of r.deaths) if (d.cause === 'removed') state.past.set(d.i, d);
    // nothing to watch after the last death: stop a little later
    const last = r.deaths.reduce((a, d) => Math.max(a, d.t), 0); state.until = clamp(uAt(last) + 0.12, 0.42, 1);
    ticks(); $('#time').hidden = false; after?.(); tally(); acts();
  });
}
function take(i) {
  if (state.taken.has(i) || state.deaths.has(i) || !state.web.living[i]) return;
  if (pinned(i)) { nudge(i); return; }
  select(-1); state.weigh = false; state.taken.add(i); state.last = i; state.back = null; thud(1);
  act([{ t: 0, remove: [i] }]);
  line(`${short(i)} ${plural(i) ? 'are' : 'is'} gone.`);
}
function putBack() {
  const all = [...state.taken], before = state.lost.length; if (!all.length) return;
  for (const i of all) { state.taken.delete(i); state.deaths.delete(i); }
  state.back = { all, before }; thud(0);
  act([{ t: 0, restore: all }]);
}
function reset() {
  select(-1); stopDemo();
  Object.assign(state, { taken: new Set(), lost: [], deaths: new Map(), past: new Map(), run: null, u: 1, playing: false, back: null, last: -1, weigh: false, solved: false });
  state.cur = new Float32Array(state.web.n).fill(1); $('#time').hidden = true; $('#sure')?.remove();
  line(state.puzzle >= 0 ? PUZZLES[state.puzzle].ask : 'Take one out.'); acts();
}
const pinned = (i) => { const p = PUZZLES[state.puzzle]; return !!p && !state.solved && (p.pins?.includes(i) || (p.only != null && p.only !== i)); };
function nudge(i) { anim[i].vx += 260; line(PUZZLES[state.puzzle].ask); }

// who is gone at this moment of the playback
function tally() {
  const t = yearAt(state.u); const m = new Map(state.past || []);
  for (const d of state.run?.deaths || []) if (d.t <= t + 1e-6) { if (!m.has(d.i) && d.cause !== 'removed') { if (state.playing) pluck(d.i); } m.set(d.i, d); }
  state.deaths = m; state.lost = [...m.values()].filter((d) => d.cause !== 'removed').map((d) => d.i);
  const n = state.lost.length;
  if (state.back) {
    const what = state.back.all.length > 1 ? 'They came' : `The ${lower(short(state.back.all[0]))} came`;
    if (n) line(`${what} back. `, n, ` did not.`); else line(`${what} back. All still here.`);
  } else if (state.last >= 0 && state.run && !state.solved) {
    const who = state.taken.size > 1 ? `${state.taken.size} taken. ` : `${short(state.last)} ${plural(state.last) ? 'are' : 'is'} gone. `;
    const done = !state.playing;
    if (n) line(who, n, ` followed.`); else line(who + (done ? 'Nothing else fell.' : ''));
  }
  judge();
}
function judge() {
  const p = PUZZLES[state.puzzle]; if (!p || state.solved) return;
  let ok = false;
  if (p.won) ok = p.won(state);
  else if (p.aim != null) ok = state.lost.includes(p.aim);
  else if (p.back) ok = !!state.back && !state.playing && state.lost.length < p.back;
  if (ok) {
    state.solved = true; won.add(state.puzzle); localStorage.setItem('extinction-won', JSON.stringify([...won])); chime();
    line(p.yes); buttons(); acts();
  } else if (!state.playing && state.run) {
    if (p.back && state.back) line('Too late. ', state.lost.length, ' did not come back.');
    else if (!state.lost.length) line(`${state.taken.size > 1 ? 'They are' : (plural(state.last) ? short(state.last) + ' are' : short(state.last) + ' is')} gone. Nothing else fell.`);
  }
}
function line(...parts) {
  const L = $('#line'), key = parts.join('|'); if (L.dataset.k === key) return; L.dataset.k = key;
  L.replaceChildren(...parts.map((p) => (typeof p === 'number' ? el('b', { textContent: p }) : p))); fit();
}
// one row on a wide screen: the sentence shrinks until it and its buttons fit
function fit() {
  const L = $('#line'); L.style.fontSize = ''; L.style.whiteSpace = 'nowrap'; const small = W <= 760;
  let size = parseFloat(getComputedStyle(L).fontSize); const room = $('#say').clientWidth, rest = small ? 0 : [...$('#say').children].slice(1).reduce((a, e) => a + e.offsetWidth + 30, 0), need = L.offsetWidth;
  if (need + rest > room) { const f = Math.floor((size * (room - rest - 4)) / need), least = small ? 25 : 26; L.style.fontSize = Math.max(least, f) + 'px'; if (small && f < least) L.style.whiteSpace = ''; }
}
function acts() {
  const box = $('#acts'), out = [], b = (t, f, q) => { const e = el('button', { textContent: t, onclick: f, className: q ? 'quiet' : '' }); e.dataset.touch = ''; out.push(e); };
  if (state.demo) b('Stop', () => { stopDemo(); reset(); }, 1);
  else if (state.solved) { if (state.puzzle < PUZZLES.length - 1) b('Next', () => puzzle(state.puzzle + 1)); b('Play freely', () => { state.puzzle = -1; buttons(); reset(); }, 1); }
  else if (!state.run) { if (state.puzzle < 0) { b('Show me', demo); b(state.weigh ? 'Same size' : 'Size by damage', () => { state.weigh = !state.weigh; line(state.weigh ? 'Bigger means more fall with it.' : 'Take one out.'); acts(); }, 1); } }
  else {
    if (state.taken.size) b(state.taken.size > 1 ? 'Put them back' : 'Put it back', putBack);
    b('Start again', reset, state.taken.size);
    if (!state.playing && state.puzzle < 0 && state.taken.size && state.lost.length) b('How sure?', sure, 1);
  }
  box.replaceChildren(...out); fit();
}
function sure() {
  $('#sure')?.remove(); const box = el('div', { id: 'sure', role: 'img' }); $('#acts').after(box); const n = state.web.living.filter(Boolean).length; const c = [];
  const runs = state.place === 'bay' ? 16 : 30;
  ask({ type: 'sure', removed: [...state.taken], runs }, (d) => {
    if (d.done || !box.isConnected) return; c.push(d.lost.length);
    box.append(el('i', { style: `height:${Math.max(3, (d.lost.length / n) * 100)}%`, title: `${d.lost.length} lost` }));
    const s = [...c].sort((a, b) => a - b); line(`${c.length} shuffled tries. `, s[0], ' to ', s.at(-1), ' fall.');
    box.ariaLabel = `Each bar is one re-run. Between ${s[0]} and ${s.at(-1)} species fall.`;
  });
}

// ---------- the card ----------
function thumb(i, h) {
  const a = art[state.web.art[i]], k = Math.min(h / a.h, (h * 2.1) / a.w), c = el('canvas'), r = 2;
  c.width = a.w * k * r; c.height = a.h * k * r; c.style.width = a.w * k + 'px'; c.style.height = a.h * k + 'px';
  c.getContext('2d').drawImage(sheetAlpha, a.x / 2, a.y / 2, a.w / 2, a.h / 2, 0, 0, c.width, c.height); return c;
}
const chip = (i, h, lost) => { const b = el('button', { title: name(i), onclick: () => select(i), className: lost ? 'lost' : '' }, thumb(i, h)); b.ariaLabel = name(i) + (lost ? ', gone' : ''); return b; };
function chain(i) {
  const out = [i];
  while (out.length < 7) {
    const d = state.deaths.get(out[0]); if (!d || d.cause === 'removed') break;
    const from = d.cause === 'eaten' && d.by?.length ? d.by[0].i : (d.food?.find((f) => f.left === 0 && !out.includes(f.i)) || d.food?.[0])?.i;
    if (from == null || out.includes(from)) break; out.unshift(from);
  }
  return out;
}
function select(i) {
  state.sel = i; const c = $('#card'); $('#sure')?.remove();
  labels.forEach((l, k) => l.classList.toggle('hot', k === i));
  if (i < 0) { c.hidden = true; state.hot = null; return; }
  const w = state.web, d = state.deaths.get(i), kids = [el('button', { className: 'x', textContent: '×', ariaLabel: 'Close', onclick: () => select(-1) }), el('h2', { textContent: (d ? '† ' : '') + name(i) })];
  state.hot = d && d.cause !== 'removed' ? chain(i) : null;
  if (d?.cause === 'removed') kids.push(el('p', { textContent: 'You took it out.' }));
  else if (d) {
    const left = Math.round(clamp(d.foodLeft, 0, 1) * 100);
    kids.push(el('p', { textContent: d.cause === 'hunger' ? `Starved. ${100 - left}% of its food was gone.` : 'Eaten faster than it could breed.' }));
    const row = el('div', { className: 'row' }); state.hot.forEach((k, q) => { if (q) row.append(el('span', { className: 'to', textContent: '→' })); row.append(chip(k, 34, k !== i || true)); });
    kids.push(el('h3', { textContent: 'How it happened' }), row);
  } else {
    const eats = [...w.diet[i]].sort((a, b) => b.w - a.w).slice(0, 5), fed = [...w.predators[i]].filter((q) => w.living[q.j]).sort((a, b) => w.diet[b.j].find((x) => x.i === i).w - w.diet[a.j].find((x) => x.i === i).w).slice(0, 5);
    if (w.living[i]) {
      if (eats.length) kids.push(el('h3', { textContent: 'Eats' }), el('div', { className: 'row' }, ...eats.map((e) => chip(e.i, 20 + 40 * Math.sqrt(e.w), state.deaths.has(e.i)))));
      else kids.push(el('h3', { textContent: 'Lives on sunlight' }));
      if (fed.length) kids.push(el('h3', { textContent: 'Feeds' }), el('div', { className: 'row' }, ...fed.map((e) => chip(e.j, 20 + 40 * Math.sqrt(w.diet[e.j].find((x) => x.i === i).w), state.deaths.has(e.j)))));
      else kids.push(el('h3', { textContent: 'Nothing here eats it' }));
      if (pinned(i)) kids.push(el('p', { textContent: 'Not this one.', style: 'margin-top:14px' }));
      else { const t = el('button', { className: 'take', textContent: 'Take it out', onclick: () => take(i) }); t.dataset.touch = ''; kids.push(t); }
    } else kids.push(el('p', { textContent: 'Not alive, but many live on it.' }));
  }
  c.replaceChildren(...kids); c.hidden = false;
  const p = spots[i], bw = 310, bh = c.offsetHeight;
  c.style.left = clamp(p.x + p.w / 2 + 26 + bw > W - 20 ? p.x - p.w / 2 - 26 - bw : p.x + p.w / 2 + 26, 12, W - bw - 12) + 'px';
  c.style.top = clamp(p.y - bh / 2, Math.min(152, H - bh - 90), H - bh - 90) + 'px';
}

// ---------- one-click demo ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const STAR = { marsh: [SLIME, 'This is slime.'], bay: [1, 'These are tiny algae.'], swamp: [18, 'These are insects.'], chesapeake: [0, 'These are tiny algae.'] };
async function demo() {
  const [star, hello] = STAR[state.place];
  const id = (state.demo = Date.now()), on = () => state.demo === id; state.puzzle = -1; buttons();
  state.demo = id; acts(); line(hello); state.point = star; await wait(2300); if (!on()) return;
  line(star === SLIME ? 'Take it out.' : 'Take them out.'); await wait(1300); if (!on()) return;
  state.point = null; take(star); await wait(400);
  while (on() && (state.playing || !state.run)) await wait(200); if (!on()) return;
  await wait(3000); if (!on()) return;
  line(star === SLIME ? 'Now put it back.' : 'Now put them back.'); await wait(1800); if (!on()) return;
  putBack(); await wait(400); while (on() && state.playing) await wait(200);
  if (on()) { state.demo = 0; state.point = null; acts(); }
}
function stopDemo() { state.demo = 0; state.point = null; }

// ---------- sound: every loss is a note, off until asked ----------
let ac, out;
function tone(f, len, g, type = 'sine', to) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime, o = ac.createOscillator(), a = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0004, t + len); o.connect(a).connect(out); o.start(t); o.stop(t + len);
}
const SCALE = [0, 3, 5, 7, 10];
const pluck = (i) => { const k = Math.round((state.web.trophic[i] - 1) * 4 + (i % 5)); tone(110 * Math.pow(2, (SCALE[k % 5] + 12 * Math.floor(k / 5)) / 12), 1.5, 0.09, 'triangle'); };
const thud = (down) => tone(down ? 120 : 80, 0.4, 0.3, 'sine', down ? 42 : 170);
const chime = () => [0, 7, 12, 19].forEach((n, k) => setTimeout(() => tone(330 * Math.pow(2, n / 12), 1.2, 0.07), k * 90));
function sound() { if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = 0.7; out.connect(ac.destination); soundOn = true; } else { soundOn = !soundOn; soundOn ? ac.resume() : ac.suspend(); } $('#snd').ariaPressed = soundOn; }
let soundOn = false;

// ---------- places, puzzles, layout ----------
async function load(k) {
  if (webs[k]) return webs[k];
  const raw = await (await fetch(`data/${k}.json`)).json(), w = build(raw); w.label = raw.label; w.art = raw.art; w.fall = raw.fall;
  worker.postMessage({ type: 'web', key: k, raw }); return (webs[k] = w);
}
async function go(k, quiet) {
  const w = await load(k); state.place = k; state.web = w; if (!quiet) state.puzzle = -1;
  anim.forEach((a) => Object.assign(a, { s: 0, vs: 0, life: 0, dx: 0, dy: 0, vx: 0, vy: 0, lit: 0, want: 0 }));
  $('#labels').replaceChildren(...(labels = w.label.map((t) => el('span', { textContent: t.replace(/ \(.*/, '') }))));
  $('#list').replaceChildren(...w.label.map((t, i) => el('button', { textContent: t, onclick: () => select(i), onfocus: () => (state.hover = i) })));
  reset(); layout(); buttons();
}
function buttons() {
  $('#places').replaceChildren(...Object.entries(PLACES).map(([k, t]) => { const b = el('button', { textContent: t, onclick: () => go(k) }); b.ariaPressed = k === state.place; return b; }), (() => { const b = el('button', { id: 'snd', textContent: 'Sound', onclick: sound }); b.ariaPressed = soundOn; return b; })());
  $('#puzzles').replaceChildren(el('span', { textContent: 'Puzzles' }), ...ROMAN.map((r, i) => { const b = el('button', { textContent: r, onclick: () => (state.puzzle === i ? ((state.puzzle = -1), buttons(), reset()) : puzzle(i)), className: won.has(i) ? 'won' : '', title: PUZZLES[i].ask }); b.ariaPressed = state.puzzle === i; b.ariaLabel = `Puzzle ${i + 1}: ${PUZZLES[i].ask}`; return b; }));
}
async function puzzle(i) { stopDemo(); state.puzzle = i; if (PUZZLES[i].place !== state.place) await go(PUZZLES[i].place, true); else { reset(); buttons(); } }
function layout() {
  const st = $('#stage'); W = st.clientWidth; H = st.clientHeight; const small = W <= 760, css = getComputedStyle(document.documentElement), px = (v) => parseFloat(css.getPropertyValue(v));
  const box = [px('--side'), px('--top'), W - px('--side'), H - px('--foot')]; plate.resize(W, H, box);
  const head = small ? 128 : clamp(W * 0.052, 38, 74) + 44, foot = small ? 98 : W <= 1180 ? 58 : 18;
  const inner = [box[0] + (small ? 12 : 34), box[1] + head, box[2] - (small ? 12 : 34), box[3] - foot];
  ({ spots, S } = arrange(state.web, art, inner, small ? 0.4 : 1));
  state.named = S > 50; $('#labels').style.fontSize = clamp(S * 0.17, 12, 16) + 'px';
  fit();
  labels.forEach((l, i) => { const p = spots[i]; l.style.left = p.x + 'px'; l.style.top = Math.min(p.y + p.h / 2 + 3, p.y + p.rowH * 0.5) + 'px'; });
  if (state.named) apart();
}
// names that would touch: the later one steps below the earlier
function apart() {
  const b = labels.map((l, i) => ({ l, i, x: l.offsetLeft - l.offsetWidth / 2, w: l.offsetWidth, y: l.offsetTop, h: l.offsetHeight })).sort((p, q) => p.x - q.x);
  for (let q = 1; q < b.length; q++) for (let k = 0; k < q; k++) if (b[k].x + b[k].w + 5 > b[q].x && Math.abs(b[k].y - b[q].y) < b[q].h) { b[q].y = b[k].y + b[k].h; const p = spots[b[q].i]; if (b[q].y > plate.box[3] - 24) b[q].y = p.y - p.h / 2 - b[q].h; b[q].l.style.top = b[q].y + 'px'; }
}
function ticks() {
  $('#ticks').replaceChildren(...state.run.deaths.filter((d) => d.cause !== 'removed').map((d) => { const i = el('i'); i.style.left = (uAt(d.t) / state.until) * 100 + '%'; i.dataset.t = d.t; return i; }));
}

// ---------- every frame ----------
let then = 0;
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (ms - then) / 1000 || 0.016); then = ms; if (!state.web) return;
  step(dt, ms / 1000);
}
function step(dt, time) {
  const w = state.web, n = w.n;
  if (state.playing) {
    state.u = Math.min(state.until, state.u + dt * state.speed); if (state.u >= state.until) state.playing = false;
    tally(); if (!state.playing) acts();
  }
  if (state.run) {
    const t = yearAt(state.u); $('#year').textContent = sayYear(t); if (document.activeElement !== $('#scrub') || state.playing) $('#scrub').value = (state.u / state.until) * 1000;
    for (const i of $('#ticks').children) i.className = +i.dataset.t <= t ? '' : 'yet';
  }
  popAt(yearAt(state.u), now);
  const focus = state.point ?? (state.sel >= 0 ? state.sel : state.hover ?? -1);
  const hot = state.hot, near = new Set();
  if (focus >= 0) { near.add(focus); if (hot) hot.forEach((i) => near.add(i)); else { w.diet[focus].forEach((d) => near.add(d.i)); w.predators[focus].forEach((q) => near.add(q.j)); } }
  let q = 0;
  for (let i = 0; i < n; i++) {
    const p = spots[i], a = anim[i], dead = state.deaths.has(i), b = dead ? 0 : Math.max(now[i], 0.02);
    const size = dead ? 1 : state.weigh ? (w.living[i] ? 0.32 + 1.5 * Math.sqrt(w.fall[i].length / 36) : 0.25) : clamp(Math.pow(b, 0.28), 0.5, 1.45) * (i === focus ? 1.14 : 1) * (i === state.point ? 1.5 : 1);
    a.vs += ((size - a.s) * 130 - a.vs * 13) * dt; a.s += a.vs * dt;
    const life = dead ? 0 : clamp(0.3 + 0.7 * Math.pow(b, 0.5), 0, 1); a.life += (life - a.life) * Math.min(1, dt * (dead ? 2.1 : 2.6));
    if (drag?.i !== i) { a.vx += (-a.dx * 150 - a.vx * 12) * dt; a.vy += (-a.dy * 150 - a.vy * 12) * dt; a.dx += a.vx * dt; a.dy += a.vy * dt; }
    const want = dead ? 0 : clamp((0.62 - b) / 0.45, 0, 1); a.want += (want - a.want) * Math.min(1, dt * 4);
    const dim = focus >= 0 && !near.has(i) ? 0.42 : 1; a.lit += (dim - a.lit) * Math.min(1, dt * 9);
    const k = art[w.art[i]], sway = calm.matches ? 0 : Math.sin(time * 0.7 + i * 1.9) * 0.018, e = 2;
    const sx = (p.w * a.s * (k.w + e * 2)) / k.w, sy = (p.h * a.s * (k.h + e * 2)) / k.h;
    prints.set([p.x + a.dx, p.y + a.dy, sx, sy, (k.x - e) / plate.sw, (k.y - e) / plate.sh, (k.x + k.w + e) / plate.sw, (k.y + k.h + e) / plate.sh, a.life, a.want, a.lit, p.tilt + sway + a.vx * 0.0004], q); q += 12;
    const L = labels[i]; if (L) { const show = i === focus || (hot && near.has(i)) || (focus >= 0 && state.named && near.has(i)) || (state.named && focus < 0 && !state.weigh); L.classList.toggle('off', !show); L.classList.toggle('gone', dead && i !== focus); }
  }
  let m = 0; const many = 900 / w.raw.flows.length;
  for (let j = 0; j < n; j++) {
    if (!w.living[j] || state.deaths.has(j)) { if (!hot) continue; }
    const pj = spots[j], aj = anim[j];
    for (const d of w.diet[j]) {
      const i = d.i, inChain = hot && hot.some((x, c) => hot[c + 1] === j && x === i);
      if (!inChain && (state.deaths.has(i) || state.deaths.has(j))) continue;
      let al = (0.035 + 0.34 * Math.sqrt(d.w)) * clamp(many, 0.55, 1) * Math.min(1, now[i] + 0.1), wd = 0.4 + d.w * 1.8, h = 0;
      if (focus >= 0) { if (inChain) { al = 0.95; wd = 5; h = 1; } else if (!hot && (i === focus || j === focus)) { al = 0.35 + 0.6 * Math.sqrt(d.w); wd = 1 + 6 * d.w; h = 0.5; } else al *= 0.16; }
      const pi = spots[i], ai = anim[i];
      threads.set([pi.x + ai.dx, pi.y + ai.dy - pi.h * 0.3, pj.x + aj.dx, pj.y + aj.dy + pj.h * 0.3, al, wd, h, ((i * 37 + j * 17) % 100) / 100], m); m += 8;
    }
  }
  plate.draw(calm.matches ? 0 : time, threads, m / 8, prints, q / 12);
}

// ---------- touch ----------
let drag = null;
const at = (e) => { const r = $('#plate').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = -1, bd = 1e9; spots.forEach((p, i) => { const dx = Math.max(0, Math.abs(x - p.x) - p.w / 2), dy = Math.max(0, Math.abs(y - p.y) - p.h / 2), d = Math.hypot(dx, dy) + Math.hypot(x - p.x, y - p.y) * 0.02; if (d < bd) { bd = d; best = i; } }); return { i: bd < 14 ? best : -1, x, y }; };
const C = $('#plate');
C.addEventListener('pointerdown', (e) => { const h = at(e); drag = { ...h, x0: h.x, y0: h.y, far: false, touch: e.pointerType !== 'mouse' }; if (!drag.touch) C.setPointerCapture(e.pointerId); });
C.addEventListener('pointermove', (e) => {
  if (!drag) { const h = at(e).i; if (e.pointerType === 'mouse') { state.hover = h; C.style.cursor = h >= 0 ? 'grab' : ''; } return; }
  if (drag.i < 0 || drag.touch) return; const r = C.getBoundingClientRect(), dx = e.clientX - r.left - drag.x0, dy = e.clientY - r.top - drag.y0;
  if (Math.hypot(dx, dy) > 7) { if (!drag.far) { drag.far = true; select(-1); stopDemo(); C.style.cursor = 'grabbing'; } }
  if (drag.far && !state.deaths.has(drag.i)) { const a = anim[drag.i], stiff = state.web.living[drag.i] && !pinned(drag.i) ? 1 : 0.18; a.vx = (dx * stiff - a.dx) * 20; a.dx = dx * stiff; a.dy = dy * stiff; }
});
C.addEventListener('pointerup', (e) => {
  const d = drag; drag = null; C.style.cursor = ''; if (!d) return; const far = Math.hypot(anim[d.i]?.dx || 0, anim[d.i]?.dy || 0);
  if (state.demo && !d.far) { stopDemo(); acts(); }
  if (d.far) { if (far > 90) take(d.i); return; }
  if (d.i >= 0) select(state.sel === d.i ? -1 : d.i); else select(-1);
});
C.addEventListener('pointercancel', () => (drag = null)); C.addEventListener('pointerleave', () => { if (!drag) state.hover = -1; });
addEventListener('keydown', (e) => { if (e.key === 'Escape') select(-1); });
$('#scrub').addEventListener('input', (e) => { state.playing = false; state.u = (e.target.value / 1000) * state.until; select(-1); tally(); acts(); });
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (state.web && ($('#stage').clientWidth !== W || Math.abs($('#stage').clientHeight - H) > 90)) { layout(); select(-1); } }, 120); });

// ---------- begin ----------
async function begin() {
  const [a, img] = await Promise.all([fetch('data/art.json').then((r) => r.json()), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'art/prints.webp'; })]);
  art = a.art;
  try { plate = new Plate(C); } catch (e) { line('This needs a browser with WebGL 2.'); return; }
  C.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 400); });
  plate.sheet(img);
  // the same sheet as transparent white, for the little pictures on cards
  sheetAlpha = el('canvas', { width: img.width / 2, height: img.height / 2 }); const g = sheetAlpha.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, sheetAlpha.width, sheetAlpha.height);
  const d = g.getImageData(0, 0, sheetAlpha.width, sheetAlpha.height); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i]; d.data[i] = 237; d.data[i + 1] = 245; d.data[i + 2] = 246; } g.putImageData(d, 0, 0);
  const k = location.hash.slice(1); await go(PLACES[k] ? k : 'marsh'); document.fonts?.ready.then(() => layout());
  requestAnimationFrame(frame);
  fillNotes({ tough: (v) => { state.tough = v; } });
}
window.__web = { state, step, take, putBack, select, puzzle, go, demo, spots: () => spots, stop: () => { frame = () => {}; } };
begin();
