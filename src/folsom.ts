import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  Vector3,
} from "three";
import { palette, settle } from "./look.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import data from "../data/processed/boulder/main-campus/core/folsom.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type Point = [number, number];
export const folsomOutline = data.outline as Point[];
export const folsomNorth = data.north as Point[];
export const folsomPitch = data.pitch as Point[];

// The surveyed horseshoe opens onto two vehicle ramps at Dal Ward. Short
// grilles there enclose the private pitch. Keep a single outer collision
// boundary so the player can't wedge against overlapping rings.
const east = folsomOutline.findIndex(([x]) => x === 367.8);
const west = folsomOutline.findIndex(([x]) => x === 305.51);
const struts = [-13, -5.8, 5.8, 13].map((s) => ({ x: 336 + s, z: 35.36 - 0.009 * s * s }));
export const folsomRings = [
  [
    ...folsomOutline.slice(0, east + 1),
    ...folsomNorth.slice(0, 11).reverse(),
    ...folsomOutline.slice(west),
  ].map(([x, z]) => ({ x, z })),
  ...struts.map(({ x, z }) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => ({ x: x + 0.32 * a, z: z + 0.335 * b })),
  ),
];

// Street-facing Daktronics cladding: corrugated metal, COLORADO BUFFALOES,
// CU buffalo mark and the two dark outward screens. Original canvas drawing.
function display() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 640;
  const g = canvas.getContext("2d")!;
  const gold = "#e0b14a",
    black = "#121214";
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const type = (text: string, x: number, y: number, width: number, size: number, color: string) => {
    g.save();
    g.translate(x, y);
    g.font = "italic 900 " + size + "px Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.scale(width / g.measureText(text).width, 1);
    g.fillText(text, 0, 0);
    g.restore();
  };
  rect(0, 0, 2048, 640, "#9a9894");
  for (let x = 0; x < 2048; x += 11) {
    rect(x, 0, 5, 640, "#b7b5b1");
    rect(x + 5, 0, 2, 640, "#7d7b78");
  }
  rect(708, 0, 632, 640, "#c9c7c2");
  for (let x = 708; x < 1340; x += 11) {
    rect(x, 0, 5, 640, "#d5d3ce");
    rect(x + 5, 0, 2, 640, "#b0aea9");
  }
  rect(0, 0, 2048, 118, "#d8d6d1");
  rect(0, 112, 2048, 8, "#6f6d6a");
  for (const x of [688, 1340]) rect(x, 120, 18, 448, black);
  rect(0, 568, 2048, 72, "#141416");
  type("COLORADO BUFFALOES", 1026, 62, 1040, 92, "#f4f1ea");
  type("COLORADO BUFFALOES", 1024, 58, 1040, 92, black);
  type("FOLSOM FIELD", 1024, 606, 368, 46, gold);
  g.save();
  g.translate(1024, 332);
  g.scale(1.42, 1.42);
  g.lineJoin = "round";
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(-150, 8);
  g.bezierCurveTo(-168, -6, -166, -34, -142, -46);
  g.bezierCurveTo(-150, -78, -118, -96, -92, -78);
  g.quadraticCurveTo(-108, -118, -70, -104);
  g.quadraticCurveTo(-78, -78, -58, -70);
  g.bezierCurveTo(-28, -108, 22, -112, 48, -78);
  g.bezierCurveTo(92, -96, 138, -62, 142, -18);
  g.bezierCurveTo(162, 2, 158, 36, 132, 50);
  g.lineTo(118, 86);
  g.lineTo(96, 54);
  g.lineTo(78, 90);
  g.lineTo(58, 52);
  g.bezierCurveTo(18, 70, -28, 68, -62, 48);
  g.lineTo(-78, 86);
  g.lineTo(-98, 50);
  g.bezierCurveTo(-128, 46, -150, 28, -150, 8);
  g.closePath();
  g.fillStyle = black;
  g.fill();
  g.strokeStyle = gold;
  g.lineWidth = 9;
  g.stroke();
  g.beginPath();
  g.moveTo(-92, -78);
  g.quadraticCurveTo(-124, -112, -78, -96);
  g.quadraticCurveTo(-70, -78, -92, -78);
  g.fillStyle = black;
  g.fill();
  g.stroke();
  g.restore();
  type("CU", 1048, 348, 268, 176, gold);
  for (const x of [344, 1704]) {
    rect(x - 292, 148, 584, 392, "#070709");
    rect(x - 280, 160, 560, 368, "#0c0c10");
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const panel = new PlaneGeometry(38.4, 13.6, 32, 1);
  const p = panel.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setZ(i, -0.009 * p.getX(i) ** 2);
  panel.computeVertexNormals();
  return new Mesh(panel, new MeshStandardMaterial({ map, roughness: 0.58, metalness: 0.22 }));
}

