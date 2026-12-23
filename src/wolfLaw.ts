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

// OSM relation -12098405. Stepped Lyons sandstone courtyard wings,
// Indiana limestone belt courses, terracotta courtyard tile skirt and roof
// hips/gables, tall narrow library window bays with upper clerestory band,
// dovecote chimneys along the ridge, and limestone WOLF LAW BUILDING portal.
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

function extrudeWalls(source: Ring, y0: number, y1: number) {
  const geometry = new ExtrudeGeometry(footprint(source), {
    bevelEnabled: false,
    depth: Math.max(0.12, y1 - y0),
  });
  geometry.rotateX(-Math.PI / 2).translate(0, y0, 0);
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
  } else {
    const cx = (x0 + x1) / 2;
    const ridge = eave + rise;
    face([x0, eave, z1], [x0, eave, z0], [cx, ridge, z0], [cx, ridge, z1]);
    face([x1, eave, z0], [x1, eave, z1], [cx, ridge, z1], [cx, ridge, z0]);
  }
  return positions;
}

function gableEndPositions(rect: Rect, eave: number, rise: number, overhang: number) {
  const x0 = rect.x0 - overhang;
  const x1 = rect.x1 + overhang;
  const z0 = rect.z0 - overhang;
  const z1 = rect.z1 + overhang;
  const alongX = x1 - x0 >= z1 - z0;
  const ridge = eave + rise;
  if (alongX) {
    const cz = (z0 + z1) / 2;
    return [
      x0, eave, z0, x0, eave, z1, x0, ridge, cz,
      x1, eave, z1, x1, eave, z0, x1, ridge, cz,
    ];
  }
  const cx = (x0 + x1) / 2;
  return [
    x0, eave, z0, x1, eave, z0, cx, ridge, z0,
    x1, eave, z1, x0, eave, z1, cx, ridge, z1,
  ];
}

