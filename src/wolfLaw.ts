import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
  type BufferGeometry,
} from "three";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import {
  blockOf,
  crossSection,
  lengthSection,
  lettering,
  masonryKit,
  surface,
  type Elevation,
  type P2,
  type P3,
  type Side,
} from "./masonry.ts";

type Ring = number[][];
type Span = [number, number];

// Wolf Law Building, OSM relation -12098405. Heights and wall lines come from five
// photographs (docs/MAIN_CAMPUS_REFERENCES.md) fitted together with the OSM outline.
// Two library wings step up in tiers around a south-west court. Gabled towers close
// the ends of the wings, and stepped office blocks stand outside them. The north
// front and the curved west end have no photograph and repeat the same parts plainly.
export const wolfLawId = -12098405;
export const wolfLawIds = new Set([wolfLawId]);

const site = sites.find((item) => item.id === wolfLawId)!;
const ring = site.ring as Ring;

export const wolfLawRing = ring.map(([x, z]) => ({ x, z }));
export const rings = [wolfLawRing];

/** Collision for the low garden wall: west arm, south arm, then the round pier. */
export const gardenWallRings = [
  [[678.4, 862], [679, 862], [679, 877.2], [678.4, 877.2]],
  [[678.7, 876.6], [703, 873.4], [703, 874], [678.7, 877.2]],
  Array.from({ length: 12 }, (_, i) => {
    const turn = (i * Math.PI) / 6;
    return [679.1 + 1.3 * Math.cos(turn), 861 + 1.3 * Math.sin(turn)];
  }),
].map((points) => points.map(([x, z]) => ({ x, z })));

// Every height below counts up from the court floor.
const FLOOR = -5.6;
const FOOT = -5.4;
/** Eaves of the library tiers. */
const BAYS = 11.4;
const BAND = 15.4;
const TOP = 19.4;

function signedArea(source: Ring) {
  let area = 0;
  for (let i = 0; i < source.length; i++) {
    const [x, z] = source[i];
    const [u, v] = source[(i + 1) % source.length];
    area += x * v - u * z;
  }
  return area / 2;
}

/** Opening with a shallow curved head. `top` is the crown. */
function curvedHead(at: number, width: number, base: number, top: number): P2[] {
  const rise = width * 0.17;
  const steps = 10;
  return [
    [at - width / 2, base],
    [at + width / 2, base],
    ...Array.from({ length: steps + 1 }, (_, i): P2 => {
      const t = 1 - (2 * i) / steps;
      return [at + (t * width) / 2, top - rise * t * t];
    }),
  ];
}

