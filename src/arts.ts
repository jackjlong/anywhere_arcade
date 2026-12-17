import {
  Group,
  Mesh,
  MeshStandardMaterial,
  InstancedMesh,
  BoxGeometry,
  PlaneGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  Vector2,
  ShapeUtils,
  Color,
  DoubleSide,
  CanvasTexture,
  SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import neighbors from "../data/processed/boulder/main-campus/core/neighbors.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

const vac = "Visual Arts Complex",
  museum = "CU Art Museum",
  atlas = "ATLAS Center",
  campusCenter = "The Center for Academic Success and Engagement";
export const artsNames = new Set([vac, museum, atlas, campusCenter]);
type P = [number, number, number];
const pale = 0xe2d4bd,
  steel = 0x484442,
  bronze = 0x453630,
  slate = 0x39434d;
const north = Math.PI,
  west = -Math.PI / 2,
  east = Math.PI / 2;

// One immutable instancing batch for trim, a second for the reflective panels.
function instances(
  parent: Group,
  geometry: BufferGeometry,
  mat: MeshStandardMaterial,
  name: string,
  shadow: boolean,
) {
  const transforms: Matrix4[] = [],
    colors: number[] = [];
  return {
    put(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0, tilt = 0) {
      const m = new Matrix4().makeRotationY(yaw);
      if (tilt) m.multiply(new Matrix4().makeRotationX(tilt));
      transforms.push(m.multiply(new Matrix4().makeScale(w, h, d)).setPosition(x, y, z));
      colors.push(color);
    },
    finish() {
      const mesh = new InstancedMesh(geometry, mat, transforms.length);
      mesh.name = name;
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      const color = new Color();
      transforms.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, color.setHex(colors[i]));
      });
      parent.add(mesh);
    },
  };
}

