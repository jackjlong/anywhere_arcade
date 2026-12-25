# CU Boulder Sim history

## December 24, 2026 · Landmarks rebuilt from photographs

The campus now has one painted look, and its main landmarks were rebuilt by finding where each photographer stood and measuring from there. The branch is `feat/m1-preview`. The [reference brief](docs/MAIN_CAMPUS_REFERENCES.md) lists what is measured, what is a guess and what still looks wrong. The [style guide](docs/STYLE.md) explains the shared look.

- **Look.** One late-afternoon light, painted sky, haze and palette in `src/look.ts`. Walks are the warm tan measured from photographs.
- **Setting.** The Flatirons and meadows follow outlines traced in a campus aerial. Distant trees connect to the foothills, the pale gap at the edge of the ground is closed, and roads no longer smear past the edge of the map.
- **Engineering Center.** Rebuilt from five photographs, with the sunken west court dug out. Its stairs can be walked.
- **Folsom Field.** Rebuilt with a sunken field, the official buffalo at midfield and the seats in front of Dal Ward and Champions Center measured from two field photographs.
- **Dal Ward, Champions Center, Wolf Law, Fiske, the six Kittredge halls and the Events Center** are all new models. The Events Center is a low concrete arena, no longer a sandstone block. Only its east side is known.
- **Halls.** JILA's towers and Eaton follow photographs. Entrance steps meet their doors and the ground.
- **Getting around.** A building's name appears as you walk up to it. The map has 23 stops, with Leeds and Fiske added.

Checked with `npm run check`, `npm run offline` and the browser suite in headless Chrome: desktop and phone-sized controls, recovery from failed downloads, and a walk to all 284 named building records. In a paired run on one Mac, loading took about 0.1 s longer than before the landmarks were combined and frame times matched. JavaScript is 3.6 MB before compression. Safari, WebKit and physical phones were not tested for this version.

## December 22, 2026 · Connected campus districts

