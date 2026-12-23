import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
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
import core from "../data/processed/boulder/main-campus/core/buildings.json" with { type: "json" };
import neighbors from "../data/processed/boulder/main-campus/core/neighbors.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

const woodbury = "Woodbury Arts and Sciences",
  guggenheim = "Guggenheim Geography",
  hellems = "Hellems Arts and Sciences";
export const historicNames = new Set<string>([woodbury, guggenheim, hellems]);
const W = -125.61,
  G = -288.3,
  H = -162.57;
const pi = Math.PI;
const arenaZ = 145.3;
// Preserve a continuous center aisle between the curved banks. This model
// occupies only part of OSM way 46200737 so there is circulation behind it.
const banks = [
  [-0.94, -0.54],
  [-0.43, -0.095],
  [0.095, 0.43],
  [0.54, 0.94],
];
function polar(radius: number, angle: number) {
  return { x: H + radius * Math.sin(angle), z: arenaZ + radius * Math.cos(angle) };
}
function rectangle(x: number, z: number, w: number, d: number) {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => ({ x: x + (a * w) / 2, z: z + (b * d) / 2 }));
}
const stage = [
  { x: H - 6.6, z: 138.02 },
  { x: H + 6.6, z: 138.02 },
  ...Array.from({ length: 13 }, (_, i) => ({
    x: H + 6.6 * Math.cos((pi * i) / 12),
    z: 146.2 + 3.6 * Math.sin((pi * i) / 12),
  })),
];
export const historicRings = [
  rectangle(G, 69.28, 10.2, 7.37),
  stage,
  ...banks.map(([lo, hi]) =>
    [7.95, 21.46].flatMap((r, i) =>
      Array.from({ length: 7 }, (_, j) => polar(r, lo + ((hi - lo) * (i ? 6 - j : j)) / 6)),
    ),
  ),
];

