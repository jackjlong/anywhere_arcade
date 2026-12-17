import { labs } from "./labs.ts";
import { central } from "./central.ts";
import { science } from "./science.ts";
import { residences } from "./residences.ts";
import { historicNames } from "../../../../historic.ts";
import { artsNames } from "../../../../arts.ts";
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  PlaneGeometry,
  SRGBColorSpace,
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
import { norlinFinishes, projectFinish, westTerrace } from "./norlin.ts";
import neighbors from "../../../../../data/processed/boulder/main-campus/core/neighbors.json" with { type: "json" };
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

export const coreBuildings = [...coreData.buildings, ...neighbors.buildings] as CoreBuilding[];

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

const TRIM = { color: 0xe4d8c4, roughness: 0.78, metalness: 0 };

const DOOR = { color: 0x2c3334, roughness: 0.5, metalness: 0.06 };

class Bucket {
  positions: number[] = [];
  normals: number[] = [];
  indices: number[] = [];
  // End offsets let one material draw keep many independent buildings.
  readonly ends: number[] = [];

  finishBuilding() {
    const count = this.indices.length;
    if (count && count !== this.ends.at(-1)) this.ends.push(count);
  }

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
    const triangle = verts.length === 3 || (verts.length === 4 && same(verts[2], verts[3]));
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
    this.finishBuilding();
    geometry.userData.buildingEnds = this.ends;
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
  if (out.length > 2 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].z - out[out.length - 1].z) < 0.08)
    out.pop();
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
    addBox(
      bucket,
      { x: a.x, y: y0, z: a.z },
      { x: dx, y: 0, z: dz },
      { x: 0, y: y1 - y0, z: 0 },
      { x: ix, y: 0, z: iz },
    );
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
    bucket.face([{ x: cap[i].x, y: yR, z: cap[i].z }, { x: cap[j].x, y: yR, z: cap[j].z }, mid, mid], {
      x: 0,
      y: 1,
      z: 0,
    });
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
      [{ x: eave[i].x, y: yBase, z: eave[i].z }, { x: eave[j].x, y: yBase, z: eave[j].z }, apex, apex],
      {
        x: dz / len,
        y: 0.85,
        z: -dx / len,
      },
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

function pushBay(
  list: Bay[],
  x: number,
  y: number,
  z: number,
  ax: number,
  az: number,
  ix: number,
  iz: number,
  w: number,
  h: number,
  d: number,
) {
  list.push({ x, y, z, ax, az, ix, iz, w, h, d });
}

function addOpenings(
  ring: Pt[],
  y0: number,
  yTop: number,
  doors: Pt[],
  recesses: Bay[],
  glass: Bay[],
  depthScale = 1,
  yStart = y0 + 1.25,
  frames?: Bay[],
  type: "standard" | "paired" | "gallery" = "standard",
  terrain?: (x: number, z: number) => number,
) {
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
    // Socket into a narrow limestone surround. The glass is a single plane
    // just inside the projection of the sill, including on east-facing walls.
    const depth = 0.115 * depthScale;
    const outward = depth * 0.37;
    const margin = len > 8 ? 1.15 : 0.58;
    const paired = type === "paired" && len > 8;
    const gallery = type === "gallery" && len > 8;
    const spacing = paired ? 5.4 : gallery ? 4.2 : len > 18 ? 3.34 : 3.6;
    const bayW = paired ? 1.25 : gallery ? 2.83 : len > 18 ? 1.54 : 1.34;
    const bayH = paired ? 1.96 : gallery ? 2.27 : 2.18;
    const span = len - margin * 2;
    if (span < 1.1) continue;
    const count = Math.max(1, Math.round(span / spacing));
    const step = span / count;
    const floors: number[] = [];
    for (let y = yStart; y + bayH < yTop - 0.14; y += 3.4) floors.push(y);
    for (let k = 0; k < count; k++) {
      for (const offset of paired ? [-0.69, 0.69] : [0]) {
        const dist = margin + step * (k + 0.5) + offset;
        const px = a.x + ax * dist;
        const pz = a.z + az * dist;
        const overDoor = doors.some((door) => (door.x - px) ** 2 + (door.z - pz) ** 2 < 2.25 ** 2);
        for (const sill of floors) {
          const grade = terrain?.(px, pz) ?? y0;
          if (sill < grade + 0.2 || (overDoor && sill < grade + 3.42)) continue;
          if (frames && gallery)
            pushBay(
              frames,
              px + ox * 0.126,
              sill + bayH + 0.086,
              pz + oz * 0.126,
              ax,
              az,
              ix,
              iz,
              bayW + 0.32,
              0.17,
              0.35,
            );
          const cy = sill + bayH * 0.5;
          if (frames)
            pushBay(
              frames,
              px + ox * 0.1,
              sill - 0.065,
              pz + oz * 0.1,
              ax,
              az,
              ix,
              iz,
              bayW + 0.21,
              0.13,
              0.28,
            );
          pushBay(recesses, px + ox * outward, cy, pz + oz * outward, ax, az, ix, iz, bayW, bayH, depth);
          pushBay(
            glass,
            px + ox * 0.106,
            cy - 0.035,
            pz + oz * 0.106,
            ax,
            az,
            ix,
            iz,
            bayW - 0.225,
            bayH - 0.274,
            1,
          );
        }
      }
    }
  }
}

function addDoors(
  bucket: Bucket,
  ring: Pt[],
  y0: number,
  doors: Pt[],
  trim?: Bucket,
  panes?: Bay[],
  terrain?: (x: number, z: number) => number,
) {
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
    const ground = terrain ? terrain(px, pz) : y0;
    const course = (target: Bucket, u: number, v: number, width: number, height: number, depth: number) => {
      addBox(
        target,
        { x: px + ax * (u - width / 2), y: ground + v, z: pz + az * (u - width / 2) },
        { x: ax * width, y: 0, z: az * width },
        { x: 0, y: height, z: 0 },
        { x: ox * depth, y: 0, z: oz * depth },
      );
    };
    // The reverse camera has 26 cm of wall clearance at jump height.
    // Keep the surround below that limit, including the lintel cap.
    course(bucket, 0, -0.13, 2.1, 3.02, 0.12);
    if (!trim || !panes) continue;
    for (const sign of [-1, 1]) {
      course(trim, sign * 1.175, -0.22, 0.25, 3.1, 0.19);
      course(trim, sign * 1.175, -0.13, 0.35, 0.44, 0.23);
      course(trim, sign * 0.12, 0.91, 0.041, 0.44, 0.195);
      pushBay(
        panes,
        px + ox * 0.133 + ax * sign * 0.53,
        ground + 1.37,
        pz + oz * 0.133 + az * sign * 0.53,
        ax,
        az,
        ix,
        iz,
        0.79,
        1.69,
        1,
      );
    }
    course(trim, 0, 2.87, 2.65, 0.36, 0.185);
    course(trim, 0, 3.23, 2.93, 0.155, 0.21);
    pushBay(panes, px + ox * 0.132, ground + 2.55, pz + oz * 0.132, ax, az, ix, iz, 1.87, 0.42, 1);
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
    bay.ax * bay.w,
    0,
    bay.ix * bay.d,
    bay.x,
    0,
    bay.h,
    0,
    bay.y,
    bay.az * bay.w,
    0,
    bay.iz * bay.d,
    bay.z,
    0,
    0,
    0,
    1,
  );
}

