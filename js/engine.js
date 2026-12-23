// The food web engine. No randomness, no network calls: same input, same collapse.
// Every species starts exactly in balance with the published carbon budget, then
// populations change through hunger, being eaten, and crowding.

export const DEFAULTS = {
  v: 2,        // predator crowding (Ecosim's "vulnerability", default 2)
  s: 0.5,      // how full predators are at the start (Holling type II)
  h: 1.2,      // leaning towards common prey (1 = none; 1.2 after Williams & Martinez 2004)
  k: 2,        // plants can at most reach about this many times today's biomass
  gone: 0.02,  // fewer than 1 in 50 left counts as gone
  years: 60,
};

// Fraction of its food a species can lose before it cannot recover (all else equal).
export const breakingPoint = (p) => 1 / (p.v * (1 - p.s) + p.s);

// Some published stocks are so small that their turnover is unphysical (sea turtles
// eating 9,000 times their weight a year). Cap the pace; the balance is untouched.
const MAX_PACE = 200;

export function build(raw) {
  const n = raw.names.length;
  const living = raw.living.map(Boolean);
  const Q = new Float64Array(n), eaten = new Float64Array(n), toDet = new Float64Array(n);
  for (const [i, j, f] of raw.flows) {
    Q[j] += f;
    if (living[j]) eaten[i] += f; else toDet[i] += f;
  }
  const plant = raw.names.map((_, i) => living[i] && raw.imp[i] > Q[i] * 20 && raw.R[i] >= 0 && (Q[i] === 0 || raw.plants?.includes(i)));
  const web = { n, living, plant, B: Float64Array.from(raw.B), names: raw.names, raw };
  web.intake = Float64Array.from(raw.imp, (x, i) => x + Q[i]);
  web.eaten = eaten;
  web.toDet = toDet;
  // diet[i]: what i eats, w = share of its diet. A share from outside the web is constant.
  web.diet = Array.from({ length: n }, () => []);
  web.predators = Array.from({ length: n }, () => []);
  web.detIn = Array.from({ length: n }, () => []);
  for (const [i, j, f] of raw.flows) {
    if (living[j]) {
      const w = f / web.intake[j];
      web.diet[j].push({ i, w, f });
      web.predators[i].push({ j, w, f });
    } else web.detIn[j].push({ i, f });
  }
  web.outside = Float64Array.from(raw.imp, (x, i) => (living[i] && web.intake[i] ? x / web.intake[i] : 0));
  // keep: share of intake turned into flesh or fuel. The rest is waste.
  web.keep = Float64Array.from(web.intake, (q, i) => (living[i] && q ? 1 - 0.5 * Math.min(1, toDet[i] / q) : 1));
  web.pace = Float64Array.from(web.B, (b, i) => {
    const turn = b > 0 ? web.intake[i] / b : 0;
    return turn > MAX_PACE ? MAX_PACE / turn : 1;
  });
  web.trophic = trophicLevels(web);
  return web;
}

export function trophicLevels(web) {
  const t = new Float64Array(web.n).fill(1);
  for (let k = 0; k < 400; k++)
    for (let j = 0; j < web.n; j++) {
      if (!web.living[j] || !web.diet[j].length) continue;
      let sum = 0, tot = 0;
      for (const d of web.diet[j]) { sum += d.w * t[d.i]; tot += d.w; }
      // food from outside the web is taken to be like food from inside
      t[j] = web.plant[j] ? 1 : 1 + sum / tot;
    }
  return t;
}