// Original running-bond brick, drawn on canvas. Photographs stay references.
function brickFinish() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#6a5648";
  g.fillRect(0, 0, 256, 256);
  const brickW = 28,
    brickH = 12,
    mortar = 2;
  for (let row = 0, y = 0; y < 256; row++, y += brickH + mortar) {
    const shift = row % 2 ? brickW / 2 : 0;
    for (let x = -brickW; x < 256 + brickW; x += brickW + mortar) {
      const tone = 78 + ((row * 19 + x * 11) % 28);
      const warm = (row * 7 + x * 3) % 5;
      g.fillStyle = `rgb(${tone + 52 + warm * 4},${tone + 14 + warm},${tone - 6})`;
      g.fillRect(x + shift, y, brickW, brickH);
    }
  }
  settle(g, palette.brick, 0.95);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 0.9, metalness: 0.02 });
}

function clubLegend() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#e4e1da";
  g.fillRect(0, 0, 2048, 256);
  g.fillStyle = "#1b1b1e";
  g.font = "700 118px Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("UNIVERSITY OF COLORADO", 1024, 128);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 0.58, metalness: 0.12 });
}

function fieldLegend() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.clearRect(0, 0, 2048, 256);
  g.fillStyle = "#f4eed6";
  g.font = "900 168px Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("COLORADO", 1024, 128);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, transparent: true, roughness: 0.86 });
}

