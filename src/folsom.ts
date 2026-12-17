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

// Original graphics for the paired street displays, based on the proportions
// of the Daktronics installation. No photos, sponsor ads or team artwork.
function display() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 768;
  const g = canvas.getContext("2d")!;
  const gold = "#f7c666",
    black = "#151519";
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
  rect(0, 0, 2048, 768, "#868483");
  rect(700, 0, 648, 768, "#dbd9d4");
  rect(0, 0, 2048, 140, "#e5e3df");
  for (let x = 0; x < 2048; x += 15) rect(x, 0, 2, 768, "#18162427");
  rect(0, 130, 2048, 10, "#757477");
  for (const x of [680, 1348]) rect(x, 140, 20, 628, black);
  rect(0, 698, 2048, 70, black);
  type("COLORADO BUFFALOES", 1027, 78, 936, 116, "#a8a49e");
  type("COLORADO BUFFALOES", 1024, 71, 936, 116, black);
  type("FOLSOM FIELD", 1024, 737, 354, 58, gold);
  g.beginPath();
  g.arc(1024, 416, 226, 0, 2 * Math.PI);
  g.fillStyle = black;
  g.fill();
  g.strokeStyle = gold;
  g.lineWidth = 14;
  g.stroke();
  type("CU", 1017, 425, 324, 241, gold);
  for (const x of [340, 1708]) {
    rect(x - 275, 270, 550, 293, black);
    for (let row = 0; row < 3; row++) {
      g.beginPath();
      g.moveTo(x - 263, 551);
      for (let i = 0; i < 19; i++)
        g.lineTo(x - 263 + i * 29.2, 390 + 46 * row + 43 * Math.sin(x + i * 1.75 + row));
      g.lineTo(x + 263, 551);
      g.fillStyle = ["#d6ae63", "#9e7338", "#493c34"][row];
      g.fill();
    }
    type("WELCOME TO", x, 315, 257, 44, "#f7deb1");
    type("FOLSOM FIELD", x, 452, 454, 99, "#fff");
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const panel = new PlaneGeometry(36, 13.5, 30, 1);
  const p = panel.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setZ(i, -0.009 * p.getX(i) ** 2);
  panel.computeVertexNormals();
  return new Mesh(panel, new MeshStandardMaterial({ map, roughness: 0.77 }));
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
    copper = 0xcb9d52;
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
  const panes: Matrix4[] = [];
  // Individual bays follow the curved wall. Each gate lands at street grade
  // while its parapet and clerestory follow the common roof datum.
  folsomOutline.forEach(([x, z], i) => {
    if (i >= east || (i >= 29 && i <= 38)) return;
    const [bx, bz] = folsomOutline[i + 1];
    const span = Math.hypot(bx - x, bz - z);
    if (span < 1.4) return;
    const a = Math.atan2(z - bz, bx - x);
    const u = Math.cos(a),
      v = Math.sin(a);
    const X = (x + bx) / 2,
      Z = (z + bz) / 2;
    const bay = (s: number, y: number, offset: number, w: number, h: number, d: number, tint: number) =>
      box(X + u * s + v * offset, y, Z - v * s + u * offset, w, h, d, tint, a);
    const base = ground(X, Z) - level;
    bay(0, 8.47, 0.02, span + 0.06, 1.02, 0.25, limestone);
    bay(0, 9, 0.02, span + 0.1, 0.17, 0.46, 0xdfd2be);
    bay(-span / 2, (9 + base) / 2 - 0.4, 0.02, 0.55, 10 - base, 0.52, limestone);
    bay(-span / 2, base + 0.18, 0.02, 0.72, 0.78, 0.61, limestone);
    bay(-span / 2, 8.92, 0.02, 0.68, 0.38, 0.65, limestone);
    const slot = gates.indexOf(i);
    const gate = slot >= 0;
    if (gate) {
      const width = span - 1.22;
      const plaque = new PlaneGeometry(Math.min(2.6, width), 0.61)
        .rotateY(a)
        .translate(X + v * 0.31, base + 3.8, Z + u * 0.31);
      const uv = plaque.getAttribute("uv");
      for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (slot + 1 - uv.getY(j)) / gates.length);
      ctx.fillText("GATE  " + (slot + 1), 256, 128 * slot + 67);
      plaques.push(plaque);
      for (const side of [-1, 1]) {
        bay(side * width * 0.39, base + 3.8, 0.32, 0.64, 0.026, 0.048, copper);
        bay(side * width * 0.5, base + 2.76, 0.27, 0.23, 0.5, 0.17, black);
        bay(side * width * 0.5, base + 2.76, 0.36, 0.16, 0.36, 0.046, 0xf2d39b);
      }
      bay(0, base + 1.6, 0.052, width, 3.95, 0.09, black);
      for (let j = -width / 2; j < width / 2; j += 0.175)
        bay(j, base + 1.65, 0.128, 0.046, 3.77, 0.058, steel);
      for (const y of [0.44, 2.88]) bay(0, base + y, 0.143, width, 0.095, 0.074, steel);
      for (const side of [-1, 1]) bay((side * width) / 2, base + 1.7, 0.12, 0.18, 4.02, 0.25, limestone);
      bay(0, base + 3.8, 0.152, width + 0.36, 0.67, 0.28, black);
      bay(0, base + 4.2, 0.33, width + 0.68, 0.16, 1.2, copper);
    }
    const count = Math.max(1, Math.floor(span / 2.8));
    for (let j = 0; j < count; j++) {
      const s = span * ((j + 0.5) / count - 0.5);
      for (let y = 6.08; y > base + 1.48; y -= 3.92) {
        if (gate && y < base + 5.55) break;
        bay(s, y, 0.041, 1.04, 2.1, 0.071, black);
        panes.push(
          new Matrix4()
            .makeRotationY(a + Math.PI)
            .scale(new Vector3(0.95, 2, 1))
            .setPosition(X + u * s + v * 0.09, y, Z - v * s + u * 0.09),
        );
        bay(s, y + 1.086, 0.054, 1.19, 0.126, 0.24, 0xa08064);
        bay(s, y - 1.1, 0.09, 1.26, 0.17, 0.31, limestone);
      }
    }
  });

  const sash = buildings.getObjectByName("window-bays") as Mesh;
  const windows = new InstancedMesh(sash.geometry, sash.material, panes.length);
  panes.forEach((m, i) => {
    windows.setMatrixAt(i, m);
    windows.setColorAt(
      i,
      new Color(i % 11 === 0 ? 0xe7bd98 : 0xc8d2e2).multiplyScalar(0.7 + 0.32 * Math.sin(i * 12.7)),
    );
  });
  windows.receiveShadow = true;
  const signMap = new CanvasTexture(labels);
  signMap.colorSpace = SRGBColorSpace;
  signMap.anisotropy = 4;
  const signs = new Mesh(
    mergeGeometries(plaques),
    new MeshStandardMaterial({ map: signMap, roughness: 0.72 }),
  );
  signs.receiveShadow = true;
  group.add(signs, windows);

  // Approximate the terrace section in 24 rising benches. Draw the south
  // curve as chords, leaving the north end open against the athletic center.
  const [[left, top], , [right, bottom]] = folsomPitch;
  const mid = (left + right) / 2;
  const turf = 1;
  box(mid, (turf + foundation) / 2 - 0.11, -84, 62, turf - foundation, 129, 0x3d6e42);
  box(mid, turf - 0.09, (top + bottom) / 2, right - left, 0.18, bottom - top, 0x467533);
  for (let i = 0; i <= 24; i++) {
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
    const tint = i % 5 === 0 ? 0xa8957c : 0xcabca6;
    for (const side of [-1, 1]) box(mid + side * r, y, -94, 1.3, 0.41, 108, tint);
    for (let j = 0; j < 24; j++) {
      const a = Math.PI * ((j + 0.5) / 24 - 0.5);
      box(mid + r * Math.sin(a), y, -40 + (r - 11) * Math.cos(a), r * 0.137, 0.4, 1.76, tint, a);
    }
  }
  // Upper press and club levels, glazed galleries and deep tile eaves.
  const roofs = [];
  for (const [x, z, width, length, height] of [
    [279, -83, 15.8, 85, 33],
    [421, -73, 35, 116, 39],
    [387, -147, 27, 34, 26],
    [336, -159, 45, 19, 17],
  ]) {
    walls.push(new BoxGeometry(width, height - 8, length).translate(x, (height + 8) / 2, z).toNonIndexed());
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

  // Steelwork and curved back of the south scoreboard.
  const board = display();
  board.position.set(336, 17.35, 35.9);
  board.castShadow = board.receiveShadow = true;
  group.add(board);
  for (const { x, z } of struts) {
    box(x, 5, z, 0.64, 11.5, 0.67, black);
    box(x, 9.75, z - 1, 0.8, 0.71, 3, steel);
    box(x, 0.22, z, 0.68, 0.62, 0.72, limestone);
  }
  for (let s = -17.5; s < 18; s++) {
    const z = 35.9 - 0.009 * s * s;
    const a = Math.atan(0.018 * s);
    box(336 + s, 17.34, z - 1.26, 1.13, 13.45, 2.29, steel, a);
    box(336 + s, 24.13, z - 1.25, 1.14, 0.18, 2.72, limestone, a);
    box(336 + s, 10.58, z - 1.25, 1.14, 0.18, 2.72, black, a);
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
