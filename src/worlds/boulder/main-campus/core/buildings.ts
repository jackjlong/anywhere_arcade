import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type Side,
} from "three";
import coreData from "../../../../../data/processed/boulder/main-campus/core/buildings.json" with { type: "json" };

/** Surveyed OSM footprints for the historic core. Rings are [east, south] meters. */
export interface CoreBuilding {
  id: string;
  name: string;
  role: "norlin" | "old-main" | "macky" | "umc" | "hall";
  levels: number | null;
  material: string | null;
  roof: string | null;
  entrances: { x: number; z: number; kind: string }[];
  ring: [number, number][];
}

export const coreBuildings = coreData.buildings as CoreBuilding[];

interface Pt {
  x: number;
  z: number;
}

interface Vec {
  x: number;
  y: number;
  z: number;
}

interface Bay {
  x: number;
  y: number;
  z: number;
  ax: number;
  az: number;
  ix: number;
  iz: number;
  w: number;
  h: number;
  d: number;
}

const SANDSTONE = { color: 0xc4a07c, roughness: 0.92, metalness: 0 };
const BUFF = { color: 0xd4b48a, roughness: 0.93, metalness: 0 };
const ROSE = { color: 0xb8896e, roughness: 0.9, metalness: 0 };
const TILE = { color: 0xa84832, roughness: 0.74, metalness: 0 };
const TRIM = { color: 0xe4d8c4, roughness: 0.78, metalness: 0 };
const GLASS = { color: 0x9eb6c2, roughness: 0.15, metalness: 0.14, envMapIntensity: 0.72 };
const RECESS = { color: 0x3a322c, roughness: 0.88, metalness: 0 };
const DOOR = { color: 0x2c3334, roughness: 0.5, metalness: 0.06 };

class Bucket {
  positions: number[] = [];
  normals: number[] = [];
  indices: number[] = [];

  face(verts: Vec[], outward: Vec) {
    const ax = verts[1].x - verts[0].x;
    const ay = verts[1].y - verts[0].y;
    const az = verts[1].z - verts[0].z;
    const bx = verts[2].x - verts[0].x;
    const by = verts[2].y - verts[0].y;
    const bz = verts[2].z - verts[0].z;
    let nx = ay * bz - az * by;
    let ny = az * bx - ax * bz;
    let nz = ax * by - ay * bx;
    const flipped = nx * outward.x + ny * outward.y + nz * outward.z < 0;
    const triangle = verts.length === 4 && same(verts[2], verts[3]);
    let ordered = verts;
    if (flipped) {
      ordered = triangle ? [verts[0], verts[2], verts[1]] : [verts[0], verts[3], verts[2], verts[1]];
    } else if (triangle) {
      ordered = verts.slice(0, 3);
    }
    const cx = ordered[1].x - ordered[0].x;
    const cy = ordered[1].y - ordered[0].y;
    const cz = ordered[1].z - ordered[0].z;
    const dx = ordered[2].x - ordered[0].x;
    const dy = ordered[2].y - ordered[0].y;
    const dz = ordered[2].z - ordered[0].z;
    nx = cy * dz - cz * dy;
    ny = cz * dx - cx * dz;
    nz = cx * dy - cy * dx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    const base = this.positions.length / 3;
    for (const v of ordered) {
      this.positions.push(v.x, v.y, v.z);
      this.normals.push(nx, ny, nz);
    }
    if (ordered.length === 3) this.indices.push(base, base + 1, base + 2);
    else this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  geometry(): BufferGeometry | null {
    if (this.positions.length === 0) return null;
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new Float32BufferAttribute(this.normals, 3));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

function same(a: Vec, b: Vec): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

function addBox(bucket: Bucket, origin: Vec, x: Vec, y: Vec, z: Vec) {
  const p = (i: number, j: number, k: number): Vec => ({
    x: origin.x + x.x * i + y.x * j + z.x * k,
    y: origin.y + x.y * i + y.y * j + z.y * k,
    z: origin.z + x.z * i + y.z * j + z.z * k,
  });
  const v = [p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0), p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)];
  bucket.face([v[0], v[1], v[2], v[3]], scale(z, -1));
  bucket.face([v[4], v[5], v[6], v[7]], z);
  bucket.face([v[0], v[1], v[5], v[4]], scale(y, -1));
  bucket.face([v[3], v[2], v[6], v[7]], y);
  bucket.face([v[0], v[3], v[7], v[4]], scale(x, -1));
  bucket.face([v[1], v[2], v[6], v[5]], x);
}

