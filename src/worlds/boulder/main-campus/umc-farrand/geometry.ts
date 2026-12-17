import { toLocal } from "./frame.ts";
import { site } from "./site.ts";

export type MaterialName =
  | "sandstone"
  | "sandstone-course"
  | "roof-tile"
  | "glass"
  | "door"
  | "grass"
  | "grass-stripe"
  | "asphalt"
  | "concrete"
  | "trunk"
  | "canopy"
  | "metal";

export type DrawMesh = {
  name: string;
  material: MaterialName;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
};

export type DrawInstances = {
  name: string;
  material: MaterialName;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  matrices: Float32Array;
};

type Vec = { x: number; y: number; z: number };
type RingPoint = { x: number; z: number; groundY?: number };

const FLOOR_H = site.umc.height / site.umc.levels;
const WINDOW_W = 1.22;
const WINDOW_PITCH = 2.45;
const WINDOW_H = 1.32;
const SILL = 0.82;
const DOOR_W = 1.75;
const DOOR_H = 2.5;

class Solid {
  private pos: number[] = [];
  private nor: number[] = [];
  private idx: number[] = [];

  quad(p0: Vec, p1: Vec, p2: Vec, p3: Vec): void {
    const n = normal(sub(p1, p0), sub(p3, p0));
    const base = this.pos.length / 3;
    for (const p of [p0, p1, p2, p3]) {
      this.pos.push(p.x, p.y, p.z);
      this.nor.push(n.x, n.y, n.z);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  box(origin: Vec, ax: Vec, ay: Vec, az: Vec): void {
    const corner = (ix: number, iy: number, iz: number): Vec => ({
      x: origin.x + ax.x * ix + ay.x * iy + az.x * iz,
      y: origin.y + ax.y * ix + ay.y * iy + az.y * iz,
      z: origin.z + ax.z * ix + ay.z * iy + az.z * iz,
    });
    const c = [0, 1].flatMap((iz) => [0, 1].flatMap((iy) => [0, 1].map((ix) => corner(ix, iy, iz))));
    // c index: ix + 2*iy + 4*iz. Winding is counter-clockwise from outside the box.
    const face = (a: number, b: number, c3: number, d: number) => this.quad(c[a], c[b], c[c3], c[d]);
    face(0, 2, 3, 1);
    face(4, 5, 7, 6);
    face(0, 1, 5, 4);
    face(2, 6, 7, 3);
    face(0, 4, 6, 2);
    face(1, 3, 7, 5);
  }

  finish(name: string, material: MaterialName): DrawMesh {
    return {
      name,
      material,
      positions: Float32Array.from(this.pos),
      normals: Float32Array.from(this.nor),
      indices: Uint32Array.from(this.idx),
    };
  }
}

function sub(a: Vec, b: Vec): Vec {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross(a: Vec, b: Vec): Vec {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normal(a: Vec, b: Vec): Vec {
  const c = cross(a, b);
  const len = Math.hypot(c.x, c.y, c.z) || 1;
  return { x: c.x / len, y: c.y / len, z: c.z / len };
}

function scale(v: Vec, s: number): Vec {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

function add(a: Vec, b: Vec): Vec {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function unit2(x: number, z: number): { x: number; z: number; len: number } {
  const len = Math.hypot(x, z);
  if (len < 1e-6) return { x: 1, z: 0, len: 0 };
  return { x: x / len, z: z / len, len };
}

function signedArea(ring: readonly RingPoint[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    a += p.x * q.z - q.x * p.z;
  }
  return a * 0.5;
}

function triangulate(ring: readonly RingPoint[]): number[] {
  const idx = ring.map((_, i) => i);
  const tris: number[] = [];
  let guard = 0;
  const cross2 = (i0: number, i1: number, i2: number) => {
    const a = ring[i0];
    const b = ring[i1];
    const c = ring[i2];
    return (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
  };
  const inside = (p: RingPoint, i0: number, i1: number, i2: number) => {
    const a = ring[i0];
    const b = ring[i1];
    const c = ring[i2];
    const c0 = (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
    const c1 = (c.x - b.x) * (p.z - b.z) - (c.z - b.z) * (p.x - b.x);
    const c2 = (a.x - c.x) * (p.z - c.z) - (a.z - c.z) * (p.x - c.x);
    return c0 > 1e-8 && c1 > 1e-8 && c2 > 1e-8;
  };
  while (idx.length > 3) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const i0 = idx[(i + idx.length - 1) % idx.length];
      const i1 = idx[i];
      const i2 = idx[(i + 1) % idx.length];
      if (cross2(i0, i1, i2) < -1e-7) continue;
      let blocked = false;
      for (const j of idx) {
        if (j === i0 || j === i1 || j === i2) continue;
        if (inside(ring[j], i0, i1, i2)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      tris.push(i0, i1, i2);
      idx.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped || ++guard > ring.length * ring.length) {
      throw new Error(`Could not triangulate a ${ring.length}-point ring`);
    }
  }
  tris.push(idx[0], idx[1], idx[2]);
  return tris;
}

function polygonMesh(
  name: string,
  material: MaterialName,
  ring: readonly RingPoint[],
  yAt: (p: RingPoint) => number,
): DrawMesh {
  const tris = triangulate(ring);
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const acc = ring.map(() => ({ x: 0, y: 0, z: 0 }));
  for (let t = 0; t < tris.length; t += 3) {
    const ia = tris[t];
    const ib = tris[t + 1];
    const ic = tris[t + 2];
    const a = { x: ring[ia].x, y: yAt(ring[ia]), z: ring[ia].z };
    const b = { x: ring[ic].x, y: yAt(ring[ic]), z: ring[ic].z };
    const c = { x: ring[ib].x, y: yAt(ring[ib]), z: ring[ib].z };
    const n = normal(sub(b, a), sub(c, a));
    for (const [i, v] of [
      [ia, n],
      [ib, n],
      [ic, n],
    ] as const) {
      acc[i].x += v.x;
      acc[i].y += v.y;
      acc[i].z += v.z;
    }
  }
  ring.forEach((p, i) => {
    const n = acc[i];
    const len = Math.hypot(n.x, n.y, n.z) || 1;
    pos.push(p.x, yAt(p), p.z);
    nor.push(n.x / len, n.y / len, n.z / len);
  });
  for (let t = 0; t < tris.length; t += 3) idx.push(tris[t], tris[t + 2], tris[t + 1]);
  return {
    name,
    material,
    positions: Float32Array.from(pos),
    normals: Float32Array.from(nor),
    indices: Uint32Array.from(idx),
  };
}

function unitBox(): { positions: Float32Array; normals: Float32Array; indices: Uint32Array } {
  const solid = new Solid();
  solid.box({ x: -0.5, y: -0.5, z: -0.5 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 });
  const mesh = solid.finish("unit-box", "sandstone");
  return { positions: mesh.positions, normals: mesh.normals, indices: mesh.indices };
}

function cylinder(sides: number): { positions: Float32Array; normals: Float32Array; indices: Uint32Array } {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const x0 = Math.cos(a0);
    const z0 = Math.sin(a0);
    const x1 = Math.cos(a1);
    const z1 = Math.sin(a1);
    const base = pos.length / 3;
    pos.push(x0, 0, z0, x1, 0, z1, x1, 1, z1, x0, 1, z0);
    const nx = Math.cos((a0 + a1) / 2);
    const nz = Math.sin((a0 + a1) / 2);
    for (let k = 0; k < 4; k++) nor.push(nx, 0, nz);
    idx.push(base, base + 3, base + 2, base, base + 2, base + 1);
  }
  return { positions: Float32Array.from(pos), normals: Float32Array.from(nor), indices: Uint32Array.from(idx) };
}

function uvSphere(stacks: number, slices: number): { positions: Float32Array; normals: Float32Array; indices: Uint32Array } {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let iy = 0; iy <= stacks; iy++) {
    const phi = (iy / stacks) * Math.PI;
    for (let ix = 0; ix <= slices; ix++) {
      const theta = (ix / slices) * Math.PI * 2;
      const x = Math.sin(phi) * Math.cos(theta);
      const y = Math.cos(phi);
      const z = Math.sin(phi) * Math.sin(theta);
      pos.push(x, y, z);
      nor.push(x, y, z);
    }
  }
  for (let iy = 0; iy < stacks; iy++) {
    for (let ix = 0; ix < slices; ix++) {
      const a = iy * (slices + 1) + ix;
      const b = a + slices + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { positions: Float32Array.from(pos), normals: Float32Array.from(nor), indices: Uint32Array.from(idx) };
}

function matrix(ax: Vec, ay: Vec, az: Vec, p: Vec): number[] {
  return [ax.x, ax.y, ax.z, 0, ay.x, ay.y, ay.z, 0, az.x, az.y, az.z, 0, p.x, p.y, p.z, 1];
}

function edgeFrame(a: RingPoint, b: RingPoint): { dir: Vec; out: Vec; len: number } | null {
  const dir = unit2(b.x - a.x, b.z - a.z);
  if (dir.len < 0.4) return null;
  // Outward for a counter-clockwise ring in x-east, z-south.
  return {
    dir: { x: dir.x, y: 0, z: dir.z },
    out: { x: dir.z, y: 0, z: -dir.x },
    len: dir.len,
  };
}

function windowMatrix(
  a: RingPoint,
  along: Vec,
  out: Vec,
  dist: number,
  floor: number,
  baseY: number,
): number[] {
  const center = add(
    { x: a.x, y: baseY + floor * FLOOR_H + SILL + WINDOW_H / 2, z: a.z },
    add(scale(along, dist), scale(out, 0.05)),
  );
  return matrix(scale(along, WINDOW_W), { x: 0, y: WINDOW_H, z: 0 }, scale(out, 0.08), center);
}

function doorsFor(ring: readonly RingPoint[]): Map<number, number[]> {
  const byEdge = new Map<number, number[]>();
  for (const entrance of site.umc.entrances) {
    let best = { dist: 1e9, edge: -1, along: 0, len: 0 };
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len2 = dx * dx + dz * dz;
      if (len2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((entrance.x - a.x) * dx + (entrance.z - a.z) * dz) / len2));
      const dist = Math.hypot(entrance.x - (a.x + dx * t), entrance.z - (a.z + dz * t));
      if (dist < best.dist) best = { dist, edge: i, along: t * Math.sqrt(len2), len: Math.sqrt(len2) };
    }
    if (best.edge < 0 || best.dist > 8 || best.len < DOOR_W + 0.8) continue;
    const along = Math.min(best.len - DOOR_W / 2 - 0.25, Math.max(DOOR_W / 2 + 0.25, best.along));
    const list = byEdge.get(best.edge) ?? [];
    if (list.some((placed) => Math.abs(placed - along) < DOOR_W)) continue;
    list.push(along);
    byEdge.set(best.edge, list);
  }
  return byEdge;
}

function appendRibbon(solid: Solid, points: readonly { x: number; z: number; y: number }[], width: number): void {
  const clean = points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z) > 0.35);
  if (clean.length < 2) return;
  const half = width / 2;
  const left: Vec[] = [];
  const right: Vec[] = [];
  for (let i = 0; i < clean.length; i++) {
    const prev = clean[Math.max(0, i - 1)];
    const next = clean[Math.min(clean.length - 1, i + 1)];
    const dir = unit2(next.x - prev.x, next.z - prev.z);
    let lx = -dir.z;
    let lz = dir.x;
    if (i > 0 && i < clean.length - 1) {
      const d0 = unit2(clean[i].x - clean[i - 1].x, clean[i].z - clean[i - 1].z);
      const d1 = unit2(clean[i + 1].x - clean[i].x, clean[i + 1].z - clean[i].z);
      const n0x = -d0.z;
      const n0z = d0.x;
      const n1x = -d1.z;
      const n1z = d1.x;
      lx = n0x + n1x;
      lz = n0z + n1z;
      const llen = Math.hypot(lx, lz) || 1;
      lx /= llen;
      lz /= llen;
      const pinch = Math.min(2, 1 / Math.max(0.35, lx * n0x + lz * n0z));
      lx *= pinch;
      lz *= pinch;
    }
    const p = clean[i];
    left.push({ x: p.x + lx * half, y: p.y, z: p.z + lz * half });
    right.push({ x: p.x - lx * half, y: p.y, z: p.z - lz * half });
  }
  for (let i = 0; i < clean.length - 1; i++) {
    const lift = (p: Vec): Vec => ({ x: p.x, y: p.y + 0.02, z: p.z });
    // left -> right -> next right is clockwise from above, so go left -> next left -> next right -> right.
    solid.quad(lift(left[i]), lift(left[i + 1]), lift(right[i + 1]), lift(right[i]));
  }
}

export type BuiltWorld = {
  meshes: DrawMesh[];
  instances: DrawInstances[];
  stats: {
    windows: number;
    doors: number;
    trees: number;
    racks: number;
    roadSegments: number;
    triangles: number;
  };
};

export function buildUmcFarrand(): BuiltWorld {
  const ring = site.umc.ring;
  if (signedArea(ring) <= 0) throw new Error("UMC ring is not counter-clockwise");
  const baseY = site.umc.baseY;
  const roofY = baseY + site.umc.height;
  const walls = new Solid();
  const courses = new Solid();
  const doors = doorsFor(ring);
  const windowMatrices: number[] = [];
  const doorMatrices: number[] = [];

  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const frame = edgeFrame(a, b);
    if (!frame) continue;
    const aGround = Math.min(a.groundY ?? baseY, baseY) - 0.04;
    const bGround = Math.min(b.groundY ?? baseY, baseY) - 0.04;
    walls.quad(
      { x: a.x, y: aGround, z: a.z },
      { x: a.x, y: roofY, z: a.z },
      { x: b.x, y: roofY, z: b.z },
      { x: b.x, y: bGround, z: b.z },
    );

    const along = frame.dir;
    const out = frame.out;
    const parapetOrigin = add({ x: a.x, y: roofY, z: a.z }, scale(out, -0.21));
    courses.box(parapetOrigin, scale(along, frame.len), { x: 0, y: 0.72, z: 0 }, scale(out, 0.42));
    for (let floor = 1; floor <= site.umc.levels; floor++) {
      const courseOrigin = add({ x: a.x, y: baseY + floor * FLOOR_H - 0.07, z: a.z }, scale(out, -0.02));
      courses.box(courseOrigin, scale(along, frame.len), { x: 0, y: 0.14, z: 0 }, scale(out, 0.2));
    }

    const doorAt = doors.get(i) ?? [];
    for (const dist of doorAt) {
      const center = add(
        { x: a.x, y: baseY + DOOR_H / 2, z: a.z },
        add(scale(along, dist), scale(out, 0.06)),
      );
      doorMatrices.push(...matrix(scale(along, DOOR_W), { x: 0, y: DOOR_H, z: 0 }, scale(out, 0.1), center));
    }
    if (frame.len < WINDOW_PITCH + 0.4) continue;
    const count = Math.max(1, Math.floor((frame.len - 0.7) / WINDOW_PITCH));
    const span = count * WINDOW_PITCH;
    const start = (frame.len - span) / 2 + WINDOW_PITCH / 2;
    for (let w = 0; w < count; w++) {
      const dist = start + w * WINDOW_PITCH;
      if (doorAt.some((door) => Math.abs(door - dist) < (DOOR_W + WINDOW_W) / 2)) {
        for (let floor = 1; floor < site.umc.levels; floor++) {
          windowMatrices.push(...windowMatrix(a, along, out, dist, floor, baseY));
        }
        continue;
      }
      for (let floor = 0; floor < site.umc.levels; floor++) {
        windowMatrices.push(...windowMatrix(a, along, out, dist, floor, baseY));
      }
    }
  }

  const roof = polygonMesh("umc-roof", "roof-tile", ring, () => roofY + 0.04);
  const fieldRing = site.farrand.ring;
  if (signedArea(fieldRing) <= 0) throw new Error("Farrand ring is not counter-clockwise");
  const stripes = splitField(fieldRing);

  const asphalt = new Solid();
  const concrete = new Solid();
  for (const road of site.roads) {
    const kind = road.kind as string;
    const target = road.surface === "concrete" || kind === "path" || kind === "cycle" ? concrete : asphalt;
    appendRibbon(target, road.points, road.width);
  }

  const rackMatrices: number[] = [];
  for (const rack of site.racks) {
    rackMatrices.push(...matrix({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: rack.x, y: rack.y, z: rack.z }));
  }
  const trunkMatrices: number[] = [];
  const canopyMatrices: number[] = [];
  for (const tree of site.trees) {
    const trunkH = Math.max(1.8, tree.height * 0.42);
    trunkMatrices.push(
      ...matrix(
        { x: 0.16, y: 0, z: 0 },
        { x: 0, y: trunkH, z: 0 },
        { x: 0, y: 0, z: 0.16 },
        { x: tree.x, y: tree.y, z: tree.z },
      ),
    );
    const crown = tree.crown;
    canopyMatrices.push(
      ...matrix(
        { x: crown, y: 0, z: 0 },
        { x: 0, y: crown * 0.85, z: 0 },
        { x: 0, y: 0, z: crown },
        { x: tree.x, y: tree.y + trunkH + crown * 0.35, z: tree.z },
      ),
    );
  }

  const meshes = [
    walls.finish("umc-walls", "sandstone"),
    courses.finish("umc-courses", "sandstone-course"),
    roof,
    stripes.even,
    stripes.odd,
    asphalt.finish("roads-asphalt", "asphalt"),
    concrete.finish("roads-concrete", "concrete"),
  ].filter((mesh) => mesh.indices.length > 0);

  const box = unitBox();
  const instances: DrawInstances[] = [
    { name: "umc-windows", material: "glass", ...box, matrices: Float32Array.from(windowMatrices) },
    { name: "umc-doors", material: "door", ...box, matrices: Float32Array.from(doorMatrices) },
    { name: "trunks", material: "trunk", ...cylinder(7), matrices: Float32Array.from(trunkMatrices) },
    { name: "canopies", material: "canopy", ...uvSphere(7, 10), matrices: Float32Array.from(canopyMatrices) },
    { name: "racks", material: "metal", ...rackShape(), matrices: Float32Array.from(rackMatrices) },
  ].filter((item) => item.matrices.length > 0) as DrawInstances[];

  const triangles =
    meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0) +
    instances.reduce((sum, item) => sum + (item.indices.length / 3) * (item.matrices.length / 16), 0);

  return {
    meshes,
    instances,
    stats: {
      windows: windowMatrices.length / 16,
      doors: doorMatrices.length / 16,
      trees: site.trees.length,
      racks: site.racks.length,
      roadSegments: site.roads.length,
      triangles: Math.round(triangles),
    },
  };
}

function splitField(ring: readonly RingPoint[]): { even: DrawMesh; odd: DrawMesh } {
  const tris = triangulate(ring);
  const even = new Solid();
  const odd = new Solid();
  for (let t = 0; t < tris.length; t += 3) {
    const pts = [0, 1, 2].map((k) => ring[tris[t + k]]);
    const cx = (pts[0].x + pts[1].x + pts[2].x) / 3;
    const target = Math.floor(cx / 6) % 2 === 0 ? even : odd;
    target.quad(
      { x: pts[0].x, y: pts[0].groundY ?? 0, z: pts[0].z },
      { x: pts[2].x, y: pts[2].groundY ?? 0, z: pts[2].z },
      { x: pts[1].x, y: pts[1].groundY ?? 0, z: pts[1].z },
      { x: pts[1].x, y: pts[1].groundY ?? 0, z: pts[1].z },
    );
  }
  return {
    even: even.finish("farrand-field", "grass"),
    odd: odd.finish("farrand-field-stripe", "grass-stripe"),
  };
}

function rackShape(): { positions: Float32Array; normals: Float32Array; indices: Uint32Array } {
  const solid = new Solid();
  const post = (x: number) => {
    solid.box({ x: x - 0.03, y: 0, z: -0.03 }, { x: 0.06, y: 0, z: 0 }, { x: 0, y: 0.85, z: 0 }, { x: 0, y: 0, z: 0.06 });
  };
  post(-0.45);
  post(0.45);
  solid.box({ x: -0.45, y: 0.8, z: -0.025 }, { x: 0.9, y: 0, z: 0 }, { x: 0, y: 0.05, z: 0 }, { x: 0, y: 0, z: 0.05 });
  const mesh = solid.finish("rack", "metal");
  return { positions: mesh.positions, normals: mesh.normals, indices: mesh.indices };
}

export function validateUmcFarrand(built = buildUmcFarrand()): string[] {
  const errors: string[] = [];
  const umc = site.umc;
  const field = site.farrand;
  if (!(umc.centroid.z > 150)) errors.push("UMC centroid is not south of the Norlin lawn");
  if (!(Math.abs(umc.centroid.x) < 120)) errors.push("UMC centroid is too far east or west of the lawn");
  if (!(field.centroid.x > umc.centroid.x + 250)) errors.push("Farrand Field is not east of the UMC");
  if (!(field.centroid.z > umc.centroid.z)) errors.push("Farrand Field is not south of the UMC");
  let drift = 0;
  for (const p of [...umc.ring, ...field.ring]) {
    const again = toLocal(p.lat, p.lon);
    drift = Math.max(drift, Math.abs(again.x - p.x), Math.abs(again.z - p.z));
  }
  if (drift > 0.002) errors.push(`local transform drifted ${drift} m from the saved footprint`);
  if (built.stats.windows < 200) errors.push(`only ${built.stats.windows} windows on a five-story footprint`);
  if (built.stats.doors < 1) errors.push("mapped UMC entrances produced no doors");
  for (const mesh of built.meshes) {
    if (mesh.positions.length % 3 !== 0 || mesh.normals.length !== mesh.positions.length) {
      errors.push(`${mesh.name} has a broken vertex buffer`);
    }
    for (const value of mesh.positions) {
      if (!Number.isFinite(value)) errors.push(`${mesh.name} has a non-finite vertex`);
    }
  }
  const names = new Set<string>([umc.name, field.name]);
  if (names.has("Norlin Library") || names.has("Old Main")) errors.push("this area includes a building it does not own");
  const roof = built.meshes.find((mesh) => mesh.name === "umc-roof");
  const road = built.meshes.find((mesh) => mesh.name === "roads-asphalt" || mesh.name === "roads-concrete");
  if (!roof || averageNormalY(roof) < 0.5) errors.push("UMC roof does not face up");
  if (!road || averageNormalY(road) < 0.5) errors.push("road surfaces do not face up");
  const fieldMesh = built.meshes.find((mesh) => mesh.name === "farrand-field");
  const stripe = built.meshes.find((mesh) => mesh.name === "farrand-field-stripe");
  if (!fieldMesh || !stripe || averageNormalY(fieldMesh) < 0.5) errors.push("Farrand Field does not face up");
  if (fieldMesh && stripe) {
    const fieldArea = meshArea(fieldMesh) + meshArea(stripe);
    if (Math.abs(fieldArea - 11410) > 400) errors.push(`Farrand mesh area ${fieldArea.toFixed(0)} m² does not match the footprint`);
  }
  if (roof && Math.abs(meshArea(roof) - 6864) > 200) {
    errors.push(`UMC roof area ${meshArea(roof).toFixed(0)} m² does not match the footprint`);
  }
  return errors;
}

function meshArea(mesh: DrawMesh): number {
  let area = 0;
  const p = mesh.positions;
  const ix = mesh.indices;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3;
    const b = ix[i + 1] * 3;
    const c = ix[i + 2] * 3;
    const abx = p[b] - p[a];
    const aby = p[b + 1] - p[a + 1];
    const abz = p[b + 2] - p[a + 2];
    const acx = p[c] - p[a];
    const acy = p[c + 1] - p[a + 1];
    const acz = p[c + 2] - p[a + 2];
    const cx = aby * acz - abz * acy;
    const cy = abz * acx - abx * acz;
    const cz = abx * acy - aby * acx;
    area += 0.5 * Math.hypot(cx, cy, cz);
  }
  return area;
}

function averageNormalY(mesh: DrawMesh): number {
  let sum = 0;
  let count = 0;
  for (let i = 1; i < mesh.normals.length; i += 3) {
    sum += mesh.normals[i];
    count += 1;
  }
  return count ? sum / count : 0;
}