// Rates of change of ln(biomass), split into causes.
function rates(web, p, x, on, out, J) {
  const { n, living, plant, diet, B, intake, eaten, keep, pace, outside } = web;
  const b = out.b, bh = out.bh, G = out.G, S = out.S, den = out.den;
  for (let i = 0; i < n; i++) { b[i] = on[i] ? Math.exp(x[i]) : 0; bh[i] = on[i] ? Math.exp(p.h * x[i]) : 0; }
  for (let j = 0; j < n; j++) {
    if (!living[j] || !on[j]) { S[j] = 0; den[j] = 1; G[j] = 0; continue; }
    let s = outside[j];
    if (plant[j]) s = 0; else for (const d of diet[j]) s += d.w * bh[d.i];
    if (plant[j]) for (const d of diet[j]) s += d.w * bh[d.i];
    S[j] = s; den[j] = 1 - p.s + p.s * s;
    if (plant[j]) den[j] = 1;
    G[j] = p.v / (p.v - 1 + b[j]);
  }
  if (J) J.fill(0);
  for (let i = 0; i < n; i++) {
    out.food[i] = out.pred[i] = out.f[i] = 0;
    if (!on[i]) continue;
    if (!living[i]) {
      let gain = web.raw.imp[i];
      for (const d of web.detIn[i]) {
        const src = d.i;
        const amount = living[src] && !plant[src] && on[src]
          ? d.f * (0.5 * b[src] * G[src] * S[src] / den[src] + 0.5 * b[src]) : d.f * b[src];
        gain += amount;
        if (J && on[src]) J[i * n + src] += (amount / (B[i] * b[i])) * pace[i];
      }
      let loss = 0;
      for (const q of web.predators[i]) if (on[q.j]) loss += q.f * b[q.j] * G[q.j] * bh[i] / den[q.j];
      const rest = web.intake[i] - eaten[i];           // burial, export, passing on
      out.f[i] = pace[i] * (gain / (B[i] * b[i]) - rest / B[i] - loss / (B[i] * b[i]));
      if (J) {
        J[i * n + i] -= pace[i] * (gain + (p.h - 1) * loss) / (B[i] * b[i]);
        for (const q of web.predators[i]) if (on[q.j]) {
          const l = q.f * b[q.j] * G[q.j] * bh[i] / den[q.j] / (B[i] * b[i]);
          J[i * n + q.j] -= pace[i] * l * (1 - b[q.j] / (p.v - 1 + b[q.j]));
        }
      }
      continue;
    }
    const c = pace[i] / B[i];
    const A = intake[i] * keep[i];
    const upkeep = A - eaten[i];
    let food;
    if (plant[i]) {
      food = A * (p.k - b[i]) / (p.k - 1);
      if (J) J[i * n + i] -= c * A * b[i] / (p.k - 1);
    } else {
      food = A * G[i] * S[i] / den[i];
      if (J) {
        J[i * n + i] -= c * food * b[i] / (p.v - 1 + b[i]);
        const k = c * A * G[i] * (1 - p.s) / (den[i] * den[i]) * p.h;
        for (const d of diet[i]) if (on[d.i]) J[i * n + d.i] += k * d.w * bh[d.i];
      }
    }
    let pred = 0;
    for (const q of web.predators[i]) {
      if (!on[q.j]) continue;
      const l = q.f * b[q.j] * G[q.j] * (bh[i] / b[i]) / den[q.j];
      pred += l;
      if (J) {
        J[i * n + q.j] -= c * l * (1 - b[q.j] / (p.v - 1 + b[q.j]));
        J[i * n + i] -= c * l * (p.h - 1);
        if (!plant[q.j]) for (const d of diet[q.j]) if (on[d.i]) J[i * n + d.i] += c * l * p.s * d.w * p.h * bh[d.i] / den[q.j];
      }
    }
    out.food[i] = c * (food - A);
    out.pred[i] = c * (eaten[i] - pred);
    out.f[i] = c * (food - upkeep - pred);
  }
}

function lu(M, n, piv) {
  for (let c = 0; c < n; c++) {
    let best = c, m = Math.abs(M[c * n + c]);
    for (let r = c + 1; r < n; r++) { const a = Math.abs(M[r * n + c]); if (a > m) { m = a; best = r; } }
    piv[c] = best;
    if (best !== c) for (let k = 0; k < n; k++) { const t = M[c * n + k]; M[c * n + k] = M[best * n + k]; M[best * n + k] = t; }
    const d = 1 / M[c * n + c];
    for (let r = c + 1; r < n; r++) {
      const q = M[r * n + c];
      if (q === 0) continue;
      const g = (M[r * n + c] = q * d);
      for (let k = c + 1; k < n; k++) M[r * n + k] -= g * M[c * n + k];
    }
  }
}
function solve(M, n, piv, y) {
  for (let c = 0; c < n; c++) { const t = y[c]; y[c] = y[piv[c]]; y[piv[c]] = t; }
  for (let r = 1; r < n; r++) { let s = y[r]; for (let k = 0; k < r; k++) s -= M[r * n + k] * y[k]; y[r] = s; }
  for (let r = n - 1; r >= 0; r--) { let s = y[r]; for (let k = r + 1; k < n; k++) s -= M[r * n + k] * y[k]; y[r] = s / M[r * n + r]; }
}

/**
 * Run the web forward.
 * events: [{t, remove:[i]}, {t, restore:[i]}, {t, scale:[i, factor]}]
 * Returns frames (time, relative biomass) and deaths with their causes.
 */
