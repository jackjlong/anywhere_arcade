import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  TorusGeometry,
  CatmullRomCurve3,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { coreBuildings } from "./worlds/boulder/main-campus/core/buildings.ts";
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type Grade = (x: number, z: number) => number;
type Point = [number, number];

// © OpenStreetMap contributors, ODbL. The private deck extends to the Rec
// walls. The bronze is centered on artwork node 593993851 in the stadium plaza.
const deck: Point[] = [
  [58, -149.81],
  [87.09, -149.81],
  [87.09, -111],
  [66, -111],
  [58, -119],
];
const bx = 263.85,
  bz = 21.49;
export const northRings = [
  deck.map(([x, z]) => ({ x, z })),
  [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ].map(([i, j]) => ({ x: bx + i * 2.1, z: bz + j * 1.45 })),
];

function slab(points: Point[], bottom: number, top: number) {
  const shape = new Shape();
  points.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  return new ExtrudeGeometry(shape, { depth: top - bottom, bevelEnabled: false })
    .rotateX(-Math.PI / 2)
    .translate(0, bottom, 0);
}

// Independent model of a resting bison. Sculpt the shoulder higher than the
// rump, with the head turned slightly toward the main pedestrian approach.
function bison(y: number) {
  const forms: BufferGeometry[] = [];
  function mass(x: number, h: number, z: number, w: number, r: number, d: number, tilt = 0) {
    forms.push(new SphereGeometry(1, 12, 9).scale(w, r, d).rotateZ(tilt).translate(x, h, z));
  }
  mass(-0.26, 0.56, 0, 1.31, 0.57, 0.53, 0.06);
  mass(-0.92, 0.5, 0.04, 0.68, 0.5, 0.54);
  mass(0.41, 0.82, 0, 0.74, 0.87, 0.58, 0.14);
  mass(0.91, 0.87, 0.04, 0.56, 0.64, 0.51);
  mass(1.23, 0.85, 0.14, 0.42, 0.49, 0.41, -0.45);
  mass(1.45, 0.64, 0.25, 0.27, 0.36, 0.28, 0.58);
  mass(1.61, 0.49, 0.33, 0.19, 0.15, 0.23);
  mass(1.23, 0.48, 0.18, 0.18, 0.33, 0.16, 0.18);
  for (const s of [-1, 1]) {
    mass(-0.98, 0.23, s * 0.41, 0.46, 0.23, 0.23, -0.24);
    mass(-0.59, 0.13, s * 0.47, 0.46, 0.12, 0.145);
    mass(0.33, 0.27, s * 0.44, 0.45, 0.26, 0.2);
    mass(0.79, 0.13, s * 0.42, 0.39, 0.14, 0.15);
    mass(1.45 - 0.11 * s, 0.91, 0.15 + s * 0.28, 0.052, 0.046, 0.043);
    mass(1.72 - 0.035 * s, 0.54, 0.33 + s * 0.135, 0.05, 0.025, 0.034);
    // Sweep overlapping locks down the shoulder and under the beard.
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = 0.12 + t * 0.97;
      const tuft = new ConeGeometry(0.138, 0.72 + 0.21 * Math.sin(i * 1.7), 6);
      tuft
        .rotateX(Math.PI - s * 0.34)
        .rotateZ(-0.27)
        .translate(x, 0.81 + 0.16 * Math.cos(i * 0.8), s * (0.52 - 0.09 * t));
      forms.push(tuft);
    }
    mass(0.96, 0.98, 0.08 + s * 0.46, 0.16, 0.08, 0.12, 0.34);
    const curve = new CatmullRomCurve3(
      [
        [0.32, 1.11],
        [0.52, 1.17],
        [0.61, 1.32],
        [0.56, 1.46],
      ].map(([d, h]) => new Vector3(1.13 - 0.15 * s, h, 0.1 + s * d)),
    );
    const horn = new TubeGeometry(curve, 8, 0.095, 8, false);
    const p = horn.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / 9) / 8;
      const v = new Vector3().fromBufferAttribute(p, i).lerp(curve.getPointAt(t), t * t);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    horn.computeVertexNormals();
    forms.push(horn);
  }
  const geometry = mergeGeometries(forms).rotateY(-0.52).translate(bx, y, bz);
  const bronze = new Mesh(
    geometry,
    new MeshStandardMaterial({ color: 0x413c38, metalness: 0.66, roughness: 0.42 }),
  );
  bronze.name = "plaza-bison";
  bronze.castShadow = bronze.receiveShadow = true;
  return bronze;
}

