import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  FrontSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];
type Site = (typeof sites)[number];
type WallFinish = "sandstone" | "concrete";
type WindowStyle = "punched" | "wide" | "sparse" | "colonnade" | "lawn" | "shaft" | "dlc";

// OSM parts of the 1965 Engineering Center, ITLL, Gallogly DLC and the
// enclosed connector. Rustandy stays with Leeds. The connector is drawn
// above grade so the Regent footpath remains open.
export const engineeringBridge = 706728928;
export const engineeringIds = new Set<number>([
  -2762971, // Administration Wing
  -9826676, // Integrated Teaching and Learning Laboratory
  -9826677, // Gallogly Discovery Learning Center
  205668771, // Aerospace Wing
  205668772, // Chemical Wing
  205668773, // Civil & Environmental Wing
  205668774, // Classroom Wing
  205668775, // Computer Science Department Wing
  205668776, // Electrical Wing
  205668778, // Mechanical Wing
  205668779, // North Tower
  205668780, // Engineering Center Office Tower
  205668781, // South Tower
  205668783, // Stores & Labs
  engineeringBridge,
]);

const parts = sites.filter((site) => engineeringIds.has(site.id));
const byId = new Map(parts.map((site) => [site.id, site]));

function ringOf(ring: Ring) {
  return ring.map(([x, z]) => ({ x, z }));
}

export const engineeringRings = parts
  .filter((site) => site.id !== engineeringBridge)
  .map((site) => ringOf(site.ring));

const STORY = 3.28;
const TOWER = { x: 659.4, z: 156.4 };

// ECOT shaft sits in the surveyed office-tower core. CU counts 11 floors.
const ECOT_X0 = 650.35;
const ECOT_X1 = 668.55;
const ECOT_Z0 = 147.45;
const ECOT_Z1 = 165.45;
const ECOT_CX = (ECOT_X0 + ECOT_X1) / 2;
const ECOT_CZ = (ECOT_Z0 + ECOT_Z1) / 2;
const ECOT_W = ECOT_X1 - ECOT_X0;
const ECOT_D = ECOT_Z1 - ECOT_Z0;
const ECOT_SHAFT_H = 36.8;
const ECOT_CROWN_H = 2.15;
const ECOT_CROWN_RISE = 10.4;

function siteOf(id: number) {
  const site = byId.get(id);
  if (!site) throw new Error("Missing Engineering Center site " + id);
  return site;
}

function signedArea(ring: Ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    area += x * zz - xx * z;
  }
  return area / 2;
}

function centroid(ring: Ring) {
  let x = 0;
  let z = 0;
  for (const [px, pz] of ring) {
    x += px;
    z += pz;
  }
  return { x: x / ring.length, z: z / ring.length };
}

function footprint(ring: Ring) {
  const shape = new Shape();
  for (const [i, [x, z]] of ring.entries()) {
    if (i) shape.lineTo(x, -z);
    else shape.moveTo(x, -z);
  }
  return shape;
}

function solid(geometry: BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  return flat;
}

// Cool gray board-formed concrete. Photos stay references; this canvas
// only supplies vertical form boards, lift joints and tie holes.
function boardFormedTexture() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#8f989c";
  ctx.fillRect(0, 0, size, size);
  const boards = 36;
  const boardW = size / boards;
  for (let i = 0; i < boards; i++) {
    const x = i * boardW;
    const tone = 148 + ((i * 17) % 18) - 8;
    ctx.fillStyle = `rgb(${tone - 6},${tone},${tone + 7})`;
    ctx.fillRect(x, 0, boardW - 1.6, size);
    for (let y = 0; y < size; y += 3) {
      const wobble = Math.sin(y * 0.031 + i * 1.37) * 1.1;
      ctx.fillStyle = i % 2 ? "#3d474c66" : "#d0d8dc44";
      ctx.fillRect(x + 2.2 + wobble, y, 1.3, 3);
    }
    ctx.fillStyle = "#2f383ccc";
    ctx.fillRect(x + boardW - 1.7, 0, 1.7, size);
  }
  for (let y = 0; y < size; y += size / 8) {
    ctx.fillStyle = "#545c6066";
    ctx.fillRect(0, y, size, 2.6);
    ctx.fillStyle = "#d5dde02e";
    ctx.fillRect(0, y + 2.6, size, 1.1);
  }
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 10; col++) {
      const x = 22 + col * 100 + (row % 2) * 16;
      const y = 30 + row * 124;
      ctx.fillStyle = "#4a4c4a";
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c8c9c5";
      ctx.beginPath();
      ctx.arc(x - 0.4, y - 0.4, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

// Buff split-face sandstone for stair infill and lawn bases. Courses stay
// irregular so the panels read as stone, not a brick water table.
function buffSandstoneTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#b08962";
  ctx.fillRect(0, 0, size, size);
  const tones = ["#c4a078", "#b8926a", "#d0ae86", "#a67e58", "#c8a47c", "#b48a64", "#d8b890"];
  let seed = 1965;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let y = 0; y < size; ) {
    const h = size - y < 18 ? size - y : 9 + Math.floor(rand() * 14);
    let x = -Math.floor(rand() * 36);
    while (x < size) {
      const w = 28 + Math.floor(rand() * 86);
      const col = tones[Math.floor(rand() * tones.length)];
      for (const sx of x < 0 ? [x, x + size] : [x]) {
        ctx.fillStyle = col;
        ctx.fillRect(sx + 0.6, y + 0.6, w - 1.3, h - 1.3);
        ctx.fillStyle = "#fff4e022";
        ctx.fillRect(sx + 0.6, y + 0.6, w - 1.3, 1.6);
        ctx.fillStyle = "#5c463428";
        ctx.fillRect(sx + 0.6, y + h - 1.8, w - 1.3, 1.2);
      }
      x += w;
    }
    y += h;
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

function engineeringGlassTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, "#243440");
  grad.addColorStop(0.45, "#121a20");
  grad.addColorStop(1, "#0b1014");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 192);
  ctx.fillStyle = "#6e6c68";
  ctx.fillRect(0, 0, 128, 5);
  ctx.fillRect(0, 187, 128, 5);
  ctx.fillRect(0, 0, 5, 192);
  ctx.fillRect(123, 0, 5, 192);
  ctx.fillRect(0, 92, 128, 3);
  ctx.fillRect(62, 0, 3, 192);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function projectConcrete(geometry: BufferGeometry) {
  const p = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  const uv: number[] = [];
  const scale = 6.2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const across = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
    const horizontal = Math.abs(n.getY(i)) > 0.65;
    uv.push((across ? z : x) / scale, (horizontal ? (across ? x : z) : y) / scale);
  }
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
}