function scale(v: Vec, s: number): Vec {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

function openRing(raw: [number, number][]): Pt[] {
  const ring = raw.map(([x, z]) => ({ x, z }));
  if (ring.length > 1) {
    const a = ring[0];
    const b = ring[ring.length - 1];
    if (a.x === b.x && a.z === b.z) ring.pop();
  }
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    area += p.x * q.z - q.x * p.z;
  }
  if (area < 0) ring.reverse();
  return ring;
}

function centroid(ring: Pt[]): Pt {
  let a = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    const c = p.x * q.z - q.x * p.z;
    a += c;
    cx += (p.x + q.x) * c;
    cz += (p.z + q.z) * c;
  }
  a *= 0.5;
  if (Math.abs(a) < 1e-4) {
    const sx = ring.reduce((s, p) => s + p.x, 0);
    const sz = ring.reduce((s, p) => s + p.z, 0);
    return { x: sx / ring.length, z: sz / ring.length };
  }
  return { x: cx / (6 * a), z: cz / (6 * a) };
}

function ringArea(ring: Pt[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    a += p.x * q.z - q.x * p.z;
  }
  return Math.abs(a / 2);
}

function clean(ring: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of ring) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 0.08) out.push(p);
  }
  if (out.length > 2 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].z - out[out.length - 1].z) < 0.08) out.pop();
  return out;
}

function clip(ring: Pt[], keep: (p: Pt) => boolean, cross: (a: Pt, b: Pt) => Pt): Pt[] {
  if (ring.length < 3) return [];
  const out: Pt[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const ain = keep(a);
    const bin = keep(b);
    if (ain && bin) out.push({ ...b });
    else if (ain && !bin) out.push(cross(a, b));
    else if (!ain && bin) {
      out.push(cross(a, b));
      out.push({ ...b });
    }
  }
  return clean(out);
}

function clipX(ring: Pt[], x: number, side: "le" | "ge"): Pt[] {
  const keep = side === "le" ? (p: Pt) => p.x <= x + 1e-6 : (p: Pt) => p.x >= x - 1e-6;
  return clip(ring, keep, (a, b) => {
    const t = (x - a.x) / (b.x - a.x || 1e-9);
    return { x, z: a.z + (b.z - a.z) * t };
  });
}

function clipZ(ring: Pt[], z: number, side: "le" | "ge"): Pt[] {
  const keep = side === "le" ? (p: Pt) => p.z <= z + 1e-6 : (p: Pt) => p.z >= z - 1e-6;
  return clip(ring, keep, (a, b) => {
    const t = (z - a.z) / (b.z - a.z || 1e-9);
    return { x: a.x + (b.x - a.x) * t, z };
  });
}

function addWalls(bucket: Bucket, ring: Pt[], y0: number, y1: number, thickness = 0.55) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.35 || y1 <= y0) continue;
    const ix = (-dz / len) * thickness;
    const iz = (dx / len) * thickness;
    addBox(bucket, { x: a.x, y: y0, z: a.z }, { x: dx, y: 0, z: dz }, { x: 0, y: y1 - y0, z: 0 }, { x: ix, y: 0, z: iz });
  }
}

function addCornice(bucket: Bucket, ring: Pt[], yEave: number) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.8) continue;
    const ox = (dz / len) * 0.85;
    const oz = (-dx / len) * 0.85;
    addBox(
      bucket,
      { x: a.x - ox * 0.12, y: yEave - 0.62, z: a.z - oz * 0.12 },
      { x: dx, y: 0, z: dz },
      { x: 0, y: 0.7, z: 0 },
      { x: ox * 1.15, y: 0, z: oz * 1.15 },
    );
  }
}

