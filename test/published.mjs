// Runs the engine against numbers other people published. Prints a table and writes data/checks.json
import fs from 'fs';
import { build, starveOnly } from '../js/engine.js';
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const out = { size: [], half: [] };

// 1. Did the data arrive whole? Species and links, against Bellingeri & Bodini (arXiv 1110.2519), table 1.
const table = { marsh: ['Everglades marsh', 63, 576], swamp: ['Cypress swamp', 65, 439], bay: ['Florida Bay', 123, 1767] };
for (const [k, [name, S, L]] of Object.entries(table)) {
  const raw = read(`../data/raw/${k}.json`);
  const s = raw.living.filter(Boolean).length;
  const l = raw.flows.filter(([i, j]) => raw.living[i] && raw.living[j]).length;
  out.size.push({ name, ours: [s, l], paper: [S, L] });
}

// 2. How many removals until half the web is gone (R50), against the curves fitted by Dunne et al. 2002.
function r50(links, n, order) {
  const removed = []; let gone = new Set();
  while (gone.size < n / 2) {
    const pick = order(gone); removed.push(pick); gone = starveOnly(links, n, removed);
  }
  return removed.length / n;
}
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const most = (links, n) => (gone) => {
  const d = new Array(n).fill(0);
  for (const [i, j] of links) if (!gone.has(i) && !gone.has(j)) { d[i]++; if (i !== j) d[j]++; }
  let b = -1; for (let i = 0; i < n; i++) if (!gone.has(i) && (b < 0 || d[i] > d[b])) b = i; return b;
};
const any = (n) => (gone) => { for (;;) { const i = Math.floor(rnd() * n); if (!gone.has(i)) return i; } };
export function named(f) { const x = read(`data/${f}.json`), id = Object.fromEntries(x.names.map((s, i) => [s, i])); return { n: x.names.length, links: x.links.map(([a, b]) => [id[a], id[b]]) }; }
// merge taxa with identical diets and enemies, as the papers do ("trophic species")
export function lump({ n, links }) {
  const key = Array.from({ length: n }, () => [[], []]); for (const [i, j] of links) { key[j][0].push(i); key[i][1].push(j); }
  const ids = new Map(), to = key.map((k, i) => { const s = k.map((a) => a.sort((x, y) => x - y).join()).join('|'); if (!ids.has(s)) ids.set(s, ids.size); return ids.get(s); });
  const set = new Set(links.map(([i, j]) => to[i] + ',' + to[j])); return { n: ids.size, links: [...set].map((s) => s.split(',').map(Number)) };
}
for (const [f, name] of [['YthanEstuary', 'Ythan Estuary'], ['SkipwithPond', 'Skipwith Pond'], ['Benguela', 'Benguela']]) {
  const w = lump(named(f)), C = w.links.length / w.n ** 2;
  let r = 0; for (let k = 0; k < 300; k++) r += r50(w.links, w.n, any(w.n)) / 300;
  out.half.push({ name, S: w.n, C: +C.toFixed(3), most: +r50(w.links, w.n, most(w.links, w.n)).toFixed(3), mostFit: +(0.162 * Math.log(C) + 0.651).toFixed(3), random: +r.toFixed(3), randomFit: +(0.067 * Math.log(C) + 0.571).toFixed(3) });
}

// 3. The most damaging order of removals. Allesina & Pascual 2009 report an extinction area of 0.9798 for Benguela.
{
  const w = named('Benguela');
  const area = (o) => { let a = 0; const rem = []; for (const i of o) { rem.push(i); a += starveOnly(w.links, w.n, rem).size / w.n; } return a / w.n; };
  let o = [], left = [...Array(w.n).keys()];
  while (left.length) { let b = null; for (const i of left) { const s = starveOnly(w.links, w.n, [...o, i]).size; if (!b || s > b.s) b = { i, s }; } o.push(b.i); left = left.filter((i) => i !== b.i); }
  let best = area(o); for (let k = 0; k < 4000; k++) { const q = [...o], a = Math.floor(rnd() * 6), b = Math.floor(rnd() * w.n); [q[a], q[b]] = [q[b], q[a]]; const s = area(q); if (s >= best) { best = s; o = q; } }
  out.worst = { name: 'Benguela', ours: +best.toFixed(4), paper: 0.9798 };
}
console.log(JSON.stringify(out, null, 1));
fs.writeFileSync(new URL('../data/checks.json', import.meta.url), JSON.stringify(out));
