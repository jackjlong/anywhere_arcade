# Main campus lawns and trees

Green space for the historic core: Norlin, Old Main, Macky, the UMC, and the quads. This folder draws lawns and trees only. Buildings and roads are left to the other campus areas.

## Extent

Origin is the Norlin Library lawn, 40.00868, -105.27086. X is east meters, Z is south meters, Y is up.

The ground runs from the campus side of Broadway to the campus side of Folsom Street, and from the south side of University Avenue to about 470 m south of the origin, through Farrand Field and the south dorm lawns. That is about 1.08 km east-west and 0.67 km north-south. The creek park north of University Avenue, the Hill west of Broadway, Folsom Field, and the recreation center are outside this area.

The shared origin falls inside the OpenStreetMap footprint of Norlin Library, about 27 m from the wall. The open lawn is Norlin Quadrangle, immediately west of that footprint.

## What a student should recognize

- **Norlin Quad** and **Norlin Quadrangle**: the broad lawn west of the library, left open in the middle, with trees along the edges.
- **Sewall Field**: the open grass north of the library, in front of Sewall Hall.
- **Hawthorne Lawn**: the small lawn on the south side of the library.
- **Farrand Field**: the recreation lawn by Farrand Hall.
- **Engebretson Quad**: the named quad just west of Folsom Street.
- **Varsity Lake**: a hole in the grass west of Macky, with trees on the shore.

## How the trees are planted

Surveyed OpenStreetMap trees stay on their mapped points (458 of them). The rest are planted in code on the real green polygons, the same way a full-campus view instances thousands of trunks and crowns. Open quads are about 12 m apart in the middle and about 5.4 m apart around the edge. Groves are about 4.4 m, gardens 5 m, and ordinary lawns 5.6 m. The result is about 9,000 trees. Broadleaf crowns are three overlapping clusters in varied greens. Conifers are two stacked cones. Trunks stand on the ground.

## Use

`createCampusLandscape()` returns a Three.js group named `main-campus-landscape`: one lawn mesh, instanced trunks, and multi-tier crowns (three broadleaf clusters, two conifer cones). The batches start empty. The walk compacts them to trees within about 190 m. Pass `elevationAt(x, z)` when the shared terrain grid exists; the lawn and the trunk bases sit 3 cm above that height. Peer dependency: `three`.

Data and the OpenStreetMap attribution live in `data/processed/boulder/main-campus/landscape/`.
