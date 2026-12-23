# Extinction Web

**Take one species out of a real food web and watch what falls with it.**

Play: https://amogh-code.github.io/extinction-web/

![Green slime taken out of the Everglades marsh, part way through the collapse](shots/collapse.jpg)

Built by Amogh Sai Krishnan. More: [All my cool projects](https://amogh-code.github.io/)

## Play

- Press **Show me**, or drag any species off the sheet.
- Yellow means starving. A ghost means gone.
- Tap a ghost to see the chain that killed it.
- **Put it back.** See who returns.
- **How sure?** runs the same loss up to 30 times with every setting shuffled.
- Six puzzles, I to VI.

## How it works

Four places were weighed and measured by ecologists: how much of each living thing there is, and how much carbon moves from each to its eaters. That budget is the starting balance. Take something out and `js/engine.js` works forward:

- a species grows by eating and shrinks through living costs and being eaten
- feeding saturates when food is plenty, and hunters crowd each other when it is not
- hunters shift towards what is left
- under 2% of the starting amount counts as gone

It is one set of coupled equations, solved with a stiff second order method (Rosenbrock, with exact derivatives). No randomness and no server. The page draws with WebGL 2, in plain JavaScript with no build step.

## Run it

```
python3 -m http.server
node test/claims.mjs      # every number the page says out loud
node test/published.mjs   # against published papers
node test/tuesday.mjs     # against a real lake, where it fails
```

## Honest limits

- **It fails a real experiment.** Minnows were taken out of Tuesday Lake in 1985 and bass put in. One water flea rose 6.8 times and plant plankton fell to 0.29 of what it was. The model, given the minnows' removal, says 1.02 and 1.00. It is better at hunger climbing up a web than at what hunters hold down. Other species are off too: run the test to see them all.
- **Counts depend on settings.** With settings shuffled, the slime loss took 6 to 47 species in 30 tries. Read the main number as one plausible outcome.
- It knows only meals. Shelter, disease, seasons, storms and arrivals from next door are not in it.
- Some entries are groups of species. Dates are rough. It is not a forecast.
- The simple "no food left" rule, run on three other webs, matches the published worst case for Benguela (0.9798). Against the curves of Dunne and others (2002), one web matches for random loss and two break sooner. For losing the best connected first, all three break sooner.
- The marsh file has 617 links between living things. Bellingeri and Bodini list 576 for the wet season and 617 for the dry. The Florida Bay file has 122 living groups, and their table says 123.

## Data and credits

See [SOURCES.md](SOURCES.md).

## The start page

`index.html` is the start page: what this is, how to use it, then Start. The project itself is `play.html` beside it. The start page is written by [`start/make.mjs`](https://github.com/amogh-code/amogh-code.github.io/tree/main/start) in the home page repo, so change it there. Links with a `?` or `#` skip straight to `play.html`.
