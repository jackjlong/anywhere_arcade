# Working on CU Boulder Sim

Start with the [play and build guide](../README.md) and [change history](../CHANGELOG.md).
The source, processed data, public assets and lockfile in the same Git revision form one build.
Vite replaces `dist/` on each build. Never use a generated HTML file as source.

## How a frame reaches the screen

1. `index.html` provides the canvas and controls. `src/main.ts` loads the static or embedded media, starts Three.js and coordinates the frame.
2. `src/campus.ts` assembles the world. Ground, footprints, surroundings and walking constraints share local metres. Positive x points east, positive y up and positive z south.
3. `src/walk.ts` reads input. `src/motion.ts` resolves movement, jumps, collisions and camera clearance. `src/student.ts` poses the avatar.
4. `src/visibility.ts` limits geometry for the camera and sun. Check shadows, reflections and the transition between visible building ranges when changing it.
5. `src/navigation.ts` connects the menu, controls and map. `src/map.ts` owns search, projections and the two north-up maps. `src/postcard.ts` produces the saved view.

### One look

`src/look.ts` owns the palette, light, haze and drawing distances. `installLook()` changes the shared shader parts before anything compiles, and `applyLook()` pulls each material toward its palette family before the first frame. The [style guide](STYLE.md) has the rules.

### Digging into the ground

The survey grid is smooth: 3 m apart near the quad and 9 m farther out. To dig a hole such as the Folsom bowl or the Engineering court, wrap the elevation function as `gradeFolsom` and `gradeEngineering` do in `src/campus.ts`. The drawn ground and the walker then share one surface. Never delete terrain triangles, because `terrainVisibility()` needs the full grid. Stairs and decks wrap `elevationAt` in the returned world, as `courtWalk` does. Walls that should stop the walker go in the `rings` list there.

### Daylight and sky

`src/daylight.ts` sets one sun, one fill light and one haze for the whole campus from the values in `src/look.ts`. Nothing changes as the student walks. The direction of the sun is fixed so the moving shadow camera, the painted sky, the lake and the reflected view agree. `src/terrain.ts` takes its grass, path and road colors from the same palette.

During startup `prepareSky()` paints the clouds once on a canvas. No sky image is downloaded. A single sky box draws the gradient and clouds at the far plane after opaque geometry. Prepare the sky before `captureQuad()` in `src/reflections.ts` takes the library reflection, or the glass will miss it. There is no separate color grade: `installLook()` puts the tone curve and haze in the shared shader parts and stops with an error if Three.js has changed one it edits. Check this when upgrading Three.js.

### Startup and recovery

The small script in `index.html` runs independently of the application bundle. It can offer a reload if the module never starts. Minimal inline styling keeps the action readable without the site CSS. When serving the static build, preserve these inline blocks and the relative paths. If a host enforces a content security policy, account for the exact inline blocks in that build.

`src/startup.ts` controls the status text, retry focus and whether the campus can receive input. The canvas, controls and dialog start inert. The window keyboard handlers also check this state. `src/main.ts` counts completed image requests, then has `src/programs.ts` start every shader program together and holds the opening draw until they are built. It releases the controls after that draw and its one-time redraw. The library reflection uses a wider set of tree instances than the player sees. The redraw lets Three.js upload the filtered instance buffers, including for stills. A 15-second delay offers a choice to wait or reload. It does not cancel pending requests.

A failed image can still trigger the loading manager’s completion callback. Preserve the first error and prevent both late completion and queued animation callbacks from revealing a broken scene. Losing the WebGL context also closes the dialog. Retry reloads the same URL and creates a fresh renderer and walk.

### Walking destinations

`src/wayfinding/destination.ts` picks an exterior point in local metres. Check modeled collision boundaries before adding an approach. The bearing is clockwise from north on the map. Adding camera yaw gives the on-screen direction. The map preview uses that bearing. On first confirmation, `src/wayfinding/routes.ts` rasterizes walls, trunks and mapped paths into a one-metre grid. Weighted A* favors paved paths and limits work to 175,000 discovered cells. Line-of-sight checks reduce turns. A detour triggers replanning. A failed plan exposes a direct bearing. The four-metre arrival radius lets the walker stop before a closed facade. The guide can cross lawns and streets.

The outer mesh, routes and collision code use the same east-positive x and south-positive z coordinates as the historic core. See [district coverage and regeneration](DISTRICTS.md). Keep elevated connectors out of ground collision. Inspect their underside and verify a continuous crossing.

`src/wayfinding/guide.ts` keeps the map preview separate from the active pin. Confirming the preview resumes play with the same walker. Only the navigation controller handles resets and viewpoint jumps. Update the guide after movement and paint markers before the numbers and player arrow.