export function createArts(grade: (x: number, z: number) => number, buildings: Group): Group {
  const group = new Group();
  group.name = "arts-and-engagement";
  const material = (name: string) =>
    (buildings.getObjectByName(name) as Mesh<BufferGeometry, MeshStandardMaterial>).material;
  const trim = instances(
    group,
    new BoxGeometry(),
    new MeshStandardMaterial({ roughness: 0.74 }),
    "arts-trim",
    true,
  );
  const glazing = instances(group, new PlaneGeometry(), material("window-bays"), "arts-panes", false);
  const box = trim.put;
  const walls: number[] = [],
    tiles: number[] = [];
  function face(buff: number[], a: P, b: P, c: P, d?: P) {
    buff.push(...a, ...b, ...c);
    if (d) buff.push(...a, ...c, ...d);
  }
  // A single small atlas for the entrance names and original exhibition banners.
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const signs: PlaneGeometry[] = [];
  const titles = [
    "VISUAL ARTS COMPLEX",
    "CU ART MUSEUM",
    "ATLAS",
    "CENTER FOR ACADEMIC SUCCESS AND ENGAGEMENT",
  ];
  for (const [i, title] of titles.entries()) {
    ctx.fillStyle = "#39332d";
    ctx.fillRect(0, i * 128, 1024, 128);
    ctx.fillStyle = "#f3ebd9";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 80px sans-serif";
    ctx.save();
    ctx.translate(512, i * 128 + 66);
    ctx.scale(Math.min(1, 955 / ctx.measureText(title).width), 1);
    ctx.fillText(title, 0, 0);
    ctx.restore();
    ctx.fillStyle = "#c4a35b";
    ctx.fillRect(18, i * 128 + 6, 988, 4);
  }
  for (let i = 0; i < 4; i++) {
    const palette = ["#034d57", "#bb5138", "#c69b3b", "#3f5571"];
    ctx.save();
    ctx.translate(256 * i, 512);
    ctx.beginPath();
    ctx.rect(0, 0, 256, 512);
    ctx.clip();
    ctx.fillStyle = palette[i];
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = "#f3dfbd";
    ctx.beginPath();
    ctx.arc(52 + i * 39, 130, 86, 0, Math.PI * 2);
    ctx.fill();
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = palette[(i + j + 1) % 4];
      ctx.beginPath();
      ctx.moveTo(-32, 512);
      ctx.lineTo(27 + 79 * j, 170 + 81 * j);
      ctx.lineTo(355, 512);
      ctx.fill();
    }
    ctx.restore();
  }

  function front(x: number, y: number, z: number, yaw: number) {
    const u = Math.cos(yaw),
      v = Math.sin(yaw);
    function point(dx: number, h: number, depth: number): P {
      return [x + dx * u + depth * v, y + h, z - dx * v + depth * u];
    }
    function part(dx: number, h: number, depth: number, w: number, height: number, d: number, color: number) {
      box(...point(dx, h, depth), w, height, d, color, yaw);
    }
    function pane(dx: number, h: number, w: number, height: number, frame = pale) {
      part(dx, h, 0.037, w + 0.214, height + 0.21, 0.16, frame);
      glazing.put(
        ...point(dx, h, 0.132),
        w,
        height,
        1,
        Math.cos(dx * 9 + h * 13 + x) > 0.72 ? 0xe5ceaa : 0xd5edff,
        yaw,
      );
    }
    function sign(index: number, dx: number, h: number, w: number, height: number) {
      const g = new PlaneGeometry(w, height);
      const uv = g.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) {
        const a = 0.005 + uv.getX(i) * 0.99,
          b = 0.01 + uv.getY(i) * 0.98;
        uv.setXY(i, index < 4 ? a : (index - 4 + a) / 4, index < 4 ? 1 - (index + 1 - b) / 8 : b * 0.5);
      }
      part(dx, h, 0.088, w + 0.09, height + 0.095, 0.18, steel);
      signs.push(g.rotateY(yaw).translate(...point(dx, h, 0.193)));
    }
    function entry(index: number, w: number, offset = 0) {
      part(offset, 2.19, 0.036, w, 4.81, 0.095, bronze);
      const n = Math.round(w / 1.43);
      for (let i = 0; i < n; i++) {
        const a = offset + ((i + 0.5) / n - 0.5) * w;
        pane(a, 1.48, w / n - 0.203, 2.65, steel);
        pane(a, 3.39, w / n - 0.203, 0.8, steel);
      }
      for (const side of [-1, 1]) {
        part(offset + side * (w / 2 + 0.21), 2.2, 0.045, 0.4, 4.98, 0.301, pale);
        part(offset + side * 0.135, 1.12, 0.169, 0.055, 0.73, 0.071, 0xc7995c);
      }
      sign(index, offset, 4.25, w - 0.04, 0.55);
      // A shallow lip below jump height clearance. Deep canopies start above 5m.
      part(offset, 4.68, 0.036, w + 1.12, 0.176, 0.34, steel);
    }
    function triplet(dx: number, h: number, height: number, pitch: number) {
      for (const s of [-1, 0, 1]) {
        pane(dx + pitch * s, h, pitch * 0.64, height);
        part(dx + pitch * s, h, 0.155, pitch * 0.65, height * 0.26, 0.04, slate);
      }
    }
    return { point, part, pane, sign, entry, triplet };
  }

  function ridge(x: number, y: number, z: number, w: number, d: number, rise: number, yaw = 0) {
    const { point: p } = front(x, y, z, yaw);
    const a = w / 2,
      b = d / 2;
    for (const s of [-1, 1]) {
      face(walls, p(s * a, 0, -b), p(s * a, rise, 0), p(s * a, 0, b));
      face(
        tiles,
        p(-a - 0.25, 0, s * (b + 0.29)),
        p(-a - 0.25, rise, 0),
        p(a + 0.25, rise, 0),
        p(a + 0.25, 0, s * (b + 0.29)),
      );
    }
  }
  // Read the precise rims used for collision. Orient each front so its local
  // positive Z points out of the building, regardless of the OSM winding.
  for (const building of neighbors.buildings) {
    const { name, ring } = building;
    if (!artsNames.has(name)) continue;
    const isVac = name === vac,
      isMuseum = name === museum,
      isAtlas = name === atlas,
      isCase = name === campusCenter;
    const door = building.entrances[0],
      base = grade(door.x, door.z);
    const top = base + (isVac ? 17.78 : isMuseum ? 13.11 : isAtlas ? 14.11 : 13.49);
    const points = ring.map(([x, z]) => new Vector2(x, z));
    const clockwise = ShapeUtils.isClockWise(points);
    const cap = (i: number): P => [ring[i][0], top, ring[i][1]];
    for (const [i, j, k] of ShapeUtils.triangulateShape(points, [])) face(tiles, cap(i), cap(j), cap(k));
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length];
      const [[x, z], [u, v]] = clockwise ? [a, b] : [b, a];
      const len = Math.hypot(x - u, z - v),
        cx = (x + u) / 2,
        cz = (z + v) / 2;
      face(walls, [x, base - 10, z], [u, base - 10, v], [u, top, v], [x, top, z]);
      const f = front(cx, top, cz, Math.atan2(z - v, u - x));
      // The two towers continue past the surrounding cornice. Keep the band
      // from slicing through their upper glazing.
      const towerReturn = (isVac && cx > 44 && cz > 155) || (isAtlas && cx > 86 && cz < 116);
      if (!towerReturn) f.part(0, -0.09, 0.03, len + 0.04, 0.19, 0.43, bronze);
      if (len < 3.5) continue;
      if (
        (isVac && cz > 146) ||
        (isAtlas && cz < 117 && cx > 80) ||
        (isMuseum && cx < 69 && cz > 144) ||
        (isCase && cx > 35 && cx < 53 && cz > 249)
      )
        continue;
      const n = Math.max(1, Math.floor(len / (isCase ? 9.8 : 4.3)));
      for (let j = 0; j < n; j++) {
        const dx = len * ((j + 0.5) / n - 0.5);
        const [px, , pz] = f.point(dx, 0, 0);
        const bottom = grade(px, pz) - top;
        if (isCase) {
          const pitch = Math.min(1.71, (len / n) * 0.245);
          f.triplet(dx, -8.03, 7.58, pitch);
          for (const s of [-1, 0, 1]) f.pane(dx + s * pitch, -2.13, pitch * 0.64, 1.85);
          if (bottom < -15.44) f.pane(dx, -13.94, 3.15, 2.71, steel);
        } else if (isMuseum) {
          f.pane(dx, -2.44, 1.87, 2.41);
          if (cz > 172) {
            f.part(dx, -8.56, 0.048, 2.19, 7.86, 0.171, pale);
            if (j % 2 === 0) f.sign(4 + ((j / 2) % 4), dx, -8.46, 1.95, 5.86);
          } else f.pane(dx, -8.22, 1.69, 6.19);
        } else if (isAtlas) {
          f.pane(dx, -2.49, 2.14, 2.33);
          f.pane(dx, -7.13, 2.85, 2.17, bronze);
          // Low segmental arches along the projecting two-level galleries.
          if (cz < 100 || cx > 99) {
            for (let k = -4; k <= 4; k++) {
              const rise = 0.43 * Math.sqrt(1 - (k / 4.55) ** 2);
              f.part(dx + k * 0.318, -5.97 + rise / 2, 0.052, 0.319, rise + 0.15, 0.142, 0x283847);
            }
            f.part(dx, -8.38, 0.151, 3.05, 0.126, 0.155, pale);
          }
          f.pane(dx, -11.37, 2.85, 3.28, bronze);
          f.part(dx, -9.14, 0.06, 3.42, 0.36, 0.285, pale);
        } else {
          for (const h of [-2.2, -6.62, -11.25, -15.42]) f.pane(dx, h, 2.52, 2.71);
        }
      }
      if (isVac || isAtlas) f.part(0, -4.42, 0.06, len + 0.03, 0.114, 0.257, pale);
      if (isMuseum) f.part(0, -4.68, 0.065, len, 0.27, 0.31, pale);
    }
    if (isVac) {
      // CU Art and Art History's VAC_1 photograph shows the lower colonnade,
      // two tiled belts, paired upper lights and an asymmetric stair tower.
      const yaw = 0.148;
      const f = front(32.49, base, 165.1, yaw);
      f.part(0, 4.25, 0.025, 23.66, 8.9, 0.15, pale);
      for (const i of [-3, -2, -1, 0, 1, 2, 3]) {
        const dx = i * 3.355;
        f.pane(dx, 6.63, 1.46, 3.3, steel);
        f.part(dx, 4.79, 0.12, 3.35, 0.094, 0.11, 0xaf9b82);
        for (const sign of [-1, 1]) f.part(dx + sign * 0.94, 6.64, 0.115, 0.046, 3.42, 0.06, 0xab9981);
        if (Math.abs(i) > 1) f.pane(dx, 2.15, 1.34, 3.34, steel);
        for (const h of [11.04, 15.49]) {
          f.pane(dx, h, 2.45, 2.63);
          f.part(dx, h, 0.142, 0.17, 2.68, 0.042, pale);
        }
      }
      for (const h of [8.63, 13.14]) {
        const p = f.point;
        face(tiles, p(-12, h, 1.05), p(12, h, 1.05), p(12, h + 0.59, -0.16), p(-12, h + 0.59, -0.16));
        f.part(0, h - 0.06, 0.44, 24.3, 0.15, 1.32, pale);
      }
      for (const i of [-3, -2, -1, 1, 2, 3]) {
        const x = (Math.sign(i) * 0.5 + i) * 3.35;
        f.part(x, 4.22, 0.118, 0.49, 8.71, 0.061, 0xaa9981);
        f.part(x, 4.22, 0.146, 0.32, 8.71, 0.156, 0xf1e7d8);
        f.part(x, 8.32, 0.132, 0.53, 0.34, 0.226, pale);
        f.part(x, 0.39, 0.122, 0.49, 0.89, 0.194, pale);
      }
      f.entry(0, 7.9);
      ridge(30.1, top, 128.24, 65.1, 30.9, 3.9, east);
      ridge(34.2, top, 156.39, 29.8, 15.2, 2.48, yaw);
      const t = front(48.445, base, 161.785, 0.171);
      const p = t.point;
      face(walls, p(-4.12, 17.75, 0), p(4.12, 17.75, 0), p(4.12, 22.48, 0), p(-4.12, 19.61, 0));
      face(walls, p(4.12, 17.75, 0), p(4.12, 22.48, 0), p(4.12, 22.48, -8), p(4.12, 17.75, -8));
      face(walls, p(-4.12, 19.61, 0), p(4.12, 22.48, 0), p(4.12, 22.48, -8), p(-4.12, 19.61, -8));
      face(walls, p(-4.12, 17.75, 0), p(-4.12, 19.61, 0), p(-4.12, 19.61, -8), p(-4.12, 17.75, -8));
      face(walls, p(-4.12, 17.75, -8), p(4.12, 17.75, -8), p(4.12, 22.48, -8), p(-4.12, 19.61, -8));
      t.part(2.12, 10.52, 0.02, 3.84, 17.07, 0.15, pale);
      // High gallery windows between the two volumes. The recessed door
      // stays shut, in line with the continuous surveyed footprint below.
      const link = front(55.7, base, 154.02, 0);
      link.part(0, 5.19, 0.031, 7.79, 10.84, 0.125, 0x423a34);
      for (let i = -2; i <= 2; i++) {
        link.pane(i * 1.43, 2.42, 1.28, 4.35, steel);
        link.pane(i * 1.43, 7.53, 1.28, 4.51, steel);
        link.pane(i * 1.43, 12.34, 1.09, 2.24);
      }
      link.part(0, 10.36, 0.34, 7.8, 0.37, 0.96, pale);
      link.part(0, 14.11, 0.2, 7.55, 0.24, 0.79, steel);
      const jamb = front(52.085, base, 157.54, 1.6932);
      for (const h of [4.25, 11.29]) for (const q of [-1.38, 1.38]) jamb.pane(q, h, 1.53, 5.1);
      for (const y of [5.3, 10.69, 16.05]) for (const s of [-1, 0, 1]) t.pane(2.12 + 0.97 * s, y, 0.67, 4.22);
    }
    if (isMuseum) {
      const f = front(61.23, base, 164.24, -1.437);
      f.part(1.48, 4.07, -0.14, 13.35, 8.64, 0.407, pale);
      f.entry(1, 5.6);
      f.part(1.47, 8.43, 0.105, 13.36, 0.17, 0.183, pale);
      f.part(1.47, 8.26, 0.098, 13.36, 0.117, 0.163, bronze);
      for (const d of [1.67, 3.34, 5.01, 6.68]) f.part(1.48, d, 0.069, 13.35, 0.037, 0.064, 0xb8aa91);
      for (const s of [-1, 0, 1, 2]) {
        f.pane(s * 3.48, 10.51, 1.85, 2.25);
        if (s !== 0) f.pane(s * 3.48, 4.38, 1.39, 6.95, steel);
      }
      const corner = front(65.81, base, 172.675, -0.1);
      corner.part(0, 4.32, 0.021, 6.38, 8.59, 0.156, pale);
      for (const dx of [-2, 0, 2]) {
        corner.pane(dx, 4.37, 1.34, 7.58, bronze);
        corner.pane(dx, 10.61, 1.28, 2.16);
      }
      ridge(80.3, top, 157.83, 35.95, 27.52, 3.07);
      ridge(70.1, top, 164.1, 15.67, 16.53, 3.31, east);
    }
    if (isAtlas) {
      // WSDG's northeast corner view. Two stone returns frame the glass lantern.
      ridge(78.3, top, 119.12, 35.88, 31.92, 3.24);
      const towerX = 92.62,
        towerZ = 106.36;
      box(towerX, base + 11.44, towerZ, 6.95, 12.92, 6.95, 0x995e4b);
      box(towerX, base + 18.07, towerZ, 6.45, 0.42, 6.45, bronze);
      box(towerX, base + 22.92, towerZ, 5.28, 9.31, 5.28, slate);
      box(towerX, base + 27.67, towerZ, 5.97, 0.29, 5.97, steel);
      for (const angle of [0, east, north, west]) {
        const side = (dist: number) =>
          front(towerX + Math.sin(angle) * dist, base, towerZ + Math.cos(angle) * dist, angle);
        const upper = side(2.64);
        for (let i = 0; i < 4; i++) {
          const dx = (i - 1.5) * 1.31;
          upper.part(dx, 23, 0.023, 1.25, 8.83, 0.076, i % 2 ? 0x96b2bc : 0x7e9199);
          for (const y of [20.11, 23.04, 25.97]) {
            const tint = y > 25 ? 0xc0ddec : y < 22 ? 0x879daa : 0x99bac9;
            upper.part(dx, y, 0.071, 1.162, 2.76, 0.06, i % 2 ? tint : 0xb7d1de);
            upper.part(dx - 0.47, y, 0.112, 0.054, 2.71, 0.047, 0xd5f2ff);
          }
          upper.part(dx - 0.64, 22.94, 0.103, 0.097, 9.12, 0.106, steel);
        }
        for (const h of [18.88, 19.5, 21.54, 24.49, 27.44])
          upper.part(0, h, 0.081, 5.41, 0.103, 0.078, steel);
        if (angle !== north && angle !== east) continue;
        const f = side(angle === north ? 3.52 : 3.51);
        f.part(0, 11.39, 0.052, 6.93, 12.51, 0.098, 0x93624f);
        for (const h of [7.01, 10.36, 13.71]) {
          f.pane(0, h, 3.45, 3.15, bronze);
          for (const dx of [-0.63, 0.63]) f.part(dx, h, 0.163, 0.062, 3.23, 0.085, steel);
        }
        for (const i of [-1, 0, 1]) f.pane(i * 1.15, 16.61, 0.93, 1.04, steel);
        for (const h of [5.29, 15.45, 17.54]) f.part(0, h, 0.147, 6.94, 0.12, 0.177, 0x704634);
        f.entry(2, 4.55);
        f.part(0, 5.12, 0.36, 6.97, 0.32, 1.14, pale);
        for (const offset of angle === north ? [4.91, 6.88, 8.85] : [-4.91, -6.88]) {
          for (const h of [2.5, 7.09, 11.64]) f.pane(offset, h, 1.37, 2.66);
        }
      }
    }
    if (isCase) {
      // Bora's north lawn and Euclid Avenue elevations. Set the glass links
      // back from the ends of the two cutouts in the mapped building.
      for (const [x, z, w, angle] of [
        [47, 252.2, 10.41, north],
        [41.27, 283.16, 11.45, 0],
      ]) {
        const f = front(x, base, z, angle);
        f.part(0, 8.49, -1.62, w, 5.25, 3.33, slate);
        for (let i = 0; i < 7; i++) f.pane(((i - 3) * w) / 7, 8.49, w / 7 - 0.18, 3.49, steel);
        for (const h of [5.98, 10.99]) f.part(0, h, -1.53, w + 0.15, 0.24, 3.54, steel);
      }
      // The approach rises toward the recessed glazing at the head of the lawn.
      const lobby = front(47.025, base, 257.225, north - 0.007);
      lobby.entry(3, 8.26);
      for (const s of [-1, 0, 1]) lobby.pane(2.97 * s, 9.11, 2.58, 7.9, slate);
      for (const [x, z, dir] of [
        [42.04, 249.08, east],
        [52.1, 253.48, west],
        [35.88, 283.66, east],
        [46.81, 283.94, west],
      ]) {
        const jamb = front(x, base, z, dir);
        jamb.part(0, 8.71, 0.016, 7.43, 9.43, 0.144, pale);
        for (const j of [-1, 0, 1]) jamb.pane(j * 2.12, 9.02, 1.86, 6.74, steel);
      }
      front(42.03, base, 253.4, east).entry(3, 6.55);
      for (const [x, z, w, dir] of [
        [30.57, 240.735, 23, north - 0.00651],
        [80.57, 240.97, 32.59, north - 0.00675],
        [75, 291.88, 48.47, -0.0373],
      ]) {
        const cap = front(x, top, z, dir);
        cap.part(0, -0.51, 0.12, w, 0.19, 0.45, 0x9c6c5c);
        cap.part(0, -0.72, 0.022, w, 0.14, 0.241, bronze);
        cap.part(0, -12.24, 0.086, w, 0.12, 0.219, pale);
      }
      // Euclid's recessed lobby is slightly off-axis with the street.
      const lobbyZ = 277.63 + ((41.35 - 35.92) * (277.88 - 277.63)) / (46.75 - 35.92);
      front(41.35, grade(41.35, lobbyZ), lobbyZ, -Math.atan2(0.25, 10.83)).entry(3, 8.62);
      for (const [x, z, w, d] of [
        [28.33, 265.49, 48.66, 15.17],
        [74.91, 265.96, 48.02, 33.44],
        [79.76, 246.46, 31.78, 10.19],
      ]) {
        ridge(x, top, z, w, d, 1.89, x < 40 ? east : 0);
      }
    }
  }
  for (const [buffer, finish] of [
    [walls, "sandstone"],
    [tiles, "tile"],
  ] as const) {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(buffer, 3));
    geo.computeVertexNormals();
    projectFinish(geo, finish);
    const mat = material(finish === "tile" ? "terracotta-roofs" : "sandstone-walls").clone();
    mat.side = DoubleSide;
    const mesh = new Mesh(geo, mat);
    mesh.name = "arts-" + finish;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const names = new Mesh(mergeGeometries(signs), new MeshStandardMaterial({ map }));
  names.name = "arts-lettering";
  names.receiveShadow = true;
  group.add(names);
  trim.finish();
  glazing.finish();
  return group;
}
