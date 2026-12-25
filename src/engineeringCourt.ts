import { MeshStandardMaterial, type BufferGeometry } from "three";
import { lengthSection, type Elevation, type P2, type P3 } from "./masonry.ts";

// The sunken court on the west side of the Engineering Center. The west photo
// gives the walls, the gap with its white slab, the black picket rails and the
// curved seat wall with its red stone cap. The mapped steps give the route:
// down north from the gap, across a landing, then south into the court.
//
// The survey smooths the court away. The photo puts its floor about 3 m below
// the walk. The plaza steps down too, but less than it really does, because
// the lawn and drive to the west keep their surveyed height.
const plaza = -11.6;
const floor = -13.6;
const rise = (plaza - floor) / 13;
const middle = plaza - 6 * rise;
const under = -14.4;

const wall = { x0: 600, x1: 600.35, north: 200, south: 217.85 };
const gap = { z0: 204.4, z1: 206.6 };
/** The first flight runs north beside the wall, the second one back south. */
const first = { x0: wall.x1, x1: 602.3, top: gap.z0, tread: 0.4 };
const second = { x0: 602.6, x1: 604.6, top: first.top - 5 * first.tread, tread: 0.42 };
const end = second.top + 6 * second.tread;
const edge = { x0: 593.7, pocket: 598.15, south: 222 };

/** The lawn's round seat wall follows the mapped walk around it. */
const seat = { x: 576.3, z: 210.5, radius: 8.8, sweep: 0.74, parts: 12, top: -9.55 };
const seatLine: P2[] = Array.from({ length: seat.parts + 1 }, (_, i) => {
  const a = -seat.sweep + (2 * seat.sweep * i) / seat.parts;
  return [seat.x + seat.radius * Math.cos(a), seat.z + seat.radius * Math.sin(a)];
});

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/**
 * Only corners of the 9 m by 3 m ground triangles move, so the drawn ground
 * and the walking height stay the same surface.
 */
export function gradeEngineering(base: Elevation): Elevation {
  const drop = (x: number, z: number) => {
    const y = base(x, z);
    if ((x === 603 || x === 612) && z >= 180 && z <= 219) return Math.min(0, (z < 195 ? -13 : floor) - y);
    if (x !== 594) return 0;
    // Along this line the bank at the stone base rises to the plaza, then the
    // ground returns to the survey at the west doors and past the south wing.
    const bank = -13.3 + (plaza - 0.05 + 13.3) * smooth((z - 192) / 9);
    return Math.min(0, bank - y) * smooth((z - 171) / 9) * smooth((231 - z) / 12);
  };
  return (x, z) => {
    const y = base(x, z);
    if (x <= 585 || x >= 621 || z <= 168 || z >= 234) return y;
    const a = Math.floor(x / 9) * 9,
      b = Math.floor(z / 3) * 3;
    const u = (x - a) / 9,
      v = (z - b) / 3;
    const far = u + v > 1;
    const corner = far ? drop(a + 9, b + 3) : drop(a, b);
    return (
      y +
      corner +
      (drop(a + 9, b) - corner) * (far ? 1 - v : u) +
      (drop(a, b + 3) - corner) * (far ? 1 - u : v)
    );
  };
}

/** Carries the walker over the plaza paving and both flights. */
export function courtWalk(base: Elevation): Elevation {
  const paved = (x: number, z: number) => {
    if (x < edge.x0 || z < wall.north) return -Infinity;
    if (x <= wall.x1) return z <= wall.south || (x <= edge.pocket && z <= edge.south) ? plaza : -Infinity;
    if (x > second.x1 || z > gap.z1) return -Infinity;
    if (z <= second.top) return middle;
    if (x <= first.x1) return z >= first.top ? plaza : middle + ((plaza - middle) * (z - second.top)) / (first.top - second.top);
    return x >= second.x0 && z <= end ? middle + ((floor - middle) * (z - second.top)) / (end - second.top) : -Infinity;
  };
  return (x, z) => Math.max(base(x, z), paved(x, z));
}

type Block = { x0: number; x1: number; z0: number; z1: number; top: number };
// The wall in front of the windows is lower than in the photo and carries a
// rail instead, because the plaza here sits higher than the real one.
const low = 0.4;
const walls = {
  north: { x0: 594.2, x1: wall.x1, z0: wall.north - 0.3, z1: wall.north, top: plaza + 0.95 },
  landing: { x0: wall.x1, x1: second.x1 + 0.3, z0: wall.north - 0.3, z1: wall.north, top: middle + 0.95 },
  left: { x0: wall.x0, x1: wall.x1, z0: wall.north, z1: gap.z0, top: plaza + 0.95 },
  right: { x0: wall.x0, x1: wall.x1, z0: gap.z1, z1: wall.south, top: plaza + low },
  turn: { x0: wall.x1, x1: second.x0, z0: gap.z1, z1: gap.z1 + 0.3, top: plaza + low },
} satisfies Record<string, Block>;

const corners = (x0: number, z0: number, x1: number, z1: number) => [
  { x: x0, z: z0 },
  { x: x1, z: z0 },
  { x: x1, z: z1 },
  { x: x0, z: z1 },
];