function addInstances(
  group: Group,
  name: string,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  bays: Bay[],
  cast: boolean,
) {
  if (!bays.length) return;
  const mesh = new InstancedMesh(geometry, material, bays.length);
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  const matrix = new Matrix4();
  bays.forEach((bay, index) => {
    bayMatrix(bay, matrix);
    mesh.setMatrixAt(index, matrix);
    if (name === "window-bays") {
      const variation = Math.abs(Math.sin(bay.x * 4.95 + bay.z * 3.08 + bay.y * 2.6));
      mesh.setColorAt(
        index,
        new Color(variation < 0.14 ? 0xf3d5a4 : 0xc7e0ed).multiplyScalar(0.58 + variation * 0.64),
      );
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
}

/** Reuse one six-light sash throughout the secondary halls. A single
 * outward-facing quad per bay carries the mullions and the deep reveal. */
function sash() {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 300;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#191c1c";
  ctx.fillRect(0, 0, 192, 300);
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 2; col++) {
      const x = col * 91 + 8,
        y = row * 97 + 8;
      const tint = ctx.createLinearGradient(x, y, x + 47, y + 88);
      tint.addColorStop(0, "#212628");
      tint.addColorStop(0.12, row === 0 ? "#899fb2" : "#596373");
      tint.addColorStop(0.63, row === 0 ? "#74828d" : "#505862");
      tint.addColorStop(1, row === 2 ? "#373e34" : "#303c43");
      ctx.fillStyle = tint;
      ctx.fillRect(x, y, 85, 91);
      ctx.fillStyle = "#d4c2ab77";
      ctx.fillRect(x, y + 90, 84, 2);
      ctx.fillStyle = "#0c111750";
      ctx.fillRect(x, y, 5, 90);
    }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const material = new MeshStandardMaterial({ map, roughness: 0.23, metalness: 0.24, envMapIntensity: 0.6 });
  return { geometry: new PlaneGeometry().rotateY(Math.PI), material };
}

function standard(
  params: { color: number; roughness: number; metalness: number; envMapIntensity?: number },
  side: Side = FrontSide,
) {
  return new MeshStandardMaterial({ ...params, side });
}

function addMesh(group: Group, name: string, bucket: Bucket, material: MeshStandardMaterial, cast: boolean) {
  const geometry = bucket.geometry();
  if (!geometry) return;
  if (material.map) projectFinish(geometry, name === "terracotta-roofs" ? "tile" : "sandstone");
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
// Building-specific elevations write into the same materials as the rest of campus.
export {
  addBox,
  addWalls,
  addCornice,
  addHip,
  addSouthGable,
  addPyramid,
  mass,
  clipX,
  clipZ,
  pushBay,
  addOpenings,
  addDoors,
  scale,
  Bucket,
  type Pt,
  type Vec,
  type Bay,
};
export interface Facade {
  building: CoreBuilding;
  ring: Pt[];
  y0: number;
  datum: number;
  levels: number;
  hallEave: number;
  walls: Bucket;
  buff: Bucket;
  rose: Bucket;
  slate: Bucket;
  tile: Bucket;
  trim: Bucket;
  doors: Bucket;
  glass: Bay[];
  recesses: Bay[];
  frames: Bay[];
  elevationAt: (x: number, z: number) => number;
}

export function createCoreBuildings(elevationAt: (x: number, z: number) => number): Group {
  const group = new Group();
  group.name = "main-campus-buildings";

  const finishes = norlinFinishes();
  const walls = new Bucket();
  const buff = new Bucket();
  const rose = new Bucket();
  const slate = new Bucket();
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

  const batches = [walls, tile, trim, doors, buff, rose, slate];
  for (const building of coreBuildings) {
    for (const batch of batches) batch.finishBuilding();
    if (
      historicNames.has(building.name) ||
      artsNames.has(building.name) ||
      building.role === "umc" ||
      building.name === "CU Student Recreation Center" ||
      building.name === "Balch Fieldhouse" ||
      building.name === "Center for Community (C4C)"
    )
      continue;
    const duane = building.name === "Duane Physics and Astrophysics";
    // The narrow connector to the tower is part of the collision ring.
    const ring = openRing(building.ring);
    if (duane) {
      addGamow(walls, trim, tile, glass, elevationAt(257.74, 55.91));
      // Separate the low teaching wing from the square tower so that its
      // tiled hip cannot protrude through the windows of the high rise.
      const mainsForDuane = building.entrances.filter((p) => p.kind === "main");
      const wing = clipX(clipZ(ring, 75.85, "ge"), 272.46, "le");
      const east = clipX(ring, 272.46, "ge");
      const base = elevationAt(277.53, 68.59);
      const neck = [
        { x: 255.74, z: 73.85 },
        { x: 259.68, z: 73.85 },
        { x: 259.68, z: 75.98 },
        { x: 255.74, z: 75.98 },
      ];
      mass(walls, tile, trim, neck, base - 1, 8, 1);
      for (const low of [wing, east]) {
        mass(walls, tile, trim, low, groundOf(low), base - groundOf(low) + (low === wing ? 8.3 : 13.9), 2.9);
        addOpenings(
          low,
          base,
          base + (low === wing ? 8 : 13.6),
          mainsForDuane,
          recesses,
          glass,
          1,
          base + 1,
          frames,
          "gallery",
          elevationAt,
        );
      }
      addDoors(doors, ring, base, mainsForDuane, trim, glass, elevationAt);
      continue;
    }
    const y0 = building.role === "macky" ? elevationAt(-163.46, -119.56) : groundOf(ring);
    const mains = building.entrances
      .filter((entrance) => entrance.kind === "main" || (building.role === "hall" && entrance.kind === "yes"))
      .map((entrance) => ({ x: entrance.x, z: entrance.z }));
    const levels = building.levels && building.levels > 0 ? building.levels : 3;
    if (building.name === "Indoor Practice Facility and Parking Garage") {
      practiceHall(walls, tile, trim, doors, glass, ring, y0);
      continue;
    }
    const champions = building.name === "Champions Center";
    const hallEave = champions ? 31 : Math.min(levels, 6) * 3.4 + 0.85;

    if (building.role === "norlin") {
      // The west terrace replaces the generic extrusion up to the returns.
      const west = clipX(clipX(ring, -16.78, "ge"), 29, "le");
      const east = clipX(ring, 22, "ge");
      mass(walls, tile, trim, west, y0, 12.5, 3.8);
      mass(walls, tile, trim, east, y0, 16.3, 2.4);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        if ((a.x + b.x) / 2 < -16.8) continue;
        addOpenings([a, b], y0, y0 + 11.6, mains, recesses, glass, 1, y0 + 1.15, frames);
        if ((a.x + b.x) / 2 > 36) addOpenings([a, b], y0, y0 + 15.2, mains, recesses, glass, 1, y0 + 11.4);
      }
      addDoors(
        doors,
        ring,
        y0,
        mains.filter((door) => door.x > 0),
      );
      group.add(westTerrace(elevationAt, finishes));
    } else if (building.role === "old-main") {
      mass(buff, tile, trim, ring, y0, 11, 3.8);
      addOpenings(ring, y0, y0 + 10.2, mains, recesses, glass);
      addDoors(doors, ring, y0, mains);
      addOldMainPorch(buff, trim, tile, columns, y0);
      addOldMainTower(buff, tile, trim, doors, ring, y0);
    } else if (building.role === "macky") {
      addMacky(rose, tile, trim, doors, ring, y0);
      for (let i = 0; i < ring.length; i++) {
        const edge = [ring[i], ring[(i + 1) % ring.length]];
        if (edge.every((p) => p.z > -120)) continue;
        addOpenings(edge, y0, y0 + 12.2, mains, recesses, glass);
      }
    } else if (building.name === "Baker Hall") {
      const base = elevationAt(258.5, 221.5);
      addBaker(walls, tile, trim, doors, ring, base, glass);
      // The three-part courtyard facade has its own window spacing.
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        // Keep the long north/south returns at x=244.84 and 271.77 glazed.
        const insidePorch = Math.min(a.x, b.x) >= 244.8 && Math.max(a.x, b.x) <= 271.8;
        if (insidePorch && Math.min(a.z, b.z) > 216.8 && Math.abs(a.z - b.z) < 5) continue;
        addOpenings([a, b], base, base + 10.8, mains, recesses, glass, 1, base + 0.95, frames);
      }
      addDoors(doors, ring, base, mains, trim, glass, elevationAt);
    } else {
      const grade = mains.length ? elevationAt(mains[0].x, mains[0].z) : y0;
      const datum = Math.min(grade, y0 + 2.7);
      const details: Facade = {
        building,
        ring,
        y0,
        datum,
        levels,
        hallEave,
        walls,
        buff,
        rose,
        slate,
        tile,
        trim,
        doors,
        glass,
        recesses,
        frames,
        elevationAt,
      };
      if (science(details) || residences(details) || central(details) || labs(details)) continue;
      // Dormitory roofs and off-campus houses have different pitches.
      // The Hill variants are contextual, not surveyed house finishes.
      const koenig = building.name === "Koenig Alumni Center";
      const hill = building.entrances.some((e) => "estimated" in e);
      const style = Number(building.id.split("/")[1]) % 5;
      const facade = koenig
        ? buff
        : !hill
          ? walls
          : style === 0 || style === 2
            ? buff
            : style === 1
              ? rose
              : walls;
      const music = building.name === "Imig Music";
      const farrandHall = building.name === "Farrand Hall";
      if (music) {
        // Split the teaching wing and theater roofs. A whole-footprint
        // cornice here would cross both the stair glazing and fly tower.
        const north = clipZ(ring, 273.8, "le");
        const west = clipX(clipZ(ring, 272.8, "ge"), 154, "le");
        for (const wing of [north, west]) mass(walls, tile, trim, wing, y0, datum - y0 + 9.25, 2.12);
        addWalls(walls, ring, y0 - 1, datum + 7.97);
        musicWing(walls, tile, trim, doors, glass, elevationAt);
      } else {
        mass(
          facade,
          koenig || (hill && style !== 3) ? slate : tile,
          trim,
          ring,
          y0,
          datum - y0 + hallEave,
          hill ? 1.72 + 0.37 * style : Math.min(4.2, 2.6 + hallEave * 0.08),
        );
      }
      if (koenig)
        koenigPorch(walls, slate, trim, doors, glass, elevationAt(-419.5, -139.5), datum + hallEave);
      if (farrandHall) farrandCourt(walls, tile, trim, doors, glass, elevationAt, datum + hallEave);
      if (champions) {
        const tower = square({ x: 444.8, z: -198.7 }, 8.48);
        addWalls(walls, tower, datum + 29, datum + 42.2);
        addCornice(trim, tower, datum + 42.2);
        addPyramid(tile, tower, datum + 42.2, 2.8, 0.34);
        addOpenings(tower, datum + 32, datum + 42, [], recesses, glass, 1, datum + 32.7, frames);
      }
      const layout = /Hall$/.test(building.name)
        ? "paired"
        : /Center|Museum|Biosciences|Physics|Sciences|Laboratory|ATLAS/.test(building.name)
          ? "gallery"
          : "standard";
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        const x = (a.x + b.x) / 2,
          z = (a.z + b.z) / 2;
        if (music && x > 190 && z > 280) continue;
        if (farrandHall && x > 425 && x < 429 && z > 284 && z < 311) continue;
        const arcade =
          farrandHall && x > 406 && x < 426 && (Math.abs(z - 284.7) < 0.25 || Math.abs(z - 310.2) < 0.25);
        if (music && z > 338) {
          addOpenings(
            [{ x: 153, z: 338.9 }, b],
            datum,
            datum + 8.7,
            [],
            recesses,
            glass,
            1,
            datum + 1.11,
            frames,
            "standard",
            elevationAt,
          );
          continue;
        }
        addOpenings(
          [a, b],
          datum,
          datum + (music ? 8.68 : hallEave - 0.6),
          mains,
          recesses,
          glass,
          1,
          datum + (arcade ? 4.39 : 0.99),
          frames,
          hill && style % 2 === 0 ? "paired" : layout,
          elevationAt,
        );
      }
      addDoors(doors, ring, datum, mains, trim, glass, elevationAt);
      if (building.name === "Eaton Humanities") {
        // Tiled stack and top-floor openings visible from the quad. CU ALC
        // exterior photo, dimensions estimated within the OSM west return.
        const tower = square({ x: -102.7, z: -49.14 }, 4.5);
        addWalls(walls, tower, datum + 10, datum + 18.2);
        addCornice(trim, tower, datum + 18.57);
        addHip(tile, tower, datum + 18.59, 0.28, 0.3);
        for (const sign of [-1, 1]) {
          addBox(
            doors,
            { x: -103.6, y: datum + 15.95, z: -49.14 + sign * 2.25 - 0.061 },
            { x: 1.8, y: 0, z: 0 },
            { x: 0, y: 1.99, z: 0 },
            { x: 0, y: 0, z: 0.125 },
          );
          addBox(
            doors,
            { x: -102.7 + sign * 2.25 - 0.061, y: datum + 15.95, z: -50.04 },
            { x: 0.125, y: 0, z: 0 },
            { x: 0, y: 1.99, z: 0 },
            { x: 0, y: 0, z: 1.8 },
          );
        }
      }
    }
  }

  addMesh(group, "sandstone-walls", walls, finishes.sandstone, true);
  const brick = finishes.sandstone.clone();
  brick.color.setHex(0xce725a);
  addMesh(group, "buff-walls", buff, brick, true);
  const roseStone = finishes.sandstone.clone();
  roseStone.color.setHex(0xeacdd4);
  addMesh(group, "rose-walls", rose, roseStone, true);
  const tileMat = finishes.tile;
  tileMat.side = DoubleSide;
  tileMat.shadowSide = FrontSide;
  addMesh(group, "terracotta-roofs", tile, tileMat, true);
  addMesh(group, "limestone-trim", trim, standard(TRIM), true);
  addMesh(group, "doors", doors, standard(DOOR), true);
  addMesh(group, "hill-roofs", slate, standard({ color: 0x504c48, metalness: 0, roughness: 0.94 }), true);

  const recessGeo = new BoxGeometry(1, 1, 1);
  const windows = sash();
  addInstances(group, "window-frames", recessGeo, standard(TRIM), frames, true);
  addInstances(group, "window-recesses", recessGeo, standard({ ...TRIM, color: 0xc7b49e }), recesses, true);
  addInstances(group, "window-bays", windows.geometry, windows.material, glass, false);

  if (columns.length) {
    const shaft = new CylinderGeometry(1, 1.06, 1, 12);
    const mesh = new InstancedMesh(shaft, standard(TRIM), columns.length);
    mesh.name = "old-main-porch-columns";
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    columns.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  return group;
}

// CU Athletics 2018 guide, p. 15. The gable is the full width of the field.
// OSM parts 1348157845 and 1348572722 set the roof and tower heights.
function practiceHall(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  ring: Pt[],
  ground: number,
) {
  const cx = 514.68,
    field = -11,
    eave = field + 10.5,
    ridge = field + 27;
  const front = -84.15,
    rear = -211.21;
  addWalls(walls, ring, ground - 0.6, eave);
  // Carry the fascia along the side walls only. A continuous cornice
  // across the gable would bisect the arched south window.
  for (const x of [476.89, 552.39]) {
    addBox(
      trim,
      { x: x - 0.49, y: eave - 0.43, z: -204.6 },
      { x: 0.98, y: 0, z: 0 },
      { x: 0, y: 0.49, z: 0 },
      { x: 0, y: 0, z: 120.4 },
    );
  }
  for (const z of [front, rear]) {
    const a = { x: cx - 37.8, y: eave, z },
      b = { x: cx + 37.8, y: eave, z },
      c = { x: cx, y: ridge, z };
    walls.face([a, b, c, c], { x: 0, y: 0, z: z === front ? 1 : -1 });
  }
  for (const side of [-1, 1]) {
    function slope(bucket: Bucket, u: number, v: number, a: number, b: number, lift: number) {
      const point = (s: number, z: number) => ({
        x: cx + side * s,
        y: ridge + lift - (s * (ridge - eave)) / 38.5,
        z,
      });
      bucket.face([point(u, a), point(v, a), point(v, b), point(u, b)], { x: side * 0.4, y: 1, z: 0 });
    }
    slope(tile, 0, 38.5, rear - 0.6, front + 0.6, 0);
    for (let i = 0; i < 17; i++) {
      const z = rear + 11 + i * 6.25;
      slope(doors, 2.5, 32, z, z + 6.06, 0.14);
      slope(trim, 2.55, 31.95, z, z + 0.055, 0.17);
    }
    const x = cx + side * 37.74;
    for (let k = 0; k < 20; k++) {
      const z = front - 7 - k * 5.6;
      pushBay(glass, x + side * 0.17, eave - 3.16, z, 0, side, -side, 0, 2.25, 4.5, 1);
    }
  }
  // Dark arch with radial divisions and horizontal rails above the portal.
  const point = (x: number, y: number, z: number) => ({ x: cx + x, y: field + y, z: front + z });
  const radius = 13.8;
  const high = (u: number) => 5.4 + Math.sqrt(Math.max(0, radius ** 2 - u * u));
  const outward = { x: 0, y: 0, z: 1 };
  for (let i = 0; i < 48; i++) {
    const a = radius * Math.cos(((i + 1) * Math.PI) / 48),
      b = radius * Math.cos((i * Math.PI) / 48);
    doors.face(
      [point(a, 5.35, 0.06), point(b, 5.35, 0.06), point(b, high(b), 0.06), point(a, high(a), 0.06)],
      outward,
    );
    trim.face(
      [
        point(a, high(a), 0.07),
        point(b, high(b), 0.07),
        point(b, high(b) + 0.25, 0.07),
        point(a, high(a) + 0.25, 0.07),
      ],
      outward,
    );
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.47;
    for (let row = 0; row < 4; row++) {
      const sill = 5.56 + 3.33 * row;
      const h = Math.min(3.16, high(Math.abs(x) + 1.19) - sill - 0.12);
      if (h > 0.35) pushBay(glass, cx + x, field + sill + h / 2, front + 0.09, -1, 0, 0, -1, 2.31, h, 1);
    }
  }
  addBox(
    doors,
    point(-2.78, -0.15, 0),
    { x: 5.56, y: 0, z: 0 },
    { x: 0, y: 4.86, z: 0 },
    { x: 0, y: 0, z: 0.13 },
  );
  for (const s of [-1, 1]) {
    pushBay(glass, cx + s * 1.35, field + 2.29, front + 0.145, -1, 0, 0, -1, 2.53, 4.38, 1);
    for (let i = 0; i < 4; i++)
      pushBay(glass, cx + s * (19 + i * 4.7), field + 6, front + 0.08, -1, 0, 0, -1, 4.56, 4.65, 1);
  }
}

// Gamow Tower. The plan, roof breaks and service core follow OSM parts
// 571146910 and 1353020700–704. The grid and high observation windows
// are proportioned from CU's aerial photograph libraries_cc24_2.jpg.
function addGamow(walls: Bucket, trim: Bucket, tile: Bucket, glass: Bay[], base: number) {
  const center = { x: 257.74, z: 64.9 };
  const tower = square(center, 17.7);
  addWalls(walls, tower, base - 0.65, base + 36);
  addCornice(trim, tower, base + 36);
  const upper = square(center, 6.34);
  addWalls(trim, upper, base + 39.8, base + 41);
  addBox(
    trim,
    { x: 254.5, y: base + 40.95, z: 61.65 },
    { x: 6.5, y: 0, z: 0 },
    { x: 0, y: 0.17, z: 0 },
    { x: 0, y: 0, z: 6.5 },
  );
  const eaves = square(center, 18.6);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const a = tower[i],
      b = tower[j];
    const dx = (b.x - a.x) / 17.7,
      dz = (b.z - a.z) / 17.7;
    tile.face(
      [
        { ...eaves[i], y: base + 36 },
        { ...eaves[j], y: base + 36 },
        { ...upper[j], y: base + 40 },
        { ...upper[i], y: base + 40 },
      ],
      { x: dz, y: 1, z: -dx },
    );
    function band(u: number, y: number, w: number, h: number) {
      addBox(
        trim,
        { x: a.x + dx * u, y: base + y, z: a.z + dz * u },
        { x: dx * w, y: 0, z: dz * w },
        { x: 0, y: h, z: 0 },
        { x: dz * 0.16, y: 0, z: -dx * 0.16 },
      );
    }
    for (let k = 0; k <= 6; k++) band(k * 2.95 - 0.085, 0, 0.17, 35.9);
    for (let floor = 0; floor < 12; floor++) {
      band(-0.14, floor * 3, 17.98, 0.16);
      for (let k = 0; k < 6; k++) {
        const u = (k + 0.5) * 2.95;
        const top = floor === 11;
        pushBay(
          glass,
          a.x + dx * u + dz * 0.07,
          base + floor * 3 + 1.65,
          a.z + dz * u - dx * 0.07,
          dx,
          dz,
          -dz,
          dx,
          top ? 2.68 : 1.13,
          top ? 2.37 : 1.93,
          1,
        );
      }
    }
  }
}

