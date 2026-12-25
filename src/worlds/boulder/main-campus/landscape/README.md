# Main campus lawns and trees

Green space for the historic core: Norlin, Old Main, Macky, the UMC, and the quads. This folder draws lawns and trees only. Buildings and roads are left to the other campus areas.

## Extent

The shared origin is inside Norlin Library at 40.00868, -105.27086. X is east meters, Z is south meters, Y is up.

The original planting dataset runs from the campus side of Broadway to the campus side of Folsom Street, and from the south side of University Avenue to about 470 m south of the origin, through Farrand Field and the south dorm lawns. That is about 1.08 km east-west and 0.67 km north-south. The creek park north of University Avenue, the Hill west of Broadway, Folsom Field, and the recreation center are outside this planting dataset. The integrated scene extends beyond it, including the stadium and the recreation center.

Norlin Quadrangle opens immediately west of the library. The origin lies about 27 m east of the west wall.

## What a student should recognize

- **Norlin Quad** and **Norlin Quadrangle**: the broad lawn west of the library, left open in the middle, with trees along the edges.
- **Sewall Field**: the open grass north of the library, in front of Sewall Hall.
- **Hawthorne Lawn**: the small lawn on the south side of the library.
- **Farrand Field**: the recreation lawn by Farrand Hall.
- **Engebretson Quad**: the named quad just west of Folsom Street.
- **Varsity Lake**: the lawn cutout west of Macky. The integrated scene adds banks, water and a traversable bridge in `src/varsity.ts`.

## How the trees are planted

The source generator includes 458 mapped OpenStreetMap trees plus deterministic planting on the green polygons. The walking scene filters trunks against footprints, paving and landmark approaches. Extra specimen trees frame the library, UMC, C4C and Baker court. Deterministic edge planting adds trees to the Hill and north fringe away from roads and walls. These adjustments leave the input data unchanged.

## Rendering

`createMainCampusLandscape()` supplies instanced tapered trunks, textured bark and folded leaf or needle sprays. The walker refreshes nearby instances every six metres. Trees within 72 m use detailed geometry and cast shadows. The three west portico trees keep their near meshes beyond this threshold. A narrow cutaway clears branches between the student and the camera. Simpler meshes extend to 190 m. Selected taller crowns and the western tree line extend to 340 m. Wind affects grass tips, leaves and leaf shadows. The renderer packs visible trees first, followed by offscreen trees whose shadows could reach the view. The opening library reflection and views near the lake keep every nearby shadow caster. Turning the camera or resizing the viewport refreshes the shadow map even when the student stands still.

The broadleaf texture keeps its original 512 × 512 spray on the left and a narrower, more open branch pattern for Norlin on the right. The texture transform marks the split. Both the color and shadow shaders select the same region from the tree's world position, so changing detail levels keeps the same leaf pattern. Conifers use their own map.

The standalone landscape includes its own lawn. The integrated scene uses the continuous terrain in `src/terrain.ts` for both lawn and paths. The starting point on the quad is approximately 101 metres west of the origin.

In `src/terrain.ts`, the same world-space mask blends the quad's cut pattern and grass tips into the surrounding lawns. All grass meshes store linear colors as three normalized bytes per vertex at twice their original intensity. The vertex shader restores the scale before applying the local tint. Keep the height and wind displacement within the grass visibility bounds when adjusting blade size.

Data and OpenStreetMap attribution live in `data/processed/boulder/main-campus/landscape/`.
