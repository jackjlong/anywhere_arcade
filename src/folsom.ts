import {
  BoxGeometry,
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
  const panel = new PlaneGeometry(38.4, 11.4, 32, 1);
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

export function createFolsom(ground: (x: number, z: number) => number, buildings: Group) {
  const group = new Group();
  group.name = "folsom-field";
  const level = ground(336, 35);
  group.position.y = level;
  const foundation = Math.min(...folsomRings[0].map(({ x, z }) => ground(x, z))) - level - 3;
  const walls = [];
  for (const ring of [folsomOutline, folsomNorth]) {
    const shape = new Shape();
    for (const [i, [x, z]] of ring.entries())
      if (i) shape.lineTo(x, -z);
      else shape.moveTo(x, -z);
    const shell = new ExtrudeGeometry(shape, { bevelEnabled: false, depth: 9 - foundation });
    shell.rotateX(-Math.PI / 2).translate(0, foundation, 0);
    // Taper the upper face toward the playing surface under the benches.
    if (ring === folsomOutline) {
      const p = shell.getAttribute("position");
      const lip = ring.slice(east + 1, west);
      for (let i = 0; i < p.count; i++)
        if (
          p.getY(i) > 0 &&
          lip.some(([x, z]) => Math.abs(x - p.getX(i)) < 0.001 && Math.abs(z - p.getZ(i)) < 0.001)
        )
          p.setY(i, 0.78);
      shell.computeVertexNormals();
    }
    walls.push(shell);
  }
  const matrices: Matrix4[] = [],
    colors: Color[] = [];
  const limestone = 0xc5af93,
    black = 0x232125,
    steel = 0x4f4b48,
    glass = 0x384752,
    copper = 0xcb9d52,
    concrete = 0xcfcbc4,
    brick = 0x8a5644,
    iron = 0x1b1b1e;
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
  // Individual bays follow the curved wall. Each gate lands at street grade
  // while its parapet and clerestory follow the common roof datum.
  folsomOutline.forEach(([x, z], i) => {
    if (i + 1 >= folsomOutline.length || (i >= east && i < west)) return;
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
    brickWall(
      span + 0.04,
      8.55 - base,
      a,
      X + v * 0.1 * outward,
      (8.55 + base) / 2,
      Z + u * 0.1 * outward,
    );
    const plinth = new BoxGeometry(span + 0.02, 1.58, 0.34);
    plinth.rotateY(a).translate(X + v * 0.2 * outward, base + 0.79, Z + u * 0.2 * outward);
    walls.push(plinth.toNonIndexed());
    const stone = [0xc4a07a, 0xb08968, 0xd2b08a, 0xa67c5c, 0xbc9474];
    for (let course = 0; course < 4; course++) {
      const y = base + 0.2 + course * 0.36;
      const shift = course % 2 ? 0.28 : 0;
      for (let s = -span / 2 + 0.22 + shift; s < span / 2 - 0.18; s += 0.7)
        bay(s, y, 0.24, 0.64, 0.32, 0.3, stone[(course + Math.round(s * 5) + i) % stone.length]);
    }
    bay(0, 8.47, 0.22, span + 0.06, 1.02, 0.32, 0xe4e1da);
    bay(0, 9, 0.22, span + 0.1, 0.18, 0.52, 0xeeebe4);
    bay(-span / 2, (9 + base) / 2 - 0.08, 0.26, 0.82, 9.55 - base, 0.74, 0xd8d4cc);
    bay(-span / 2, base + 0.3, 0.32, 0.98, 0.96, 0.88, 0xd4d0c8);
    bay(-span / 2, 8.28, 0.32, 0.92, 0.22, 0.84, 0xe8e4dc);
    bay(-span / 2, 8.98, 0.32, 0.9, 0.42, 0.88, 0xd8d4cc);
    bay(0, base + 4.62, 0.24, span + 0.04, 0.24, 0.3, 0xd8d4cc);
    if (south) {
      const fence = 1.72;
      for (let j = 0; j < span; j += 0.18)
        bay(j - span / 2, base + 1.12, fence, 0.038, 2.18, 0.038, iron);
      for (const y of [0.18, 1.12, 2.12]) bay(0, base + y, fence, span, 0.05, 0.05, iron);
    }
    const slot = gates.indexOf(i);
    const gate = slot >= 0;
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
      for (let j = -width * 0.36; j < width * 0.36; j += 0.16)
        bay(j, base + 1.72, 0.32, 0.042, 3.55, 0.05, steel);
      for (const y of [0.42, 2.55]) bay(0, base + y, 0.33, width * 0.74, 0.09, 0.07, steel);
      bay(0, base + 5.05, 0.34, width + 0.42, 0.64, 0.3, black);
      bay(0, base + 5.42, 0.48, width + 0.78, 0.14, 1.15, copper);
    }
    const count = Math.max(1, Math.floor(span / (south ? 3.55 : 3.2)));
    for (let j = 0; j < count; j++) {
      const s = span * ((j + 0.5) / count - 0.5);
      if (!gate) louvered(bay, s, base + 2.12, 0.74, 1.92);
      louvered(bay, s, 6.22, 0.72, 2.62);
    }
  });

  const signMap = new CanvasTexture(labels);
  signMap.colorSpace = SRGBColorSpace;
  signMap.anisotropy = 4;
  const signs = new Mesh(
    mergeGeometries(plaques),
    new MeshStandardMaterial({ map: signMap, roughness: 0.72 }),
  );
  signs.receiveShadow = true;
  group.add(signs);

  // Approximate the terrace section in 24 rising benches. Draw the south
  // curve as chords, leaving the north end open against the athletic center.
  const [[left, top], , [right, bottom]] = folsomPitch;
  const mid = (left + right) / 2;
  const turf = 1;
  box(mid, (turf + foundation) / 2 - 0.11, -84, 62, turf - foundation, 129, 0x3d6e42);
  box(mid, turf - 0.09, (top + bottom) / 2, right - left, 0.18, bottom - top, 0x467533);
  for (let i = 2; i <= 22; i++) {
    const z = top + ((bottom - top) * i) / 24;
    box(mid, turf + 0.024, z, right - left, 0.05, 0.129, 0xf4eed6);
  }
  for (const side of [-1, 1]) {
    box(
      mid + (side * (right - left)) / 2,
      turf + 0.024,
      (top + bottom) / 2,
      0.21,
      0.05,
      bottom - top,
      0xf4eed6,
    );
    const z = (side < 0 ? top : bottom) + side * 1.6;
    box(mid, turf + 1.55, z, 0.18, 3.1, 0.18, 0xf6ce31);
    box(mid, turf + 3.1, z, 5.65, 0.14, 0.14, 0xf6ce31);
    for (const post of [-2.8, 2.8]) box(mid + post, turf + 6.2, z, 0.12, 6.22, 0.12, 0xf6ce31);
  }
  for (let i = 0; i < 24; i++) {
    const y = turf + 0.38 * (i + 1),
      r = 31.12 + i * 1.23;
    const tint = i % 5 === 0 ? 0x8f8b84 : 0xb7b3ab;
    for (const side of [-1, 1]) box(mid + side * r, y, -94, 1.3, 0.41, 108, tint);
    for (let j = 0; j < 24; j++) {
      const a = Math.PI * ((j + 0.5) / 24 - 0.5);
      box(mid + r * Math.sin(a), y, -40 + (r - 11) * Math.cos(a), r * 0.137, 0.4, 1.76, tint, a);
    }
  }
  const seat = 0x9a9892,
    aisle = 0x6f6d68;
  for (let i = 0; i < 24; i++) {
    const y = turf + 0.4 * (i + 1),
      r = 31.2 + i * 1.22;
    const tint = i % 4 === 0 ? aisle : seat;
    for (const side of [-1, 1]) box(mid + side * r, y + 0.08, -94, 1.18, 0.12, 107, tint);
    for (let j = 0; j < 24; j++) {
      const a = Math.PI * ((j + 0.5) / 24 - 0.5);
      box(mid + r * Math.sin(a), y + 0.08, -40 + (r - 11) * Math.cos(a), r * 0.13, 0.12, 1.62, tint, a);
    }
  }
  for (let i = 0; i < 6; i++) {
    const y = turf + 0.36 * (i + 1);
    const z = top - 2.3 - i * 1.02;
    box(mid, y, z, 46.2 - i * 0.4, 0.38, 0.98, i % 3 === 0 ? aisle : seat);
    box(mid, y + 0.08, z, 45.9 - i * 0.4, 0.11, 0.9, i % 3 === 0 ? 0x7a7872 : 0xb0aea8);
  }
  box(mid, turf + 9.55, -40.2, 58, 0.42, 0.55, 0x1c1c1f);
  box(mid, turf + 9.82, -40.2, 57.4, 0.16, 0.18, 0x2a2928);
  // Upper press and club levels. East club follows the 2016 glass band;
  // west club keeps masonry, tile and the exposed steel underside.
  const roofs = [];
  for (const [x, z, width, length, height] of [
    [279, -83, 15.8, 85, 33],
    [421, -73, 35, 116, 39],
    [387, -147, 27, 34, 26],
    [336, -159, 45, 19, 17],
  ]) {
    const eastClub = x === 421;
    if (x === 336 && z === -159) {
      box(x, 14.6, z + 9.7, 18.5, 8.4, 0.28, 0x141416);
      box(x, 19.05, z + 9.85, 19.2, 0.28, 0.42, limestone);
    }
    walls.push(new BoxGeometry(width, height - 8, length).translate(x, (height + 8) / 2, z).toNonIndexed());
    if (eastClub) {
      const field = x - width / 2;
      for (const floor of [height - 3.55, height - 8.45]) {
        box(field - 0.12, floor, z, 0.22, 4.55, length - 0.7, 0x1a2832);
        box(field - 0.28, floor - 2.38, z, 0.7, 0.32, length - 0.2, 0xeceae4);
        box(field - 0.26, floor + 2.32, z, 0.58, 0.18, length - 0.25, 0xe4e1da);
        for (let i = 0.55; i < length - 0.45; i += 1.42)
          box(field - 0.28, floor, z - length / 2 + i, 0.09, 4.58, 0.07, 0x1c1e22);
      }
      box(field - 0.18, height - 0.95, z, 0.38, 1.85, length - 0.15, 0xeeebe4);
      box(x, height + 0.28, z, width + 2.1, 0.34, length + 1.8, 0xe6e3dc);
      box(x, height - 0.22, z, width + 0.7, 0.22, length + 0.7, 0xd4d1ca);
      box(field - 0.72, height - 0.48, z, 1.45, 0.2, length + 1.05, 0xdcd9d2);
      const street = x + width / 2;
      for (const floor of [height - 3.55, height - 8.45]) {
        box(street + 0.12, floor, z, 0.22, 4.4, length - 1.1, 0x1a2832);
        box(street + 0.24, floor - 2.32, z, 0.48, 0.28, length - 0.35, 0xeceae4);
        for (let i = 0.8; i < length - 0.7; i += 1.55)
          box(street + 0.26, floor, z - length / 2 + i, 0.09, 4.42, 0.07, 0x1c1e22);
      }
      for (const gz of [z - 27.5, z, z + 27.5]) {
        const wide = gz === z ? 12.4 : 9.2;
        walls.push(new BoxGeometry(wide, 4.8, gz === z ? 14.2 : 11.4).translate(x - 2.2, height + 2.4, gz).toNonIndexed());
        roofs.push(
          new BoxGeometry(wide * 0.56, 0.38, gz === z ? 14.8 : 12)
            .rotateZ(-0.32)
            .translate(x - 4.7, height + 5.25, gz),
        );
        roofs.push(
          new BoxGeometry(wide * 0.56, 0.38, gz === z ? 14.8 : 12)
            .rotateZ(0.32)
            .translate(x + 0.1, height + 5.25, gz),
        );
        box(x - 2.2, height + 4.7, gz, wide + 0.3, 0.22, gz === z ? 14.4 : 11.6, limestone);
      }
    } else {
      for (let floor = height - 3; floor > 10; floor -= 4.8) {
        for (const side of [-1, 1]) {
          const edge = x + side * (width / 2);
          box(edge, floor, z, 0.32, 2.98, length - 1, glass);
          box(edge, floor - 1.62, z, 0.78, 0.26, length, limestone);
          for (let i = 1; i < length - 1; i += 2.4)
            box(edge + side * 0.17, floor, z - length / 2 + i, 0.16, 3, 0.117, steel);
          box(x, floor, z + (side * length) / 2, width * 0.83, 2.72, 0.31, glass);
          for (let i = -width * 0.4; i < width * 0.41; i += 2.34)
            box(x + i, floor, z + side * (length / 2 + 0.16), 0.14, 2.79, 0.13, steel);
        }
      }
      if (x === 279) {
        const field = x + width / 2;
        for (let i = -length / 2 + 2; i < length / 2 - 1; i += 3.4) {
          box(field + 0.55, 9.4, z + i, 0.16, 10.6, 0.16, steel);
          box(field + 0.55, 14.55, z + i, 1.3, 0.14, 0.14, steel);
        }
        box(field + 0.55, 14.7, z, 1.35, 0.16, length - 2, steel);
      }
      box(x, height, z, width + 2, 0.32, length + 2, limestone);
      for (const side of [-1, 1]) {
        const half = width / 2 + 1;
        roofs.push(
          new BoxGeometry(half / Math.cos(0.27) + 0.08, 0.41, length + 2)
            .rotateZ(-side * 0.27)
            .translate(x + side * half * 0.5, height + half * Math.tan(0.27) * 0.5, z),
        );
        // Infill the triangular gables beneath the ends of the two roof planes.
        for (let j = 0; j < 12; j++)
          box(
            x,
            height + (j + 0.5) * half * 0.023,
            z + side * (length / 2 - 0.06),
            width * (1 - j / 12),
            half * 0.024,
            0.12,
            0xa07556,
          );
      }
    }
  }
  const legend = new Mesh(new PlaneGeometry(28, 1.55), clubLegend());
  legend.position.set(402.95, 37.95, -73);
  legend.rotation.y = -Math.PI / 2;
  legend.castShadow = legend.receiveShadow = true;
  group.add(legend);

  // Steelwork and curved back of the south scoreboard.
  const board = display();
  board.position.set(336, 17.55, 36.18);
  board.castShadow = board.receiveShadow = true;
  group.add(board);
  for (const { x, z } of struts) {
    box(x, 5.55, z + 0.15, 0.78, 12.9, 0.82, 0x121214);
    box(x, 10.35, z - 0.95, 0.92, 0.68, 3.55, 0x2a2a2c);
    box(x, 0.24, z + 0.15, 0.96, 0.66, 1.02, concrete);
    box(x, 11.82, z + 0.72, 0.7, 0.62, 1.62, 0x121214);
    box(x, 8.55, z - 0.62, 0.16, 5.6, 0.16, 0x3a3a3c);
  }
  for (let s = -19.6; s < 19.8; s += 1.15) {
    const z = 36.18 - 0.009 * s * s;
    box(336 + s, 11.62, z + 0.42, 1.22, 0.48, 0.55, 0x121214);
  }
  for (let s = -19.4; s < 19.6; s += 0.92) {
    const z = 36.18 - 0.009 * s * s;
    const a = Math.atan(0.018 * s);
    box(336 + s, 17.55, z - 1.22, 0.98, 11.55, 2.35, 0x3a3a3c, a);
    box(336 + s, 23.48, z - 0.12, 1.02, 0.7, 1.22, 0xe4e1da, a);
    box(336 + s, 23.22, z - 1.18, 1.04, 0.24, 2.62, 0xcfcbc4, a);
    box(336 + s, 11.68, z - 0.12, 1.02, 0.62, 1.28, 0x121214, a);
    box(336 + s, 11.42, z + 0.58, 1.04, 0.46, 0.46, 0x121214, a);
    box(336 + s, 10.78, z - 0.38, 0.98, 0.12, 2.48, 0x2f2f32, a);
    if (Math.abs(s) > 18.6) box(336 + s, 17.55, z - 0.35, 0.28, 11.8, 2.42, 0x2a2a2c, a);
  }
  for (let s = -18.6; s < 18.8; s += 1.15) {
    const z = 36.18 - 0.009 * s * s;
    box(336 + s, 10.48, z - 0.22, 0.07, 0.07, 2.22, 0x4a4a4c);
    box(336 + s, 14.2, z - 2.28, 0.07, 6.4, 0.07, 0x4a4a4c);
    box(336 + s, 20.6, z - 2.28, 0.07, 5.2, 0.07, 0x4a4a4c);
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
      for (let i = -5; i <= 5; i++)
        box(x - 0.55 * side, 39 + row * 0.8, z + i * 0.77, 0.21, 0.64, 0.63, 0xf3eac9);
  }

  for (const finish of ["sandstone", "tile"] as const) {
    const geometry = mergeGeometries(finish === "tile" ? roofs : walls);
    projectFinish(geometry, finish);
    const source = buildings.getObjectByName(
      finish === "tile" ? "terracotta-roofs" : "sandstone-walls",
    ) as Mesh;
    const mesh = new Mesh(geometry, source.material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const brickMesh = new Mesh(mergeGeometries(cladding), brickFinish());
  brickMesh.castShadow = brickMesh.receiveShadow = true;
  group.add(brickMesh);
  const details = new InstancedMesh(
    new BoxGeometry(),
    new MeshStandardMaterial({ roughness: 0.69 }),
    matrices.length,
  );
  matrices.forEach((m, i) => {
    details.setMatrixAt(i, m);
    details.setColorAt(i, colors[i]);
  });
  details.castShadow = details.receiveShadow = true;
  group.add(details);
  return group;
}
