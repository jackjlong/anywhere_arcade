import {
  BoxGeometry,
  BufferGeometry,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";
import { outwardSash } from "./landmarkMesh.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];
type Rect = { x0: number; z0: number; x1: number; z1: number };

// OSM Kittredge Complex halls. Buckingham, Andrews, Arnett, Smith,
// Kittredge Central, and Kittredge West all share red clay barrel-tile
// roofs (`#a46351` terracotta language, confirmed by summer photos) over
// Lyons sandstone walls. West joins sandstone wings with cantilevered
// 2-story glass links over recessed ground floors; those links keep a
// flat fascia roof. Central has a glazed skybridge with a flat panel
// roof and limestone-capped terrace stairs. Arnett, Smith, and
// Buckingham slat skybridges keep flat roofs clear above paths.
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

// West glass links sit on the OSM necks where sandstone wings meet.
const westLinks: Rect[] = [
  { x0: 552.0, z0: 627.2, x1: 569.9, z1: 641.6 },
  { x0: 556.6, z0: 657.8, x1: 566.6, z1: 667.8 },
];

function signedArea(ring: Ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [u, v] = ring[(i + 1) % ring.length];
    area += x * v - u * z;
  }
  return area / 2;
}

function inside(ring: Ring, x: number, z: number) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) hit = !hit;
  }
  return hit;
}

function unique(values: number[], eps = 0.18) {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const value of sorted) if (!out.length || value - out[out.length - 1] > eps) out.push(value);
  return out;
}

function footprint(ring: Ring) {
  const shape = new Shape();
  for (const [i, [x, z]] of ring.entries()) {
    if (i) shape.lineTo(x, -z);
    else shape.moveTo(x, -z);
  }
  return shape;
}

function meshFrom(positions: number[]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function extrudeWalls(ring: Ring, foundation: number, eave: number) {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: Math.max(0.2, eave - foundation),
  });
  geometry.rotateX(-Math.PI / 2).translate(0, foundation, 0);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  projectFinish(flat, "sandstone");
  return flat;
}

function rectRing(rect: Rect): Ring {
  return [
    [rect.x0, rect.z0],
    [rect.x1, rect.z0],
    [rect.x1, rect.z1],
    [rect.x0, rect.z1],
  ];
}

function hipPositions(rect: Rect, eave: number, rise: number, overhang: number) {
  const x0 = rect.x0 - overhang;
  const x1 = rect.x1 + overhang;
  const z0 = rect.z0 - overhang;
  const z1 = rect.z1 + overhang;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const dx = Math.max(0, (w - d) * 0.5);
  const dz = Math.max(0, (d - w) * 0.5);
  const y = eave + rise;
  const corners: [number, number, number][] = [
    [x0, eave, z0],
    [x1, eave, z0],
    [x1, eave, z1],
    [x0, eave, z1],
  ];
  const ridge: [number, number, number][] = [
    [cx - dx, y, cz - dz],
    [cx + dx, y, cz - dz],
    [cx + dx, y, cz + dz],
    [cx - dx, y, cz + dz],
  ];
  const positions: number[] = [];
  const face = (a: number[], b: number[], c: number[], last?: number[]) => {
    positions.push(...a, ...b, ...c);
    if (last) positions.push(...a, ...c, ...last);
  };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    face(corners[i], ridge[i], corners[j]);
    if (ridge[i][0] !== ridge[j][0] || ridge[i][2] !== ridge[j][2]) face(ridge[i], ridge[j], corners[j]);
  }
  return positions;
}

function gablePositions(rect: Rect, eave: number, rise: number, overhang: number) {
  const x0 = rect.x0 - overhang;
  const x1 = rect.x1 + overhang;
  const z0 = rect.z0 - overhang;
  const z1 = rect.z1 + overhang;
  const alongX = rect.x1 - rect.x0 >= rect.z1 - rect.z0;
  const y = eave + rise;
  const positions: number[] = [];
  const face = (a: number[], b: number[], c: number[], last?: number[]) => {
    positions.push(...a, ...b, ...c);
    if (last) positions.push(...a, ...c, ...last);
  };
  if (alongX) {
    const cz = (z0 + z1) / 2;
    face([x0, eave, z0], [x1, eave, z0], [x1, y, cz], [x0, y, cz]);
    face([x1, eave, z1], [x0, eave, z1], [x0, y, cz], [x1, y, cz]);
  } else {
    const cx = (x0 + x1) / 2;
    face([x0, eave, z1], [x0, eave, z0], [cx, y, z0], [cx, y, z1]);
    face([x1, eave, z0], [x1, eave, z1], [cx, y, z1], [cx, y, z0]);
  }
  return positions;
}