function addHip(bucket: Bucket, ring: Pt[], yEave: number, rise: number, overhang: number) {
  if (ring.length < 3 || rise <= 0) return;
  const c = centroid(ring);
  let minR = Infinity;
  for (const p of ring) minR = Math.min(minR, Math.hypot(p.x - c.x, p.z - c.z));
  const inset = Math.min(7.4, Math.max(2.1, minR * 0.45));
  const eave: Pt[] = [];
  const cap: Pt[] = [];
  for (const p of ring) {
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const len = Math.hypot(dx, dz) || 1;
    eave.push({ x: p.x + (dx / len) * overhang, z: p.z + (dz / len) * overhang });
    const clen = len;
    const t = Math.min(inset, clen * 0.48) / clen;
    cap.push({ x: p.x + (c.x - p.x) * t, z: p.z + (c.z - p.z) * t });
  }
  const yR = yEave + rise;
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    const dx = eave[j].x - eave[i].x;
    const dz = eave[j].z - eave[i].z;
    const len = Math.hypot(dx, dz) || 1;
    bucket.face(
      [
        { x: eave[i].x, y: yEave, z: eave[i].z },
        { x: eave[j].x, y: yEave, z: eave[j].z },
        { x: cap[j].x, y: yR, z: cap[j].z },
        { x: cap[i].x, y: yR, z: cap[i].z },
      ],
      { x: dz / len, y: 0.9, z: -dx / len },
    );
  }
  let mx = 0;
  let mz = 0;
  for (const p of cap) {
    mx += p.x;
    mz += p.z;
  }
  mx /= cap.length;
  mz /= cap.length;
  const mid = { x: mx, y: yR + 0.03, z: mz };
  for (let i = 0; i < cap.length; i++) {
    const j = (i + 1) % cap.length;
    bucket.face(
      [
        { x: cap[i].x, y: yR, z: cap[i].z },
        { x: cap[j].x, y: yR, z: cap[j].z },
        mid,
        mid,
      ],
      { x: 0, y: 1, z: 0 },
    );
  }
}

function addPyramid(bucket: Bucket, ring: Pt[], yBase: number, rise: number, overhang: number) {
  const c = centroid(ring);
  const eave = ring.map((p) => {
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const len = Math.hypot(dx, dz) || 1;
    return { x: p.x + (dx / len) * overhang, z: p.z + (dz / len) * overhang };
  });
  const apex = { x: c.x, y: yBase + rise, z: c.z };
  for (let i = 0; i < eave.length; i++) {
    const j = (i + 1) % eave.length;
    const dx = eave[j].x - eave[i].x;
    const dz = eave[j].z - eave[i].z;
    const len = Math.hypot(dx, dz) || 1;
    bucket.face(
      [
        { x: eave[i].x, y: yBase, z: eave[i].z },
        { x: eave[j].x, y: yBase, z: eave[j].z },
        apex,
        apex,
      ],
      { x: dz / len, y: 0.85, z: -dx / len },
    );
  }
}

/** Ridge runs north-south so the triangular gable faces south, toward campus. */
function addSouthGable(bucket: Bucket, ring: Pt[], yEave: number, rise: number, overhang: number) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of ring) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  const xMid = (minX + maxX) / 2;
  const yR = yEave + rise;
  const x0 = minX - overhang;
  const x1 = maxX + overhang;
  const z0 = minZ - overhang;
  const z1 = maxZ + overhang;
  bucket.face(
    [
      { x: x0, y: yEave, z: z0 },
      { x: x0, y: yEave, z: z1 },
      { x: xMid, y: yR, z: z1 },
      { x: xMid, y: yR, z: z0 },
    ],
    { x: -1, y: 0.75, z: 0 },
  );
  bucket.face(
    [
      { x: x1, y: yEave, z: z1 },
      { x: x1, y: yEave, z: z0 },
      { x: xMid, y: yR, z: z0 },
      { x: xMid, y: yR, z: z1 },
    ],
    { x: 1, y: 0.75, z: 0 },
  );
  bucket.face(
    [
      { x: x0, y: yEave, z: z1 },
      { x: x1, y: yEave, z: z1 },
      { x: xMid, y: yR, z: z1 },
      { x: xMid, y: yR, z: z1 },
    ],
    { x: 0, y: 0.25, z: 1 },
  );
  bucket.face(
    [
      { x: x1, y: yEave, z: z0 },
      { x: x0, y: yEave, z: z0 },
      { x: xMid, y: yR, z: z0 },
      { x: xMid, y: yR, z: z0 },
    ],
    { x: 0, y: 0.25, z: -1 },
  );
}

