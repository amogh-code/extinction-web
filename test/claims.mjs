// Every number the page says out loud, run again from the data. Stops with an error if one is wrong.
import fs from 'fs';
import assert from 'assert';
import { build, simulate } from '../js/engine.js';
const load = (k) => { const raw = JSON.parse(fs.readFileSync(new URL(`../data/${k}.json`, import.meta.url))); const w = build(raw); w.label = raw.label; return w; };
const W = Object.fromEntries(['marsh', 'bay', 'swamp', 'chesapeake'].map((k) => [k, load(k)]));
const at = (w, s) => { const i = w.label.findIndex((l) => l.startsWith(s)); assert(i >= 0, s); return i; };
// remove one after another, each from where the last run ended, as the page does
function lose(k, ...names) {
  const w = W[k]; let start, lost = new Set(), taken = [];
  for (const s of names) {
    const i = at(w, s); taken.push(i);
    const r = simulate(w, { events: [{ t: 0, remove: [i] }], start });
    r.deaths.filter((d) => d.cause !== 'removed').forEach((d) => lost.add(d.i));
    start = Array.from(r.frames.at(-1).b); for (const q of [...lost, ...taken]) start[q] = 0;
  }
  return { n: lost.size, has: (s) => lost.has(at(w, s)), start };
}
const say = (t, ok) => { console.log(ok ? 'ok  ' : 'BAD ', t); assert(ok, t); };
say('nothing removed, nothing changes', Object.values(W).every((w) => { const r = simulate(w, { events: [] }); return !r.deaths.length && r.frames.at(-1).b.every((b, i) => !w.living[i] || Math.abs(b - 1) < 1e-3); }));
say('lose the panther: 0 fall', lose('marsh', 'Florida panther').n === 0);
const slime = lose('marsh', 'Green slime'); say(`lose the slime: 36 fall (${slime.n})`, slime.n === 36);
{ const r = simulate(W.marsh, { events: [{ t: 0, restore: [at(W.marsh, 'Green slime')] }], start: slime.start }), end = r.frames.at(-1).b;
  say('put it back: the 36 stay gone', W.marsh.living.filter((l, i) => l && end[i] < 0.02).length >= 36); }
say('snail kite falls with the apple snail', lose('marsh', 'Apple snail').has('Snail kite'));
say('panther falls with the muskrat', lose('marsh', 'Muskrat').has('Florida panther'));
say('striped bass falls with drifting algae', lose('chesapeake', 'Drifting algae').has('Striped bass'));
say('bay, one alga: 4 fall', lose('bay', 'Blue-green').n === 4);
say('bay, two algae: 25 fall', lose('bay', 'Blue-green', 'Leaf algae').n === 25);
say('bay, three: 40 or more fall', lose('bay', 'Blue-green', 'Leaf algae', 'Turtle grass').n >= 40);
