# Main campus grounds

Walks, roads, plazas, and the lawns and quads of CU Boulder main campus. Exteriors only. No buildings.

The network is the OpenStreetMap highways inside the campus boundary, the same kind of complete centerline set Stanford Simulator and UofT Simulator draw, clipped to this campus and left in real meters. Nothing was added to look fuller.

## Extent

OSM way `46226108`, “University of Colorado Boulder (Main Campus)”. Local frame roughly x −489 to 1027 m (east) and z −548 to 932 m (south). `extent.geojson` is that ring. Roads and paths are cut on the ring so a neighboring area can meet them on the boundary. Broadway’s centerline sits outside the polygon; the campus-side Broadway Path is included up to the edge.

## Frame

Origin is the Norlin Library lawn, latitude 40.00868, longitude −105.27086. In this OSM extract that point falls inside the Norlin Library footprint; the quadrangle lawn is the grass just west of it.

- X east meters
- Y up meters
- Z south meters

GeoJSON positions are `[east_m, south_m, up_m]`. `up_m` is USGS 3DEP elevation minus 1646.90 m at the origin. The ground rises toward the Flatirons (Broadway Path is about +11 m) and drops toward the creek (Boulder Creek Path reaches about −33 m). Bridge ways keep that ground elevation and set `bridge: true`. OSM has no deck height, so the deck is not lifted.

Scale at the origin: 111034.772 m per degree of latitude, 85383.013 m per degree of longitude.

## Files

Processed data is in `data/processed/boulder/main-campus/grounds/`.

| File | What it is |
| --- | --- |
| `roads.geojson` | 1,247 centerlines, 58.76 km. `class` is `path`, `street`, `cycle`, or `arterial`. |
| `plazas.geojson` | 11 pedestrian areas (`highway=pedestrian`, `area=yes`). |
| `greens.geojson` | 191 lawns, gardens, fields, and quads, 20.26 ha. Every OSM grass, garden, park, and recreation ground inside the boundary above 40 m². |
| `landmarks.json` | Name, x, z, and a one-line exterior note. The point lies on the geometry. |
| `extent.geojson` | Campus boundary in the same frame. |
| `sources.json` | Retrieval date, counts, and the projection. |

On 16 December 2026 the centerlines were 37.53 km of paths (footways, sidewalks, crossings, steps), 15.24 km of streets (including service drives, driveways, and parking aisles), 5.86 km of cycleways, and 0.12 km of arterial links. 99.7% of that length is one connected network. Parking aisles stay in, tagged `service=parking_aisle`, so lot circulation is not a hole.

`width_m` is the OSM `width` tag when it exists (`width_source: "osm"`). Otherwise it comes from `lanes` or a class default (`"lanes"` or `"default"`). Defaults are ribbon widths for a mesh, not a survey. Missing surfaces default to concrete on walks and asphalt on streets, which is what the tagged majority of this campus is.

Athletic pitches and courts, including the Folsom Field turf, are not quads and are not in `greens.geojson`. The walks and streets around them are. Mesh builders lift walks a few centimeters above the lawns so the paths read; the GeoJSON elevation is unchanged.

## What a student should recognize

Norlin Quadrangle, the lawn west of sandstone Norlin, and the smaller lawns and gardens packed between the buildings. Hawthorne Lawn south of the library. Sewall Field to the north. The pedestrian block of Pleasant Street. Farrand Field among the sandstone residence halls. Engebretson Quad by the engineering center. Euclid, Colorado, and Regent as the asphalt streets between those places. The walks are the full footway grid, 37.53 km, not a few paths drawn across a quad.

## Rebuild and check

```bash
python3 src/worlds/boulder/main-campus/grounds/build_grounds.py
node --experimental-strip-types src/worlds/boulder/main-campus/grounds/validate.ts
```

The build reads the OSM map extract and a 3DEP GeoTIFF. `buildGroundMeshes` and `buildGroundGroup` in `index.ts` turn the GeoJSON into ribbons and quad meshes. Pass the `three` module into `buildGroundGroup`; this folder does not import it.

## License

Centerlines, plazas, quads, and the campus outline are © OpenStreetMap contributors, ODbL. Elevation is USGS 3DEP. Code in this folder is separate from that data. Do not treat the database as MIT.