function pushBay(list: Bay[], x: number, y: number, z: number, ax: number, az: number, ix: number, iz: number, w: number, h: number, d: number) {
  list.push({ x, y, z, ax, az, ix, iz, w, h, d });
}

function addOpenings(ring: Pt[], y0: number, yTop: number, doors: Pt[], recesses: Bay[], glass: Bay[], depthScale = 1, yStart = y0 + 1.25, frames?: Bay[]) {
  const edges = ring.length === 2 ? 1 : ring.length;
  for (let i = 0; i < edges; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 4.2) continue;
    const ax = dx / len;
    const az = dz / len;
    const ix = -az;
    const iz = ax;
    const ox = -ix;
    const oz = -iz;
    const mx = (a.x + b.x) / 2;
    const portico = mx < -26.2 && mx > -28.4 && len > 18;
    const westFront = mx < -26 && Math.abs(dx) < Math.abs(dz) * 0.55 && len > 8;
    const depth = (portico || westFront ? 0.48 : 0.22) * depthScale;
    const outward = depth * 0.42;
    const margin = westFront ? 1.7 : 1.45;
    const spacing = westFront ? 4.55 : 3.7;
    const bayW = westFront ? 1.9 : 1.2;
    const bayH = westFront ? 2.6 : 1.9;
    const span = len - margin * 2;
    if (span < 1.1) continue;
    const count = Math.max(1, Math.round(span / spacing));
    const step = span / count;
    const floors: number[] = [];
    for (let y = yStart; y + bayH < yTop - 0.3; y += westFront ? 3.55 : 3.4) floors.push(y);
    for (let k = 0; k < count; k++) {
      const dist = margin + step * (k + 0.5);
      const px = a.x + ax * dist;
      const pz = a.z + az * dist;
      if (doors.some((door) => (door.x - px) ** 2 + (door.z - pz) ** 2 < (westFront ? 2.6 : 2.3) ** 2)) continue;
      for (const sill of floors) {
        const cy = sill + bayH * 0.48;
        if (westFront && frames) {
          pushBay(frames, px + ox * outward * 0.35, cy, pz + oz * outward * 0.35, ax, az, ix, iz, bayW + 0.55, bayH + 0.4, depth * 0.85);
        }
        pushBay(recesses, px + ox * outward, cy, pz + oz * outward, ax, az, ix, iz, bayW, bayH, depth);
        pushBay(glass, px + ox * (outward + depth * 0.32), cy, pz + oz * (outward + depth * 0.32), ax, az, ix, iz, bayW * 0.72, bayH * 0.78, 0.05);
      }
    }
  }
}

function addDoors(bucket: Bucket, ring: Pt[], y0: number, doors: Pt[]) {
  for (const door of doors) {
    let best = Infinity;
    let ax = 1;
    let az = 0;
    let ix = 0;
    let iz = 1;
    let px = door.x;
    let pz = door.z;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((door.x - a.x) * dx + (door.z - a.z) * dz) / len2));
      const x = a.x + dx * t;
      const z = a.z + dz * t;
      const dist = Math.hypot(door.x - x, door.z - z);
      if (dist < best) {
        best = dist;
        const len = Math.sqrt(len2);
        ax = dx / len;
        az = dz / len;
        ix = -az;
        iz = ax;
        px = x;
        pz = z;
      }
    }
    if (best > 6) continue;
    const ox = -ix;
    const oz = -iz;
    addBox(
      bucket,
      { x: px - ax * 1.05 - ox * 0.02, y: y0 + 0.02, z: pz - az * 1.05 - oz * 0.02 },
      { x: ax * 2.1, y: 0, z: az * 2.1 },
      { x: 0, y: 2.9, z: 0 },
      { x: ox * 0.18, y: 0, z: oz * 0.18 },
    );
  }
}

