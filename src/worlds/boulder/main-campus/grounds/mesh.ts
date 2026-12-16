import { fromCoordinate, type LocalPoint } from "./coordinates.ts";
import type { GeoFeature, LineProps, RibbonMesh, RoadClass } from "./types.ts";

const MITER_LIMIT = 3;

function hypot(x: number, z: number): number {
  return Math.hypot(x, z);
}

function dedupe(points: LocalPoint[], closedTol = 0.04): { points: LocalPoint[]; closed: boolean } {
  const cleaned: LocalPoint[] = [];
  for (const point of points) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || hypot(point.x - prev.x, point.z - prev.z) > 0.02) cleaned.push(point);
  }
  if (cleaned.length < 2) return { points: cleaned, closed: false };
  const closed = hypot(cleaned[0].x - cleaned[cleaned.length - 1].x, cleaned[0].z - cleaned[cleaned.length - 1].z) < closedTol;
  const pointsOut = closed ? cleaned.slice(0, -1) : cleaned;
  return { points: pointsOut.length >= 2 ? pointsOut : cleaned, closed: closed && pointsOut.length >= 3 };
}

interface Offset {
  lx: number;
  lz: number;
  rx: number;
  rz: number;
  y: number;
  cx: number;
  cz: number;
}

function offsets(points: LocalPoint[], half: number, closed: boolean): Offset[] {
  const n = points.length;
  const out: Offset[] = [];
  const dir = (i: number, j: number): [number, number] => {
    const dx = points[j].x - points[i].x;
    const dz = points[j].z - points[i].z;
    const length = hypot(dx, dz) || 1;
    return [dx / length, dz / length];
  };
  for (let i = 0; i < n; i++) {
    const prev = closed ? (i - 1 + n) % n : Math.max(i - 1, 0);
    const next = closed ? (i + 1) % n : Math.min(i + 1, n - 1);
    const [ax, az] = !closed && i === 0 ? dir(i, next) : dir(prev, i);
    const [bx, bz] = !closed && i === n - 1 ? dir(prev, i) : dir(i, next);
    const lax = -az;
    const laz = ax;
    const lbx = -bz;
    const lbz = bx;
    let mx = lax + lbx;
    let mz = laz + lbz;
    const mlen = hypot(mx, mz);
    let ox: number;
    let oz: number;
    let scale: number;
    if (mlen < 1e-5) {
      ox = lax;
      oz = laz;
      scale = half;
    } else {
      ox = mx / mlen;
      oz = mz / mlen;
      const denom = ox * lax + oz * laz;
      const limit = half * MITER_LIMIT;
      if (Math.abs(denom) < 1 / MITER_LIMIT) {
        scale = denom < 0 ? -limit : limit;
      } else {
        scale = half / denom;
        if (scale > limit) scale = limit;
        if (scale < -limit) scale = -limit;
      }
    }
    const point = points[i];
    out.push({
      lx: point.x + ox * scale,
      lz: point.z + oz * scale,
      rx: point.x - ox * scale,
      rz: point.z - oz * scale,
      y: point.y,
      cx: point.x,
      cz: point.z,
    });
  }
  return out;
}

function pushTri(
  positions: number[],
  indices: number[],
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
): void {
  const base = positions.length / 3;
  positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  indices.push(base, base + 1, base + 2);
}

/** Ribbon along a centerline. Width is full width in meters. Y is up. */
export function buildRibbon(points: LocalPoint[], widthM: number): { positions: Float32Array; normals: Float32Array; indices: Uint32Array } | null {
  if (!(widthM > 0)) return null;
  const { points: pts, closed } = dedupe(points);
  if (pts.length < 2) return null;
  const shape = offsets(pts, widthM / 2, closed);
  const positions: number[] = [];
  const indices: number[] = [];
  const n = shape.length;
  const segments = closed ? n : n - 1;
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % n;
    const a = shape[i];
    const b = shape[j];
    const leftA: [number, number, number] = [a.lx, a.y, a.lz];
    const rightA: [number, number, number] = [a.rx, a.y, a.rz];
    const leftB: [number, number, number] = [b.lx, b.y, b.lz];
    const rightB: [number, number, number] = [b.rx, b.y, b.rz];
    pushTri(positions, indices, leftA, rightA, leftB);
    pushTri(positions, indices, rightA, rightB, leftB);
  }
  const pos = new Float32Array(positions);
  const normals = new Float32Array(pos.length);
  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t] * 3;
    const i1 = indices[t + 1] * 3;
    const i2 = indices[t + 2] * 3;
    const ax = pos[i1] - pos[i0];
    const ay = pos[i1 + 1] - pos[i0 + 1];
    const az = pos[i1 + 2] - pos[i0 + 2];
    const bx = pos[i2] - pos[i0];
    const by = pos[i2 + 1] - pos[i0 + 1];
    const bz = pos[i2 + 2] - pos[i0 + 2];
    let nx = ay * bz - az * by;
    let ny = az * bx - ax * bz;
    let nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    for (const index of [i0, i1, i2]) {
      normals[index] += nx;
      normals[index + 1] += ny;
      normals[index + 2] += nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= len;
    normals[i + 1] /= len;
    normals[i + 2] /= len;
  }
  return { positions: pos, normals, indices: new Uint32Array(indices) };
}

