import { BufferGeometry, Color, DoubleSide, Group, InstancedMesh, BoxGeometry, Matrix4, Mesh, MeshStandardMaterial } from "three";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import {
  blockOf,
  crossSection,
  lengthSection,
  masonryKit,
  surface,
  type Elevation,
  type P2,
  type P3,
  type Side,
  type Wall,
} from "./masonry.ts";

type Ring = number[][];

// The six Kittredge halls, laid out from photographs (docs/MAIN_CAMPUS_REFERENCES.md
// and the 2013 project views). They share one section: a low tile gable with a
// raised clerestory gable standing on it. Kittredge Central has the terrace, the
// skybridge and the tower. White slatted bridges with tile roofs join the parts of
// Arnett, Smith and Buckingham. Faces with no photograph repeat the same rhythm.
export const kittredgeCentralId = -12097289;
export const kittredgeWestId = 46938908;
export const andrewsId = 46938896;
export const buckinghamId = 46938897;
export const smithId = 216535335;
export const arnettId = -11964909;
export const ids = new Set([
  kittredgeCentralId,
  kittredgeWestId,
  andrewsId,
  buckinghamId,
  smithId,
  arnettId,
]);

const halls = sites.filter((site) => ids.has(site.id));

function ringOf(ring: Ring) {
  return ring.map(([x, z]) => ({ x, z }));
}

export const rings = halls.map((site) => ringOf(site.ring));

type Look = "dorm" | "stack" | "west" | "glass" | "plain";
/** A clerestory gable standing on the lower roof. */
type Nave = { half: number; ends: [number, number]; eave: number; off?: number; strip?: boolean };
type Mass = {
  x: [number, number];
  z: [number, number];
  /** Direction of the ridge. */
  axis: "x" | "z";
  /** World height of the ground floor. Left out, it is the mean ground around the walls. */
  level?: number;
  eave: number;
  look: Look;
  nave?: Nave;
  /** Metres each roof end runs on into the next mass. Zero is an open gable. */
  joins?: [number, number];
  slope?: number;
  /** The second roof slope has no eave for this many metres, where it runs into a taller part. */
  late?: number;
};

// Heights are above each hall's ground floor. Buckingham measures 6.05 m to the
// gutter and 10.4 m to the clerestory gutter, with both ends of the upper gable
// 5 m in from the lower one.
const dormNave: Nave = { half: 5, ends: [5, 5], eave: 10.4, strip: true };
const dorm = (x: [number, number], z: [number, number], axis: "x" | "z", more: Partial<Mass> = {}): Mass => ({
  x,
  z,
  axis,
  eave: 6.05,
  look: "dorm",
  nave: dormNave,
  ...more,
});

// Kittredge Central stands four storeys of 3.33 m above the west path.
const centralLevel = -6.93;
const centralEave = 13.95;
const terraceTop = 4.4;
const central = (x: [number, number], z: [number, number], axis: "x" | "z", more: Partial<Mass> = {}): Mass => ({
  x,
  z,
  axis,
  level: centralLevel,
  eave: 10.6,
  look: "stack",
  ...more,
});

// Kittredge West: the links hang 2.9 m above the court and carry two glass floors.
const westLevel = -5.85;
const link = { soffit: 2.9, sill: 4.15, eave: 10.3 };
const westMass = (x: [number, number], z: [number, number], axis: "x" | "z", more: Partial<Mass> = {}): Mass => ({
  x,
  z,
  axis,
  level: westLevel,
  eave: link.eave,
  look: "west",
  ...more,
});