## Where campus changes belong

| Change | Start here |
| --- | --- |
| Buildings, roads, landscape, exterior context | `data/processed/boulder/main-campus/` contains the local records. See [source credits](../THIRD_PARTY.md). |
| Additional districts | `scripts/districts.py` writes the data. `src/districts.ts` defines terrain sampling, work fences, crossings and planting. `src/perimeter.ts` and `src/districtFronts.ts` build the exterior mesh. |
| Core buildings | `src/worlds/boulder/main-campus/core/` owns the footprint catalogue, district builders, shared facade parts and render batches. |
| Grounds, trees, UMC | The sibling `grounds/`, `landscape/` and `umc-farrand/` directories own generation and validation. |
| Measured landmarks | `src/koelbel.ts`, `src/umc.ts`, `src/engineering.ts` with `src/engineeringCourt.ts`, `src/folsom.ts`, `src/dalWard.ts` (Dal Ward and Champions Center), `src/kittredge.ts`, `src/wolfLaw.ts`, `src/fiske.ts` and `src/eventsCenter.ts`. Read the [reference brief](MAIN_CAMPUS_REFERENCES.md) first. |
| Other landmarks | `src/varsitySite.ts` defines the lake and crossing. `src/varsity.ts`, `src/sewall.ts`, `src/arts.ts` and `src/historic.ts` build individual sites. Check `src/campus.ts` for their collision rings. |
| Building names on approach | `src/wayfinding/facing.ts` picks the building ahead. `src/wayfinding/label.ts` shows its name. |
| Environment | `src/look.ts`, `src/terrain.ts`, `src/perimeter.ts`, `src/foothills.ts`, `src/people.ts`, `src/air.ts`, `src/breeze.ts`, `src/reflections.ts` and `src/programs.ts` |
| Browser and offline builds | `vite.config.ts`, `scripts/offline.mjs`, `public/` and `THIRD_PARTY.md` |

### Changing a facade

Read the building's ring and entrances in the processed data first. In `core/`, `footprints.ts` exposes that data without a renderer. `buildings.ts` dispatches footprints to `quad`, `eastern`, `southern`, `science`, `residences`, `central`, `labs` and `halls` in order. A builder returning true owns the whole facade, including entrances. Unclaimed halls use the shared fallback.

Import the shared contract from `facade.ts` in district modules. Append geometry to its material buckets and instances. The dispatcher closes each footprint's material ranges once. `batches.ts` turns the result into shared meshes. This keeps district code independent and lets visibility trim whole buildings. A site with its own standalone renderer must stay out of the ordinary wall pass.

Check the doorway both from the path and while jumping away from the wall. The camera, player and visible trim need to agree. Verify from ground level before relying on a map outline.

## Verification sequence

Run from the repository root with the locked dependencies installed.

1. `npm run check` runs `scripts/check.mjs`, which type-checks the app, runs every `*.test.ts` file under `src` and validates core buildings, landscape, grounds and the UMC area, all at once. The core check also builds district batches on a slope and inspects geometry and visibility ranges.
2. `npm run offline` builds the static site and the portable file. It checks relative bundle paths, image bytes and embedded credits. CI runs both steps with Node 22. The single JavaScript chunk exceeds Vite's default warning threshold.
3. For interactive changes use the existing separate Playwright WebKit installation. If needed, point `NODE_PATH` at its node_modules directory. No browser dependency is bundled with the app.

```sh
npm run check:browser -- "$PWD/checks.local" "dist/CU Boulder Sim.html"
```

The runner serves the production build on loopback, checks keyboard pinning, turning, walking to Norlin, arrival, cancellation, resets, map stops, doors and postcards, then opens the standalone file in a portrait touch viewport with HTTP requests blocked. Use `GUIDE_ONLY=1` for the desktop walk from the quad to the library, `SKIP_TOUR=1` to omit the extra stills, `PHONE_ONLY=1` for the portable view or `PROFILE=1` for six short route samples. Each map stop must show its own name and place. The default run uses up to four pages at once, so take the frame intervals it prints from `GUIDE_ONLY=1` instead. Run timings sequentially. Callback intervals alone cannot establish sustained frame rate on a physical device.

The runner stops if `dist/` is older than the source it was built from. A portable file from another path skips this check. The runner serves on port 5187, or the next free port when another run has it.

### Verifying the expanded campus

