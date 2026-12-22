# CU Boulder Sim history

## December 21, 2026 · Startup and recovery

A missing script previously left the loading screen up indefinitely. A missing terrain image showed WebGL advice and still allowed the map shortcut. Both failures were reproduced in WebKit on the December 16 build.

- [Startup and controls](https://github.com/jackjlong/anywhere_arcade/commit/558ec4f) keep input disabled until the first frame. The screen reports image progress, offers a retry on slow loads and distinguishes missing resources from graphics problems. Retry starts a fresh walk.
- [WebKit checks](https://github.com/jackjlong/anywhere_arcade/commit/e90aa80) verified recovery after a missing module, stylesheet or terrain image, unavailable WebGL 2 and a simulated graphics interruption with the offline map open. A delayed terrain download finished without a reload.

The first frame also revealed missing foreground trees that returned on the next draw. The simulator now draws the scene a second time after the library reflection pass before revealing it. A frozen Norlin Quad view reproduces the problem without the fix and shows the canopy with it.

See the [recovery screen](docs/recovery.jpg) and [verification procedure](docs/DEVELOPMENT.md#checking-startup-failures).

## December 16, 2026 · Walking guide

The map now offers **Walk here** alongside the twelve instant viewpoints. A search or outline selection previews a destination. Confirming it keeps the student in place. A gold arrow and the minimap point to a fixed exterior target until arrival, cancellation, reset or a viewpoint jump.

- [Destination selection](https://github.com/jackjlong/anywhere_arcade/commit/097de9c) uses public entrances, modeled approaches or an edge inside the walking area. The tests include the Varsity bridge and four building approaches.
- [Map and guide](https://github.com/jackjlong/anywhere_arcade/commit/06ca226) adds the walking action, distance and arrival display.
- [Navigation](https://github.com/jackjlong/anywhere_arcade/commit/a57da11) connects the guide to movement and adds direct confirmation with Enter. During the first WebKit check, Tab skipped the action button.

The guide reports straight-line distance. The student still chooses the path around buildings and water. See [how to try it](README.md#walk-to-a-place).

## December 16, 2026 · Playable campus baseline

Milestones appear in development order. Commit links identify the source at each step. The campus reconstruction includes several local passes preserved together in one commit.

| Step | What changed | Source |
| --- | --- | --- |
| 1 | Established main campus walks, roads and quads, then added UMC and Farrand Field. | [Grounds](https://github.com/jackjlong/anywhere_arcade/pull/3) · [UMC](https://github.com/jackjlong/anywhere_arcade/pull/2) |
| 2 | Filled the lawns and added the tree canopy. | [Lawns](https://github.com/jackjlong/anywhere_arcade/pull/6) · [Landscape](https://github.com/jackjlong/anywhere_arcade/pull/5) |
| 3 | Built the Norlin Quad scene, opened views across the lawn and refined Old Main and Macky. | [Early quad](https://github.com/jackjlong/anywhere_arcade/compare/9322698...c7c2743) |
| 4 | Preserved the playable third-person campus, expanded districts, lake and bridge, animated student, campus life, search, twelve viewpoints, postcards, collision and camera tests, and the offline build. | [51de85f](https://github.com/jackjlong/anywhere_arcade/commit/51de85f) |
| 5 | Added build checks for static files, portable assets and license notices. CI now runs the offline build. | [90cb0b9](https://github.com/jackjlong/anywhere_arcade/commit/90cb0b9) |
| 6 | Separated seven district builders from common facade geometry and render batches. Added validation for generated geometry on sloping ground. | [f0c7583](https://github.com/jackjlong/anywhere_arcade/commit/f0c7583) |
| 7 | Combined packaging and building changes on the review branch. The 23 core mesh hashes matched before and after on both flat and sloped test ground. | [88a4dde](https://github.com/jackjlong/anywhere_arcade/commit/88a4dde) |

See the [development guide](docs/DEVELOPMENT.md) for the code layout and checks. The [review thread](https://github.com/jackjlong/anywhere_arcade/pull/7) tracks integration with main.