function addOldMainPorch(walls: Bucket, trim: Bucket, tile: Bucket, columns: Matrix4[], y0: number) {
  const doorX = -213.15;
  const wallZ = -48.55;
  const depth = 3.15;
  const width = 12.2;
  const x0 = doorX - width / 2;
  const base = y0 + 0.06;
  addBox(
    walls,
    { x: x0, y: base, z: wallZ },
    { x: width, y: 0, z: 0 },
    { x: 0, y: 0.32, z: 0 },
    { x: 0, y: 0, z: depth },
  );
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
    addBox(
      trim,
      { x: x - 0.48, y: base + 0.32, z: wallZ + depth - 1.05 },
      { x: 0.96, y: 0, z: 0 },
      { x: 0, y: 0.22, z: 0 },
      { x: 0, y: 0, z: 0.96 },
    );
    addBox(
      trim,
      { x: x - 0.5, y: base + 0.54 + shaftH, z: wallZ + depth - 1.08 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0.28, z: 0 },
      { x: 0, y: 0, z: 1 },
    );
  }
  const beamY = base + 0.54 + shaftH + 0.28;
  addBox(
    trim,
    { x: x0, y: beamY, z: wallZ + 0.15 },
    { x: width, y: 0, z: 0 },
    { x: 0, y: 0.48, z: 0 },
    { x: 0, y: 0, z: depth - 0.05 },
  );
  addBox(
    tile,
    { x: x0 - 0.25, y: beamY + 0.48, z: wallZ },
    { x: width + 0.5, y: 0, z: 0 },
    { x: 0, y: 0.16, z: 0 },
    { x: 0, y: 0, z: depth + 0.35 },
  );
}

