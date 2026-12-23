import { build, simulate } from './engine.js';
const webs = {};
onmessage = ({ data: m }) => {
  if (m.type === 'web') { webs[m.key] = build(m.raw); return; }
  const web = webs[m.key];
  if (m.type === 'run') {
    const r = simulate(web, { events: m.events, start: m.start, params: m.params });
    postMessage({ id: m.id, frames: r.frames, deaths: r.deaths });
  }
  if (m.type === 'sure') { // the same loss again with every setting shuffled within a believable range
    let s = 11; const pick = (a, b) => a + (b - a) * ((s = (s * 48271) % 2147483647) / 2147483647);
    for (let k = 0; k < m.runs; k++) {
      const params = { v: pick(1.5, 4), s: pick(0.2, 0.8), h: pick(1, 1.5), k: pick(1.5, 3) };
      const r = simulate(web, { events: [{ t: 0, remove: m.removed }], params, tol: 3e-3 });
      postMessage({ id: m.id, k, lost: r.deaths.filter((d) => d.cause !== 'removed').map((d) => d.i) });
    }
    postMessage({ id: m.id, done: true });
  }
};