const massing = new Map<number, Mass[]>([
  [
    buckinghamId,
    [
      dorm([842.2, 889.4], [653, 673.5], "x"),
      // The lobby is one tall storey with a wide roof and a glass west front.
      dorm([847.3, 869.1], [680, 698.4], "z", { nave: undefined, eave: 4.3, slope: 0.36, look: "plain", joins: [0, 0.01] }),
      dorm([853, 872.65], [698.35, 738.4], "z"),
      dorm([814.8, 844.9], [695.2, 715.4], "x"),
    ],
  ],
  [
    andrewsId,
    [
      dorm([696.6, 735.6], [612.2, 632.4], "x"),
      dorm([738.1, 757.7], [587.3, 613.9], "z"),
      dorm([735.6, 751.4], [613.1, 635.8], "z", { nave: undefined, eave: 7, joins: [0, 0] }),
      dorm([750, 795.1], [620.1, 640.2], "x"),
    ],
  ],
  [
    smithId,
    [
      dorm([709.9, 738.3], [698.3, 719.6], "x"),
      dorm([737.35, 758.4], [721, 760.1], "z"),
      dorm([743, 757], [701.8, 721], "z", { nave: undefined, joins: [0, 5] }),
      dorm([761.2, 780.8], [672, 720.2], "z"),
      dorm([761.5, 779.7], [720, 726.2], "z", { nave: undefined, eave: 5.2, joins: [5, 5] }),
      dorm([765.75, 804.5], [726.1, 747.4], "x"),
      dorm([804.5, 825.4], [729.9, 751.7], "x", { nave: undefined }),
    ],
  ],
  [
    arnettId,
    [
      dorm([846.1, 866.5], [578.3, 625.1], "z"),
      dorm([822.2, 842.2], [551.1, 577.9], "z"),
      dorm([825.5, 839.9], [577.9, 597.7], "z", { nave: undefined, look: "plain", joins: [6, 0] }),
      dorm([787, 819.2], [580, 600.2], "x"),
    ],
  ],
  [
    kittredgeCentralId,
    [
      // North building: a low gabled front, the terrace gables and the long bar.
      central([620.9, 634], [608.7, 617.4], "x", { eave: 7, slope: 0.42, look: "plain", joins: [0, 0.01] }),
      central([628, 641], [617.4, 625.4], "x", { eave: centralEave, joins: [0, 5], slope: 0.55, look: "plain" }),
      central([633.35, 641.2], [625.4, 633.1], "z", { eave: centralEave, joins: [5, 0], slope: 0.55, look: "plain" }),
      central([634, 676], [608.9, 632.9], "x", { eave: 11.4, slope: 0.42, late: 7.2 }),
      central([671.4, 688], [610.6, 635.7], "z"),
      // South building behind the tower.
      central([630.2, 648.7], [652.2, 680], "z", { eave: 11.8, joins: [0.01, 0] }),
      central([637, 684], [647.5, 664.4], "x", { joins: [0, 0] }),
      central([666.3, 683.8], [664.4, 692.3], "z", { joins: [8, 0] }),
      central([625.2, 657.5], [680, 696.6], "x", { eave: 7.2 }),
    ],
  ],
  [
    kittredgeWestId,
    [
      westMass([548, 568.1], [611.5, 627.5], "x"),
      westMass([552.1, 565.75], [627.5, 643.5], "z", { joins: [7, 7], nave: { half: 3.6, ends: [-1, -1], eave: 13.3, strip: true } }),
      westMass([560, 569.85], [631, 640.7], "x", { joins: [0.01, 0] }),
      westMass([544, 566.4], [643.5, 661.9], "z", { nave: { half: 4.4, off: 4.2, ends: [3, 2.2], eave: 15.7 } }),
      westMass([556.8, 566.4], [661.9, 667.5], "z", { look: "glass", joins: [3, 6], nave: { half: 3, off: 0.2, ends: [-3, -6], eave: 13.1, strip: true } }),
      westMass([525.1, 568.2], [667.4, 684], "x"),
      westMass([566.4, 575.6], [643.6, 658.05], "x", { look: "glass", joins: [6, 6] }),
      westMass([575.6, 601.3], [643.6, 658.05], "x", { joins: [0.01, 0.01] }),
      westMass([601.3, 614.9], [641.6, 659], "x", { eave: 10.9 }),
    ],
  ],
]);

const inMass = (mass: Mass, x: number, z: number) =>
  x > mass.x[0] && x < mass.x[1] && z > mass.z[0] && z < mass.z[1];

function signedArea(ring: Ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [u, v] = ring[(i + 1) % ring.length];
    area += x * v - u * z;
  }
  return area / 2;
}