function addOldMainTower(walls: Bucket, tile: Bucket, trim: Bucket, doors: Bucket, ring: Pt[], y0: number) {
  const c = centroid(ring);
  const s = 6.2;
  const foot = y0 + 10.4;
  const top = y0 + 19.6;
  addBox(
    walls,
    { x: c.x - s / 2, y: foot, z: c.z - s / 2 },
    { x: s, y: 0, z: 0 },
    { x: 0, y: top - foot, z: 0 },
    { x: 0, y: 0, z: s },
  );
  addCornice(trim, square(c, s), top);
  addPyramid(tile, square(c, s), top, 4.6, 0.4);
  addBox(
    doors,
    { x: c.x + s / 2 - 0.04, y: foot + 2.2, z: c.z - 0.55 },
    { x: 0.16, y: 0, z: 0 },
    { x: 0, y: 2.4, z: 0 },
    { x: 0, y: 0, z: 1.1 },
  );
  addBox(
    doors,
    { x: c.x - 0.55, y: foot + 2.2, z: c.z + s / 2 - 0.04 },
    { x: 1.1, y: 0, z: 0 },
    { x: 0, y: 2.4, z: 0 },
    { x: 0, y: 0, z: 0.16 },
  );
}

function square(c: Pt, s: number): Pt[] {
  return [
    { x: c.x - s / 2, z: c.z - s / 2 },
    { x: c.x + s / 2, z: c.z - s / 2 },
    { x: c.x + s / 2, z: c.z + s / 2 },
    { x: c.x - s / 2, z: c.z + s / 2 },
  ];
}