export function createWolfLaw(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "wolf-law";
  const shared = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return (source as Mesh<BufferGeometry, MeshStandardMaterial>).material;
  };
  const stone = shared("sandstone-walls");
  const tile = shared("terracotta-roofs").clone();
  tile.side = DoubleSide;
  tile.color.setHex(0xeaa492);
  const limestone = shared("limestone-trim").clone();
  limestone.color.multiply(new Color(0.94, 0.95, 0.98));
  const doorMat = shared("doors");
  const finish = (color: number, roughness: number, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
  const glass = finish(0x4d687c, 0.16, 0.3);
  const metal = finish(0x24262a, 0.55, 0.3);
  const gutter = finish(0x54382f, 0.6, 0.2);
  const shade = finish(0x1b1c1e, 0.9);
  const lantern = new MeshStandardMaterial({ color: 0xf0d21a, roughness: 0.4, emissive: 0x6b5a00 });
  const { add, box, bar, onWall, opening, flush } = masonryKit(group, { glass, metal, trim: limestone, name: "wolf-parts" });
  const up = (y: number) => FLOOR + y;
  const alongX = (side: Side) => side === "N" || side === "S";
  const outOf = (side: Side) => (side === "S" || side === "E" ? 1 : -1);
  /** World point from wall coordinates: along the wall, height, distance in front. */
  const on = (side: Side, plane: number, a: number, y: number, d: number): P3 =>
    alongX(side) ? [a, up(y), plane + outOf(side) * d] : [plane + outOf(side) * d, up(y), a];

  const block = (x: Span, z: Span, top: number) => add(blockOf(x[0], x[1], up(FOOT), up(top), z[0], z[1]), stone, "wolf-walls");

  /** Stone block under a gable roof. Closed ends run on under a neighbour. */
  function gabled(x: Span, z: Span, axis: "x" | "z", eave: number, slope: number, closed: [boolean, boolean] = [false, false]) {
    const [run, across] = axis === "x" ? [x, z] : [z, x];
    const mid = (across[0] + across[1]) / 2;
    const ridge = eave + slope * (mid - across[0]);
    const outline: P2[] = [
      [across[0], up(FOOT)],
      [across[1], up(FOOT)],
      [across[1], up(eave)],
      [mid, up(ridge)],
      [across[0], up(eave)],
    ];
    add(axis === "x" ? lengthSection(outline, ...x) : crossSection(outline, ...z), stone, "wolf-walls");
    const over = 0.45;
    const [start, end] = [run[0] - (closed[0] ? 0 : 0.3), run[1] + (closed[1] ? 0 : 0.3)];
    const at = (a: number, y: number, b: number): P3 => (axis === "x" ? [a, up(y), b] : [b, up(y), a]);
    for (const out of [-1, 1]) {
      const edge = out < 0 ? across[0] - over : across[1] + over;
      const low = eave - over * slope;
      add(surface([[at(start, low + 0.2, edge), at(end, low + 0.2, edge), at(end, ridge + 0.2, mid), at(start, ridge + 0.2, mid)]], "tile"), tile, "wolf-roofs");
      bar(gutter, at(start, low + 0.08, edge), at(end, low + 0.08, edge), 0.16, 0.2);
      [start, end].forEach((a, i) => {
        if (!closed[i]) bar(gutter, at(a, low + 0.08, edge), at(a, ridge + 0.08, mid), 0.1, 0.22);
      });
    }
  }

  /** Lean-to tile roof rising from an eave to the wall behind it. */
  function skirt(side: Side, plane: number, [a0, a1]: Span, eave: number, depth: number, rise: number) {
    const drop = (rise / depth) * 0.45;
    add(
      surface(
        [[on(side, plane, a0, eave - drop + 0.18, 0.45), on(side, plane, a1, eave - drop + 0.18, 0.45), on(side, plane, a1, eave + rise + 0.18, -depth), on(side, plane, a0, eave + rise + 0.18, -depth)]],
        "tile",
      ),
      tile,
      "wolf-roofs",
    );
    bar(gutter, on(side, plane, a0, eave - drop + 0.06, 0.42), on(side, plane, a1, eave - drop + 0.06, 0.42), 0.14, 0.2);
    // Stone cheeks close the open ends.
    const outline = [
      [0, eave - 0.5],
      [0, eave],
      [-depth, eave + rise],
      [-depth, eave - 0.5],
    ].map(([d, y]): P2 => [plane + outOf(side) * d, up(y)]);
    add(alongX(side) ? lengthSection(outline, a0, a1) : crossSection(outline, a0, a1), stone, "wolf-walls");
  }

  /** Plain window: dark frame, stone head and a limestone sill. */
  function sash(side: Side, plane: number, at: number, y0: number, y1: number, width = 1.1, cols = 2) {
    const wall = onWall(side, plane);
    opening(wall, at, up(y0), up(y1), width, { cols, rows: 2, frame: null });
    wall(limestone, at - width / 2 - 0.08, at + width / 2 + 0.08, up(y0 - 0.14), up(y0), 0, 0.14);
  }

  /** Library bay: glass from floor to eave between dark metal spandrels. */
  function bay(side: Side, plane: number, at: number, base: number, head: number, spandrels: Span[], width = 1.75) {
    const wall = onWall(side, plane);
    opening(wall, at, up(base), up(head), width, { trim: 0.13, head: 0.4, rows: 1 });
    for (const [y0, y1] of spandrels) {
      wall(metal, at - width / 2, at + width / 2, up(y0), up(y1), 0.04, 0.12);
      for (const a of [at - width / 4, at + width / 4]) wall(shade, a - width * 0.14, a + width * 0.14, up(y0 + 0.25), up(y1 - 0.25), 0.1, 0.14);
    }
  }

  /** A row of small lights under a limestone lintel. */
  function band(side: Side, plane: number, [a0, a1]: Span, n: number, y0: number, y1: number, share = 0.62) {
    const wall = onWall(side, plane);
    const step = (a1 - a0) / n;
    wall(limestone, a0, a1, up(y1), up(y1 + 0.5), 0, 0.1);
    wall(limestone, a0, a1, up(y0 - 0.16), up(y0), 0, 0.12);
    for (let i = 0; i < n; i++) opening(wall, a0 + (i + 0.5) * step, up(y0), up(y1), step * share, { cols: 2, rows: 2, frame: null });
  }

  /** Curved-head window in a limestone surround. */
  function arched(side: Side, plane: number, at: number, y0: number, y1: number, width: number, trim = 0.2) {
    const solid = (outline: P2[], d: number) => {
      const planes = [plane, plane + outOf(side) * d].sort((a, b) => a - b) as Span;
      return alongX(side) ? crossSection(outline, ...planes) : lengthSection(outline, ...planes);
    };
    if (trim) add(solid(curvedHead(at, width + trim * 2, up(y0 - trim * 0.6), up(y1 + trim * 1.3)), 0.12), limestone, "wolf-trim");
    add(solid(curvedHead(at, width, up(y0), up(y1)), 0.16), glass, "wolf-glass");
    const wall = onWall(side, plane);
    for (const a of width > 0.7 ? [at] : []) wall(metal, a - 0.025, a + 0.025, up(y0), up(y1), 0.15, 0.2);
    for (let y = y0 + 0.9; y < y1 - width * 0.24; y += 0.9) wall(metal, at - width / 2, at + width / 2, up(y) - 0.025, up(y) + 0.025, 0.15, 0.2);
  }

  /** Open loggia of three lights between limestone columns. */
  function loggia(side: Side, plane: number, at: number, y0: number, y1: number) {
    const wall = onWall(side, plane);
    wall(limestone, at - 2, at + 2, up(y0 - 0.3), up(y1 + 0.45), 0, 0.1);
    wall(shade, at - 1.75, at + 1.75, up(y0), up(y1), 0.08, 0.12);
    for (const a of [-1.8, -0.58, 0.58, 1.8]) {
      wall(limestone, at + a - 0.13, at + a + 0.13, up(y0), up(y1), 0.1, 0.32);
      wall(limestone, at + a - 0.2, at + a + 0.2, up(y1 - 0.2), up(y1), 0.1, 0.38);
    }
    wall(limestone, at - 2.1, at + 2.1, up(y0 - 0.2), up(y0), 0.1, 0.42);
    wall(limestone, at - 2.1, at + 2.1, up(y1), up(y1 + 0.3), 0.1, 0.42);
  }

  /** Three slots under a gable. */
  function slots(side: Side, plane: number, at: number, y: number) {
    const wall = onWall(side, plane);
    for (const [a, lift] of [[-0.42, 0], [0, 0.4], [0.42, 0]]) wall(shade, at + a - 0.08, at + a + 0.08, up(y + lift), up(y + lift + 0.85), 0, 0.02);
  }

  /** Tower front: loggia, belt course and the tall arched window. `turn` puts the lantern niche to one side. */
  function towerFront(side: Side, plane: number, [a0, a1]: Span, turn: number, eave: number, loggiaAt: number, arch: Span | null) {
    const wall = onWall(side, plane);
    const at = (a0 + a1) / 2;
    loggia(side, plane, at - turn * 0.05, loggiaAt, loggiaAt + 2.2);
    wall(limestone, a0, a1, up(loggiaAt - 0.42), up(loggiaAt - 0.2), 0, 0.08);
    slots(side, plane, at, eave + 0.1);
    if (!arch) return;
    const [centre, niche] = arch;
    arched(side, plane, centre, 5.5, 11.6, 2.35, 0.34);
    wall(metal, centre - 1.17, centre + 1.17, up(7.9), up(9.2), 0.14, 0.22);
    wall(limestone, centre - 1.5, centre + 1.5, up(0), up(5.4), 0, 0.12);
    arched(side, plane, niche, 4.9, 7.8, 0.85, 0.2);
    wall(limestone, niche - 0.62, niche + 0.62, up(0), up(4.9), 0, 0.1);
    wall(glass, niche - 0.42, niche + 0.42, up(0.4), up(2.7), 0.08, 0.13);
    // Yellow lantern on a bracket.
    wall(lantern, niche - 0.17, niche + 0.17, up(3.3), up(3.95), 0.2, 0.54);
    wall(metal, niche - 0.2, niche + 0.2, up(3.95), up(4.15), 0.16, 0.58);
    wall(metal, niche - 0.04, niche + 0.04, up(4.15), up(4.45), 0.1, 0.4);
  }

  // South wing of the library, facing the court.
  block([705.2, 742], [808.5, 835.2], BAYS);
  block([705.2, 742], [812, 833.6], BAND);
  gabled([711, 746.6], [818.2, 829], "x", TOP, 0.32);
  skirt("S", 835.2, [705.2, 728.1], BAYS, 1.6, 0.8);
  skirt("S", 833.6, [705.2, 729.7], BAND, 4.6, 1.5);
  // East wing of the library.
  block([728.1, 756.55], [824, 853], BAYS - 1.7);
  block([728.1, 752.5], [824, 853], BAYS);
  block([729.7, 748.7], [824, 853], BAND);
  gabled([737.4, 746.6], [820, 842.9], "z", TOP, 0.32);
  skirt("W", 728.1, [835.2, 853], BAYS, 1.6, 0.8);
  skirt("W", 729.7, [833.6, 853], BAND, 7.7, 2.4);
  skirt("E", 756.55, [824, 852.8], BAYS - 1.7, 4.05, 1.2);
  skirt("E", 752.5, [824, 852.8], BAYS + 1.2, 3.8, 1.1);
  skirt("E", 748.7, [824, 853], BAND, 2.1, 0.7);
  // The top storey stops short of the south end and shows a glazed gable there.
  add(crossSection([[738.1, up(17.7)], [745.9, up(17.7)], [745.9, up(19.2)], [742, up(20.5)], [738.1, up(19.2)]], 842.9, 842.98), glass, "wolf-glass");
  for (let x = 738.1; x < 746; x += 0.975) box(metal, x - 0.04, x + 0.04, up(17.7), up(19.2 + (1.3 * (3.9 - Math.abs(x - 742))) / 3.9), 842.9, 843.03);
  // Low tile roof between the top storey and the south towers.
  add(surface([[[729.7, up(BAND + 0.2), 853], [748.7, up(BAND + 0.2), 853], [748.7, up(BAND + 1.6), 842.9], [729.7, up(BAND + 1.6), 842.9]]], "tile"), tile, "wolf-roofs");

  const tall: Span[] = [
    [3.4, 4.9],
    [7.9, 9.2],
  ];
  for (const x of [706.8, 710.1, 713.5, 716.95, 720.35, 723.8, 727]) bay("S", 835.2, x, 0.7, 10.6, tall, x > 726 ? 1.3 : 1.75);
  for (const z of [837.9, 841.45, 844.9, 848.4, 851.5]) bay("W", 728.1, z, 0.7, 10.6, tall);
  band("S", 833.6, [705.4, 729.5], 16, 13.2, 14.6);
  band("W", 729.7, [833.8, 852.8], 13, 13.2, 14.6);
  for (let i = 0; i < 8; i++) {
    const z = 826 + i * 3.55;
    bay("E", 756.55, z, -2.6, 8.7, [[-0.2, 1.2], [5.9, 7.4]], 1.85);
    opening(onWall("E", 752.5), z, up(10.45), up(11.65), 1.25, { trim: 0.16, rows: 2 });
  }
  band("E", 748.7, [824.4, 852.6], 16, 13.3, 14.6, 0.68);
  for (let i = 0; i < 10; i++) {
    const wall = onWall("E", 746.6);
    const z = 826.1 + i * 1.6;
    wall(metal, z - 0.55, z + 0.55, up(17.1), up(18.6), 0, 0.05);
    for (let k = 0; k < 5; k++) wall(gutter, z - 0.55, z + 0.55, up(17.2 + k * 0.3), up(17.28 + k * 0.3), 0.04, 0.1);
  }

  // Lookout with arched lights over the inner corner.
  gabled([731.6, 737.2], [824.6, 829.6], "x", 22.4, 0.36);
  for (const side of ["W", "E"] as Side[]) arched(side, side === "W" ? 731.6 : 737.2, 827.1, 20.9, 22.4, 1.1, 0);
  arched("S", 829.6, 732.7, 17.2, 22, 0.75, 0.1);
  for (const x of [734.4, 736]) arched("S", 829.6, x, 20.1, 21.9, 0.85, 0.08);

  // West tower with the court door, and its low gabled hall.
  gabled([696.85, 705.2], [826, 841.79], "z", 18.4, 0.46);
  towerFront("S", 841.79, [696.85, 705.2], 1, 18.4, 13.5, [700.87, 702.75]);
  arched("W", 696.85, 838.3, 13.4, 15.2, 1);
  gabled([690.8, 698.2], [836, 845.5], "z", 7.3, 0.5, [true, false]);
  slots("S", 845.5, 694.5, 6.9);
  for (const x of [693.35, 696.2]) bay("S", 845.5, x, 0.1, 5.65, [[3.05, 4.4]], 1.45);
  for (const z of [840.7, 843.5]) bay("W", 690.8, z, 0.1, 5.6, [[3.05, 4.4]], 1.25);

  // South tower, turned to face the court from the east.
  gabled([723.2, 737], [852.7, 861.3], "x", 18.2, 0.46);
  towerFront("W", 723.2, [852.7, 861.3], -1, 18.2, 13.5, [857, 854.85]);
  arched("S", 861.3, 726.9, 13.2, 15, 1.1);
  onWall("S", 861.3)(limestone, 723.2, 730.2, up(13.08), up(13.3), 0, 0.08);
  onWall("W", 696.85)(limestone, 836, 841.79, up(13.08), up(13.3), 0, 0.08);
  gabled([718.8, 727.2], [861.2, 868.1], "x", 7.3, 0.5, [false, true]);
  // Low stone seat along the front, as surveyed.
  block([717.2, 718.9], [861.2, 866.45], 0.5);
  box(limestone, 717.1, 718.8, up(0.5), up(0.62), 861.1, 866.55);
  slots("W", 718.8, 864.65, 6.9);
  for (const z of [863.1, 866.1]) bay("W", 718.8, z, 0.7, 5.6, [[3.05, 4.4]], 1.45);
  for (const x of [721.65, 724.25]) bay("S", 868.1, x, 0.3, 5.5, [[3, 4.3]], 1.5);

  // East towers face the lower court on the far side.
  for (const [z, eave] of [[[852.7, 860.6], 20.5], [[816.4, 824.1], 20.5]] as [Span, number][]) {
    gabled([744, 759.9], z, "x", eave, 0.44);
    const at = (z[0] + z[1]) / 2;
    towerFront("E", 759.9, z, 0, eave, 15.9, null);
    const inner = z[0] > 840 ? 1 : -1;
    sash("E", 759.9, at - inner * 1.2, 12.2, 13.6, 1.1);
    sash("E", 759.9, at - inner * 1.2, 7.4, 8.8, 1.1);
  }
  for (const x of [752.6, 754.6, 756.6, 758.6]) {
    onWall("N", 852.7)(metal, x - 0.65, x + 0.65, up(18), up(19.8), 0, 0.05);
    for (let k = 0; k < 6; k++) onWall("N", 852.7)(gutter, x - 0.65, x + 0.65, up(18.1 + k * 0.28), up(18.18 + k * 0.28), 0.04, 0.1);
  }
  // Name and doors at the foot of the north-east tower.
  const east = onWall("E", 759.9);
  east(limestone, 818.75, 822.25, up(-3.6), up(6.2), 0, 0.12);
  opening(east, 820.5, up(2.4), up(5.6), 2.7, { cols: 3, rows: 1, frame: null });
  opening(east, 820.5, up(-3.5), up(-0.6), 2.7, { cols: 2, rows: 1, frame: null });
  arched("E", 759.9, 818, 1.8, 4.6, 1);
  const name = new Mesh(new PlaneGeometry(2.6, 0.7), lettering("WOLF LAW BUILDING", "#8d7a63", null, 1100, 60, 62));
  name.rotation.y = Math.PI / 2;
  name.position.set(760.06, up(1.1), 820.5);
  name.name = "wolf-lettering";
  group.add(name);

  // West offices: a gabled front, a lower link to the tower and a lean-to outside.
  gabled([686.75, 692.6], [804.8, 836], "z", 16.8, 0.44);
  block([692.6, 696.9], [831, 836], BAND);
  skirt("S", 836, [692.6, 696.85], BAND, 5, 1.6);
  gabled([692.6, 705.4], [805.8, 831], "z", BAND, 0.3, [false, true]);
  for (const x of [688.75, 690.6]) arched("S", 836, x, 13.2, 15.1, 1.05);
  band("S", 836, [692.8, 696.8], 3, 13.3, 14.8, 0.78);
  for (const x of [688.3, 690.2, 692]) sash("S", 836, x, 8.8, 10.7);
  block([683.6, 690.8], [835, 838.9], 7.2);
  skirt("S", 838.9, [683.6, 690.8], 7.2, 2.9, 0.9);
  for (const x of [685.1, 687, 689.2]) sash("S", 838.9, x, 4.4, 6.15);
  block([681.6, 683.7], [830.6, 837], 7.2);
  // The outer wall follows the surveyed curve.
  const from = ring.findIndex(([x, z]) => Math.abs(x - 682.9) < 0.2 && Math.abs(z - 804.7) < 0.3);
  const to = ring.findIndex(([x, z]) => Math.abs(x - 681.6) < 0.2 && Math.abs(z - 837) < 0.3);
  const curve = ring.slice(from, to + 1);
  curve.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = curve[i];
    const [low, high] = [10.4, 12.8];
    const wall: P3[] = [[ax, up(FOOT), az], [bx, up(FOOT), bz], [bx, up(low), bz], [ax, up(low), az]];
    add(surface([wall], "sandstone"), stone, "wolf-walls");
    add(surface([[[ax - 0.4, up(low), az], [bx - 0.4, up(low), bz], [686.8, up(high), bz], [686.8, up(high), az]]], "tile"), tile, "wolf-roofs");
    bar(gutter, [ax - 0.4, up(low - 0.08), az], [bx - 0.4, up(low - 0.08), bz], 0.14, 0.2);
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 1.9) return;
    const n = Math.max(1, Math.round(length / 3));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      for (const y of [1.2, 4.6, 8]) {
        // Glass follows the turn of the wall.
        const [px, pz] = [ax + (bx - ax) * t, az + (bz - az) * t];
        const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
        bar(glass, [px - ux * 0.5 - uz * 0.03, up(y + 0.75), pz - uz * 0.5 + ux * 0.03], [px + ux * 0.5 - uz * 0.03, up(y + 0.75), pz + uz * 0.5 + ux * 0.03], 0.1, 1.5);
        bar(limestone, [px - ux * 0.58 - uz * 0.04, up(y - 0.07), pz - uz * 0.58 + ux * 0.04], [px + ux * 0.58 - uz * 0.04, up(y - 0.07), pz + uz * 0.58 + ux * 0.04], 0.2, 0.14);
      }
    }
  });
  const [head, tail] = [curve[0], curve[curve.length - 1]];
  for (const [x, z, side] of [[head[0], head[1], 1], [tail[0], tail[1], -1]]) {
    add(crossSection([[x, up(FOOT)], [686.8, up(FOOT)], [686.8, up(12.8)], [x, up(10.4)]], side > 0 ? z : z - 0.3, side > 0 ? z + 0.3 : z), stone, "wolf-walls");
  }
  for (let z = 807; z < 836; z += 3.6) sash("W", 686.75, z, 13.4, 15);

  // South offices: the same parts, turned to face west and wrapped along the south side.
  gabled([730.2, 757.3], [864.4, 871.75], "x", 16.7, 0.44);
  block([730.2, 735.2], [861.2, 864.5], BAND);
  skirt("W", 730.2, [861.3, 864.4], BAND, 5, 1.6);
  gabled([735.2, 757.3], [853, 864.4], "x", BAND, 0.3, [true, false]);
  for (const z of [867.2, 869.2]) arched("W", 730.2, z, 13.3, 15.2, 0.95);
  band("W", 730.2, [861.4, 864.4], 3, 13.2, 14.7, 0.78);
  for (const z of [865.8, 867.7, 869.6]) sash("W", 730.2, z, 9, 11);
  block([726.7, 730.3], [867.9, 875], 7.2);
  skirt("W", 726.7, [868, 875], 7.2, 3.5, 1.6);
  for (const z of [868.9, 870.8, 872.7]) sash("W", 726.7, z, 4.7, 6.3, 1);
  for (const x of [732.3, 735.9, 739.6, 743.4, 750.9, 754.7]) sash("S", 871.75, x, 13.4, 15, 1.45);
  for (const [x, z, windows] of [[[730.2, 738], 875.2, [732.9, 735.2]], [[748.7, 760.4], 875.25, [752.3, 754.2]]] as [Span, number, number[]][]) {
    block(x, [871.6, z], 11.2);
    skirt("S", z, x, 11.2, z - 871.75, 1.5);
    for (const at of windows) for (const [y0, y1] of [[0.7, 3.1], [4.9, 6.7], [9.1, 10.7]]) sash("S", z, at, y0, y1, 1.1);
  }
  sash("S", 875.25, 757.6, 4.9, 6.7);
  // Tall stair window in the recess.
  opening(onWall("S", 871.75), 743.2, up(1.2), up(10.2), 1.7, { trim: 0.2, head: 0.42, rows: 5 });
  block([760.3, 763.9], [859.8, 872], 6.8);
  skirt("E", 763.9, [859.8, 872], 6.8, 3.6, 1.7);
  for (const z of [862, 865.9, 869.8]) for (const y of [0.4, 3.9]) sash("E", 763.9, z, y, y + 1.7);
  block([757.2, 760.4], [860.5, 871.8], 11.2);
  skirt("E", 760.4, [860.6, 875.2], 11.2, 3.2, 1.4);

  // North side. No photograph shows it, so the measured parts repeat.
  skirt("N", 808.5, [705.4, 741.6], BAYS, 3.5, 1.2);
  skirt("N", 812, [705.4, 742], BAND, 6.2, 1.8);
  for (let x = 708; x < 741; x += 3.5) bay("N", 808.5, x, 0.7, 10.6, tall);
  band("N", 812, [705.6, 741.6], 22, 13.2, 14.6);
  gabled([741.4, 757.3], [805.7, 813], "x", 16.7, 0.44);
  gabled([741.4, 757.3], [813, 824], "x", BAND, 0.3, [true, true]);
  block([749, 760.4], [801.7, 806], 11.2);
  skirt("N", 801.7, [749, 760.4], 11.2, 4, 1.5);
  block([757.2, 760], [805.4, 816.6], 11.2);
  skirt("E", 760, [805.3, 816.5], 11.2, 2.8, 1.2);
  block([759.8, 763.6], [805.3, 811.1], 6.8);
  skirt("E", 763.6, [805.3, 811.1], 6.8, 3.6, 1.6);
  block([687, 698.2], [801.8, 806], 11.2);
  skirt("N", 801.8, [687, 698.2], 11.2, 4, 1.5);
  for (const x of [743.4, 746.6, 750.4, 754.2]) sash("N", 805.7, x, 13.4, 15, 1.45);
  for (const x of [689, 692.6, 696.2]) for (const y of [0.7, 4.9, 9]) sash("N", 801.8, x, y, y + 1.7);
  for (const x of [750.6, 757.4]) for (const y of [0.7, 4.9, 9]) sash("N", 801.7, x, y, y + 1.7);
  for (const x of [703.4]) for (const y of [4.9, 9]) sash("N", 805.8, x, y, y + 1.7);
  for (const z of [807, 809.4]) for (const y of [0.4, 3.9]) sash("E", 763.6, z, y, y + 1.7);

  // Low garden wall round the lawn in front of the court, just inside the mapped walks,
  // with a taller round pier at its north end. Placed from two photographs; how far the
  // south arm runs to the east is a guess.
  const cap = finish(0xa9806c, 0.9);
  const corner = ground(678.7, 876.9) + 1.42;
  const lawn: P3[] = [
    [678.7, ground(678.7, 862) + 1.15, 862],
    [678.7, corner, 876.9],
    [703, corner - 0.05, 873.7],
  ];
  lawn.slice(1).forEach((b, i) => {
    const a = lawn[i];
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const [nx, nz] = [((a[2] - b[2]) / length) * 0.24, ((b[0] - a[0]) / length) * 0.24];
    const face = (p: P3, q: P3, s: number): P3[] => {
      const [px, pz, qx, qz] = [p[0] + nx * s, p[2] + nz * s, q[0] + nx * s, q[2] + nz * s];
      return [[px, up(FOOT), pz], [qx, up(FOOT), qz], [qx, q[1], qz], [px, p[1], pz]];
    };
    add(surface([face(a, b, 1), face(b, a, -1)], "sandstone"), stone, "wolf-walls");
    bar(cap, [a[0], a[1] + 0.05, a[2]], [b[0], b[1] + 0.05, b[2]], 0.6, 0.12);
  });
  add(blockOf(678.46, 678.94, up(FOOT), corner, 876.66, 877.14), stone, "wolf-walls");
  add(blockOf(702.76, 703.24, up(FOOT), corner - 0.05, 873.46, 873.94), stone, "wolf-walls");
  box(cap, 678.4, 679, corner - 0.01, corner + 0.11, 876.6, 877.2);
  const pier = Array.from({ length: 16 }, (_, i): P2 => {
    const turn = (i * Math.PI) / 8;
    return [679.1 + 1.25 * Math.cos(turn), 861 + 1.25 * Math.sin(turn)];
  });
  const crown = ground(679.1, 861) + 3.5;
  add(
    surface(
      pier.map(([x, z], i): P3[] => {
        const [u, v] = pier[(i + 1) % pier.length];
        return [[u, up(FOOT), v], [x, up(FOOT), z], [x, crown, z], [u, crown, v]];
      }),
      "sandstone",
    ),
    stone,
    "wolf-walls",
  );
  const lid = new Mesh(new CylinderGeometry(1.33, 1.33, 0.14, 16), cap);
  lid.position.set(679.1, crown + 0.07, 861);
  lid.name = "wolf-trim";
  lid.castShadow = lid.receiveShadow = true;
  group.add(lid);

  // Entrance doors on the nearest surveyed wall.
  const doors: Matrix4[] = [];
  const turn = Math.sign(signedArea(ring));
  for (const entrance of site.entrances) {
    let best = { dist: Infinity, ox: 0, oz: 1, x: entrance.x, z: entrance.z };
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [u, v] = ring[(i + 1) % ring.length];
      const [dx, dz] = [u - x, v - z];
      const length = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(1, ((entrance.x - x) * dx + (entrance.z - z) * dz) / (length * length)));
      const [px, pz] = [x + dx * t, z + dz * t];
      const dist = Math.hypot(entrance.x - px, entrance.z - pz);
      if (dist < best.dist) best = { dist, ox: (turn * dz) / length, oz: (-turn * dx) / length, x: px, z: pz };
    }
    const y = ground(best.x, best.z);
    const yaw = Math.atan2(best.ox, best.oz);
    const place = (width: number, height: number, depth: number, lift: number, out: number) =>
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(width, height, depth))
        .setPosition(best.x + best.ox * out, y + lift, best.z + best.oz * out);
    doors.push(place(1.95, 2.68, 0.12, 1.36, 0.22));
    const surround = new Mesh(new BoxGeometry(1, 1, 1), limestone);
    surround.applyMatrix4(place(2.7, 3.3, 0.26, 1.65, 0.05));
    surround.castShadow = surround.receiveShadow = true;
    surround.name = "wolf-trim";
    group.add(surround);
  }
  flush();
  const doorMesh = new InstancedMesh(new BoxGeometry(1, 1, 1), doorMat, doors.length);
  doorMesh.name = "wolf-doors";
  doors.forEach((matrix, i) => doorMesh.setMatrixAt(i, matrix));
  group.add(doorMesh);
  return group;
}
