# Planet Qube: first pass of the sumoqubes.com redesign

Branch `redesign/planet-qube`. Not merged, not deployed. The plan and the approved frames live in
`republicoffunltd/sumoqubes-br` under `docs/site-redesign/` (PLAN.md, HANDOFF.md, planet-mock/frames/).
Screenshots of this pass: `docs/redesign-shots/` (`-d` = 1440 x 900, `-m` = 390 x 844 phone).

## Run

No build step. Serve the folder and open it:

```
tools/serve.sh                     # http://localhost:8803/
node tools/shots.cjs <out> far,home,news,fighters,town,seasons,factory,turn d,m
node tools/check.cjs <out>         # drives the live site through the main paths; exit 1 on failure
```

Both tools use the Playwright and Chromium already on the machine. `index.html?still` stops the animation loop
(used by the screenshots); `?nogl` shows the page without WebGL; `?reduce` acts as reduced motion.

## Structure

| File | What it does |
| --- | --- |
| `index.html` | All the site's text as real HTML (sections, panels, company details), the HUD and the import map. |
| `site/main.js` | Address routing, panels, sound effects, intro, no-WebGL fallback. |
| `site/stage.js` | Renderer, camera states (intro, far, travelling, face), drag, taps, place names. |
| `site/faces.js` | One object per face: position on the cube, colours, sky, flat zone, name. |
| `site/planet.js` | Sea, stepped land, sand, cube trees (instanced), the belt. |
| `site/sets/*.js` | One file per face: home (ring + brawl), news, fighters, seasons, town, factory. |
| `site/sky.js` | Painted sky per section and the cube props in the air; cross-fade and fly in/out. |
| `site/logo.js`, `site/ink.js` | The block logo; the post pass that draws the black line on every edge. |
| `site/qubes.js`, `site/comicLook.js` | The game's fighters and its comic shader. |
| `site/news.js` | Reads `news-articles.json` (format unchanged; `admin.html` stays the editor) and cleans article HTML. |

Addresses: none or `#planet` (far), `#home` `#news` `#fighters` `#town` `#seasons` `#factory`, `#news/<slug>`,
`#news-list`, `#season/<id>`, `#about` `#rules` `#support` `#legal` `#menu` `#fame-pass` `#archive` `#hall`.
The old pages (`about.html`, `news.html`, `article.html?slug=`, ...) now redirect to these.

## Done in this pass

- Every face built at the level of the approved frames, desktop and phone framing.
- Far view: drag to spin (with inertia), tap a face or its name to land. Face view: back button, left/right
  screen edges, swipe, arrow keys; tapping a neighbour face peeking in goes there. Travel: zoom out, turn, zoom in (1.2 s).
- Intro: shadow grows, TAP!, the planet drops, BOOM. Skipped when the visit starts on an address or with reduced motion.
- Home brawl: four random fighters, tap to shove, ring outs, drop back in.
- News: newest story on the giant screen, next three on the belt, MORE NEWS kiosk to the full list, reader panel.
- Fighters: tap a fighter in the line-up (or use the hidden buttons) and it hops onto the podium.
- Seasons, Town, Factory, About, Rules, Support, Legal as described in PLAN.md.
- Removed: ESRB badge, "thousands of players", leaderboard/tournament/account claims, the EU trade mark sentence,
  the cookie choices that did not exist, Google Fonts (also on `legal.html`), the test article.
  `.vercelignore` keeps `admin.html`, `docs/` and `tools/` off the live site.

## Open (needs the team)

- Company legal name check, registered office, CRO number, VAT number: placeholders in `index.html` (`#company`).
- `legal.html` is still the old template for another product (accounts, cookie settings). Blocks launch.
- Fighter nickname, bio and catchphrase: empty slots in `#fighter-card` until the character review.
- QLOW and Jinx! are working titles.
- The belt around the planet: kept as the stage, as in the frames. Review.
- Brawl and select-screen motion is rest pose plus movement in code; the game's attack poses are not used yet.
- About/Rules/Support text was cut down to what the game does today; the team should read it.
- The hidden ring-out challenge in the Factory (phase 2) is not built.

## Not tested

- No real phone and no real GPU: everything was checked in headless Chromium with software rendering. Frame rate
  on a mid-range phone is not measured. Budget in place: pixel ratio capped at 2 (1.5 on small screens),
  2048 shadow map, ink pass at the capped resolution. The shadow map is still redrawn every frame.
- Safari and Firefox, touch drag on a real screen, screen readers.
