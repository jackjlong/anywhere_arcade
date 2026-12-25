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
  Path,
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
import { coreBuildings } from "./worlds/boulder/main-campus/core/footprints.ts";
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
    limestone = 0xe4d2bc,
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
  function darkDoors(x: number, base: number, z: number, width: number, count: number, h: number) {
    const step = width / count;
    box(x, base + h / 2, z, width + 0.18, h + 0.22, 0.12, metal);
    for (let i = 0; i < count; i++) {
      const center = x + (i - (count - 1) / 2) * step;
      box(center, base + h / 2, z + 0.05, step - 0.08, h - 0.1, 0.06, 0x1a1b1e);
      box(center, base + h * 0.52, z + 0.09, step - 0.22, 0.06, 0.04, metal);
    }
  }
  function archRing(
    x: number,
    spring: number,
    z: number,
    r: number,
    yaw = 0,
  ) {
    for (let j = 0; j < 21; j++) {
      const a = (Math.PI * (j + 0.5)) / 21;
      const lx = r * Math.cos(a),
        ly = r * Math.sin(a);
      matrices.push(
        new Matrix4()
          .makeRotationY(yaw)
          .multiply(new Matrix4().makeRotationZ(a - Math.PI / 2))
          .scale(new Vector3(0.4, r * 0.16, 0.26))
          .setPosition(x + lx * Math.cos(yaw), spring + ly, z - lx * Math.sin(yaw)),
      );
      colors.push(new Color(j % 2 ? limestone : 0xd4c0a4));
    }
  }

  const rec = grade(108.39, -98.19);
  // South entry from the June 2025 Commons photo, CU Recreation west view,
  // and Davis Partnership elevations: five-bay arcade, limestone portal,
  // four doors, and a wide upper light over the lettered arch.
  shell("CU Student Recreation Center", rec + 4);
  // Upper story sits behind the OSM arcade (part 1352396537). Hip eave
  // follows the 13 m south roof parts.
  block(100.5, rec + 7.55, -102.05, 26.9, 4.9, 3.55);
  block(100.54, rec + 4.32, -100, 26.9, 1.05, 3.62);
  block(106.7, rec + 4.78, -100.12, 7.85, 1.72, 4.05);
  for (const [x, w] of [
    [94.99, 15.79],
    [112.31, 3.56],
  ])
    box(x, rec + 4.86, -100, w, 0.11, 3.83, limestone);
  box(106.7, rec + 5.62, -100.12, 8.15, 0.18, 4.28, limestone);
  box(100.5, rec + 5.18, -98.28, 26.4, 0.22, 0.34, limestone);
  for (const x of [88.93, 91.96, 95, 98.02, 101.03]) {
    const base = grade(x, -98.19);
    box(x, base + 1.58, -98.42, 2.18, 3.22, 0.1, metal);
    panes.face(0, x, base + 1.7, -98.34, 2.02, 2.78);
    box(x, base + 0.14, -98.12, 2.28, 0.29, 0.28, limestone);
    box(x, base + 3.22, -98.14, 2.48, 0.2, 0.3, limestone);
    // Jack-arch voussoirs over each rectangular arcade bay.
    for (let j = 0; j < 9; j++) {
      const t = (j - 4) / 4;
      box(x + t * 1.12, base + 3.4 + 0.1 * (1 - t * t), -98.1, 0.26, 0.3, 0.26, j % 2 ? stone : limestone);
    }
  }
  // Shallow segmental limestone portal; photos show a flattened arch, not a semicircle.
  doors(106.8, rec, -98.18, 4.54, 4, 2.46);
  panes.face(0, 106.8, rec + 3.18, -98.1, 4.42, 1.18);
  const surround = new Shape();
  surround.moveTo(-3.08, 0.02);
  surround.lineTo(3.08, 0.02);
  surround.lineTo(3.08, 5.42);
  surround.lineTo(-3.08, 5.42);
  surround.closePath();
  const opening = new Path();
  opening.moveTo(-2.32, 0.02);
  opening.lineTo(2.32, 0.02);
  opening.lineTo(2.32, 2.58);
  opening.quadraticCurveTo(0, 3.62, -2.32, 2.58);
  opening.lineTo(-2.32, 0.02);
  opening.closePath();
  surround.holes.push(opening);
  const arch = new ExtrudeGeometry(surround, { depth: 0.38, bevelEnabled: false }).translate(
    106.8,
    rec,
    -98.08,
  );
  panes.face(2, 106.8, rec + 4.86, -97.68, 4.72, 0.46);
  box(106.8, rec + 5.28, -97.72, 5.28, 0.14, 0.26, limestone);
  // 2025 Commons and Davis dusk photos: wide horizontal light above the portal.
  box(106.8, rec + 7.18, -101.78, 3.55, 1.22, 0.2, limestone);
  panes.face(0, 106.8, rec + 7.18, -101.66, 3.22, 0.92);
  box(106.8, rec + 7.86, -101.72, 3.82, 0.16, 0.3, limestone);
  box(106.8, rec + 6.5, -101.72, 3.82, 0.14, 0.28, limestone);
  for (const x of [87.47, 90.44, 93.5, 96.51, 99.52, 102.53, 110.86]) {
    const pier = grade(x, -98.19);
    block(x, (pier + rec + 3.48) / 2, -97.72, 0.82, rec + 3.48 - pier, 0.7);
    box(x, pier + 0.1, -97.62, 0.94, 0.56, 0.74, limestone);
    box(x, rec + 3.42, -97.62, 0.96, 0.18, 0.76, limestone);
  }
  for (const s of [-1, 1]) {
    box(106.8 + s * 2.72, rec + 1.52, -98.02, 0.46, 3.12, 0.42, limestone);
    box(106.8 + s * 3.28, rec + 2.16, -97.96, 0.23, 1.35, 0.2, metal);
    box(106.8 + s * 3.28, rec + 2.16, -97.85, 0.13, 1.16, 0.04, 0xffedd3);
  }
  for (let i = 0; i < 3; i++)
    box(100.4, rec + 0.09 + i * 0.15, -96.55 + i * 0.38, 24.8, 0.15, 0.72, limestone);
  // Lower east wing beside the portal: one tall opening and a short stair, as in the 2025 photo.
  block(116.55, rec + 2.55, -100.4, 8.4, 5.1, 4.4);
  hip(113.9, 120.4, -104.8, -98.3, rec + 5.05, 1.15, 1.4);
  box(116.4, rec + 1.72, -98.28, 2.55, 3.28, 0.12, metal);
  panes.face(0, 116.4, rec + 1.78, -98.2, 2.28, 2.92);
  for (let j = 0; j < 9; j++) {
    const t = (j - 4) / 4;
    box(116.4 + t * 1.22, rec + 3.42 + 0.12 * (1 - t * t), -98.18, 0.28, 0.3, 0.24, j % 2 ? stone : limestone);
  }
  for (const z of [-101.4, -104.6, -107.8]) {
    box(114.12, rec + 2.05, z, 0.18, 3.15, 1.55, limestone);
    panes.face(0, 114.04, rec + 2.05, z, 1.28, 2.82, Math.PI / 2);
  }
  for (let i = 0; i < 4; i++) box(120.55, rec + 0.16 + i * 0.16, -97.55 + i * 0.28, 2.4, 0.16, 0.42, limestone);
  // Layer the roof blocks within the original footprint. Heights and eaves
  // estimated from OSM roof parts and street-level proportions.
  block(99.78, rec + 6.6, -123.07, 25.34, 6.8, 42.52);
  hip(86.7, 112.87, -144.74, -101.4, rec + 10, 3, 4.4);
  hip(86.85, 113.95, -106.4, -98.15, rec + 10.05, 2.55, 2.2);
  for (const x of [88.94, 92.86, 96.78, 100.7]) {
    box(x, rec + 7.29, -101.79, 1.81, 2.78, 0.2, limestone);
    panes.face(0, x, rec + 7.29, -101.68, 1.47, 2.48);
    box(x, rec + 8.76, -101.74, 2.15, 0.22, 0.32, limestone);
    box(x, rec + 5.86, -101.74, 1.99, 0.16, 0.28, limestone);
  }
  block(84.18, rec + 4.5, -167.4, 52.36, 1.47, 34.98);
  hip(57.6, 110.6, -185.24, -149.45, rec + 5.1, 2.3, 4.4);
  block(155.99, rec + 5.82, -177.79, 48.85, 4.36, 77.15);
  block(120.98, rec + 5.8, -177.83, 21.06, 4.4, 77.12);
  block(183.46, rec + 5.8, -191.23, 6.02, 4.4, 50.32);
  block(114.23, rec + 6.12, -121, 3.72, 5.13, 29.5);
  box(114.23, rec + 8.7, -121, 3.78, 0.2, 29.7, stone);

  hip(120, 186.72, -216.7, -138.88, rec + 8, 2.86, 4.1);
  hip(188.56, 254.58, -229, -176.55, rec + 4, 2.61, 4.6);
  // South colonnade of the west wing, facing the Buff Pool deck.
  for (let i = 0; i <= 7; i++) {
    const x = 58.55 + i * 4.02;
    const base = grade(x, -149.55);
    block(x, (base + rec + 3.28) / 2, -149.48, 0.62, rec + 3.28 - base, 0.62);
    box(x, base + 0.12, -149.46, 0.74, 0.28, 0.74, limestone);
    box(x, rec + 3.22, -149.46, 0.76, 0.16, 0.76, limestone);
  }
  box(72.62, rec + 3.42, -149.42, 28.7, 0.28, 0.72, limestone);
  for (let j = 0; j < 7; j++) {
    const x = 60.56 + j * 4.02;
    panes.face(0, x, rec + 1.72, -149.78, 2.86, 2.72);
    box(x, rec + 0.22, -149.7, 3.02, 0.18, 0.22, limestone);
  }
  // Banks of glazing around the gyms and the return overlooking the pool.
  for (const [x, z, y, n, a] of [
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
  // double-height glazed bays. Match the west view from CU Recreation.
  block(89.65, rec + 9.55, -113.94, 5.42, 10.1, 4.72);
  hip(86.62, 92.68, -116.52, -111.36, rec + 14.55, 1.42, 1.78);
  box(86.92, rec + 3.18, -126.2, 0.28, 0.26, 37.4, limestone);
  box(86.92, rec + 6.42, -126.2, 0.24, 0.18, 37.4, limestone);
  box(86.92, rec + 9.86, -126.2, 0.22, 0.16, 37.4, limestone);
  for (const z of [-141.31, -137.46, -133.58, -129.7, -125.83, -121.92, -118.22, -113.94, -109.87, -105.4]) {
    const tall = z > -140 && z < -120;
    box(86.94, rec + 1.56, z, 0.2, 2.68, 2.18, limestone);
    panes.face(0, 86.86, rec + 1.56, z, 1.87, 2.34, -Math.PI / 2);
    if (tall) {
      box(86.94, rec + 6.55, z, 0.24, 6.15, 2.32, limestone);
      panes.face(0, 86.84, rec + 6.55, z, 1.96, 5.82, -Math.PI / 2);
      box(86.82, rec + 6.42, z, 0.07, 0.12, 1.92, metal);
      box(86.78, rec + 6.55, z, 0.08, 5.6, 0.08, metal);
    } else {
      box(86.94, rec + 7.8, z, 0.24, 2.45, 2.28, limestone);
      panes.face(0, 86.84, rec + 7.8, z, 1.94, 2.11, -Math.PI / 2);
      if (z < -111) panes.face(0, 86.84, rec + 4.44, z, 1.76, 1.95, -Math.PI / 2);
    }
  }
  for (const z of [-114.72, -113.16]) {
    box(86.94, rec + 5.55, z, 0.22, 2.35, 1.18, limestone);
    panes.face(0, 86.84, rec + 5.55, z, 0.96, 2.05, -Math.PI / 2);
    box(86.94, rec + 12.18, z, 0.22, 2.28, 1.18, limestone);
    panes.face(0, 86.84, rec + 12.18, z, 0.96, 1.98, -Math.PI / 2);
  }
  box(89.65, rec + 14.62, -113.94, 5.58, 0.18, 4.88, limestone);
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
      limestone,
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
    box(x, level + 0.77, z, 1.43, 0.1, 1.43, limestone);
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
  // Match Commons and CU Balch photos: random ashlar, full-height limestone
  // corners, radiating arch rings, 9:20 roof of parts 1350382396/397.
  // OSM roof height 9 on those skillions; eave sits above the gable arches.
  // Photo eaves sit above the side arches; OSM levels=8 is the tall hall, not floors.
  const eave = 19.2,
    rise = 9.0,
    pitch = Math.atan2(rise, 20.43);
  shell("Balch Fieldhouse", base + eave);
  const gable = new Shape();
  gable.moveTo(-20.43, 0);
  gable.lineTo(0, rise);
  gable.lineTo(20.43, 0);
  gable.closePath();
  walls.push(
    new ExtrudeGeometry(gable, { depth: 90.43, bevelEnabled: false }).translate(
      250.34,
      base + eave,
      -129.15,
    ),
  );
  roofs.push(
    new BoxGeometry(0.42, 0.28, 91.7).translate(250.34, base + eave + rise + 0.08, -83.96).toNonIndexed(),
  );
  for (const s of [-1, 1]) {
    roofs.push(
      new BoxGeometry(22.98, 0.32, 91.63)
        .rotateZ(-s * pitch)
        .translate(250.34 + s * 10.44, base + eave + rise * 0.5, -83.96)
        .toNonIndexed(),
    );
    const x = 250.34 + s * 5.95;
    for (const z of [-38.62, -129.08]) {
      const corner = 250.34 + s * 19.55;
      box(corner, base + eave * 0.5, z, 1.28, eave, 0.52, limestone);
      box(corner, base + eave + 0.1, z, 1.48, 0.28, 0.62, limestone);
    }
    for (const z of [-38.64, -129.12]) {
      matrices.push(
        new Matrix4()
          .makeRotationZ(-s * pitch)
          .scale(new Vector3(21.4, 0.24, 0.34))
          .setPosition(250.34 + s * 10.18, base + eave + rise * 0.5, z),
      );
      colors.push(new Color(limestone));
    }
    darkDoors(x, grade(x, -38.71), -38.68, 1.94, 2, 2.62);
    box(x, base + 3.18, -38.58, 2.28, 0.42, 0.16, limestone);
  }
  darkDoors(250.34, base, -38.66, 4.83, 4, 4.15);
  box(250.34, base + 4.42, -38.56, 5.05, 0.28, 0.18, limestone);
  box(250.34, base + 0.22, -38.58, 20.4, 0.44, 0.28, limestone);
  for (const i of [-1, 0, 1]) {
    const x = 250.34 + i * 5.95;
    const w = i ? 2.28 : 5.15,
      h = i ? 8.85 : 11.35,
      y = base + (i ? 3.55 : 4.72);
    panes.face(1, x, y + h / 2, -38.62, w, h);
    box(x, y, -38.58, w + 0.32, 0.18, 0.32, limestone);
    for (const s of [-1, 1]) box(x + s * (w * 0.5 + 0.14), y + h * 0.38, -38.58, 0.26, h * 0.76, 0.28, limestone);
    const r = w * 0.5 + 0.28;
    const spring = y + h - w * 0.5;
    archRing(x, spring, -38.58, r);
    if (!i) panes.face(4, x, y + h * 0.42, -38.54, w * 0.7, w * 0.48);
  }
  for (const x of [244, 250, 256]) {
    panes.face(1, x, base + 10.55, -129.25, 3.44, 9.4, Math.PI);
    const y = grade(x, -129.16);
    darkDoors(x, y, -129.28, 2.84, 2, 2.46);
    box(x, base + 4.42, -129.18, 3.62, 0.16, 0.22, limestone);
    for (const s of [-1, 1]) box(x + s * 1.82, base + 10.55, -129.18, 0.18, 9.4, 0.2, limestone);
    archRing(x, base + 10.55 + 9.4 / 2 - 1.72, -129.22, 1.92, Math.PI);
  }
  // Long-side arched lights under the tile eave, as on the historic hall photos.
  for (const side of [-1, 1]) {
    const x = 250.34 + side * 20.42;
    for (let i = 0; i < 8; i++) {
      const z = -48.4 - i * 9.4;
      box(x, base + 8.7, z, 0.22, 7.1, 2.62, limestone);
      panes.face(1, x + side * 0.08, base + 8.7, z, 2.22, 6.55, side * Math.PI * 0.5);
      box(x, base + 5.22, z, 0.26, 0.16, 2.72, limestone);
      archRing(x + side * 0.06, base + 8.7 + 6.55 / 2 - 1.11, z, 1.28, side * Math.PI * 0.5);
    }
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
    }).translate(250.34, base + eave + rise - 3.15, -38.68),
    limestone,
  );
  for (const x of [242.77, 246.02, 254.63, 257.87]) {
    box(x, base + 3.58, -38.64, 0.23, 0.68, 0.18, metal);
    box(x, base + 3.57, -38.53, 0.14, 0.47, 0.07, 0xe4c29d);
  }
  tint(arch, limestone);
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
