# Credits

Under the Street was built with Astra 6.3. The streets, buildings, excavator, trucks, cable car, utilities, soil, crew and weather are all modeled and textured in code for this game. Every sound (diesel, hydraulics, digging, contact cues, rain, the hydrovac and neighborhood ambience) is synthesized in the browser at runtime. The game uses system fonts. The title art and the Rodeo cards in `src/media/` are renders of the game itself.

## Libraries

| Component | Where | Source | License |
| --- | --- | --- | --- |
| three.js r180 | Bundled into `web/index.html` at build time (installed from npm), and vendored in `refs/pilot/vendor/` | https://github.com/mrdoob/three.js | MIT (license text is included at the top of the bundled script and in the vendored files) |

Development-only tools (not shipped in the game): esbuild (MIT), Playwright (Apache 2.0), Prettier (MIT).

## Facts and stories

The in-game journal retells true stories about San Francisco's underground in our own words, with a source link on each card (see `src/content.js`). Sources include USA North 811, the SFPUC, San Francisco Public Works, the National Park Service (San Francisco Maritime), the Market Street Railway, KQED, The San Francisco Standard and the EPA. No text, photos or maps from those sources are included.

## Not included in this repository

- The 2D prototype and the concept frames that came before the first prompt (`refs/prototype/` and `refs/visual/` in the prompt history). The prototype embedded third-party reference photos.
- The trailer videos, which are larger than this repository allows. The poster frame is in `media/`.

Under the Street is an independent game, not affiliated with any utility, city agency or equipment manufacturer.