function gableEnds(rect: Rect, eave: number, rise: number, overhang: number) {
  const alongX = rect.x1 - rect.x0 >= rect.z1 - rect.z0;
  const y = eave + rise;
  const x0 = rect.x0 - overhang;
  const x1 = rect.x1 + overhang;
  const z0 = rect.z0 - overhang;
  const z1 = rect.z1 + overhang;
  const positions: number[] = [];
  if (alongX) {
    const cz = (z0 + z1) / 2;
    positions.push(x0, eave, z0, x0, eave, z1, x0, y, cz);
    positions.push(x1, eave, z1, x1, eave, z0, x1, y, cz);
  } else {
    const cx = (x0 + x1) / 2;
    positions.push(x0, eave, z0, x1, eave, z0, cx, y, z0);
    positions.push(x1, eave, z1, x0, eave, z1, cx, y, z1);
  }
  return positions;
}

function roofFor(rect: Rect, eave: number, rise: number, overhang: number) {
  const w = rect.x1 - rect.x0;
  const d = rect.z1 - rect.z0;
  const long = Math.max(w, d) / Math.max(0.1, Math.min(w, d)) > 1.42;
  return long ? gablePositions(rect, eave, rise, overhang) : hipPositions(rect, eave, rise, overhang);
}

function wings(ring: Ring) {
  const xs = unique(ring.map((p) => p[0]));
  const zs = unique(ring.map((p) => p[1]));
  const nx = xs.length - 1;
  const nz = zs.length - 1;
  const cell = Array.from({ length: nz }, (_, j) =>
    Array.from({ length: nx }, (_, i) => inside(ring, (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)),
  );
  const used = Array.from({ length: nz }, () => Array(nx).fill(false));
  const rects: Rect[] = [];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      if (!cell[j][i] || used[j][i]) continue;
      let i2 = i;
      while (i2 + 1 < nx && cell[j][i2 + 1] && !used[j][i2 + 1]) i2++;
      let j2 = j;
      grow: while (j2 + 1 < nz) {
        for (let k = i; k <= i2; k++) if (!cell[j2 + 1][k] || used[j2 + 1][k]) break grow;
        j2++;
      }
      for (let jj = j; jj <= j2; jj++) for (let ii = i; ii <= i2; ii++) used[jj][ii] = true;
      const w = xs[i2 + 1] - xs[i];
      const d = zs[j2 + 1] - zs[j];
      if (w > 2.2 && d > 2.2) rects.push({ x0: xs[i], z0: zs[j], x1: xs[i2 + 1], z1: zs[j2 + 1] });
    }
  return rects;
}

function mergeRects(rects: Rect[]) {
  const merged = rects.map((rect) => ({ ...rect }));
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < merged.length; i++) {
      for (let j = i + 1; j < merged.length; j++) {
        const a = merged[i];
        const b = merged[j];
        const sameX = Math.abs(a.x0 - b.x0) < 0.35 && Math.abs(a.x1 - b.x1) < 0.35;
        const sameZ = Math.abs(a.z0 - b.z0) < 0.35 && Math.abs(a.z1 - b.z1) < 0.35;
        const touchZ = a.z1 + 0.35 >= b.z0 && b.z1 + 0.35 >= a.z0;
        const touchX = a.x1 + 0.35 >= b.x0 && b.x1 + 0.35 >= a.x0;
        if (sameX && touchZ) {
          merged[i] = {
            x0: Math.min(a.x0, b.x0),
            z0: Math.min(a.z0, b.z0),
            x1: Math.max(a.x1, b.x1),
            z1: Math.max(a.z1, b.z1),
          };
          merged.splice(j, 1);
          changed = true;
          break;
        }
        if (sameZ && touchX) {
          merged[i] = {
            x0: Math.min(a.x0, b.x0),
            z0: Math.min(a.z0, b.z0),
            x1: Math.max(a.x1, b.x1),
            z1: Math.max(a.z1, b.z1),
          };
          merged.splice(j, 1);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }
  return merged;
}

function storiesOf(id: number, levels: number, area: number) {
  if (id === kittredgeWestId) return 3;
  if (id === kittredgeCentralId) return 4;
  if (id === arnettId && area < 700) return 2;
  if (id === smithId || id === andrewsId || id === buckinghamId || id === arnettId) return 3;
  return Math.max(2, Math.min(levels, 4));
}

function outward(area: number, dx: number, dz: number, length: number) {
  const out = area < 0 ? -1 : 1;
  return { ox: (out * dz) / length, oz: (-out * dx) / length };
}

function inRect(rect: Rect, x: number, z: number, pad = 0.55) {
  return x >= rect.x0 - pad && x <= rect.x1 + pad && z >= rect.z0 - pad && z <= rect.z1 + pad;
}

function westLinkEdge(x: number, z: number) {
  return westLinks.some((rect) => inRect(rect, x, z));
}

function overlapRect(a: Rect, b: Rect): Rect | null {
  const x0 = Math.max(a.x0, b.x0);
  const z0 = Math.max(a.z0, b.z0);
  const x1 = Math.min(a.x1, b.x1);
  const z1 = Math.min(a.z1, b.z1);
  if (x1 - x0 < 2.4 || z1 - z0 < 2.4) return null;
  return { x0, z0, x1, z1 };
}

function subtractRect(rect: Rect, cut: Rect): Rect[] {
  const rest: Rect[] = [];
  if (cut.z0 - rect.z0 > 2.2) rest.push({ x0: rect.x0, z0: rect.z0, x1: rect.x1, z1: cut.z0 });
  if (rect.z1 - cut.z1 > 2.2) rest.push({ x0: rect.x0, z0: cut.z1, x1: rect.x1, z1: rect.z1 });
  if (cut.x0 - rect.x0 > 2.2) rest.push({ x0: rect.x0, z0: cut.z0, x1: cut.x0, z1: cut.z1 });
  if (rect.x1 - cut.x1 > 2.2) rest.push({ x0: cut.x1, z0: cut.z0, x1: rect.x1, z1: cut.z1 });
  return rest;
}

function westMasses(rects: Rect[]) {
  const stone: Rect[] = [];
  for (const rect of rects) {
    let pieces = [rect];
    for (const link of westLinks) {
      const next: Rect[] = [];
      for (const piece of pieces) {
        const hit = overlapRect(piece, link);
        if (!hit) {
          next.push(piece);
          continue;
        }
        next.push(...subtractRect(piece, hit));
      }
      pieces = next;
    }
    stone.push(...pieces);
  }
  return {
    stone: mergeRects(stone.filter((rect) => rect.x1 - rect.x0 > 2.2 && rect.z1 - rect.z0 > 2.2)),
    links: westLinks,
  };
}

function clipEdgeToRect(x0: number, z0: number, x1: number, z1: number, rect: Rect) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number) => {
    if (Math.abs(p) < 1e-9) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };
  if (
    clip(-dx, x0 - rect.x0) &&
    clip(dx, rect.x1 - x0) &&
    clip(-dz, z0 - rect.z0) &&
    clip(dz, rect.z1 - z0) &&
    t1 - t0 > 0.08
  ) {
    return { x0: x0 + dx * t0, z0: z0 + dz * t0, x1: x0 + dx * t1, z1: z0 + dz * t1 };
  }
  return null;
}

