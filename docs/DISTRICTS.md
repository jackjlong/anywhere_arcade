# Additional Boulder districts

The December 22, 2026 extract uses the same local metre frame as Main Campus.
The raw files are unnecessary for play or CI. To regenerate, install Pillow and
Shapely 2 in a separate Python environment. Supply OSM 0.6 map XML extracts
from [OpenStreetMap](https://api.openstreetmap.org/api/0.6/map) under the
following names in a local folder, with each bbox given west, south, east, north.

| File | bbox | SHA-256 |
|---|---|---|
| cinc.osm | -105.2780000,40.0159000,-105.2370000,40.0200000 | 9fed87dee99133ff11977f38e7bb996217d13deb49ca69fad453969f13f9a3a7 |
| east.osm | -105.2650000,39.9970000,-105.2460000,40.0130000 | e3fc02fb87014478ecf40e5d1ffa8570eb195d9ccb9f5142cd89c761828e9816 |
| hill.osm | -105.2780000,39.9970000,-105.2769000,40.0160000 | 2ebb67eca480d71995931cbc867d013357f4157e26dd4155993e5193b7e43876 |
| kitt.osm | -105.2780000,39.9910000,-105.2520000,39.9980000 | e7012f0a6cb817b51ffaa5b13c882f384fd75736a8c347cfdd3da392ccac326e |
| north.osm | -105.2650000,40.0129000,-105.2460000,40.0170000 | d78f7aee4eee0f0bc8e83e4f3786efc723e439446d4bc225ac50f7cbe1738a45 |
| research.osm | -105.2470000,39.9970000,-105.2320000,40.0160000 | e7cab82b7b7522c508b01548984b3fd1e2ac248ed7489fdde7df77ea97c189fd |
| south.osm | -105.2530000,39.9690000,-105.2230000,39.9980000 | a8fec08cf20cb9c7b82a4375b676b2fe3ddd7f9a7c219df127032cd4c42fe7df |
| west.osm | -105.2770000,39.9980000,-105.2640000,40.0160000 | 6bedff6e6843d3c5270b0eed7195775294080340e5cb5f507bc6ed63150990b1 |

Save this [3DEP export](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=-105.278,39.990,-105.237,40.020&bboxSR=4326&imageSR=4326&size=410,300&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image) as campus.tif in that folder.
Run `python3 scripts/districts.py /path/to/folder` at the repository root.
Live downloads can change. The committed JSON fixes the version used for play.

- Sites are closed outer rings with positive way IDs or negative relation IDs.
  A multipolygon may have several parts. The district field uses OSM area way IDs,
  −1 for the approximate north creek neighbourhood, 0 for surrounding context.
  It conveys location only. It cannot establish university ownership.
  Exclusions include small contextual structures, open roofs and duplicates of the core.
  Context is simplified by up to 0.6 m except where it carries entrance nodes.
- Mapped levels are retained separately from modeled floor counts. Heights, materials,
  roof pitches and openings are estimates. Engineering's office tower uses a separate
  central shaft over its low podium. Many structures have no entrance nodes.
- Streets include roads and paths beyond the original walking limits. The original
  clipped lines also remain in the core. Do not sum both lists for a distance estimate.
  Crossings cut through the simulated bank at mapped bridges. The creek width,
  path widths and landscaping are approximations. The ground uses a single surface
  for crossings, including tunnels and grade-separated paths.
- The 24 m grid holds decimetres relative to 1646.9 m at the Norlin origin. Its upper
  left sample is (−576, −1176). Main Campus retains its local grades and 3 m mesh.
  At the seams the mesh spacing switches independently in each axis to 9 m.