The [district walk](docs/DISTRICTS.md) extends the ground beyond the old Main Campus limits. The [December extract](https://github.com/jackjlong/anywhere_arcade/commit/edb1ef6) and [shared terrain and guide](https://github.com/jackjlong/anywhere_arcade/commit/06cee30) connect the historic core, southeast Main, north of the creek, Williams Village, East Campus and CINC. CU South remains outside the game. The map has 21 stops. Preview distance is straight-line. On a walk the arrow leads to the next turn and a gold line follows the suggested route.

- [Old Main](https://github.com/jackjlong/anywhere_arcade/commit/dddf2e3), [Macky and Varsity](https://github.com/jackjlong/anywhere_arcade/commit/bfa6de2) gained distinct approaches. The [December plan comparison](https://github.com/jackjlong/anywhere_arcade/commit/e22470f) changed CHAP, Code Talker and Darley. The Baker stair check caught a conflicting shed footprint. The simulator follows the stair shown on CU’s plan.
- [Route trials](https://github.com/jackjlong/anywhere_arcade/commit/efb325d) caught a failure when walking away from Wolf Law. Testing each destination exposed inaccessible interior walls and a bridge blocking the Engineering courtyard. [The fix](https://github.com/jackjlong/anywhere_arcade/commit/f3608b2) opens the crossing and uses exterior approaches for connected wings.
- [Search and walking checks](https://github.com/jackjlong/anywhere_arcade/commit/7806851) cover 193 linked building codes. Press H while walking to hide the minimap and location, or use Controls on a phone. The [views](docs/DISTRICTS.md) show the result.
- 58 tests, four validators and both builds passed. The standalone scene supplied the collision geometry for the 18-leg walk of 11,832 m. Separate runs from Norlin reached 284 named building records, covering 253,525 m summed across rounded distances. Targets included 105 entrances, 44 approaches and 135 edges. These are fixed-step motion tests. They establish reachability in the model from the tested start.
- Headless WebKit captured all 21 stops, seven further views and two map scales at each viewport. The recovery tests included missing assets, WebGL and context loss and a slow download. JavaScript grew to 3.38 MB before compression. Physical devices and recognition by students remain untested.

## December 22, 2026 · Afternoon light on Norlin Quad

The [opening view](docs/norlin-quad.jpg) and [portrait walk](docs/walking-guide.jpg) show the first stage of the visual rebuild. The daylight walking view in [Stanford Simulator](https://stanfordsimulator.com/) inspired the warm paths, cooler shade and clear sky. The new [lighting](https://github.com/jackjlong/anywhere_arcade/commit/ddfdcbe) uses CU's existing panorama, buildings and vegetation. The sun direction stays fixed. The atmospheric changes fade out beyond the quad.

The renderer shades the sky behind opaque surfaces and grades colors in the existing materials. The eight matched stills retained the same camera poses, triangles and draw counts. The [WebKit checks](https://github.com/jackjlong/anywhere_arcade/commit/d5ca3da) now cross the western boundary in both directions. At the lake bridge the largest pixel difference was one RGB level per channel in either viewport.

[Headless WebKit 26.4 on macOS](docs/DEVELOPMENT.md#comparing-norlin-quad-rendering) compared def7afa with ddfdcbe in both orders. Each build ran nine timed sprints and three separate WebGL measurements per viewport.

| Profile | Mean interval | Median / p95 / p99 | Intervals over 33 ms |
| --- | --- | --- | --- |
| Portrait 390 × 844, DPR 2 | 16.672 → 16.709 ms | 17 / 17 / 18 → 17 / 18 / 18 ms | 1 of 3,203 → 4 of 3,196 |
| Desktop 1440 × 900, DPR 1 | 16.686 → 16.722 ms | 17 / 18 / 19 → 17 / 18 / 19 ms | 2 of 3,200 → 5 of 3,193 |

The portrait p95 rose by 1 ms in each round. The longer pauses varied. In the final uninterrupted round, the longest portrait interval was 39 ms before and 18 ms after. Across all rounds the portrait maximum went from 39 to 58 ms. Opening buffer submissions held at 37,055,560 bytes in portrait and 39,790,132 on desktop. Physical phone speed, heat and battery use remain unmeasured.

## December 21, 2026 · Norlin foliage, lawn and stone

CU’s [west lawn](https://www.colorado.edu/today/sites/default/files/article-thumbnail/norlin_quad353_0.jpg) and [entrance](https://www.colorado.edu/bfa/sites/default/files/styles/large_image_style/public/article-image/norlin_whoknows.jpeg?itok=MiAx3S0y) photos guided this pass. The [opening view](docs/norlin-quad.jpg) keeps the center of the quad open and the west door visible.

- [Trees](https://github.com/jackjlong/anywhere_arcade/commit/a19121e) use smaller leaf clusters along branching twigs. Gaps between the clusters break up the shade beneath the canopy. The opening check measured 88.1% coverage in its fixed sample, down from 90.6%.
- [Grass](https://github.com/jackjlong/anywhere_arcade/commit/2948547) follows broad mowing passes across the lawn. The blades catch more light in shade. The portrait scene retains 9,000 tufts with three blades each.
- [Stone](https://github.com/jackjlong/anywhere_arcade/commit/6321aef) varies from rose to buff across the piers. Irregular mineral veins replace the repeating diamond pattern. The wall has staggered joints and the stair risers are closer in tone to the treads.

Packing grass colors across campus reduced opening WebGL buffer uploads by 729,000 bytes in portrait and 1,620,000 on desktop. The new broadleaf pattern adds 256 × 512 texels to the existing texture, about 699,000 bytes with mipmaps at four bytes per texel. These figures exclude driver overhead and do not measure total memory.

[Offline WebKit 26.4 trials](docs/DEVELOPMENT.md#comparing-norlin-quad-rendering) compared 738d60c and 6321aef in both orders on macOS. Each build ran six timed sprints per profile plus two separate WebGL samples. Pooled callback intervals are shown below.

| Profile | Median / p95 / p99, before and after | Intervals over 33 ms, before → after | Opening buffer bytes, before → after |
| --- | --- | --- | --- |
| Portrait 390 × 844, DPR 2 | 17 / 18 / 19 ms | 2 of 2,133 → 0 of 2,136 | 37,784,560 → 37,055,560 |
| Desktop 1440 × 900, DPR 1 | 17 / 18 / 19 ms | 1 of 2,135 → 1 of 2,135 | 41,410,132 → 39,790,132 |

The first portrait comparison moved from 18 to 19 ms at p95. The reverse-order repeat measured 18 ms for both. The longest desktop interval rose from 35 to 42 ms. Physical phones and sustained thermal load remain untested.

## December 21, 2026 · Norlin Quad rendering

The [west entrance](https://github.com/jackjlong/anywhere_arcade/commit/e1216ed) uses the spacing of the library piers to frame the windows. CU’s [west lawn](https://www.colorado.edu/today/sites/default/files/article-thumbnail/norlin_quad353_0.jpg) and [central facade](https://www.colorado.edu/bfa/sites/default/files/styles/large_image_style/public/article-image/norlin_whoknows.jpeg?itok=MiAx3S0y) photographs guided the sandstone, glazing, steps and planters. Each of 804 glass panes now draws just its exposed face, saving 8,040 triangles whenever the batch is visible.

The [renderer](https://github.com/jackjlong/anywhere_arcade/commit/2bd75e6) uploads only the populated part of tree and pedestrian buffers. It skips offscreen casters whose shadows cannot reach the view. The opening reflection and lake keep all nearby casters. Turning in place can now refresh shadows more often. Canvas size, shadow resolution, tree density and the opening redraw are unchanged.

[Matched offline sprints](docs/DEVELOPMENT.md#comparing-norlin-quad-rendering) ran in headless WebKit 26.4 on macOS. Each profile covered three timed runs and one separate WebGL measurement per build. Values below compare 33a6847 with e1216ed on the 32 m course after 10 m of warmup.

| View | Median / 95th percentile interval | Shadow triangles per frame | Buffer updates per frame |
| --- | --- | --- | --- |
| Portrait 390 × 844, DPR 2 | 17 / 17 → 17 / 17 ms | 390,613 → 275,663 (−29.4%) | 547,293 → 343,908 bytes (−37.2%) |
| Desktop 1440 × 900, DPR 1 | 17 / 18 → 17 / 17 ms | 407,497 → 315,117 (−22.7%) | 859,271 → 556,628 bytes (−35.2%) |

No interval exceeded 33 ms in 1,068 timed samples per profile per build. These measurements show less submitted work. Physical phone speed, battery life and memory use remain unmeasured. Before the facade changes, 13 of 14 controlled shadow views matched the original pixels exactly. Seven pixels differed in the desktop turn toward the mountains. Both final westward stills matched the baseline.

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