export function createFolsom(ground: (x: number, z: number) => number, buildings: Group) {
  const group = new Group();
  group.name = "folsom-field";
  const level = ground(336, 35);
  group.position.y = level;
  const foundation = Math.min(...folsomRings[0].map(({ x, z }) => ground(x, z))) - level - 3;
  const walls: BufferGeometry[] = [];
  const roofs: BufferGeometry[] = [];
  const matrices: Matrix4[] = [],
    colors: Color[] = [];
  const limestone = 0xc5af93,
    black = 0x232125,
    steel = 0x4f4b48,
    glass = 0x384752,
    copper = 0xcb9d52,
    concrete = 0xcfcbc4,
    iron = 0x1b1b1e,
    seat = 0xb7b5ae,
    aisle = 0x8d8b84;
  const cladding: BoxGeometry[] = [];
  const brickWall = (span: number, height: number, a: number, x: number, y: number, z: number) => {
    const panel = new BoxGeometry(span, height, 0.16);
    const uv = panel.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * span) / 2.2, (uv.getY(i) * height) / 2.2);
    panel.rotateY(a).translate(x, y, z);
    cladding.push(panel);
  };
  function box(x: number, y: number, z: number, w: number, h: number, d: number, tint: number, a = 0) {
    matrices.push(
      new Matrix4()
        .makeRotationY(a)
        .scale(new Vector3(w, h, d))
        .setPosition(x, y, z),
    );
    colors.push(new Color(tint));
  }
  // Close the two gaps at the north end with barred service gates.
  for (const [start, end] of [
    [folsomOutline[west], folsomNorth[0]],
    [folsomNorth[10], folsomOutline[east]],
  ]) {
    const [x, z] = start;
    const dx = end[0] - x,
      dz = end[1] - z;
    const span = Math.hypot(dx, dz);
    const a = Math.atan2(-dz, dx);
    const base = ground(x + dx * 0.5, z + dz * 0.5) - level;
    for (let i = 0; i < span; i += 0.16)
      box(x + (i * dx) / span, base + 1, z + (i * dz) / span, 0.048, 5, 0.055, steel, a);
    for (const y of [0.52, 2.68, 3.46]) box(x + dx * 0.5, base + y, z + dz * 0.5, span, 0.12, 0.1, black, a);
  }
  // North horseshoe closes against Dal Ward. Dress the connector so the
  // athletic center reads as the open end of the bowl, not a blank wall.
  folsomNorth.forEach(([x, z], i) => {
    if (i + 1 >= folsomNorth.length) return;
    const [bx, bz] = folsomNorth[i + 1];
    const span = Math.hypot(bx - x, bz - z);
    if (span < 1.2) return;
    const a = Math.atan2(z - bz, bx - x);
    const u = Math.cos(a),
      v = Math.sin(a);
    const X = (x + bx) / 2,
      Z = (z + bz) / 2;
    const bay = (s: number, y: number, offset: number, w: number, h: number, d: number, tint: number) =>
      box(X + u * s + v * offset, y, Z - v * s + u * offset, w, h, d, tint, a);
    const outward = (X - 336.3) * v + (Z + 159.6) * u >= 0 ? 1 : -1;
    const base = Math.min(ground(X, Z) - level, 0) - 0.4;
    walls.push(new BoxGeometry(span + 0.04, 8.2 - base, 0.55).rotateY(a).translate(X, (8.2 + base) / 2, Z).toNonIndexed());
    bay(0, 8.47, 0.02 * outward, span + 0.06, 1.02, 0.25, limestone);
    bay(0, 9, 0.02 * outward, span + 0.1, 0.17, 0.46, 0xdfd2be);
    const count = Math.max(1, Math.floor(span / 4.2));
    for (let j = 0; j < count; j++) {
      const s = span * ((j + 0.5) / count - 0.5);
      bay(s, 6.15, 0.05 * outward, 1.02, 1.55, 0.08, black);
      bay(s, 7.02, 0.07 * outward, 1.18, 0.14, 0.22, limestone);
    }
  });
  // Gate order follows the athletics map. Bay positions are estimates.
  const gates = [2, 5, 7, 21, 25, 28, 44, 64];
  const labels = document.createElement("canvas");
  labels.width = 512;
  labels.height = 128 * gates.length;
  const ctx = labels.getContext("2d")!;
  ctx.fillStyle = "#161519";
  ctx.fillRect(0, 0, labels.width, labels.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 83px Arial, sans-serif";
  ctx.fillStyle = "#fbd695";
  const plaques: PlaneGeometry[] = [];
  const arched = (
    bay: (s: number, y: number, offset: number, w: number, h: number, d: number, tint: number) => void,
    s: number,
    y: number,
    w: number,
    h: number,
  ) => {
    const r = w / 2;
    bay(s, y, 0.24, w, h, 0.16, 0x101114);
    for (let k = 0; k < 16; k++) {
      const t = (Math.PI * (k + 0.5)) / 16;
      bay(s + Math.cos(t) * r * 0.72, y + h / 2 + Math.sin(t) * r * 0.72, 0.25, 0.22, 0.22, 0.14, 0x101114);
    }
    bay(s, y - h / 2 - 0.12, 0.3, w + 0.62, 0.2, 0.4, limestone);
    for (const side of [-1, 1]) bay(s + side * (w / 2 + 0.18), y + r * 0.12, 0.3, 0.34, h + r * 0.28, 0.42, limestone);
    for (let k = 0; k < 17; k++) {
      const t = (Math.PI * (k + 0.5)) / 17;
      bay(
        s + Math.cos(t) * (r + 0.16),
        y + h / 2 + Math.sin(t) * (r + 0.12),
        0.32,
        0.26,
        0.26,
        0.44,
        k === 8 ? 0xddd9d2 : limestone,
      );
    }
    bay(s, y + h / 2 + r + 0.24, 0.34, 0.38, 0.46, 0.46, 0xddd9d2);
  };
  const louvered = (
    bay: (s: number, y: number, offset: number, w: number, h: number, d: number, tint: number) => void,
    s: number,
    y: number,
    w: number,
    h: number,
  ) => {
    bay(s, y, 0.22, w + 0.1, h + 0.1, 0.08, 0x1a1c20);
    bay(s, y, 0.26, w, h, 0.06, 0x101216);
    const slats = Math.max(6, Math.round(h / 0.2));
    for (let k = 0; k < slats; k++) {
      const t = ((k + 0.5) / slats - 0.5) * (h - 0.1);
      bay(s, y + t, 0.3, w - 0.06, 0.038, 0.045, 0x2c3034);
    }
    for (const side of [-1, 1]) bay(s + side * (w / 2 + 0.04), y, 0.28, 0.06, h + 0.08, 0.16, 0x1c1e22);
    bay(s, y + h / 2 + 0.05, 0.28, w + 0.12, 0.07, 0.18, 0x1c1e22);
    bay(s, y - h / 2 - 0.06, 0.3, w + 0.16, 0.08, 0.22, 0x2a2c30);
  };
  // Street wall follows the outer survey ring only. The inner lip stays
  // open so the bowl and concourse are not filled with a solid slab.
  const wallTop = 8.2;
  const dressWall = (i: number, clubFace: boolean) => {
    const [x, z] = folsomOutline[i];
    const [bx, bz] = folsomOutline[i + 1];
    const span = Math.hypot(bx - x, bz - z);
    if (span < 1.4) return;
    const a = Math.atan2(z - bz, bx - x);
    const u = Math.cos(a),
      v = Math.sin(a);
    const X = (x + bx) / 2,
      Z = (z + bz) / 2;
    const outward = (X - 336.3) * v + (Z + 84) * u >= 0 ? 1 : -1;
    const bay = (s: number, y: number, offset: number, w: number, h: number, d: number, tint: number) =>
      box(X + u * s + v * offset * outward, y, Z - v * s + u * offset * outward, w, h, d, tint, a);
    const base = ground(X, Z) - level;
    const south = Z > 12;
    const westClub = X < 278 && Z < -30 && Z > -150;
    if (!westClub) {
      // The stone core stays thinner than the brick in front of it. A thicker
      // one buries the brick and every window, leaving a blank sandstone wall.
      brickWall(span + 0.04, wallTop - foundation, a, X + v * 0.1 * outward, (wallTop + foundation) / 2, Z + u * 0.1 * outward);
      walls.push(
        new BoxGeometry(span + 0.02, wallTop - foundation, 0.2)
          .rotateY(a)
          .translate(X, (wallTop + foundation) / 2, Z)
          .toNonIndexed(),
        new BoxGeometry(span + 0.02, base + 1.1 - foundation, 0.34)
          .rotateY(a)
          .translate(X + v * 0.12 * outward, (base + 1.1 + foundation) / 2, Z + u * 0.12 * outward)
          .toNonIndexed(),
      );
      bay(0, 8.05, 0.22, span + 0.06, 0.92, 0.32, 0xe4e1da);
      bay(0, 8.52, 0.22, span + 0.1, 0.18, 0.52, 0xeeebe4);
      bay(-span / 2, (wallTop + base) / 2 - 0.08, 0.26, 0.82, wallTop + 0.55 - base, 0.74, 0xd8d4cc);
      bay(-span / 2, base + 0.3, 0.32, 0.98, 0.96, 0.88, 0xd4d0c8);
      bay(-span / 2, 7.86, 0.32, 0.92, 0.22, 0.84, 0xe8e4dc);
      bay(-span / 2, 8.5, 0.32, 0.9, 0.42, 0.88, 0xd8d4cc);
      bay(0, base + 4.42, 0.24, span + 0.04, 0.24, 0.3, 0xd8d4cc);
    } else if (clubFace) {
      walls.push(
        new BoxGeometry(span + 0.02, 1.4 - foundation, 0.5)
          .rotateY(a)
          .translate(X, (1.4 + foundation) / 2, Z)
          .toNonIndexed(),
      );
    }
    if (south) {
      const fence = 1.72;
      for (let j = 0; j < span; j += 0.18) bay(j - span / 2, base + 1.12, fence, 0.038, 2.18, 0.038, iron);
      for (const y of [0.18, 1.12, 2.12]) bay(0, base + y, fence, span, 0.05, 0.05, iron);
    }
    const slot = gates.indexOf(i);
    const gate = slot >= 0 && !westClub;
    if (gate) {
      const width = Math.min(span - 1.35, 4.15);
      const plaque = new PlaneGeometry(Math.min(2.7, width), 0.58)
        .rotateY(outward > 0 ? a : a + Math.PI)
        .translate(X + v * 0.46 * outward, base + 5.05, Z + u * 0.46 * outward);
      const uv = plaque.getAttribute("uv");
      for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (slot + 1 - uv.getY(j)) / gates.length);
      ctx.fillText("GATE  " + (slot + 1), 256, 128 * slot + 67);
      plaques.push(plaque);
      for (const side of [-1, 1]) {
        bay(side * width * 0.42, base + 5.05, 0.44, 0.62, 0.028, 0.05, copper);
        bay(side * (width * 0.5 + 0.28), base + 3.15, 0.4, 0.22, 0.52, 0.18, black);
        bay(side * (width * 0.5 + 0.28), base + 3.15, 0.5, 0.15, 0.36, 0.05, 0xf2d39b);
      }
      arched(bay, 0, base + 1.85, width * 0.78, 3.15);
      for (let j = -width * 0.36; j < width * 0.36; j += 0.16) bay(j, base + 1.72, 0.32, 0.042, 3.55, 0.05, steel);
      for (const y of [0.42, 2.55]) bay(0, base + y, 0.33, width * 0.74, 0.09, 0.07, steel);
      bay(0, base + 5.05, 0.34, width + 0.42, 0.64, 0.3, black);
      bay(0, base + 5.42, 0.48, width + 0.78, 0.14, 1.15, copper);
    }
    if (!westClub) {
      const count = Math.max(1, Math.floor(span / (south ? 3.55 : 3.2)));
      for (let j = 0; j < count; j++) {
        const s = span * ((j + 0.5) / count - 0.5);
        if (!gate) louvered(bay, s, base + 2.12, 0.74, 1.92);
        louvered(bay, s, 6.05, 0.72, 2.42);
      }
    }
  };
  for (let i = 0; i < east; i++) dressWall(i, false);
  for (let i = 147; i < folsomOutline.length - 1; i++) dressWall(i, true);

  if (plaques.length) {
    const signMap = new CanvasTexture(labels);
    signMap.colorSpace = SRGBColorSpace;
    signMap.anisotropy = 4;
    const signs = new Mesh(mergeGeometries(plaques), new MeshStandardMaterial({ map: signMap, roughness: 0.72 }));
    signs.receiveShadow = true;
    group.add(signs);
  }

  // Open bowl: field at grade, silver bleachers rising to a walkable concourse.
  const [[left, top], , [right, bottom]] = folsomPitch;
  const mid = (left + right) / 2;
  // The survey ground is up to 0.7 m above the south curb here and drops 11 m
  // toward Dal Ward, so the pitch stands on its own base down to the footings.
  const turf = 0.86;
  const bend = -32.2,
    inner = 31.2;
  const deck = (x: number, z: number, w: number, d: number, tint: number, y = turf) =>
    box(x, (y + foundation) / 2, z, w, y - foundation, d, tint);
  deck(mid, (bend - 148) / 2, inner * 2 + 1.6, bend + 148, 0x3d6e42);
  for (let i = 0; i < 16; i++) {
    const near = (i / 16) * inner;
    deck(mid, bend + near + inner / 32, 2 * Math.sqrt(inner ** 2 - near ** 2) + 1.6, inner / 16, 0x3d6e42);
  }
  box(mid, turf + 0.01, (top + bottom) / 2, right - left, 0.08, bottom - top, 0x467533);
  for (let i = 2; i <= 22; i++) {
    const z = top + ((bottom - top) * i) / 24;
    box(mid, turf + 0.06, z, right - left, 0.04, 0.129, 0xf4eed6);
  }
  for (const side of [-1, 1]) {
    box(mid + (side * (right - left)) / 2, turf + 0.06, (top + bottom) / 2, 0.21, 0.04, bottom - top, 0xf4eed6);
    const z = (side < 0 ? top : bottom) + side * 1.6;
    box(mid, turf + 1.55, z, 0.18, 3.1, 0.18, 0xf6ce31);
    box(mid, turf + 3.1, z, 5.65, 0.14, 0.14, 0xf6ce31);
    for (const post of [-2.8, 2.8]) box(mid + post, turf + 6.2, z, 0.12, 6.22, 0.12, 0xf6ce31);
  }
  const legend = new Mesh(new PlaneGeometry(28, 3.4), fieldLegend());
  legend.rotation.x = -Math.PI / 2;
  legend.position.set(mid, turf + 0.08, bottom - 8.4);
  legend.receiveShadow = true;
  group.add(legend);

  const rows = 22;
  const rise = 0.36,
    tread = 0.82;
  const rim = turf + rise * rows;
  // The south rows widen toward the street wall and match the side stands at each end.
  const reach = (i: number, a: number) => inner + i * (tread + 0.62 * Math.cos(a) ** 2);
  for (let i = 0; i < rows; i++) {
    const y = turf + rise * (i + 0.5);
    const tint = i % 5 === 0 ? aisle : seat;
    for (const side of [-1, 1]) {
      const x = mid + side * (inner + (i + 0.5) * tread);
      box(x, y, (bend - 143) / 2, tread, rise, bend + 143, tint);
      box(x, y + rise / 2, (bend - 143) / 2, tread - 0.08, 0.05, bend + 141, i % 4 === 0 ? aisle : 0xc5c3bc);
    }
    for (let j = 0; j < 28; j++) {
      const a = Math.PI * ((j + 0.5) / 28 - 0.5);
      const r = (reach(i, a) + reach(i + 1, a)) / 2;
      const depth = reach(i + 1, a) - reach(i, a);
      box(mid + r * Math.sin(a), y, bend + r * Math.cos(a), (r * Math.PI) / 28 + 0.12, rise, depth + 0.1, tint, a);
    }
  }
  // Upper tiers climb on to the glass of each club, as in the 2016 photographs.
  const upper = [
    { side: -1, from: inner + rows * tread, to: mid - 271.9, top: 16.4 },
    { side: 1, from: inner + rows * tread, to: 407.3 - mid, top: 20.4 },
  ];
  for (const { side, from, to, top: head } of upper) {
    const count = Math.round((to - from) / tread);
    const step = (to - from) / count,
      lift = (head - rim) / count;
    for (let i = 0; i < count; i++)
      box(
        mid + side * (from + (i + 0.5) * step),
        rim + (i + 0.5) * lift,
        -84,
        step,
        lift,
        100,
        i === 0 || i % 7 === 0 ? aisle : seat,
      );
    // Concrete cheeks close both ends of the bank.
    for (const end of [-134, -34])
      for (let i = 0; i < count; i++) {
        const y = rim + (i + 1) * lift;
        box(mid + side * (from + (i + 0.5) * step), (y + foundation) / 2, end, step + 0.02, y - foundation, 0.4, concrete);
      }
  }
  for (const side of [-1, 1])
    for (let i = 0; i < rows; i++) {
      const y = turf + (i + 1) * rise;
      box(mid + side * (inner + (i + 0.5) * tread), (y + foundation) / 2, -143, tread + 0.02, y - foundation, 0.4, concrete);
    }
  for (let i = 0; i < 8; i++) {
    const y = turf + 0.34 * (i + 1);
    const z = top - 2.1 - i * 0.95;
    box(mid, y, z, 46.2 - i * 0.4, 0.34, 0.9, i % 3 === 0 ? aisle : seat);
  }
  // The south concourse runs from the top row to the street wall.
  const plan = new Shape();
  const wall = folsomOutline.slice(0, 29);
  wall.forEach(([x, z], i) => (i ? plan.lineTo(x, -z) : plan.moveTo(x, -z)));
  for (let j = 0; j <= 28; j++) {
    const a = Math.PI * (0.5 - j / 28);
    const r = reach(rows, a) - 0.3;
    plan.lineTo(mid + r * Math.sin(a), -(bend + r * Math.cos(a)));
  }
  const concourse = new ExtrudeGeometry(plan, { bevelEnabled: false, depth: 0.3 });
  concourse.rotateX(-Math.PI / 2).translate(0, rim - 0.42, 0);
  const paving = new Mesh(concourse, new MeshStandardMaterial({ color: 0xbdb9b1, roughness: 0.9 }));
  paving.castShadow = paving.receiveShadow = true;
  group.add(paving);

  // Upper press and club levels. East club follows the 2016 glass band;
  // west club keeps masonry, tile and the exposed steel underside.
  const westClub = { x: 265.6, z: -84, w: 12.4, l: 90, h: 28.4 };
  const eastClub = { x: 424.5, z: -73, w: 34, l: 116, h: 31.2 };
  walls.push(
    new BoxGeometry(westClub.w, westClub.h - 9.2, westClub.l)
      .translate(westClub.x, (westClub.h + 9.2) / 2, westClub.z)
      .toNonIndexed(),
  );
  walls.push(
    new BoxGeometry(eastClub.w, eastClub.h - 10, eastClub.l)
      .translate(eastClub.x, (eastClub.h + 10) / 2, eastClub.z)
      .toNonIndexed(),
  );
  // West street facade from the 2006 photograph: brick panels, stone piers,
  // arched limestone entry, and steel under the club floor.
  const westFace = westClub.x - westClub.w / 2;
  brickWall(westClub.l - 1.2, westClub.h - 10.4, Math.PI / 2, westFace - 0.08, (westClub.h + 10.4) / 2, westClub.z);
  for (let z = westClub.z - westClub.l / 2 + 3; z < westClub.z + westClub.l / 2 - 2; z += 4.6) {
    box(westFace - 0.18, (westClub.h + 1.2) / 2, z, 0.72, westClub.h - 1.2, 0.78, 0xd8d0c2);
    box(westFace + 1.4, 4.6, z, 0.18, 9.1, 0.18, steel);
    box(westFace + 1.4, 9.15, z, 2.6, 0.16, 0.16, steel);
    for (const y of [13.4, 18.2, 23.0]) {
      box(westFace - 0.22, y, z + 1.5, 0.12, 2.15, 1.35, glass);
      box(westFace - 0.22, y, z + 3.05, 0.12, 2.15, 1.35, glass);
    }
  }
  box(westFace + 1.4, 9.28, westClub.z, 2.7, 0.18, westClub.l - 4, steel);
  box(westFace - 0.35, 6.4, westClub.z, 0.55, 12.6, 8.4, 0xd9cbb6);
  box(westFace - 0.55, 3.3, westClub.z, 0.28, 6.4, 2.3, 0x1a1c20);
  for (let k = 0; k < 14; k++) {
    const t = (Math.PI * (k + 0.5)) / 14;
    box(westFace - 0.58, 6.5 + Math.sin(t) * 1.15, westClub.z + Math.cos(t) * 1.15, 0.3, 0.28, 0.28, limestone);
  }
  const westGlass = westClub.x + westClub.w / 2;
  for (const y of [19.2, 25.2]) {
    box(westGlass + 0.1, y, westClub.z, 0.2, 4.2, westClub.l - 1.2, 0x1a2832);
    box(westGlass + 0.2, y - 2.2, westClub.z, 0.5, 0.3, westClub.l - 0.4, 0xeceae4);
    for (let i = 1; i < westClub.l - 1; i += 2.4)
      box(westGlass + 0.22, y, westClub.z - westClub.l / 2 + i, 0.08, 4.2, 0.08, steel);
  }
  box(westClub.x, westClub.h, westClub.z, westClub.w + 1.6, 0.28, westClub.l + 1.4, limestone);
  for (const side of [-1, 1]) {
    const half = westClub.w / 2 + 0.8;
    roofs.push(
      new BoxGeometry(half / Math.cos(0.42) + 0.08, 0.38, westClub.l + 1.6)
        .rotateZ(-side * 0.42)
        .translate(westClub.x + side * half * 0.5, westClub.h + half * Math.tan(0.42) * 0.5, westClub.z),
    );
  }
  for (const gz of [westClub.z - 28, westClub.z, westClub.z + 28]) {
    roofs.push(new BoxGeometry(7.4, 0.34, 9.2).rotateZ(-0.38).translate(westClub.x - 2.1, westClub.h + 2.15, gz));
    roofs.push(new BoxGeometry(7.4, 0.34, 9.2).rotateZ(0.38).translate(westClub.x + 2.1, westClub.h + 2.15, gz));
    box(westFace - 0.1, westClub.h + 1.5, gz, 0.22, 3.1, 8.6, 0xb08968);
  }

  const field = eastClub.x - eastClub.w / 2;
  for (const floor of [eastClub.h - 3.4, eastClub.h - 8.2]) {
    box(field - 0.12, floor, eastClub.z, 0.22, 4.35, eastClub.l - 0.7, 0x1a2832);
    box(field - 0.28, floor - 2.28, eastClub.z, 0.7, 0.32, eastClub.l - 0.2, 0xeceae4);
    box(field - 0.26, floor + 2.22, eastClub.z, 0.58, 0.18, eastClub.l - 0.25, 0xe4e1da);
    for (let i = 0.55; i < eastClub.l - 0.45; i += 1.42)
      box(field - 0.28, floor, eastClub.z - eastClub.l / 2 + i, 0.09, 4.38, 0.07, 0x1c1e22);
  }
  box(field - 0.18, eastClub.h - 0.85, eastClub.z, 0.38, 1.7, eastClub.l - 0.15, 0xeeebe4);
  box(eastClub.x, eastClub.h + 0.22, eastClub.z, eastClub.w + 2.1, 0.34, eastClub.l + 1.8, 0xe6e3dc);
  const street = eastClub.x + eastClub.w / 2;
  for (const floor of [eastClub.h - 3.4, eastClub.h - 8.2]) {
    box(street + 0.12, floor, eastClub.z, 0.22, 4.2, eastClub.l - 1.1, 0x1a2832);
    box(street + 0.24, floor - 2.22, eastClub.z, 0.48, 0.28, eastClub.l - 0.35, 0xeceae4);
    for (let i = 0.8; i < eastClub.l - 0.7; i += 1.55)
      box(street + 0.26, floor, eastClub.z - eastClub.l / 2 + i, 0.09, 4.22, 0.07, 0x1c1e22);
  }
  for (const gz of [eastClub.z - 27.5, eastClub.z, eastClub.z + 27.5]) {
    const wide = gz === eastClub.z ? 12.4 : 9.2;
    walls.push(
      new BoxGeometry(wide, 4.8, gz === eastClub.z ? 14.2 : 11.4)
        .translate(eastClub.x - 2.2, eastClub.h + 2.4, gz)
        .toNonIndexed(),
    );
    roofs.push(
      new BoxGeometry(wide * 0.56, 0.38, gz === eastClub.z ? 14.8 : 12)
        .rotateZ(-0.32)
        .translate(eastClub.x - 4.7, eastClub.h + 5.25, gz),
    );
    roofs.push(
      new BoxGeometry(wide * 0.56, 0.38, gz === eastClub.z ? 14.8 : 12)
        .rotateZ(0.32)
        .translate(eastClub.x + 0.1, eastClub.h + 5.25, gz),
    );
    box(eastClub.x - 2.2, eastClub.h + 4.7, gz, wide + 0.3, 0.22, gz === eastClub.z ? 14.4 : 11.6, limestone);
  }
  const clubName = new Mesh(new PlaneGeometry(28, 1.55), clubLegend());
  clubName.position.set(field - 0.42, eastClub.h - 0.85, eastClub.z);
  clubName.rotation.y = -Math.PI / 2;
  clubName.castShadow = clubName.receiveShadow = true;
  group.add(clubName);

  // Steelwork and curved back of the south scoreboard. Heights come from
  // the south photograph solve: board 13.1 m to 26.7 m above the wall base.
  const board = display();
  board.position.set(336, 19.44, 36.18);
  board.castShadow = board.receiveShadow = true;
  group.add(board);
  for (const { x, z } of struts) {
    box(x, 6.3, z + 0.15, 0.78, 12.6, 0.82, 0x121214);
    box(x, 11.4, z - 0.95, 0.92, 0.68, 3.55, 0x2a2a2c);
    box(x, 0.24, z + 0.15, 0.96, 0.66, 1.02, concrete);
    box(x, 12.7, z + 0.72, 0.7, 0.62, 1.62, 0x121214);
    box(x, 9.2, z - 0.62, 0.16, 5.6, 0.16, 0x3a3a3c);
  }
  for (let s = -19.6; s < 19.8; s += 1.15) {
    const z = 36.18 - 0.009 * s * s;
    box(336 + s, 12.55, z + 0.42, 1.22, 0.48, 0.55, 0x121214);
  }
  for (let s = -19.4; s < 19.6; s += 0.92) {
    const z = 36.18 - 0.009 * s * s;
    const a = Math.atan(0.018 * s);
    box(336 + s, 19.44, z - 1.22, 0.98, 13.7, 2.35, 0x3a3a3c, a);
    box(336 + s, 26.35, z - 0.12, 1.02, 0.7, 1.22, 0xe4e1da, a);
    box(336 + s, 26.08, z - 1.18, 1.04, 0.24, 2.62, 0xcfcbc4, a);
    box(336 + s, 12.62, z - 0.12, 1.02, 0.62, 1.28, 0x121214, a);
    box(336 + s, 12.36, z + 0.58, 1.04, 0.46, 0.46, 0x121214, a);
    box(336 + s, 11.72, z - 0.38, 0.98, 0.12, 2.48, 0x2f2f32, a);
    if (Math.abs(s) > 18.6) box(336 + s, 19.44, z - 0.35, 0.28, 13.9, 2.42, 0x2a2a2c, a);
  }
  for (let s = -18.6; s < 18.8; s += 1.15) {
    const z = 36.18 - 0.009 * s * s;
    box(336 + s, 11.42, z - 0.22, 0.07, 0.07, 2.22, 0x4a4a4c);
    box(336 + s, 15.6, z - 2.28, 0.07, 6.4, 0.07, 0x4a4a4c);
    box(336 + s, 22.4, z - 2.28, 0.07, 5.2, 0.07, 0x4a4a4c);
  }
  // Stadium floodlight banks and their horizontal catwalks.
  for (const [x, z] of [
    [277, -36],
    [278, -130],
    [396, -17],
    [401, -127],
  ]) {
    const side = x < 336 ? -1 : 1;
    box(x, 24, z, 0.42, 31, 0.42, steel);
    box(x, 39, z, 1, 2.8, 9, steel);
    box(x, 37.5, z, 2.3, 0.24, 10, steel);
    for (let row = -1; row <= 1; row++)
      for (let i = -5; i <= 5; i++) box(x - 0.55 * side, 39 + row * 0.8, z + i * 0.77, 0.21, 0.64, 0.63, 0xf3eac9);
  }

  for (const finish of ["sandstone", "tile"] as const) {
    const geometry = mergeGeometries(finish === "tile" ? roofs : walls);
    projectFinish(geometry, finish);
    const source = buildings.getObjectByName(finish === "tile" ? "terracotta-roofs" : "sandstone-walls") as Mesh;
    const mesh = new Mesh(geometry, source.material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const brickMesh = new Mesh(mergeGeometries(cladding), brickFinish());
  brickMesh.castShadow = brickMesh.receiveShadow = true;
  group.add(brickMesh);
  const details = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial({ roughness: 0.69 }), matrices.length);
  matrices.forEach((m, i) => {
    details.setMatrixAt(i, m);
    details.setColorAt(i, colors[i]);
  });
  details.castShadow = details.receiveShadow = true;
  group.add(details);
  return group;
}
