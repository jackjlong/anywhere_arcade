import { parking } from "./parking.ts";
import { basin, fountainWater } from "./trumbo.ts";
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Grade = (x: number, z: number) => number;

// Projecting Imig stair glazing and Farrand balcony trim extend slightly
// past the survey. Keep both the walker and camera off the facade.
export const fieldThresholds = [
  [
    [197.2, 288.2],
    [199.57, 288.2],
    [199.57, 304.91],
    [197.2, 304.91],
  ],
  [
    [152.93, 338.66],
    [175.87, 338.66],
    [175.87, 339.55],
    [152.93, 339.55],
  ],
  [
    [426.04, 293.18],
    [427.41, 293.18],
    [427.41, 302.66],
    [426.04, 302.66],
  ],
].map((ring) => ring.map(([x, z]) => ({ x, z })));

// Low furniture casts shadows and blocks footsteps but allows the boom
// to pass above it. All lettering shares one texture and a single draw.
export function publicCourts(grade: Grade) {
  const group = new Group();
  group.name = "campus-courts";
  const rings: { x: number; z: number }[][] = [];
  const tall: typeof rings = [];
  const block = (x: number, z: number, w: number, d: number) =>
    rings.push(
      [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ].map(([u, v]) => ({ x: x + (u * w) / 2, z: z + (v * d) / 2 })),
    );
  const iron = 0x313338,
    stone = 0xc7ab8e;
  function batch(geo: BoxGeometry | IcosahedronGeometry | CylinderGeometry, capacity: number) {
    const mesh = new InstancedMesh(geo, new MeshStandardMaterial({ roughness: 0.8 }), capacity);
    group.add(mesh);
    mesh.count = 0;
    mesh.castShadow = mesh.receiveShadow = true;
    return (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      tint: number,
      yaw = 0,
      pitch = 0,
      roll = 0,
    ) => {
      if (mesh.count >= capacity) throw new Error("Court instance overflow");
      mesh.setMatrixAt(
        mesh.count,
        new Matrix4()
          .makeRotationY(yaw)
          .multiply(new Matrix4().makeRotationX(pitch))
          .multiply(new Matrix4().makeRotationZ(roll))
          .scale(new Vector3(w, h, d))
          .setPosition(x, y, z),
      );
      mesh.setColorAt(mesh.count++, new Color(tint));
    };
  }
  const box = batch(new BoxGeometry(), 1200),
    round = batch(new CylinderGeometry(1, 1, 1, 12), 540);
  const crown = batch(new IcosahedronGeometry(1, 0), 800);
  const shade = batch(new ConeGeometry(1, 1, 8), 8);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  const rows = 10;
  canvas.height = 256 * rows;
  const ctx = canvas.getContext("2d")!;
  const faces: PlaneGeometry[] = [];
  function lettering(name: string, x: number, y: number, z: number, w: number, h: number, a = 0) {
    const i = faces.length;
    ctx.fillStyle = "#352c27";
    ctx.fillRect(0, i * 256, 1024, 256);
    ctx.fillStyle = "#c49557";
    ctx.fillRect(20, i * 256 + 16, 984, 8);
    ctx.fillStyle = "#ffefcd";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 94px Georgia, serif";
    // WebKit can drop a whole line when fillText's maxWidth is exceeded.
    ctx.save();
    ctx.translate(512, i * 256 + 134);
    ctx.scale(Math.min(1, 952 / ctx.measureText(name).width), w > 5 ? 1.56 : 1);
    ctx.fillText(name, 0, 0);
    ctx.restore();
    const face = new PlaneGeometry(w, h);
    const uv = face.getAttribute("uv");
    for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (i + 0.01 + 0.98 * (1 - uv.getY(j))) / rows);
    face.rotateY(a).translate(x, y, z);
    faces.push(face);
  }
  function sign(name: string, x: number, z: number, a = 0) {
    const y = grade(x, z);
    const u = Math.cos(a),
      v = Math.sin(a);
    for (const s of [-1, 1]) box(x + u * s, y + 0.6, z - v * s, 0.09, 1.59, 0.09, iron, a);
    box(x, y + 1, z, 2.44, 0.73, 0.14, iron, a);
    lettering(name, x + v * 0.076, y + 1, z + u * 0.076, 2.36, 0.64, a);
    block(x, z, Math.abs(u) * 2.45 + 0.12, Math.abs(v) * 2.45 + 0.12);
  }
  lettering("CENTER FOR COMMUNITY", 501.86, grade(501.86, 448.75) + 5.2, 447.195, 7.63, 0.5, Math.PI);
  lettering("WARNER IMIG MUSIC", 159.72, grade(162, 338.84) + 3.91, 339.51, 5.55, 0.72);
  lettering("FARRAND HALL", 426.18, grade(426.49, 298.08) + 3.53, 298.08, 4.4, 0.47, -Math.PI / 2);
  sign("Macky Auditorium", -154.75, -99.5);
  sign("Baker Hall", 265, 243);
  sign("Sewall Hall", 5.6, -171);
  sign("Farrand Field", 362, 292, -Math.PI / 2);
  sign("Old Main", -205.6, -39.9);
  sign("Varsity Lake", -280.4, -106.3, Math.PI / 2 - 0.42);
  // Shallow stone planting beds in front of the twin bays at Macky.
  let seed = 2781;
  const random = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;
  function bed(x: number, z: number, w: number) {
    const y = grade(x, z);
    block(x, z, w, 1.1);
    box(x, y + 0.13, z, w, 0.51, 1.1, 0xae7355);
    box(x, y + 0.4, z, w + 0.12, 0.09, 1.2, stone);
    box(x, y + 0.45, z, w - 0.2, 0.04, 0.93, 0x412b25);
    for (let i = 0; i < w * 4; i++) {
      const px = x - w / 2 + 0.24 + random() * (w - 0.48),
        pz = z + (random() - 0.5) * 0.7;
      const h = 0.23 + random() * 0.35;
      crown(px, y + 0.5 + h * 0.3, pz, 0.38, h, 0.38, random() > 0.5 ? 0x485725 : 0x667c37, i);
      crown(px, y + 0.48 + h * 1.2, pz, 0.12, 0.1, 0.11, random() > 0.42 ? 0xe49628 : 0xb73732, i);
    }
  }
  for (const s of [-1, 1]) {
    bed(-162.45 + s * 11.8, -111.1, 13);
    bed(-162.45 + s * 6.24, -117.6, 3);
  }
  // UMC south terrace. Leave the pathway between the mapped south doors
  // clear. Keep the canopy high enough for the camera at normal pitch.
  const door = -61.69,
    sill = grade(door, 238.84);
  // Leave space above the compressed jump camera under the canopy.
  const canopy = sill + 5.27;
  box(door, canopy, 240.44, 8.85, 0.16, 3.44, iron);
  box(door, canopy + 0.15, 240.44, 9, 0.14, 3.55, stone);
  lettering("UNIVERSITY MEMORIAL CENTER", door, canopy - 0.1, 242.256, 8.84, 0.54);
  box(door, canopy - 0.11, 242.17, 8.9, 0.58, 0.12, iron);
  for (const side of [-1, 1]) {
    const x = door + side * 4;
    box(x, sill + 2.5, 241.83, 0.32, 5.58, 0.32, iron);
    box(x, sill + 0.26, 241.83, 0.55, 0.88, 0.55, stone);
    block(x, 241.83, 0.55, 0.55);
    tall.push(rings[rings.length - 1]);
    bed(door + side * 5.7, 242.29, 2.44);
  }
  // Fixed picnic tables, four individual seats on steel pedestals.
  for (const x of [-75.5, -70.2, -54.1, -49.1]) {
    const z = x < -60 ? 246 : 245.6;
    const y = grade(x, z);
    block(x, z, 2.24, 2.24);
    tall.push(rings[rings.length - 1]);
    round(x, y + 0.34, z, 0.095, 0.89, 0.095, iron);
    round(x, y + 0.77, z, 0.81, 0.085, 0.81, 0x756453);
    round(x, y + 1.56, z, 0.031, 1.68, 0.031, iron);
    shade(x, y + 2.46, z, 1.6, 0.55, 1.6, x < -73 || x > -52 ? 0xe7bc61 : 0xe4d7b2);
    round(x, y + 2.18, z, 1.48, 0.06, 1.48, 0xa38051);
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * i) / 2 + 0.22;
      const px = x + Math.sin(a) * 1.04,
        pz = z + Math.cos(a) * 1.04;
      round(px, y + 0.16, pz, 0.054, 0.54, 0.054, iron);
      round(px, y + 0.46, pz, 0.24, 0.078, 0.24, 0x493c32);
    }
  }
  // Trumbo Fountain Court. Three inset courses rise just above the sloping
  // plaza. Keep a level water surface rather than following the terrain.
  const { x: fx, z: fz, w: fw, d: fd } = basin;
  const waterY = grade(fx, fz) + 0.23;
  block(fx, fz, fw, fd);
  box(fx, waterY - 0.36, fz, fw, 0.68, fd, 0xb39171);
  for (let i = 0; i < 3; i++) {
    const w = fw - i * 0.72,
      d = fd - i * 0.72;
    const cap = waterY + 0.34 - 0.14 * i;
    for (const sign of [-1, 1]) {
      box(fx, cap - 0.25, fz + (sign * (d - 0.36)) / 2, w, 0.5, 0.36, stone);
      box(fx + (sign * (w - 0.36)) / 2, cap - 0.25, fz, 0.36, 0.5, d - 0.72, stone);
    }
  }
  fountainWater(group, waterY);
  for (const x of [-82, -76, -66, -60]) {
    const z = 141,
      y = grade(x, z);
    block(x, z, 2.1, 2.1);
    round(x, y + 0.35, z, 0.085, 0.85, 0.085, iron);
    round(x, y + 0.8, z, 0.75, 0.074, 0.75, iron);
    for (const s of [-1, 1]) {
      round(x + 0.99 * s, y + 0.19, z, 0.052, 0.55, 0.052, iron);
      round(x + 0.99 * s, y + 0.48, z, 0.24, 0.08, 0.24, iron);
      box(x + 1.2 * s, y + 0.69, z, 0.065, 0.48, 0.43, iron);
    }
  }
  // Low, irregular plantings flank the residence walks. The flowers
  // frame the pale columns while leaving the center path clear.
  for (const [x, z, w] of [
    [383.15, 184.6, 6],
    [383.15, 181.4, 2],
    [258.25, 370, 5],
  ]) {
    for (const side of [-1, 1])
      for (let i = 0; i < w * 4; i++) {
        const px = x + side * (2.5 + i * 0.25),
          pz = z + random() * 0.92;
        const h = 0.29 + random() * 0.31;
        const base = grade(px, pz);
        crown(px, base + h * 0.47, pz, 0.5, h, 0.54, random() < 0.5 ? 0x62772c : 0x4d6923, i);
        crown(px, base + h, pz, 0.145, 0.11, 0.16, random() < 0.75 ? 0xefab28 : 0xb5412e, i);
      }
  }
  const parked: typeof rings = [];
  parking(grade, box, round, parked);
  rings.push(...parked);
  tall.push(...parked);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const text = new Mesh(mergeGeometries(faces), new MeshStandardMaterial({ map }));
  text.receiveShadow = true;
  group.add(text);
  return { group, rings, tall };
}
