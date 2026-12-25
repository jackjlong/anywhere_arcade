import { BufferGeometry, Float32BufferAttribute } from "three";
import type { CoreBuilding } from "./footprints.ts";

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

// District builders share these buffers. Only the renderer creates meshes.
export interface FacadeBatches {
  walls: Bucket;
  buff: Bucket;
  rose: Bucket;
  slate: Bucket;
  tile: Bucket;
  trim: Bucket;
  precast: Bucket;
  doors: Bucket;
  glass: Bay[];
  recesses: Bay[];
  frames: Bay[];
}

export interface Facade extends FacadeBatches {
  building: CoreBuilding;
  ring: Pt[];
  y0: number;
  datum: number;
  levels: number;
  hallEave: number;
  mains: Pt[];
  elevationAt: (x: number, z: number) => number;
}

export function groundOf(ring: Pt[], elevationAt: Facade["elevationAt"]) {
  let min = Infinity;
  for (const p of ring) min = Math.min(min, elevationAt(p.x, p.z));
  return Number.isFinite(min) ? min : 0;
}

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

/** A box square to the axes, from its low corner and size. */
export function cornerBox(b: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
  addBox(b, { x, y, z }, { x: w, y: 0, z: 0 }, { x: 0, y: h, z: 0 }, { x: 0, y: 0, z: d });
}

/** The same box from its centre. */
export function centredBox(b: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
  cornerBox(b, x - w / 2, y - h / 2, z - d / 2, w, h, d);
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

function square(c: Pt, s: number): Pt[] {
  return [
    { x: c.x - s / 2, z: c.z - s / 2 },
    { x: c.x + s / 2, z: c.z - s / 2 },
    { x: c.x + s / 2, z: c.z + s / 2 },
    { x: c.x - s / 2, z: c.z + s / 2 },
  ];
}

// Local +u follows the outline. Local +d points into the courtyard.
export function elevation(f: Facade, x: number, z: number, base: number, ax: number, az: number) {
  const point = (u: number, h: number, d: number) => ({
    x: x + ax * u + az * d,
    y: base + h,
    z: z + az * u - ax * d,
  });
  function course(
    bucket: Bucket,
    u: number,
    h: number,
    depth: number,
    w: number,
    height: number,
    thick: number,
  ) {
    addBox(
      bucket,
      point(u - w / 2, h, depth - thick),
      { x: w * ax, y: 0, z: w * az },
      { x: 0, y: height, z: 0 },
      { x: az * thick, y: 0, z: -ax * thick },
    );
  }
  function light(u: number, h: number, w: number, height: number, d = 0) {
    const bay = (list: Facade["glass"], depth: number, width: number, size: number, thickness: number) => {
      const p = point(u, h + height / 2, d + depth);
      pushBay(list, p.x, p.y, p.z, ax, az, -az, ax, width, size, thickness);
    };
    bay(f.recesses, 0.025, w + 0.22, height + 0.21, 0.16);
    bay(f.glass, 0.116, w, height, 1);
  }
  return { point, course, light };
}

export function roof(f: Facade, x: number, z: number, w: number, d: number, h: number, rise: number) {
  const ring = [
    { x: x - w / 2, z: z - d / 2 },
    { x: x + w / 2, z: z - d / 2 },
    { x: x + w / 2, z: z + d / 2 },
    { x: x - w / 2, z: z + d / 2 },
  ];
  addHip(f.tile, ring, h, rise, 0.64);
}

export {
  openRing,
  centroid,
  square,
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
