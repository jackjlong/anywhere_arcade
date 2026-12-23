import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Shape,
  SRGBColorSpace,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";
import { outwardSash } from "./landmarkMesh.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];
type Rect = { x0: number; z0: number; x1: number; z1: number };

// OSM relation -12098405. Courtyard plan, sandstone, limestone, tile, and
// dovecote chimneys follow the 2010 southwest Commons view, the 2023
// courtyard and entry photos, and the CU / Centerbrook building notes.
// East service-side chimney count remains an estimate.
export const wolfLawId = -12098405;
export const wolfLawIds = new Set([wolfLawId]);

const site = sites.find((item) => item.id === wolfLawId)!;
const ring = site.ring as Ring;

function ringOf(source: Ring) {
  return source.map(([x, z]) => ({ x, z }));
}

export const wolfLawRing = ringOf(ring);
export const rings = [wolfLawRing];

const STORY = 3.32;
const COURT = { x0: 705.2, z0: 835.2, x1: 728.1, z1: 853.1 };

function signedArea(source: Ring) {
  let area = 0;
  for (let i = 0; i < source.length; i++) {
    const [x, z] = source[i];
    const [xx, zz] = source[(i + 1) % source.length];
    area += x * zz - xx * z;
  }
  return area / 2;
}

function inside(source: Ring, x: number, z: number) {
  let hit = false;
  for (let i = 0, j = source.length - 1; i < source.length; j = i++) {
    const [xi, zi] = source[i];
    const [xj, zj] = source[j];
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

function footprint(source: Ring) {
  const shape = new Shape();
  for (const [i, [x, z]] of source.entries()) {
    if (i) shape.lineTo(x, -z);
    else shape.moveTo(x, -z);
  }
  return shape;
}

function extrudeWalls(source: Ring, foundation: number, eave: number) {
  const geometry = new ExtrudeGeometry(footprint(source), {
    bevelEnabled: false,
    depth: eave - foundation,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, foundation, 0);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  projectFinish(flat, "sandstone");
  return flat;
}

function meshFrom(positions: number[]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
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
  const alongX = x1 - x0 >= z1 - z0;
  const positions: number[] = [];
  const face = (a: number[], b: number[], c: number[], last?: number[]) => {
    positions.push(...a, ...b, ...c);
    if (last) positions.push(...a, ...c, ...last);
  };
  if (alongX) {
    const cz = (z0 + z1) / 2;
    const ridge = eave + rise;
    face([x0, eave, z0], [x1, eave, z0], [x1, ridge, cz], [x0, ridge, cz]);
    face([x1, eave, z1], [x0, eave, z1], [x0, ridge, cz], [x1, ridge, cz]);
    face([x0, eave, z0], [x0, ridge, cz], [x0, eave, z1]);
    face([x1, eave, z1], [x1, ridge, cz], [x1, eave, z0]);
  } else {
    const cx = (x0 + x1) / 2;
    const ridge = eave + rise;
    face([x0, eave, z1], [x0, eave, z0], [cx, ridge, z0], [cx, ridge, z1]);
    face([x1, eave, z0], [x1, eave, z1], [cx, ridge, z1], [cx, ridge, z0]);
    face([x0, eave, z0], [cx, ridge, z0], [x1, eave, z0]);
    face([x1, eave, z1], [cx, ridge, z1], [x0, eave, z1]);
  }
  return positions;
}

function wings(source: Ring) {
  const xs = unique(source.map((p) => p[0]));
  const zs = unique(source.map((p) => p[1]));
  const nx = xs.length - 1;
  const nz = zs.length - 1;
  const cell = Array.from({ length: nz }, (_, j) =>
    Array.from({ length: nx }, (_, i) => inside(source, (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)),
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

function storiesOf(rect: Rect) {
  const cx = (rect.x0 + rect.x1) / 2;
  const cz = (rect.z0 + rect.z1) / 2;
  const w = rect.x1 - rect.x0;
  const d = rect.z1 - rect.z0;
  const courtyard = cx > 698 && cx < 734 && cz > 828 && cz < 858;
  const north = cz < 812;
  if (courtyard && (w < 12 || d < 12)) return 4;
  if (courtyard) return 3;
  if (north) return 4;
  if (cz > 860 || cx > 748) return 4;
  if (cx < 692) return 3;
  return 3;
}

function outward(area: number, dx: number, dz: number, length: number) {
  const out = area < 0 ? -1 : 1;
  return { ox: (out * dz) / length, oz: (-out * dx) / length };
}

function facesCourt(mx: number, mz: number, ox: number, oz: number) {
  const x = mx + ox * 1.15;
  const z = mz + oz * 1.15;
  return !inside(ring, x, z) && x > COURT.x0 - 1.4 && x < COURT.x1 + 1.4 && z > COURT.z0 - 1.4 && z < COURT.z1 + 1.4;
}

function mesh(geometry: BufferGeometry, material: MeshStandardMaterial, name: string) {
  const item = new Mesh(geometry, material);
  item.name = name;
  item.castShadow = item.receiveShadow = true;
  return item;
}

function lettering() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#d8cbb4";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = "#b08948";
  ctx.font = "600 78px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("WOLF LAW BUILDING", 512, 128);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, roughness: 0.72, metalness: 0.08 });
}

export function createWolfLaw(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "wolf-law";
  const find = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return source as Mesh<BufferGeometry, MeshStandardMaterial>;
  };
  const stone = find("sandstone-walls").material;
  const tile = find("terracotta-roofs").material.clone();
  tile.side = DoubleSide;
  const limestone = find("limestone-trim").material;
  const sash = find("window-bays");
  const doorMat = find("doors").material;
  const glassMat = sash.material;
  const dark = new MeshStandardMaterial({ color: 0x2a3338, roughness: 0.42 });
  const plaque = lettering();

  const grades = ring.map(([x, z]) => ground(x, z));
  const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
  const foundation = Math.min(...grades) - 1.45;
  const area = signedArea(ring);
  const rects = wings(ring);

  const wallGeoms: BufferGeometry[] = [];
  const roofGeoms: BufferGeometry[] = [];
  const panes: Matrix4[] = [];
  const frames: Matrix4[] = [];
  const extras: Mesh[] = [];

  wallGeoms.push(extrudeWalls(ring, foundation, grade + 3 * STORY + 0.28));

  for (const rect of rects) {
    const stories = storiesOf(rect);
    const eave = grade + stories * STORY + 0.32;
    const rise = Math.min(2.85, 1.55 + stories * 0.2);
    const cx = (rect.x0 + rect.x1) / 2;
    const cz = (rect.z0 + rect.z1) / 2;
    const w = rect.x1 - rect.x0;
    const d = rect.z1 - rect.z0;
    if (stories > 3) {
      const upper = new Mesh(new BoxGeometry(w - 0.12, (stories - 3) * STORY, d - 0.12), stone);
      upper.position.set(cx, grade + 3 * STORY + ((stories - 3) * STORY) / 2, cz);
      upper.castShadow = upper.receiveShadow = true;
      extras.push(upper);
    }
    const courtyardPavilion = cx > 698 && cx < 734 && cz > 828 && cz < 858 && (w < 16 || d < 16);
    const roof = meshFrom(
      courtyardPavilion ? gablePositions(rect, eave, rise, 0.42) : hipPositions(rect, eave, rise, 0.48),
    );
    projectFinish(roof, "tile");
    roofGeoms.push(roof);
    if (courtyardPavilion) {
      const gable = new Mesh(new BoxGeometry(Math.min(w, d) * 0.92, rise * 0.92, 0.28), stone);
      const alongX = w >= d;
      gable.position.set(cx, eave + rise * 0.42, alongX ? rect.z1 : cz);
      if (!alongX) {
        gable.rotation.y = Math.PI / 2;
        gable.position.set(rect.x1, eave + rise * 0.42, cz);
      }
      gable.castShadow = gable.receiveShadow = true;
      extras.push(gable);
      for (const u of [-0.85, 0, 0.85]) {
        const light = new Mesh(new BoxGeometry(0.52, 1.15, 0.08), glassMat);
        light.position.set(
          alongX ? cx + u : rect.x1 + 0.16,
          eave + rise * 0.38,
          alongX ? rect.z1 + 0.16 : cz + u,
        );
        if (!alongX) light.rotation.y = Math.PI / 2;
        extras.push(light);
      }
    }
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
    const courtyard = facesCourt(mx, mz, ox, oz);
    const library = courtyard || mz < 812 || (mx > 748 && mz < 830);
    // Only the taller wings carry a fourth floor. Read it from the wing behind this wall.
    const behind = rects.find(
      (r) => mx - ox > r.x0 - 0.2 && mx - ox < r.x1 + 0.2 && mz - oz > r.z0 - 0.2 && mz - oz < r.z1 + 0.2,
    );
    const stories = courtyard || !behind ? 3 : storiesOf(behind);
    const spacing = courtyard ? 1.85 : library ? 2.05 : 2.75;
    const bays = Math.max(1, Math.round((length - 1.1) / spacing));
    for (let bay = 0; bay < bays; bay++) {
      const u = ((bay + 0.5) / bays) * length;
      const px = x + ux * u + ox * 0.12;
      const pz = z + uz * u + oz * 0.12;
      const nearDoor = site.entrances.some((entrance) => Math.hypot(entrance.x - px, entrance.z - pz) < 2.4);
      if (courtyard) {
        if (nearDoor) continue;
        const w = 0.72;
        const h = 7.35;
        const y = grade + 0.82 + h / 2;
        panes.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(w, h, 1)).setPosition(px, y, pz));
        frames.push(
          new Matrix4()
            .makeRotationY(yaw)
            .scale(new Vector3(w + 0.28, h + 0.26, 0.14))
            .setPosition(px - ox * 0.02, y, pz - oz * 0.02),
        );
        continue;
      }
      for (let floor = 0; floor < stories; floor++) {
        if (nearDoor && floor < 2) continue;
        const tall = library && floor === 0;
        const w = tall ? 0.78 : library ? 0.92 : 1.08;
        const h = tall ? 2.85 : library ? 2.15 : floor === 0 ? 2.2 : 1.95;
        const y = grade + (floor === 0 ? 0.78 : 0.92) + floor * STORY + h / 2;
        panes.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(w, h, 1)).setPosition(px, y, pz));
        frames.push(
          new Matrix4()
            .makeRotationY(yaw)
            .scale(new Vector3(w + 0.3, h + 0.28, 0.14))
            .setPosition(px - ox * 0.02, y, pz - oz * 0.02),
        );
      }
    }
  }

  const doors: Matrix4[] = [];
  for (const entrance of site.entrances) {
    let best = { dist: Infinity, ox: 0, oz: 1, x: entrance.x, z: entrance.z };
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [xx, zz] = ring[(i + 1) % ring.length];
      const dx = xx - x;
      const dz = zz - z;
      const length = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(1, ((entrance.x - x) * dx + (entrance.z - z) * dz) / (length * length)));
      const px = x + dx * t;
      const pz = z + dz * t;
      const dist = Math.hypot(entrance.x - px, entrance.z - pz);
      if (dist < best.dist) {
        const { ox, oz } = outward(area, dx, dz, length);
        best = { dist, ox, oz, x: px, z: pz };
      }
    }
    const y = ground(best.x, best.z);
    const yaw = Math.atan2(best.ox, best.oz);
    doors.push(
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(1.95, 2.72, 0.12))
        .setPosition(best.x + best.ox * 0.2, y + 1.38, best.z + best.oz * 0.2),
    );
    const surround = new Mesh(new BoxGeometry(3.15, 4.85, 0.32), limestone);
    surround.position.set(best.x + best.ox * 0.06, y + 2.35, best.z + best.oz * 0.06);
    surround.rotation.y = yaw;
    surround.castShadow = surround.receiveShadow = true;
    extras.push(surround);
    const niche = new Mesh(new BoxGeometry(1.22, 1.72, 0.18), limestone);
    niche.position.set(best.x + best.ox * 0.17, y + 3.86, best.z + best.oz * 0.17);
    niche.rotation.y = yaw;
    extras.push(niche);
    const arch = new Mesh(new BoxGeometry(1.05, 1.15, 0.08), glassMat);
    arch.position.set(best.x + best.ox * 0.25, y + 3.9, best.z + best.oz * 0.25);
    arch.rotation.y = yaw;
    extras.push(arch);
    const name = new Mesh(new BoxGeometry(2.55, 0.42, 0.06), plaque);
    name.position.set(best.x + best.ox * 0.23, y + 2.98, best.z + best.oz * 0.23);
    name.rotation.y = yaw;
    extras.push(name);
    for (const side of [-1.55, 1.55]) {
      const pier = new Mesh(new BoxGeometry(0.42, 5.15, 0.42), stone);
      const alongX = Math.cos(yaw);
      const alongZ = -Math.sin(yaw);
      pier.position.set(best.x + alongX * side + best.ox * 0.12, y + 2.55, best.z + alongZ * side + best.oz * 0.12);
      pier.rotation.y = yaw;
      pier.castShadow = pier.receiveShadow = true;
      extras.push(pier);
    }
  }

  // Dovecote chimneys sit on occupied wings. Courtyard photos show the
  // library stack; the east service ring is still thin.
  const chimneys: [number, number, number, boolean][] = [
    [716.4, 822.8, 16.4, true],
    [706.2, 812.6, 15.8, true],
    [728.4, 812.8, 15.6, true],
    [748.4, 818.2, 17.2, false],
    [688.2, 822.4, 15.6, false],
    [756.2, 868.4, 16.8, false],
    [734.8, 808.6, 16.4, false],
    [742.2, 848.4, 15.9, false],
  ];
  for (const [x, z, h, dovecote] of chimneys) {
    if (!inside(ring, x, z)) continue;
    const y0 = ground(x, z);
    const stack = new Mesh(new BoxGeometry(dovecote ? 2.15 : 1.45, h, dovecote ? 2.15 : 1.45), stone);
    stack.position.set(x, y0 + h / 2, z);
    stack.castShadow = stack.receiveShadow = true;
    extras.push(stack);
    const cap = new Mesh(new BoxGeometry(dovecote ? 2.42 : 1.68, 0.22, dovecote ? 2.42 : 1.68), limestone);
    cap.position.set(x, y0 + h + 0.08, z);
    extras.push(cap);
    const holes = dovecote ? [-0.48, 0, 0.48] : [-0.32, 0.32];
    for (const side of holes) {
      const hole = new Mesh(new BoxGeometry(0.28, dovecote ? 0.72 : 0.5, 0.12), dark);
      hole.position.set(x + side, y0 + h - (dovecote ? 1.15 : 0.82), z + (dovecote ? 1.1 : 0.76));
      extras.push(hole);
    }
  }

  const courtY = ground(716.6, 848.4);
  const courtWall = new Mesh(new BoxGeometry(22.4, 1.18, 0.58), stone);
  courtWall.position.set(716.6, courtY + 0.56, 852.55);
  courtWall.castShadow = courtWall.receiveShadow = true;
  extras.push(courtWall);
  const courtCap = new Mesh(new BoxGeometry(22.6, 0.12, 0.7), limestone);
  courtCap.position.set(716.6, courtY + 1.18, 852.55);
  extras.push(courtCap);
  for (let s = 0; s < 4; s++) {
    const step = new Mesh(new BoxGeometry(8.4, 0.16, 0.42), limestone);
    step.position.set(716.6, courtY + 0.08 + s * 0.16, 854.4 - s * 0.38);
    extras.push(step);
  }

  const walls = mesh(mergeGeometries(wallGeoms, false)!, stone, "wolf-walls");
  group.add(walls);
  if (roofGeoms.length) {
    const roofs = mesh(mergeGeometries(roofGeoms, false)!, tile, "wolf-roofs");
    group.add(roofs);
  }

  const windows = new InstancedMesh(outwardSash(sash.geometry), glassMat, Math.max(1, panes.length));
  windows.name = "wolf-windows";
  panes.forEach((matrix, i) => windows.setMatrixAt(i, matrix));
  windows.count = panes.length;
  windows.castShadow = false;
  windows.receiveShadow = true;
  group.add(windows);

  const surrounds = new InstancedMesh(new BoxGeometry(1, 1, 1), limestone, Math.max(1, frames.length));
  surrounds.name = "wolf-trim";
  frames.forEach((matrix, i) => surrounds.setMatrixAt(i, matrix));
  surrounds.count = frames.length;
  surrounds.castShadow = surrounds.receiveShadow = true;
  group.add(surrounds);

  const doorMesh = new InstancedMesh(new BoxGeometry(1, 1, 1), doorMat, Math.max(1, doors.length));
  doorMesh.name = "wolf-doors";
  doors.forEach((matrix, i) => doorMesh.setMatrixAt(i, matrix));
  doorMesh.count = doors.length;
  group.add(doorMesh);
  group.add(...extras);
  return group;
}
