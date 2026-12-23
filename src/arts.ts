import {
  Group,
  Mesh,
  MeshStandardMaterial,
  InstancedMesh,
  BoxGeometry,
  CylinderGeometry,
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
  limestone = 0xd8cbb3,
  steel = 0x484442,
  bronze = 0x453630,
  slate = 0x39434d,
  iron = 0x2a2c2e,
  panel = 0xcfc6b6,
  copper = 0x8a5a3c,
  sandstoneRed = 0x9a5b48;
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
      if (!transforms.length) return;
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
  const drums = instances(
    group,
    new CylinderGeometry(0.5, 0.5, 1, 12),
    new MeshStandardMaterial({ roughness: 0.7 }),
    "arts-drums",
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
    "ART AND ART HISTORY",
  ];
  for (const [i, title] of titles.entries()) {
    ctx.fillStyle = i === 4 ? "#d8cbb3" : "#39332d";
    ctx.fillRect(0, i * 128, 1024, 128);
    ctx.fillStyle = i === 4 ? "#6a5a48" : "#f3ebd9";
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
    ctx.translate(256 * i, 640);
    ctx.beginPath();
    ctx.rect(0, 0, 256, 384);
    ctx.clip();
    ctx.fillStyle = palette[i];
    ctx.fillRect(0, 0, 256, 384);
    ctx.fillStyle = "#f3dfbd";
    ctx.beginPath();
    ctx.arc(52 + i * 39, 110, 86, 0, Math.PI * 2);
    ctx.fill();
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = palette[(i + j + 1) % 4];
      ctx.beginPath();
      ctx.moveTo(-32, 384);
      ctx.lineTo(27 + 79 * j, 140 + 61 * j);
      ctx.lineTo(355, 384);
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
    function drum(dx: number, h: number, depth: number, diameter: number, height: number, color: number) {
      drums.put(...point(dx, h, depth), diameter, height, diameter, color, yaw);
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
        uv.setXY(i, index < 5 ? a : (index - 5 + a) / 4, index < 5 ? 1 - (index + 1 - b) / 8 : b * 0.375);
      }
      part(dx, h, 0.088, w + 0.09, height + 0.095, 0.18, index === 4 ? limestone : steel);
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
    function arch(dx: number, spring: number, span: number, rise: number) {
      for (let k = -5; k <= 5; k++) {
        const t = k / 5.4;
        const h = rise * Math.sqrt(Math.max(0, 1 - t * t));
        part(dx + (k * span) / 11, spring + h / 2, 0.052, span / 10.4, h + 0.16, 0.15, limestone);
      }
    }
    return { point, part, drum, pane, sign, entry, triplet, arch };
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
  function gable(x: number, y: number, z: number, w: number, d: number, rise: number, yaw = 0) {
    ridge(x, y, z, w, d, rise, yaw);
    const { point: p } = front(x, y, z, yaw);
    const a = w / 2,
      b = d / 2;
    face(walls, p(-a, 0, -b), p(0, rise, -b), p(a, 0, -b));
    face(walls, p(a, 0, b), p(0, rise, b), p(-a, 0, b));
  }
  function hip(x: number, y: number, z: number, w: number, d: number, rise: number, yaw = 0) {
    const { point: p } = front(x, y, z, yaw);
    const a = w / 2,
      b = d / 2;
    if (w >= d) {
      const ridge = Math.max(0.4, (w - d) / 2);
      face(tiles, p(-a - 0.24, 0, -b - 0.28), p(-ridge, rise, 0), p(ridge, rise, 0), p(a + 0.24, 0, -b - 0.28));
      face(tiles, p(a + 0.24, 0, b + 0.28), p(ridge, rise, 0), p(-ridge, rise, 0), p(-a - 0.24, 0, b + 0.28));
      face(tiles, p(-a - 0.24, 0, b + 0.28), p(-ridge, rise, 0), p(-a - 0.24, 0, -b - 0.28));
      face(tiles, p(a + 0.24, 0, -b - 0.28), p(ridge, rise, 0), p(a + 0.24, 0, b + 0.28));
    } else {
      const ridge = Math.max(0.4, (d - w) / 2);
      face(tiles, p(-a - 0.28, 0, -b - 0.24), p(0, rise, -ridge), p(0, rise, ridge), p(-a - 0.28, 0, b + 0.24));
      face(tiles, p(a + 0.28, 0, b + 0.24), p(0, rise, ridge), p(0, rise, -ridge), p(a + 0.28, 0, -b - 0.24));
      face(tiles, p(a + 0.28, 0, -b - 0.24), p(0, rise, -ridge), p(-a - 0.28, 0, -b - 0.24));
      face(tiles, p(-a - 0.28, 0, b + 0.24), p(0, rise, ridge), p(a + 0.28, 0, b + 0.24));
    }
  }
  function chimney(x: number, y: number, z: number) {
    drums.put(x, y + 1.42, z, 0.4, 2.84, 0.4, 0x8a4a32);
    drums.put(x, y + 2.9, z, 0.48, 0.12, 0.48, 0x6d3b28);
  }
  // Shed roofs fall toward local +Z, matching the VAC stair tower over the plaza.
  function shed(x: number, y: number, z: number, w: number, d: number, rise: number, yaw = 0) {
    const { point: p } = front(x, y, z, yaw);
    const a = w / 2,
      b = d / 2;
    face(tiles, p(-a - 0.24, 0.08, b + 0.28), p(-a - 0.24, rise, -b - 0.28), p(a + 0.24, rise, -b - 0.28), p(a + 0.24, 0.08, b + 0.28));
    face(walls, p(-a, 0, -b), p(-a, rise, -b), p(-a, 0.08, b));
    face(walls, p(a, 0.08, b), p(a, rise, -b), p(a, 0, -b));
    face(walls, p(-a, 0, -b), p(a, 0, -b), p(a, rise, -b), p(-a, rise, -b));
    face(walls, p(a, 0.08, b), p(-a, 0.08, b), p(-a, 0, b), p(a, 0, b));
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
      if (!towerReturn) f.part(0, -0.09, 0.03, len + 0.04, 0.19, 0.43, isCase ? copper : bronze);
      if (len < 3.5) continue;
      if (
        (isVac && cz > 146) ||
        (isAtlas && ((cz < 117 && cx > 80) || (cx > 98.8 && cz > 116))) ||
        (isMuseum && ((cx < 69 && cz > 144) || cz > 171)) ||
        (isCase && ((cx > 35 && cx < 53 && cz > 249) || cz < 243 || cz > 288))
      )
        continue;
      const n = Math.max(1, Math.floor(len / (isCase ? 6.6 : isAtlas ? 4.4 : isMuseum ? 3.6 : 4.15)));
      for (let j = 0; j < n; j++) {
        const dx = len * ((j + 0.5) / n - 0.5);
        const [px, , pz] = f.point(dx, 0, 0);
        const bottom = grade(px, pz) - top;
        if (isCase) {
          // Drone photos: north lawn slits in twos and threes, smaller west
          // openings, garage-level punches on Euclid, dark metal frames.
          const northFace = cz < 246,
            southFace = cz > 284,
            westFace = cx < 24;
          if (westFace) {
            // Drone: west street face mixes small punches and taller pairs.
            if (j % 3 === 0) {
              f.pane(dx - 0.48, -6.85, 0.72, 4.55, iron);
              f.pane(dx + 0.48, -6.85, 0.72, 4.55, iron);
            } else {
              f.pane(dx - 0.55, -7.35, 0.78, 2.35, iron);
              f.pane(dx + 0.55, -7.35, 0.78, 2.35, iron);
            }
            f.pane(dx, -3.05, 1.15, 1.85, iron);
            if (j % 2 === 0) f.pane(dx, -11.15, 0.92, 1.55, iron);
          } else if (southFace) {
            const slits = j % 2 === 0 ? 3 : 2;
            const pitch = 1.05;
            for (let s = 0; s < slits; s++) {
              const ox = dx + (s - (slits - 1) / 2) * pitch;
              f.pane(ox, -6.95, 0.62, 5.55, iron);
              f.pane(ox, -2.28, 0.62, 1.95, iron);
            }
            f.pane(dx, -11.55, 1.85, 1.35, iron);
          } else {
            const slits = northFace && j % 3 !== 1 ? 3 : 2;
            const pitch = Math.min(1.12, (len / n) * 0.26);
            for (let s = 0; s < slits; s++) {
              const ox = dx + (s - (slits - 1) / 2) * pitch;
              f.pane(ox, -7.35, 0.68, 6.95, iron);
              f.part(ox, -7.35, 0.15, 0.74, 0.1, 0.05, iron);
              f.pane(ox, -2.32, 0.68, 2.05, iron);
            }
          }
          if (bottom < -12.2 || southFace) {
            f.part(dx, -12.62, 0.04, Math.min(5.8, len / n - 0.35), 1.72, 0.14, limestone);
            f.pane(dx, -12.62, 2.15, 1.22, iron);
          }
        } else if (isMuseum) {
          // Plaza photos: sandstone body, limestone piers, square upper lights.
          f.part(dx, -6.55, 0.05, 0.42, 11.4, 0.22, limestone);
          f.pane(dx, -2.55, 1.18, 1.18, limestone);
          f.pane(dx, -7.35, 1.42, 2.55, steel);
          f.pane(dx, -11.15, 1.18, 1.18, limestone);
          f.part(dx, -4.72, 0.06, len / n - 0.18, 0.2, 0.26, limestone);
        } else if (isAtlas) {
          // Night and chimney photos: punched sandstone lights, dark frames.
          f.pane(dx, -2.42, 1.28, 2.35, iron);
          if (cz < 102 || cx > 98.4) {
            f.arch(dx, -6.35, 3.25, 1.05);
            f.pane(dx, -7.55, 2.45, 2.15, iron);
            f.part(dx, -5.35, 0.04, 3.45, 2.35, 0.22, limestone);
            f.pane(dx, -11.25, 1.28, 2.45, iron);
          } else {
            f.pane(dx, -7.15, 1.42, 2.45, iron);
            f.pane(dx, -11.25, 1.38, 2.55, iron);
          }
          f.part(dx, -9.12, 0.06, 3.25, 0.26, 0.26, limestone);
        } else if (isVac) {
          const northFace = cz < 110,
            westFace = cx < 16.4;
          if (northFace) {
            // North Commons photo: paired limestone lights, limestone panel,
            // then two shorter paired rows under a tile eave.
            f.pane(dx - 0.7, -3.05, 1.18, 4.55, limestone);
            f.pane(dx + 0.7, -3.05, 1.18, 4.55, limestone);
            f.part(dx, -6.12, 0.08, 2.95, 1.22, 0.12, pale);
            f.pane(dx - 0.66, -8.45, 1.08, 2.55, limestone);
            f.pane(dx + 0.66, -8.45, 1.08, 2.55, limestone);
            f.pane(dx - 0.66, -12.05, 1.08, 2.35, limestone);
            f.pane(dx + 0.66, -12.05, 1.08, 2.35, limestone);
          } else if (westFace) {
            f.pane(dx, -2.45, 1.48, 2.25, limestone);
            f.pane(dx, -6.75, 1.48, 2.45, limestone);
            f.part(dx, -8.48, 0.08, 1.68, 0.82, 0.1, pale);
            f.pane(dx, -11.05, 1.48, 2.35, limestone);
            if (bottom < -15.1) f.pane(dx, -15.05, 1.35, 1.95, limestone);
          } else {
            // Courtyard sculpture photo: regular punched pairs, limestone frames.
            f.pane(dx - 0.58, -2.35, 1.02, 2.35, limestone);
            f.pane(dx + 0.58, -2.35, 1.02, 2.35, limestone);
            f.pane(dx - 0.58, -6.95, 1.02, 2.65, limestone);
            f.pane(dx + 0.58, -6.95, 1.02, 2.65, limestone);
            f.pane(dx - 0.58, -11.15, 1.02, 2.45, limestone);
            f.pane(dx + 0.58, -11.15, 1.02, 2.45, limestone);
            if (bottom < -15.2) {
              f.pane(dx - 0.54, -15.15, 0.94, 1.95, limestone);
              f.pane(dx + 0.54, -15.15, 0.94, 1.95, limestone);
            }
          }
        } else {
          for (const h of [-2.2, -6.62, -11.25, -15.42]) f.pane(dx, h, 2.52, 2.71);
        }
      }
      if (isVac || isAtlas) f.part(0, -4.42, 0.06, len + 0.03, 0.114, 0.257, limestone);
      if (isMuseum) f.part(0, -4.68, 0.065, len, 0.27, 0.31, limestone);
      if (isCase) f.part(0, -4.55, 0.05, len, 0.16, 0.22, limestone);
      if (isVac || isMuseum) f.part(0, -0.55, 0.04, len, 0.55, 0.18, limestone);
    }
    if (isVac) {
      // South Commons photo: six limestone columns, six glazed bays, tile
      // pent, paired upper lights, west loft with a square window, east
      // stair tower with a plaza-facing shed roof.
      const yaw = 0.148;
      const pitch = 3.28;
      const f = front(32.49, base, 165.1, yaw);
      f.part(0, 4.35, 0.025, 22.6, 8.55, 0.15, pale);
      for (let i = 0; i < 6; i++) {
        const dx = (i - 2.5) * pitch;
        f.pane(dx, 6.55, 1.62, 3.05, steel);
        f.part(dx, 4.82, 0.12, 3.18, 0.094, 0.11, 0xaf9b82);
        for (const sign of [-1, 1]) f.part(dx + sign * 0.94, 6.55, 0.115, 0.046, 3.18, 0.06, 0xab9981);
        f.pane(dx, 1.52, 1.42, 2.72, steel);
        f.pane(dx, 3.22, 1.42, 0.72, steel);
        f.part(dx, 4.55, 0.1, 2.55, 0.72, 0.1, limestone);
        for (const h of [11.12, 15.42]) {
          f.pane(dx - 0.58, h, 1.02, h > 14 ? 2.15 : 2.55, limestone);
          f.pane(dx + 0.58, h, 1.02, h > 14 ? 2.15 : 2.55, limestone);
        }
      }
      for (const h of [8.58, 13.08]) {
        const p = f.point;
        face(tiles, p(-11.5, h, 1.12), p(11.5, h, 1.12), p(11.5, h + 0.62, -0.18), p(-11.5, h + 0.62, -0.18));
        f.part(0, h - 0.06, 0.46, 23.2, 0.15, 1.38, limestone);
      }
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * pitch;
        f.drum(x, 4.18, 0.18, 0.56, 8.42, limestone);
        f.part(x, 8.28, 0.18, 0.68, 0.28, 0.28, pale);
        f.part(x, 0.42, 0.18, 0.68, 0.84, 0.28, pale);
      }
      f.entry(0, 7.4);
      const westTower = front(16.4, base, 166.2, 0.12);
      westTower.part(0, 8.55, 0.03, 5.85, 16.9, 0.14, pale);
      westTower.part(0, 16.55, 0.08, 4.55, 3.85, 0.16, pale);
      westTower.pane(0, 16.55, 2.55, 2.55, limestone);
      westTower.part(0, 18.55, 0.08, 5.95, 0.24, 0.42, limestone);
      const loft = front(14.35, base, 160.4, west);
      loft.pane(0, 16.55, 2.35, 2.35, limestone);
      hip(30.1, top, 128.24, 42.4, 28.6, 2.05, east);
      ridge(34.2, top, 156.39, 29.8, 15.2, 1.15, yaw);
      const southEave = front(32.49, top, 165.1, yaw);
      southEave.part(0, 0.18, 0.22, 23.4, 0.28, 0.55, limestone);
      const t = front(48.445, base, 161.785, 0.171);
      t.part(0, 12.55, 0.03, 7.85, 17.15, 0.16, limestone);
      t.part(-3.55, 12.55, 0.08, 0.42, 16.85, 0.12, pale);
      t.part(3.55, 12.55, 0.08, 0.42, 16.85, 0.12, pale);
      // Stair-tower photos: four limestone-framed lights on each of three stacks.
      for (const y of [6.15, 12.55, 17.85]) {
        for (const dx of [-2.05, -0.68, 0.68, 2.05]) t.pane(dx, y, 0.88, y > 16 ? 2.85 : 4.55, limestone);
        t.part(0, y > 16 ? 19.55 : y + 2.55, 0.08, 6.55, 0.28, 0.14, pale);
      }
      t.sign(4, -1.85, 3.55, 3.4, 1.55);
      t.part(1.55, 2.15, 0.06, 2.55, 3.85, 0.16, steel);
      shed(48.445, top + 3.55, 161.785, 8.55, 8.35, 3.85, 0.171);
      // Courtyard skybridge: four gallery lights, limestone grid, tile cap.
      const link = front(55.7, base, 154.02, 0);
      link.part(0, 5.19, 0.031, 7.79, 10.84, 0.125, 0x423a34);
      for (const dx of [-2.28, -0.76, 0.76, 2.28]) {
        link.pane(dx, 2.42, 1.22, 4.35, steel);
        link.pane(dx, 7.53, 1.22, 4.51, steel);
        link.pane(dx, 12.34, 1.05, 2.24);
      }
      link.part(0, 10.36, 0.34, 7.8, 0.37, 0.96, limestone);
      link.part(0, 14.11, 0.2, 7.55, 0.24, 0.79, steel);
      const jamb = front(52.085, base, 157.54, 1.6932);
      for (const h of [4.25, 11.29]) for (const q of [-1.38, 1.38]) jamb.pane(q, h, 1.53, 5.1);
      const northTower = front(16.55, base, 96.4, north);
      northTower.part(0, 9.55, 0.03, 6.55, 18.85, 0.14, pale);
      for (const dx of [-1.85, -0.62, 0.62, 1.85]) northTower.pane(dx, 11.15, 0.82, 11.4, limestone);
      northTower.part(0, 16.85, 0.05, 5.85, 1.55, 0.12, pale);
      for (const dx of [-1.85, -0.62, 0.62, 1.85]) northTower.pane(dx, 16.85, 0.82, 1.35, limestone);
      northTower.pane(0, 2.15, 2.55, 3.95, steel);
      northTower.part(0, 4.42, 0.08, 3.25, 0.22, 0.28, limestone);
      northTower.part(0, 4.55, 0.22, 3.55, 0.18, 0.72, limestone);
      northTower.part(0, 18.95, 0.06, 6.75, 0.28, 0.38, limestone);
      const northWing = front(28.4, base, 96.2, north);
      for (const dx of [-6.4, -2.15, 2.15, 6.4]) {
        northWing.pane(dx - 0.62, 11.35, 1.08, 4.55, limestone);
        northWing.pane(dx + 0.62, 11.35, 1.08, 4.55, limestone);
        northWing.part(dx, 8.15, 0.08, 2.85, 1.15, 0.12, pale);
        northWing.pane(dx - 0.58, 5.55, 1.02, 2.45, limestone);
        northWing.pane(dx + 0.58, 5.55, 1.02, 2.45, limestone);
      }
    }
    if (isMuseum) {
      // Plaza dusk photos: glass lobby on the west, limestone corner glass,
      // sandstone south wall with limestone piers, vertical lights, square
      // upper windows, and a tile gable facing the plaza.
      const f = front(61.23, base, 164.24, -1.437);
      f.part(1.35, 4.15, -0.12, 12.85, 8.15, 0.38, limestone);
      f.entry(1, 5.85);
      f.part(1.35, 8.38, 0.12, 12.9, 0.18, 0.22, limestone);
      f.part(1.35, 8.18, 0.11, 12.9, 0.12, 0.18, bronze);
      for (const s of [-1, 0, 1, 2]) {
        f.pane(s * 3.15, 10.55, 1.28, 1.28, limestone);
        if (s !== 0) f.pane(s * 3.15, 4.45, 1.45, 6.75, steel);
      }
      const corner = front(65.81, base, 172.675, -0.1);
      corner.part(0, 6.55, 0.03, 7.55, 12.95, 0.18, limestone);
      for (const dx of [-2.25, 0, 2.25]) {
        corner.pane(dx, 4.55, 1.68, 8.75, steel);
        corner.pane(dx, 11.05, 1.22, 2.05, limestone);
      }
      corner.part(0, 13.05, 0.08, 7.7, 0.24, 0.36, pale);
      const south = front(84.6, base, 173.55, -0.034);
      south.part(0, 1.15, 0.04, 28.6, 2.15, 0.16, limestone);
      for (let i = -4; i <= 4; i++) {
        south.part(i * 3.05, 6.55, 0.05, 0.52, 11.35, 0.26, limestone);
        south.pane(i * 3.05, 5.15, 1.18, 5.85, steel);
        south.pane(i * 3.05, 10.65, 1.12, 1.12, limestone);
      }
      south.sign(1, -8.4, 8.55, 6.4, 0.62);
      hip(80.3, top, 157.83, 35.95, 27.52, 2.55);
      gable(84.6, top, 168.4, 22.4, 14.8, 3.55);
      const museumGable = front(84.9, top, 173.4, -0.03);
      museumGable.part(0, 1.72, 0.02, 13.4, 3.45, 0.2, pale);
      for (const dx of [-3.4, -1.15, 1.15, 3.4]) museumGable.pane(dx, 1.48, 1.08, 1.08, limestone);
      museumGable.part(0, 3.55, 0.06, 13.6, 0.18, 0.32, limestone);
    }
    if (isAtlas) {
      // Northeast glass lantern, red sandstone tower, 18th Street arcade
      // with round arches, tile gables and cylindrical roof stacks.
      hip(78.3, top, 119.12, 35.88, 31.92, 3.15);
      gable(73.4, top, 128.6, 24.8, 18.4, 2.85, east);
      const towerX = 92.62,
        towerZ = 106.36;
      box(towerX, base + 11.55, towerZ, 7.15, 13.15, 7.15, sandstoneRed);
      box(towerX, base + 18.22, towerZ, 6.55, 0.38, 6.55, bronze);
      box(towerX, base + 19.55, towerZ, 5.85, 2.15, 5.85, iron);
      // Night photos: ~18 ft glass lantern with a dark metal grid and cap.
      box(towerX, base + 23.15, towerZ, 5.15, 5.35, 5.15, 0x9bb8c2);
      box(towerX, base + 25.95, towerZ, 4.85, 0.42, 4.85, 0x8eacb6);
      box(towerX, base + 26.28, towerZ, 5.05, 0.18, 5.05, iron);
      for (const angle of [0, east, north, west]) {
        const side = (dist: number) =>
          front(towerX + Math.sin(angle) * dist, base, towerZ + Math.cos(angle) * dist, angle);
        const lantern = side(2.58);
        for (let i = 0; i < 3; i++) {
          const dx = (i - 1) * 1.52;
          for (const y of [21.55, 24.25]) {
            lantern.pane(dx, y, 1.32, 2.45, iron);
          }
          lantern.part(dx - 0.76, 23.55, 0.09, 0.08, 5.35, 0.08, iron);
        }
        for (const h of [20.25, 22.95, 25.65]) lantern.part(0, h, 0.08, 4.85, 0.09, 0.07, iron);
        const louvers = side(2.95);
        for (let k = 0; k < 6; k++) louvers.part(0, 18.72 + k * 0.32, 0.06, 5.35, 0.08, 0.12, iron);
        if (angle !== north && angle !== east) continue;
        const f = side(angle === north ? 3.58 : 3.57);
        f.part(0, 11.45, 0.052, 7.05, 12.65, 0.098, sandstoneRed);
        for (const h of [7.25, 10.65, 14.05]) {
          f.pane(0, h, 3.25, 2.75, iron);
          for (const dx of [-1.08, 0, 1.08]) f.part(dx, h, 0.163, 0.055, 2.82, 0.07, iron);
          for (const y of [-0.68, 0.68]) f.part(0, h + y, 0.163, 3.32, 0.055, 0.07, iron);
        }
        f.part(0, 2.35, 0.06, 3.65, 4.55, 0.22, limestone);
        f.entry(2, 3.25);
        f.part(0, 5.18, 0.38, 7.05, 0.28, 1.18, limestone);
        for (const offset of angle === north ? [4.91, 6.88, 8.85] : [-4.91, -6.88]) {
          for (const h of [2.5, 7.09, 11.64]) f.pane(offset, h, 1.18, 2.45, iron);
        }
      }
      // Chimney photo: two groups of four cylindrical stacks on the tile roof.
      for (const [x, z] of [
        [68.4, 104.2],
        [71.1, 104.2],
        [73.8, 104.2],
        [76.5, 104.2],
        [86.8, 128.6],
        [89.5, 128.6],
        [92.2, 128.6],
        [94.9, 128.6],
      ] as const)
        chimney(x, top + 2.55, z);
      const northArcade = front(80.4, base, 98.55, north);
      northArcade.part(0, 2.45, 0.04, 28.6, 4.85, 0.2, limestone);
      for (const dx of [-10.8, -5.4, 0, 5.4, 10.8]) {
        northArcade.arch(dx, 3.55, 3.55, 1.15);
        northArcade.pane(dx, 2.25, 2.85, 3.55, iron);
        northArcade.part(dx - 2.7, 2.35, 0.12, 0.58, 4.55, 0.38, limestone);
        northArcade.part(dx + 2.7, 2.35, 0.12, 0.58, 4.55, 0.38, limestone);
      }
      const eastArcade = front(100.35, base, 126.05, east);
      eastArcade.part(0, 2.55, 0.04, 18.6, 5.05, 0.22, limestone);
      for (const dx of [-6.2, 0, 6.2]) {
        eastArcade.arch(dx, 3.72, 3.85, 1.22);
        eastArcade.pane(dx, 2.35, 3.05, 3.75, iron);
        eastArcade.part(dx - 3.05, 2.45, 0.12, 0.62, 4.75, 0.4, limestone);
        eastArcade.part(dx + 3.05, 2.45, 0.12, 0.62, 4.75, 0.4, limestone);
      }
      eastArcade.part(0, 8.55, 0.05, 18.4, 0.22, 0.28, limestone);
      for (const dx of [-6.2, -2.05, 2.05, 6.2]) {
        eastArcade.pane(dx, 7.15, 1.15, 2.35, iron);
        eastArcade.pane(dx, 11.35, 1.15, 2.25, iron);
      }
      for (const [x, z, w] of [
        [70.4, 119.1, 22.4],
        [90.2, 119.1, 16.8],
      ] as const) {
        box(x, top + 0.22, z, w, 0.42, 0.38, limestone);
      }
    }
    if (isCase) {
      // Euclid stair portal and the north lawn: sandstone wings, pale portal
      // panels, dark glass bridges, slit windows and tile gables.
      for (const [x, z, w, angle] of [
        [47, 252.2, 10.41, north],
        [41.27, 283.16, 11.45, 0],
      ] as const) {
        const f = front(x, base, z, angle);
        f.part(0, 8.49, -1.62, w, 5.25, 3.33, iron);
        for (let i = 0; i < 7; i++) f.pane(((i - 3) * w) / 7, 8.49, w / 7 - 0.18, 3.49, iron);
        for (const h of [5.98, 10.99]) f.part(0, h, -1.53, w + 0.15, 0.24, 3.54, iron);
        f.part(0, 8.49, -0.15, w + 0.4, 0.18, 0.22, iron);
      }
      const lobby = front(47.025, base, 257.225, north - 0.007);
      lobby.part(0, 6.55, 0.02, 10.4, 12.85, 0.16, panel);
      lobby.entry(3, 8.26);
      for (const s of [-1, 0, 1]) lobby.pane(2.97 * s, 9.25, 2.62, 8.15, iron);
      lobby.part(0, 13.55, 0.04, 8.6, 2.55, 0.14, panel);
      lobby.pane(0, 13.55, 6.4, 1.85, iron);
      for (const [x, z, dir] of [
        [42.04, 249.08, east],
        [52.1, 253.48, west],
        [35.88, 283.66, east],
        [46.81, 283.94, west],
      ] as const) {
        const jamb = front(x, base, z, dir);
        jamb.part(0, 8.71, 0.016, 7.43, 9.43, 0.144, panel);
        for (const j of [-1, 0, 1]) jamb.pane(j * 2.12, 9.02, 1.86, 6.74, iron);
        jamb.part(0, 4.15, 0.05, 7.2, 7.9, 0.1, panel);
      }
      front(42.03, base, 253.4, east).entry(3, 6.55);
      for (const [x, z, w, dir] of [
        [30.57, 240.735, 23, north - 0.00651],
        [80.57, 240.97, 32.59, north - 0.00675],
        [75, 291.88, 48.47, -0.0373],
      ] as const) {
        const cap = front(x, top, z, dir);
        cap.part(0, -0.51, 0.12, w, 0.19, 0.45, copper);
        cap.part(0, -0.72, 0.022, w, 0.14, 0.241, bronze);
        cap.part(0, -12.24, 0.086, w, 0.12, 0.219, limestone);
      }
      const lobbyZ = 277.63 + ((41.35 - 35.92) * (277.88 - 277.63)) / (46.75 - 35.92);
      const euclid = front(41.35, grade(41.35, lobbyZ), lobbyZ, -Math.atan2(0.25, 10.83));
      euclid.part(0, 6.55, 0.02, 10.8, 12.95, 0.18, panel);
      euclid.entry(3, 8.62);
      for (const s of [-1, 0, 1]) euclid.pane(2.85 * s, 9.45, 2.48, 7.75, iron);
      euclid.part(0, 13.65, 0.04, 8.8, 2.45, 0.14, panel);
      euclid.pane(0, 13.65, 6.55, 1.75, iron);
      // Visual stair in the Euclid portal. Collision stays on the surveyed ring.
      for (let i = 0; i < 11; i++) {
        const z = 287.1 - i * 0.68;
        const y = grade(41.4, z) + 0.12 + i * 0.26;
        box(41.4, y, z, 8.8, 0.2, 0.66, 0xb7b1a6);
      }
      box(36.85, grade(36.85, 283.4) + 1.35, 283.4, 0.28, 2.5, 7.4, limestone);
      box(45.95, grade(45.95, 283.4) + 1.35, 283.4, 0.28, 2.5, 7.4, limestone);
      const westGarage = front(14.35, base, 268.4, west);
      westGarage.part(0, 1.55, 0.05, 38.4, 3.05, 0.18, limestone);
      for (let i = 0; i < 6; i++) westGarage.pane((i - 2.5) * 5.6, 1.45, 2.35, 1.55, iron);
      // Drone: west projecting bay carries three tall slits over the garage.
      const westBay = front(18.6, base, 262.4, west);
      westBay.part(0, 8.15, 0.04, 8.4, 12.4, 0.16, pale);
      for (const dx of [-2.15, 0, 2.15]) westBay.pane(dx, 9.35, 0.72, 8.55, iron);
      westBay.pane(0, 3.15, 2.15, 1.85, iron);
      const southGarage = front(58.4, base, 291.2, -0.03);
      southGarage.part(0, 1.55, 0.05, 52.4, 3.05, 0.18, limestone);
      for (let i = 0; i < 8; i++) southGarage.pane((i - 3.5) * 5.8, 1.45, 2.45, 1.55, iron);
      const northLawn = front(58.4, base, 240.95, north);
      for (let i = 0; i < 8; i++) {
        const dx = (i - 3.5) * 3.55;
        const slits = i % 3 === 1 ? 2 : 3;
        for (let s = 0; s < slits; s++) {
          northLawn.pane(dx + (s - (slits - 1) / 2) * 0.92, 8.55, 0.66, 6.95, iron);
        }
        northLawn.pane(dx, 3.15, 1.85, 2.05, iron);
        if (i % 2 === 0) northLawn.pane(dx, 12.15, 1.55, 1.45, iron);
      }
      const southWing = front(74.2, base, 291.55, -0.03);
      southWing.part(0, 1.85, 0.04, 42.4, 3.55, 0.16, limestone);
      for (let i = 0; i < 10; i++) {
        const dx = (i - 4.5) * 3.85;
        southWing.pane(dx - 0.72, 8.25, 0.66, 6.15, iron);
        southWing.pane(dx, 8.25, 0.66, 6.15, iron);
        southWing.pane(dx + 0.72, 8.25, 0.66, 6.15, iron);
        southWing.pane(dx, 11.55, 2.55, 1.85, iron);
        southWing.pane(dx, 2.85, 2.05, 1.85, iron);
      }
      southWing.sign(3, -16.5, 3.55, 8.4, 0.7);
      hip(28.33, top, 265.49, 15.17, 48.66, 2.95, east);
      gable(22.4, top, 262.8, 14.6, 18.4, 3.15, east);
      gable(74.91, top, 265.96, 48.02, 33.44, 3.55);
      hip(79.76, top, 246.46, 31.78, 10.19, 2.45);
      gable(47.1, top, 254.4, 10.6, 8.4, 2.95);
      gable(58.4, top, 248.6, 22.4, 14.8, 2.85);
      gable(88.4, top, 266.2, 22.8, 28.4, 3.15, east);
      const portalCap = front(47.05, top, 253.9, north);
      portalCap.part(0, 1.55, 0.04, 9.8, 3.15, 0.16, panel);
      portalCap.pane(0, 1.35, 6.4, 1.85, iron);
      const portalSouth = front(41.35, top, 283.4, 0);
      portalSouth.part(0, 1.55, 0.04, 10.2, 3.15, 0.16, panel);
      portalSouth.pane(0, 1.35, 6.6, 1.85, iron);
      for (const [x, z] of [
        [33.4, 258.2],
        [36.1, 258.2],
        [38.8, 258.2],
        [70.4, 252.6],
        [73.1, 252.6],
      ] as const)
        box(x, top + 3.55, z, 2.35, 0.08, 1.45, 0x2a3138, 0.18);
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
  drums.finish();
  glazing.finish();
  return group;
}