// Octagonal stair towers straddle the corners of Macky's recessed entrance.
function octagon(cx: number, cz: number, radius: number) {
  return Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) * Math.PI) / 4;
    return { x: cx + Math.cos(a) * radius, z: cz + Math.sin(a) * radius };
  });
}
export const mackyTurrets = [-182.75, -142.1].map((x) => octagon(x, -114.8, 2.42));

/** South elevation after the 1952 and present-day Wikimedia Commons views.
 * All heights and individual tracery dimensions are photographic estimates. */
function addMacky(walls: Bucket, tile: Bucket, trim: Bucket, doors: Bucket, ring: Pt[], y0: number) {
  const body = clipZ(ring, -129, "le");
  mass(walls, tile, trim, body, y0 - 2, 17.9, 4.8);
  const front = clipZ(ring, -133, "ge");
  const center = clipX(clipX(front, -182.89, "ge"), -142.01, "le");
  addWalls(walls, center, y0 - 2.4, y0 + 22.8);
  addSouthGable(walls, center, y0 + 22.8, 9.3, 0);
  const mid = -162.45;

  function block(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: y0 + y, z: z - d },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  function rake(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, slope: number) {
    addBox(
      bucket,
      { x, y: y0 + y, z: z - 0.38 },
      { x: w, y: slope * w, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: 0.46 },
    );
  }

  // A pair of quadratic curves meets at a pointed crown. Keep each wedge in
  // the existing stone and shadow batches instead of drawing separate meshes.
  function arch(bucket: Bucket, x: number, y: number, z: number, r: number, rise: number, thickness: number) {
    for (const sign of [-1, 1]) {
      const point = (i: number, outer: boolean) => {
        const t = i / 9;
        const offset = outer ? thickness : 0;
        return {
          x: x + sign * (r + offset) * (1 - t * t),
          y: y0 + y + (rise + offset) * t * (1.55 - 0.55 * t),
          z,
        };
      };
      for (let i = 0; i < 9; i++) {
        const a = point(i, false),
          b = point(i + 1, false);
        if (thickness > 0) {
          bucket.face([a, b, point(i + 1, true), point(i, true)], { x: 0, y: 0, z: 1 });
        } else {
          const sill = { x: b.x, y: y0 + y, z };
          bucket.face([a, b, sill, i === 0 ? sill : { x: a.x, y: y0 + y, z }], { x: 0, y: 0, z: 1 });
        }
      }
    }
  }
  function opening(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    lift: number,
    count: number,
    portal = false,
  ) {
    const r = w / 2;
    block(doors, x, y, z, w, h, 0.32);
    arch(doors, x, y + h, z, r, lift, 0);
    arch(trim, x, y + h, z + 0.12, r, lift, 0.46);
    arch(doors, x, y + h, z + 0.15, r + 0.46, lift + 0.46, 0.08);
    for (const s of [-1, 1]) block(trim, x + s * (r + 0.21), y, z + 0.17, 0.46, h, 0.48);
    block(trim, x, y - 0.19, z + 0.25, w + 1.28, 0.28, 0.6);
    const bay = w / count;
    const spring = portal ? h - 0.09 : h - 0.6;
    for (let i = 0; i < count; i++) {
      const offset = -r + (i + 0.5) * bay;
      const inner = Math.min(1.48, lift * 0.7);
      arch(trim, x + offset, y + spring, z + 0.15, bay / 2 - 0.07, inner, 0.16);
      if (portal) {
        // Round tracery in each fanlight.
        for (let j = 0; j < 24; j++) {
          const t = (j * Math.PI) / 12;
          const point = (angle: number, radius: number) => ({
            x: x + offset + radius * Math.cos(angle),
            y: y0 + y + h + 0.48 + radius * Math.sin(angle),
            z: z + 0.17,
          });
          trim.face(
            [point(t, 0.84), point(t, 0.99), point(t + Math.PI / 12, 0.99), point(t + Math.PI / 12, 0.84)],
            { x: 0, y: 0, z: 1 },
          );
        }
        block(trim, x + offset, y, z + 0.04, bay - 0.08, h - 0.5, 0.11);
        for (let j = -3; j <= 3; j++)
          block(trim, x + offset + (j * bay) / 8, y, z + 0.088, 0.055, h - 0.5, 0.08);
        // Recessed pairs of panelled leaves and a central bronze pull.
        block(doors, x + offset, y, z + 0.136, 0.041, h - 0.5, 0.045);
        for (const s of [-1, 1]) {
          block(doors, x + offset + s * 0.136, y + 0.93, z + 0.17, 0.053, 0.56, 0.095);
          for (const yy of [0.42, 2.13]) {
            block(trim, x + offset + s * bay * 0.25, y + yy, z + 0.163, bay * 0.38, 1.38, 0.062);
          }
        }
      } else {
        block(trim, x + offset, y + h * 0.51, z + 0.1, bay, 0.75, 0.19);
        for (let j = 1; j <= 9; j++) block(walls, x + offset, y + (h * j) / 10, z + 0.02, bay, 0.033, 0.08);
      }
      if (i !== 0) block(trim, x + offset - bay / 2, y, z + 0.15, 0.18, h + 0.1, 0.33);
    }
  }

  // Three entry arches and a six-light window between the lancets.
  const face = -119.29;
  for (const s of [-1, 0, 1]) opening(mid + s * 12.45, 0.09, face, 8.22, 4.52, 2.32, 2, true);
  opening(mid, 9.74, face, 11.26, 9.39, 3.35, 6);
  for (const s of [-1, 1]) opening(mid + s * 12.68, 9.74, face, 2.75, 9.25, 2.23, 1);
  block(trim, mid, 7.74, face + 0.3, 41, 0.25, 0.65);
  block(walls, mid, 8, face + 0.26, 41, 0.82, 0.68);
  for (let i = -7; i <= 7; i++) {
    block(walls, mid + i * 2.66, 8.82, face + 0.26, 1.32, 0.74, 0.72);
    block(trim, mid + i * 2.66, 9.56, face + 0.34, 1.45, 0.14, 0.86);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = mid + s * i * 3;
      const y = 32.06 - i * 1.36;
      rake(walls, x, y - 0.15, face, s * 1.65, 1.37, -s * 0.45);
      rake(trim, x, y + 1.22, face + 0.055, s * 1.65, 0.16, -s * 0.45);
    }
    rake(trim, mid, 30.29, face, 20.41 * s, 0.28, -s * 0.45);

    const shaft = clipX(front, s < 0 ? -182.92 : -141.97, s < 0 ? "le" : "ge");
    addWalls(walls, shaft, y0 - 2.3, y0 + 33.45);
    addCornice(trim, shaft, y0 + 33.48);
    addHip(tile, shaft, y0 + 33.51, 0.38, 0);
    const cx = s < 0 ? -189.76 : -135.33;
    const z = -113.76;
    opening(cx, 0.09, z, 7.22, 4.52, 2.3, 2, true);
    opening(cx, 9.74, z, 6.55, 9.4, 2.61, 4);
    for (const y of [7.8, 23.69, 31.99]) block(trim, cx, y, z + 0.23, 13.74, 0.38, 0.72);
    for (const dx of [-2.31, -0.77, 0.77, 2.31]) {
      block(trim, cx + dx, 25.03, z + 0.03, 1.55, 5.73, 0.39);
      block(doors, cx + dx, 25.26, z + 0.084, 1.16, 5.15, 0.12);
      block(trim, cx + dx, 28.54, z + 0.2, 1.56, 0.21, 0.24);
    }
    block(trim, cx, 30.75, z + 0.27, 7.4, 0.44, 0.61);
    for (let i = -4; i <= 4; i++) {
      const h = 2.1 + (i % 3 === 0 ? 0.99 : 0);
      block(trim, cx + i * 1.49, 32.36, z + 0.08, 1.47, h, 0.61);
      block(walls, cx + i * 1.49, 32.56, z + 0.11, 1.18, h - 0.65, 0.18);
      block(trim, cx + i * 1.49, 32.55, z + 0.13, 0.94, h - 0.78, 0.16);
    }
    const turret = mackyTurrets[s < 0 ? 0 : 1];
    const tx = s < 0 ? -182.75 : -142.1;
    addWalls(walls, turret, y0 - 2.34, y0 + 37.28);
    for (const y of [8.07, 19.8, 27.5, 36.78]) {
      addWalls(trim, octagon(tx, -114.8, 2.62), y0 + y, y0 + y + 0.29);
    }
    addWalls(trim, octagon(tx, -114.8, 2.72), y0 + 37, y0 + 38.15, 2.6);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      block(trim, tx + 2.09 * Math.cos(a), 38.14, -114.25 + 2.09 * Math.sin(a), 1.08, 0.83, 1.1);
    }
    for (const y of [2.42, 15.63, 21.44, 29.14]) {
      block(trim, tx, y, -112.44, 1.16, 3.01, 0.24);
      block(doors, tx, y + 0.17, -112.39, 0.51, 2.51, 0.11);
    }
  }
}