function mass(walls: Bucket, tile: Bucket, trim: Bucket, ring: Pt[], y0: number, eave: number, rise: number) {
  const shape = clean(ring);
  if (shape.length < 3 || ringArea(shape) < 12) return;
  addWalls(walls, shape, y0 - 0.45, y0 + eave);
  addCornice(trim, shape, y0 + eave);
  addHip(tile, shape, y0 + eave, rise, 0.75);
}

function bayMatrix(bay: Bay, target: Matrix4) {
  target.set(
    bay.ax * bay.w, 0, bay.ix * bay.d, bay.x,
    0, bay.h, 0, bay.y,
    bay.az * bay.w, 0, bay.iz * bay.d, bay.z,
    0, 0, 0, 1,
  );
}

function addInstances(group: Group, name: string, geometry: BufferGeometry, material: MeshStandardMaterial, bays: Bay[], cast: boolean) {
  if (!bays.length) return;
  const mesh = new InstancedMesh(geometry, material, bays.length);
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  const matrix = new Matrix4();
  bays.forEach((bay, index) => {
    bayMatrix(bay, matrix);
    mesh.setMatrixAt(index, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
}

function standard(params: { color: number; roughness: number; metalness: number; envMapIntensity?: number }, side: Side = FrontSide) {
  return new MeshStandardMaterial({ ...params, side });
}

function addMesh(group: Group, name: string, bucket: Bucket, material: MeshStandardMaterial, cast: boolean) {
  const geometry = bucket.geometry();
  if (!geometry) return;
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  group.add(mesh);
}

/**
 * Sandstone halls on the surveyed rings. Norlin keeps its west recess,
 * wings, and taller east stacks. Old Main gets a hip and a center tower.
 * Macky gets a south gable between the two footprint pavilions.
 */
export function createCoreBuildings(elevationAt: (x: number, z: number) => number): Group {
  const group = new Group();
  group.name = "main-campus-buildings";

  const walls = new Bucket();
  const buff = new Bucket();
  const rose = new Bucket();
  const tile = new Bucket();
  const trim = new Bucket();
  const doors = new Bucket();
  const recesses: Bay[] = [];
  const glass: Bay[] = [];
  const frames: Bay[] = [];
  const columns: Matrix4[] = [];

  const groundOf = (ring: Pt[]) => {
    let min = Infinity;
    for (const p of ring) min = Math.min(min, elevationAt(p.x, p.z));
    return Number.isFinite(min) ? min : 0;
  };

  for (const building of coreBuildings) {
    if (building.role === "umc") continue;
    const ring = openRing(building.ring);
    const y0 = groundOf(ring);
    const mains = building.entrances.filter((entrance) => entrance.kind === "main").map((entrance) => ({ x: entrance.x, z: entrance.z }));
    const levels = building.levels && building.levels > 0 ? building.levels : 3;
    const hallEave = Math.min(levels, 4) * 3.2 + 0.7;

    if (building.role === "norlin") {
      const west = clipX(ring, 29, "le");
      const east = clipX(ring, 22, "ge");
      mass(walls, tile, trim, west, y0, 12.5, 5.8);
      mass(walls, tile, trim, east, y0, 16.3, 2.4);
      addOpenings(ring, y0, y0 + 11.6, mains, recesses, glass, 1, y0 + 1.15, frames);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        if ((a.x + b.x) / 2 > 36) addOpenings([a, b], y0, y0 + 15.2, mains, recesses, glass, 1, y0 + 11.4);
      }
      addNorlinPortico(walls, trim, tile, doors, columns, y0);
    } else if (building.role === "old-main") {
      mass(buff, tile, trim, ring, y0, 11, 3.8);
      addOpenings(ring, y0, y0 + 10.2, mains, recesses, glass);
      addDoors(doors, ring, y0, mains);
      addOldMainPorch(buff, trim, tile, columns, y0);
      addOldMainTower(buff, tile, trim, doors, ring, y0);
    } else if (building.role === "macky") {
      addMacky(rose, tile, trim, doors, ring, y0);
      addOpenings(ring, y0, y0 + 12.2, mains, recesses, glass);
      addDoors(doors, ring, y0, mains);
    } else {
      mass(walls, tile, trim, ring, y0, hallEave, Math.min(4.2, 2.6 + hallEave * 0.08));
      addOpenings(ring, y0, y0 + hallEave - 0.6, mains, recesses, glass);
      addDoors(doors, ring, y0, mains);
    }
  }

  addMesh(group, "sandstone-walls", walls, standard(SANDSTONE), true);
  addMesh(group, "buff-walls", buff, standard(BUFF), true);
  addMesh(group, "rose-walls", rose, standard(ROSE), true);
  const tileMat = standard(TILE, DoubleSide);
  tileMat.shadowSide = FrontSide;
  addMesh(group, "terracotta-roofs", tile, tileMat, true);
  addMesh(group, "limestone-trim", trim, standard(TRIM), true);
  addMesh(group, "doors", doors, standard(DOOR), true);

  const recessGeo = new BoxGeometry(1, 1, 1);
  const glassGeo = new BoxGeometry(1, 1, 1);
  addInstances(group, "window-frames", recessGeo, standard(TRIM), frames, true);
  addInstances(group, "window-recesses", recessGeo, standard(RECESS), recesses, true);
  addInstances(group, "window-bays", glassGeo, standard(GLASS), glass, false);

  if (columns.length) {
    const shaft = new CylinderGeometry(1, 1.06, 1, 12);
    const mesh = new InstancedMesh(shaft, standard(TRIM), columns.length);
    mesh.name = "norlin-portico-columns";
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    columns.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  return group;
}

function addNorlinPortico(walls: Bucket, trim: Bucket, tile: Bucket, doors: Bucket, columns: Matrix4[], y0: number) {
  const base = y0 + 0.08;
  addBox(walls, { x: -31.7, y: base, z: -19.2 }, { x: 4.7, y: 0, z: 0 }, { x: 0, y: 0.16, z: 0 }, { x: 0, y: 0, z: 36.2 });
  for (let step = 0; step < 3; step++) {
    addBox(
      walls,
      { x: -34.5 + step * 0.95, y: base + step * 0.16, z: -3.5 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0.16, z: 0 },
      { x: 0, y: 0, z: 5 },
    );
  }
  const shaftH = 8.05;
  const matrix = new Matrix4();
  const quat = new Quaternion();
  const columnScale = new Vector3(0.64, shaftH, 0.64);
  const columnPos = new Vector3();
  for (let z = -16.8; z <= 15.2; z += 3.05) {
    if (Math.abs(z + 1) < 1.7) continue;
    columnPos.set(-30.95, base + 0.42 + shaftH / 2, z);
    matrix.compose(columnPos, quat, columnScale);
    columns.push(matrix.clone());
    addBox(trim, { x: -30.95 - 0.72, y: base, z: z - 0.72 }, { x: 1.44, y: 0, z: 0 }, { x: 0, y: 0.42, z: 0 }, { x: 0, y: 0, z: 1.44 });
    addBox(trim, { x: -30.95 - 0.78, y: base + 0.42 + shaftH, z: z - 0.78 }, { x: 1.56, y: 0, z: 0 }, { x: 0, y: 0.46, z: 0 }, { x: 0, y: 0, z: 1.56 });
  }
  const entableY = base + 0.42 + shaftH + 0.46;
  addBox(trim, { x: -31.7, y: entableY, z: -18.6 }, { x: 5.1, y: 0, z: 0 }, { x: 0, y: 0.95, z: 0 }, { x: 0, y: 0, z: 36.4 });
  addBox(tile, { x: -31.55, y: entableY + 0.72, z: -18.6 }, { x: 4.9, y: 0, z: 0 }, { x: 0, y: 0.22, z: 0 }, { x: 0, y: 0, z: 35.2 });
  addBox(doors, { x: -27.38, y: base, z: -1.15 }, { x: 0.24, y: 0, z: 0 }, { x: 0, y: 3.15, z: 0 }, { x: 0, y: 0, z: 2.3 });
}

function addOldMainPorch(walls: Bucket, trim: Bucket, tile: Bucket, columns: Matrix4[], y0: number) {
  const doorX = -213.15;
  const wallZ = -48.55;
  const depth = 3.15;
  const width = 12.2;
  const x0 = doorX - width / 2;
  const base = y0 + 0.06;
  addBox(walls, { x: x0, y: base, z: wallZ }, { x: width, y: 0, z: 0 }, { x: 0, y: 0.32, z: 0 }, { x: 0, y: 0, z: depth });
  for (let step = 0; step < 2; step++) {
    addBox(
      walls,
      { x: doorX - 2.4, y: base - 0.16 * (2 - step), z: wallZ + depth + step * 0.55 },
      { x: 4.8, y: 0, z: 0 },
      { x: 0, y: 0.16, z: 0 },
      { x: 0, y: 0, z: 0.6 },
    );
  }
  const shaftH = 4.15;
  const matrix = new Matrix4();
  const quat = new Quaternion();
  const scale = new Vector3(0.38, shaftH, 0.38);
  const pos = new Vector3();
  const count = 4;
  for (let i = 0; i < count; i++) {
    const x = x0 + 1.15 + (i * (width - 2.3)) / (count - 1);
    pos.set(x, base + 0.32 + shaftH / 2, wallZ + depth - 0.55);
    matrix.compose(pos, quat, scale);
    columns.push(matrix.clone());
    addBox(trim, { x: x - 0.48, y: base + 0.32, z: wallZ + depth - 1.05 }, { x: 0.96, y: 0, z: 0 }, { x: 0, y: 0.22, z: 0 }, { x: 0, y: 0, z: 0.96 });
    addBox(trim, { x: x - 0.5, y: base + 0.54 + shaftH, z: wallZ + depth - 1.08 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 0.28, z: 0 }, { x: 0, y: 0, z: 1 });
  }
  const beamY = base + 0.54 + shaftH + 0.28;
  addBox(trim, { x: x0, y: beamY, z: wallZ + 0.15 }, { x: width, y: 0, z: 0 }, { x: 0, y: 0.48, z: 0 }, { x: 0, y: 0, z: depth - 0.05 });
  addBox(tile, { x: x0 - 0.25, y: beamY + 0.48, z: wallZ }, { x: width + 0.5, y: 0, z: 0 }, { x: 0, y: 0.16, z: 0 }, { x: 0, y: 0, z: depth + 0.35 });
}

function addOldMainTower(walls: Bucket, tile: Bucket, trim: Bucket, doors: Bucket, ring: Pt[], y0: number) {
  const c = centroid(ring);
  const s = 6.2;
  const foot = y0 + 10.4;
  const top = y0 + 19.6;
  addBox(walls, { x: c.x - s / 2, y: foot, z: c.z - s / 2 }, { x: s, y: 0, z: 0 }, { x: 0, y: top - foot, z: 0 }, { x: 0, y: 0, z: s });
  addCornice(trim, square(c, s), top);
  addPyramid(tile, square(c, s), top, 4.6, 0.4);
  addBox(doors, { x: c.x + s / 2 - 0.04, y: foot + 2.2, z: c.z - 0.55 }, { x: 0.16, y: 0, z: 0 }, { x: 0, y: 2.4, z: 0 }, { x: 0, y: 0, z: 1.1 });
  addBox(doors, { x: c.x - 0.55, y: foot + 2.2, z: c.z + s / 2 - 0.04 }, { x: 1.1, y: 0, z: 0 }, { x: 0, y: 2.4, z: 0 }, { x: 0, y: 0, z: 0.16 });
}

function square(c: Pt, s: number): Pt[] {
  return [
    { x: c.x - s / 2, z: c.z - s / 2 },
    { x: c.x + s / 2, z: c.z - s / 2 },
    { x: c.x + s / 2, z: c.z + s / 2 },
    { x: c.x - s / 2, z: c.z + s / 2 },
  ];
}

function addMacky(walls: Bucket, tile: Bucket, trim: Bucket, doors: Bucket, ring: Pt[], y0: number) {
  const body = clipZ(ring, -129, "le");
  mass(walls, tile, trim, body, y0, 13.6, 4.8);
  const front = clipZ(ring, -133, "ge");
  const west = clipX(front, -176, "le");
  const east = clipX(front, -146, "ge");
  let center = clipX(front, -180, "ge");
  center = clipX(center, -148, "le");
  raiseTower(walls, trim, doors, west, y0);
  raiseTower(walls, trim, doors, east, y0);
  if (center.length >= 3 && ringArea(center) > 20) {
    addWalls(walls, center, y0 - 0.45, y0 + 12.4);
    addCornice(trim, center, y0 + 12.4);
    addSouthGable(tile, center, y0 + 12.4, 5.4, 0.7);
  }
}

function raiseTower(walls: Bucket, trim: Bucket, doors: Bucket, ring: Pt[], y0: number) {
  const shape = clean(ring);
  if (shape.length < 3 || ringArea(shape) < 20) return;
  const top = y0 + 29;
  addWalls(walls, shape, y0 - 0.45, top);
  addBelfry(doors, trim, shape, y0 + 19.4);
  addCornice(trim, shape, top);
  addPyramid(trim, shape, top, 5.6, 0.28);
}

function addBelfry(doors: Bucket, trim: Bucket, ring: Pt[], sill: number) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 6.5) continue;
    const ax = dx / len;
    const az = dz / len;
    const ox = az;
    const oz = -ax;
    const count = 2;
    const margin = 2.1;
    const step = (len - margin * 2) / count;
    for (let k = 0; k < count; k++) {
      const dist = margin + step * (k + 0.5);
      addArch(doors, trim, a.x + ax * dist, sill, a.z + az * dist, ax, az, ox, oz);
    }
  }
}

