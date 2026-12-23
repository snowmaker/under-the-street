# Under the Street

Run a mini excavator on a San Francisco utility crew: dig the trench to grade without cracking the gas main, then see what's really under the city.

**Play it: https://underthestreetsf.com**

![Under the Street: the street above, the pipes, cisterns and a Gold Rush ship below](media/poster.jpg)

## What it is

Under the Street is a real-time 3D browser game about the people who dig up San Francisco's streets. You sit in the cab of a mini excavator and pilot its four hydraulic joints (swing, boom, stick and bucket) to dig a trench through streets covered in spray-painted utility marks. The bucket is heavy and lags behind your hands. Touch a pipe gently and nothing happens, scrape it and you pay a fine, swing into it fast and it cracks. Each job is a different neighborhood and time of day: the Outer Sunset, the Mission, Chinatown at night, the Financial District in the rain, and an endless Night Shift on randomly generated streets. You'll learn the hydrovac (which blasts soil loose with water and vacuums up the slurry) and ground radar along the way. When a shift is done, an X-ray view opens the street like a diorama, with true stories about what you dug past, from the high-pressure fire mains to buried Gold Rush ships. There's also an Excavator Rodeo with basketball, tire-stacking and bowling-pin challenges.

![Pro mode in Dogpatch: dumping the last bucket into the truck](media/screenshot-pro.jpg)

## Controls

This version is built for a laptop keyboard. A live key legend and a one-line advisor prompt are always on screen, so you never need to memorize anything. On the title screen, press **Enter** for **Pro** (real ISO excavator controls) or **→** then **Enter** for **Junior** (you steer the bucket teeth and the machine works out the joints). **M** switches seats at any time.

| Motion | Pro (ISO) | Junior |
| --- | --- | --- |
| Raise / lower | I / K or ↑ / ↓ | I / K or ↑ / ↓ |
| Swing left / right | A / D | A / D or ← / → |
| Reach out / pull in | W / S | W / S |
| Curl (scoop) / dump | J / L or ← / → | Space / E |

| During play | Keys |
| --- | --- |
| Fine control | Hold **Shift** |
| Camera and sound | **C** cab or chase view, hold **V** to peek into the cut, **N** sound |
| Menus | **H** controls, **Esc** pause, **B** journal, **R** new street |
| Tools | **1** excavator, **2** hydrovac (WASD to aim, hold Space to blast and vacuum, F to empty the tank), **3** radar |
| Grading | **Enter** submits once you've cut 85% of the box |
| After the shift | **Tab** X-ray, **D** depth, **L** labels |
| Rodeo | **G** from a menu, then **1–3** |
| Pro option | **P** switches to the SAE pattern (boom and stick swapped) |

Gamepads and on-screen touch sticks also work, but this build wasn't designed for phones.

## Run it locally

The whole game is a single self-contained file, `web/index.html` (about 3 MB, no network requests). Serve it with:

```sh
npx serve web
# or
python3 -m http.server -d web 8000
```

Then open the printed URL (for example http://localhost:8000). You need a browser with WebGL 2. Opening `web/index.html` directly from disk also works.

To rebuild it from source (Node 20+):

```sh
npm ci
npm run build
```

The build bundles `src/` with esbuild and inlines the four images in `src/media/`. It reproduces the shipped `web/index.html` byte for byte. `npm run test:all` runs the simulation tests (autopilot campaigns, contact speed, grading, the advisor, rain and more). The browser tests in `scripts/check-browser.sh` need Playwright's Chrome, and some write screenshots to `shots/`. The journal stories and their sources are in `src/content.js`.

## How it was made

Under the Street was built with **Astra 6.3**, YC's AI game builder (https://astra-games.ycombinator.com), over **7 prompt turns** from Jared. Every prompt is in [prompts/history/](prompts/history/), lightly edited to remove private details. Before the first turn, Jared and his AI assistant wrote a set of binding design decisions and later a small three.js pilot of the excavator controls. Both are in [refs/](refs/).

The first version dug in a 2D cross-section. Jared liked the look but not the digging, so version 2 rebuilt the core around a real 3D excavator that you learn to pilot. Version 2.1 added the always-on advisor that tells you the next key to press, and this repository is that version.

### What it took

- **Model:** Astra 6.3 (gpt-6.3-astra)
- **Prompt turns:** 7
- **Agent time:** roughly 35 agent-hours over about two days
- **Compute:** about $550 of model usage

## Part of How the Bay Works

Under the Street is one of six games in Jared Friedman's [How the Bay Works](https://howthebayworks.com) series:

- [sfroadzipper.com](https://sfroadzipper.com)
- [cargocraneoperator.com](https://cargocraneoperator.com)
- [recyclingsorter.com](https://recyclingsorter.com)
- [cablecardriver.com](https://cablecardriver.com)
- [cargoshipcaptain.com](https://cargoshipcaptain.com)
- [underthestreetsf.com](https://underthestreetsf.com) (this game)

## Disclaimer

This is an independent fan project. It is not affiliated with or endorsed by PG&E, the San Francisco Public Utilities Commission, San Francisco Public Works, SFMTA/Muni, USA North 811, the National Park Service, any equipment manufacturer, or any other agency or company mentioned. The streets and buried utilities are randomly generated, not real utility maps. The game is not training material: in real life, call 811 before you dig.

## License

- **Code:** MIT, see [LICENSE](LICENSE).
- **Original images:** CC BY 4.0, see [LICENSE-ASSETS.md](LICENSE-ASSETS.md).
- **Third-party material** (three.js): see [CREDITS.md](CREDITS.md).