function finishGeometry(geometry: BufferGeometry, finish: WallFinish | "tile") {
  const flat = solid(geometry);
  if (finish === "concrete") projectConcrete(flat);
  else projectFinish(flat, finish);
  return flat;
}

function extrudeWalls(ring: Ring, foundation: number, eave: number, finish: WallFinish) {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: Math.max(0.2, eave - foundation),
  });
  geometry.rotateX(-Math.PI / 2).translate(0, foundation, 0);
  return finishGeometry(geometry, finish);
}

function slab(ring: Ring, y: number, thickness: number, finish: "sandstone" | "tile" | "concrete") {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: thickness,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, y, 0);
  return finishGeometry(geometry, finish);
}

function rectRing(x0: number, z0: number, x1: number, z1: number): Ring {
  return [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
}

function ringSpan(ring: Ring, dirX: number, dirZ: number) {
  let minP = Infinity;
  let maxP = -Infinity;
  for (const [x, z] of ring) {
    const p = x * dirX + z * dirZ;
    minP = Math.min(minP, p);
    maxP = Math.max(maxP, p);
  }
  return { minP, maxP, span: maxP - minP || 1 };
}

function densifyRing(ring: Ring, step = 1.8): Ring {
  const out: Ring = [];
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const len = Math.hypot(xx - x, zz - z);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([x + (xx - x) * t, z + (zz - z) * t]);
    }
  }
  return out;
}

function pointInRing(x: number, z: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    const hit = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

// West wings keep a low west eave so west-2013 shows the tile plane
// climbing toward the office tower. Long east-west wings slope the short
// way so a steep pitch does not drive the high eave through ECOT.
function shedDir(ring: Ring) {
  const c = centroid(ring);
  const dx = TOWER.x - c.x;
  const dz = TOWER.z - c.z;
  const xs = ring.map(([x]) => x);
  const zs = ring.map(([, z]) => z);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanZ = Math.max(...zs) - Math.min(...zs);
  if (c.x < TOWER.x - 10 && Math.abs(dx) > Math.abs(dz) * 0.5 && spanX <= 42) return { dirX: 1, dirZ: 0 };
  const towardX = Math.abs(dx) >= Math.abs(dz);
  const towardSpan = towardX ? spanX : spanZ;
  if (towardSpan <= 42) {
    if (towardX) return { dirX: Math.sign(dx) || 1, dirZ: 0 };
    return { dirX: 0, dirZ: Math.sign(dz) || 1 };
  }
  if (spanX <= spanZ) return { dirX: Math.sign(dx) || 1, dirZ: 0 };
  return { dirX: 0, dirZ: Math.sign(dz) || 1 };
}

function slopeLift(ring: Ring, dirX: number, dirZ: number, rise: number) {
  const { minP, span } = ringSpan(ring, dirX, dirZ);
  return (x: number, z: number) => rise * ((x * dirX + z * dirZ - minP) / span);
}

// Long wings become stepped monopitch bays. Rise is capped to the photo
// high eave so a steep pitch cannot bury the office tower.
function roofProfile(ring: Ring, dirX: number, dirZ: number, maxRise: number) {
  const { minP, span } = ringSpan(ring, dirX, dirZ);
  const bays = span > 30 ? Math.max(2, Math.round(span / 22)) : 1;
  const localRise = bays === 1 ? maxRise : Math.max(2.2, maxRise * 0.68);
  const step = bays === 1 ? 0 : (maxRise - localRise) / (bays - 1);
  const lift = (x: number, z: number) => {
    const t = Math.min(1, Math.max(0, (x * dirX + z * dirZ - minP) / span));
    if (bays === 1) return localRise * t;
    const u = Math.min(0.999, t) * bays;
    const bay = Math.floor(u);
    return bay * step + (u - bay) * localRise;
  };
  return { lift, rise: maxRise, bays };
}

function slopedWalls(
  ring: Ring,
  foundation: number,
  lowEave: number,
  rise: number,
  dirX: number,
  dirZ: number,
  finish: WallFinish,
  liftFn?: (x: number, z: number) => number,
) {
  const wallRing = densifyRing(ring, 1.7);
  const geometry = new ExtrudeGeometry(footprint(wallRing), {
    bevelEnabled: false,
    depth: Math.max(0.2, lowEave + rise - foundation),
  });
  geometry.rotateX(-Math.PI / 2).translate(0, foundation, 0);
  const flat = solid(geometry);
  const pos = flat.getAttribute("position");
  const lift = liftFn ?? slopeLift(ring, dirX, dirZ, rise);
  const cut = lowEave - 0.35;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < cut) continue;
    pos.setY(i, lowEave + lift(pos.getX(i), pos.getZ(i)));
  }
  flat.computeVertexNormals();
  if (finish === "concrete") projectConcrete(flat);
  else projectFinish(flat, finish);
  return flat;
}

