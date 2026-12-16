# Main campus check

Checked `origin/main` at `3165c5fe907b332b6c67f0b20d1866a8c09bfb73` on 16 Dec 2026 (morning, America/Denver). The tree has no main-campus geometry. This note compares Norlin Library, Old Main, Macky Auditorium, the University Memorial Center, and Farrand with OpenStreetMap, then with the density and accuracy of [Stanford Simulator](https://stanfordsimulator.com/) and [UofT World](https://uoftsimulator.com/).

Frame: origin 40.00868 N, 105.27086 W. X is east meters, Z is south meters. Positions below use a WGS84 local tangent (equatorial radius 6378137 m, flattening 1/298.257223563).

## In the right place

Nothing. There is no footprint, height, road, path, lawn, or landmark anchor for these places in the checked tree, so nothing can be called correctly placed.

## Missing landmarks

OSM named ways, retrieved 16 Dec 2026 (Overpass base `2026-12-16T12:09:05Z`, © OpenStreetMap contributors, ODbL). None of the five building ways has a `height` tag. A same-morning map extract of the box that contains them found no overlapping `building:part` with a height. Farrand Hall has one roof chip, way `888534190`, about 4 m², one level, no height.

| Place | OSM | Centroid (x, z) | Footprint | Vertical tag | Exterior tags |
| --- | --- | --- | --- | --- | --- |
| Norlin Library | way/28828232 | 9.5, −6.5 | 93 × 101 m, 6,990 m² | 5 levels, 1 underground | sandstone, roof tiles. 1720 Pleasant Street. Ground `ele` 1645 |
| Old Main | way/46194626 | −212.7, −59.4 | 35 × 22 m, 656 m² | 3.5 levels | no material tag. 1600 Pleasant Street. Ground `ele` 1650 |
| Macky Auditorium | way/46146360 | −162.7, −142.1 | 68 × 67 m, 2,442 m² | none | no material tag. 1595 Pleasant Street. Ground `ele` 1646 |
| University Memorial Center | way/46217915 | −59.8, 210.5 | 105 × 95 m, 6,864 m² | 5 levels | sandstone, roof tiles. 1669 Euclid Avenue. Ground `ele` 1651 |
| Farrand Hall | way/28775431 | 433.7, 297.7 | 71 × 79 m, 2,571 m² | 4 levels | sandstone, roof tiles. 2200 Baker Drive |
| Farrand Field | way/203796978 | 285.1, 300.3 | 160 × 80 m, 11,410 m² | grass recreation ground | not a building |

How they sit, which the twin does not reproduce:

- The shared origin falls inside the Norlin Library footprint, about 12 m from the library centroid. Norlin Quadrangle (way/183669346, about 125 × 68 m, 8,447 m²) is the lawn to the west. Its centroid is about 101 m west of the origin, and its east edge is about 38 m west of the origin.
- Old Main is about 228 m west of Norlin, and 53 m north. Macky is about 50 m east and 83 m north of Old Main.
- The UMC is about 217 m south and 69 m west of Norlin.
- Farrand Field is about 345 m east and 90 m south of the UMC. Farrand Hall is about 149 m east of the field.
- Ground elevation on the tagged buildings rises from 1645 m at Norlin to 1650 m at Old Main and 1651 m at the UMC. The quad is not a flat plane.

## Density and accuracy against the two simulators

Both reference games are walkable campuses at real scale, stylized in paint, with OSM identities on the geometry. Stanford Simulator describes itself as “a walkable, 1:1 stylised Stanford campus” and credits OpenStreetMap on screen. Its world pack (`data/pack/world.json.gz`) holds 1,124 buildings with OSM way ids and a height on each, 3,792 road polylines, 598 lanes, 157 lots, and a terrain grid. Hoover Tower and Memorial Church read from across the Main Quad, and the red-tile blocks, arcades, paths, and palms continue to the edge of the view. UofT World describes the St. George campus as full scale. Its `data/pack/world.json` holds 5,537 buildings with OSM ids, a height and a base on each, 1,059 roads, 1,511 paths, 1,316 surfaces, 146 named areas, and 470 entrances. University College is recognizable from Front Campus, and the page still says unfinished parts are under construction.

The OSM box that contains these five CU places (40.0054–40.0105 N, 105.2740–105.2652 W) already holds 76 building footprints and 618 highway ways: 349 footways, 115 paths, 44 steps, plus Broadway, Pleasant Street, Euclid Avenue, Colorado Avenue, University Avenue, Baker Drive, Macky Drive, and the Central Campus Mall. That box also clips the athletic edge east of Farrand. The checked twin has zero buildings and zero paths inside it.

Gaps against that bar:

- No filled campus. The simulators place the ordinary buildings between the heroes. Here the heroes are absent too, so there is no walk from Old Main to Macky, across the quad to Norlin, south to the UMC, or on to Farrand Field.
- No heights on the massing. OSM does not tag a meter height for these five, and the twin does not supply one. Macky’s auditorium silhouette and Old Main’s tower are the parts a student recognizes, and neither exists.
- No connected ground. Broadway, Pleasant, Euclid, the mall, the quad lawn, and Farrand’s grass are missing. The simulators keep named centerlines and measured walks between real buildings.
- The origin is on the library, not the lawn. A 1:1 reading puts Norlin Quadrangle west of the library and the library footprint on the origin point above.
- Exterior materials that OSM does tag (sandstone and roof tiles on Norlin, the UMC, and Farrand Hall) have no mesh to carry them. Old Main and Macky have no material tag; their footprints are still missing.
