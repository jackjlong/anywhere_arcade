import {
  BackSide,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
} from "three";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { boardFormed, projectConcrete } from "./fiske.ts";
import { extruded, masonryKit, surface, type Elevation, type P2, type P3 } from "./masonry.ts";

type Ring = number[][];

// CU Events Center, OSM way 46938886. No street photograph of the outside is known, so it
// is kept plain. The massing comes from one Commons aerial that shows the east side from
// about two kilometres away: a low concrete arena, a skirt of red tile at mid height, a
// lower outer wall on the survey outline, dark panels at the corners and rows of solar
// panels on a flat roof. The mapped east porch sets the scale, good to about half a metre.
// The other three sides repeat the east one as a guess.
export const eventsCenterId = 46938886;
export const eventsCenterIds = new Set([eventsCenterId]);

const site = sites.find((item) => item.id === eventsCenterId)!;
const ring = site.ring as Ring;

export const eventsCenterRing = ring.map(([x, z]) => ({ x, z }));
export const rings = [eventsCenterRing];

// World heights. The survey ground falls from about -6 in the south to -13 in the north.
const FOOT = -16;
const EAVE = -2.9; // outer wall
const BLOCK = -1.9; // corner blocks and porches
const SKIRT = 0.35; // where the tile meets the arena wall
const TOP = 4.4;

// Outer wall and arena, corner by corner, clockwise from the north-west.
const outer: P2[] = [
  [851.6, 394.5],
  [898.9, 394.7],
  [921.2, 416.85],
  [921, 476],
  [899.1, 498],
  [851.7, 498.1],
  [829.8, 476.4],
  [829.55, 416.6],
];
const arena: P2[] = [
  [855.5, 400.8],
  [895.3, 400.8],
  [915, 420.5],
  [915, 472.3],
  [895.3, 492],
  [855.5, 492],
  [835.8, 472.3],
  [835.8, 420.5],
];
// Corner blocks and porches that stand forward of the outer wall on the survey outline.
const blocks: P2[][] = [
  [[860.08, 392.12], [848.86, 380.72], [842.09, 387.5], [831.54, 398.03], [821.39, 408.25], [825.47, 412.36], [829.51, 416.58], [851.6, 394.5]],
  [[898.89, 394.73], [902.65, 391.29], [915.55, 404.16], [924.7, 413.27], [921.31, 416.85]],
  [[921.15, 476.02], [929.56, 484.38], [907.8, 506.4], [899.15, 497.92]],
  [[851.71, 498.1], [848.18, 501.79], [826.53, 479.55], [829.87, 476.38]],
  [[921.02, 440.43], [922.79, 440.45], [922.89, 452.54], [920.94, 452.42]],
  [[829.65, 440.33], [828.11, 440.32], [828.03, 452.32], [829.57, 452.33]],
  [[869, 394.6], [869.1, 392.02], [889.02, 392.02], [889.23, 394.47]],
  [[869.44, 498], [869.48, 499.67], [881.71, 499.62], [881.81, 498.14]],
];

