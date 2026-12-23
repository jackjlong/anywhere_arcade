import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  SphereGeometry,
  Color,
  SRGBColorSpace,
  Vector3,
} from "three";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type Elevation = (x: number, z: number) => number;
type P2 = [number, number];
type P3 = [number, number, number];
type Side = "N" | "S" | "E" | "W";

export const koelbelId = 136249436;
export const rustandyId = 1000962570;
export const leedsIds = new Set([koelbelId, rustandyId]);

const outline = (id: number) => sites.find((site) => site.id === id)!.ring.map(([x, z]) => ({ x, z }));
export const koelbelRing = outline(koelbelId);
export const rustandyRing = outline(rustandyId);
export const leedsRings = [koelbelRing, rustandyRing];

// Dimensions come from a joint camera solve of nine photographs (see
// docs/MAIN_CAMPUS_REFERENCES.md). The surveyed front width sets the scale and
// heights are measured from the limestone course below the third floor.
// `datum` is that course in world height, matched to the surveyed ground.
const datum = 0.25;
const axisX = 631.92;
const mirror = (x: number) => 2 * axisX - x;

const west = 608.15;
const east = mirror(west);
const southWall = 369.67;
const northWall = 350.24;
const bay = { outer: 617.5, inner: 627.62, peak: 624.41, front: 376, eave: 4.08, crown: 8.76, step: 6.49 };
const recess = { z: 371.5, top: 6.55 };
const eave = 4.09;
const cap = 8.78;
const pitch = 0.68;
const floor = -8.7;
const footing = -15;
const terraceTop = -4.02;

const wing = { west: 610.65, east: 653.45, north: 281, south: 341, ridge: 631.3, crown: 7.4 };
const porch = { west: 605.05, north: 294, south: 301.2 };
const tower = { west: 610.6, east: 653.35, north: 266, south: 280.6, top: 9.6 };

/** The 12 m ground grid predates the Rustandy court and smooths out the drop
 * below the south steps. Both levels are read from the same photo solve. */
export function gradeLeeds(base: Elevation): Elevation {
  const pads = [
    { x0: 653, x1: 662, z0: 266, z1: 281, y: datum + floor - 0.05, ease: 10 },
    { x0: 619, x1: 645, z0: 386, z1: 397, y: datum - 10.1, ease: 7 },
    // The walk up to the arched north-west entrance is lower than the lawn.
    { x0: 574, x1: 606, z0: 328, z1: 350, y: datum + floor - 0.1, ease: 14 },
  ];
  return (x, z) => {
    let y = base(x, z);
    for (const pad of pads) {
      const away = Math.hypot(Math.max(pad.x0 - x, 0, x - pad.x1), Math.max(pad.z0 - z, 0, z - pad.z1));
      if (away >= pad.ease) continue;
      const t = 1 - away / pad.ease;
      y += (pad.y - y) * t * t * (3 - 2 * t);
    }
    return y;
  };
}

