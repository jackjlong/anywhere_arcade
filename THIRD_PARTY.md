# CU Boulder Sim credits

## Campus data

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
The OpenStreetMap-derived database, including building outlines, paths and
landscape polygons, is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
The source tree includes processed records in `data/processed/boulder/main-campus/`
and local coordinates in `src/`. The simulation adapts heights, entrances and
surfaces for walking. Distances and routes are approximate.

## Elevation

Campus ground heights use [USGS 3DEP](https://www.usgs.gov/3d-elevation-program)
samples. See `data/processed/boulder/main-campus/grounds/sources.json` for the
grid and local origin.

The Front Range uses [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).
The western terrain image combines Terrarium tiles at zoom 12, columns 849–850
and rows 1549–1551. It stores cropped, resampled elevation in five-metre steps
above 1,500 metres.

United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data
courtesy of the U.S. Geological Survey. See [terrain credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

## Materials and sky

The three WebP textures are compressed versions of [Poly Haven CC0 assets](https://polyhaven.com/license).

- [Leafy Grass](https://polyhaven.com/a/leafy_grass) covers lawns.
- [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) covers walks.
- [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)
  supplies the sky and lighting reference.

## Rendering

[Three.js](https://github.com/mrdoob/three.js) powers the renderer.
The static JavaScript bundle and standalone HTML include these credits and
the MIT license from the installed Three.js package.

## Additional districts

The files in `data/processed/boulder/districts/` include OpenStreetMap-derived
geometry © OpenStreetMap contributors, ODbL 1.0, and a separate USGS 3DEP
height grid. See [district data and reconstruction](docs/DISTRICTS.md).

Building search uses selected public identifiers from the University of
Colorado Boulder [July 2026 Master Building List](https://www.colorado.edu/space-optimization/media/150).
The links to modeled places are interpretive. CU does not endorse the simulation.