function sawtoothRoof(ring: Ring, lowEave: number, lift: (x: number, z: number) => number) {
  const xs = ring.map(([x]) => x);
  const zs = ring.map(([, z]) => z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const step = 1.35;
  const positions: number[] = [];
  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };
  for (let x = minX; x < maxX - 0.05; x += step) {
    for (let z = minZ; z < maxZ - 0.05; z += step) {
      const x1 = Math.min(maxX, x + step);
      const z1 = Math.min(maxZ, z + step);
      if (!pointInRing((x + x1) / 2, (z + z1) / 2, ring)) continue;
      const y00 = lowEave + 0.72 + lift(x, z);
      const y10 = lowEave + 0.72 + lift(x1, z);
      const y11 = lowEave + 0.72 + lift(x1, z1);
      const y01 = lowEave + 0.72 + lift(x, z1);
      const b00 = lowEave - 0.18 + lift(x, z);
      const b10 = lowEave - 0.18 + lift(x1, z);
      const b11 = lowEave - 0.18 + lift(x1, z1);
      const b01 = lowEave - 0.18 + lift(x, z1);
      // Top faces must wind toward +Y or the tile deck lights as a gray soffit.
      pushTri(x, y00, z, x1, y11, z1, x1, y10, z);
      pushTri(x, y00, z, x, y01, z1, x1, y11, z1);
      pushTri(x, b00, z, x1, b10, z, x1, b11, z1);
      pushTri(x, b00, z, x1, b11, z1, x, b01, z1);
    }
  }
  const edge = densifyRing(ring, 1.5);
  for (let i = 0; i < edge.length; i++) {
    const [x, z] = edge[i];
    const [xx, zz] = edge[(i + 1) % edge.length];
    const y0 = lowEave + lift(x, z);
    const y1 = lowEave + lift(xx, zz);
    pushTri(x, y0 - 0.18, z, xx, y1 - 0.18, zz, xx, y1 + 0.72, zz);
    pushTri(x, y0 - 0.18, z, xx, y1 + 0.72, zz, x, y0 + 0.72, z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  projectFinish(geometry, "tile");
  return geometry;
}

// Each monopitch is its own sloped deck, not a lifted extrusion that can
// read as a thin red strip from the photo cameras.
function slopedRoof(
  ring: Ring,
  lowEave: number,
  rise: number,
  dirX: number,
  dirZ: number,
  liftFn?: (x: number, z: number) => number,
) {
  const lift = liftFn ?? slopeLift(ring, dirX, dirZ, rise);
  if (liftFn) return sawtoothRoof(ring, lowEave, lift);
  const top = new ShapeGeometry(footprint(ring));
  top.rotateX(-Math.PI / 2);
  const topPos = top.getAttribute("position");
  for (let i = 0; i < topPos.count; i++) {
    topPos.setY(i, lowEave + 0.72 + lift(topPos.getX(i), topPos.getZ(i)));
  }
  const bottom = new ShapeGeometry(footprint(ring));
  bottom.rotateX(-Math.PI / 2);
  const botPos = bottom.getAttribute("position");
  for (let i = 0; i < botPos.count; i++) {
    botPos.setY(i, lowEave - 0.18 + lift(botPos.getX(i), botPos.getZ(i)));
  }
  const positions: number[] = [];
  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };
  const topFlat = solid(top);
  const botFlat = solid(bottom);
  const tp = topFlat.getAttribute("position");
  const bp = botFlat.getAttribute("position");
  for (let i = 0; i < tp.count; i += 3) {
    pushTri(tp.getX(i), tp.getY(i), tp.getZ(i), tp.getX(i + 1), tp.getY(i + 1), tp.getZ(i + 1), tp.getX(i + 2), tp.getY(i + 2), tp.getZ(i + 2));
    pushTri(bp.getX(i + 2), bp.getY(i + 2), bp.getZ(i + 2), bp.getX(i + 1), bp.getY(i + 1), bp.getZ(i + 1), bp.getX(i), bp.getY(i), bp.getZ(i));
  }
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const y0 = lowEave + lift(x, z);
    const y1 = lowEave + lift(xx, zz);
    pushTri(x, y0 - 0.18, z, xx, y1 - 0.18, zz, xx, y1 + 0.72, zz);
    pushTri(x, y0 - 0.18, z, xx, y1 + 0.72, zz, x, y0 + 0.72, z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  projectFinish(geometry, "tile");
  return geometry;
}

// Shaft plus a south-rising monopitch crown. Tower photos show one steep
// concrete plane, high on the south, not a warped hip.
function ecotShaftWithCrown(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  foundation: number,
  shaftTop: number,
  crownH: number,
  rise: number,
) {
  const ring = rectRing(x0, z0, x1, z1);
  const totalMax = shaftTop + crownH + rise;
  const geo = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: totalMax - foundation,
  });
  geo.rotateX(-Math.PI / 2).translate(0, foundation, 0);
  const flat = solid(geo);
  const pos = flat.getAttribute("position");
  const cut = shaftTop - 0.08;
  const span = z1 - z0 || 1;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < cut) continue;
    const tz = (pos.getZ(i) - z0) / span;
    pos.setY(i, shaftTop + crownH + rise * tz);
  }
  flat.computeVertexNormals();
  projectConcrete(flat);
  return flat;
}

function slopedConcreteCap(ring: Ring, lowEave: number, rise: number, dirX: number, dirZ: number) {
  const lift = slopeLift(ring, dirX, dirZ, rise);
  const top = new ShapeGeometry(footprint(ring));
  top.rotateX(-Math.PI / 2);
  const topPos = top.getAttribute("position");
  for (let i = 0; i < topPos.count; i++) {
    topPos.setY(i, lowEave + 0.28 + lift(topPos.getX(i), topPos.getZ(i)));
  }
  const flat = solid(top);
  projectConcrete(flat);
  return flat;
}

function addWindows(
  ring: Ring,
  grade: number,
  stories: number,
  story: number,
  glass: Matrix4[],
  reveals: Matrix4[],
  style: WindowStyle = "punched",
  keep?: (face: { ox: number; oz: number; x: number; z: number; xx: number; zz: number }) => boolean,
) {
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  const bayW =
    style === "wide"
      ? 1.85
      : style === "sparse"
        ? 0.92
        : style === "colonnade"
          ? 1.22
          : style === "lawn"
            ? 0.78
            : style === "shaft"
              ? 0.7
              : style === "dlc"
                ? 1.05
                : 1.08;
  const bayH =
    style === "wide"
      ? 2.15
      : style === "sparse"
        ? 1.28
        : style === "colonnade"
          ? 2.42
          : style === "lawn"
            ? 2.48
            : style === "shaft"
              ? 1.48
              : style === "dlc"
                ? 1.62
                : 1.52;
  const spacing =
    style === "wide"
      ? 3.15
      : style === "sparse"
        ? 4.6
        : style === "colonnade"
          ? 2.72
          : style === "lawn"
            ? 1.72
            : style === "shaft"
              ? 2.9
              : style === "dlc"
                ? 3.15
                : 2.65;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const dx = xx - x;
    const dz = zz - z;
    const length = Math.hypot(dx, dz);
    if (length < 3.2) continue;
    const ux = dx / length;
    const uz = dz / length;
    const ox = outward * uz;
    const oz = outward * -ux;
    if (keep && !keep({ ox, oz, x, z, xx, zz })) continue;
    const yaw = Math.atan2(ox, oz);
    const bays = Math.max(1, Math.floor((length - 1.6) / spacing));
    for (let bay = 0; bay < bays; bay++) {
      if (style === "sparse" && bay % 2 === 1) continue;
      const u = ((bay + 0.5) / bays) * length;
      const px = x + ux * u;
      const pz = z + uz * u;
      for (let floor = 0; floor < stories; floor++) {
        if (style === "sparse" && floor === 0) continue;
        const h = bayH;
        const y = grade + (style === "lawn" || style === "colonnade" ? 1.95 : 1.58) + floor * story;
        const basis = new Matrix4().makeRotationY(yaw);
        glass.push(basis.clone().scale(new Vector3(bayW, h, 0.05)).setPosition(px + ox * 0.07, y, pz + oz * 0.07));
        reveals.push(
          basis
            .clone()
            .scale(new Vector3(bayW + 0.42, h + 0.36, 0.28))
            .setPosition(px + ox * 0.12, y, pz + oz * 0.12),
        );
      }
    }
  }
}