Use a separate output directory for each run. Keep the source checkout and standalone file at the same revision. The cross-campus test reads collision geometry from the loaded game and runs the checkout’s guide and motion functions in Node at a fixed 30 Hz. It does not render the whole walk. The optional per-building sweep resets to the quad before each record, so six threads share it. The 18-leg loop preserves position and velocity between destinations.

```sh
CROSS_CAMPUS=1 EVERY_BUILDING=1 npm run check:browser -- "$PWD/checks.local/walks" "dist/CU Boulder Sim.html"
DISTRICTS=1 npm run check:browser -- "$PWD/checks.local/districts" "dist/CU Boulder Sim.html"
BENCHMARK=districts npm run check:browser -- "$PWD/checks.local/timing" "dist/CU Boulder Sim.html"
```

The district run captures two map scales, every numbered stop and seven extra views on desktop and portrait. For timings, the runner drives one eastbound sprint in each of four districts per viewport, with a 10 m warmup followed by 32 m of sampling. Keep timing runs separate from other graphics workloads. Use multiple matched rounds in both orders for comparisons.

### Comparing Norlin Quad rendering

Build each revision separately and save its portable file outside `dist/`. Use the same runner revision for both files and separate absolute output paths. Close other graphics workloads and run each command to completion before starting the next. The runner uses headless WebKit and blocks HTTP and HTTPS requests from the portable file.

```sh
BENCHMARK=1 npm run check:browser -- "$PWD/checks.local/before" "$BASELINE_HTML"
BENCHMARK=1 npm run check:browser -- "$PWD/checks.local/after" "dist/CU Boulder Sim.html"
```

Each profile starts a fresh page. The portrait viewport is 390 × 844 with touch enabled and device pixel ratio 2. The app caps its drawing ratio at 1.65. Desktop uses 1440 × 900 at ratio 1. Both profiles exercise the same Shift + W input across the lawn, starting at x = −100.75 m and z = −1.12 m facing east. Each of three runs discards 10 m of acceleration and warmup, then samples the next 32 m. The student and pedestrians keep animating. A tap starts portrait play and the runner checks for the Jump button. Movement timing uses keyboard events on both profiles.

- `benchmark.json` contains the actual canvas sizes, raw animation callback intervals, positions, main draw counts and triangles. Compare median, 95th percentile and the fractions over 33 and 50 ms. Check the endpoints and variation across trials.
- A fourth run measures WebGL calls separately to keep instrumentation out of timing. Divide the submitted totals by its own frame count. On this path the offscreen draws are sun shadows. Startup totals also include the library reflection. Buffer updates measure bytes submitted through WebGL, excluding textures. Allocation, memory residency, power and GPU time require different measurements.
- `BENCHMARK=stills` captures controls and four frozen views without the sprints. `BENCHMARK=shadows` instead advances the scene clock by 50 ms at each of twelve poses, then holds it for a screenshot. This exercises the live shadow pass after turns, a return view, an oblique approach and the lake mirror. The final five views cross the west end of the quad and return. Compare `approach` with `leaving` for a consistent halfway blend and `east` with `reentry` for the restored sky. Leaves and people can move between captures. Compare each PNG with its counterpart at the same viewport. Never use the controlled clock for timing.

For trees and pedestrians, `dynamicVisibility` puts visible instances first, followed by any others that can cast into the view. Sweeping their bounding spheres along the sunlight preserves shadows from behind the camera. The extra metre covers filtering and normal bias. Uploads include the complete populated portion of each buffer so a turn can expose an already sorted instance. A camera change refreshes the shadow map immediately, which can increase work during stationary turns. The reflection probe and lake retain all local casters.

### Checking startup failures

Run this separately after the production build using the same WebKit installation.

```sh
RECOVERY_ONLY=1 npm run check:browser -- "$PWD/checks.local/recovery" "dist/CU Boulder Sim.html"
```

The cases run at once on separate pages. One checks the foreground canopy in a frozen 1440 × 900 quad view. If the opening camera or landscaping changes, inspect the screenshot before adjusting the upper-left sample. Others return one 404 for each of the stylesheet, module and terrain image in separate sessions. The runner also simulates unavailable WebGL 2 and dispatches a context loss event with the offline map open. Each case checks disabled gameplay, a retry, a rendered avatar and a working map. The last case holds the terrain request past the retry prompt and then lets it finish. The event test leaves the host graphics device alone. GitHub Actions runs the source and packaging checks. These browser checks run locally.

## Coordinating a change

Record the starting revision. Give parallel changes separate branches and worktrees with clear file ownership. Keep shared imports, data conventions and test integration under one owner. Review each diff, integrate on the active task branch, then rerun checks there. Record landed changes in the history with their verification scope. Keep unfinished experiments separate from the playable build.
