# Flight Path

Your year of birding as a few shareable cards, built from your own eBird data.
Made for the Kent County, Michigan channel on our statewide birding Discord.

Everything runs in the browser. The CSV you load never leaves your device, and
there is no server, account, or database.

## How it works

1. Request your data at [ebird.org/downloadMyData](https://ebird.org/downloadMyData).
   eBird emails a zip containing `MyEBirdData.csv`.
2. Open the site and drop the zip in, or the CSV inside it.
3. Tap through the cards and share the ones you want to post. On phones,
   Share opens the share sheet (Discord is in it). On desktop it's Copy
   image: click it, then paste into Discord. A download button is always
   there too. Cards are 1080x1350 (4:5), which displays well inline in
   Discord. Each card's image is made in the background once it's on
   screen, so sharing is instant. The last card adds Share cards…, which opens
   a picker of every card. Tick up to 10 (the most a phone's share sheet and a
   Discord message take) and share them at once; on desktop it downloads the
   ticked cards, with no limit.
4. To send the deck itself, tap Share deck. It makes a link that opens
   the same cards, ready to tap through, for anyone you send it to. See
   [Deck links](#deck-links).

## Cards so far

1. **Cover**: your places connected month by month, drawn as your flight path.
   The order within each month is drawn from a seed (see [Deck links](#deck-links)).
2. **Headline numbers**: species, checklists, hours, miles traveled, lifers (or days
   afield in your first year on eBird), locations, and biggest day.
3. **First checklist of the year**: where, when, and what was on it, plus that
   day's totals. The export doesn't record which bird came first, so this is
   the checklist, not the bird.
4. **Lifers**: new species in the order you found them. Skipped if there were
   none, and in a first year on eBird, when every species is a lifer.
5. **Welcome back**: up to five species seen again after missing at least one
   whole calendar year, oldest absence first. Needs at least two.
6. **Top spot**: your most-visited location and any species you found only there.
7. **Top birds**: top five species by how many of your checklists they appeared on.
   Ties share a rank. When #1 is one of the birds nearly everyone logs (robin,
   chickadee, cardinal, goose…) and the year has ten checklists or more, the
   card admits it: "Same as basically everyone." It names no place, since
   deck links travel beyond the Kent channel.
8. **Seen exactly once**: birds that showed up on a single checklist all year.
9. **Months**: checklists per month, with your busiest month called out.
10. **Spring arrivals**: first-of-year dates for returning migrants in your
   home state, against last year's. Only species first seen between March
   and June both years count, and only if you birded at home before March
   both years, so residents and trips stay out. Needs at least three.
11. **Clock**: a 24-hour dial of when your checklists started, with your peak
   hour called out. Needs ten checklists with start times.
12. **Grind**: your slowest complete checklist of an hour or more, by minutes per species.
13. **Persona**: one of a set of birding personas, with the three stats that
   back it up. Two personas come from party size (the export's "Number of
   Observers"): Lone Wanderer and Field Trip Regular. Logic is in `js/persona.js`. Thresholds are first guesses to
   tune against real exports. Add `?persona=<id>` to the URL to preview any
   persona's card (for example, `?persona=lakeshore`).
14. **Map**: every place you birded, on an outline map with no streets. Pins
   are grouped on a grid of about 10 km and placed at a fixed, seeded spot
   inside their cell, so nobody's yard is identifiable, and repeat visits
   grow a pin instead of adding one. Out-of-state travel is
   named, and when it zooms the map far out, an inset shows home. The map
   loads only when this card is reached.

   The card plays your year one month per second: the map frames wherever
   you birded that month, and all of that month's places bloom at once
   (new places pop in, revisited ones grow). Any year plays in about 12
   seconds, however much someone traveled. Tapping skips to the end,
   Replay runs it again, and sharing always captures the final frame. With
   reduced motion turned on, the card shows the final frame directly.
15. **Summary**: the whole year on one card, the one most worth posting. It
   bookends the cover: the same sky at sunrise, the flight path drawn large,
   the species total, and an effort line (checklists, hours, miles). Instead
   of top birds (the same for everyone), it shows three highlights picked for
   each birder in `js/highlights.js`: their home state's year list, then the
   most impressive of growth over last year, biggest day, longest streak,
   lifers, and states visited, with modest fallbacks for lighter years
   (including how often they birded with company).

Cards are read inline in Discord at about a third of their size, so any card
text that carries meaning is at least 34px (about 10px on a phone).

Each card animates once as it's shown (counts tick up, lists cascade, bars
grow) and then holds still. Sharing freezes the finished card first, so the
image is never caught mid-animation. Reduced motion turns entrances off.

## Development

No build step. Serve the folder and open it:

```sh
npm start          # node tools/serve.mjs, at http://localhost:8000/
npm test           # node --test
```

`npm install` is only needed to rebuild the map outlines (see `tools/build-map.mjs`). The site itself has no dependencies to install.

`node tools/check-cards.mjs <outDir> [export.csv]` screenshots every card at its
finished frame and checks each text element's contrast against the pixels
behind it (4.5:1 minimum). It needs Chrome or Edge (set `CHROME` if it isn't
found), serves the site itself, and exits with code 1 if any text falls short.
It runs with the page effects off (`?fx=off` and reduced motion), so drifting
birds never land in its pixels. Add `--fx` to keep the effects on instead: it
hatches the egg and saves a full-window screenshot of each card with its sky,
flock and particles, for checking by eye (no contrast check). `--query=persona=dawn`
adds a query string.

`node tools/make-big-export.mjs <out.csv>` writes a large synthetic export
(20 years, about 65 MB) for performance testing. It loads in about 3 seconds
on a laptop, using about 190 MB of memory.

`samples/demo.csv` is a simulated export (with a few added checklists to exercise the seen-once and grind cards) used by the "Try the demo data" button and the tests.

## Layout

- `js/parse.js`: CSV parsing and column normalization (handles the header variants eBird has used)
- `js/stats.js`: per-year numbers: species, lifers, effort, streaks, top location
- `js/persona.js`: persona rules
- `js/highlights.js`: picks the summary card's highlights
- `js/slides.js`: card markup
- `js/places.js`: grid-snapped pins, home area, and trips for the map card
- `js/mapcard.js`: the map card, drawn on a canvas from bundled outlines (no map library or tile service)
- `js/camera.js`: map projection, view fitting, and the smooth zoom-and-pan used between months
- `js/unzip.js`: reads the CSV out of eBird's zip using the browser's built-in decompression
- `js/share.js`: packs a deck into a link and opens one
- `js/analytics.js`: Google Analytics on the live site only: visits and bare event names, with the deck stripped from the address
- `js/app.js`: upload, navigation, PNG export, and deck links
- `js/fx/`: the hatch, the flock and each card's scene (see [Hatch, flock and scenes](#hatch-flock-and-scenes)). `index.js` is the only part `app.js` uses.
- `sounds/`: the effect sounds, CC0 MP3s; sources in `sounds/NOTICE.md`
- `data/map.topo.json`: outlines for the map: Natural Earth countries (minus Antarctica) and lakes, Census state lines, Michigan counties (all public domain). Rebuild with `tools/build-map.mjs`.
- `vendor/`: [html-to-image](https://github.com/bubkoo/html-to-image) 1.11.11 (MIT) for saving cards, [topojson-client](https://github.com/topojson/topojson-client) 3.1.0 (ISC) for reading the map outlines, and a subset of [ogl](https://github.com/oframe/ogl) 1.0.11 (Unlicense: `src/core`, `src/math`, `src/extras/Sphere.js`) for drawing the egg

## Privacy

Cards are made to be posted publicly, so:

- Coordinates are stripped from every location name. eBird often names personal
  locations after them, like "Michigan 66 (42.766, -85.074)".
- Map pins are grouped on a ~10 km grid and drawn at a seeded spot inside
  their cell, on a map with no streets. The cover's flight path uses the
  same places.
- The page never uploads the export anywhere.
- A deck link carries only what the cards show (see below).

## Deck links

Share deck makes a link like `…/flightpath/#deck=…` that rebuilds the
same cards for whoever opens it. There's no server: the deck is compressed
into the part after `#`, which browsers never send anywhere. GitHub Pages
only ever sees a request for the page itself.

A link holds the numbers, names, and dates on the cards, the lists cut to
what the cards show, and places as ~10 km cells with a visit count and the
months they were visited. It never holds the export, exact coordinates, or
anything a card doesn't show. Links can't be taken back once sent, since
there's nothing on a server to delete.

To keep links short (about 1,000 characters for most years, under 2,000
for a heavy one, so they fit in a Discord message), the order of visits
isn't in the link. It's regenerated from a seed (the year and checklist
count), along with each place's spot inside its cell. Every deck, including
the owner's own, is built from this packed form, so a link always shows
exactly what its owner saw.

`js/share.js` holds the format. Its version number must go up when the
packed shape changes, with old versions still readable, so links already
posted keep working.

## Hatch, flock and scenes

The deck opens with a moment, not just a page change. None of it is part of a
card: effects live on the page around the cards, and a saved card image never
contains them.

- **The egg.** A speckled egg sits in a nest above the drop zone. It sways,
  wobbles when a file is dragged over, and wobbles harder while the export is
  read. Then the page fades to a spotlight and the egg glides to the middle of
  the screen as it grows. The chick pecks three times: each peck cracks a
  small star, then a flake chips off and leaves a hole. A crack runs round a
  seam drawn from the deck's seed, the cap pops off, shell pieces fly, and a
  flock bursts out (about 3.3 s in all, timeline in `js/fx/hatch.js`): **one bird per species seen
  that year** (up to 600). The birds fly the cover's flight path into the
  deck. A tap or key press skips straight to the deck.
- **The flock** (swallow-like birds: swept wings, forked tail) stays, drifting around the cards and away from the pointer.
  Over a card it is faint (at most 25% opacity) so text stays readable.
- **The murmuration.** On the Headline card the birds fly in and become the
  species number, at its exact spot, then lift off as the real number fades
  in. Years under 40 species ring the number instead. Saving the card mid-way
  still gives the number: a save ends the murmuration first.
- **Scenes.** The page's sky, particles and ambient sound follow each card,
  from its own data (`js/fx/scenes.js`): the Clock card by peak hour (dawn
  mist with a golden horizon, day, golden light with owl eyes, or night with
  stars and owl eyes), the Months card by busiest season (snowflakes, cherry
  blossoms, haze, leaves), and some personas (dawn, evening with owl eyes,
  fireflies, lakeshore). To preview a scene on every card, add `?scene=` with
  one of dawn, day, evening, night, winter, spring, summer, autumn, sunrise,
  dusk, fireflies or lake. The cover and summary
  skies carry on past the card's edges.
- **The Summary connects the dots.** Coming from the map, its pins lift off
  and fly onto the Summary's dots. Then a glowing bird flies the flight path
  arc by arc as the card draws it, in the order the year went, and the flock
  leaves in a V. Without effects the card still draws its dots first and its
  arcs one after another.
- **Sound.** An egg crack, wings, wind, a dawn chorus (dawn scenes only), an owl and gulls, from
  CC0 files in `sounds/` (a missing file is just silent). Sound starts only
  after a drop, tap or key press, is on at a gentle volume, and has a mute
  button the site remembers. It pauses when the tab is hidden.
- **Shared links** open on "Tap the egg to open it". The tap hatches the egg
  and also lets the browser play sound.

Modes (`js/fx/mode.js`): `?fx=off` turns everything off and the page behaves
exactly as before; with reduced motion turned on the egg is still and fades
out, with no flock or particles; without WebGL the egg is painted in 2D. The
deck link format is unchanged: everything the effects use (species count,
start hours, months, persona) is already on the cards.

## Known gaps

- Species filtering uses name patterns (drops "sp.", slashes, hybrids, domestics).
  Bundling the eBird taxonomy file would make it exact.
- The export doesn't flag exotic or escapee species, so species and lifer
  counts can run slightly higher than eBird's own totals.
- "Miles traveled" counts every traveling checklist, on foot or by car. The export has no travel mode, so the two are not split.