export function simulate(web, { events = [], params = {}, start = null, tol = 1e-3 } = {}) {
  const p = { ...DEFAULTS, ...params };
  const n = web.n;
  const x = new Float64Array(n), on = new Uint8Array(n).fill(1);
  if (start) for (let i = 0; i < n; i++) { if (start[i] > 0) x[i] = Math.log(start[i]); else on[i] = 0; }
  const mk = () => new Float64Array(n);
  const o = { b: mk(), bh: mk(), G: mk(), S: mk(), den: mk(), food: mk(), pred: mk(), f: mk() };
  const o2 = { b: mk(), bh: mk(), G: mk(), S: mk(), den: mk(), food: mk(), pred: mk(), f: mk() };
  const J = new Float64Array(n * n), piv = new Int32Array(n), k1 = mk(), k2 = mk(), y = mk();
  const starve = mk(), hunted = mk();
  const frames = [], deaths = [];
  const lnGone = Math.log(p.gone);
  const queue = [...events].sort((a, b) => a.t - b.t);
  let t = 0, dt = 1e-4, steps = 0;
  const snap = () => frames.push({ t, b: Float32Array.from(x, (v, i) => (on[i] ? Math.exp(v) : 0)) });
  snap();
  const g = 1 + Math.SQRT1_2;
  while (t < p.years && steps < 6000) {
    while (queue.length && queue[0].t <= t + 1e-9) {
      const e = queue.shift();
      for (const i of e.remove || []) if (on[i]) { on[i] = 0; deaths.push({ i, t, cause: 'removed' }); }
      for (const i of e.restore || []) { on[i] = 1; x[i] = Math.log(e.at || 0.25); starve[i] = hunted[i] = 0; }
      if (e.scale) x[e.scale[0]] += Math.log(e.scale[1]);
      dt = 1e-4; snap();
    }
    const stop = queue.length ? Math.min(queue[0].t, p.years) : p.years;
    if (t + dt > stop) dt = stop - t;
    rates(web, p, x, on, o, J);
    for (;;) {
      const M = Float64Array.from(J, (v) => -g * dt * v);
      for (let i = 0; i < n; i++) M[i * n + i] += 1;
      lu(M, n, piv);
      k1.set(o.f); solve(M, n, piv, k1);
      for (let i = 0; i < n; i++) y[i] = x[i] + dt * k1[i];
      rates(web, p, y, on, o2, null);
      for (let i = 0; i < n; i++) k2[i] = on[i] ? o2.f[i] - 2 * k1[i] : 0;
      solve(M, n, piv, k2);
      let err = 0, move = 0;
      for (let i = 0; i < n; i++) if (on[i]) {
        err = Math.max(err, Math.abs(0.5 * dt * (k1[i] + k2[i])));
        move = Math.max(move, Math.abs(dt * (1.5 * k1[i] + 0.5 * k2[i])));
      }
      steps++;
      const lim = tol * 20;
      if ((err > lim || move > 0.7 || !(err < 1e9)) && dt > 1e-9) { dt *= Math.max(0.2, Math.min(0.5, 0.8 * Math.sqrt(lim / (err || 1)))); continue; }
      for (let i = 0; i < n; i++) if (on[i]) {
        x[i] += dt * (1.5 * k1[i] + 0.5 * k2[i]);
        starve[i] -= dt * 0.5 * (o.food[i] + o2.food[i]);
        hunted[i] -= dt * 0.5 * (o.pred[i] + o2.pred[i]);
      }
      t += dt;
      dt = Math.min(dt * Math.min(3, 0.85 * Math.sqrt(lim / (err || 1e-12))), 2);
      break;
    }
    for (let i = 0; i < n; i++) if (on[i] && web.living[i] && x[i] < lnGone) {
      on[i] = 0;
      deaths.push({ i, t, ...autopsy(web, i, x, on, starve[i], hunted[i]) });
      dt = Math.min(dt, 0.01);
    }
    snap();
  }
  return { frames, deaths, on, params: p, steps };
}

// Why did it die? ln(biomass) lost = extra hunger + extra predation, exactly.
function autopsy(web, i, x, on, hunger, hunted) {
  const h = Math.max(0, hunger), e = Math.max(0, hunted), tot = h + e || 1;
  const lost = web.diet[i].map((d) => ({ i: d.i, w: d.w, left: on[d.i] ? Math.exp(x[d.i]) : 0 }))
    .map((d) => ({ ...d, miss: d.w * Math.max(0, 1 - d.left) })).sort((a, b) => b.miss - a.miss);
  const by = web.predators[i].filter((q) => on[q.j]).map((q) => ({ i: q.j, w: q.f / (web.eaten[i] || 1), now: Math.exp(x[q.j]) }))
    .sort((a, b) => b.w * b.now - a.w * a.now);
  return { cause: h >= e ? 'hunger' : 'eaten', hunger: h / tot, hunted: e / tot, food: lost.slice(0, 4), foodLeft: 1 - lost.reduce((a, d) => a + d.miss, 0), by: by.slice(0, 3) };
}

// The oldest model there is (Dunne et al. 2002): a species dies only when no food reaches it.
// Two species that only eat each other do not keep each other alive, so we ask who can still
// be reached from the bottom of the web (Allesina & Pascual 2009).
export function starveOnly(links, n, removed) {
  const eatenBy = Array.from({ length: n }, () => []), eats = new Uint8Array(n);
  for (const [i, j] of links) if (i !== j) { eatenBy[i].push(j); eats[j] = 1; }
  const dead = new Set(removed), fed = new Set();
  const walk = [];
  for (let i = 0; i < n; i++) if (!eats[i] && !dead.has(i)) { fed.add(i); walk.push(i); }
  while (walk.length) for (const j of eatenBy[walk.pop()]) if (!fed.has(j) && !dead.has(j)) { fed.add(j); walk.push(j); }
  const gone = new Set();
  for (let i = 0; i < n; i++) if (!fed.has(i)) gone.add(i);
  return gone;
}