function addColonnadePiers(
  ring: Ring,
  grade: number,
  height: number,
  piers: Matrix4[],
  keep?: (face: { ox: number; oz: number }) => boolean,
) {
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const dx = xx - x;
    const dz = zz - z;
    const length = Math.hypot(dx, dz);
    if (length < 8) continue;
    const ux = dx / length;
    const uz = dz / length;
    const ox = outward * uz;
    const oz = outward * -ux;
    if (keep && !keep({ ox, oz })) continue;
    const yaw = Math.atan2(ox, oz);
    const bays = Math.max(3, Math.round(length / 2.35));
    for (let bay = 0; bay <= bays; bay++) {
      const u = (bay / bays) * length;
      const px = x + ux * u + ox * 0.92;
      const pz = z + uz * u + oz * 0.92;
      piers.push(
        new Matrix4()
          .makeRotationY(yaw)
          .scale(new Vector3(0.58, height, 2.85))
          .setPosition(px, grade + height / 2, pz),
      );
    }
    for (let bay = 0; bay < bays; bay++) {
      const u = ((bay + 0.5) / bays) * length;
      const px = x + ux * u + ox * 1.05;
      const pz = z + uz * u + oz * 1.05;
      piers.push(
        new Matrix4()
          .makeRotationY(yaw)
          .scale(new Vector3(1.55, 0.22, 1.15))
          .setPosition(px, grade + 6.15, pz),
      );
    }
    piers.push(
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(length + 0.4, 0.52, 2.55))
        .setPosition((x + xx) / 2 + ox * 1.05, grade + height - 0.08, (z + zz) / 2 + oz * 1.05),
    );
    piers.push(
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(length + 0.4, 0.58, 2.55))
        .setPosition((x + xx) / 2 + ox * 1.05, grade + 3.58, (z + zz) / 2 + oz * 1.05),
    );
  }
}

function addDoors(site: Site, ground: Elevation, doors: Matrix4[], reveals: Matrix4[]) {
  const ring = site.ring;
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  for (const entrance of site.entrances) {
    let best = { dist: Infinity, ox: 0, oz: 1, x: entrance.x, z: entrance.z };
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [xx, zz] = ring[(i + 1) % ring.length];
      const dx = xx - x;
      const dz = zz - z;
      const length = Math.hypot(dx, dz);
      if (length < 0.4) continue;
      const u = Math.max(0, Math.min(1, ((entrance.x - x) * dx + (entrance.z - z) * dz) / length ** 2));
      const px = x + dx * u;
      const pz = z + dz * u;
      const dist = Math.hypot(entrance.x - px, entrance.z - pz);
      if (dist < best.dist) {
        best = {
          dist,
          ox: (outward * dz) / length,
          oz: (outward * -dx) / length,
          x: px,
          z: pz,
        };
      }
    }
    const y = ground(best.x, best.z);
    const yaw = Math.atan2(best.ox, best.oz);
    const basis = new Matrix4().makeRotationY(yaw);
    doors.push(
      basis
        .clone()
        .scale(new Vector3(2.2, 2.85, 0.1))
        .setPosition(best.x + best.ox * 0.16, y + 1.42, best.z + best.oz * 0.16),
    );
    reveals.push(
      basis
        .clone()
        .scale(new Vector3(2.6, 3.15, 0.18))
        .setPosition(best.x + best.ox * 0.05, y + 1.55, best.z + best.oz * 0.05),
    );
  }
}

function mesh(geometry: BufferGeometry, material: MeshStandardMaterial, name: string, shadow = true) {
  const item = new Mesh(geometry, material);
  item.name = name;
  item.castShadow = shadow;
  item.receiveShadow = true;
  return item;
}

function concreteBox(w: number, h: number, d: number) {
  return finishGeometry(new BoxGeometry(w, h, d), "concrete");
}

function stoneBox(w: number, h: number, d: number) {
  return finishGeometry(new BoxGeometry(w, h, d), "sandstone");
}

function addStairBay(
  group: Group,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  baseY: number,
  grade: number,
  top: number,
  rise: number,
  dirX: number,
  dirZ: number,
  floors: number,
  face: "W" | "E" | "S" | "N",
  concrete: MeshStandardMaterial,
  stone: MeshStandardMaterial,
  glass: Matrix4[],
  reveals: Matrix4[],
  piers: Matrix4[],
  panels: Matrix4[],
  name: string,
) {
  const ring = rectRing(x0, z0, x1, z1);
  group.add(mesh(slopedWalls(ring, baseY, top, rise, dirX, dirZ, "concrete"), concrete, name + "-walls"));
  // Plaza and tower photos show concrete stair caps, not a tile deck.
  group.add(mesh(slopedConcreteCap(ring, top, rise, dirX, dirZ), concrete, name + "-cap"));

  const panelH = Math.max(8, top - grade - 1.6);

  // Plaza, west, tower and aerial photos: concrete piers, buff sandstone
  // infill, and a stack of nearly square lights in a concrete spine.
  // Sandstone stays between the piers so the stair face does not read as a tan slab.
  const dress = (faceName: "W" | "E" | "S" | "N") => {
    const ew = faceName === "E" || faceName === "W";
    const faceSign = faceName === "E" || faceName === "S" ? 1 : -1;
    const faceYaw = faceName === "E" ? Math.PI / 2 : faceName === "W" ? -Math.PI / 2 : faceName === "S" ? 0 : Math.PI;
    const faceX = faceName === "E" ? x1 : faceName === "W" ? x0 : (x0 + x1) / 2;
    const faceZ = faceName === "S" ? z1 : faceName === "N" ? z0 : (z0 + z1) / 2;
    const faceSpan = ew ? z1 - z0 : x1 - x0;
    if (faceSpan < 6.2) return;
    const faceBasis = new Matrix4().makeRotationY(faceYaw);
    const bays = faceSpan > 14.5 ? 2 : 1;
    const pierW = 0.62;
    const spineW = Math.min(2.7, Math.max(2.15, faceSpan * (bays === 2 ? 0.13 : 0.2)));
    const cheek = Math.min(bays === 2 ? 2.15 : 2.55, Math.max(1.45, (faceSpan / bays - spineW - pierW * 3) / 2));
    const out = faceSign * 0.42;
    for (let bay = 0; bay < bays; bay++) {
      const t = bays === 1 ? 0 : bay === 0 ? -0.24 : 0.24;
      const cx = ew ? faceX : faceX + t * faceSpan;
      const cz = ew ? faceZ + t * faceSpan : faceZ;
      const along = (offset: number, extraOut = 0) => ({
        x: cx + (ew ? out + faceSign * extraOut : offset),
        z: cz + (ew ? offset : out + faceSign * extraOut),
      });
      for (const side of [-1, 1]) {
        const pierOff = side * (spineW / 2 + cheek + pierW);
        const cheekOff = side * (spineW / 2 + cheek / 2 + 0.08);
        const pierAt = along(pierOff);
        const cheekAt = along(cheekOff);
        piers.push(
          faceBasis
            .clone()
            .scale(new Vector3(pierW, panelH + 0.85, 0.72))
            .setPosition(pierAt.x, grade + 0.9 + panelH / 2, pierAt.z),
        );
        panels.push(
          faceBasis
            .clone()
            .scale(new Vector3(cheek, panelH, 0.22))
            .setPosition(cheekAt.x, grade + 1.05 + panelH / 2, cheekAt.z),
        );
      }
      const spineAt = along(0);
      piers.push(
        faceBasis
          .clone()
          .scale(new Vector3(spineW, panelH + 0.55, 0.64))
          .setPosition(spineAt.x, grade + 0.95 + panelH / 2, spineAt.z),
      );
      for (let floor = 0; floor < floors; floor++) {
        const wy = grade + 2.55 + floor * STORY;
        if (wy + 1.15 > top - 0.45) continue;
        const winAt = along(0, 0.4);
        const revealAt = along(0, 0.28);
        glass.push(faceBasis.clone().scale(new Vector3(2.18, 2.12, 0.05)).setPosition(winAt.x, wy, winAt.z));
        reveals.push(faceBasis.clone().scale(new Vector3(2.52, 2.46, 0.22)).setPosition(revealAt.x, wy, revealAt.z));
      }
    }
  };
  dress(face);
  // Plaza and west cameras also see the south return of the west stairs.
  if (face === "W" && z1 - z0 > 10) dress("S");
  if (face === "E" && z1 - z0 > 10) dress("S");
}