// Projecting lean-to tile skirt roof along a courtyard wall edge.
function skirtRoofPositions(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  ox: number,
  oz: number,
  yHigh: number,
  yLow: number,
  depth: number,
) {
  const a = [x0, yHigh, z0];
  const b = [x1, yHigh, z1];
  const c = [x1 + ox * depth, yLow, z1 + oz * depth];
  const d = [x0 + ox * depth, yLow, z0 + oz * depth];
  return [...a, ...b, ...c, ...a, ...c, ...d];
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
  ctx.fillStyle = "#d4c6b0";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = "#8a6830";
  ctx.font = "700 72px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("WOLF LAW BUILDING", 512, 130);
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
  const dark = new MeshStandardMaterial({ color: 0x22282d, roughness: 0.45 });
  const lanternGlow = new MeshStandardMaterial({ color: 0xe6c838, roughness: 0.3, metalness: 0.1 });
  const plaque = lettering();

  const grades = ring.map(([x, z]) => ground(x, z));
  const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
  const foundation = Math.min(...grades) - 1.45;
  const area = signedArea(ring);
  const rects = wings(ring);

  const wallGeoms: BufferGeometry[] = [];
  const roofGeoms: BufferGeometry[] = [];
  const panes: Matrix4[] = [];
  const sills: Matrix4[] = [];
  const mullions: Matrix4[] = [];
  const extras: Mesh[] = [];

  wallGeoms.push(extrudeWalls(ring, foundation, grade + 3 * STORY + 0.32));

  for (const rect of rects) {
    const stories = storiesOf(rect);
    const eave = grade + stories * STORY + 0.32;
    const rise = Math.min(2.85, 1.55 + stories * 0.2);
    const cx = (rect.x0 + rect.x1) / 2;
    const cz = (rect.z0 + rect.z1) / 2;
    const w = rect.x1 - rect.x0;
    const d = rect.z1 - rect.z0;
    if (stories > 3) {
      const upper = new Mesh(new BoxGeometry(w - 0.1, (stories - 3) * STORY, d - 0.1), stone);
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
      const gable = meshFrom(gableEndPositions(rect, eave, rise, 0.02));
      projectFinish(gable, "sandstone");
      wallGeoms.push(gable);

      // Limestone belt course & upper 3-light loggia / slit triplet on courtyard gable pavilions.
      const alongX = w >= d;
      const belt = new Mesh(new BoxGeometry(w + 0.16, 0.22, d + 0.16), limestone);
      belt.position.set(cx, eave - 0.06, cz);
      extras.push(belt);

      const faceZ = rect.z1 + 0.08;
      const faceX = rect.x1 + 0.08;
      if (alongX) {
        const loggia = new Mesh(new BoxGeometry(2.6, 1.35, 0.24), dark);
        loggia.position.set(cx, eave - 1.15, faceZ);
        extras.push(loggia);
        const loggiaTop = new Mesh(new BoxGeometry(2.85, 0.16, 0.3), limestone);
        loggiaTop.position.set(cx, eave - 0.42, faceZ);
        extras.push(loggiaTop);
        for (const u of [-0.55, 0.55]) {
          const col = new Mesh(new BoxGeometry(0.16, 1.35, 0.26), limestone);
          col.position.set(cx + u, eave - 1.15, faceZ + 0.02);
          extras.push(col);
        }
        for (const u of [-0.36, 0, 0.36]) {
          const slit = new Mesh(new BoxGeometry(0.1, 0.58, 0.12), limestone);
          slit.position.set(cx + u, eave + rise * 0.58, faceZ);
          extras.push(slit);
        }
      } else {
        const loggia = new Mesh(new BoxGeometry(0.24, 1.35, 2.6), dark);
        loggia.position.set(faceX, eave - 1.15, cz);
        extras.push(loggia);
        const loggiaTop = new Mesh(new BoxGeometry(0.3, 0.16, 2.85), limestone);
        loggiaTop.position.set(faceX, eave - 0.42, cz);
        extras.push(loggiaTop);
        for (const u of [-0.55, 0.55]) {
          const col = new Mesh(new BoxGeometry(0.26, 1.35, 0.16), limestone);
          col.position.set(faceX + 0.02, eave - 1.15, cz + u);
          extras.push(col);
        }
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
    const behind = rects.find(
      (r) => mx - ox > r.x0 - 0.2 && mx - ox < r.x1 + 0.2 && mz - oz > r.z0 - 0.2 && mz - oz < r.z1 + 0.2,
    );
    const stories = courtyard || !behind ? 3 : storiesOf(behind);

    // Continuous limestone belt courses at upper window line and eave.
    if (length > 5) {
      const beltY = courtyard ? grade + 8.32 : grade + 2 * STORY + 0.25;
      const belt = new Mesh(new BoxGeometry(length + 0.06, 0.18, 0.2), limestone);
      belt.position.set(mx + ox * 0.06, beltY, mz + oz * 0.06);
      belt.rotation.y = yaw;
      extras.push(belt);

      if (courtyard) {
        // Projecting terracotta skirt roof over the 2-story library bays + upper clerestory band.
        const skirt = meshFrom(skirtRoofPositions(x, z, xx, zz, ox, oz, grade + 8.95, grade + 8.28, 1.05));
        projectFinish(skirt, "tile");
        roofGeoms.push(skirt);
      }
    }

    const spacing = courtyard ? 1.95 : library ? 2.15 : 2.85;
    const bays = Math.max(1, Math.round((length - 1.1) / spacing));
    for (let bay = 0; bay < bays; bay++) {
      const u = ((bay + 0.5) / bays) * length;
      const px = x + ux * u + ox * 0.12;
      const pz = z + uz * u + oz * 0.12;
      const nearDoor = site.entrances.some((entrance) => Math.hypot(entrance.x - px, entrance.z - pz) < 2.4);
      if (courtyard) {
        if (nearDoor) continue;
        // Tall narrow 2-story library window bay with dark mid-spandrel panel + upper clerestory light.
        const w = 0.84;
        const h = 7.15;
        const y = grade + 0.82 + h / 2;
        panes.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(w, h, 1)).setPosition(px, y, pz));
        sills.push(
          new Matrix4()
            .makeRotationY(yaw)
            .scale(new Vector3(w + 0.2, 0.14, 0.18))
            .setPosition(px + ox * 0.02, grade + 0.76, pz + oz * 0.02),
        );
        mullions.push(
          new Matrix4()
            .makeRotationY(yaw)
            .scale(new Vector3(w + 0.08, 0.72, 0.14))
            .setPosition(px + ox * 0.04, grade + 4.35, pz + oz * 0.04),
        );
        // Clerestory square window above the terracotta skirt roof.
        panes.push(
          new Matrix4().makeRotationY(yaw).scale(new Vector3(0.88, 0.92, 1)).setPosition(px, grade + 9.68, pz),
        );
        sills.push(
          new Matrix4()
            .makeRotationY(yaw)
            .scale(new Vector3(1.06, 0.12, 0.16))
            .setPosition(px + ox * 0.02, grade + 9.18, pz + oz * 0.02),
        );
        continue;
      }

      for (let floor = 0; floor < stories; floor++) {
        if (nearDoor && floor < 2) continue;
        const tall = library && floor === 0;
        const w = tall ? 0.82 : library ? 0.94 : 1.08;
        const h = tall ? 2.85 : library ? 2.15 : floor === 0 ? 2.15 : 1.9;
        const y = grade + (floor === 0 ? 0.78 : 0.92) + floor * STORY + h / 2;
        panes.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(w, h, 1)).setPosition(px, y, pz));
        // Sleek limestone sill & lintel instead of thick 4-sided white frames.
        sills.push(
          new Matrix4()
            .makeRotationY(yaw)
            .scale(new Vector3(w + 0.22, 0.12, 0.18))
            .setPosition(px + ox * 0.02, y - h / 2 - 0.06, pz + oz * 0.02),
        );
        if (tall) {
          mullions.push(
            new Matrix4()
              .makeRotationY(yaw)
              .scale(new Vector3(w + 0.08, 0.42, 0.12))
              .setPosition(px + ox * 0.03, y + 0.18, pz + oz * 0.03),
          );
        }
      }
    }
  }

  // Limestone-framed WOLF LAW BUILDING entrance portals.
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
    const alongX = Math.cos(yaw);
    const alongZ = -Math.sin(yaw);
    doors.push(
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(1.95, 2.68, 0.12))
        .setPosition(best.x + best.ox * 0.22, y + 1.36, best.z + best.oz * 0.22),
    );
    const surround = new Mesh(new BoxGeometry(3.25, 6.2, 0.32), limestone);
    surround.position.set(best.x + best.ox * 0.08, y + 3.1, best.z + best.oz * 0.08);
    surround.rotation.y = yaw;
    surround.castShadow = surround.receiveShadow = true;
    extras.push(surround);

    const upperGlass = new Mesh(new BoxGeometry(2.15, 2.15, 0.1), glassMat);
    upperGlass.position.set(best.x + best.ox * 0.25, y + 4.85, best.z + best.oz * 0.25);
    upperGlass.rotation.y = yaw;
    extras.push(upperGlass);

    const name = new Mesh(new BoxGeometry(2.65, 0.62, 0.06), plaque);
    name.position.set(best.x + best.ox * 0.25, y + 3.12, best.z + best.oz * 0.25);
    name.rotation.y = yaw;
    extras.push(name);

    // Side arched window bay & yellow bracket lantern matching 2023 entry photo.
    const sideWin = new Mesh(new BoxGeometry(1.05, 1.38, 0.14), glassMat);
    sideWin.position.set(best.x - alongX * 2.15 + best.ox * 0.22, y + 4.35, best.z - alongZ * 2.15 + best.oz * 0.22);
    sideWin.rotation.y = yaw;
    extras.push(sideWin);
    const sideTrim = new Mesh(new BoxGeometry(1.32, 1.62, 0.22), limestone);
    sideTrim.position.set(best.x - alongX * 2.15 + best.ox * 0.12, y + 4.35, best.z - alongZ * 2.15 + best.oz * 0.12);
    sideTrim.rotation.y = yaw;
    extras.push(sideTrim);
    const lantern = new Mesh(new BoxGeometry(0.28, 0.56, 0.28), lanternGlow);
    lantern.position.set(best.x - alongX * 1.65 + best.ox * 0.34, y + 2.95, best.z - alongZ * 1.65 + best.oz * 0.34);
    lantern.rotation.y = yaw;
    extras.push(lantern);

    for (const side of [-1.62, 1.62]) {
      const pier = new Mesh(new BoxGeometry(0.42, 6.4, 0.42), stone);
      pier.position.set(best.x + alongX * side + best.ox * 0.14, y + 3.2, best.z + alongZ * side + best.oz * 0.14);
      pier.rotation.y = yaw;
      pier.castShadow = pier.receiveShadow = true;
      extras.push(pier);
    }
  }

  // Signature sandstone dovecote chimneys along the library and wing ridges.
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

  // Stepped sandstone courtyard retaining walls & limestone coping steps.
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

  const trimSills = new InstancedMesh(new BoxGeometry(1, 1, 1), limestone, Math.max(1, sills.length));
  trimSills.name = "wolf-trim";
  sills.forEach((matrix, i) => trimSills.setMatrixAt(i, matrix));
  trimSills.count = sills.length;
  trimSills.castShadow = trimSills.receiveShadow = true;
  group.add(trimSills);

  if (mullions.length) {
    const spandrels = new InstancedMesh(new BoxGeometry(1, 1, 1), dark, mullions.length);
    spandrels.name = "wolf-spandrels";
    mullions.forEach((matrix, i) => spandrels.setMatrixAt(i, matrix));
    spandrels.count = mullions.length;
    group.add(spandrels);
  }

  const doorMesh = new InstancedMesh(new BoxGeometry(1, 1, 1), doorMat, Math.max(1, doors.length));
  doorMesh.name = "wolf-doors";
  doors.forEach((matrix, i) => doorMesh.setMatrixAt(i, matrix));
  doorMesh.count = doors.length;
  group.add(doorMesh);
  group.add(...extras);
  return group;
}
