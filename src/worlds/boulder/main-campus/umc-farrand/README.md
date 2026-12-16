# University Memorial Center and Farrand Field

The student union and the grass field east of it, drawn in code from their OpenStreetMap outlines. This folder does not include Norlin, the Flatirons, or the residence halls around the field.

## Frame

Origin is the Norlin Library lawn at latitude 40.00868, longitude -105.27086. X is east meters, Y is up meters, Z is south meters. Horizontal positions are WGS84 converted through ECEF to a local east-north frame, then Z is north flipped. Vertical positions are NAVD88 meters from the USGS 3DEP bare-earth service, minus the lawn sample of 1647.321 m, so the lawn is Y = 0.

`frame.ts` is that transform. `site.ts` holds the coordinates the meshes are built from.

## What a student should recognize

The University Memorial Center is the five-story sandstone block at 1669 Euclid Avenue, on the Broadway corner, with a clay-tile roof. Its centroid is 59.8 m west and 210.5 m south of the lawn. Broadway (concrete and asphalt, two to four lanes) and Euclid Avenue (asphalt, two lanes) run along it. Six mapped entrances are doors. The Dalton Trumbo Fountain Court is the open court 15.8 m off the north wall; only its surveyed point is kept, not an invented basin.

Farrand Field is the grass recreation ground 345 m east and 90 m south of the UMC centroid, bearing 14.6° south of east. The mapped grass is 11,410 m². Its surface follows the 1 m DEM: about 3.3 m below the lawn on the low side and level with the lawn on the high side, which is the downhill grade east from Broadway.

## What is drawn

`createUmcFarrand()` builds a Three.js group:

- The UMC wall follows way 46217915. The floor is level at the median ground sample, 2.685 m above the lawn, and the downhill walls reach grade. OSM has five levels and no height, so the wall is 15 m (5 × 3 m). That is the OpenStreetMap simple-3D floor height, not a surveyed eave.
- 675 windows in a regular grid on those walls, plus a sandstone floor line and a parapet. The grid does not move the footprint.
- OSM tags the walls `sandstone` and the roof `roof_tiles`, and it does not tag a roof shape. The roof is a flat tile cap on the real outline, not a guessed hip.
- Farrand Field is way 203796978, `surface=grass`, draped on the DEM samples at its vertices.
- Roads and paths are clipped to 32 m of either outline. Broadway and Euclid are kept out to 72 m so their centerlines, which sit off the wall, still meet the boundary. Carriageway width is the OSM `width` tag, otherwise `lanes × 3.35 m`.
- 23 trees and 7 bicycle racks whose nearest mapped building is the UMC, or that stand on the field. Missing tree heights default to 9 m.

The check below counted 15,969 triangles.

## Sources

OpenStreetMap, © OpenStreetMap contributors, ODbL. Retrieved 2026-12-16.

- UMC way 46217915, version 27, 2025-09-13. `https://api.openstreetmap.org/api/0.6/way/46217915/full`
- Farrand Field way 203796978, version 13, 2022-04-25. `https://api.openstreetmap.org/api/0.6/way/203796978/full`
- Roads, entrances, trees, and racks from the map extracts around those outlines.

Ground elevation is the USGS 3DEP bare-earth service, 1 m resolution, raster 72608, bilinear samples. U.S. public domain. The service was `https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/getSamples`. The same call put the lawn at 1647.321 m NAVD88. OSM's `ele=1651` on the UMC sits inside the sampled ground range around the wall (1648.5–1653.2 m).

Processed GeoJSON and `landmarks.json` are in `data/processed/boulder/main-campus/umc-farrand/`. Those files are a derived database under ODbL. The 3DEP heights are public domain. Neither is covered by an MIT license on the code.

## Check

```bash
node --experimental-strip-types src/worlds/boulder/main-campus/umc-farrand/check.ts
```

That rebuilds the meshes and checks: the UMC is south of the lawn, Farrand is east and slightly south of the UMC, every saved vertex matches `toLocal` within 2 mm, the roof and field areas match the footprints, the surfaces face up, and the GeoJSON rings match the drawn rings. One vertex near each centroid is 340.92 m apart in this frame and 340.45 m by haversine.

## Not in this area

No Norlin, no Flatirons, no Farrand Hall or the other halls, no interiors, no water. The block between the union and the field belongs to other campus areas; these roads stop at the 32 m edge so the next area can meet them.