export function lineFeatureMesh(feature: GeoFeature<LineProps>, yBias = 0): RibbonMesh | null {
  const coords = feature.geometry.coordinates as number[][];
  const points = coords.map((position) => {
    const point = fromCoordinate(position);
    point.y += yBias;
    return point;
  });
  const mesh = buildRibbon(points, feature.properties.width_m);
  if (!mesh) return null;
  return {
    osmId: feature.properties.osm_id,
    name: feature.properties.name,
    class: feature.properties.class,
    surface: feature.properties.surface,
    widthM: feature.properties.width_m,
    positions: mesh.positions,
    normals: mesh.normals,
    indices: mesh.indices,
  };
}

/** Ear-clip a simple ring in the east/south plane. Ring may repeat the first point. */
export function triangulateRing(points: LocalPoint[]): { positions: Float32Array; normals: Float32Array; indices: Uint32Array } | null {
  const { points: ring } = dedupe(points, 0.04);
  const n = ring.length;
  if (n < 3) return null;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    area += a.x * b.z - b.x * a.z;
  }
  const verts = area < 0 ? ring.slice().reverse() : ring.slice();
  const index = verts.map((_, i) => i);
  const triangles: number[] = [];
  const pointInTri = (p: LocalPoint, ia: number, ib: number, ic: number) => {
    const a = verts[ia];
    const b = verts[ib];
    const c = verts[ic];
    const v0x = c.x - a.x;
    const v0z = c.z - a.z;
    const v1x = b.x - a.x;
    const v1z = b.z - a.z;
    const v2x = p.x - a.x;
    const v2z = p.z - a.z;
    const dot00 = v0x * v0x + v0z * v0z;
    const dot01 = v0x * v1x + v0z * v1z;
    const dot02 = v0x * v2x + v0z * v2z;
    const dot11 = v1x * v1x + v1z * v1z;
    const dot12 = v1x * v2x + v1z * v2z;
    const denom = dot00 * dot11 - dot01 * dot01;
    if (Math.abs(denom) < 1e-12) return false;
    const u = (dot11 * dot02 - dot01 * dot12) / denom;
    const v = (dot00 * dot12 - dot01 * dot02) / denom;
    return u > 1e-8 && v > 1e-8 && u + v < 1 - 1e-8;
  };
  let guard = 0;
  while (index.length > 3 && guard < 10000) {
    guard += 1;
    let clipped = false;
    for (let i = 0; i < index.length; i++) {
      const ia = index[(i - 1 + index.length) % index.length];
      const ib = index[i];
      const ic = index[(i + 1) % index.length];
      const ear = (verts[ib].x - verts[ia].x) * (verts[ic].z - verts[ia].z) - (verts[ib].z - verts[ia].z) * (verts[ic].x - verts[ia].x);
      if (ear <= 1e-8) continue;
      let contains = false;
      for (const other of index) {
        if (other === ia || other === ib || other === ic) continue;
        if (pointInTri(verts[other], ia, ib, ic)) {
          contains = true;
          break;
        }
      }
      if (contains) continue;
      triangles.push(ia, ib, ic);
      index.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) return null;
  }
  if (index.length === 3) triangles.push(index[0], index[1], index[2]);
  const positions = new Float32Array(verts.length * 3);
  for (let i = 0; i < verts.length; i++) {
    positions[i * 3] = verts[i].x;
    positions[i * 3 + 1] = verts[i].y;
    positions[i * 3 + 2] = verts[i].z;
  }
  const indices = new Uint32Array(triangles);
  const normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  return { positions, normals, indices };
}

export function horizontalArea(mesh: { positions: Float32Array; indices: Uint32Array }): number {
  let area = 0;
  const p = mesh.positions;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const i0 = mesh.indices[t] * 3;
    const i1 = mesh.indices[t + 1] * 3;
    const i2 = mesh.indices[t + 2] * 3;
    const ax = p[i1] - p[i0];
    const az = p[i1 + 2] - p[i0 + 2];
    const bx = p[i2] - p[i0];
    const bz = p[i2 + 2] - p[i0 + 2];
    area += Math.abs(ax * bz - az * bx) * 0.5;
  }
  return area;
}

export function lineLength(points: LocalPoint[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }
  return length;
}

export function roadClassOf(value: string): RoadClass | null {
  if (value === "arterial" || value === "street" || value === "path" || value === "cycle") return value;
  return null;
}
