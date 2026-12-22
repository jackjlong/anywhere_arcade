# CU Boulder Sim

Walk the University of Colorado Boulder main campus in a third-person simulator by Jack Long. Start on Norlin Quad, cross the bridge at Varsity Lake, explore the grounds around Folsom Field or save a postcard from your favorite spot.

![Opening view across Norlin Quad toward Norlin Library](docs/norlin-quad.jpg)

[Campus walks](#walks-to-try) · [Build locally](#develop-locally) · [Code and verification](docs/DEVELOPMENT.md) · [Project history](CHANGELOG.md) · [Credits](THIRD_PARTY.md)

## Open the campus

**With the standalone file**, open **CU Boulder Sim.html** in Safari with WebGL 2 enabled. The campus works offline.

**From source**, follow the [build steps](#develop-locally). On macOS, **Play CU Boulder Sim.command** also builds the site and prints a local URL to paste into Safari. It leaves browser choice to you.

Choose **Explore campus** to begin.

### If the campus does not open

During a slow start you can wait for the remaining images. After 15 seconds the screen also offers **Try again**. It reloads the page and starts a new walk. Your current position and walking pin will be lost.

- **WebGL 2 unavailable** means the browser could not start 3D graphics. Close other graphics-heavy tabs or try a device with WebGL 2 support.
- **Missing campus image** means a terrain or texture file did not load. Check the connection for the hosted version. For offline play, reopen an intact standalone file.
- **[Graphics interrupted](docs/recovery.jpg)** can appear during a walk. Press **Enter** or tap **Try again** to restart.

### Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrows | Drag on the left |
| Run | Hold Shift while moving | Push beyond the stick rim until it turns gold |
| Look around | Drag or use I J K L | Drag on the right |
| Camera distance | Wheel or V | Pinch on the right or use Controls |
| Jump | Space | Jump button |
| Map | M or click the minimap | Tap the map icon or minimap |
| Save a view | P, then Save PNG | Camera icon, then Save PNG |
| Return to the quad | R | Controls → Return to Norlin Quad |
| Show location title | Esc | Menu |

## Walk to a place

Press **M** or tap the map. Search for a name or select an outline. Choose **Walk here** to keep your position and start the guide. From the search box, you can also press **Enter** to walk to the highlighted result.

Try **Norlin Library** from the opening view. Walk straight across the quad and watch the distance count down from 74 m. The gold arrow turns with your view. The minimap stays north up, with a white arrow for your heading and a gold marker for your destination. The guide clears after you arrive within four metres. [See the guide in portrait view](docs/walking-guide.jpg).

- **Change your mind** by choosing **Walk here** again for another place. Browsing alone keeps your current destination. Use **×** to clear it.
- **Jump to a viewpoint** using any of the twelve numbered stops. Jumping to a viewpoint or resetting to the quad clears the guide.
- **Choose your path** around walls and water. The arrow points directly to an entrance, exterior landmark or edge. Distances are straight lines. Places beyond the dashed walking boundary remain searchable. This artistic reconstruction is unsuitable for real-world navigation.

## Walks to try

- **07 · Varsity Lake** leads straight across the sandstone bridge. Look right over the rail, then follow the shore for a view of both arches.
- **08 · Sewall Hall** faces the south garden. Walk around the west end and turn east under the arch to reach the courtyard.
- **09 · Folsom Field** looks toward the display above the south gates. Follow the curved facade to the east. The stadium interior is closed.
- **10 · Farrand Field** looks toward Farrand Hall. Turn northwest and cross the field toward Baker Hall.
- **11 · Recreation Center** faces the arched entry. Follow the frontage west to the pool, or head east to Balch Fieldhouse and the bronze bison.
- **12 · Center for Community** looks across the lawn toward the covered doors. Explore the north entry or head west toward Willard Hall.
- **Art and music** — Head east from the UMC to the Visual Arts Complex and CU Art Museum. Look for the ATLAS glass tower to the north. At Farrand Field, face west for the stepped Imig Music wing or east for the arches in Farrand Hall’s court.
- **Historic buildings** — Walk south from the west end of the quad for Hellems and follow the center aisle between the curved seating banks to Mary Rippon’s stage. Look for the four columns at Guggenheim farther west. Woodbury faces Norlin Quad from the north.
- **Fountain Court** — Follow the paths around the UMC to its north side. Look over the fountain toward the square tower at Cristol. Type **Trumbo** in the map to find the basin.
- **Science and housing** — Walk north from the UMC to Cristol, or west for Henderson and the steep gables of Hale. For Ramaley start behind Norlin, east of the library. From Farrand Field head north for Libby or south for Cheyenne Arapaho. Willard and Hallett are farther southeast.
- **University Theatre and McKenna** — Start at Old Main, turn south and cross the quad for the pale theatre front with two rows of arches. For McKenna, go northwest of Old Main toward Varsity Lake. Look back at the arcade from the east.
- **Science walk** — Start at Folsom Field, follow Colorado Avenue east and look south for Benson’s arched window between two stone globes. To the west, look for the light upper band of Gold Biosciences behind the bronze buffalo. Search for **JILA** to find the tall glazing and balcony near Imig.

The map also recognizes **Mary Rippon**, **Warner Imig**, **ATLAS**, **Guggenheim**, **Gamow**, **Buff Pool**, **Franklin Field**, **C4C**, **JILA**, **LASP**, **CASE**, **VAC** and **IPF**.

There are 119 building records, plus the separately modeled stadium and Sewall Hall. The 97 distant buildings beyond the edges of the walking area are scenery. The 39 parked cars are stationary. Some neighborhood doors and paths are estimates.

The scene stays in third person. Buildings are exterior models. There are no courses or game modes.

## Develop locally

Use Node 22.18+ or 24 with npm. From the repository root, install the locked dependencies once and start the development server.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

For the production build and standalone file, run the following from the project root.

```sh
npm run check
npm run offline
npm run preview
```

A build replaces `dist/`. Keep a separate copy of `dist/CU Boulder Sim.html` after testing. The launcher runs `npm ci` only if Vite is missing locally. Three.js is the only runtime dependency.

Append `?shot=quad`, `?shot=portico`, `?shot=steps`, `?shot=west`, `?shot=old-main`, `?shot=macky`, `?shot=umc`, `?shot=baker`, `?shot=varsity`, `?shot=sewall`, `?shot=folsom`, `?shot=farrand`, `?shot=rec` or `?shot=c4c` to the preview URL for a frozen third-person frame without controls. For live diagnostics use `?inspect` and call `window.campusSnapshot()` in the console. The same diagnostic flag enables `window.campusVisit(x, z, yaw, pitch)` with metres and radians. A yaw of zero faces north and −π/2 faces east. The optional `npm run check:browser` suite uses a separate Playwright installation with headless WebKit. See the [development guide](docs/DEVELOPMENT.md) for commands, module boundaries and testing details.

Independent project unaffiliated with the University of Colorado. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). See [data, asset and rendering credits](THIRD_PARTY.md).