export function createKittredge(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "kittredge-complex";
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
  const finish = (color: number, roughness: number, metalness = 0) =>
    new MeshStandardMaterial({ color, roughness, metalness });
  const glass = finish(0x5b7484, 0.16, 0.3);
  const panel = finish(0x5d757c, 0.3, 0.2);
  const metal = finish(0x1b1d20, 0.55, 0.2);
  const clay = finish(0xa94a36, 0.85);
  const fascia = finish(0xe9e6de, 0.7);
  const white = finish(0xe7e5df, 0.75);
  const soffit = finish(0x8a5f43, 0.85);
  soffit.side = DoubleSide;
  const { add, box, bar, onWall, rail, flush } = masonryKit(group, { glass, metal, trim: limestone, name: "kittredge-parts" });

  /** Tile gable with a pale fascia and a boarded soffit under the overhang. */
  function gable(
    [x0, x1]: [number, number],
    [z0, z1]: [number, number],
    axis: "x" | "z",
    eave: number,
    slope: number,
    joins: [number, number],
    over = 0.8,
    covered: (a: P3) => boolean = () => false,
    late = 0,
  ) {
    const alongX = axis === "x";
    const [a0, a1, b0, b1] = alongX ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
    const mid = (b0 + b1) / 2;
    const first = a0 - (joins[0] || over);
    const end = a1 + (joins[1] || over);
    const low = eave - slope * over;
    const ridge = eave + slope * (mid - b0);
    const at = (a: number, y: number, b: number): P3 => (alongX ? [a, y, b] : [b, y, a]);
    for (const [edge, wall, start] of [
      [b0 - over, b0, first],
      [b1 + over, b1, late ? a0 + late : first],
    ]) {
      const lift = 0.16;
      add(
        surface([[at(start, low + lift, edge), at(end, low + lift, edge), at(end, ridge + lift, mid), at(start, ridge + lift, mid)]], "tile"),
        tile,
        "kittredge-roofs",
      );
      if (start !== first) {
        const [y, b] = [eave + 0.6 * slope + lift, wall - 0.6];
        add(surface([[at(a0, y, b), at(start, y, b), at(start, ridge + lift, mid), at(a0, ridge + lift, mid)]], "tile"), tile, "kittredge-roofs");
      }
      const under = eave - 0.02;
      add(
        surface([[at(start, low - 0.02, edge), at(end, low - 0.02, edge), at(end, under, wall), at(start, under, wall)]], "sandstone"),
        soffit,
        "kittredge-soffits",
      );
      // The gutter stops where another roof takes over.
      const pieces = Math.ceil((end - start) / 0.4);
      let from = -1;
      for (let i = 0; i <= pieces; i++) {
        const open = i < pieces && !covered(at(start + ((i + 0.5) * (end - start)) / pieces, low, edge));
        if (open && from < 0) from = i;
        if (open || from < 0) continue;
        bar(
          fascia,
          at(start + (from * (end - start)) / pieces, low + 0.06, edge),
          at(start + (i * (end - start)) / pieces, low + 0.06, edge),
          0.07,
          0.24,
        );
        // Red ends of the tiles over the pale board.
        bar(
          clay,
          at(start + (from * (end - start)) / pieces, low + 0.25, edge),
          at(start + (i * (end - start)) / pieces, low + 0.25, edge),
          0.18,
          0.15,
        );
        from = -1;
      }
      for (const [a, open, wallAt] of [
        [start, !joins[0] && start === first, a0],
        [end, !joins[1], a1],
      ] as [number, boolean, number][]) {
        if (!open) continue;
        bar(fascia, at(a, low + 0.06, edge), at(a, ridge + 0.06, mid), 0.07, 0.24);
        bar(clay, at(a, low + 0.25, edge), at(a, ridge + 0.25, mid), 0.2, 0.15);
        add(
          surface([[at(a, low - 0.03, edge), at(a, ridge - 0.03, mid), at(wallAt, ridge - 0.03, mid), at(wallAt, low - 0.03, edge)]], "sandstone"),
          soffit,
          "kittredge-soffits",
        );
      }
    }
  }

  /** Stone body with gable ends. */
  function body([x0, x1]: [number, number], [z0, z1]: [number, number], axis: "x" | "z", foot: number, eave: number, slope: number) {
    const [b0, b1] = axis === "x" ? [z0, z1] : [x0, x1];
    const outline: P2[] = [
      [b0, foot],
      [b1, foot],
      [b1, eave],
      [(b0 + b1) / 2, eave + (slope * (b1 - b0)) / 2],
      [b0, eave],
    ];
    add(axis === "x" ? lengthSection(outline, x0, x1) : crossSection(outline, z0, z1), stone, "kittredge-walls");
  }

  /** Dark framed window with one transom and one mullion. */
  function sash(wall: Wall, at: number, y0: number, y1: number, width: number, sill = true) {
    const [a0, a1] = [at - width / 2, at + width / 2];
    wall(metal, a0 - 0.07, a1 + 0.07, y0 - 0.07, y1 + 0.07, 0, 0.04);
    wall(glass, a0, a1, y0, y1, 0.02, 0.06);
    wall(metal, at - 0.04, at + 0.04, y0, y1, 0.03, 0.09);
    if (y1 - y0 > 1.2) wall(metal, a0, a1, y1 - (y1 - y0) * 0.36, y1 - (y1 - y0) * 0.36 + 0.05, 0.03, 0.09);
    if (sill) wall(limestone, a0 - 0.12, a1 + 0.12, y0 - 0.19, y0 - 0.07, 0, 0.12);
  }

  /** Two glass floors with the wide and narrow panes of the West links. */
  function curtain(wall: Wall, a0: number, a1: number, y0: number, y1: number) {
    const middle = (y0 + y1) / 2;
    wall(glass, a0, a1, y0, y1, 0, 0.05);
    wall(panel, a0, a1, middle - 0.95, middle + 0.9, 0.02, 0.07);
    const pairs = Math.max(1, Math.round((a1 - a0) / 1.95));
    const step = (a1 - a0) / pairs;
    for (let i = 0; i <= pairs; i++)
      for (const a of i < pairs ? [a0 + i * step, a0 + (i + 0.34) * step] : [a1]) wall(metal, a - 0.035, a + 0.035, y0, y1, 0.02, 0.13);
    for (const y of [y0 + 0.05, y0 + 0.62, middle - 0.95, middle + 0.9, middle + 1.5, y1 - 0.05])
      wall(metal, a0, a1, y - 0.03, y + 0.03, 0.02, 0.12);
    wall(metal, a0, a1, middle - 0.1, middle + 0.1, 0.02, 0.15);
  }

  /** White bridge between two halls: deep fins over glass under a tile roof. */
  function slatBridge(x: [number, number], z: [number, number], axis: "x" | "z", level: number) {
    const deck = level + 2.75;
    const eave = level + 6;
    box(white, x[0], x[1], deck, deck + 0.95, z[0], z[1]);
    const [ix, iz] = axis === "x" ? [0, 0.3] : [0.3, 0];
    box(glass, x[0] + ix, x[1] - ix, deck + 0.95, eave, z[0] + iz, z[1] - iz);
    gable(x, z, axis, eave, 0.42, [0.01, 0.01], 0.7);
    const [run, across] = axis === "x" ? [x, z] : [z, x];
    const n = Math.max(3, Math.round((run[1] - run[0]) / 0.62));
    for (const side of (axis === "x" ? ["N", "S"] : ["W", "E"]) as Side[]) {
      const wall = onWall(side, side === "N" || side === "W" ? across[0] : across[1]);
      for (let i = 0; i <= n; i++) {
        const at = run[0] + 0.06 + ((run[1] - run[0] - 0.12) * i) / n;
        wall(white, at - 0.05, at + 0.05, deck + 0.95, eave, -0.3, 0);
      }
    }
  }

  const doors: { x: number; y: number; z: number; yaw: number }[] = [];
  for (const site of halls) {
    const ring = site.ring as Ring;
    const area = signedArea(ring);
    for (const entrance of site.entrances) {
      // Neighbouring parts of a hall list the doors between them twice.
      if (doors.some((door) => door.x === entrance.x && door.z === entrance.z)) continue;
      let bestD = Infinity;
      let yaw = 0;
      for (let i = 0; i < ring.length; i++) {
        const [x, z] = ring[i];
        const [xx, zz] = ring[(i + 1) % ring.length];
        const dx = xx - x;
        const dz = zz - z;
        const length = Math.hypot(dx, dz) || 1;
        const t = Math.max(0, Math.min(1, ((entrance.x - x) * dx + (entrance.z - z) * dz) / (length * length)));
        const d = Math.hypot(entrance.x - (x + dx * t), entrance.z - (z + dz * t));
        if (d < bestD) {
          bestD = d;
          const out = area < 0 ? -1 : 1;
          yaw = Math.atan2((out * dz) / length, (-out * dx) / length);
        }
      }
      doors.push({ x: entrance.x, y: ground(entrance.x, entrance.z), z: entrance.z, yaw });
    }
  }

  for (const [id, masses] of massing) {
    const levels = masses.map((mass) => {
      if (mass.level !== undefined) return mass.level;
      const [xs, zs] = [mass.x, mass.z].map(([a, b]) => [a, (a + b) / 2, b]);
      const around = xs.flatMap((x) => zs.map((z) => ground(x, z)));
      return around.reduce((sum, y) => sum + y, 0) / around.length;
    });
    masses.forEach((mass, index) => {
      const level = levels[index];
      const slope = mass.slope ?? 0.48;
      const joins = mass.joins ?? [0, 0];
      const eave = level + mass.eave;
      const [x0, x1] = mass.x;
      const [z0, z1] = mass.z;
      const foot = Math.min(...[x0, x1].flatMap((x) => [z0, z1].map((z) => ground(x, z))), level) - 1.5;
      const isGlass = mass.look === "glass";
      body(mass.x, mass.z, mass.axis, isGlass ? level + link.soffit : foot, eave, slope);
      const over = 0.8;
      gable(mass.x, mass.z, mass.axis, eave, slope, joins, over, ([x, y, z]) =>
        masses.some(
          (other, k) =>
            k !== index &&
            levels[k] + other.eave > y &&
            x > other.x[0] - over + 0.01 && x < other.x[1] + over - 0.01 &&
            z > other.z[0] - over + 0.01 && z < other.z[1] + over - 0.01 &&
            // Two eaves in one line keep their gutters.
            !(other.axis === mass.axis && Math.abs(levels[k] + other.eave - eave) < 0.05 &&
              (mass.axis === "x" ? Math.abs(other.z[0] - mass.z[0]) + Math.abs(other.z[1] - mass.z[1]) : Math.abs(other.x[0] - mass.x[0]) + Math.abs(other.x[1] - mass.x[1])) < 0.1),
        ),
        mass.late,
      );

      const nave = mass.nave;
      if (nave) {
        const alongX = mass.axis === "x";
        const [b0, b1] = alongX ? mass.z : mass.x;
        const [a0, a1] = alongX ? mass.x : mass.z;
        const mid = (b0 + b1) / 2 + (nave.off ?? 0);
        const run: [number, number] = [a0 + nave.ends[0], a1 - nave.ends[1]];
        const across: [number, number] = [mid - nave.half, mid + nave.half];
        const top = level + nave.eave;
        body(alongX ? run : across, alongX ? across : run, mass.axis, eave, top, slope);
        gable(alongX ? run : across, alongX ? across : run, mass.axis, top, slope, [0, 0], 0.7);
        if (nave.strip)
          for (const side of (alongX ? ["N", "S"] : ["W", "E"]) as Side[]) {
            const plane = side === "N" || side === "W" ? across[0] : across[1];
            const wall = onWall(side, plane);
            const drop = side === "N" || side === "W" ? plane - b0 : b1 - plane;
            const low = eave + slope * drop + 0.5;
            const length = run[1] - run[0];
            const [s0, s1] = [run[0] + length * 0.14, run[1] - length * 0.14];
            wall(metal, s0, s1, low - 0.25, top - 0.42, 0, 0.05);
            const n = Math.max(2, Math.round((s1 - s0) / 1.15));
            for (let i = 0; i < n; i++) {
              const a = s0 + ((s1 - s0) * i) / n;
              wall(glass, a + 0.06, a + (s1 - s0) / n - 0.06, low, top - 0.5, 0.03, 0.08);
            }
          }
      }

      // Windows go only on the parts of each wall that no other mass covers.
      for (const side of ["N", "S", "W", "E"] as Side[]) {
        const alongX = side === "N" || side === "S";
        const plane = side === "N" ? z0 : side === "S" ? z1 : side === "W" ? x0 : x1;
        const out = side === "N" || side === "W" ? -0.5 : 0.5;
        const [from, to] = alongX ? mass.x : mass.z;
        const open: [number, number][] = [];
        const steps = Math.ceil((to - from) / 0.25);
        for (let i = 0; i < steps; i++) {
          const a = from + ((i + 0.5) * (to - from)) / steps;
          const hidden = masses.some((other, k) => {
            if (k === index) return false;
            const covers = alongX ? inMass(other, a, plane + out) : inMass(other, plane + out, a);
            return covers && levels[k] + other.eave > eave - 1;
          });
          const last = open[open.length - 1];
          const [s0, s1] = [from + (i * (to - from)) / steps, from + ((i + 1) * (to - from)) / steps];
          if (hidden) continue;
          if (last && s0 - last[1] < 0.01) last[1] = s1;
          else open.push([s0, s1]);
        }
        const wall = onWall(side, plane);
        for (const [a0, a1] of open) {
          const length = a1 - a0;
          const point = (a: number): [number, number] => (alongX ? [a, plane + out] : [plane + out, a]);
          const clear = (a: number, sill: number) =>
            sill > ground(...point(a)) + 0.35 &&
            !masses.some((other, k) => k !== index && inMass(other, ...point(a)) && levels[k] + other.eave + 0.9 > sill);
          const atDoor = (a: number) => {
            const [px, pz] = point(a);
            return doors.some((door) => Math.hypot(door.x - px, door.z - pz) < 1.9);
          };
          if (isGlass) {
            if (length < 2) continue;
            curtain(wall, a0 + 0.05, a1 - 0.05, level + link.sill, eave - 0.45);
            wall(limestone, a0, a1, level + link.soffit - 0.05, level + link.sill, 0, 0.14);
            for (const y of [link.soffit + 0.45]) wall(metal, a0, a1, level + y, level + y + 0.02, 0.13, 0.145);
            continue;
          }
          if (length < 2.6 || mass.look === "plain") continue;
          if (mass.look === "west") {
            const n = Math.max(1, Math.round(length / 3.7));
            const end = length > 11 && length < 18;
            for (let i = 0; i < n; i++)
              for (let floor = 0; floor < 3; floor++) {
                const a = a0 + ((i + 0.5) * length) / n;
                const sill = level + 1.35 + floor * 3.15;
                // The pier in the court corner has no windows.
                if (length < 4.2 || !clear(a, sill) || (floor === 0 && atDoor(a))) continue;
                sash(wall, a, sill, sill + 1.4, end ? 2.1 : i % 3 === 1 ? 1.5 : 1, false);
              }
            continue;
          }
          if (mass.look === "stack") {
            const n = Math.max(1, Math.round(length / 3.5));
            const floors = Math.round((mass.eave - 0.6) / 3.33);
            for (let i = 0; i < n; i++) {
              const a = a0 + ((i + 0.5) * length) / n;
              for (let floor = 0; floor < floors; floor++) {
                const sill = level + 1.65 + floor * 3.33;
                if (!clear(a, sill) || (floor === 0 && atDoor(a))) continue;
                sash(wall, a, sill, sill + 1.82, 1.4);
                // Pale panels join the top two floors into one tall bay.
                if (floor === floors - 2 && floor > 0) wall(limestone, a - 0.72, a + 0.72, sill + 1.89, sill + 3.2, 0, 0.05);
              }
            }
            continue;
          }
          // Buckingham's long face reads three narrow, one wide, two narrow, one wide.
          const n = Math.max(1, Math.round(length / 3.6));
          for (let i = 0; i < n; i++) {
            const a = a0 + ((i + 0.5) * length) / n;
            const wide = n > 5 && i % 3 === 0 && i > 0 && i < n - 1;
            for (const [y0, y1] of [
              [1.5, 3.05],
              [4.45, 5.72],
            ]) {
              if (!clear(a, level + y0) || (y0 < 2 && atDoor(a))) continue;
              sash(wall, a, level + y0, level + y1, wide ? 2.05 : 1.05, false);
            }
          }
        }
      }
    });
    if (id === kittredgeWestId) westCourt();
    if (id === kittredgeCentralId) centralTerrace();
    if (id === buckinghamId) {
      slatBridge([858, 866], [673.5, 680], "z", levels[1]);
      slatBridge([844.9, 853], [695.2, 703.6], "x", levels[3]);
      lobby("W", 847.3, 682.5, 697.6, levels[1], 3.7);
      add(blockOf(847.4, 849.2, levels[1] - 1.5, levels[1] + 9, 680.2, 681.9), stone, "kittredge-walls");
    }
    if (id === smithId) {
      slatBridge([738.3, 743], [710.2, 717.7], "x", levels[2]);
      slatBridge([757, 761.2], [709.3, 715.9], "x", levels[2]);
    }
    if (id === arnettId) {
      slatBridge([839.9, 846.1], [582.5, 589.8], "x", levels[2]);
      slatBridge([819.2, 825.5], [582.3, 589.6], "x", levels[2]);
      lobby("S", 597.7, 827.4, 836.4, levels[2], 5.6);
      add(blockOf(837.6, 839.4, levels[2] + 5, levels[2] + 11, 586, 587.8), stone, "kittredge-walls");
    }
  }

  /** Lobby front in dark framed glass. */
  function lobby(side: Side, plane: number, a0: number, a1: number, level: number, height: number) {
    const wall = onWall(side, plane);
    wall(glass, a0, a1, level, level + height, 0, 0.06);
    const n = Math.round((a1 - a0) / 1.5);
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      wall(metal, a - 0.05, a + 0.05, level, level + height, 0.02, 0.14);
    }
    for (const y of [0.05, 2.5, height - 0.05]) wall(metal, a0, a1, level + y - 0.05, level + y + 0.05, 0.02, 0.13);
  }

  /** Recessed ground floor under the West links. */
  function westCourt() {
    const y = westLevel;
    const top = y + link.soffit;
    // Both links stand over open passages. The stone inside them is in deep shade.
    const shade = stone.clone();
    shade.color.multiplyScalar(0.36);
    const dim = finish(0x4b4640, 0.95);
    for (const [x0, x1, z0, z1] of [
      [557.6, 566.3, 661.9, 663.2],
      [556.9, 566.3, 667.3, 667.4],
      [566.4, 575.6, 646.6, 650.4],
      [566.4, 566.5, 650.4, 657.9],
      [575.5, 575.6, 650.4, 657.9],
    ])
      add(blockOf(x0, x1, y - 1.5, top, z0, z1), shade, "kittredge-walls");
    // Paved floor and dark ceiling of each passage.
    for (const [x0, x1, z0, z1] of [
      [556.9, 566.3, 663.2, 667.3],
      [566.5, 575.5, 650.4, 657.9],
    ]) {
      const floor = Math.max(...[x0, x1].flatMap((x) => [z0, z1].map((z) => ground(x, z)))) + 0.03;
      box(dim, x0, x1, floor - 0.6, floor, z0, z1);
      box(dim, x0, x1, top - 0.08, top - 0.02, z0, z1);
    }
    for (const x of [569.4])
      for (const z of [644.4, 657.2]) add(blockOf(x - 0.45, x + 0.45, y - 1.5, top, z - 0.45, z + 0.45), stone, "kittredge-walls");
    // Upper gable in the corner, with its corner window.
    const [x, z]: [number, number][] = [[559, 567.4], [645.4, 655.4]];
    const eave = y + 14.2;
    body(x, z, "z", y + link.eave, eave, 0.48);
    gable(x, z, "z", eave, 0.48, [0, 0], 0.7);
    onWall("S", z[1])(glass, x[1] - 3.2, x[1], eave - 2.5, eave - 0.5, 0, 0.05);
    onWall("E", x[1])(glass, z[1] - 5, z[1], eave - 2.5, eave - 0.5, 0, 0.05);
    for (const a of [3.2, 1.6, 0]) onWall("S", z[1])(metal, x[1] - a - 0.05, x[1] - a + 0.05, eave - 2.5, eave - 0.5, 0, 0.09);
    for (const a of [5, 3.3, 1.6]) onWall("E", x[1])(metal, z[1] - a - 0.05, z[1] - a + 0.05, eave - 2.5, eave - 0.5, 0, 0.09);
    // Tall lobby window in the bay on the north lawn.
    lobby("E", 569.85, 633, 637.5, y + 0.3, 5.2);
    // Red name board on the corner pier.
    onWall("E", 566.4)(finish(0x7c2622, 0.6), 659.6, 660.7, y + 5.3, y + 5.75, 0, 0.05);
  }

  /** Terrace, stair, skybridge and tower on the west side of Kittredge Central. */
  function centralTerrace() {
    const y = centralLevel;
    const top = y + terraceTop;
    const parapet = top + 0.5;
    // Terrace in front of the two gables. Its south wall holds three small lights.
    add(blockOf(621.3, 628, y - 1.6, parapet, 617.4, 627), stone, "kittredge-walls");
    add(blockOf(628, 633.4, y - 1.6, top, 625.4, 627), stone, "kittredge-walls");
    add(blockOf(631.2, 633.4, y - 1.6, top, 627, 630.4), stone, "kittredge-walls");
    box(limestone, 621.2, 621.7, parapet, parapet + 0.12, 617.4, 627.1);
    box(limestone, 621.2, 631.2, parapet, parapet + 0.12, 626.7, 627.1);
    add(blockOf(628, 631.2, top, parapet, 626.7, 627), stone, "kittredge-walls");
    rail([[621.45, 617.5], [621.45, 626.9], [631.1, 626.9]], parapet, 0.55);
    const light = onWall("S", 627);
    light(limestone, 622.8, 625.6, y + 1.7, y + 3.3, 0, 0.12);
    for (const x of [623.3, 624.2, 625.1]) light(glass, x - 0.31, x + 0.31, y + 1.9, y + 2.95, 0.1, 0.15);

    // Tall paired lights in the low west gable, with small ones under them.
    const front = onWall("W", 620.9);
    for (const z of [610.6, 613.05, 615.5]) {
      front(limestone, z - 0.85, z + 0.85, y + 2.6, y + 6.5, 0, 0.08);
      for (const a of [z - 0.36, z + 0.36]) {
        front(glass, a - 0.28, a + 0.28, y + 3.7, y + 6.3, 0.06, 0.12);
        front(glass, a - 0.28, a + 0.28, y + 1.4, y + 2.5, 0, 0.06);
      }
    }
    // Windows of the two terrace gables, placed from the photograph.
    const stacked = (wall: Wall, a: number, width: number, floors = [8.3, 11.63]) => {
      for (const sill of floors) sash(wall, a, y + sill, y + sill + 1.95, width);
      if (floors.length > 1) wall(limestone, a - width / 2, a + width / 2, y + floors[0] + 2.02, y + floors[1] - 0.1, 0, 0.05);
    };
    const west = onWall("W", 628);
    stacked(west, 623.2, 2.1);
    for (const sill of [8.7, 12]) sash(west, 620, y + sill, y + sill + 1.35, 0.7);
    stacked(onWall("S", 625.4), 630.7, 2.2);
    const inner = onWall("W", 633.35);
    stacked(inner, 628, 1.3);
    stacked(inner, 631.4, 1.4);
    sash(inner, 631.5, top + 0.55, top + 2.35, 1.5);
    for (const [wall, a] of [
      [inner, 628],
      [onWall("S", 625.4), 629.6],
      [onWall("S", 625.4), 631.4],
    ] as [Wall, number][]) {
      wall(metal, a - 0.65, a + 0.65, top, top + 2.4, 0, 0.05);
      wall(glass, a - 0.55, a + 0.55, top + 0.1, top + 2.28, 0.03, 0.08);
    }
    const south = onWall("S", 633.1);
    stacked(south, 638.8, 1.2, [11.63]);

    // The stair starts at the path, turns on the landing and climbs the terrace wall.
    const landing = y + 1.15;
    const tread = finish(0xa8a196, 0.92);
    add(blockOf(621.3, 628.4, y - 1.6, landing, 627, 629.2), stone, "kittredge-walls");
    box(tread, 621.3, 628.4, landing, landing + 0.06, 627, 629.25);
    for (let i = 0; i < 7; i++) box(tread, 626.3, 628.4, y - 1.2, landing - (i * 1.2) / 7, 629.2 + i * 0.4, 629.6 + i * 0.4);
    for (let i = 0; i < 18; i++)
      box(tread, 627.3 + i * 0.22, 631.3, y - 1.2, landing + ((top - landing) * (i + 1)) / 18, 627, 628.7);
    // Sloped cheek walls with limestone caps.
    add(
      lengthSection([[628.7, y - 1.6], [634.6, y - 1.6], [634.6, y + 0.8], [634.1, y + 0.8], [628.7, landing + 1]], 628.4, 628.8),
      stone,
      "kittredge-walls",
    );
    bar(limestone, [628.6, landing + 1.05, 628.7], [628.6, y + 0.85, 634.1], 0.5, 0.12);
    bar(limestone, [628.6, y + 0.85, 634.1], [628.6, y + 0.85, 634.7], 0.5, 0.12);
    add(
      crossSection([[628.4, y - 1.6], [633.3, y - 1.6], [633.3, top + 1], [632.6, top + 1], [628.4, landing + 1]], 628.7, 629.1),
      stone,
      "kittredge-walls",
    );
    bar(limestone, [628.4, landing + 1.05, 628.9], [632.6, top + 1.05, 628.9], 0.5, 0.12);
    // Stone seats stepping down to the path.
    for (let i = 1; i < 3; i++) {
      const seat = landing - i * 0.42;
      add(blockOf(621.3 - i * 0.9, 626.3, y - 1.4, seat - 0.1, 627, 629.2 + i * 1.25), stone, "kittredge-walls");
      box(tread, 621.26 - i * 0.9, 626.3, seat - 0.1, seat, 627, 629.25 + i * 1.25);
    }

    // Skybridge over the court.
    const [x0, x1] = [635.1, 639.6];
    const [z0, z1] = [633, 647.6];
    const bottom = y + 6.96;
    const sill = bottom + 1.2;
    const eave = y + 10.75;
    box(limestone, x0, x1, bottom, sill, z0, z1);
    box(soffit, x0 + 0.1, x1 - 0.1, bottom - 0.06, bottom, z0, z1);
    box(glass, x0 + 0.06, x1 - 0.06, sill, eave, z0, z1);
    gable([x0, x1], [z0, z1], "z", eave, 0.42, [0.01, 0.01], 0.6);
    for (const side of ["W", "E"] as Side[]) {
      const wall = onWall(side, side === "W" ? x0 : x1);
      const n = 7;
      const step = (z1 - z0) / n;
      for (let i = 0; i < n; i++) {
        const a = z0 + i * step;
        wall(panel, a, a + step * 0.3, sill, sill + 1.9, -0.05, 0.02);
        for (const at of [a, a + step * 0.3]) wall(metal, at - 0.05, at + 0.05, sill, eave, -0.05, 0.07);
        wall(metal, a + step * 0.3, a + step, sill + 0.42, sill + 0.5, -0.05, 0.05);
      }
      for (const h of [sill, sill + 1.9]) wall(metal, z0, z1, h - 0.05, h + 0.05, -0.05, 0.05);
      for (let i = 1; i < 10; i++) {
        const a = z0 + (i * (z1 - z0)) / 10;
        wall(metal, a - 0.01, a + 0.01, bottom, sill, 0, 0.006);
      }
      wall(metal, z0, z1, bottom + 0.55, bottom + 0.57, 0, 0.006);
    }

    // Tower at the south end of the bridge, with an open lantern under its roof.
    const [tx, tz]: [number, number][] = [[630.2, 637.2], [646.4, 652.4]];
    const crown = y + 19.6;
    body(tx, tz, "z", y - 1.6, crown, 0.5);
    gable(tx, tz, "z", crown, 0.5, [0, 0], 0.8);
    for (const [side, plane] of [["W", tx[0]], ["E", tx[1]]] as [Side, number][]) {
      const wall = onWall(side, plane);
      wall(glass, 647.2, 651.6, crown - 2.3, crown - 0.3, 0, 0.05);
      for (const z of [647.2, 649.35, 649.55, 651.6]) wall(metal, z - 0.05, z + 0.05, crown - 2.3, crown - 0.3, 0, 0.1);
      wall(limestone, 647.1, 651.7, crown - 2.5, crown - 2.3, 0, 0.1);
      wall(limestone, 647.4, 649.5, crown - 10, crown - 3.5, 0, 0.05);
      for (let i = 1; i < 6; i++) wall(metal, 647.4, 649.5, crown - 10 + i * 1.08, crown - 9.98 + i * 1.08, 0.05, 0.056);
    }
    const west4 = onWall("W", tx[0]);
    sash(west4, 648.4, y + 7.1, y + 9.4, 2);
    // Tall recessed entry at the foot of the tower.
    west4(metal, 647.4, 649.6, y, y + 5.4, 0, 0.04);
    west4(glass, 647.6, 649.4, y + 0.1, y + 5.2, 0.03, 0.07);
    west4(limestone, 647.1, 649.9, y + 5.4, y + 5.8, 0, 0.12);
    const north = onWall("N", tz[0]);
    north(metal, 633.4, 634, crown - 2.6, crown + 0.1, 0, 0.05);
    north(metal, 631.3, 632.5, y, y + 5.4, 0, 0.05);
  }

  const doorMesh = new InstancedMesh(new BoxGeometry(1.35, 2.55, 0.12), doorMat, Math.max(doors.length, 1));
  doorMesh.name = "kittredge-doors";
  doors.forEach((door, i) => {
    doorMesh.setMatrixAt(i, new Matrix4().makeRotationY(door.yaw).setPosition(door.x, door.y + 1.28, door.z));
  });
  doorMesh.count = doors.length;
  group.add(doorMesh);
  flush();
  return group;
}