// Lawn photos: grouped vertical lights punched in the sandstone base and
// the concrete shaft. Sandstone is the water table, not a full-height skin.
function addTowerWindowBays(ring: Ring, grade: number, stories: number, glass: Matrix4[], reveals: Matrix4[]) {
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const dx = xx - x;
    const dz = zz - z;
    const length = Math.hypot(dx, dz);
    if (length < 12) continue;
    const ux = dx / length;
    const uz = dz / length;
    const ox = outward * uz;
    const oz = outward * -ux;
    const yaw = Math.atan2(ox, oz);
    const bays = Math.max(4, Math.round(length / 4.6));
    for (let bay = 0; bay < bays; bay++) {
      const u = ((bay + 0.5) / bays) * length;
      const px = x + ux * u;
      const pz = z + uz * u;
      for (let floor = 0; floor < stories; floor++) {
        const y = grade + 1.72 + floor * STORY;
        const basis = new Matrix4().makeRotationY(yaw);
        for (const uOff of [-0.84, -0.28, 0.28, 0.84]) {
          const wx = px + ux * uOff;
          const wz = pz + uz * uOff;
          glass.push(basis.clone().scale(new Vector3(0.46, 1.82, 0.05)).setPosition(wx + ox * 0.2, y, wz + oz * 0.2));
          reveals.push(basis.clone().scale(new Vector3(0.7, 2.12, 0.18)).setPosition(wx + ox * 0.1, y, wz + oz * 0.1));
        }
      }
    }
  }
}

