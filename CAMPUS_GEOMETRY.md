# CU Boulder Sim · Campus geometry

A 3D model of the University of Colorado Boulder’s main campus, built from OpenStreetMap geometry and USGS elevation data. The TypeScript modules turn path centerlines into pavement meshes, trace the University Memorial Center’s footprint and place trees around the quads.

## Explore the model

| Area | What to look for |
| --- | --- |
| [Campus grounds](src/worlds/boulder/main-campus/grounds/) | Inspect 1,247 path and road centerlines totaling 58.76 km, plus 11 plazas and 191 green spaces. |
| [Lawns and trees](src/worlds/boulder/main-campus/landscape/) | Compare the 458 mapped trees with the additional canopy generated inside green spaces. |
| [University Memorial Center and Farrand Field](src/worlds/boulder/main-campus/umc-farrand/) | See how the model builds walls from a building outline and drapes the field over sampled elevations. |

[Processed data](data/processed/boulder/main-campus/) uses local coordinates in meters. The origin is near Norlin Library. In the 3D scene, X points east, Y points up and Z points south. The [grounds metadata](data/processed/boulder/main-campus/grounds/sources.json) records the coordinate order for the saved data.

## Check the geometry

From the repository root, run these checks with Node.js 24. They use the checked-in data and require no package installation.

```sh
node --experimental-strip-types src/worlds/boulder/main-campus/grounds/validate.ts
node --experimental-strip-types src/worlds/boulder/main-campus/umc-farrand/check.ts
```

The first check verifies the path network and surface meshes. The second compares the modeled building and field against their saved footprints.

## Sources and limits

Street widths, tree heights and building details include estimates where source records are incomplete. For example, the model derives the UMC’s 15 m wall height from five recorded levels at 3 m each.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under the Open Database License. Elevation comes from the [USGS 3D Elevation Program](https://www.usgs.gov/3d-elevation-program).