function addArch(doors: Bucket, trim: Bucket, cx: number, cy: number, cz: number, ax: number, az: number, ox: number, oz: number) {
  const w = 1.7;
  const h = 3.15;
  const d = 0.46;
  addBox(
    trim,
    { x: cx - ax * (w / 2 + 0.28) - ox * 0.02, y: cy - 0.12, z: cz - az * (w / 2 + 0.28) - oz * 0.02 },
    { x: ax * (w + 0.56), y: 0, z: az * (w + 0.56) },
    { x: 0, y: h + w * 0.55, z: 0 },
    { x: ox * (d * 0.55), y: 0, z: oz * (d * 0.55) },
  );
  addBox(
    doors,
    { x: cx - ax * (w / 2) + ox * 0.08, y: cy, z: cz - az * (w / 2) + oz * 0.08 },
    { x: ax * w, y: 0, z: az * w },
    { x: 0, y: h, z: 0 },
    { x: ox * d, y: 0, z: oz * d },
  );
  const radius = w * 0.5;
  const segments = 5;
  for (let i = 0; i < segments; i++) {
    const a0 = Math.PI * (i / segments);
    const a1 = Math.PI * ((i + 1) / segments);
    const mid = (a0 + a1) / 2;
    const along = Math.cos(mid) * radius;
    const up = Math.sin(mid) * radius * 0.92;
    const seg = radius * (a1 - a0) * 1.15;
    addBox(
      doors,
      {
        x: cx + ax * along - ax * (seg / 2) + ox * 0.08,
        y: cy + h + up - 0.22,
        z: cz + az * along - az * (seg / 2) + oz * 0.08,
      },
      { x: ax * seg, y: 0, z: az * seg },
      { x: 0, y: 0.55, z: 0 },
      { x: ox * d, y: 0, z: oz * d },
    );
  }
}