// Original windows and lettering share one atlas and one material. Alpha
// clips the half-round fanlight and arched upper windows to their surrounds.
function glazing() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d")!;
  const faces: PlaneGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.translate((i % 4) * 256, Math.floor(i / 4) * 384);
    const cap = i === 1 ? 92 : i === 2 ? 360 : i === 3 ? 58 : 0;
    ctx.beginPath();
    ctx.moveTo(0, 384);
    if (cap) ctx.ellipse(128, cap, 128, cap, 0, pi, 2 * pi);
    else {
      ctx.lineTo(0, 0);
      ctx.lineTo(256, 0);
    }
    ctx.lineTo(256, 384);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = i === 6 ? "#422d22" : "#1c2022";
    ctx.fillRect(0, 0, 256, 384);
    const glass = ctx.createLinearGradient(0, -60, 118, 427);
    glass.addColorStop(0, "#243341");
    glass.addColorStop(0.16, i === 5 ? "#adb8b8" : "#7e95a2");
    glass.addColorStop(0.51, i === 2 ? "#7f8a95" : "#4e5a61");
    glass.addColorStop(0.67, "#293638");
    glass.addColorStop(1, "#212932");
    const columns = [1, 1, 2, 2, 4, 2, 2, 2][i],
      rows = [2, 2, 1, 3, 10, 3, 1, 2][i];
    const width = 240 / columns,
      height = (i === 6 ? 239 : 364) / rows;
    const pad = i === 4 ? 1 : 4;
    for (let j = 0; j < columns; j++)
      for (let k = 0; k < rows; k++) {
        const x = 8 + j * width,
          y = 10 + k * height;
        ctx.fillStyle = glass;
        ctx.fillRect(x + pad, y + pad, width - pad * 2, height - pad * 2);
        ctx.fillStyle = "#dae5db44";
        ctx.fillRect(x + pad, y + height - pad - 3, width - pad * 2, 3);
      }
    if (i === 6)
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = "#775342";
        ctx.fillRect(18 + 119 * j, 265, 101, 95);
        ctx.fillStyle = "#301d1a";
        ctx.fillRect(24 + 119 * j, 271, 89, 83);
      }
    ctx.restore();
  }
  for (const [i, name] of [
    "WOODBURY HALL",
    "GVGGENHEIM  LAW  BVILDING",
    "HELLEMS",
    "MARY RIPPON",
  ].entries()) {
    ctx.save();
    ctx.translate(512, 800 + i * 64);
    ctx.fillStyle = ["#b7875e", "#d5bd9a", "#d4bca5", "#49332b"][i];
    ctx.fillRect(-512, -32, 1024, 64);
    ctx.fillStyle = i === 3 ? "#f7d9a9" : "#433224";
    ctx.font = "bold 46px Georgia,serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.scale(940 / ctx.measureText(name).width, 1);
    ctx.fillText(name, 0, 1);
    ctx.restore();
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return {
    face(slot: number, x: number, y: number, z: number, w: number, h: number, a = 0) {
      const panel = new PlaneGeometry(w, h).rotateY(a).translate(x, y, z);
      const uv = panel.getAttribute("uv");
      for (let j = 0; j < 4; j++) {
        const u = 0.008 + uv.getX(j) * 0.984,
          v = 0.014 + (1 - uv.getY(j)) * 0.972;
        if (slot < 8) uv.setXY(j, ((slot % 4) + u) / 4, 1 - (Math.floor(slot / 4) + v) * 0.375);
        else uv.setXY(j, u, 0.25 - (slot - 8 + v) / 16);
      }
      faces.push(panel);
    },
    build() {
      const mesh = new Mesh(
        mergeGeometries(faces),
        new MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.39, metalness: 0.1 }),
      );
      mesh.receiveShadow = true;
      return mesh;
    },
  };
}
export function createHistoric(grade: (x: number, z: number) => number, buildings: Group): Group {
  const group = new Group();
  group.name = "historic-halls";
  const walls: BufferGeometry[] = [],
    roofs: BufferGeometry[] = [],
    ornament: BufferGeometry[] = [];
  const frames: Matrix4[] = [],
    colors: Color[] = [];
  const panes = glazing();
  const rust = 0xb37853,
    cream = 0xdbc6a8,
    coal = 0x302d2e,
    bronze = 0x594438,
    red = 0x9e5440;
  function paint(target: BufferGeometry[], g: BufferGeometry, tint: number) {
    if (g.index) g = g.toNonIndexed();
    const color = new Color(tint),
      count = g.getAttribute("position").count;
    // Compensate for the base map's red sandstone to get the pale
    // rough-faced Woodbury stone and muted buff brick at Guggenheim.
    if (target === walls) {
      if (tint === 0xfffff6) color.setRGB(1.34, 1.92, 2.43);
      if (tint === 0xfff6d8 || tint === 0xfff9ed || tint === 0xfff7db || tint === 0xfff4cc)
        color.setRGB(1.16, 1.47, 1.59);
      if (tint === 0xfff1ed) color.setRGB(1.05, 1.14, 1.29);
    }
    const rgb = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(rgb, i * 3);
    g.setAttribute("color", new Float32BufferAttribute(rgb, 3));
    target.push(g);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    a = 0,
    tilt = 0,
  ) {
    frames.push(
      new Matrix4()
        .makeRotationY(a)
        .multiply(new Matrix4().makeRotationZ(tilt))
        .scale(new Vector3(w, h, d))
        .setPosition(x, y, z),
    );
    colors.push(new Color(tint));
  }
  function pillar(x: number, y: number, z: number, r: number, h: number, color: number) {
    paint(ornament, new CylinderGeometry(r * 0.96, r, h, 14).translate(x, y, z), color);
  }
  function stone(x: number, y: number, z: number, w: number, h: number, d: number, tint = 0xffffff) {
    paint(walls, new BoxGeometry(w, h, d).translate(x, y, z), tint);
  }
  function slab(path: { x: number; z: number }[], y: number, top: number, color: number) {
    const shape = new Shape();
    path.forEach(({ x, z }, i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    paint(
      walls,
      new ExtrudeGeometry(shape, { depth: top - y, bevelEnabled: false }).rotateX(-pi / 2).translate(0, y, 0),
      color,
    );
  }
  function shell(name: string, top: number, tint: number) {
    const ring = [...core.buildings, ...neighbors.buildings].find((b) => b.name === name)!.ring;
    slab(
      ring.map(([x, z]) => ({ x, z })),
      Math.min(...ring.map(([x, z]) => grade(x, z))) - 1.5,
      top,
      tint,
    );
  }
  function hip(x: number, y: number, z: number, w: number, d: number, rise: number, slate = false) {
    const g = new BoxGeometry(w, rise, d);
    const p = g.getAttribute("position");
    const offset = Math.min(w, d) * 0.49;
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0) {
        p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * offset);
        p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * offset);
      }
    g.computeVertexNormals();
    paint(roofs, g.translate(x, y + rise * 0.5, z), slate ? 0x65a8d4 : 0xffffff);
    box(x, y - 0.12, z, w + 0.06, 0.25, d + 0.06, slate ? coal : bronze);
  }
  function gable(x: number, y: number, z: number, w: number, h: number, d: number, dark = false) {
    const shape = new Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(0, h);
    shape.lineTo(w / 2, 0);
    shape.closePath();
    paint(
      walls,
      new ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(x, y, z - d),
      dark ? 0xfff9ed : 0xffffff,
    );
    for (const s of [-1, 1])
      box(
        x + s * w * 0.25,
        y + h / 2,
        z - d / 2,
        Math.hypot(w * 0.5, h) + 0.4,
        0.27,
        d + 0.29,
        dark ? coal : red,
        0,
        -s * Math.atan2(h, w * 0.5),
      );
  }
  function windowAt(x: number, y: number, z: number, w: number, h: number, a = 0, slot = 0, tint = cream) {
    const u = Math.sin(a),
      v = Math.cos(a);
    panes.face(slot, x + 0.065 * u, y, z + 0.065 * v, w, h, a);
    box(x, y - h / 2 - 0.064, z, w + 0.18, 0.16, 0.32, tint, a);
    if (slot !== 1 && slot !== 2 && slot !== 3) box(x, y + h / 2 + 0.085, z, w + 0.26, 0.21, 0.24, tint, a);
  }
  function arc(x: number, y: number, z: number, r: number, thick: number, tint: number, rise = r) {
    for (let j = 0; j < 17; j++) {
      const a = (pi * (j + 0.5)) / 17;
      box(
        x + (r + thick * 0.5) * Math.cos(a),
        y + (rise + thick * 0.5) * Math.sin(a),
        z,
        thick,
        Math.hypot(r * Math.sin(a), rise * Math.cos(a)) * 0.183 + thick * 0.088,
        0.22,
        j === 8 ? cream : tint,
        0,
        Math.atan2(r * Math.sin(a), rise * Math.cos(a)),
      );
    }
  }
  function doorway(x: number, y: number, z: number, w: number, h: number, a = 0, tint = cream) {
    const u = Math.sin(a),
      v = Math.cos(a);
    box(x, y + h * 0.5 - 0.12, z, w + 0.22, h + 0.32, 0.16, coal, a);
    panes.face(6, x + u * 0.1, y + h * 0.5, z + v * 0.1, w, h, a);
    for (const s of [-1, 1]) {
      const dx = s * (w / 2 + 0.165);
      box(x + dx * v, y + h * 0.5 - 0.08, z - dx * u, 0.22, h + 0.28, 0.34, tint, a);
      box(x + s * 0.11 * v + u * 0.14, y + 1.13, z - s * 0.11 * u + v * 0.14, 0.047, 0.36, 0.08, cream, a);
    }
    box(x, y + h + 0.17, z, w + 0.8, 0.29, 0.4, tint, a);
  }

  // Woodbury. CU Coloradan's 2018 entrance and historic campus plan show
  // rough pale masonry, red sandstone courses and a high half-round light.
  const wy = grade(W, -55.12),
    pale = 0xfffff6;
  shell(woodbury, wy + 11.75, pale);
  hip(-125.1, wy + 11.73, -61.37, 27.25, 13.68, 4.37, true);
  hip(-110.32, wy + 11.71, -61.76, 5.11, 6.87, 2.4, true);
  for (const side of [-1, 1]) {
    const z = side > 0 ? -55.08 : -67.68,
      a = side > 0 ? 0 : pi;
    const cx = side > 0 ? W : -125.07;
    for (const h of [0.43, 1.25, 7.89, 11.43]) box(-125.1, wy + h, z, 26, 0.24, 0.24, rust);
    for (const sign of [-1, 1]) {
      for (const dist of [3.61, 6.12, 8.18, 10.86]) {
        const x = cx + sign * dist;
        for (const [i, y] of [2.67, 6.21, 9.44].entries()) {
          windowAt(x, wy + y, z, 1.17, 2.12, a, i === 2 ? 1 : 0, rust);
          if (i === 2 && side > 0) arc(x, wy + y + 0.57, z, 0.575, 0.16, rust, 0.48);
        }
      }
      stone(cx + sign * 2.29, wy + 7.25, z, 0.59, 9.11, 0.46, pale);
      pillar(cx + sign * 2.28, wy + 10.18, z, 0.43, 4.24, cream);
      paint(ornament, new ConeGeometry(0.62, 1.85, 12).translate(cx + sign * 2.28, wy + 13.15, z), bronze);
      for (const dx of [5.19, 9.01]) {
        const px = cx + sign * dx;
        box(px, wy + 12.94, z - side * 1.89, 3.26, 2.22, 1.6, bronze);
        panes.face(5, px, wy + 13.26, z - side * 1.04, 2.92, 1.31, a);
        box(px, wy + 14.08, z - side * 1.84, 3.56, 0.22, 1.96, coal);
      }
    }
    for (let i = -20; i <= 20; i++) box(cx + i * 0.591, wy + 7.66, z, 0.23, 0.19, 0.21, rust);
    box(cx, wy + 9.12, z + side * 0.035, 1.64, 1.61, 0.21, cream);
    box(cx, wy + 9.12, z + side * 0.147, 1.28, 1.28, 0.16, rust, 0, pi / 4);
    box(cx, wy + 9.12, z + side * 0.226, 0.98, 0.98, 0.13, cream, 0, pi / 4);
    doorway(cx, grade(cx, z), z + side * 0.12, 1.74, 3.39, a, rust);
    panes.face(8, cx, wy + 3.62, z + side * 0.34, 3.15, 0.48, a);
    panes.face(2, cx, wy + 5.98, z + side * 0.14, 3.2, 1.78, a);
    arc(cx, wy + 5.13, z + side * 0.11, 1.56, 0.43, rust, 1.68);
    box(cx, wy + 5.13, z + side * 0.16, 3.62, 0.21, 0.51, rust);
    for (let i = -4; i <= 4; i++) box(cx + i * 0.35, wy + 4.53, z + side * 0.13, 0.19, 0.89, 0.38, rust);
    for (const y of [4.11, 4.6, 4.97]) box(cx, wy + y, z + side * 0.16, 3.28, 0.15, 0.49, rust);
    for (const sign of [-1, 1]) {
      pillar(cx + sign * 1.32, wy + 1.97, z + side * 0.1, 0.19, 2.17, 0x966959);
      for (const y of [0.83, 3.14]) box(cx + sign * 1.33, wy + y, z + side * 0.1, 0.53, 0.29, 0.47, rust);
    }
    box(cx, wy + 11.55, z + side * 0.08, 4.21, 0.36, 0.51, bronze);
    stone(cx, wy + 12.1, z - side * 1.25, 3.4, 2.08, 2.89, pale);
    gable(cx, wy + 13.1, side > 0 ? z + 0.23 : z + 2.61, 3.59, 1.9, 2.84, true);
    panes.face(1, cx, wy + 12.88, z + side * 0.28, 1.22, 1.99, a);
  }
  for (const z of [-65.68, -62.55, -59.75, -56.94])
    for (const y of [2.67, 6.21, 9.44]) windowAt(-138.1, wy + y, z, 1.36, 2.14, -pi / 2, y > 8 ? 1 : 0, rust);

  // Four Ionic columns and a dark pediment, following the broad south stairs
  // and inscription in CU's Guggenheim Geography comparison photographs.
  const gy = grade(G, 70),
    gz = 65.69,
    landing = gy + 2.14;
  shell(guggenheim, gy + 11.88, 0xfff6d8);
  hip(-287.95, gy + 11.87, 56.89, 38.24, 18.9, 4.41, true);
  hip(-288, gy + 11.89, 47.31, 12.35, 5.31, 1.71, true);
  for (const y of [2.19, 6.92, 11.28, 11.55]) {
    box(-287.95, gy + y, 56.97, 36.93, 0.18, 17.68, y > 11.45 ? coal : cream);
  }
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const x = s > 0 ? -269.56 : -306.34,
        z = 56.95 + i * 3.32;
      for (const y of [1.11, 4.47, 8.92]) windowAt(x, gy + y, z, 1.52, y < 2 ? 1.15 : 2.64, (s * pi) / 2, 0);
    }
    for (const d of [3.32, 6.54, 9.81, 13.08, 16.34]) {
      const x = G + s * d;
      for (const y of [1.1, 4.43, 8.9]) {
        if (d > 4 || y > 2) windowAt(x, gy + y, gz, 1.52, y < 2 ? 1.14 : 2.64);
        windowAt(x, gy + y, 48.53 + (x + 300) * -0.014 - (d < 6 ? 3.32 : 0), 1.54, y < 2 ? 1.14 : 2.64, pi);
      }
    }
  }
  for (let i = -28; i <= 28; i++) box(G + i * 0.66, gy + 11.54, 66.08, 0.19, 0.32, 0.61, cream);
  windowAt(G, gy + 8.9, gz, 1.51, 2.64);
  doorway(G, landing, gz, 2.12, 3.18);
  stone(G, gy + 0.56, 67.01, 10.23, 3.12, 2.91, 0xfff7db);
  box(G, landing - 0.08, 67.06, 10.37, 0.23, 3.12, cream);
  // The deep eave shadows the entire run. Keep a thin contrasting
  // nosing so the individual steps still read from the south lawn.
  for (let i = 0; i < 12; i++) {
    const y = gy - 0.09 + i * 0.184,
      z = 72.77 - i * 0.375;
    box(G, y, z, 9.17, 0.42, 0.41, 0xb29f89);
    box(G, y + 0.195, z + 0.04, 9.19, 0.053, 0.39, cream);
  }
  for (const s of [-1, 1]) {
    for (const d of [1.38, 4.12]) {
      const x = G + s * d;
      pillar(x, gy + 6.36, 68, 0.47, 8.44, cream);
      for (const [y, r] of [
        [2.24, 0.59],
        [2.44, 0.535],
        [10.42, 0.56],
        [10.62, 0.66],
      ])
        pillar(x, gy + y, 68, r, 0.18, cream);
      for (const t of [-1, 1]) {
        for (const r of [0.256, 0.146])
          paint(
            ornament,
            new CylinderGeometry(r, r, r > 0.2 ? 0.8 : 0.89, 12)
              .rotateX(pi / 2)
              .translate(x + t * 0.47, gy + 10.51, 68),
            r > 0.2 ? cream : 0x9a7d5c,
          );
      }
    }
    for (const d of [1.56, 4.31]) {
      for (const [y, z] of [
        [gy + 0.39, 72.16],
        [gy + 1.17, 70.59],
        [gy + 2.03, 68.84],
      ])
        box(G + s * d, y + 0.27, z, 0.07, 1.23, 0.07, coal);
      box(G + s * d, gy + 2.01, 70.52, 5.01, 0.083, 0.076, coal, pi / 2, 0.457);
    }
    stone(G + s * 4.84, gy + 0.69, 70.52, 0.55, 2.54, 4.18, 0xfff4cc);
    box(G + s * 4.84, gy + 1.97, 70.52, 0.61, 0.14, 4.26, cream);
  }
  box(G, gy + 11.16, 67, 10.52, 0.95, 3.42, cream);
  panes.face(9, G, gy + 11.19, 68.75, 8.85, 0.55);
  box(G, gy + 11.83, 67, 11.49, 0.42, 3.97, coal);
  gable(G, gy + 12.02, 68.88, 11.6, 2.62, 3.8, true);
  for (let i = -12; i <= 12; i++) box(G + i * 0.439, gy + 11.75, 69, 0.175, 0.16, 0.24, cream);
  paint(
    ornament,
    new CylinderGeometry(0.42, 0.42, 0.18, 18).rotateX(pi / 2).translate(G, gy + 13.02, 68.92),
    bronze,
  );
  paint(
    ornament,
    new CylinderGeometry(0.27, 0.27, 0.19, 18).rotateX(pi / 2).translate(G, gy + 13.02, 68.95),
    cream,
  );

  // Hellems. Tall gridded lights run across two floors on the north front.
  // The paired towers above the courtyard break the long tile ridge.
  const hy = grade(H, 109.82);
  shell(hellems, hy + 11.57, 0xfff1ed);
  hip(H, hy + 11.55, 118.36, 81.69, 18.15, 3.5);
  for (const s of [-1, 1]) {
    const wing = s > 0 ? -132.74 : -192.05;
    hip(wing, hy + 11.55, 143.13, 16.45, 70.54, 3.09);
    hip(wing + s * 1.03, hy + 11.61, 115.87, 19.04, 16.53, 3.38);
    for (let j = 0; j < 5; j++) {
      const x = H + s * (4.02 + j * 3.77);
      windowAt(x, hy + 6.36, 109.63, 2.43, 7.84, pi, 4);
      box(x, hy + 6.12, 109.49, 2.42, 0.49, 0.09, coal);
      box(x, hy + 6.21, 109.431, 2.42, 0.088, 0.04, bronze);
      windowAt(x, hy + 1.19, 109.63, 1.96, 1.23, pi, 5);
      box(x, hy + 10.59, 109.69, 2.69, 0.45, 0.33, cream);
    }
    for (const y of [2.18, 6.07, 10.45])
      box(H + s * 31.11, hy + y, s > 0 ? 108.09 : 108.44, 18.19, 0.14, 0.21, cream);
    for (let j = 0; j < 5; j++) {
      const x = H + s * (24.51 + j * 3.28);
      for (const y of [1.27, 4.59, 9.04])
        windowAt(x, hy + y, s > 0 ? 108.05 : 108.39, 1.56, y < 2 ? 1.52 : 2.47, pi, 5);
    }
    for (let j = 0; j < 13; j++) {
      const z = 129.65 + j * 3.67;
      const inner = s > 0 ? -140.65 + (z - 129) * 0.004 : -184.51 + (z - 129) * 0.004;
      const outer =
        s > 0
          ? z < 162
            ? -125.04 + (z - 123) * 0.004 + 0.052
            : -127.77
          : z < 159
            ? -199.72 + (z - 123) * 0.004
            : -197.02;
      for (const y of [1.43, 4.98, 9.16]) {
        windowAt(inner, hy + y, z, 1.43, y < 2 ? 1.44 : 2.36, (-s * pi) / 2, 5);
        if (!(s < 0 && Math.abs(z - 160.86) < 2 && y < 3))
          windowAt(outer, hy + y, z, 1.35, y < 2 ? 1.56 : 2.32, (s * pi) / 2, 5);
      }
    }
    for (let j = -1; j <= 1; j++)
      for (const y of [1.21, 4.72, 9.03])
        windowAt(
          (s > 0 ? -134.01 : -190.68) + j * 3.2,
          hy + y,
          s > 0 ? 177.89 : 177.29,
          1.64,
          y < 2 ? 1.43 : 2.3,
          0,
          5,
        );
    for (const x of [H + s * 8.9, H + s * 12.3, H + s * 15.7, H + s * 19.1])
      for (const y of [1.48, 4.99, 9.2]) windowAt(x, hy + y, 126.81, 1.35, y < 2 ? 1.38 : 2.23, 0, 5);
  }
  doorway(H, hy, 109.66, 2.67, 4.2, pi);
  panes.face(10, H, hy + 4.85, 109.43, 3.14, 0.56, pi);
  windowAt(H, hy + 7.93, 109.62, 2.48, 3.67, pi, 5);
  for (const [x, z, a] of [
    [-122.26, 120.48, pi / 2],
    [-201.35, 115.99, -pi / 2],
    [-197.05, 160.86, -pi / 2],
    [-127.79, 164.25, pi / 2],
  ]) {
    doorway(x, grade(x, z), z, 1.72, 2.77, a);
  }
  stone(H, hy + 12.97, 131.8, 12.07, 4.19, 11.51, 0xfff1ed);
  hip(H, hy + 14.98, 131.86, 12.51, 11.87, 2.79);
  for (const s of [-1, 1]) {
    const x = H + s * 4.61;
    stone(H + s * 4.94, hy + 13.37, 137.94, 1.79, 3.95, 0.72, 0xfff1ed);
    box(H + s * 4.94, hy + 15.38, 137.94, 1.98, 0.18, 1.01, cream);
    stone(x, hy + 15.42, 126.88, 2.85, 8.86, 3.25, 0xfff1ed);
    hip(x, hy + 19.78, 126.88, 3.32, 3.73, 0.78);
    for (const dx of [-0.56, 0.56]) {
      windowAt(x + dx, hy + 18.52, 125.14, 0.61, 1.01, pi, 1);
      windowAt(x + dx, hy + 18.52, 128.59, 0.61, 1.01, 0, 1);
    }
    for (const h of [17.34, 19.57]) box(x, hy + h, 126.89, 3.03, 0.18, 3.39, cream);
    windowAt(H + s * 3.62, hy + 7.62, 138.17, 1.98, 4.87, 0, 3);
  }
  windowAt(H, hy + 12.17, 138.17, 2.17, 3.29, 0, 3);
  for (const y of [6.21, 10.63, 14.98]) box(H, hy + y, 138.13, 11.83, 0.17, 0.31, cream);
  box(H, hy + 9.91, 138.14, 5.1, 0.35, 0.26, cream);
  for (const s of [-1, 1])
    for (const y of [2.93, 7.14]) windowAt(H + s * 5.94, hy + y, 138.16, 1.31, 2.36, 0, 5);

  // Stage and timber seating in the Mary Rippon court. Individual rows
  // share the trim batch and follow the same sectors as their barriers.
  const y = grade(H, 145);
  slab(stage, y - 1.06, y + 0.78, 0xffeaca);
  for (let j = 0; j < 12; j++) {
    const a = stage[j + 2],
      b = stage[j + 3];
    box(
      (a.x + b.x) / 2,
      y + 0.796,
      (a.z + b.z) / 2,
      Math.hypot(a.x - b.x, a.z - b.z) + 0.08,
      0.11,
      0.18,
      cream,
      Math.atan2(a.z - b.z, b.x - a.x),
    );
  }
  // A freestanding light bridge above the empty outdoor stage.
  for (const h of [7.13, 7.66]) box(H, y + h, 143.53, 12.37, 0.086, 0.09, coal);
  for (let i = 0; i < 24; i++) {
    const x = H + (i - 11.5) * 0.51;
    box(x, y + 7.39, 143.53, 0.75, 0.055, 0.064, coal, 0, (i % 2 ? 1 : -1) * 0.8);
    if (i % 3 === 1) {
      box(x, y + 6.88, 143.53, 0.29, 0.47, 0.32, coal);
      box(x, y + 6.84, 143.72, 0.21, 0.21, 0.075, 0xefcd94);
    }
  }
  for (const s of [-1, 1]) {
    for (const dx of [5.87, 6.18]) box(H + s * dx, y + 4.2, 143.53, 0.096, 6.97, 0.11, coal);
    for (let j = 0; j < 11; j++)
      box(H + s * 6.02, y + 1.23 + j * 0.6, 143.53, 0.69, 0.069, 0.1, coal, 0, (j % 2 ? 1 : -1) * 1.09);
    box(H + s * 3.91, y + 3.44, 138.87, 3.04, 4.61, 0.19, 0x9e4934);
    for (const d of [2.41, 5.42]) box(H + s * d, y + 3.15, 139, 0.32, 5.12, 0.37, bronze);
    box(H + s * 3.91, y + 5.65, 139, 3.55, 0.31, 0.42, bronze);
    for (let j = 0; j < 6; j++) box(H + s * 3.91, y + 1.29 + j * 0.67, 139, 2.93, 0.36, 0.27, bronze);
  }
  box(H, y + 4.75, 139, 5.23, 0.68, 0.44, bronze);
  panes.face(11, H, y + 4.75, 139.25, 4.82, 0.61);
  doorway(H, y + 0.78, 138.18, 2.08, 3.14);
  for (const [index, [lo, hi]] of banks.entries()) {
    const last = historicRings[index + 2];
    slab(last, y - 1, y + 0.04, 0xbdb3a3);
    for (let i = 0; i < 13; i++) {
      const radius = 8.5 + i * 1.03;
      const top = y + 0.12 + i * 0.097;
      for (let j = 0; j < 4; j++) {
        const angle = lo + ((hi - lo) * (j + 0.5)) / 4;
        const { x, z } = polar(radius, angle);
        const width = (radius * (hi - lo)) / 4;
        paint(
          walls,
          new BoxGeometry(width * 1.071, top - y, 1.072).rotateY(angle).translate(x, (top + y) / 2, z),
          0xbfb7ab,
        );
        box(x, top + 0.41, z, width * 0.94, 0.091, 0.42, i % 2 ? 0xa35a3a : 0x984f36, angle);
        box(x, top + 0.21, z, 0.1, 0.42, 0.37, coal, angle);
        const back = polar(radius + 0.22, angle);
        box(back.x, top + 0.57, back.z, 0.085, 0.51, 0.079, coal, angle);
        box(back.x, top + 0.74, back.z, width * 0.96, 0.26, 0.084, 0xaa603c, angle);
      }
    }
  }
  const boxes = new InstancedMesh(
    new BoxGeometry(),
    new MeshStandardMaterial({ roughness: 0.68 }),
    frames.length,
  );
  frames.forEach((m, i) => {
    boxes.setMatrixAt(i, m);
    boxes.setColorAt(i, colors[i]);
  });
  boxes.castShadow = boxes.receiveShadow = true;
  group.add(boxes, panes.build());
  for (const parts of [walls, roofs, ornament]) {
    const geometry = mergeGeometries(parts);
    let material: MeshStandardMaterial;
    if (parts === ornament) material = new MeshStandardMaterial({ roughness: 0.74 });
    else {
      const tile = parts === roofs;
      projectFinish(geometry, tile ? "tile" : "sandstone");
      const source = buildings.getObjectByName(tile ? "terracotta-roofs" : "sandstone-walls") as Mesh<
        BufferGeometry,
        MeshStandardMaterial
      >;
      material = source.material.clone();
      material.color.setHex(tile ? 0xf8e3df : 0xfff9f6);
    }
    material.vertexColors = true;
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}