function surface(polygons: P3[][], finish: "sandstone" | "tile") {
  const positions = polygons.flatMap((ring) =>
    ring.slice(2).flatMap((point, i) => [...ring[0], ...ring[i + 1], ...point]),
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  projectFinish(geometry, finish);
  return geometry;
}

function extruded(points: P2[], depth: number, holes: P2[][] = []) {
  const path = <T extends Path>(target: T, ring: P2[]) => {
    ring.forEach(([a, b], i) => (i ? target.lineTo(a, b) : target.moveTo(a, b)));
    target.closePath();
    return target;
  };
  const shape = path(new Shape(), points);
  for (const hole of holes) shape.holes.push(path(new Path(), hole));
  return new ExtrudeGeometry(shape, { bevelEnabled: false, depth }).toNonIndexed();
}

/** A solid whose north and south faces have the given x,y outline. */
function crossSection(points: P2[], z0: number, z1: number) {
  const geometry = extruded(points, z1 - z0).translate(0, 0, z0);
  projectFinish(geometry, "sandstone");
  return geometry;
}

const blockOf = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  crossSection(
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    z0,
    z1,
  );

/** Four equal slopes rising from an eave to a flat cap. */
function hip(x0: number, z0: number, x1: number, z1: number, eaveY: number, slope: number, top: number, over = 0.35) {
  const inset = Math.min((top - eaveY) / slope, (x1 - x0) / 2, (z1 - z0) / 2);
  const low = eaveY - slope * over;
  const high = eaveY + slope * inset;
  const a: P3[] = [
    [x0 - over, low, z0 - over],
    [x1 + over, low, z0 - over],
    [x1 + over, low, z1 + over],
    [x0 - over, low, z1 + over],
  ];
  const b: P3[] = [
    [x0 + inset, high, z0 + inset],
    [x1 - inset, high, z0 + inset],
    [x1 - inset, high, z1 - inset],
    [x0 + inset, high, z1 - inset],
  ];
  return a.map((corner, i) => [corner, b[i], b[(i + 1) % 4], a[(i + 1) % 4]]);
}

function lettering(text: string, ink: string, ground: string | null, width: number, spacing: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  if (ground) {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, 128);
  }
  ctx.fillStyle = ink;
  ctx.font = `600 ${ground ? 62 : 88}px ${ground ? "Helvetica, Arial, sans-serif" : "Palatino, Times, serif"}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  [...text].forEach((letter, i) => ctx.fillText(letter, width / 2 + (i - (text.length - 1) / 2) * spacing, 68));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 0.8, transparent: !ground, side: DoubleSide });
}

export function createKoelbel(elevationAt: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "leeds-koelbel";
  group.position.y = datum;
  const ground: Elevation = (x, z) => elevationAt(x, z) - datum;
  const shared = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return (source as Mesh<BufferGeometry, MeshStandardMaterial>).material;
  };
  const stone = shared("sandstone-walls").clone();
  stone.side = DoubleSide;
  // Koelbel's 2007 stone is a cool mauve; the shared campus mix is browner.
  stone.color.setRGB(0.9, 0.93, 1.1);
  // The 1970 wing and Rustandy use a more golden mix than the 2007 front.
  const goldStone = stone.clone();
  goldStone.color.setRGB(0.97, 0.88, 0.82);
  const tile = shared("terracotta-roofs").clone();
  tile.side = DoubleSide;
  tile.color.setRGB(0.74, 0.82, 1.12);
  const limestone = shared("limestone-trim").clone();
  limestone.color.multiply(new Color().setRGB(0.88, 0.96, 1.16));
  const finish = (color: number, roughness: number, metalness = 0) =>
    new MeshStandardMaterial({ color, roughness, metalness });
  const concrete = finish(0xbdb3a3, 0.9);
  const glass = finish(0x31424e, 0.14, 0.45);
  const metal = finish(0x23272c, 0.5, 0.35);
  const gutter = finish(0x33291f, 0.62, 0.2);
  const roofing = finish(0x55565a, 0.95);
  const stucco = finish(0xcfa884, 0.94);
  const lobby = finish(0x7a4335, 0.86);

  const add = (geometry: BufferGeometry, material: MeshStandardMaterial, name = "") => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const boxes = new Map<MeshStandardMaterial, Matrix4[]>();
  const push = (material: MeshStandardMaterial, matrix: Matrix4) => {
    const batch = boxes.get(material);
    if (batch) batch.push(matrix);
    else boxes.set(material, [matrix]);
  };
  const box = (m: MeshStandardMaterial, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    push(
      m,
      new Matrix4()
        .makeScale(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0))
        .setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
    );
  /** A bar between two points: gutters, rakes, rails and dome ribs. */
  const bar = (m: MeshStandardMaterial, a: P3, b: P3, w: number, h = w) => {
    const from = new Vector3(...a);
    const along = new Vector3(...b).sub(from);
    const length = along.length();
    const dir = along.clone().normalize();
    const side = new Vector3(0, 1, 0).cross(dir);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const up = dir.clone().cross(side);
    push(
      m,
      new Matrix4()
        .makeBasis(dir, up, side)
        .scale(new Vector3(length, h, w))
        .setPosition(from.addScaledVector(along, 0.5)),
    );
  };

  // Facade coordinates: `a` runs along the wall and `d` stands out from it.
  const onWall =
    (side: Side, plane: number) =>
    (m: MeshStandardMaterial, a0: number, a1: number, y0: number, y1: number, d0: number, d1: number) => {
      const out = side === "S" || side === "E" ? 1 : -1;
      const p0 = plane + out * d0;
      const p1 = plane + out * d1;
      if (side === "N" || side === "S") box(m, a0, a1, y0, y1, p0, p1);
      else box(m, p0, p1, y0, y1, a0, a1);
    };
  type Wall = ReturnType<typeof onWall>;

  /** Glass set behind a projecting surround, with real mullions. */
  function opening(
    wall: Wall,
    at: number,
    y0: number,
    y1: number,
    width: number,
    {
      trim = 0.26,
      head = trim,
      cols = 2,
      rows = 3,
      frame = limestone,
    }: { trim?: number; head?: number; cols?: number; rows?: number; frame?: MeshStandardMaterial | null } = {},
  ) {
    const a0 = at - width / 2;
    const a1 = at + width / 2;
    wall(glass, a0, a1, y0, y1, 0.01, 0.05);
    for (const a of [a0, a1]) wall(metal, a - 0.035, a + 0.035, y0, y1, 0.02, 0.1);
    for (const y of [y0, y1]) wall(metal, a0, a1, y - 0.035, y + 0.035, 0.02, 0.1);
    for (let i = 1; i < cols; i++) {
      const a = a0 + (width * i) / cols;
      wall(metal, a - 0.02, a + 0.02, y0, y1, 0.02, 0.085);
    }
    for (let i = 1; i < rows; i++) {
      const y = y0 + ((y1 - y0) * i) / rows;
      wall(metal, a0, a1, y - 0.02, y + 0.02, 0.02, 0.08);
    }
    if (!frame) return;
    wall(frame, a0 - trim, a0, y0, y1, 0, 0.16);
    wall(frame, a1, a1 + trim, y0, y1, 0, 0.16);
    wall(frame, a0 - trim, a1 + trim, y1, y1 + head, 0, 0.17);
    wall(frame, a0 - trim - 0.05, a1 + trim + 0.05, y0 - 0.14, y0, 0, 0.21);
  }
  const upper = (wall: Wall, at: number, width = 1.16) =>
    opening(wall, at, 0.14, 2.54, width, { head: 0.58, rows: 4 });
  const middle = (wall: Wall, at: number, width = 1.16) => opening(wall, at, -3.95, -2.2, width);
  /** Two storeys of glass joined by a dark metal spandrel. */
  const paired = (wall: Wall, at: number, y0: number, y1: number, y2: number, y3: number, width: number) => {
    opening(wall, at, y2, y3, width, { rows: 4 });
    opening(wall, at, y0, y1, width, { frame: null });
    wall(metal, at - width / 2, at + width / 2, y1, y2, 0.02, 0.12);
    wall(limestone, at - width / 2 - 0.26, at - width / 2, y0, y2, 0, 0.16);
    wall(limestone, at + width / 2, at + width / 2 + 0.26, y0, y2, 0, 0.16);
  };
  const course = (m: MeshStandardMaterial, line: P2[], y0: number, y1: number, proud: number) =>
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i];
      box(m, Math.min(ax, bx) - proud, Math.max(ax, bx) + proud, y0, y1, Math.min(az, bz) - proud, Math.max(az, bz) + proud);
    });
  const rail = (line: P2[], y: number, height = 0.95) =>
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i];
      for (const h of [0.12, height]) bar(metal, [ax, y + h, az], [bx, y + h, bz], 0.045);
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.24));
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n;
        const z = az + ((bz - az) * k) / n;
        const w = k % 8 ? 0.018 : 0.05;
        box(metal, x - w / 2, x + w / 2, y, y + height, z - w / 2, z + w / 2);
      }
    });

  // ---- 2007 front -----------------------------------------------------------
  const roofs: P3[][] = hip(west, northWall, east, southWall, eave, pitch, cap);
  const front: BufferGeometry[] = [
    blockOf(west, east, footing, eave, northWall, southWall),
    blockOf(bay.inner - 0.5, mirror(bay.inner) + 0.5, footing, recess.top, 362, recess.z),
  ];
  // The block behind keeps the same eave and ends in a stone gable to the north.
  const back = { x: 617.57, z0: 343.9 };
  const shoulder = back.x + (cap - eave) / pitch;
  front.push(
    crossSection(
      [
        [back.x, footing],
        [mirror(back.x), footing],
        [mirror(back.x), eave],
        [mirror(shoulder), cap - 0.05],
        [shoulder, cap - 0.05],
        [back.x, eave],
      ],
      back.z0,
      northWall + 0.4,
    ),
  );
  const both = (visit: (m: (x: number) => number, sign: 1 | -1) => void) => {
    visit((x) => x, 1);
    visit(mirror, -1);
  };

  both((m, sign) => {
    // Each front gable peaks toward the entry, so its inner slope stops short.
    const profile: P2[] = [
      [bay.outer, footing],
      [bay.inner, footing],
      [bay.inner, bay.step],
      [bay.peak, bay.crown],
      [bay.outer, bay.eave],
    ];
    front.push(
      crossSection(
        profile.map(([x, y]) => [m(x), y]),
        recess.z - 3,
        bay.front,
      ),
    );
    const f = bay.front + 0.32;
    const outerLow: P2 = [bay.outer - 0.35, bay.eave - 0.24];
    const innerLow: P2 = [bay.inner + 0.3, bay.step - 0.21];
    const n = 362.7;
    roofs.push(
      [
        [m(outerLow[0]), outerLow[1], f],
        [m(bay.peak), bay.crown + 0.03, f],
        [m(bay.peak), bay.crown + 0.03, n],
        [m(outerLow[0]), outerLow[1], n],
      ],
      [
        [m(innerLow[0]), innerLow[1], f],
        [m(bay.peak), bay.crown + 0.03, f],
        [m(bay.peak), bay.crown + 0.03, n],
        [m(innerLow[0]), innerLow[1], n],
      ],
      [
        [m(back.x - 0.35), eave - 0.24, back.z0 - 0.3],
        [m(shoulder), cap, back.z0 - 0.3],
        [m(shoulder), cap, northWall + 8],
        [m(back.x - 0.35), eave - 0.24, northWall + 8],
      ],
    );
    for (const [low, high] of [
      [outerLow, [bay.peak, bay.crown]],
      [innerLow, [bay.peak, bay.crown]],
    ] as [P2, P2][])
      bar(gutter, [m(low[0]), low[1] - 0.03, f], [m(high[0]), high[1], f], 0.1, 0.24);
    bar(gutter, [m(back.x - 0.35), eave - 0.27, back.z0 - 0.3], [m(shoulder), cap - 0.03, back.z0 - 0.3], 0.1, 0.24);
    bar(gutter, [m(outerLow[0]), outerLow[1] - 0.06, f], [m(outerLow[0]), outerLow[1] - 0.06, southWall + 0.3], 0.16);
    bar(gutter, [m(back.x - 0.35), eave - 0.3, back.z0 - 0.3], [m(back.x - 0.35), eave - 0.3, northWall], 0.16);
    const line = (points: P2[], y: number) =>
      points.slice(1).forEach((b, i) => bar(gutter, [m(points[i][0]), y, points[i][1]], [m(b[0]), y, b[1]], 0.16));
    line(
      [
        [back.x, northWall - 0.35],
        [west - 0.35, northWall - 0.35],
        [west - 0.35, southWall + 0.35],
        [bay.outer - 0.3, southWall + 0.35],
      ],
      eave - 0.3,
    );

    const path: P2[] = [
      [back.x, back.z0],
      [back.x, northWall],
      [west, northWall],
      [west, southWall],
      [bay.outer, southWall],
      [bay.outer, bay.front],
      [bay.inner, bay.front],
      [bay.inner, recess.z],
    ];
    const mapped = path.map(([x, z]) => [m(x), z] as P2);
    course(limestone, mapped, -0.18, 0.02, 0.07);
    course(limestone, mapped.slice(3), -8.5, -8.34, 0.07);

    const south = onWall("S", bay.front);
    const wingSouth = onWall("S", southWall);
    for (const x of [619.75, 622.57, 625.43]) {
      upper(south, m(x), 1.12);
      paired(south, m(x), -7.8, -5.8, -4.64, -2.2, 1.12);
    }
    for (const x of [610.36, 613.19, 616]) {
      upper(wingSouth, m(x));
      middle(wingSouth, m(x));
      opening(wingSouth, m(x), -8.1, -6.4, 1.16);
    }
    const flank = onWall(sign > 0 ? "W" : "E", m(west));
    for (const z of [352.7, 356.15, 364.05, 367.5]) {
      upper(flank, z);
      middle(flank, z);
    }
    paired(flank, 360, -3.95, -1.7, -0.75, 2.54, 1.5);
    const northFace = onWall("N", northWall);
    for (const x of [610.5, 613.3]) upper(northFace, m(x));
    opening(onWall(sign > 0 ? "W" : "E", m(bay.outer)), 372.75, 1.15, 2.72, 1.3, { cols: 2, rows: 2 });
    opening(onWall(sign > 0 ? "W" : "E", m(back.x)), 347.4, 1.45, 2.5, 1.3, { cols: 2, rows: 2 });

    // One-storey terraces. The survey outline includes them, the wings stop short.
    const ta = 601.41;
    const [tz0, tz1] = [351, 369.44];
    front.push(blockOf(Math.min(m(ta), m(west)), Math.max(m(ta), m(west)), footing, terraceTop - 0.66, tz0, tz1));
    box(limestone, m(ta) - sign * 0.06, m(west), terraceTop - 0.66, terraceTop, tz0 - 0.06, tz1 + 0.06);
    box(roofing, m(ta + 0.35), m(west), terraceTop, terraceTop + 0.03, tz0 + 0.3, tz1 - 0.3);
    for (const [x, z] of [
      [ta, tz0],
      [ta, tz1],
      [west, tz1],
    ])
      box(limestone, m(x) - sign * 0.07, m(x + (x === ta ? 1.05 : -0.95)), -12.5, terraceTop - 0.6, z === tz0 ? tz0 - 0.07 : tz1 - 0.9, z === tz0 ? tz0 + 0.9 : tz1 + 0.07);
    rail(
      [
        [m(west), tz1 - 0.35],
        [m(ta + 0.4), tz1 - 0.35],
        [m(ta + 0.4), tz0 + 0.35],
        [m(west), tz0 + 0.35],
      ],
      terraceTop,
    );
    const terraceSouth = onWall("S", tz1);
    const terraceFlank = onWall(sign > 0 ? "W" : "E", m(ta));
    opening(terraceSouth, m(604.95), -7.8, -6.05, 1.9, { cols: 3 });
    opening(onWall("N", tz0), m(604.9), -7.9, -6.1, 1.9, { cols: 3 });
    const flankWindows = [353.2, 356.4, 360.2, 364.2, 367.4];
    for (const z of flankWindows) opening(terraceFlank, z, -7.9, -6.05, 1.2);
    // The ground drops a full storey past the east terrace.
    if (sign < 0) for (const z of flankWindows) opening(terraceFlank, z, -11.3, -9.3, z === 360.2 ? 1.7 : 1.2);

    // Louvred lanterns, gabled north to south.
    const cx = m(616.73);
    const [lz0, lz1] = [357.2, 363];
    box(metal, cx - 1.72, cx + 1.72, 8.6, 9.2, lz0 - 0.07, lz1 + 0.07);
    front.push(
      crossSection(
        [
          [cx - 1.65, 9.1],
          [cx + 1.65, 9.1],
          [cx + 1.65, 10.85],
          [cx, 12.05],
          [cx - 1.65, 10.85],
        ],
        lz0,
        lz1,
      ),
    );
    for (const dx of [-1, 1] as const) {
      roofs.push([
        [cx, 12.3, lz0 - 0.4],
        [cx, 12.3, lz1 + 0.4],
        [cx + dx * 2.02, 10.83, lz1 + 0.4],
        [cx + dx * 2.02, 10.83, lz0 - 0.4],
      ]);
      const wall = onWall(dx < 0 ? "W" : "E", cx + dx * 1.65);
      for (let i = 0; i < 5; i++) {
        const z = lz0 + 0.72 + i * 1.09;
        wall(metal, z - 0.36, z + 0.36, 9.32, 10.62, 0.01, 0.04);
        for (let k = 0; k < 6; k++) wall(gutter, z - 0.36, z + 0.36, 9.4 + k * 0.21, 9.46 + k * 0.21, 0.04, 0.1);
      }
      for (const z of [lz0 - 0.4, lz1 + 0.4]) bar(gutter, [cx, 12.26, z], [cx + dx * 2.02, 10.8, z], 0.08, 0.2);
    }
    for (const side of ["N", "S"] as const) {
      const wall = onWall(side, side === "N" ? lz0 : lz1);
      wall(metal, cx - 1.02, cx + 1.02, 9.32, 10.72, 0.01, 0.04);
      for (let k = 0; k < 6; k++) wall(gutter, cx - 1.02, cx + 1.02, 9.42 + k * 0.22, 9.48 + k * 0.22, 0.04, 0.1);
      for (const dx of [-0.34, 0.34]) wall(metal, cx + dx - 0.05, cx + dx + 0.05, 9.32, 10.72, 0.04, 0.13);
    }
  });

  // Entry recess and the flat roof the dome stands on.
  const crest = recess.z - (cap - recess.top) / pitch;
  roofs.push([
    [bay.inner, recess.top - 0.24, recess.z + 0.35],
    [mirror(bay.inner), recess.top - 0.24, recess.z + 0.35],
    [mirror(bay.inner), cap, crest],
    [bay.inner, cap, crest],
  ]);
  bar(gutter, [bay.inner, recess.top - 0.3, recess.z + 0.35], [mirror(bay.inner), recess.top - 0.3, recess.z + 0.35], 0.16);
  box(roofing, shoulder, mirror(shoulder), cap - 0.1, cap, back.z0 - 0.2, crest);
  box(roofing, west + 6.88, east - 6.88, cap - 0.1, cap - 0.01, 357.1, 362.8);

  const back3 = onWall("S", recess.z);
  for (const x of [628.65, mirror(628.65)]) upper(back3, x, 1.1);
  for (const [side, x] of [
    ["E", bay.inner],
    ["W", mirror(bay.inner)],
  ] as const)
    upper(onWall(side, x), 372.95, 0.95);
  // Arched balcony door.
  const arch = (radius: number, spring: number, base: number): P2[] => [
    [-radius, base],
    [radius, base],
    ...Array.from({ length: 17 }, (_, i): P2 => {
      const t = (Math.PI * i) / 16;
      return [Math.cos(t) * radius, spring + Math.sin(t) * radius];
    }),
  ];
  add(extruded(arch(1.24, 3.42, 0), 0.2, [arch(0.9, 3.42, 0)]).translate(axisX, 0, recess.z), limestone);
  add(extruded(arch(0.9, 3.42, 0), 0.05).translate(axisX, 0, recess.z), glass);
  for (const y of [1.1, 1.75, 2.4, 3.05, 3.55]) back3(metal, axisX - 0.88, axisX + 0.88, y - 0.03, y + 0.03, 0.03, 0.1);
  for (const x of [-0.45, 0, 0.45]) back3(metal, axisX + x - 0.025, axisX + x + 0.025, 0, 3.95, 0.03, 0.1);

  // ---- Portico --------------------------------------------------------------
  const hub = { x: axisX, z: 376.6 };
  const ringPart = (r: number, y0: number, y1: number, open = false) =>
    new CylinderGeometry(r, r, y1 - y0, 48, 1, open, -Math.PI / 2 - 0.14, Math.PI + 0.28).translate(hub.x, (y0 + y1) / 2, hub.z);
  for (const [r, y0, y1] of [
    [4.42, -0.12, 0.02],
    [4.3, -0.52, -0.12],
    [4.38, -0.62, -0.52],
    [4.26, -1.3, -0.62],
    [4.38, -1.5, -1.3],
  ])
    add(ringPart(r, y0, y1), limestone);
  box(limestone, bay.inner, mirror(bay.inner), -1.5, -0.1, recess.z, hub.z + 0.2);
  const name = new Mesh(
    new CylinderGeometry(4.29, 4.29, 0.62, 24, 1, true, -0.42, 0.84).translate(hub.x, -0.96, hub.z),
    lettering("KOELBEL", "#6d6152", null, 768, 104),
  );
  name.renderOrder = 1;
  group.add(name);
  const arc = (r: number, from: number, to: number, n: number): P2[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = from + ((to - from) * i) / n;
      return [hub.x + Math.sin(t) * r, hub.z + Math.cos(t) * r];
    });
  rail(arc(4.05, -1.62, 1.62, 18), 0, 0.72);
  for (const angle of [-92, -30, 30, 92]) {
    const t = (angle * Math.PI) / 180;
    const x = hub.x + Math.sin(t) * 3.78;
    const z = hub.z + Math.cos(t) * 3.78;
    const drum = (r0: number, r1: number, y0: number, y1: number) =>
      add(new CylinderGeometry(r1, r0, y1 - y0, 24).translate(x, (y0 + y1) / 2, z), limestone);
    drum(0.47, 0.42, floor + 0.4, -1.9);
    drum(0.6, 0.6, floor, floor + 0.28);
    drum(0.53, 0.5, floor + 0.28, floor + 0.42);
    drum(0.48, 0.48, -2.02, -1.92);
    drum(0.46, 0.6, -1.9, -1.62);
    drum(0.63, 0.63, -1.62, -1.5);
  }
  // Two-storey lobby glass behind the columns.
  back3(lobby, bay.inner, mirror(bay.inner), floor, -1.5, 0, 0.04);
  for (const x of [bay.inner + 0.25, 630.55, mirror(630.55), mirror(bay.inner) - 0.25])
    back3(limestone, x - 0.2, x + 0.2, floor, -1.5, 0.02, 0.26);
  opening(back3, axisX, -4.6, -2.2, 1.95, { cols: 3, frame: null });
  back3(metal, axisX - 1, axisX + 1, -6.1, -4.6, 0.05, 0.12);
  opening(back3, axisX, floor + 0.05, -6.1, 1.95, { cols: 2, rows: 3, frame: null });
  back3(metal, axisX - 0.05, axisX + 0.05, floor, -6.6, 0.05, 0.14);
  for (const x of [629.15, mirror(629.15)]) {
    opening(back3, x, -4.2, -2.4, 0.75, { trim: 0.18 });
    opening(back3, x, -8.3, -6.6, 0.75, { trim: 0.18 });
  }
  // Landing, steps and the sloped cheeks beside them.
  add(ringPart(4.75, footing, floor), stone);
  add(ringPart(4.8, floor - 0.14, floor), limestone);
  box(concrete, bay.inner, mirror(bay.inner), floor - 0.12, floor, recess.z, hub.z + 0.3);
  const top = hub.z + 4.55;
  const drop = Math.max(0.5, floor - ground(axisX, top + 3.4));
  const count = Math.max(3, Math.round(drop / 0.165));
  const rise = drop / count;
  for (let i = 0; i < count; i++)
    box(concrete, axisX - 2.05, axisX + 2.05, footing, floor - rise * (i + 1), top + i * 0.36, top + (i + 1) * 0.36);
  const foot = top + count * 0.36;
  for (const side of [-1, 1]) {
    const x = axisX + side * 2.42;
    add(
      extruded(
        [
          [-(top - 0.7), footing],
          [-(top - 0.7), floor + 0.32],
          [-(foot + 0.1), floor - drop + 0.42],
          [-(foot + 0.8), floor - drop + 0.42],
          [-(foot + 0.8), footing],
        ],
        0.62,
      )
        .rotateY(Math.PI / 2)
        .translate(x - 0.31, 0, 0),
      stone,
    );
    bar(limestone, [x, floor + 0.36, top - 0.75], [x, floor - drop + 0.46, foot + 0.1], 0.74, 0.12);
    box(limestone, x - 0.37, x + 0.37, floor - drop + 0.4, floor - drop + 0.52, foot + 0.05, foot + 0.85);
  }
  bar(metal, [axisX + 0.5, floor + 0.95, top], [axisX + 0.5, floor - drop + 0.95, foot + 0.1], 0.05);
  for (const t of [0, 0.5, 1]) {
    const z = top + (foot + 0.1 - top) * t;
    box(metal, axisX + 0.475, axisX + 0.525, floor - drop * t - 0.2, floor - drop * t + 0.95, z - 0.025, z + 0.025);
  }

  // ---- Dome -----------------------------------------------------------------
  const dome = { z: 355.7, apothem: 3.55 };
  const octagon = (apothem: number, y0: number, y1: number) => {
    const r = apothem / Math.cos(Math.PI / 8);
    const geometry = new CylinderGeometry(r, r, y1 - y0, 8).toNonIndexed().rotateY(Math.PI / 8);
    geometry.translate(axisX, (y0 + y1) / 2, dome.z).computeVertexNormals();
    return geometry;
  };
  const drum = octagon(dome.apothem, cap - 0.2, 13.1);
  projectFinish(drum, "sandstone");
  front.push(drum);
  add(octagon(dome.apothem + 0.14, cap - 0.2, 9.85), limestone);
  add(octagon(dome.apothem + 0.12, 13.02, 13.3), limestone);
  add(octagon(dome.apothem + 0.26, 13.3, 13.68), limestone);
  add(octagon(dome.apothem + 0.42, 13.68, 13.86), limestone);
  const place = (angle: number, a: number, y: number, d: number, w: number, h: number, t: number) =>
    new Matrix4()
      .makeRotationY(angle)
      .scale(new Vector3(w, h, t))
      .setPosition(
        axisX + Math.sin(angle) * (dome.apothem + d) + Math.cos(angle) * a,
        y,
        dome.z + Math.cos(angle) * (dome.apothem + d) - Math.sin(angle) * a,
      );
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    push(glass, place(angle, 0, 11.1, 0.03, 0.95, 2.1, 0.05));
    for (const a of [-0.62, 0.62]) push(limestone, place(angle, a, 11.2, 0.07, 0.28, 2.6, 0.2));
    push(limestone, place(angle, 0, 12.36, 0.07, 1.5, 0.42, 0.2));
    push(limestone, place(angle, 0, 9.96, 0.1, 1.56, 0.2, 0.26));
    push(metal, place(angle, 0, 11.1, 0.07, 0.05, 2.1, 0.05));
  }
  const shell = new SphereGeometry(3.72, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.06, 1);
  shell.translate(axisX, 13.86, dome.z);
  const plain = shell.toNonIndexed();
  projectFinish(plain, "tile");
  const rib = (angle: number, t: number): P3 => [
    axisX + Math.sin(angle) * Math.cos(t) * 3.8,
    13.86 + Math.sin(t) * 4.02,
    dome.z + Math.cos(angle) * Math.cos(t) * 3.8,
  ];
  for (let i = 0; i < 8; i++)
    for (let k = 0; k < 10; k++) {
      const angle = Math.PI / 8 + (i * Math.PI) / 4;
      bar(metal, rib(angle, (k * Math.PI) / 21), rib(angle, ((k + 1.05) * Math.PI) / 21), 0.3, 0.14);
    }
  add(new CylinderGeometry(0.78, 0.92, 0.3, 16).translate(axisX, 17.9, dome.z), metal);
  add(new CylinderGeometry(0.6, 0.6, 0.16, 16).translate(axisX, 18.1, dome.z), metal);

  // ---- 1970 wing ------------------------------------------------------------
  const old: BufferGeometry[] = [];
  const upperProfile: P2[] = [
    [wing.west, -4.35],
    [wing.east, -4.65],
    [wing.east, -0.9],
    [wing.ridge, wing.crown - 0.06],
    [613.3, 1.75],
    [613.3, 0.9],
    [wing.west, -0.12],
  ];
  const hipEnd = 302;
  old.push(
    crossSection(upperProfile, hipEnd, wing.south),
    blockOf(wing.west, wing.east, -4.35, -0.5, wing.north, hipEnd),
    blockOf(611.8, 652.4, -8.1, -4.3, wing.north, wing.south),
  );
  box(concrete, 611.55, 652.6, footing, -8.1, wing.north, wing.south);
  // Cantilevered upper floor on a concrete band.
  box(concrete, wing.west - 0.12, 612.4, -4.85, -4.32, wing.north, wing.south);
  box(concrete, 651.8, wing.east + 0.12, -5.08, -4.62, wing.north, wing.south);

  const westSlope = (z0: number, z1: number, x0: number, y0: number): P3[] => [
    [x0, y0, z0],
    [wing.ridge, wing.crown, z0],
    [wing.ridge, wing.crown, z1],
    [x0, y0, z1],
  ];
  const low: P2 = [wing.west - 0.4, -0.25];
  const eastLow: P2 = [wing.east + 0.45, -1.06];
  roofs.push(
    [
      [low[0], low[1], wing.north - 0.3],
      [wing.ridge, wing.crown, hipEnd],
      [eastLow[0], eastLow[1], wing.north - 0.3],
    ],
    [
      [low[0], low[1], wing.north - 0.3],
      [low[0], low[1], porch.north],
      [wing.ridge, wing.crown, hipEnd],
    ],
    [
      [eastLow[0], eastLow[1], wing.north - 0.3],
      [wing.ridge, wing.crown, hipEnd],
      [wing.ridge, wing.crown, wing.south + 3],
      [eastLow[0], eastLow[1], wing.south],
    ],
    westSlope(porch.south, wing.south + 3, 612.85, 1.72),
    [
      [low[0], low[1], porch.south],
      [613.35, 1, porch.south],
      [613.35, 1, wing.south],
      [low[0], low[1], wing.south],
    ],
    // The main slope runs unbroken down over the west porch.
    westSlope(porch.north - 0.3, porch.south + 0.3, porch.west - 0.4, -2.95),
  );
  bar(gutter, [low[0], low[1] - 0.06, wing.north - 0.3], [low[0], low[1] - 0.06, porch.north - 0.3], 0.16);
  bar(gutter, [low[0], low[1] - 0.06, porch.south + 0.3], [low[0], low[1] - 0.06, wing.south], 0.16);
  bar(gutter, [612.85, 1.66, porch.south + 0.3], [612.85, 1.66, wing.south], 0.16);
  bar(gutter, [eastLow[0], eastLow[1] - 0.06, wing.north - 0.3], [eastLow[0], eastLow[1] - 0.06, wing.south], 0.16);
  // Clerestory strips above the west eave.
  box(stucco, 613.3, 613.7, 0.6, 1.7, porch.south, wing.south);
  const strip = onWall("W", 613.3);
  for (let z = 303.6; z < wing.south - 1; z += 3.28) strip(glass, z - 0.5, z + 0.5, 1.06, 1.56, 0.01, 0.05);
  box(stucco, 613.4, 619, 0.4, 2, 290.3, 294.2);
  box(gutter, 613, 619, 2, 2.12, 290, 294.4);
  for (const z of [291.3, 293.2]) onWall("W", 613.4)(glass, z - 0.6, z + 0.6, 1.05, 1.7, 0.01, 0.05);
  // Dormers on the field side.
  for (const [z0, z1] of [
    [327.1, 331.3],
    [306.4, 319.4],
    [289.7, 293.8],
  ]) {
    box(stucco, 642.5, 648.4, 0.4, 2.3, z0, z1);
    box(limestone, 642.4, 648.65, 2.3, 2.44, z0 - 0.15, z1 + 0.15);
    const face = onWall("E", 648.4);
    const n = Math.round((z1 - z0) / 2.1);
    for (let i = 0; i < n; i++) {
      const z = z0 + ((i + 0.5) * (z1 - z0)) / n;
      face(glass, z - 0.45, z + 0.45, 1.3, 2.2, 0.01, 0.05);
    }
  }
  // Stone wedges that lift the ridge into two skylights.
  for (const [z, run] of [
    [322.4, 6],
    [299.4, -5.9],
  ]) {
    const peak: P3 = [wing.ridge - 0.2, 10.2, z];
    const tail: P3 = [wing.ridge - 0.2, wing.crown, z + run];
    const heel: P3 = [wing.ridge + 10.5, 3.4, z];
    old.push(
      surface(
        [
          [peak, tail, [wing.ridge - 0.2, wing.crown - 0.6, z]],
          [peak, [wing.ridge - 0.2, wing.crown - 0.6, z], heel],
        ],
        "sandstone",
      ),
    );
    roofs.push([
      [peak[0] - 0.2, peak[1] + 0.08, peak[2] - Math.sign(run) * 0.2],
      [tail[0] - 0.2, tail[1] + 0.08, tail[2]],
      [heel[0], heel[1], heel[2] - Math.sign(run) * 0.2],
    ]);
    bar(gutter, [peak[0] - 0.2, 10.2, z], [tail[0] - 0.2, wing.crown, tail[2]], 0.1, 0.22);
  }

  const westUpper = onWall("W", wing.west);
  const westLower = onWall("W", 611.8);
  const plainWindow = { frame: null, cols: 1, rows: 1 };
  const wide = { frame: null, cols: 3, rows: 1 };
  for (const z of [283.9, 286.85, 290.15, 293]) {
    opening(westUpper, z, -3.7, -1.88, 0.82, plainWindow);
    opening(westLower, z + 0.3, -7.5, -5.92, 0.78, plainWindow);
  }
  for (let z = 305.2; z < wing.south - 2; z += 7.6) {
    opening(westUpper, z, -3.72, -1.95, 3.25, wide);
    box(concrete, wing.west - 0.1, wing.west + 0.05, -3.95, -3.74, z - 1.8, z + 1.8);
  }
  for (let z = 303.2; z < wing.south - 1; z += 3.3) opening(westLower, z, -7.8, -6.15, 0.95, plainWindow);
  const eastUpper = onWall("E", wing.east);
  const eastLower = onWall("E", 652.4);
  for (let i = 0; i < 18; i++) {
    const z = 283.7 + i * 3.18;
    opening(eastUpper, z, -4.1, -2.1, 0.76, plainWindow);
    if (i % 3 === 2) opening(eastLower, z, -7.4, -5.45, 3.4, wide);
    else opening(eastLower, z, -7.1, -5.4, 0.7, plainWindow);
  }
  for (let z = 300; z < wing.south; z += 6.36) onWall("E", 652.6)(glass, z - 0.4, z + 0.4, -10.9, -8.9, 0.01, 0.05);

  // West entry: a stone hood on a chamfered concrete beam and two posts.
  old.push(blockOf(porch.west, wing.west + 0.2, -4.05, -3.05, porch.north, porch.south));
  add(
    crossSection(
      [
        [porch.west - 0.06, -4.05],
        [porch.west - 0.06, -4.5],
        [porch.west + 1.1, -5.3],
        [612.4, -5.3],
        [612.4, -4.05],
      ],
      porch.north - 0.06,
      porch.south + 0.06,
    ),
    concrete,
  );
  bar(gutter, [porch.west - 0.4, -3.01, porch.north - 0.3], [porch.west - 0.4, -3.01, porch.south + 0.3], 0.16);
  for (const [z, w] of [
    [porch.north + 0.27, 0.52],
    [porch.south - 0.35, 0.7],
  ])
    box(concrete, porch.west + 0.5, porch.west + 1.15, footing, -5.2, z - w / 2, z + w / 2);
  box(concrete, porch.west - 0.4, 612, footing, floor + 0.02, porch.north - 0.6, porch.south + 0.6);
  const doors = onWall("W", 611.72);
  doors(metal, porch.north + 0.2, porch.south - 0.2, floor, -5.3, 0, 0.03);
  for (let i = 0; i < 4; i++) {
    const z = 295.95 + i * 1.12;
    opening(doors, z + 0.4, floor + 0.1, -6.35, 0.94, { frame: null, cols: 1, rows: 2 });
  }
  const plaque = new Mesh(new BoxGeometry(0.04, 0.3, 1.1), lettering("Leeds School of Business", "#f4ece2", "#9b2f27", 1024, 38));
  plaque.position.set(porch.west - 0.09, -4.28, 297.5);
  group.add(plaque);

  // Two-storey link and the arched northwest entrance.
  old.push(blockOf(615.4, back.x + 0.3, footing, -0.32, 340, northWall));
  roofs.push([
    [615, -0.55, 339.8],
    [back.x, 1.3, 339.8],
    [back.x, 1.3, northWall],
    [615, -0.55, northWall],
  ]);
  bar(gutter, [615, -0.6, 339.8], [615, -0.6, northWall], 0.16);
  for (const [y0, y1] of [
    [-4.05, -2.05],
    [-8.2, -6.3],
  ])
    opening(onWall("W", 615.4), 341.7, y0, y1, 2.6, { cols: 4 });
  const hood = { z0: 343.55, low: -5.12, high: -0.55 };
  const portal: P2[] = arch(1.42, -5.3, -5.31)
    .slice(2)
    .reverse()
    .map(([a, y]) => [a - 347.15, y]);
  // Beams rest on the columns, so the opening is wider below the arch.
  const porchWall = extruded(
    [
      [-northWall, floor],
      [-348.95, floor],
      [-348.95, -5.3],
      ...portal,
      [-345.35, -5.3],
      [-345.35, floor],
      [-hood.z0, floor],
      [-hood.z0, hood.low],
      [-northWall, hood.high],
    ],
    0.55,
  )
    .rotateY(Math.PI / 2)
    .translate(west, 0, 0);
  projectFinish(porchWall, "sandstone");
  front.push(porchWall);
  add(
    extruded([...arch(1.78, -5.3, -5.3).slice(2), ...arch(1.4, -5.3, -5.3).slice(2).reverse()], 0.16).rotateY(Math.PI / 2).translate(west - 0.12, 0, 347.15),
    limestone,
  );
  box(limestone, west - 0.08, west + 0.62, -5.62, -5.3, 344.4, 345.95);
  box(limestone, west - 0.08, west + 0.62, -5.62, -5.3, 348.35, 349.85);
  for (const z of [345.65, 348.65])
    add(new CylinderGeometry(0.29, 0.33, 3.1, 18).translate(west + 0.27, floor + 1.55, z), limestone);
  box(concrete, west - 0.6, 615.4, footing, floor + 0.02, hood.z0, northWall);
  roofs.push([
    [west - 0.35, hood.low - 0.15, hood.z0 - 0.35],
    [615.4, hood.low - 0.15, hood.z0 - 0.35],
    [615.4, hood.high + 0.12, northWall],
    [west - 0.35, hood.high + 0.12, northWall],
  ]);
  bar(gutter, [west - 0.33, hood.low - 0.2, hood.z0 - 0.35], [west - 0.33, hood.high + 0.06, northWall], 0.1, 0.24);
  front.push(blockOf(west + 0.5, 610.2, floor, hood.low, hood.z0, hood.z0 + 0.4));
  for (const z of [345.2, 347.1, 349]) opening(onWall("W", 615.38), z, floor + 0.1, -5.9, 1.1, { cols: 2, rows: 4 });

  // Service link on the east, between the front block and the wing.
  old.push(blockOf(mirror(back.x) - 0.3, wing.east, footing, 1.58, 340.5, northWall));
  roofs.push([
    [wing.east + 0.4, 1.32, 340.2],
    [mirror(back.x), 6.4, 340.2],
    [mirror(back.x), 6.4, northWall],
    [wing.east + 0.4, 1.32, northWall],
  ]);
  bar(gutter, [wing.east + 0.4, 1.26, 340.2], [wing.east + 0.4, 1.26, northWall], 0.16);
  for (const [y0, y1] of [
    [-1.95, 0.05],
    [-6, -3.9],
  ]) {
    opening(eastUpper, 348.7, y0, y1, 1.15);
    opening(eastUpper, 343, y0, y1, 2.8, { cols: 4 });
  }
  eastUpper(metal, 341.6, 344.5, -10.9, -8.2, 0.01, 0.07);
  opening(eastUpper, 348.7, -10.7, -8.4, 1.05, { cols: 1, rows: 1 });

  // ---- Rustandy -------------------------------------------------------------
  old.push(
    blockOf(tower.west, tower.east, footing, tower.top, tower.north, tower.south),
    // Low connection behind the hipped roof.
    blockOf(624, 641, -4, 4.4, tower.south, 291),
    // Bridge to Engineering over the east walk.
    blockOf(638.6, tower.east, -0.6, 7.8, 243.6, tower.north),
    // Third floor of the west link.
    blockOf(617.4, 638.6, 1.2, 5.2, 247, tower.north),
  );
  const parapet = (x0: number, x1: number, y: number, z0: number, z1: number) => {
    box(gutter, x0 - 0.08, x1 + 0.08, y, y + 0.2, z0 - 0.08, z1 + 0.08);
    box(roofing, x0 + 0.3, x1 - 0.3, y + 0.2, y + 0.22, z0 + 0.3, z1 - 0.3);
  };
  parapet(tower.west, tower.east, tower.top, tower.north, tower.south);
  parapet(624, 641, 4.4, tower.south, 291);
  parapet(638.6, tower.east, 7.8, 243.6, tower.north);
  parapet(617.4, 638.6, 5.2, 247, tower.north);
  const nameplate = lettering("RUSTANDY", "#2b2723", "#d6ccba", 1024, 84);
  for (const side of ["W", "E"] as const) {
    const wall = onWall(side, side === "W" ? tower.west : tower.east);
    // The same five lights face the lawn and the field, so work from the south edge.
    const z = (offset: number) => tower.south - offset;
    wall(limestone, z(12.95), z(1.7), 4.62, 5.25, 0, 0.3);
    wall(limestone, z(12.95), z(1.7), -5.75, -4.1, 0, 0.26);
    const lights: P2[] = [
      [2.02, 3.55],
      [4.45, 6],
      [6.28, 7.93],
      [8.2, 9.85],
      [10.72, 12.35],
    ];
    const edges = [1.7, ...lights.flat(), 12.95];
    for (let i = 0; i < edges.length; i += 2) wall(limestone, z(edges[i + 1]), z(edges[i]), floor, 4.62, 0, 0.3);
    for (const [a, b] of lights) {
      opening(wall, z((a + b) / 2), -3.2, 4.62, b - a, { frame: null, cols: 2, rows: 5 });
      wall(metal, z(b), z(a), -4.1, -3.2, 0.02, 0.1);
      wall(metal, z(b), z(a), 3.6, 4.62, 0.05, 0.12);
    }
    for (const [a, b] of [lights[0], lights[4]])
      opening(wall, z((a + b) / 2), floor + 0.15, -4.55, b - a, { frame: null, cols: 2, rows: 3 });
    wall(limestone, z(10.72), z(3.55), floor, -5.75, 0, 0.2);
    wall(metal, z(9.95), z(4.4), floor, -5.95, 0.2, 0.24);
    for (let i = 0; i < 5; i++)
      opening((m, a0, a1, y0, y1, d0, d1) => wall(m, a0, a1, y0, y1, d0 + 0.22, d1 + 0.22), z(4.95 + i * 1.11), floor + 0.05, -6.1, 1, {
        frame: null,
        cols: 1,
        rows: 2,
      });
    wall(metal, z(10.2), z(4.15), -5.98, -5.82, 0, 0.75);
    const out = side === "E" ? 1 : -1;
    const plate = new Mesh(new BoxGeometry(5.2, 0.65, 0.03), nameplate);
    plate.position.set((side === "W" ? tower.west : tower.east) + out * 0.28, -4.95, z(7.1));
    plate.rotation.y = (out * Math.PI) / 2;
    group.add(plate);
  }
  const bridgeFace = onWall("E", tower.east);
  box(concrete, 638.5, tower.east + 0.08, -1.5, -0.6, 243.5, tower.north);
  for (let i = 0; i < 7; i++) opening(bridgeFace, 247.8 + i * 2.88, -0.6, 6, 1.15, { trim: 0.2, cols: 1, rows: 5 });
  box(glass, 639, 650.6, footing, -1.5, 256.5, tower.north);
  for (let z = 257; z < tower.north; z += 1.5) box(metal, 650.6, 650.72, footing, -1.5, z - 0.05, z + 0.05);
  // West link: small windows over a dark glazed floor and a concrete band.
  const link = onWall("W", 617.4);
  box(glass, 617.6, 638.6, -3, 1.2, 247, tower.north);
  box(concrete, 617.1, 638.6, -3.9, -3, 247, tower.north);
  box(glass, 618.6, 638.6, footing, -3.9, 247, tower.north);
  for (let z = 247.6; z < tower.north; z += 0.95) link(metal, z - 0.04, z + 0.04, -3, 1.2, -0.2, 0.08);
  for (const y of [-2.2, 0.4]) link(metal, 247, tower.north, y - 0.04, y + 0.04, -0.2, 0.06);
  for (let z = 249; z < tower.north; z += 3.1) {
    opening(link, z, 2, 3.7, 1, { frame: null, cols: 1, rows: 1 });
    box(concrete, 617.3, 617.9, footing, -3.9, z + 1.2, z + 1.8);
  }

  for (const geometry of front) add(geometry, stone, "koelbel-walls");
  for (const geometry of old) add(geometry, goldStone, "rustandy-walls");
  add(surface(roofs, "tile"), tile, "koelbel-roof");
  add(plain, tile, "koelbel-roof");
  const cube = new BoxGeometry(1, 1, 1);
  for (const [material, matrices] of boxes) {
    const mesh = new InstancedMesh(cube, material, matrices.length);
    mesh.name = "leeds-parts";
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return { group };
}
