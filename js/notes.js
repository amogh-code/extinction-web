// The folded-away parts of the page: method, limits, sources, credits.
const LICENCE = { zero: ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'], mark: ['public domain', 'https://creativecommons.org/publicdomain/mark/1.0/'], by: ['CC BY', 'https://creativecommons.org/licenses/by/3.0/'], 'by-sa': ['CC BY-SA', 'https://creativecommons.org/licenses/by-sa/3.0/'] };
const link = (t, u) => `<a href="${u}">${t}</a>`;
export async function fillNotes({ tough }) {
  const q = (s) => document.querySelector(s);
  q('#how').innerHTML = `
  <div><h4>It starts in balance</h4>Ecologists weighed each living thing in four real places, and measured how much carbon each passes to its eaters. That is the starting point.</div>
  <div><h4>Then you break it</h4>Each population grows when it eats and shrinks through living costs and being eaten. Hungry hunters lean on what is left. Below 1 in 50, a species counts as gone.</div>
  <div><h4>Why it breaks when it does</h4>With everything else steady, a species can lose about <span id="pct">67</span>% of its food and survive. Slide to change how tough life is, then try again.<br><input id="tough" type="range" min="1.3" max="6" step="0.1" value="2" aria-label="How fragile species are, from tough to fragile"><span style="float:right">fragile</span>tough</div>
  <div><h4>Same input, same collapse</h4>No dice. “How sure?” runs your loss again up to 30 times with every setting shuffled, one bar per run.</div>
  <div><h4>How each death is explained</h4>The engine adds up lost meals and extra predation until the last day. Whichever is larger is the cause.</div>`;
  q('#limits').innerHTML = `
  <div><h4>It misses hunters’ grip</h4>In 1985 the minnows were taken out of Tuesday Lake, Michigan, and bass put in. A water flea they ate rose almost sevenfold. This model, given the same lake without its minnows, says 2%. Trust it for hunger climbing up, not for what hunters hold down.</div>
  <div><h4>It only sees meals</h4>When Florida Bay’s sponges died in 1991, young lobsters suffered because they hide in sponges. No food web can know that.</div>
  <div><h4>Nobody learns a new trick</h4>Animals here shift between foods they already eat. Real ones sometimes find a new one.</div>
  <div><h4>Years are rough</h4>The order of events means more than the dates. Nothing moves in from next door, and there are no seasons or storms.</div>
  <div><h4>Some entries are groups</h4>“Snakes” is many species. The numbers describe the 1980s and 1990s, before pythons took over the Everglades.</div>
  <div><h4>It is not a forecast</h4>None of these four collapses has been tested in the real place. Please don’t.</div>`;
  q('#sources').innerHTML = `
  <div><h4>The four places</h4>Everglades marsh, cypress swamp and Florida Bay: Ulanowicz, Bondavalli, Heymans and Egnotovich, ATLSS network analyses, 1997 to 2000. Chesapeake Bay: Baird and Ulanowicz, 1989. Read from the ${link('enaR', 'https://github.com/cran/enaR')} collection by Borrett and Lau.</div>
  <div><h4>The rules</h4>${link('Foraging arena theory', 'https://pressbooks.bccampus.ca/ewemodel/chapter/foraging-arena-theory/')} (the idea behind Ecosim), feeding curves after Holling 1959, prey switching after Williams and Martinez 2004.</div>
  <div><h4>Checks against published numbers</h4><table><tr><th></th><th>Here</th><th>Paper</th></tr>
  <tr><td>Cypress swamp, feeding links</td><td>439</td><td>439</td></tr><tr><td>Florida Bay, feeding links</td><td>1767</td><td>1767</td></tr><tr><td>Everglades marsh, feeding links</td><td>617</td><td>576</td></tr>
  <tr><td>Benguela, worst order of loss</td><td>0.9798</td><td>0.9798</td></tr><tr><td>Ythan, random loss to halve it</td><td>0.37</td><td>0.38</td></tr><tr><td>Skipwith, the same</td><td>0.38</td><td>0.48</td></tr><tr><td>Benguela, the same</td><td>0.38</td><td>0.48</td></tr></table>
  From ${link('Bellingeri and Bodini', 'https://arxiv.org/pdf/1110.2519')}, ${link('Allesina and Pascual 2009', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2725316')} and the curve in ${link('Dunne and others 2002', 'https://theodatasci.github.io/biblio/dunne-2002.pdf')}. The last four test the simple “no food left” rule. The published “halve it” numbers are read off a curve through 16 webs, and two of ours break sooner than that curve. When the best-connected go first, all three do. The marsh file has 617 links, which that paper lists for the dry season.</div>
  <div><h4>The misses</h4>Tuesday Lake: Jonsson, Cohen and Carpenter 2005, from ${link('cheddar', 'https://github.com/cran/cheddar')}. Sponges and lobsters: ${link('Butler and others 1995', 'https://digitalcommons.odu.edu/biology_fac_pubs/29')}.</div>
  <div><h4>The look</h4>Anna Atkins, Photographs of British Algae, 1843. She laid seaweed on treated paper in the sun. Where it lay, the paper stayed white.</div>`;
  const r = q('#tough'); r.oninput = () => { tough(+r.value); q('#pct').textContent = Math.round(100 / (r.value * 0.5 + 0.5)); };
  const c = await (await fetch('data/credits.json')).json();
  q('#credits').innerHTML = `<p>Silhouettes from ${link('PhyloPic', 'https://www.phylopic.org/')}, turned into prints. Some stand in for a close relative. The fishes, plants and shells not listed were drawn for this site.</p>` + c.map((x) => `<p><i>${esc(x.name)}</i>, ${esc(x.by || 'unknown')}, ${link(...LICENCE[x.license])}</p>`).join('');
}
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