/**
 * Baker's south entrance. CU Living's baker_exterior_20160831_001_2
 * shows the flat projecting porch, grouped lights, and taller tiled ridge
 * behind. The porch and two wings follow the south returns of way 28775916.
 * Reuse the core wall, tile, trim and sash batches throughout.
 */
function addBaker(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  ring: Pt[],
  y0: number,
  glass: Bay[],
) {
  const center = 258.5;
  const porch = 221.47;
  const recess = 217.07;
  const eave = 11.42;
  function rect(x: number, z: number, w: number, d: number) {
    return [
      { x: x - w / 2, z: z - d / 2 },
      { x: x + w / 2, z: z - d / 2 },
      { x: x + w / 2, z: z + d / 2 },
      { x: x - w / 2, z: z + d / 2 },
    ];
  }
  // Z is the southern face, Y the bottom of the course.
  function block(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: y0 + y, z: z - d },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  function light(x: number, y: number, z: number, w: number, h: number, frame = true) {
    if (frame) block(trim, x, y - 0.12, z + 0.14, w + 0.28, h + 0.26, 0.26);
    block(doors, x, y, z + 0.16, w, h, 0.1);
    // South-facing, so local negative Z (sash front) points toward the field.
    pushBay(glass, x, y0 + y + h / 2, z + 0.167, -1, 0, 0, -1, w - 0.11, h - 0.11, 1);
    if (w > 1.26) {
      block(doors, x, y, z + 0.199, 0.048, h, 0.05);
      block(doors, x, y + h / 2, z + 0.195, w, 0.044, 0.05);
    }
  }
  addWalls(walls, ring, y0 - 3, y0 + eave);
  // Separate roofs keep the open east and west courts free of roof fans.
  for (const side of [-1, 1]) {
    const x = center + side * 29.05;
    const end = side < 0 ? 228.25 : 228.74;
    const stack = center + side * 19.5;
    for (const z of [183, end - 5.88]) {
      const wing = rect(x, z, 32.3, 11.95);
      addCornice(trim, wing, y0 + eave);
      addHip(tile, wing, y0 + eave, 2.55, 0.63);
      const tip = rect(x + side * 16.7, z, 5.6, 7.62);
      addHip(tile, tip, y0 + eave, 1.3, 0.26);
    }
    for (const height of [3.42, 10.83]) {
      block(trim, x, height, end + 0.21, 31.7, 0.139, 0.37);
      const wallX = side < 0 ? 244.84 : 271.77;
      block(trim, wallX, height, end, 0.31, 0.139, end - 217);
    }
    // Upper gabled section and the paired vents above the two side returns.
    const gable = rect(stack, 202.8, 11.65, 28.12);
    addWalls(walls, gable, y0 + eave - 0.15, y0 + 14.24);
    addSouthGable(walls, gable, y0 + 14.24, 2.17, 0);
    const ridge = rect(stack, 202.8, 11.73, 28.44);
    for (const slope of [-1, 1]) {
      const outer = stack + slope * 5.97;
      const a = { x: outer, y: y0 + 14.26, z: ridge[0].z };
      const b = { x: stack, y: y0 + 16.47, z: ridge[0].z };
      tile.face([a, b, { ...b, z: ridge[2].z }, { ...a, z: ridge[2].z }], { x: slope, y: 1, z: 0 });
    }
    const vent = stack + side * 0.37;
    block(walls, vent, 14.21, 216.91, 3.7, 4.39, 2.26);
    for (const dx of [-1.01, 0, 1.01]) block(doors, vent + dx, 17.02, 216.99, 0.63, 1.05, 0.19);
    block(trim, vent, 18.37, 217.05, 3.88, 0.23, 2.51);
    block(tile, vent, 18.59, 217.13, 4.08, 0.15, 2.65);
    // Four tall reading-room lights fill each setback.
    const wing = center + side * 9.2;
    block(trim, wing, 6.83, recess + 0.12, 8.03, 2.72, 0.29);
    for (const dx of [-2.93, -0.98, 0.98, 2.93]) {
      light(wing + dx, 7.05, recess, 1.57, 2.26, false);
      light(wing + dx, 3.87, recess, 1.19, 2.01);
      // Deep lower openings and their raised sandstone lintels.
      light(wing + dx, 1.18, recess, 1.05, 1.03, false);
      block(trim, wing + dx, 2.25, recess + 0.21, 1.34, 0.12, 0.29);
    }
    block(trim, wing, 3.07, recess + 0.19, 8.09, 0.14, 0.34);
    block(trim, wing, 9.63, recess + 0.26, 8.09, 0.166, 0.41);
    block(trim, wing, 11.33, recess + 0.19, 8.1, 0.154, 0.36);
  }
  const bridge = rect(center, 204.63, 27.14, 16.74);
  addWalls(walls, bridge, y0 + eave - 0.12, y0 + 13.96);
  addHip(tile, bridge, y0 + 13.96, 2.77, 0.45);
  block(trim, center, 13.78, 213.16, 27.12, 0.21, 0.37);
  for (const dx of [-11.54, -7.41, -3.29, 3.29, 7.41, 11.54]) light(center + dx, 11.83, 213.04, 1.1, 1.51);
  // Low roof of the projecting bays, with a raised central ventilation stack.
  block(trim, center, eave, porch, 10.38, 0.11, 8.63);
  block(trim, center, eave, recess, 27.1, 0.08, 4.12);
  block(walls, center, 13.79, 213.38, 3.44, 3.01, 2.67);
  block(trim, center, 16.64, 213.48, 3.62, 0.18, 2.85);
  block(tile, center, 16.82, 213.51, 3.73, 0.12, 2.92);
  block(doors, center, 14.06, 213.41, 0.39, 1.96, 0.13);

  // Three clerestory bays, the elongated central light, and entry below.
  block(trim, center, 10.31, porch + 0.24, 10.59, 0.24, 0.45);
  block(trim, center, 7.54, porch + 0.146, 6.6, 2.72, 0.32);
  for (const dx of [-2.08, 0, 2.08]) light(center + dx, 7.77, porch, 1.65, 2.21, false);
  light(center, 3.16, porch, 1.89, 3.04);
  // Thin iron guard across the central upper door in CU Living's south elevation.
  for (const height of [3.29, 4.14]) block(doors, center, height, porch + 0.242, 2.29, 0.053, 0.062);
  for (let i = -7; i <= 7; i++) block(doors, center + i * 0.156, 3.16, porch + 0.234, 0.029, 1, 0.03);
  for (const side of [-1, 1]) block(doors, center + side * 1.1, 4.14, porch + 0.242, 0.052, 0.053, 0.31);
  block(trim, center, 6.44, porch + 0.33, 5.97, 0.25, 0.5);
  block(trim, center, 2.89, porch + 0.28, 9.67, 0.27, 0.48);
  for (const side of [-1, 1]) {
    light(center + side * 2.13, 4.04, porch, 1.18, 1.99);
    for (const dx of [2.08, 3.65]) light(center + side * dx, 0.73, porch, 1.25, 1.91);
    block(trim, center + side * 1.19, -0.25, porch + 0.25, 0.31, 3.15, 0.48);
    block(doors, center + side * 1.28, 1.98, porch + 0.34, 0.18, 0.49, 0.27);
    block(trim, center + side * 1.28, 2.04, porch + 0.346, 0.143, 0.34, 0.05);
  }
  block(doors, center, -0.23, porch + 0.121, 2.13, 3.09, 0.25);
  for (const side of [-1, 1]) {
    light(center + side * 0.505, 0.53, porch, 0.88, 1.96, false);
    block(trim, center + side * 0.114, 0.97, porch + 0.24, 0.042, 0.51, 0.11);
  }
}

