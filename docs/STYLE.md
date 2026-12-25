# Style guide

One look covers the whole campus: a painterly Boulder in late afternoon. `src/look.ts` holds every shared color, light and distance. This page explains the rules behind those numbers.

## Rules

- **Photographs measure, they never decorate.** Read sizes, positions and colors from them. No part of a photograph goes into the game as a texture, sign or model.
- **One palette.** Start from a color in `palette`. A builder may mix a close variant when a photograph shows one, as Champions Center does with its buff stone. `applyLook` pulls strays toward their family before the first frame.
- **No pure black.** The darkest value is `ink`. Open shade leans blue-violet and gets a warm bounce from the ground.
- **One sun.** It sits low in the west-southwest. The light, the sky and the lake use the same direction.
- **Haze separates, it does not erase.** Distance fades toward the lowest sky color, so far hills end in the sky.
- **Stone keeps its courses.** Sandstone, tile and board-formed concrete stay readable from across a quad and calm down far away.
- **Glass is a simple mirror of the painted sky** with a dim interior, so windows read as openings.
- **Walks are warm tan** (`palette.path`), measured from photographs. Roads are grey (`palette.asphalt`).
- **Plain where unknown.** If no photograph shows a side, continue the known pattern simply and say in a comment that it is a guess.
- **No sponsor boards or team artwork** beyond the CU buffalo at midfield and on the south scoreboard.

## Matching a photograph

1. Find where the photographer stood. Use surveyed corners or painted field lines, and let two photographs share one solve when you can.
2. Measure massing and roofs first, then heights, window rhythm, entrances and color.
3. Render from the same camera and put the two pictures side by side. Passing checks is not a match.
4. Look from two or three other places for floating parts, holes, and surfaces that flicker because they share a plane.