// The arch transoms and straight windows use the same atlas. The narrow
// dark shadow line gives the glass a reveal without recessing the collision wall.
function glazing() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  const faces: PlaneGeometry[] = [];
  function face(slot: number, x: number, y: number, z: number, w: number, h: number, a = 0) {
    const panel = new PlaneGeometry(w, h).rotateY(a).translate(x, y, z);
    const uv = panel.getAttribute("uv");
    const rows = slot < 2 ? 2 : 8;
    for (let i = 0; i < 4; i++) {
      const u = 0.006 + 0.988 * uv.getX(i),
        v = 0.006 + 0.988 * (1 - uv.getY(i));
      uv.setXY(i, slot < 2 ? (slot + u) * 0.5 : u, 1 - (slot < 2 ? 0 : 0.5 + (slot - 2) / 8) - v / rows);
    }
    faces.push(panel);
  }
  for (const arch of [0, 1]) {
    c.save();
    c.translate(512 * arch, 0);
    c.beginPath();
    c.moveTo(5, 508);
    c.lineTo(5, 119);
    if (arch) c.ellipse(256, 119, 251, 114, 0, Math.PI, 2 * Math.PI);
    else c.lineTo(5, 5);
    c.lineTo(507, arch ? 119 : 5);
    c.lineTo(507, 508);
    c.closePath();
    c.fillStyle = "#24232a";
    c.fill();
    c.clip();
    const sky = c.createLinearGradient(0, 0, 128, 515);
    sky.addColorStop(0, "#394553");
    sky.addColorStop(0.25, "#8193a0");
    sky.addColorStop(0.66, "#43575f");
    sky.addColorStop(0.68, "#334043");
    sky.addColorStop(1, "#222328");
    c.fillStyle = sky;
    c.fillRect(12, 10, 488, 490);
    c.fillStyle = arch ? "#14171db8" : "#17232844";
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = "#212122";
    const cols = arch ? 6 : 3;
    for (let i = 1; i < cols; i++) c.fillRect((512 * i) / cols - 4, 0, 8, 512);
    for (let j = 1; j < (arch ? 9 : 3); j++) c.fillRect(0, (512 * j) / (arch ? 9 : 3) - 2, 512, 4);
    c.restore();
  }
  function lettering(i: number, label: string, bg: string, ink: string) {
    c.save();
    c.translate(512, 576 + i * 128);
    c.fillStyle = bg;
    c.fillRect(-512, -64, 1024, 128);
    c.fillStyle = ink;
    c.font = "bold 82px Georgia, serif";
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.scale(936 / c.measureText(label).width, 1);
    c.fillText(label, 0, 3);
    c.restore();
  }
  lettering(0, "STUDENT  RECREATION  CENTER", "#e0c9af", "#3b302b");
  lettering(1, "BALCH   FIELDHOUSE", "#242427", "#fff1d2");
  lettering(2, "CU", "#23242a", "#ecbd70");
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return {
    face,
    build() {
      const mesh = new Mesh(
        mergeGeometries(faces),
        new MeshStandardMaterial({ map, roughness: 0.34, metalness: 0.17, alphaTest: 0.48 }),
      );
      mesh.receiveShadow = true;
      return mesh;
    },
  };
}