// The south extension and field elevation of Imig share a tall concert
// volume. Sizes are inferred from CU Music's two exterior views, fitted
// inside the existing OSM outline. Keep the original west and north walls.
function musicWing(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  grade: (x: number, z: number) => number,
) {
  const base = grade(162, 338.84);
  function block(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: base + y - h / 2, z: z - d / 2 },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  function volume(x0: number, x1: number, z0: number, z1: number, h: number, rise: number) {
    const ring = [
      { x: x0, z: z0 },
      { x: x1, z: z0 },
      { x: x1, z: z1 },
      { x: x0, z: z1 },
    ];
    addWalls(walls, ring, base - 3.2, base + h);
    addSouthGable(tile, ring, base + h, rise, 0.15);
    for (const x of [x0, x1]) block(doors, x, h, z0 + (z1 - z0) / 2, 0.25, 0.17, z1 - z0 + 0.2);
  }
  // Fly tower, recital hall and lower east rehearsal rooms. Leave the
  // mapped service recess between z=312 and 317 clear.
  volume(153, 175.8, 273.5, 338.98, 16.6, 2.1);
  volume(175.8, 184.1, 302.5, 338.79, 8.84, 1.32);
  volume(175.9, 191.2, 274.7, 286.6, 7.3, 1.24);
  volume(159, 181, 286, 319, 21.6, 1.4);
  volume(176, 190.6, 287, 328, 17, 1.35);
  volume(184, 199.08, 317.56, 338.72, 10.15, 1.48);
  volume(181, 197.32, 282.79, 311.92, 10.32, 1.55);
  function south(x: number, y: number, w: number, h: number, z: number) {
    block(trim, x, y, z, w + 0.34, h + 0.35, 0.245);
    pushBay(glass, x, base + y, z + 0.13, -1, 0, 0, -1, w, h, 1);
  }
  function east(z: number, y: number, w: number, h: number, x: number) {
    block(trim, x, y, z, 0.33, h + 0.37, w + 0.38);
    pushBay(glass, x + 0.18, base + y, z, 0, 1, -1, 0, w, h, 1);
  }
  // Tall framed stair window over the arcade. Pair two stacked sashes
  // so the glazing carries the narrow, repeating divisions of the photo.
  block(doors, 164.3, 1.8, 339.07, 21.4, 3.8, 0.23);
  for (const x of [154, 157.7, 161.95, 166.2, 170.5, 175.2]) block(walls, x, 1.69, 339.1, 0.86, 4.13, 0.39);
  for (const x of [159.7, 164.13, 168.4, 172.92]) south(x, 1.53, 2.21, 2.78, 339.14);
  block(trim, 159.72, 9.26, 339.25, 5.87, 11.86, 0.46);
  for (const s of [-1, 1])
    for (const h of [6.96, 12.06])
      pushBay(glass, 159.72 + s * 1.19, base + h, 339.496, -1, 0, 0, -1, 2.36, 5.07, 1);
  for (const x of [164.45, 167.24, 170.03, 172.82])
    for (const h of [6.21, 12.7]) south(x, h, 1.06, 2.27, 339.04);
  south(192.4, 5.17, 3.73, 6.39, 338.86);
  for (const x of [177.65, 180.15, 182.65]) for (const y of [2.33, 5.81]) south(x, y, 1.25, 2.1, 338.99);
  south(155.89, 12.3, 1.04, 2.43, 339.04);
  for (const z of [321.09, 328.05, 335.01]) {
    block(trim, 199.23, 4.48, z, 0.61, 7.36, 3.92);
    east(z, 4.92, 3.33, 6.14, 199.43);
  }
  for (const z of [285.01, 307.4]) east(z, 2.16, 2.16, 4.45, 197.64);
  // The lower roof and paired lights occupy the return between the east
  // rehearsal rooms. Keep the walking recess open.
  block(doors, 191.49, 0.54, 314.76, 0.14, 4.11, 4.91);
  for (const z of [313.7, 315.83]) east(z, 0.56, 1.67, 3.61, 191.51);
  block(trim, 191.51, 2.97, 314.76, 0.48, 0.46, 5.24);
  block(tile, 191.55, 3.29, 314.76, 0.63, 0.28, 5.29);
  for (const z of [284.98, 307.53]) east(z, 7.16, 1.58, 2.48, 197.51);
  // The central bays sit on a slight bow. Keep the upper row proud of
  // the curved wall instead of sinking back into the original footprint.
  block(walls, 198.2, 7.57, 296.62, 2.18, 3.65, 16.59);
  block(tile, 198.17, 9.53, 296.62, 2.73, 0.39, 16.84);
  for (let i = 0; i < 5; i++) east(290.18 + i * 2.96, 7.77, 1.05, 1.52, 199.34);
  // Recessed display bays and carved heads facing Farrand Field.
  block(walls, 198.41, 1.7, 296.62, 1.71, 8.21, 16.59);
  block(trim, 199.3, 5.63, 296.62, 0.47, 0.27, 16.93);
  for (let i = -2; i <= 2; i++) {
    block(trim, 199.32, 2.09, 296.62 + i * 3.21, 0.26, 6.98, 0.19);
    block(trim, 199.31, 5.34, 296.62 + i * 3.21, 0.43, 0.38, 0.56);
  }
  for (let i = -1.5; i < 2; i++) {
    const z = 296.62 + i * 3.21;
    block(trim, 199.34, 4.53, z, 0.22, 0.19, 2.7);
    for (let j = -2; j <= 2; j++) block(doors, 199.33, 4.97, z + j * 0.49, 0.12, 0.56, 0.35);
  }
  for (const z of [292, 296, 300, 304]) east(z, 14.37, 0.99, 2.12, 190.65);
  for (const z of [293, 298, 303, 308]) east(z, 18.94, 1.02, 1.96, 181.08);
}