function boxAt(w: number, h: number, d: number, x: number, y: number, z: number, yaw = 0) {
  const mesh = new Mesh(new BoxGeometry(w, h, d));
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function addRoof(
  roofGeoms: BufferGeometry[],
  gableGeoms: BufferGeometry[],
  rect: Rect,
  eave: number,
  rise: number,
  overhang: number,
) {
  const w = rect.x1 - rect.x0;
  const d = rect.z1 - rect.z0;
  if (w < 2.4 || d < 2.4) return;
  const long = Math.max(w, d) / Math.max(0.1, Math.min(w, d)) > 1.42;
  roofGeoms.push(meshFrom(roofFor(rect, eave, rise, overhang)));
  if (long) gableGeoms.push(meshFrom(gableEnds(rect, eave, rise, overhang)));
}

function longestRect(rects: Rect[]) {
  return rects.reduce((best, rect) => {
    const span = Math.max(rect.x1 - rect.x0, rect.z1 - rect.z0);
    const bestSpan = best ? Math.max(best.x1 - best.x0, best.z1 - best.z0) : 0;
    return span > bestSpan ? rect : best;
  }, null as Rect | null);
}

function mergeSafe(geoms: BufferGeometry[]) {
  if (!geoms.length) return null;
  return mergeGeometries(geoms, false);
}

export function createKittredge(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "kittredge-complex";
  const find = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return source as Mesh<BufferGeometry, MeshStandardMaterial>;
  };
  const stone = find("sandstone-walls").material;
  // Consistent red clay barrel-tile roofs (`0xa46351` calibrated terracotta)
  // across Buckingham, Andrews, Arnett, Smith, Kittredge Central, and Kittredge West.
  const tile = find("terracotta-roofs").material.clone();
  tile.side = DoubleSide;
  tile.color.setHex(0xeaa492);
  const limestone = find("limestone-trim").material;
  const sash = find("window-bays");
  const doorMat = find("doors").material;
  const glassMat = sash.material.clone();
  glassMat.side = DoubleSide;
  glassMat.transparent = true;
  glassMat.opacity = 0.56;
  glassMat.depthWrite = false;
  glassMat.metalness = 0.24;
  glassMat.roughness = 0.12;
  const railMat = doorMat.clone();
  railMat.color.setHex(0x1c1f22);
  railMat.roughness = 0.42;
  railMat.metalness = 0.28;
  const fasciaMat = limestone.clone();
  fasciaMat.color.setHex(0xf2eee6);
  const soffitMat = limestone.clone();
  soffitMat.color.setHex(0xc8bfb0);
  const panelMat = limestone.clone();
  panelMat.color.setHex(0xd8d2c6);
  panelMat.metalness = 0.16;
  panelMat.roughness = 0.48;
  const creamMat = limestone.clone();
  creamMat.color.setHex(0xe4dccb);
  const frameMat = railMat.clone();
  frameMat.color.setHex(0x282b2e);

  const wallGeoms: BufferGeometry[] = [];
  const roofGeoms: BufferGeometry[] = [];
  const gableGeoms: BufferGeometry[] = [];
  const panes: Matrix4[] = [];
  const paneTint: number[] = [];
  const frames: Matrix4[] = [];
  const doors: { x: number; y: number; z: number; yaw: number }[] = [];
  const extras: Mesh[] = [];
  const mullions: Matrix4[] = [];
  const slats: Matrix4[] = [];

  const pushPane = (yaw: number, w: number, h: number, x: number, y: number, z: number, tint: number) => {
    panes.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(w, h, 1)).setPosition(x, y, z));
    paneTint.push(tint);
    frames.push(
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(w + 0.16, h + 0.14, 0.1))
        .setPosition(x, y, z),
    );
  };

  // Lean curtain wall framing matching Kittredge West's 2-story glass links.
  const addCurtainFace = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y0: number,
    y1: number,
    outwardX: number,
    outwardZ: number,
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const length = Math.hypot(dx, dz);
    if (length < 1.2) return;
    const yaw = Math.atan2(outwardX, outwardZ);
    const mx = (x0 + x1) / 2 + outwardX * 0.06;
    const mz = (z0 + z1) / 2 + outwardZ * 0.06;
    const h = y1 - y0;
    const glass = boxAt(length - 0.06, h, 0.07, mx, (y0 + y1) / 2, mz, yaw);
    glass.material = glassMat;
    glass.castShadow = false;
    extras.push(glass);
    const cols = Math.max(3, Math.round(length / 1.45));
    const rows = Math.max(2, Math.round(h / 1.65));
    for (let m = 0; m <= cols; m++) {
      const t = m / cols;
      const px = x0 + dx * t + outwardX * 0.09;
      const pz = z0 + dz * t + outwardZ * 0.09;
      mullions.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(0.065, h, 0.08)).setPosition(px, (y0 + y1) / 2, pz));
    }
    for (let r = 0; r <= rows; r++) {
      const y = y0 + (h * r) / rows;
      mullions.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(length + 0.04, 0.065, 0.08)).setPosition(mx, y, mz));
    }
  };

  // Kittredge West cantilevered 2-story glass links over recessed ground floors.
  const addGlassLink = (ring: Ring, rect: Rect, grade: number, groundFloor: number, eave: number) => {
    const w = rect.x1 - rect.x0;
    const d = rect.z1 - rect.z0;
    const cx = (rect.x0 + rect.x1) / 2;
    const cz = (rect.z0 + rect.z1) / 2;
    // Recessed soffit + cantilevered limestone/precast spandrel apron + upper white eave fascia.
    extras.push(Object.assign(boxAt(w + 0.24, 0.16, d + 0.24, cx, groundFloor - 0.04, cz), { material: soffitMat }));
    extras.push(Object.assign(boxAt(w + 0.36, 0.62, d + 0.36, cx, groundFloor + 0.31, cz), { material: panelMat }));
    extras.push(Object.assign(boxAt(w + 0.28, 0.18, d + 0.28, cx, eave + 0.04, cz), { material: fasciaMat }));
    extras.push(Object.assign(boxAt(w - 0.3, 0.1, d - 0.3, cx, grade + 0.05, cz), { material: soffitMat }));

    const glassLow = groundFloor + 0.62;
    const glassHigh = eave - 0.08;
    const area = signedArea(ring);
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [xx, zz] = ring[(i + 1) % ring.length];
      const clipped = clipEdgeToRect(x, z, xx, zz, rect);
      if (!clipped) continue;
      const length = Math.hypot(clipped.x1 - clipped.x0, clipped.z1 - clipped.z0);
      if (length < 2.2) continue;
      const { ox, oz } = outward(area, xx - x, zz - z, Math.hypot(xx - x, zz - z) || 1);
      addCurtainFace(clipped.x0, clipped.z0, clipped.x1, clipped.z1, glassLow, glassHigh, ox, oz);
    }

    // Recessed ground-floor sandstone piers and shadowed entry core under the cantilever.
    const pierH = Math.max(2.6, groundFloor - grade);
    const inset = 0.65;
    const corners: [number, number][] = [
      [rect.x0 + inset, rect.z0 + inset],
      [rect.x1 - inset, rect.z0 + inset],
      [rect.x1 - inset, rect.z1 - inset],
      [rect.x0 + inset, rect.z1 - inset],
    ];
    for (const [px, pz] of corners) {
      extras.push(Object.assign(boxAt(0.56, pierH, 0.56, px, grade + pierH / 2, pz), { material: stone }));
    }
    // Recessed ground-floor lobby core well back from the cantilevered curtain edge.
    extras.push(
      Object.assign(boxAt(Math.max(2.2, w - 3.2), pierH - 0.12, Math.max(2.2, d - 3.2), cx, grade + pierH / 2, cz), {
        material: stone,
      }),
    );
    extras.push(
      Object.assign(boxAt(Math.min(2.6, Math.max(w, d) * 0.28), 2.38, 0.14, cx, grade + 1.2, cz), {
        material: glassMat,
      }),
    );
  };

  // Arnett / Smith / Buckingham elevated slat skybridges with flat fascia roofs,
  // clear of walkways underneath (>= 3.45 m clear soffit). Photos show no pitched tile.
  const addSlatBridge = (rect: Rect, deck: number) => {
    const w = rect.x1 - rect.x0;
    const d = rect.z1 - rect.z0;
    const cx = (rect.x0 + rect.x1) / 2;
    const cz = (rect.z0 + rect.z1) / 2;
    const bridgeH = 2.72;
    extras.push(Object.assign(boxAt(w + 0.16, 0.2, d + 0.16, cx, deck, cz), { material: soffitMat }));
    extras.push(Object.assign(boxAt(w + 0.2, 0.56, d + 0.2, cx, deck + 0.34, cz), { material: creamMat }));
    extras.push(Object.assign(boxAt(w - 0.12, 1.85, d - 0.12, cx, deck + 1.54, cz), { material: glassMat }));
    extras.push(Object.assign(boxAt(w + 0.22, 0.18, d + 0.22, cx, deck + bridgeH, cz), { material: fasciaMat }));
    extras.push(Object.assign(boxAt(w + 0.28, 0.12, d + 0.28, cx, deck + bridgeH + 0.12, cz), { material: fasciaMat }));

    const slatCount = Math.max(6, Math.round(Math.max(w, d) / 0.42));
    const alongX = w >= d;
    for (let i = 0; i < slatCount; i++) {
      const t = (i + 0.5) / slatCount;
      if (alongX) {
        slats.push(new Matrix4().makeScale(0.075, 2.08, 0.075).setPosition(rect.x0 + t * w, deck + 1.56, rect.z0 + 0.08));
        slats.push(new Matrix4().makeScale(0.075, 2.08, 0.075).setPosition(rect.x0 + t * w, deck + 1.56, rect.z1 - 0.08));
      } else {
        slats.push(new Matrix4().makeScale(0.075, 2.08, 0.075).setPosition(rect.x0 + 0.08, deck + 1.56, rect.z0 + t * d));
        slats.push(new Matrix4().makeScale(0.075, 2.08, 0.075).setPosition(rect.x1 - 0.08, deck + 1.56, rect.z0 + t * d));
      }
    }
  };

  // Clerestory roof monitors on Buckingham, Andrews, and Smith (per summer photos).
  const addClerestory = (rect: Rect, eave: number) => {
    const alongX = rect.x1 - rect.x0 >= rect.z1 - rect.z0;
    const cx = (rect.x0 + rect.x1) / 2;
    const cz = (rect.z0 + rect.z1) / 2;
    const span = alongX ? rect.x1 - rect.x0 : rect.z1 - rect.z0;
    const inset = 1.6;
    if (span < 12) return;
    const monRect: Rect = alongX
      ? { x0: rect.x0 + inset, z0: cz - 1.3, x1: rect.x1 - inset, z1: cz + 1.3 }
      : { x0: cx - 1.3, z0: rect.z0 + inset, x1: cx + 1.3, z1: rect.z1 - inset };
    const monW = monRect.x1 - monRect.x0;
    const monD = monRect.z1 - monRect.z0;
    extras.push(Object.assign(boxAt(monW, 0.92, monD, cx, eave + 0.72, cz), { material: glassMat }));
    extras.push(Object.assign(boxAt(monW + 0.12, 0.14, monD + 0.12, cx, eave + 1.2, cz), { material: fasciaMat }));
    roofGeoms.push(meshFrom(gablePositions(monRect, eave + 1.24, 0.72, 0.25)));
  };

  const addEaveFascia = (ring: Ring, area: number, eave: number) => {
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [xx, zz] = ring[(i + 1) % ring.length];
      const dx = xx - x;
      const dz = zz - z;
      const length = Math.hypot(dx, dz);
      if (length < 2.2) continue;
      const { ox, oz } = outward(area, dx, dz, length);
      const fascia = boxAt(
        length + 0.1,
        0.16,
        0.24,
        (x + xx) / 2 + ox * 0.2,
        eave + 0.03,
        (z + zz) / 2 + oz * 0.2,
        Math.atan2(ox, oz),
      );
      fascia.material = fasciaMat;
      extras.push(fascia);
    }
  };

  for (const site of halls) {
    const ring = site.ring as Ring;
    const grades = ring.map(([x, z]) => ground(x, z));
    const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
    const foundation = Math.min(...grades) - 1.5;
    const area = signedArea(ring);
    const areaAbs = Math.abs(area);
    const stories = storiesOf(site.id, site.levels, areaAbs);
    const story = site.id === kittredgeWestId ? 3.22 : site.id === kittredgeCentralId ? 3.38 : 3.18;
    const eave = grade + stories * story + 0.42;
    const rise = Math.min(2.75, 1.52 + stories * 0.22);
    const arnettBridge = site.id === arnettId && areaAbs < 90;
    const west = site.id === kittredgeWestId;
    const central = site.id === kittredgeCentralId;
    const smith = site.id === smithId;
    const hall = site.id === andrewsId || site.id === buckinghamId || smith || site.id === arnettId;
    const groundFloor = grade + (west ? 3.18 : story);

    if (arnettBridge) {
      const xs = ring.map((p) => p[0]);
      const zs = ring.map((p) => p[1]);
      const rect = { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
      addSlatBridge(rect, grade + 3.48);
      continue;
    }

    const rects = mergeRects(wings(ring));
    if (west) {
      wallGeoms.push(extrudeWalls(ring, foundation, grade + 0.18));
      const masses = westMasses(wings(ring));
      for (const rect of masses.stone) {
        wallGeoms.push(extrudeWalls(rectRing(rect), grade + 0.12, eave));
        addRoof(roofGeoms, gableGeoms, rect, eave, rise, 0.54);
      }
      for (const rect of masses.links) {
        addGlassLink(ring, rect, grade, groundFloor, eave);
        // kitt-west.jpg shows flat glass-link roofs under the hall tile eaves.
        extras.push(
          Object.assign(
            boxAt(rect.x1 - rect.x0 + 0.28, 0.12, rect.z1 - rect.z0 + 0.28, (rect.x0 + rect.x1) / 2, eave + 0.14, (rect.z0 + rect.z1) / 2),
            { material: fasciaMat },
          ),
        );
      }
      addEaveFascia(ring, area, eave);
    } else if (smith) {
      const connectors: Rect[] = [];
      const masses: Rect[] = [];
      for (const rect of wings(ring)) {
        const w = rect.x1 - rect.x0;
        const d = rect.z1 - rect.z0;
        if (Math.min(w, d) < 5.2 && Math.max(w, d) < 10) connectors.push(rect);
        else masses.push(rect);
      }
      wallGeoms.push(extrudeWalls(ring, foundation, grade + 0.16));
      for (const rect of mergeRects(masses)) {
        wallGeoms.push(extrudeWalls(rectRing(rect), grade + 0.1, eave));
        addRoof(roofGeoms, gableGeoms, rect, eave, rise, 0.58);
      }
      for (const rect of connectors) addSlatBridge(rect, grade + 3.52);
      addEaveFascia(ring, area, eave);
    } else {
      wallGeoms.push(extrudeWalls(ring, foundation, eave));
      for (const rect of rects) addRoof(roofGeoms, gableGeoms, rect, eave, rise, 0.58);
      if (central || hall) addEaveFascia(ring, area, eave);
    }

    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [xx, zz] = ring[(i + 1) % ring.length];
      const dx = xx - x;
      const dz = zz - z;
      const length = Math.hypot(dx, dz);
      if (length < 2.4) continue;
      const ux = dx / length;
      const uz = dz / length;
      const { ox, oz } = outward(area, dx, dz, length);
      const yaw = Math.atan2(ox, oz);
      const mx = (x + xx) / 2;
      const mz = (z + zz) / 2;
      const glassLink = west && westLinkEdge(mx, mz) && length > 3.4;
      const smithNeck = smith && length < 8.4 && (Math.abs(mx - 740.6) < 3.2 || Math.abs(mx - 759.1) < 3.2);

      if (glassLink || smithNeck) continue;

      const bays = Math.max(1, Math.round((length - 1.1) / (central ? 2.75 : west ? 3.1 : 3.2)));
      for (let bay = 0; bay < bays; bay++) {
        const u = ((bay + 0.5) / bays) * length;
        const px = x + ux * u + ox * 0.12;
        const pz = z + uz * u + oz * 0.12;
        const local = ground(px, pz);
        const door = site.entrances.some((entrance) => Math.hypot(entrance.x - px, entrance.z - pz) < 2.05);
        for (let floor = 0; floor < stories; floor++) {
          const sill = 0.92 + floor * story;
          if (sill < local - grade + 0.35) continue;
          if (door && floor === 0) continue;
          const y = grade + sill + 0.92;
          const stacked = central && floor > 0;
          const wide = west && length > 9 && floor === stories - 1;
          const w = wide ? 1.72 : central ? 1.24 : 1.08;
          const h = wide ? 2.12 : stacked ? 1.88 : central ? 1.92 : 1.72;
          pushPane(yaw, w, h, px, y, pz, 0xc5d7e6);
          // On Kittredge Central, flush limestone spandrel panels sit only BETWEEN stacked 2nd/3rd floor lights.
          if (central && floor === 1) {
            extras.push(
              Object.assign(boxAt(w + 0.08, 0.95, 0.07, px + ox * 0.03, y + story / 2, pz + oz * 0.03, yaw), {
                material: creamMat,
              }),
            );
          }
        }
      }
    }

    for (const entrance of site.entrances) {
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
          const { ox, oz } = outward(area, dx, dz, length);
          yaw = Math.atan2(ox, oz);
        }
      }
      doors.push({ x: entrance.x, y: ground(entrance.x, entrance.z), z: entrance.z, yaw });
    }

    if (site.id === arnettId && areaAbs > 400) {
      if (areaAbs > 700 && areaAbs < 900) {
        extras.push(Object.assign(boxAt(7.6, 5.4, 0.16, 832.2, grade + 2.85, 597.62), { material: glassMat }));
        extras.push(Object.assign(boxAt(8.1, 0.18, 1.7, 832.2, grade + 5.62, 597.05), { material: creamMat }));
        extras.push(Object.assign(boxAt(7.8, 0.12, 0.12, 832.2, grade + 2.55, 597.72), { material: railMat }));
        for (let s = 0; s < 8; s++) {
          extras.push(Object.assign(boxAt(4.8, 0.18, 0.42, 832.2, grade + 0.12 + s * 0.18, 599.4 - s * 0.28), { material: limestone }));
        }
      }
    }

    if (site.id === buckinghamId) {
      extras.push(Object.assign(boxAt(8.4, 3.2, 0.16, 831.2, grade + 1.95, 715.48), { material: glassMat }));
      extras.push(Object.assign(boxAt(8.8, 0.16, 1.55, 831.2, grade + 3.62, 714.85), { material: creamMat }));
      addSlatBridge({ x0: 844.9, z0: 704.0, x1: 852.8, z1: 714.9 }, grade + 3.48);
      extras.push(Object.assign(boxAt(1.15, 3.4, 1.15, 868.4, eave + 1.15, 668.2), { material: stone }));
      extras.push(Object.assign(boxAt(1.35, 0.22, 1.35, 868.4, eave + 2.92, 668.2), { material: limestone }));
      const monitor = longestRect(rects);
      if (monitor) addClerestory(monitor, eave);
    }

    if (site.id === andrewsId || smith) {
      const monitor = longestRect(rects);
      if (monitor) addClerestory(monitor, eave);
    }

    if (central) {
      const towerX = 684.7;
      const towerZ = 622.1;
      const towerGrade = ground(towerX, towerZ);
      const towerTop = towerGrade + 19.4;
      extras.push(
        Object.assign(boxAt(6.6, towerTop - towerGrade + 1.2, 7.8, towerX, (towerTop + towerGrade - 1.2) / 2, towerZ), {
          material: stone,
        }),
      );
      const capGeo = meshFrom(
        hipPositions({ x0: towerX - 3.7, z0: towerZ - 4.3, x1: towerX + 3.7, z1: towerZ + 4.3 }, towerTop, 1.95, 0.52),
      );
      projectFinish(capGeo, "tile");
      extras.push(Object.assign(new Mesh(capGeo, tile), { castShadow: true, receiveShadow: true }));
      extras.push(Object.assign(boxAt(7.6, 0.16, 8.8, towerX, towerTop + 0.04, towerZ), { material: fasciaMat }));
      extras.push(Object.assign(boxAt(0.42, 7.1, 1.15, towerX, towerTop - 4.55, towerZ + 3.95), { material: glassMat }));
      extras.push(Object.assign(boxAt(1.15, 7.1, 0.42, towerX + 3.35, towerTop - 4.55, towerZ), { material: glassMat }));
      extras.push(Object.assign(boxAt(1.28, 8.1, 0.16, towerX - 3.35, towerGrade + 12.2, towerZ), { material: creamMat }));
      extras.push(Object.assign(boxAt(0.16, 8.1, 1.28, towerX, towerGrade + 12.2, towerZ - 3.95), { material: creamMat }));
      extras.push(Object.assign(boxAt(0.38, 5.6, 0.12, towerX + 3.38, towerTop - 5.4, towerZ + 1.7), { material: glassMat }));
      for (let floor = 0; floor < 4; floor++) {
        extras.push(
          Object.assign(boxAt(1.18, 1.58, 0.1, towerX + 3.32, towerGrade + 2.15 + floor * 3.35, towerZ + 1.6), {
            material: glassMat,
          }),
        );
      }

      // Kittredge Central glazed skybridge: spans clearly above courtyard path,
      // dark soffit, pale precast bottom spandrel, glazed ribbon with dark mullions,
      // and a flat panel roof. kitt-central.jpg shows no pitched tile on the span.
      const bridgeY = grade + 7.45;
      const bx = 657.5;
      const bz = 671.55;
      const bw = 18.8;
      const bd = 4.45;
      extras.push(Object.assign(boxAt(bw, 0.2, bd, bx, bridgeY - 1.62, bz), { material: railMat }));
      extras.push(Object.assign(boxAt(bw + 0.1, 0.72, bd + 0.1, bx, bridgeY - 1.18, bz), { material: panelMat }));
      extras.push(Object.assign(boxAt(bw - 0.1, 2.25, bd - 0.1, bx, bridgeY + 0.3, bz), { material: glassMat }));
      extras.push(Object.assign(boxAt(bw + 0.18, 0.18, bd + 0.18, bx, bridgeY + 1.52, bz), { material: fasciaMat }));
      extras.push(Object.assign(boxAt(bw + 0.28, 0.14, bd + 0.28, bx, bridgeY + 1.66, bz), { material: panelMat }));
      for (let i = 0; i <= 8; i++) {
        const px = bx - bw / 2 + (i / 8) * bw;
        extras.push(Object.assign(boxAt(0.08, 2.28, bd + 0.02, px, bridgeY + 0.3, bz), { material: railMat }));
      }

      // Limestone-capped terrace stairs and flanking sandstone retaining walls.
      const stairX = 657.6;
      const stairZ0 = 678.55;
      const steps = 14;
      for (let s = 0; s < steps; s++) {
        const y = grade + 0.14 + s * 0.26;
        extras.push(Object.assign(boxAt(5.6, 0.18, 0.56, stairX, y, stairZ0 - s * 0.48), { material: stone }));
        extras.push(Object.assign(boxAt(5.62, 0.08, 0.58, stairX, y + 0.12, stairZ0 - s * 0.48), { material: limestone }));
      }
      for (const side of [-3.02, 3.02]) {
        extras.push(Object.assign(boxAt(0.48, 2.65, 7.6, stairX + side, grade + 1.65, 675.15), { material: stone }));
        extras.push(Object.assign(boxAt(0.56, 0.14, 7.72, stairX + side, grade + 3.02, 675.15), { material: limestone }));
      }
      extras.push(Object.assign(boxAt(6.4, 0.22, 2.6, stairX, grade + 3.88, 671.55), { material: limestone }));
      extras.push(Object.assign(boxAt(0.07, 0.94, 7.6, stairX - 2.68, grade + 2.38, 675.15), { material: railMat }));
      extras.push(Object.assign(boxAt(0.07, 0.94, 7.6, stairX + 2.68, grade + 2.38, 675.15), { material: railMat }));
      // Low terraced sandstone courtyard retaining walls with limestone coping.
      extras.push(Object.assign(boxAt(8.8, 1.12, 0.42, 648.4, grade + 0.68, 684.55), { material: stone }));
      extras.push(Object.assign(boxAt(8.92, 0.14, 0.52, 648.4, grade + 1.28, 684.55), { material: limestone }));
      extras.push(Object.assign(boxAt(0.42, 1.12, 6.8, 644.4, grade + 0.68, 681.35), { material: stone }));
      extras.push(Object.assign(boxAt(0.52, 0.14, 6.92, 644.4, grade + 1.28, 681.35), { material: limestone }));
      extras.push(Object.assign(boxAt(10.4, 3.6, 0.16, 657.4, grade + 2.05, 664.55), { material: glassMat }));
      extras.push(Object.assign(boxAt(4.6, 0.18, 1.35, 657.4, grade + 3.95, 664.15), { material: creamMat }));
    }
  }

  const walls = new Mesh(mergeSafe(wallGeoms)!, stone);
  walls.name = "kittredge-walls";
  walls.castShadow = walls.receiveShadow = true;
  group.add(walls);

  for (const geometry of roofGeoms) projectFinish(geometry, "tile");
  const roofs = new Mesh(mergeSafe(roofGeoms)!, tile);
  roofs.name = "kittredge-roofs";
  roofs.castShadow = roofs.receiveShadow = true;
  group.add(roofs);

  if (gableGeoms.length) {
    for (const geometry of gableGeoms) projectFinish(geometry, "sandstone");
    const gables = new Mesh(mergeSafe(gableGeoms)!, stone);
    gables.name = "kittredge-gables";
    gables.castShadow = gables.receiveShadow = true;
    group.add(gables);
  }

  const windows = new InstancedMesh(outwardSash(sash.geometry), sash.material, panes.length);
  windows.name = "kittredge-windows";
  const color = new Color();
  panes.forEach((matrix, i) => {
    windows.setMatrixAt(i, matrix);
    windows.setColorAt(i, color.setHex(paneTint[i]).multiplyScalar(0.72 + 0.22 * Math.abs(Math.sin(i * 1.7))));
  });
  windows.castShadow = false;
  windows.receiveShadow = true;
  group.add(windows);

  const surrounds = new InstancedMesh(new BoxGeometry(1, 1, 1), frameMat, Math.max(frames.length, 1));
  surrounds.name = "kittredge-trim";
  frames.forEach((matrix, i) => surrounds.setMatrixAt(i, matrix));
  surrounds.count = frames.length;
  surrounds.castShadow = surrounds.receiveShadow = true;
  group.add(surrounds);

  const doorMesh = new InstancedMesh(new BoxGeometry(1.35, 2.55, 0.12), doorMat, Math.max(doors.length, 1));
  doorMesh.name = "kittredge-doors";
  doors.forEach((door, i) => {
    doorMesh.setMatrixAt(i, new Matrix4().makeRotationY(door.yaw).setPosition(door.x, door.y + 1.28, door.z));
  });
  doorMesh.count = doors.length;
  group.add(doorMesh);
  const curtain = new InstancedMesh(new BoxGeometry(1, 1, 1), railMat, Math.max(mullions.length, 1));
  curtain.name = "kittredge-mullions";
  mullions.forEach((matrix, i) => curtain.setMatrixAt(i, matrix));
  curtain.count = mullions.length;
  curtain.castShadow = curtain.receiveShadow = true;
  group.add(curtain);
  const bridgeSlats = new InstancedMesh(new BoxGeometry(1, 1, 1), creamMat, Math.max(slats.length, 1));
  bridgeSlats.name = "kittredge-bridge-slats";
  slats.forEach((matrix, i) => bridgeSlats.setMatrixAt(i, matrix));
  bridgeSlats.count = slats.length;
  bridgeSlats.castShadow = bridgeSlats.receiveShadow = true;
  group.add(bridgeSlats);
  group.add(...extras);
  return group;
}