export function createNorth(grade: Grade, buildings: Group) {
  const group = new Group();
  group.name = "north-athletics";
  const walls: BufferGeometry[] = [],
    roofs: BufferGeometry[] = [];
  const panes = glazing();
  const matrices: Matrix4[] = [],
    colors: Color[] = [];
  const stone = 0xd4bda4,
    metal = 0x262628,
    bronze = 0x615246;
  function box(x: number, y: number, z: number, w: number, h: number, d: number, tint: number, a = 0) {
    matrices.push(
      new Matrix4()
        .makeRotationY(a)
        .scale(new Vector3(w, h, d))
        .setPosition(x, y, z),
    );
    colors.push(new Color(tint));
  }
  function block(x: number, y: number, z: number, w: number, h: number, d: number) {
    walls.push(new BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed());
  }
  function shell(name: string, top: number) {
    const ring = coreBuildings.find((b) => b.name === name)!.ring;
    walls.push(slab(ring, Math.min(...ring.map(([x, z]) => grade(x, z))) - 2, top));
  }
  // A truncated hip roof over the low sport halls with a broad flat center.
  function hip(x1: number, x2: number, z1: number, z2: number, y: number, rise: number, inset: number) {
    const roof = new BoxGeometry(x2 - x1, rise, z2 - z1);
    const p = roof.getAttribute("position");
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0) {
        p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * inset);
        p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * inset);
      }
    roof.computeVertexNormals();
    roofs.push(roof.translate((x1 + x2) / 2, y + rise * 0.5, (z1 + z2) / 2).toNonIndexed());
    box((x1 + x2) / 2, y - 0.09, (z1 + z2) / 2, x2 - x1, 0.2, z2 - z1, bronze);
  }
  function doors(x: number, base: number, z: number, width: number, count: number, h: number) {
    const step = width / count;
    box(x, base + h / 2 - 0.15, z, width + 0.14, h + 0.36, 0.09, metal);
    for (let i = 0; i < count; i++) {
      const center = x + (i - (count - 1) / 2) * step;
      panes.face(0, center, base + h / 2, z + 0.054, step - 0.06, h - 0.12);
      box(center, base + 0.96, z + 0.08, step - 0.05, 0.1, 0.07, metal);
      box(center + (i % 2 ? -1 : 1) * step * 0.34, base + 1.09, z + 0.12, 0.042, 0.44, 0.055, stone);
    }
  }

  const rec = grade(108.39, -98.19);
  // Entrance proportions from CU's fall 2021 photo. OSM parts 1352396537,
  // 1352396538 and 1352405862–66 locate the projecting arch and five bays.
  shell("CU Student Recreation Center", rec + 4);
  block(100.54, rec + 4.32, -100, 26.9, 1.05, 3.62);
  block(106.7, rec + 4.69, -100.05, 7.6, 1.56, 3.82);
  for (const [x, w] of [
    [94.99, 15.79],
    [112.31, 3.56],
  ])
    box(x, rec + 4.86, -100, w, 0.11, 3.83, stone);
  box(106.7, rec + 5.49, -100.05, 7.85, 0.13, 4.06, stone);
  for (const x of [88.93, 91.96, 95, 98.02, 101.03, 112.26]) {
    const base = grade(x, -98.19);
    box(x, base + 1.49, -98.18, 2.31, 3.3, 0.07, metal);
    panes.face(0, x, base + 1.66, -98.131, 2.14, 2.84);
    box(x, base + 0.14, -98.14, 2.28, 0.29, 0.21, stone);
    box(x, base + 3.14, -98.16, 2.45, 0.18, 0.2, bronze);
  }
  // Close the entry at the mapped facade. Shaped limestone spandrel above.
  doors(106.8, rec, -98.15, 4.54, 4, 2.46);
  panes.face(0, 106.8, rec + 3.11, -98.08, 4.68, 1.38);
  const lintel = new Shape();
  lintel.moveTo(-2.42, 3.15);
  lintel.quadraticCurveTo(0, 4.15, 2.42, 3.15);
  lintel.lineTo(2.42, 4.23);
  lintel.lineTo(-2.42, 4.23);
  lintel.closePath();
  const arch = new ExtrudeGeometry(lintel, { depth: 0.14, bevelEnabled: false }).translate(
    106.8,
    rec,
    -98.05,
  );
  panes.face(2, 106.8, rec + 4.46, -98.06, 4.92, 0.48);
  for (const s of [-1, 1]) {
    box(106.8 + s * 2.45, rec + 1.55, -98.12, 0.19, 3.24, 0.32, stone);
    box(106.8 + s * 2.99, rec + 2.16, -98.06, 0.23, 1.35, 0.2, metal);
    box(106.8 + s * 2.99, rec + 2.16, -97.95, 0.13, 1.16, 0.04, 0xffedd3);
  }
  // Layer the roof blocks within the original footprint. Heights and eaves
  // estimated from OSM roof parts and street-level proportions.
  block(99.78, rec + 6.6, -123.07, 25.34, 6.8, 42.52);
  hip(86.7, 112.87, -144.74, -101.4, rec + 10, 3, 4.4);
  for (const x of [88.94, 92.86, 96.78, 100.7, 106.7]) {
    const w = x === 106.7 ? 3.38 : 1.47;
    box(x, rec + 7.29, -101.79, w + 0.28, 2.73, 0.18, stone);
    panes.face(0, x, rec + 7.29, -101.68, w, 2.48);
    box(x, rec + 8.74, -101.74, w + 0.63, 0.21, 0.31, stone);
  }
  block(84.18, rec + 4.5, -167.4, 52.36, 1.47, 34.98);
  hip(57.6, 110.6, -185.24, -149.45, rec + 5.1, 2.3, 4.4);
  block(155.99, rec + 5.82, -177.79, 48.85, 4.36, 77.15);
  block(120.98, rec + 5.8, -177.83, 21.06, 4.4, 77.12);
  block(183.46, rec + 5.8, -191.23, 6.02, 4.4, 50.32);
  block(114.23, rec + 6.12, -121, 3.72, 5.13, 29.5);
  box(114.23, rec + 8.7, -121, 3.78, 0.2, 29.7, stone);
  for (const x of [87.47, 90.44, 93.5, 96.51, 99.52, 102.53, 110.86, 113.65]) {
    const base = grade(x, -98.19);
    block(x, (base + rec + 3.4) / 2, -98.12, 0.69, rec + 3.4 - base, 0.23);
    box(x, base + 0.08, -98.09, 0.78, 0.52, 0.26, stone);
  }

  hip(120, 186.72, -216.7, -138.88, rec + 8, 2.86, 4.1);
  hip(188.56, 254.58, -229, -176.55, rec + 4, 2.61, 4.6);
  // Banks of glazing around the gyms and the return overlooking the pool.
  for (const [x, z, y, n, a] of [
    [72.6, -149.72, 2.1, 7, 0],
    [112.52, -103.95, 7.17, 1, Math.PI / 2],
    [114.06, -102.14, 1.83, 1, Math.PI / 2],
    [116.16, -120.9, 1.95, 7, Math.PI / 2],
    [116.16, -120.9, 6.27, 7, Math.PI / 2],
    [110.32, -200.74, 2, 7, -Math.PI / 2],
    [84.17, -185.01, 2.28, 12, Math.PI],
    [155.99, -139.11, 1.65, 11, 0],
    [155.99, -139.11, 5.47, 11, 0],
    [218.49, -139.51, 1.71, 13, 0],
    [254.33, -188, 1.66, 19, Math.PI / 2],
    [221.55, -228.72, 1.73, 14, Math.PI],
    [150, -216.49, 4.98, 17, Math.PI],
    [150, -216.49, 1.34, 17, Math.PI],
    [57.89, -167.38, 2.39, 8, -Math.PI / 2],
  ]) {
    for (let j = 0; j < n; j++) {
      const dx = (j - (n - 1) / 2) * 4;
      const X = x + Math.cos(a) * dx,
        Z = z - Math.sin(a) * dx;
      panes.face(0, X, rec + y, Z, 3.12, 2.58, a);
      box(X, rec + y - 1.34, Z, 3.36, 0.16, 0.28, stone, a);
    }
  }
  // The pool elevation has a tower at OSM part 1352398910 and five
  // double-height glazed bays. Match the west view in Campus Rec Magazine.
  block(89.65, rec + 9.32, -113.94, 5.27, 9.54, 4.56);
  hip(86.79, 92.52, -116.37, -111.5, rec + 14.03, 1.37, 1.71);
  box(87, rec + 3.14, -126.2, 0.26, 0.24, 37.2, stone);
  for (const z of [-141.31, -137.46, -133.58, -129.7, -125.83, -121.92, -118.22, -113.94, -109.87, -105.4]) {
    const tall = z > -140 && z < -120;
    box(87, rec + 1.56, z, 0.19, 2.64, 2.12, stone);
    panes.face(0, 86.89, rec + 1.56, z, 1.87, 2.34, -Math.PI / 2);
    const h = tall ? 5.48 : 2.11;
    box(87, rec + 8.73 - h / 2, z, 0.23, h + 0.31, 2.18, stone);
    panes.face(0, 86.87, rec + 8.73 - h / 2, z, 1.91, h, -Math.PI / 2);
    if (tall) box(86.86, rec + 6.16, z, 0.07, 1.27, 1.88, metal);
    if (!tall && z < -111) panes.face(0, 86.87, rec + 4.44, z, 1.76, 1.95, -Math.PI / 2);
  }
  box(87, rec + 11.93, -113.94, 0.23, 2.39, 2.45, stone);
  panes.face(0, 86.87, rec + 11.93, -113.94, 2.16, 2.12, -Math.PI / 2);
  // Three fenced rooftop tennis courts, OSM ways 1357075108–110.
  for (const x of [200.1, 218.58, 237.57]) {
    box(x, rec + 4.04, -159.08, 12.2, 0.08, 23.45, 0x496864);
    box(x, rec + 4.55, -159.08, 12.54, 0.89, 0.044, metal);
  }
  for (let i = 0; i <= 19; i++) box(189.8 + i * 3, rec + 5.84, -139.8, 0.085, 3.84, 0.085, metal);
  for (const y of [4.27, 5.89, 7.69]) box(218.3, rec + y, -139.8, 57.1, 0.075, 0.08, metal);

  // Buff Pool outline simplified from OSM way 1355702004. A level deck,
  // coping and dark rails screen the water without another reflection pass.
  const level = Math.max(...deck.map(([x, z]) => grade(x, z))) + 0.19;
  walls.push(slab(deck, level - 2.9, level - 0.085));
  const pool: Point[] = [
    [73, -142.6],
    [71, -141.7],
    [69.4, -139.7],
    [69, -137.3],
    [66.6, -134.7],
    [65.4, -131],
    [66.5, -127],
    [69.8, -123.8],
    [70.9, -120.9],
    [72.5, -119.5],
    [75.7, -119.1],
    [77.6, -117.5],
    [81.7, -116],
    [84.5, -117.4],
    [82.8, -119.3],
    [79.2, -120.2],
    [79.8, -123.6],
    [79.1, -126.9],
    [79.5, -129.2],
    [82.6, -129.2],
    [83.2, -130.5],
    [82.6, -132.2],
    [79.5, -135.7],
    [80.5, -136.7],
    [79.4, -139.1],
    [75.9, -142.2],
  ];
  // Pool terrace and entrance details share a single vertex-color mesh.
  const details: BufferGeometry[] = [];
  function tint(geometry: BufferGeometry, hex: number) {
    const c = new Color(hex);
    const values = [];
    for (let i = 0; i < geometry.getAttribute("position").count; i++) values.push(c.r, c.g, c.b);
    geometry.setAttribute("color", new Float32BufferAttribute(values, 3));
    details.push(geometry);
  }
  tint(slab(deck, level - 0.085, level + 0.02), 0xd9c8b6);
  tint(slab(pool, level + 0.021, level + 0.056), 0x44aabc);
  for (const [i, [x, z]] of deck.entries()) {
    if (i === 0 || i === 1) continue;
    const [xx, zz] = deck[(i + 1) % deck.length];
    const w = Math.hypot(xx - x, zz - z),
      a = Math.atan2(z - zz, xx - x);
    const Y = level + 1.64;
    for (let j = 0; j < Math.ceil(w / 0.25); j++) {
      const t = j / Math.ceil(w / 0.25),
        width = j % 10 ? 0.036 : 0.11;
      box(x + (xx - x) * t, Y - 0.91, z + (zz - z) * t, width, 1.92, width, metal, a);
    }
    for (const y of [Y, Y - 1.46]) box((x + xx) / 2, y, (z + zz) / 2, w, 0.095, 0.11, metal, a);
  }
  for (const [i, [x, z]] of pool.entries()) {
    const [xx, zz] = pool[(i + 1) % pool.length];
    box(
      (x + xx) / 2,
      level + 0.062,
      (z + zz) / 2,
      Math.hypot(xx - x, zz - z) + 0.12,
      0.085,
      0.31,
      stone,
      Math.atan2(z - zz, xx - x),
    );
  }
  for (const [x, z] of [
    [62, -125],
    [62, -137],
    [69, -146],
    [82, -145],
    [72, -115],
  ]) {
    box(x, level + 1.27, z, 0.071, 2.49, 0.071, metal);
    tint(new ConeGeometry(1.77, 0.49, 10).translate(x, level + 2.55, z).toNonIndexed(), 0xeab035);
    box(x, level + 0.77, z, 1.43, 0.1, 1.43, stone);
  }

  // Backboard and hoop on the west side of the pool.
  box(64.25, level + 1.33, -131, 0.12, 2.68, 0.12, metal);
  box(64.95, level + 2.63, -131, 1.52, 0.11, 0.11, metal);
  box(65.69, level + 2.74, -131, 0.074, 1.15, 1.88, 0xe2e5de);
  box(65.75, level + 2.74, -131, 0.065, 0.65, 0.88, metal);
  box(65.79, level + 2.74, -131, 0.04, 0.56, 0.79, 0xe2e5de);
  tint(
    new TorusGeometry(0.25, 0.022, 6, 14)
      .rotateX(Math.PI / 2)
      .translate(66.04, level + 2.45, -131)
      .toNonIndexed(),
    0xaf492e,
  );

  const base = grade(250.19, -38.7);
  // Match CU's Balch photo and retain the 9:20 roof slope of parts
  // 1350382396/397 rather than extruding eight generic floors from the door.
  shell("Balch Fieldhouse", base + 10.3);
  const gable = new Shape();
  gable.moveTo(-20.43, 0);
  gable.lineTo(0, 9.03);
  gable.lineTo(20.43, 0);
  gable.closePath();
  walls.push(
    new ExtrudeGeometry(gable, { depth: 90.43, bevelEnabled: false }).translate(
      250.34,
      base + 10.25,
      -129.15,
    ),
  );
  for (const s of [-1, 1]) {
    roofs.push(
      new BoxGeometry(22.98, 0.28, 91.63)
        .rotateZ(-s * 0.418)
        .translate(250.34 + s * 10.44, base + 14.75, -83.96)
        .toNonIndexed(),
    );
    const x = 250.34 + s * 5.95;
    box(250.34 + s * 9.91, base + 12.46, -38.69, 0.76, 4.38, 0.31, stone);
    box(250.34 + s * 9.91, base + 10.32, -38.69, 0.97, 0.19, 0.42, stone);
    doors(x, grade(x, -38.71), -38.68, 1.94, 2, 2.49);
    for (const t of [-1, 1]) {
      const side = 250.34 + s * (12.69 + t * 1.84);
      panes.face(1, side, base + 6.62, -39.55, 2.17, 6.37);
      box(side, base + 3.4, -39.58, 2.37, 0.15, 0.24, stone);
    }
  }
  doors(250.34, base, -38.66, 4.83, 4, 4.33);
  panes.face(3, 250.34, base + 4.79, -38.56, 4.83, 0.72);
  for (const i of [-1, 0, 1]) {
    const x = 250.34 + i * 5.95;
    const w = i ? 2.06 : 4.97,
      h = i ? 7.74 : 10.16,
      y = base + 5.16;
    panes.face(1, x, y + h / 2, -38.62, w, h);
    box(x, y, -38.61, w + 0.18, 0.14, 0.27, stone);
    const r = w * 0.5 + 0.19;
    // Radiating voussoirs around each window head.
    for (let j = 0; j < 19; j++) {
      const a = (Math.PI * (j + 0.5)) / 19;
      matrices.push(
        new Matrix4()
          .makeRotationZ(a)
          .scale(new Vector3(0.41, r * 0.162, 0.19))
          .setPosition(x + r * Math.cos(a), y + h * 0.77 + (h * 0.226 + 0.17) * Math.sin(a), -38.65),
      );
      colors.push(new Color(j % 2 ? 0xaa785f : 0xc29177));
    }
    panes.face(4, x, y + h * 0.45, -38.57, w * 0.72, w * 0.51);
  }
  for (const x of [244, 250, 256]) {
    panes.face(1, x, base + 8.68, -129.25, 3.44, 8.26, Math.PI);
    const y = grade(x, -129.16);
    box(x, y + 1.33, -129.16, 3, 2.92, 0.16, metal);
    panes.face(0, x, y + 1.3, -129.26, 2.84, 2.46, Math.PI);
  }

  const shield = new Shape();
  shield.moveTo(-0.73, 0.87);
  shield.quadraticCurveTo(0, 1.22, 0.73, 0.87);
  shield.quadraticCurveTo(0.79, -0.62, 0, -1.04);
  shield.quadraticCurveTo(-0.79, -0.62, -0.73, 0.87);
  shield.closePath();
  tint(
    new ExtrudeGeometry(shield, {
      depth: 0.145,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 1,
    }).translate(250.34, base + 16.82, -38.68),
    stone,
  );
  for (const x of [242.77, 246.02, 254.63, 257.87]) {
    box(x, base + 3.58, -38.64, 0.23, 0.68, 0.18, metal);
    box(x, base + 3.57, -38.53, 0.14, 0.47, 0.07, 0xe4c29d);
  }
  tint(arch, stone);
  const accents = new Mesh(
    mergeGeometries(details),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.54 }),
  );
  accents.castShadow = accents.receiveShadow = true;
  group.add(accents);
  const by = grade(bx, bz);
  box(bx, by + 0.11, bz, 4.2, 0.63, 2.9, stone);
  box(bx, by + 0.56, bz, 3.84, 0.33, 2.58, 0xb69d88);
  box(bx, by + 0.74, bz, 3.96, 0.13, 2.67, stone);
  group.add(bison(by + 0.81), panes.build());
  for (const finish of ["sandstone", "tile"] as const) {
    const geometry = mergeGeometries(finish === "sandstone" ? walls : roofs);
    projectFinish(geometry, finish);
    const source = buildings.getObjectByName(
      finish === "sandstone" ? "sandstone-walls" : "terracotta-roofs",
    ) as Mesh;
    const mesh = new Mesh(geometry, source.material);
    mesh.receiveShadow = mesh.castShadow = true;
    group.add(mesh);
  }
  const trim = new InstancedMesh(
    new BoxGeometry(),
    new MeshStandardMaterial({ roughness: 0.68 }),
    matrices.length,
  );
  matrices.forEach((m, i) => {
    trim.setMatrixAt(i, m);
    trim.setColorAt(i, colors[i]);
  });
  trim.castShadow = trim.receiveShadow = true;
  group.add(trim);
  return group;
}