export const courtRails = [
  ...Object.values(walls).map((w) => corners(w.x0, w.z0, w.x1, w.z1)),
  corners(first.x1, second.top, second.x0, gap.z1),
  corners(second.x1, wall.north, second.x1 + 0.3, end),
  ...seatLine.slice(1).map(([x, z], i) => {
    const [a, b] = seatLine[i];
    const out = (px: number, pz: number, d: number) => ({
      x: px + ((px - seat.x) / seat.radius) * d,
      z: pz + ((pz - seat.z) / seat.radius) * d,
    });
    return [out(a, b, -0.2), out(x, z, -0.2), out(x, z, 0.2), out(a, b, 0.2)];
  }),
];

type Kit = {
  add: (geometry: BufferGeometry, material: MeshStandardMaterial, name: string) => unknown;
  box: (m: MeshStandardMaterial, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => void;
  bar: (m: MeshStandardMaterial, a: P3, b: P3, w: number, h?: number) => void;
  /** A board-formed concrete block over a plan outline. */
  mass: (ring: number[][], y0: number, y1: number) => BufferGeometry;
  project: (geometry: BufferGeometry) => BufferGeometry;
  concrete: MeshStandardMaterial;
  metal: MeshStandardMaterial;
};

/** Heights here are world heights. `lift` is how far the parent group is raised. */
export function buildCourt({ add, box, bar, mass, project, concrete, metal }: Kit, lift: number) {
  const paver = new MeshStandardMaterial({ color: 0x9c8172, roughness: 0.96 });
  const slab = new MeshStandardMaterial({ color: 0xd2cabb, roughness: 0.92 });
  const cap = new MeshStandardMaterial({ color: 0xa8654d, roughness: 0.9 });
  const y = (height: number) => height - lift;
  const block = (m: MeshStandardMaterial, x0: number, x1: number, top: number, z0: number, z1: number, base = under) =>
    box(m, x0, x1, y(base), y(top), z0, z1);

  const rail = (a: P3, b: P3, height: number) => {
    const at = (t: number, up: number): P3 => [
      a[0] + (b[0] - a[0]) * t,
      y(a[1] + (b[1] - a[1]) * t + up),
      a[2] + (b[2] - a[2]) * t,
    ];
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    bar(metal, at(0, height), at(1, height), 0.055);
    bar(metal, at(0, 0.09), at(1, 0.09), 0.03);
    const posts = Math.max(1, Math.round(length / 1.6));
    for (let i = 0; i <= posts; i++) bar(metal, at(i / posts, 0), at(i / posts, height), 0.05);
    const pickets = Math.round(length / 0.15);
    for (let i = 1; i < pickets; i++) bar(metal, at(i / pickets, 0.09), at(i / pickets, height), 0.016);
  };

  // Plaza paving, with the white slab that leads to the gap.
  block(paver, edge.x0, wall.x0, plaza, wall.north, wall.south);
  block(paver, edge.x0, edge.pocket, plaza, wall.south, edge.south);
  block(slab, 596.9, first.x1, plaza + 0.015, gap.z0, gap.z1);

  for (const w of Object.values(walls))
    add(mass(corners(w.x0, w.z0, w.x1, w.z1).map(({ x, z }) => [x, z]), y(under), y(w.top)), concrete, "eng-court-wall");

  for (let i = 1; i < 6; i++)
    block(slab, first.x0, first.x1, plaza - i * rise, first.top - i * first.tread, first.top - (i - 1) * first.tread);
  block(slab, first.x0, second.x1, middle, wall.north, second.top);
  for (let i = 1; i < 7; i++)
    block(slab, second.x0, second.x1, middle - i * rise, second.top + (i - 1) * second.tread, second.top + i * second.tread);

  // Side walls slope with the flights and carry the hand rails.
  const curb = 0.25;
  const slope = (points: P2[], x0: number, x1: number) =>
    add(project(lengthSection(points.map(([z, h]): P2 => [z, y(h)]), x0, x1)), concrete, "eng-court-wall");
  slope(
    [
      [second.top, under],
      [gap.z1, under],
      [gap.z1, plaza + curb],
      [first.top, plaza + curb],
      [second.top, middle + curb],
    ],
    first.x1,
    second.x0,
  );
  slope(
    [
      [wall.north, under],
      [end, under],
      [end, floor + curb],
      [second.top, middle + curb],
      [wall.north, middle + curb],
    ],
    second.x1,
    second.x1 + 0.3,
  );
  const inner = (first.x1 + second.x0) / 2,
    outer = second.x1 + 0.15,
    front = (wall.x0 + wall.x1) / 2;
  rail([inner, middle + curb, second.top + 0.05], [inner, plaza + curb, first.top], 0.7);
  rail([inner, plaza + curb, first.top], [inner, plaza + curb, gap.z1], 0.7);
  rail([outer, middle + curb, wall.north + 0.05], [outer, middle + curb, second.top], 0.7);
  rail([outer, middle + curb, second.top], [outer, floor + curb, end - 0.05], 0.7);
  rail([front, plaza + low, gap.z1 + 0.15], [front, plaza + low, wall.south - 0.05], 0.65);
  rail([front, plaza + low, gap.z1 + 0.15], [inner, plaza + low, gap.z1 + 0.15], 0.65);

  courtRails.slice(-seat.parts).forEach((ring, i) => {
    add(mass(ring.map(({ x, z }) => [x, z]), y(-11.4), y(seat.top)), concrete, "eng-court-wall");
    const [a, b] = [seatLine[i], seatLine[i + 1]];
    bar(cap, [a[0], y(seat.top + 0.05), a[1]], [b[0], y(seat.top + 0.05), b[1]], 0.52, 0.1);
    rail([a[0], seat.top + 0.1, a[1]], [b[0], seat.top + 0.1, b[1]], 0.62);
  });
}
