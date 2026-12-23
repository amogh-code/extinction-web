// A real experiment: Tuesday Lake, Michigan. In 1985 the three minnow species were taken out
// (and bass put in). Species were counted before (1984) and after (1986).
import fs from 'fs';
import { build, simulate, trophicLevels } from '../js/engine.js';
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const a = read('data/TL84.json'), z = read('data/TL86.json');
export function lake(d) {
  const linked = new Set(d.links.flat()), keep = d.names.map((n, i) => i).filter((i) => linked.has(d.names[i]));
  const names = keep.map((i) => d.names[i]), id = Object.fromEntries(names.map((n, i) => [n, i])), n = names.length;
  const B = keep.map((i) => d.M[i] * d.N[i]), cat = keep.map((i) => d.category[i]);
  const prey = names.map(() => []); for (const [r, c] of d.links) prey[id[c]].push(id[r]);
  // pace of life from body size (Brown et al. 2004: rate ~ mass^-1/4), scaled so a 1e-13 kg alga turns over ~200 times a year
  const pace = keep.map((i) => 0.16 * Math.pow(d.M[i], -0.25) * (cat[keep.indexOf(i)] === 'producer' ? 1 : 1));
  const eff = (r) => (cat[r] === 'producer' ? 0.45 : 0.85);
  // energy needs flow from the top down (Barnes et al. 2018)
  const F = names.map(() => 0), T = []; const need = B.map((b, i) => b * pace[i]); const eaten = new Array(n).fill(0);
  for (let it = 0; it < 500; it++) {
    const e2 = new Array(n).fill(0); T.length = 0;
    for (let c = 0; c < n; c++) if (prey[c].length) {
      const tot = prey[c].reduce((s, r) => s + B[r], 0), e = prey[c].reduce((s, r) => s + (B[r] / tot) * eff(r), 0);
      F[c] = (need[c] + eaten[c]) / e; for (const r of prey[c]) { const f = F[c] * B[r] / tot; e2[r] += f; T.push([r, c, f]); }
    }
    for (let i = 0; i < n; i++) eaten[i] = eaten[i] * 0.5 + e2[i] * 0.5;
  }
  const raw = { names, living: names.map(() => 1), B, R: names.map(() => 0), ex: names.map(() => 0), imp: names.map((_, i) => (prey[i].length ? 0 : need[i] + eaten[i])), flows: T };
  const w = build(raw); for (let c = 0; c < n; c++) if (prey[c].length) { w.keep[c] = (need[c] + eaten[c]) / F[c]; }
  w.pace.fill(1); w.cat = cat; return w;
}
const w = lake(a), before = {}, after = {};
a.names.forEach((s, i) => (before[s] = a.M[i] * a.N[i])); z.names.forEach((s, i) => (after[s] = z.M[i] * z.N[i]));
const fish = w.names.map((s, i) => i).filter((i) => w.cat[i] === 'vert.ecto');
console.log('removed', fish.map((i) => w.names[i]));
const base = simulate(w, {}); console.log('drift', Math.max(...base.frames.at(-1).b.map((x) => Math.abs(x - 1))));
const r = simulate(w, { events: [{ t: 0, remove: fish }] }), b = r.frames.at(-1).b;
const sum = (o, c) => a.names.concat(z.names.filter((s) => !a.names.includes(s))).reduce((s, x) => { const k = a.names.indexOf(x) >= 0 ? a.category[a.names.indexOf(x)] : z.category[z.names.indexOf(x)]; return s + (k === c ? o[x] || 0 : 0); }, 0);
const m = (c) => w.names.reduce((s, _, i) => s + (w.cat[i] === c ? w.B[i] * b[i] : 0), 0) / w.names.reduce((s, _, i) => s + (w.cat[i] === c ? w.B[i] : 0), 0);
for (const c of ['producer', 'invertebrate']) console.log(c, 'model x', m(c).toFixed(2), 'lake x', (sum(after, c) / sum(before, c)).toFixed(2));
for (let i = 0; i < w.n; i++) if (w.cat[i] === 'invertebrate') console.log(w.names[i].padEnd(28), 'M', a.M[a.names.indexOf(w.names[i])].toExponential(1), 'model', b[i].toFixed(2), 'lake', after[w.names[i]] === undefined ? 'gone' : (after[w.names[i]] / before[w.names[i]]).toFixed(2));
console.log('new in 1986:', z.names.filter((s) => !a.names.includes(s) && z.category[z.names.indexOf(s)] !== 'producer'));
