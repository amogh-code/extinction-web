// Joins names, pictures and published numbers, and works out what falls when each species goes.
import fs from 'fs'; import { execFileSync } from 'child_process';
import { build, simulate } from '../js/engine.js';
const rows = JSON.parse(execFileSync('python3', ['-c', 'import sys,json;sys.path.insert(0,"tools");import species;print(json.dumps({k:species.rows(k) for k in species.WEBS}))']));
const only = process.argv[2];
for (const k of Object.keys(rows).filter((k) => !only || k === only)) {
  const raw = JSON.parse(fs.readFileSync(`data/raw/${k}.json`)), w = build(raw);
  const fall = raw.names.map((_, i) => (w.living[i] ? simulate(w, { events: [{ t: 0, remove: [i] }] }).deaths.slice(1).map((d) => d.i) : []));
  fs.writeFileSync(`data/${k}.json`, JSON.stringify({ ...raw, label: rows[k].map((r) => r[0]), art: rows[k].map((r) => r[1]), fall }));
  console.log(k, raw.names.length, fall.map((f, i) => [rows[k][i][0], f.length]).sort((a, b) => b[1] - a[1]).slice(0, 5).join(' '));
}
