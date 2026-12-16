# Main campus landscape data

GeoJSON in local meters for the historic main campus. X is east, Z is south. Origin: Norlin Library lawn, 40.00868, -105.27086.

© OpenStreetMap contributors, ODbL-1.0. Retrieved 2026-12-16 from the OSM map API. The query and projection constants are in `landmarks.json`. This is not a live request during play.

| File | What it is |
| --- | --- |
| `greens.geojson` | Lawn surface. Buildings, streets, parking, water, plazas, and athletic pitches are holes. |
| `tree-zones.geojson` | Where trees may be planted, with spacing in meters and a conifer share. |
| `mapped-trees.geojson` | Surveyed `natural=tree` points that fall on the lawn. |
| `extent.geojson` | The clip: east of Broadway, south of University Avenue, west of Folsom, north of the south dorm edge, with the stadium and recreation center removed. |
| `landmarks.json` | Named quads and lawns: `name`, `x`, `z`, and a one-line exterior note. |

The `.json` copies of the GeoJSON files are the same documents. The TypeScript module imports those, because Node and Vite only parse a `.json` extension as JSON.

`build_landscape.py` rebuilds this folder from OpenStreetMap. It needs `shapely` and is not part of the game runtime.

The lawn is the academic-core ground that remains after non-green surfaces are removed, unioned with mapped parks, grass, gardens, and woods. Unmapped hardscape can still read as lawn. The Dalton Trumbo Fountain Court is only a point in OSM, so its paving is not cut out.