// Farrand's inner west court has a shallow curved central bay. Keep trim
// close to the surveyed arc so the camera and the front walk stay clear.
function farrandCourt(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  grade: (x: number, z: number) => number,
  top: number,
) {
  const base = grade(426.49, 298.08);
  const volume = [
    { x: 426.6, z: 293.25 },
    { x: 431, z: 293.25 },
    { x: 431, z: 302.32 },
    { x: 426.6, z: 302.32 },
  ];
  addWalls(walls, volume, base - 0.8, top + 1.41);
  addHip(tile, volume, top + 1.41, 1.32, 0.16);
  function part(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: base + y - h / 2, z: z - d / 2 },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  for (const y of [3.83, 7.04, 10.5]) {
    part(trim, 426.44, y, 297.83, 0.36, 0.22, 9.27);
    for (const dz of [-2.77, 0, 2.77]) {
      const z = 297.83 + dz;
      part(trim, 426.42, y + 1.53, z, 0.19, 2.4, 1.73);
      pushBay(glass, 426.306, base + y + 1.53, z, 0, -1, 1, 0, 1.49, 2.14, 1);
    }
  }
  part(trim, 426.28, 13.47, 297.83, 0.54, 0.32, 9.47);
  // Balustrade beneath the main upper bay.
  for (const y of [4.14, 5.17]) part(trim, 426.15, y, 297.83, 0.33, 0.14, 4.73);
  for (let i = -6; i <= 6; i++) part(trim, 426.15, 4.65, 297.83 + i * 0.37, 0.12, 0.99, 0.105);
  for (const dz of [-2.9, -1.48, 1.48, 2.9]) part(trim, 426.41, 1.83, 298.08 + dz, 0.42, 4.02, 0.29);
  part(doors, 426.33, 3.53, 298.08, 0.27, 0.49, 4.6);
  // Shaded arched lights facing into the court from each return.
  for (const side of [-1, 1]) {
    const z = side > 0 ? 284.8 : 310.11;
    for (const x of [408.6, 412.1, 415.6, 419.1, 422.6]) {
      part(trim, x, 1.76, z, 2.45, 2.27, 0.28);
      pushBay(glass, x, base + 1.77, z + side * 0.158, -side, 0, 0, -side, 2.13, 2.07, 1);
      for (let i = 0; i < 12; i++) {
        function pt(n: number, r: number) {
          const angle = (n * Math.PI) / 12;
          return {
            x: x + Math.cos(angle) * r,
            y: base + 2.84 + Math.sin(angle) * r * 0.68,
            z: z + side * 0.163,
          };
        }
        const outward = { x: 0, y: 0, z: side };
        trim.face([pt(i, 1.09), pt(i, 1.24), pt(i + 1, 1.24), pt(i + 1, 1.09)], outward);
        doors.face([pt(i, 0), pt(i, 1.09), pt(i + 1, 1.09)], outward);
      }
    }
  }
}

// CU Coloradan's Koenig exterior shows a pale columned veranda, central
// gable and brick chimneys. The house sits outside the west walk boundary.
function koenigPorch(
  walls: Bucket,
  slate: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  base: number,
  eave: number,
) {
  function part(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: y - h / 2, z: z - d / 2 },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  part(trim, -418.06, base - 0.26, -139.4, 3.53, 1.36, 15.4);
  part(doors, -419.24, base + 1.73, -139.4, 0.32, 2.65, 1.81);
  for (const z of [-146.7, -143.32, -140.7, -138.1, -135.48, -132.32]) {
    part(trim, -416.65, base + 1.95, z, 0.29, 3.39, 0.29);
    part(trim, -416.65, base + 3.46, z, 0.53, 0.21, 0.53);
  }
  for (const sign of [-1, 1]) {
    part(trim, -416.65, base + 1.29, -139.4 + sign * 4.33, 0.16, 0.16, 5.96);
    for (let i = 0; i < 18; i++)
      part(trim, -416.65, base + 0.86, -139.4 + sign * (1.52 + i * 0.29), 0.074, 0.83, 0.074);
    part(walls, -426.3, eave + 0.83, -139.5 + sign * 6.3, 0.93, 4.38, 1.17);
    part(trim, -426.3, eave + 3.08, -139.5 + sign * 6.3, 1.2, 0.24, 1.39);
  }
  part(trim, -417.85, base + 3.73, -139.43, 3.76, 0.38, 15.95);
  part(slate, -417.85, base + 4, -139.43, 3.98, 0.18, 16.02);
  const front = -418.93;
  walls.face(
    [
      { x: front, y: eave - 0.8, z: -141.9 },
      { x: front, y: eave - 0.8, z: -136.9 },
      { x: front, y: eave + 2.6, z: -139.4 },
    ],
    { x: 1, y: 0, z: 0 },
  );
  for (const side of [-1, 1]) {
    const z = -139.4 + side * 2.83;
    slate.face(
      [
        { x: -418.56, y: eave - 0.61, z },
        { x: -418.56, y: eave + 2.91, z: -139.4 },
        { x: -425.65, y: eave + 2.91, z: -139.4 },
        { x: -425.65, y: eave - 0.61, z },
      ],
      { x: 0, y: 1, z: side },
    );
    pushBay(glass, -418.89, eave + 0.72, -139.4 + side * 0.48, 0, 1, -1, 0, 0.74, 1.08, 1);
  }
}