export function createEngineering(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "engineering-center";
  const find = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return source as Mesh<BufferGeometry, MeshStandardMaterial>;
  };

  const concreteTex = boardFormedTexture();
  const concrete = new MeshStandardMaterial({
    name: "eng-concrete",
    color: 0xb7c8d0,
    map: concreteTex,
    bumpMap: concreteTex,
    bumpScale: 1.05,
    roughness: 0.94,
    metalness: 0,
  });
  const shaftMat = new MeshStandardMaterial({
    name: "eng-shaft-concrete",
    color: 0xb0c4cc,
    map: concreteTex,
    bumpMap: concreteTex,
    bumpScale: 1.12,
    roughness: 0.95,
    metalness: 0,
  });
  const sandstoneTex = buffSandstoneTexture();
  const stone = new MeshStandardMaterial({
    name: "eng-sandstone",
    color: 0xd2c0a4,
    map: sandstoneTex,
    bumpMap: sandstoneTex,
    bumpScale: 0.22,
    roughness: 0.93,
    metalness: 0,
  });

  const tile = find("terracotta-roofs").material.clone();
  tile.name = "eng-tile";
  // Warm campus sun otherwise blows the shared tile into a salmon slab.
  tile.color.setRGB(0.74, 0.62, 0.58);
  tile.side = DoubleSide;
  tile.shadowSide = FrontSide;

  const limestone = find("limestone-trim").material;
  const doorMat = find("doors").material;
  const glassTex = engineeringGlassTexture();
  const glassMat = new MeshStandardMaterial({
    name: "eng-glass",
    color: 0xffffff,
    map: glassTex,
    roughness: 0.16,
    metalness: 0.28,
    envMapIntensity: 0.65,
  });
  const lobbyGlassMat = new MeshStandardMaterial({
    name: "eng-lobby-glass",
    color: 0xffffff,
    map: glassTex,
    roughness: 0.14,
    metalness: 0.38,
    envMapIntensity: 0.7,
  });
  const revealMat = new MeshStandardMaterial({ name: "eng-reveal", color: 0x3a3e40, roughness: 0.9 });
  const louverMat = new MeshStandardMaterial({ name: "eng-louver", color: 0x1a1c1e, roughness: 0.82, metalness: 0.06 });
  const soffitMat = new MeshStandardMaterial({ name: "eng-soffit", color: 0x6a6c68, roughness: 0.88 });
  const membrane = new MeshStandardMaterial({ name: "eng-membrane", color: 0xb0ada6, roughness: 0.9 });
  const domeMat = new MeshStandardMaterial({ name: "eng-dome", color: 0xe6e2da, roughness: 0.44, metalness: 0.08 });
  const glass: Matrix4[] = [];
  const reveals: Matrix4[] = [];
  const doors: Matrix4[] = [];
  const louvers: Matrix4[] = [];
  const piers: Matrix4[] = [];
  const stonePanels: Matrix4[] = [];

  const later = new Set([-9826676, -9826677]);
  const towers = new Set([205668779, 205668781]);
  const lawnBase = new Set([205668771, 205668772, 205668778, 205668781, 205668783]);
  const westWater = new Set([205668774, 205668775]);
  const skipMass = new Set([205668780, engineeringBridge]);

  // Photo eaves: CS is one storey, classroom and mechanical two, the labs
  // three. High eaves stay well under ECOT so plaza and west cameras see the shaft.
  const shed: Record<number, { low: number; high: number }> = {
    [-2762971]: { low: 8.6, high: 13.2 },
    205668771: { low: 8.2, high: 12.8 },
    205668772: { low: 8.0, high: 12.6 },
    205668773: { low: 8.4, high: 13.0 },
    205668774: { low: 7.4, high: 11.2 },
    205668775: { low: 5.3, high: 8.6 },
    205668776: { low: 8.4, high: 13.0 },
    205668778: { low: 7.2, high: 10.8 },
    205668783: { low: 7.0, high: 10.6 },
  };

  for (const site of parts) {
    if (skipMass.has(site.id)) continue;
    const grades = site.ring.map(([x, z]) => ground(x, z));
    const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
    const foundation = Math.min(...grades) - 1.5;
    const laterWing = later.has(site.id);

    if (laterWing) {
      const eave = grade + (site.id === -9826677 ? 13.6 : 10.8);
      const wallFinish: WallFinish = site.id === -9826677 ? "sandstone" : "concrete";
      const wallMat = site.id === -9826677 ? stone : concrete;
      group.add(mesh(extrudeWalls(site.ring, foundation, eave, wallFinish), wallMat, "eng-" + site.id + "-walls"));
      if (site.id === -9826677) {
        const { dirX, dirZ } = shedDir(site.ring);
        group.add(mesh(slopedRoof(site.ring, eave, 5.6, dirX, dirZ), tile, "eng-" + site.id + "-tile"));
      } else {
        group.add(mesh(slab(site.ring, eave, 0.28, "concrete"), membrane, "eng-" + site.id + "-roof"));
      }
      addWindows(site.ring, grade, site.id === -9826677 ? 3 : 3, STORY, glass, reveals, site.id === -9826677 ? "dlc" : "punched");
      addDoors(site, ground, doors, reveals);
      continue;
    }

    if (towers.has(site.id)) {
      const top = grade + 20.8;
      group.add(mesh(extrudeWalls(site.ring, foundation, grade + 3.7, "sandstone"), stone, "eng-" + site.id + "-base"));
      group.add(mesh(extrudeWalls(site.ring, grade + 3.55, top, "concrete"), concrete, "eng-" + site.id + "-walls"));
      group.add(mesh(slab(site.ring, top, 0.38, "concrete"), concrete, "eng-" + site.id + "-cap"));
      addTowerWindowBays(site.ring, grade, 4, glass, reveals);
      const mid = centroid(site.ring);
      const xs = site.ring.map(([x]) => x);
      const zs = site.ring.map(([, z]) => z);
      const spanX = Math.max(...xs) - Math.min(...xs);
      const spanZ = Math.max(...zs) - Math.min(...zs);
      // Lawn photos show two dark mechanical slots under a scalloped tile lip.
      louvers.push(new Matrix4().makeScale(spanX * 0.38, 3.55, 0.3).setPosition(mid.x - spanX * 0.22, top - 3.85, Math.min(...zs) - 0.18));
      louvers.push(new Matrix4().makeScale(spanX * 0.38, 3.55, 0.3).setPosition(mid.x + spanX * 0.22, top - 3.85, Math.min(...zs) - 0.18));
      louvers.push(new Matrix4().makeScale(spanX * 0.38, 3.55, 0.3).setPosition(mid.x - spanX * 0.22, top - 3.85, Math.max(...zs) + 0.18));
      louvers.push(new Matrix4().makeScale(spanX * 0.38, 3.55, 0.3).setPosition(mid.x + spanX * 0.22, top - 3.85, Math.max(...zs) + 0.18));
      louvers.push(new Matrix4().makeScale(0.26, 1.45, spanZ * 0.5).setPosition(Math.min(...xs) - 0.16, top - 6.7, mid.z));
      louvers.push(new Matrix4().makeScale(0.26, 1.45, spanZ * 0.5).setPosition(Math.max(...xs) + 0.16, top - 6.7, mid.z));
      group.add(mesh(slab(site.ring, top + 0.18, 0.32, "tile"), tile, "eng-" + site.id + "-lip"));
      addDoors(site, ground, doors, reveals);
      continue;
    }

    const spec = shed[site.id] ?? { low: 8.0, high: 12.6 };
    const lowEave = grade + spec.low;
    const { dirX, dirZ } = shedDir(site.ring);
    const profile = roofProfile(site.ring, dirX, dirZ, Math.max(2.4, spec.high - spec.low));
    const rise = profile.rise;
    const lift = profile.bays > 1 ? profile.lift : undefined;
    const useStone = lawnBase.has(site.id);
    const water = westWater.has(site.id);
    if (useStone) {
      group.add(mesh(extrudeWalls(site.ring, foundation, grade + 3.45, "sandstone"), stone, "eng-" + site.id + "-base"));
      group.add(
        mesh(
          slopedWalls(site.ring, grade + 3.32, lowEave, rise, dirX, dirZ, "concrete", lift),
          concrete,
          "eng-" + site.id + "-walls",
        ),
      );
    } else if (water) {
      group.add(mesh(extrudeWalls(site.ring, foundation, grade + 2.05, "sandstone"), stone, "eng-" + site.id + "-base"));
      group.add(
        mesh(
          slopedWalls(site.ring, grade + 1.92, lowEave, rise, dirX, dirZ, "concrete", lift),
          concrete,
          "eng-" + site.id + "-walls",
        ),
      );
    } else {
      group.add(
        mesh(
          slopedWalls(site.ring, foundation, lowEave, rise, dirX, dirZ, "concrete", lift),
          concrete,
          "eng-" + site.id + "-walls",
        ),
      );
    }
    group.add(mesh(slopedRoof(site.ring, lowEave, rise, dirX, dirZ, lift), tile, "eng-" + site.id + "-tile"));

    if (site.id === 205668775) {
      // West-2013: sandstone water table, board-formed walls, one deep glass bay.
      const westGlass = mesh(new BoxGeometry(0.12, 2.65, 11.6), lobbyGlassMat, "cs-west-glass", false);
      westGlass.position.set(597.55, grade + 3.42, 231.7);
      group.add(westGlass);
      const westReveal = mesh(concreteBox(0.62, 3.15, 12.55), concrete, "cs-west-reveal");
      westReveal.position.set(597.92, grade + 3.42, 231.7);
      group.add(westReveal);
      const westHead = mesh(concreteBox(0.7, 0.38, 12.7), concrete, "cs-west-head");
      westHead.position.set(597.78, grade + 4.92, 231.7);
      group.add(westHead);
      addWindows(site.ring, grade, 1, STORY, glass, reveals, "sparse", (f) => f.ox > 0.3 || f.oz < -0.35);
    } else if (site.id === 205668774) {
      addWindows(site.ring, grade, 2, STORY, glass, reveals, "colonnade", (f) => f.ox < -0.35 || f.oz > 0.3);
      addWindows(site.ring, grade, 2, STORY, glass, reveals, "punched", (f) => f.ox > 0.35);
      addColonnadePiers(site.ring, grade, 6.85, piers, (f) => f.ox < -0.35 || f.oz > 0.3);
    } else if (site.id === 205668772 || site.id === 205668783 || site.id === 205668778 || site.id === 205668771) {
      addWindows(site.ring, grade, 1, STORY, glass, reveals, "lawn", (f) => f.oz < -0.3 || f.oz > 0.3 || f.ox < -0.3);
      addWindows(site.ring, grade, 2, STORY, glass, reveals, "sparse", (f) => f.ox > 0.3);
    } else {
      addWindows(site.ring, grade, 2, STORY, glass, reveals, "sparse");
    }
    addDoors(site, ground, doors, reveals);
  }

  // ECOT podium from the surveyed 40-vertex ring, then stair wings and shaft.
  const office = siteOf(205668780);
  const officeGrades = office.ring.map(([x, z]) => ground(x, z));
  const officeGrade = officeGrades.reduce((sum, y) => sum + y, 0) / officeGrades.length;
  const officeBase = Math.min(...officeGrades) - 1.5;
  const podiumEave = officeGrade + 4.55;
  group.add(mesh(extrudeWalls(office.ring, officeBase, podiumEave, "concrete"), concrete, "ecot-podium"));
  group.add(mesh(slab(office.ring, podiumEave, 0.28, "concrete"), membrane, "ecot-podium-roof"));
  // West-2013 shows a buff sandstone water table at the office-tower base.
  const water = mesh(stoneBox(0.38, 1.85, 18.6), stone, "ecot-west-water");
  water.position.set(632.62, officeGrade + 0.95, 164.4);
  group.add(water);
  addDoors(office, ground, doors, reveals);

  const shaftTop = officeGrade + ECOT_SHAFT_H;
  group.add(
    mesh(
      ecotShaftWithCrown(ECOT_X0, ECOT_Z0, ECOT_X1, ECOT_Z1, officeBase, shaftTop, ECOT_CROWN_H, ECOT_CROWN_RISE),
      shaftMat,
      "ecot-shaft",
    ),
  );
  group.add(
    mesh(slopedConcreteCap(rectRing(ECOT_X0, ECOT_Z0, ECOT_X1, ECOT_Z1), shaftTop + ECOT_CROWN_H, ECOT_CROWN_RISE, 0, 1), shaftMat, "ecot-crown-cap"),
  );
  const mast = mesh(new CylinderGeometry(0.05, 0.085, 8.2, 6), limestone, "ecot-mast");
  mast.position.set(ECOT_X0 + 1.6, shaftTop + ECOT_CROWN_H + ECOT_CROWN_RISE + 2.6, ECOT_Z1 - 1.4);
  group.add(mast);
  // Aerial photos show a dark glass curtain on the shaft west face between the stair bays.
  const shaftGlass = mesh(new BoxGeometry(0.1, 8.4, 11.2), lobbyGlassMat, "ecot-shaft-glass", false);
  shaftGlass.position.set(ECOT_X0 - 0.08, officeGrade + 5.55, (147.35 + 159.56) / 2);
  group.add(shaftGlass);

  // West-2013 shows two dark mechanical louver fields; tower photos show
  // four vertical crown slots on the high south and west faces.
  // West-2013 mechanical fields read as stacked horizontal slats, not blank plates.
  for (const z0 of [ECOT_CZ - 3.85, ECOT_CZ + 3.85]) {
    louvers.push(new Matrix4().makeScale(0.18, 5.35, 7.45).setPosition(ECOT_X0 - 0.16, shaftTop - 5.45, z0));
    for (let s = 0; s < 14; s++) {
      louvers.push(new Matrix4().makeScale(0.22, 0.16, 7.25).setPosition(ECOT_X0 - 0.26, shaftTop - 7.85 + s * 0.36, z0));
    }
  }
  louvers.push(new Matrix4().makeScale(ECOT_W - 2.2, 2.55, 0.22).setPosition(ECOT_CX, shaftTop - 2.45, ECOT_Z0 - 0.16));
  louvers.push(new Matrix4().makeScale(ECOT_W - 2.2, 2.55, 0.22).setPosition(ECOT_CX, shaftTop - 5.25, ECOT_Z0 - 0.16));
  louvers.push(new Matrix4().makeScale(ECOT_W - 2.2, 2.55, 0.22).setPosition(ECOT_CX, shaftTop - 2.45, ECOT_Z1 + 0.16));
  louvers.push(new Matrix4().makeScale(ECOT_W - 2.2, 2.55, 0.22).setPosition(ECOT_CX, shaftTop - 5.25, ECOT_Z1 + 0.16));
  louvers.push(new Matrix4().makeScale(0.22, 2.55, ECOT_D - 2.0).setPosition(ECOT_X1 + 0.16, shaftTop - 2.45, ECOT_CZ));
  louvers.push(new Matrix4().makeScale(0.22, 2.55, ECOT_D - 2.0).setPosition(ECOT_X1 + 0.16, shaftTop - 5.25, ECOT_CZ));
  for (let i = 0; i < 4; i++) {
    const z = ECOT_Z0 + 2.55 + i * 3.55;
    const y = shaftTop + ECOT_CROWN_H + ((z - ECOT_Z0) / ECOT_D) * ECOT_CROWN_RISE - 3.15;
    louvers.push(new Matrix4().makeScale(0.16, 5.15, 0.42).setPosition(ECOT_X0 - 0.18, y, z));
    louvers.push(new Matrix4().makeScale(0.16, 5.15, 0.42).setPosition(ECOT_X1 + 0.18, y, z));
  }
  for (let i = 0; i < 4; i++) {
    louvers.push(
      new Matrix4()
        .makeScale(0.42, 5.05, 0.16)
        .setPosition(ECOT_X0 + 2.55 + i * 3.55, shaftTop + ECOT_CROWN_H + ECOT_CROWN_RISE - 3.15, ECOT_Z1 + 0.18),
    );
  }
  for (let i = 0; i < 3; i++) {
    louvers.push(
      new Matrix4()
        .makeScale(0.4, 4.15, 0.16)
        .setPosition(ECOT_X0 + 3.4 + i * 4.15, shaftTop + ECOT_CROWN_H + 1.55, ECOT_Z0 - 0.16),
    );
  }

  // Stair wings sit on the surveyed ECOT ring and climb toward the shaft.
  addStairBay(group, 619.51, 141.76, 632.85, 153.36, officeBase, officeGrade, officeGrade + 30.2, 3.6, 1, 0.1, 8, "W", shaftMat, stone, glass, reveals, piers, stonePanels, "ecot-nw-stair");
  addStairBay(group, 632.85, 134.54, 647.32, 147.35, officeBase, officeGrade, officeGrade + 26.4, 4.0, 0.2, 1, 7, "W", shaftMat, stone, glass, reveals, piers, stonePanels, "ecot-nw-bay");
  addStairBay(group, 632.85, 159.56, 644.28, 177.99, officeBase, officeGrade, officeGrade + 31.0, 4.4, 0.25, -1, 8, "W", shaftMat, stone, glass, reveals, piers, stonePanels, "ecot-sw-stair");
  addStairBay(group, 668.63, 152.88, 680.9, 165.56, officeBase, officeGrade, officeGrade + 22.4, 4.8, -1, 0, 6, "E", shaftMat, stone, glass, reveals, piers, stonePanels, "ecot-east-wing");
  addStairBay(group, 647.32, 128.47, 655.25, 147.35, officeBase, officeGrade, officeGrade + 21.2, 4.4, 0, 1, 5, "N", shaftMat, stone, glass, reveals, piers, stonePanels, "ecot-north-wing");

  // West lobby glass under the concrete overhang at the surveyed entrance.
  const lobbyY = ground(632.85, 164.82);
  for (let i = 0; i < 6; i++) {
    const column = mesh(concreteBox(0.48, 3.95, 0.48), concrete, "ecot-lobby-column");
    column.position.set(629.15, lobbyY + 1.98, 156.05 + i * 3.35);
    group.add(column);
  }
  const canopy = mesh(concreteBox(6.4, 0.42, 19.4), concrete, "ecot-lobby-canopy");
  canopy.position.set(629.55, lobbyY + 4.12, 164.4);
  group.add(canopy);
  const lobbyGlass = mesh(new BoxGeometry(0.1, 3.55, 16.4), lobbyGlassMat, "ecot-lobby-glass", false);
  lobbyGlass.position.set(632.55, lobbyY + 1.82, 164.4);
  group.add(lobbyGlass);
  const overhang = mesh(concreteBox(8.8, 3.85, 17.6), concrete, "ecot-lobby-overhang");
  overhang.position.set(637.05, lobbyY + 6.35, 164.5);
  group.add(overhang);
  for (const lz of [156.15, 172.65]) {
    const cheek = mesh(stoneBox(0.42, 3.55, 3.15), stone, "ecot-lobby-sandstone");
    cheek.position.set(632.62, lobbyY + 1.82, lz);
    group.add(cheek);
  }

  const dlc = siteOf(-9826677);
  const dlcGrades = dlc.ring.map(([x, z]) => ground(x, z));
  const dlcGrade = dlcGrades.reduce((sum, y) => sum + y, 0) / dlcGrades.length;
  const dlcEave = dlcGrade + 13.6;
  const domeDrum = mesh(new CylinderGeometry(2.15, 2.25, 1.35, 12), limestone, "dlc-dome-drum");
  domeDrum.position.set(786.2, dlcEave + 0.78, 124.8);
  group.add(domeDrum);
  const dome = mesh(new SphereGeometry(2.25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), domeMat, "dlc-dome");
  dome.position.set(786.2, dlcEave + 1.42, 124.8);
  group.add(dome);

  const bridge = siteOf(engineeringBridge);
  const bridgeGrades = bridge.ring.map(([x, z]) => ground(x, z));
  const clearance = Math.max(...bridgeGrades) + 5.15;
  const bridgeTop = clearance + 3.85;
  group.add(mesh(extrudeWalls(bridge.ring, clearance, bridgeTop, "concrete"), concrete, "itll-connector-walls"));
  group.add(mesh(slab(bridge.ring, clearance - 0.22, 0.22, "concrete"), soffitMat, "itll-connector-soffit"));
  group.add(mesh(slab(bridge.ring, bridgeTop, 0.28, "concrete"), concrete, "itll-connector-roof"));
  addWindows(bridge.ring, clearance + 0.35, 1, 3.2, glass, reveals, "wide");

  if (glass.length) {
    const windows = new InstancedMesh(new BoxGeometry(1, 1, 1), glassMat, glass.length);
    windows.name = "engineering-windows";
    glass.forEach((matrix, i) => windows.setMatrixAt(i, matrix));
    windows.instanceMatrix.needsUpdate = true;
    windows.castShadow = false;
    windows.receiveShadow = true;
    group.add(windows);
  }
  if (reveals.length) {
    const surrounds = new InstancedMesh(new BoxGeometry(1, 1, 1), revealMat, reveals.length);
    surrounds.name = "engineering-trim";
    reveals.forEach((matrix, i) => surrounds.setMatrixAt(i, matrix));
    surrounds.instanceMatrix.needsUpdate = true;
    surrounds.castShadow = true;
    surrounds.receiveShadow = true;
    group.add(surrounds);
  }
  if (doors.length) {
    const leaves = new InstancedMesh(new BoxGeometry(1, 1, 1), doorMat, doors.length);
    leaves.name = "engineering-doors";
    doors.forEach((matrix, i) => leaves.setMatrixAt(i, matrix));
    leaves.instanceMatrix.needsUpdate = true;
    leaves.castShadow = true;
    leaves.receiveShadow = true;
    group.add(leaves);
  }
  if (louvers.length) {
    const slots = new InstancedMesh(new BoxGeometry(1, 1, 1), louverMat, louvers.length);
    slots.name = "engineering-louvers";
    louvers.forEach((matrix, i) => slots.setMatrixAt(i, matrix));
    slots.instanceMatrix.needsUpdate = true;
    slots.castShadow = false;
    group.add(slots);
  }
  if (piers.length) {
    const fins = new InstancedMesh(concreteBox(1, 1, 1), concrete, piers.length);
    fins.name = "engineering-colonnade";
    piers.forEach((matrix, i) => fins.setMatrixAt(i, matrix));
    fins.instanceMatrix.needsUpdate = true;
    fins.castShadow = true;
    fins.receiveShadow = true;
    group.add(fins);
  }
  if (stonePanels.length) {
    const infill = new InstancedMesh(stoneBox(1, 1, 1), stone, stonePanels.length);
    infill.name = "engineering-sandstone-bays";
    stonePanels.forEach((matrix, i) => infill.setMatrixAt(i, matrix));
    infill.instanceMatrix.needsUpdate = true;
    infill.castShadow = true;
    infill.receiveShadow = true;
    group.add(infill);
  }

  return { group, rings: engineeringRings };
}