export function createEventsCenter(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "cu-events-center";
  const shared = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return (source as Mesh<BufferGeometry, MeshStandardMaterial>).material;
  };
  const doorMat = shared("doors");
  const tile = shared("terracotta-roofs").clone();
  tile.side = DoubleSide;
  tile.shadowSide = BackSide;
  const finish = (color: number, roughness: number, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
  const concrete = boardFormed();
  const pale = finish(0xc3bbae, 0.9);
  const dark = finish(0x23272d, 0.6, 0.15);
  const metal = finish(0x1c1e20, 0.5, 0.2);
  const glass = finish(0x2b3840, 0.15, 0.4);
  const solar = finish(0x252d36, 0.8);
  const { add, box, bar, flush } = masonryKit(group, { glass, metal, trim: pale, name: "events-parts" });

  const prism = (plan: Ring, y0: number, y1: number, material = concrete, name = "events-walls") => {
    const geometry = extruded(plan.map(([x, z]): P2 => [x, -z]), y1 - y0).rotateX(-Math.PI / 2).translate(0, y0, 0);
    geometry.computeVertexNormals();
    projectConcrete(geometry);
    return add(geometry, material, name);
  };
  /** Pale line along the top of a wall. */
  const coping = (plan: Ring, y: number) =>
    plan.forEach(([x, z], i) => {
      const [u, v] = plan[(i + 1) % plan.length];
      bar(pale, [x, y, z], [u, y, v], 0.36, 0.16);
    });

  prism(outer, FOOT, EAVE);
  for (const block of blocks) {
    prism(block, FOOT, BLOCK);
    coping(block, BLOCK);
  }
  prism(arena, FOOT, TOP);
  coping(arena, TOP);

  // Tile skirt between the two walls.
  const skirt = outer.map((a, i): P3[] => {
    const j = (i + 1) % outer.length;
    const [b, c, d] = [outer[j], arena[j], arena[i]];
    return [
      [a[0], EAVE + 0.12, a[1]],
      [b[0], EAVE + 0.12, b[1]],
      [c[0], SKIRT, c[1]],
      [d[0], SKIRT, d[1]],
    ];
  });
  const tiles = surface(skirt, "tile");
  // The sides turn by 45 degrees, so run the tile rows down each slope.
  const p = tiles.getAttribute("position");
  const n = tiles.getAttribute("normal");
  const uv: number[] = [];
  const old = tiles.getAttribute("uv");
  const spread = (axis: (i: number) => number) => {
    const all = Array.from({ length: p.count }, (_, i) => axis(i));
    return Math.max(...all) - Math.min(...all);
  };
  const scale = spread((i) => old.getX(i)) / spread((i) => p.getX(i)) || 0.25;
  for (let i = 0; i < p.count; i++) {
    const flat = Math.hypot(n.getX(i), n.getZ(i)) || 1;
    const [ox, oz] = [n.getX(i) / flat, n.getZ(i) / flat];
    uv.push((p.getX(i) * -oz + p.getZ(i) * ox) * scale, (p.getX(i) * ox + p.getZ(i) * oz) * scale);
  }
  tiles.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  add(tiles, tile, "events-tiles");
  skirt.forEach(([a, b]) => bar(metal, a, b, 0.12, 0.16));

  /** Facade frame on the wall from a to b: `s` runs along it and `d` stands out from it. */
  const facing = (a: P2, b: P2, centre: P2) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const away = (a[0] - centre[0]) * uz - (a[1] - centre[1]) * ux > 0 ? 1 : -1;
    const at = (s: number, y: number, d: number): P3 => [a[0] + ux * s + uz * away * d, y, a[1] + uz * s - ux * away * d];
    const panel = (m: MeshStandardMaterial, s0: number, s1: number, y0: number, y1: number, d0: number, d1: number) =>
      bar(m, at(s0, (y0 + y1) / 2, (d0 + d1) / 2), at(s1, (y0 + y1) / 2, (d0 + d1) / 2), d1 - d0, y1 - y0);
    return { length, at, panel };
  };
  const middle: P2 = [875.4, 446.4];
  const opening = (a: P2, b: P2, s0: number, s1: number, y0: number, y1: number) => {
    const { panel } = facing(a, b, middle);
    panel(dark, s0, s1, y0, y1, 0, 0.06);
    for (const y of [y0, y1]) panel(pale, s0 - 0.12, s1 + 0.12, y - 0.06, y + 0.06, 0, 0.14);
    for (const s of [s0, s1]) panel(pale, s - 0.06, s + 0.06, y0, y1, 0, 0.14);
    for (let s = s0 + 1.6; s < s1 - 0.8; s += 1.6) panel(metal, s - 0.04, s + 0.04, y0, y1, 0.05, 0.1);
  };
  // Long dark panels near the north and south ends of the four turned sides.
  for (const [i, j] of [
    [1, 2],
    [4, 3],
    [5, 6],
    [0, 7],
  ])
    opening(arena[i], arena[j], 1.7, 11.7, 0.75, 3.05);
  // Wide opening in the east porch, and one at the outer end of each eastern block.
  opening([922.79, 440.45], [922.89, 452.54], 1.4, 10.8, -6.2, -3.9);
  opening([902.65, 391.29], [915.55, 404.16], 1.2, 8, -6.6, -3.9);
  opening([907.8, 506.4], [929.56, 484.38], 1.4, 9, -5.9, -3.6);

  // Public doors on their mapped sides: glass set in a dark recess under a plain lintel.
  const doors = (a: P2, b: P2, x: number, z: number, width: number) => {
    const { length, at, panel } = facing(a, b, middle);
    const s = Math.min(length - width / 2, Math.max(width / 2, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / length));
    const [px, , pz] = at(s, 0, 0.6);
    const y = ground(px, pz);
    const head = Math.min(y + 3.3, BLOCK - 0.9);
    panel(dark, s - width / 2, s + width / 2, y - 1, head, 0, 0.06);
    panel(pale, s - width / 2 - 0.4, s + width / 2 + 0.4, head, head + 0.4, 0, 0.7);
    for (const side of [-1, 1]) panel(pale, s + side * (width / 2 + 0.2) - 0.2, s + side * (width / 2 + 0.2) + 0.2, y - 1, head, 0, 0.7);
    const leaves = Math.floor(width / 1.5);
    for (let i = 0; i <= leaves; i++) {
      const c = s - width / 2 + (i * width) / leaves;
      panel(metal, c - 0.05, c + 0.05, y - 0.2, head, 0.06, 0.16);
      if (i === leaves) continue;
      panel(glass, c + 0.05, c + width / leaves - 0.05, y + 0.1, head, 0.06, 0.1);
      panel(doorMat, c + 0.05, c + width / leaves - 0.05, y, y + 0.3, 0.06, 0.13);
      panel(metal, c + 0.2, c + width / leaves - 0.2, y + 1.02, y + 1.08, 0.13, 0.19);
    }
    panel(metal, s - width / 2, s + width / 2, y + 2.35, y + 2.45, 0.06, 0.16);
  };
  const main = site.entrances[0] ?? { x: 831.54, z: 398.03 };
  doors([842.09, 387.5], [821.39, 408.25], main.x, main.z, 12);
  doors([828.11, 440.32], [828.03, 452.32], 828.2, 446.3, 9);
  doors([848.18, 501.79], [826.53, 479.55], 837.4, 490.7, 9);

  // Rows of tilted solar panels, dark from the east, with walkways between the blocks.
  for (let z = 410; z < 484; z += 2.6)
    for (const [x0, x1] of [
      [842, 857],
      [859.5, 874.5],
      [877, 892],
      [894.5, 908],
    ]) {
      const edge = Math.min(z - 400.8, 492 - z) + 16;
      const [a, b] = [Math.max(x0, 875.4 - edge - 4), Math.min(x1, 875.4 + edge + 4)];
      if (b - a > 4 && Math.abs(z - 447) > 2) bar(solar, [a, TOP + 0.5, z], [b, TOP + 0.5, z], 1.7, 0.1);
    }
  for (const [x, z] of [
    [851, 404.5],
    [899, 405.5],
    [852, 488],
  ])
    box(pale, x - 1.6, x + 1.6, TOP, TOP + 1.1, z - 1.2, z + 1.2);
  flush();
  return group;
}
