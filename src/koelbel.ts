import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];

export const koelbelId = 136249436;
export const rustandyId = 1000962570;
export const leedsIds = new Set([koelbelId, rustandyId]);

const koelbel = sites.find((site) => site.id === koelbelId)!;
const rustandy = sites.find((site) => site.id === rustandyId)!;

function ringOf(ring: Ring) {
  return ring.map(([x, z]) => ({ x, z }));
}

export const koelbelRing = ringOf(koelbel.ring);
export const rustandyRing = ringOf(rustandy.ring);
export const leedsRings = [koelbelRing, rustandyRing];

function footprint(ring: Ring) {
  const shape = new Shape();
  for (const [i, [x, z]] of ring.entries()) {
    if (i) shape.lineTo(x, -z);
    else shape.moveTo(x, -z);
  }
  return shape;
}

function paintStone(geometry: BufferGeometry, rose = 1, lift = 0) {
  const p = geometry.getAttribute("position");
  const colors: number[] = [];
  const tint = new Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const course = Math.floor(y * 2.05 + Math.sin(x * 0.41 + z * 0.33) * 0.35);
    const ashlar = Math.abs(Math.sin(x * 1.18 + z * 1.07 + course * 0.61) * Math.cos(y * 2.4 + x * 0.2));
    const n = Math.abs(Math.sin(x * 7.1 + z * 5.4 + y * 1.7));
    const m = Math.abs(Math.sin(x * 2.1 - z * 3.2 + y * 1.1));
    const buff = Math.abs(Math.sin(x * 0.73 - z * 0.58 + course * 0.19));
    const roseMix = 0.12 + ashlar * 0.22 + n * 0.08;
    tint.setRGB(
      (0.74 + roseMix * 0.26 + buff * 0.08 + lift) * rose,
      0.58 + ashlar * 0.1 + buff * 0.12 + (1 - m) * 0.06 + lift * 0.7,
      0.46 + (1 - n) * 0.08 + buff * 0.1 + lift * 0.55,
    );
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
}

function extrudeWalls(ring: Ring, foundation: number, eave: number, finish: "sandstone" | "tile" = "sandstone") {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: eave - foundation,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, foundation, 0);
  geometry.computeVertexNormals();
  projectFinish(geometry, finish);
  if (finish === "sandstone") paintStone(geometry);
  return geometry;
}

function slabRoof(ring: Ring, y: number, thickness: number) {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: thickness,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, y, 0);
  geometry.computeVertexNormals();
  return geometry;
}

function hipRect(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  eave: number,
  rise: number,
  overhang = 0.48,
) {
  const xa = Math.min(x0, x1) - overhang;
  const xb = Math.max(x0, x1) + overhang;
  const za = Math.min(z0, z1) - overhang;
  const zb = Math.max(z0, z1) + overhang;
  const cx = (xa + xb) / 2;
  const cz = (za + zb) / 2;
  const longX = xb - xa >= zb - za;
  const inset = Math.min(xb - xa, zb - za) * 0.5;
  const ridge = eave + rise;
  const positions: number[] = [];
  const indices: number[] = [];
  const push = (x: number, y: number, z: number) => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const a = push(xa, eave, za);
  const b = push(xb, eave, za);
  const c = push(xb, eave, zb);
  const d = push(xa, eave, zb);
  let r0: number;
  let r1: number;
  if (longX) {
    r0 = push(xa + inset, ridge, cz);
    r1 = push(xb - inset, ridge, cz);
    indices.push(a, b, r1, a, r1, r0, b, c, r1, c, d, r0, c, r0, r1, d, a, r0);
  } else {
    r0 = push(cx, ridge, za + inset);
    r1 = push(cx, ridge, zb - inset);
    indices.push(a, b, r0, b, c, r1, b, r1, r0, c, d, r1, d, a, r0, d, r0, r1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  projectFinish(geometry, "tile");
  return geometry;
}

function gableRoof(
  cx: number,
  south: number,
  width: number,
  depth: number,
  eave: number,
  rise: number,
  overhang = 0.42,
) {
  const hw = width / 2 + overhang;
  const north = south - depth - overhang;
  const face = south + overhang;
  const ridge = eave + rise;
  const positions = [
    cx - hw, eave, face, cx + hw, eave, face, cx, ridge, face,
    cx - hw, eave, north, cx + hw, eave, north, cx, ridge, north,
  ];
  const indices = [0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2, 0, 3, 4, 0, 4, 1];
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  projectFinish(geometry, "tile");
  return geometry;
}

function gableWall(cx: number, z: number, width: number, eave: number, rise: number, thickness = 0.38) {
  const hw = width / 2;
  const z0 = z - thickness / 2;
  const z1 = z + thickness / 2;
  const positions: number[] = [];
  const indices: number[] = [];
  const cols = 10;
  const rows = 8;
  const face = (zFace: number, flip: boolean) => {
    const base = positions.length / 3;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      const y = eave + rise * t;
      const half = hw * (1 - t);
      for (let c = 0; c <= cols; c++) {
        const x = cx - half + (2 * half * c) / cols;
        positions.push(x, y, zFace);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = base + r * (cols + 1) + c;
        const b = a + 1;
        const d = a + cols + 1;
        const e = d + 1;
        if (flip) indices.push(a, d, b, b, d, e);
        else indices.push(a, b, d, b, e, d);
      }
    }
  };
  face(z1, false);
  face(z0, true);
  const left = positions.length / 3;
  positions.push(cx - hw, eave, z1, cx - hw, eave, z0, cx, eave + rise, z1, cx, eave + rise, z0);
  indices.push(left, left + 2, left + 1, left + 1, left + 2, left + 3);
  const right = positions.length / 3;
  positions.push(cx + hw, eave, z1, cx + hw, eave, z0, cx, eave + rise, z1, cx, eave + rise, z0);
  indices.push(right, right + 1, right + 2, right + 1, right + 3, right + 2);
  const sill = positions.length / 3;
  positions.push(cx - hw, eave, z1, cx + hw, eave, z1, cx - hw, eave, z0, cx + hw, eave, z0);
  indices.push(sill, sill + 2, sill + 1, sill + 1, sill + 2, sill + 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  projectFinish(geometry, "sandstone");
  paintStone(geometry, 1.02);
  return geometry;
}

function halfRoundBalcony(radius: number, thickness: number) {
  const shape = new Shape();
  shape.moveTo(-radius, 0);
  shape.absarc(0, 0, radius, Math.PI, 0, false);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { bevelEnabled: false, depth: thickness, curveSegments: 28 });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function octagonPrism(radius: number, height: number, y0: number) {
  const geometry = new CylinderGeometry(radius, radius * 1.015, height, 8);
  geometry.translate(0, y0 + height / 2, 0);
  geometry.computeVertexNormals();
  projectFinish(geometry, "sandstone");
  paintStone(geometry, 1.03);
  return geometry;
}

function lettering(text: string, fill: string, background: string, wide = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, wide, 192);
  ctx.fillStyle = fill;
  ctx.font = "600 92px Palatino, Times, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, wide / 2, 102);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 0.72, metalness: 0.04 });
}

function ashlarMap(buff = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = buff ? "#d2c0a4" : "#8f6a58";
  ctx.fillRect(0, 0, 512, 512);
  let y = 0;
  let row = 0;
  while (y < 520) {
    const h = 14 + ((row * 19 + 7) % 16);
    let x = row % 2 ? -18 - (row % 5) * 4 : -6;
    while (x < 520) {
      const w = 22 + ((row * 11 + Math.floor(x) * 5) % 34);
      const rose = buff ? 176 + ((row * 9 + x) % 34) : 128 + ((row * 13 + x) % 48);
      const green = buff ? 154 + ((row * 7 + x) % 26) : 98 + ((row * 5 + x) % 32);
      const blue = buff ? 126 + ((row * 4 + x) % 20) : 78 + ((row * 3 + x) % 24);
      ctx.fillStyle = `rgb(${rose},${green},${blue})`;
      ctx.fillRect(x + 1.2, y + 1.1, w - 2.4, h - 2.2);
      x += w;
    }
    y += h;
    row += 1;
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

function sashMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#1a1d1e";
  ctx.fillRect(0, 0, 128, 192);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const x = col * 60 + 6;
      const y = row * 60 + 6;
      const tint = ctx.createLinearGradient(x, y, x + 50, y + 52);
      tint.addColorStop(0, "#2a3134");
      tint.addColorStop(0.18, row === 0 ? "#8aa3b4" : "#5d6d78");
      tint.addColorStop(1, "#2c383e");
      ctx.fillStyle = tint;
      ctx.fillRect(x, y, 54, 52);
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshStandardMaterial({ map, roughness: 0.22, metalness: 0.18 });
}

function addMesh(
  group: Group,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  x: number,
  y: number,
  z: number,
  name?: string,
) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  if (name) mesh.name = name;
  group.add(mesh);
  return mesh;
}

type Batch = Matrix4[];

function put(batch: Batch, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0) {
  batch.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(sx, sy, sz)).setPosition(x, y, z));
}

function instances(batch: Batch, material: MeshStandardMaterial, name: string, shadow = true) {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, Math.max(1, batch.length));
  mesh.name = name;
  if (!batch.length) mesh.count = 0;
  batch.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

function panes(batch: Batch, material: MeshStandardMaterial, name: string) {
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), material, Math.max(1, batch.length));
  mesh.name = name;
  if (!batch.length) mesh.count = 0;
  batch.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

function eachWall(
  ring: Ring,
  visit: (wall: {
    x: number;
    z: number;
    length: number;
    ux: number;
    uz: number;
    ox: number;
    oz: number;
    yaw: number;
    mx: number;
    mz: number;
  }) => void,
) {
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const dx = xx - x;
    const dz = zz - z;
    const length = Math.hypot(dx, dz);
    if (length < 2.4) continue;
    const ux = dx / length;
    const uz = dz / length;
    const ox = uz;
    const oz = -ux;
    visit({
      x,
      z,
      length,
      ux,
      uz,
      ox,
      oz,
      yaw: Math.atan2(ox, oz),
      mx: (x + xx) / 2,
      mz: (z + zz) / 2,
    });
  }
}

// OSM traces the curved KOELBEL balcony as the south outline. Extruding that
// curve to the eave makes a cylinder; the balcony is a separate second-floor piece.
function koelbelMassing(ring: Ring) {
  return ring.filter(
    ([x, z]) => !(z > 376.18 && x > 627.4 && x < 636.3) && !(Math.abs(x - 624.7) < 0.05 && Math.abs(z - 375.94) < 0.05),
  );
}

function blocked(x: number, z: number) {
  if (Math.hypot(x - 631.86, z - 376.4) < 5.4) return true;
  if (x < 609.8 && z > 343.8 && z < 352.8) return true;
  if (x < 609.6 && z > 293.4 && z < 302.0) return true;
  if (x > 658.4 && z > 357.4 && z < 363.6) return true;
  return false;
}

export function createKoelbel(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "leeds-koelbel";
  const find = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return source as Mesh<BufferGeometry, MeshStandardMaterial>;
  };
  const stone = find("sandstone-walls").material.clone();
  stone.vertexColors = true;
  stone.map = ashlarMap(false);
  stone.color.set(0xffffff);
  stone.color.offsetHSL(0.02, 0.06, -0.02);
  const tile = find("terracotta-roofs").material.clone();
  tile.side = DoubleSide;
  const limestone = find("limestone-trim").material;
  const doorMat = find("doors").material;
  const glassMat = sashMaterial();
  const dark = new MeshStandardMaterial({ color: 0x2a2622, roughness: 0.62 });
  const concrete = new MeshStandardMaterial({ color: 0xc8c0b2, roughness: 0.82 });
  const iron = new MeshStandardMaterial({ color: 0x1a1917, roughness: 0.46, metalness: 0.38 });
  const rib = new MeshStandardMaterial({ color: 0x7a3228, roughness: 0.56 });
  const rustandyStone = find("sandstone-walls").material.clone();
  rustandyStone.vertexColors = true;
  rustandyStone.map = ashlarMap(true);
  rustandyStone.color.set(0xffffff);
  rustandyStone.color.offsetHSL(0.03, -0.08, 0.1);
  const curtain = new MeshStandardMaterial({
    color: 0xc5dbe4,
    roughness: 0.08,
    metalness: 0.18,
    transparent: true,
    opacity: 0.5,
  });
  const louver = new MeshStandardMaterial({ color: 0x2c2824, roughness: 0.76 });
  const eaveBoard = new MeshStandardMaterial({ color: 0x3a241c, roughness: 0.7 });
  const ridgeMat = new MeshStandardMaterial({ color: 0x8a3a2c, roughness: 0.6 });

  const massing = koelbelMassing(koelbel.ring);
  const grades = koelbel.ring.map(([x, z]) => ground(x, z));
  const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
  const foundation = Math.min(...grades) - 1.4;
  const story = 3.52;
  const eave = grade + 3 * story + 0.38;
  const westEave = eave - 0.32;
  const annexEave = eave - 0.62;

  const walls = new Mesh(extrudeWalls(massing, foundation, eave), stone);
  walls.name = "koelbel-walls";
  walls.castShadow = walls.receiveShadow = true;
  group.add(walls);

  const roofs: [number, number, number, number, number, number][] = [
    [602.28, 280.55, 616.55, 362.4, westEave, 2.85],
    [614.15, 277.85, 638.4, 352.15, eave, 3.05],
    [636.8, 279.4, 653.85, 351.4, eave - 0.18, 2.55],
    [645.85, 350.55, 661.28, 376.35, annexEave, 1.55],
    [616.85, 351.55, 646.95, 359.85, eave - 0.04, 2.15],
  ];
  for (const [x0, z0, x1, z1, y, rise] of roofs) {
    const roof = new Mesh(hipRect(x0, z0, x1, z1, y, rise), tile);
    roof.castShadow = roof.receiveShadow = true;
    roof.name = "koelbel-roof";
    group.add(roof);
  }

  const rustandyGrades = rustandy.ring.map(([x, z]) => ground(x, z));
  const rustandyGrade = rustandyGrades.reduce((sum, y) => sum + y, 0) / rustandyGrades.length;
  const rustandyFoundation = Math.min(...rustandyGrades) - 1.2;
  const rustandyStory = 3.78;
  const rustandyEave = rustandyGrade + 3 * rustandyStory + 0.22;
  const rustandyWalls = new Mesh(extrudeWalls(rustandy.ring, rustandyFoundation, rustandyEave), rustandyStone);
  paintStone(rustandyWalls.geometry, 1.06, 0.08);
  rustandyWalls.name = "rustandy-walls";
  rustandyWalls.castShadow = rustandyWalls.receiveShadow = true;
  group.add(rustandyWalls);
  const rustandyRoofMat = limestone.clone();
  rustandyRoofMat.color.offsetHSL(0.02, -0.06, 0.08);
  const rustandyRoof = new Mesh(slabRoof(rustandy.ring, rustandyEave, 0.22), rustandyRoofMat);
  rustandyRoof.name = "rustandy-roof";
  rustandyRoof.castShadow = rustandyRoof.receiveShadow = true;
  group.add(rustandyRoof);
  const rustandyParapet = new Mesh(slabRoof(rustandy.ring, rustandyEave + 0.22, 0.42), limestone);
  rustandyParapet.scale.set(1.006, 1, 1.006);
  group.add(rustandyParapet);

  const glass: Batch = [];
  const trim: Batch = [];
  const muntin: Batch = [];
  const courses: Batch = [];
  const rustandyGlass: Batch = [];
  const rustandyTrim: Batch = [];
  const rustandyMuntin: Batch = [];

  function surround(
    px: number,
    pz: number,
    yaw: number,
    ox: number,
    oz: number,
    y: number,
    w: number,
    h: number,
    cols = 2,
    rows = 3,
  ) {
    put(trim, px + ox * 0.03, y, pz + oz * 0.03, w + 0.46, h + 0.42, 0.16, yaw);
    put(glass, px + ox * 0.13, y, pz + oz * 0.13, w, h, 1, yaw);
    for (let c = 1; c < cols; c++) {
      const dx = (c / cols - 0.5) * w;
      put(muntin, px + ox * 0.16 + Math.cos(yaw) * dx, y, pz + oz * 0.16 - Math.sin(yaw) * dx, 0.038, h - 0.08, 0.028, yaw);
    }
    for (let r = 1; r < rows; r++) {
      const dy = (r / rows - 0.5) * h;
      put(muntin, px + ox * 0.16, y + dy, pz + oz * 0.16, w - 0.06, 0.034, 0.028, yaw);
    }
    put(trim, px + ox * 0.12, y - h / 2 - 0.14, pz + oz * 0.12, w + 0.58, 0.16, 0.26, yaw);
    put(trim, px + ox * 0.11, y + h / 2 + 0.13, pz + oz * 0.11, w + 0.5, 0.14, 0.2, yaw);
  }

  const gables = [
    { cx: 622.55, south: 376.08, width: 10.15 },
    { cx: 641.22, south: 376.12, width: 10.25 },
  ] as const;
  for (const gable of gables) {
    const roofMesh = new Mesh(gableRoof(gable.cx, gable.south + 0.18, gable.width + 0.55, 18.4, eave - 0.02, 4.85), tile);
    roofMesh.castShadow = roofMesh.receiveShadow = true;
    group.add(roofMesh);
    const face = new Mesh(gableWall(gable.cx, gable.south + 0.06, gable.width + 0.28, eave - 0.02, 4.72), stone);
    face.castShadow = face.receiveShadow = true;
    group.add(face);
    const back = new Mesh(gableWall(gable.cx, gable.south - 18.05, gable.width + 0.28, eave - 0.02, 4.72), stone);
    back.castShadow = back.receiveShadow = true;
    group.add(back);
    const ridge = new Mesh(new BoxGeometry(0.16, 0.12, 18.9), ridgeMat);
    ridge.position.set(gable.cx, eave + 4.88, gable.south - 9.05);
    group.add(ridge);
    for (const side of [-1, 1] as const) {
      const rake = new Mesh(new BoxGeometry(0.18, 0.16, Math.hypot(gable.width / 2 + 0.2, 4.72)), limestone);
      rake.position.set(gable.cx + side * (gable.width / 4), eave + 2.28, gable.south + 0.22);
      rake.rotation.z = side * Math.atan2(4.72, gable.width / 2);
      group.add(rake);
    }
  }
  const westGable = new Mesh(gableRoof(609.55, 370.05, 13.4, 14.8, westEave - 0.02, 3.55), tile);
  westGable.castShadow = westGable.receiveShadow = true;
  group.add(westGable);
  const westGableFace = new Mesh(gableWall(609.55, 369.92, 13.15, westEave - 0.02, 3.42), stone);
  westGableFace.castShadow = westGableFace.receiveShadow = true;
  group.add(westGableFace);
  const valley = new Mesh(hipRect(627.45, 359.4, 636.35, 376.35, eave - 0.06, 1.95, 0.28), tile);
  valley.castShadow = valley.receiveShadow = true;
  group.add(valley);
  const pavilionHipW = new Mesh(hipRect(616.85, 359.6, 622.55, 376.35, eave - 0.04, 1.62, 0.32), tile);
  pavilionHipW.castShadow = pavilionHipW.receiveShadow = true;
  group.add(pavilionHipW);
  const pavilionHipE = new Mesh(hipRect(641.25, 359.6, 646.95, 376.35, eave - 0.04, 1.62, 0.32), tile);
  pavilionHipE.castShadow = pavilionHipE.receiveShadow = true;
  group.add(pavilionHipE);

  function dressKoelbel(ring: Ring, base: number) {
    eachWall(ring, (wall) => {
      const south = wall.oz > 0.68;
      const west = wall.ox < -0.68;
      const east = wall.ox > 0.68;
      const north = wall.oz < -0.68;
      const pavilion = south && wall.mz > 374.4;
      const wingSouth = south && wall.mz <= 374.4;
      const westWing = west && wall.mx < 616.4;
      const annex = east && wall.mx > 658;
      const wallEave = westWing ? westEave : annex ? annexEave : eave;
      const floors = 3;
      put(
        courses,
        wall.mx + wall.ox * 0.07,
        base + 0.28,
        wall.mz + wall.oz * 0.07,
        wall.length + 0.12,
        0.42,
        0.2,
        wall.yaw,
      );
      for (let floor = 1; floor <= floors; floor++) {
        const yLine = base + 0.38 + floor * story;
        if (yLine > wallEave - 0.16) continue;
        put(
          courses,
          wall.mx + wall.ox * 0.08,
          yLine,
          wall.mz + wall.oz * 0.08,
          wall.length + 0.1,
          floor === floors ? 0.26 : 0.18,
          0.18,
          wall.yaw,
        );
      }
      put(
        courses,
        wall.mx + wall.ox * 0.1,
        Math.min(wallEave - 0.06, eave - 0.06),
        wall.mz + wall.oz * 0.1,
        wall.length + 0.14,
        0.2,
        0.24,
        wall.yaw,
      );
      if (pavilion) {
        if (wall.mx > 627.5 && wall.mx < 636.2) return;
        const gable = gables[wall.mx < 631.86 ? 0 : 1];
        for (let bay = 0; bay < 3; bay++) {
          const px = gable.cx + (bay - 1) * 2.52 + wall.ox * 0.08;
          const pz = wall.mz + wall.oz * 0.1;
          for (let floor = 0; floor < 3; floor++) {
            const groundFloor = floor === 0;
            const w = groundFloor ? 1.18 : floor === 2 ? 0.94 : 1.04;
            const h = groundFloor ? 3.62 : floor === 2 ? 1.68 : 2.08;
            const y = base + (groundFloor ? 2.02 : 1.78 + floor * story);
            surround(px, pz, wall.yaw, wall.ox, wall.oz, y, w, h, 2, groundFloor ? 5 : 3);
          }
        }
        return;
      }
      if (wingSouth) {
        const bays = Math.max(2, Math.round((wall.length - 1.1) / 2.95));
        for (let bay = 0; bay < bays; bay++) {
          const u = ((bay + 0.5) / bays) * wall.length;
          const px = wall.x + wall.ux * u + wall.ox * 0.08;
          const pz = wall.z + wall.uz * u + wall.oz * 0.08;
          if (blocked(px, pz)) continue;
          for (let floor = 0; floor < floors; floor++) {
            const w = floor === 0 ? 0.92 : 0.84;
            const h = floor === 0 ? 1.92 : floor === 2 ? 1.42 : 1.62;
            const y = base + (floor === 0 ? 1.42 : 1.58 + floor * story);
            surround(px, pz, wall.yaw, wall.ox, wall.oz, y, w, h, 2, floor === 0 ? 3 : 3);
          }
        }
        return;
      }
      const spacing = westWing ? 3.25 : east ? 3.1 : north ? 3.05 : 2.95;
      const bays = Math.max(1, Math.round((wall.length - 1.2) / spacing));
      for (let bay = 0; bay < bays; bay++) {
        const u = ((bay + 0.5) / bays) * wall.length;
        const px = wall.x + wall.ux * u + wall.ox * 0.08;
        const pz = wall.z + wall.uz * u + wall.oz * 0.08;
        if (blocked(px, pz)) continue;
        if (westWing) {
          const lowerY = base - 1.15;
          if (lowerY > foundation + 0.6) {
            surround(px, pz, wall.yaw, wall.ox, wall.oz, lowerY, 0.72, 0.92, 2, 2);
          }
        }
        for (let floor = 0; floor < floors; floor++) {
          const groundFloor = floor === 0;
          const top = floor === floors - 1;
          let w = 0.96;
          let h = 1.88;
          let rows = 3;
          if (westWing) {
            w = 0.7;
            h = groundFloor ? 0.98 : 1.08;
            rows = 2;
          } else if (annex) {
            w = 1.05;
            h = groundFloor ? 1.68 : 1.95;
            rows = 3;
          } else if (east) {
            w = top ? 0.8 : 0.96;
            h = top ? 1.18 : groundFloor ? 2.22 : 1.88;
            rows = top ? 2 : 3;
          } else if (groundFloor) {
            w = 1.0;
            h = 2.28;
            rows = 3;
          } else if (top) {
            w = 0.88;
            h = 1.58;
            rows = 3;
          }
          const y = base + (groundFloor ? 1.46 : 1.56 + floor * story);
          if (y + h / 2 > wallEave - 0.28) continue;
          surround(px, pz, wall.yaw, wall.ox, wall.oz, y, w, h, 2, rows);
        }
      }
    });
  }

  dressKoelbel(massing, grade);

  const entryX = 631.86;
  const wallZ = 376.02;
  const entryY = ground(entryX, 380.6);
  const archY = entryY + 8.85;
  put(trim, entryX, archY, wallZ + 0.08, 2.05, 1.72, 0.14);
  put(glass, entryX, archY - 0.06, wallZ + 0.15, 1.55, 1.38, 1);

  group.add(panes(glass, glassMat, "koelbel-windows"));
  group.add(instances(trim, limestone, "koelbel-trim"));
  group.add(instances(muntin, dark, "koelbel-muntins", false));
  group.add(instances(courses, limestone, "koelbel-courses"));

  const column = new CylinderGeometry(0.62, 0.68, 7.22, 28);
  const base = new CylinderGeometry(0.82, 0.86, 0.48, 18);
  const capital = new CylinderGeometry(0.84, 0.64, 0.4, 18);
  const columnZ = 378.92;
  const balconyZ = 376.18;
  for (const side of [-2.62, -0.9, 0.9, 2.62]) {
    addMesh(group, column, limestone, entryX + side, entryY + 3.74, columnZ);
    addMesh(group, base, limestone, entryX + side, entryY + 0.24, columnZ);
    addMesh(group, capital, limestone, entryX + side, entryY + 7.42, columnZ);
  }
  const balcony = new Mesh(halfRoundBalcony(4.28, 0.34), limestone);
  balcony.position.set(entryX, entryY + 7.72, balconyZ);
  balcony.castShadow = balcony.receiveShadow = true;
  group.add(balcony);
  const fascia = new Mesh(new CylinderGeometry(4.32, 4.32, 0.92, 48, 1, true, -Math.PI / 2, Math.PI), limestone);
  fascia.position.set(entryX, entryY + 7.28, balconyZ);
  fascia.castShadow = true;
  group.add(fascia);
  const soffit = new Mesh(halfRoundBalcony(4.12, 0.1), limestone);
  soffit.position.set(entryX, entryY + 7.52, balconyZ);
  group.add(soffit);
  const rail = new Mesh(new CylinderGeometry(4.08, 4.08, 0.07, 36, 1, true, -Math.PI / 2, Math.PI), iron);
  rail.position.set(entryX, entryY + 8.52, balconyZ);
  group.add(rail);
  const railLow = new Mesh(new CylinderGeometry(4.08, 4.08, 0.05, 36, 1, true, -Math.PI / 2, Math.PI), iron);
  railLow.position.set(entryX, entryY + 8.08, balconyZ);
  group.add(railLow);
  for (let i = 0; i < 19; i++) {
    const a = -1.48 + (i / 18) * 2.96;
    const post = new Mesh(new CylinderGeometry(0.022, 0.022, 0.78, 6), iron);
    post.position.set(entryX + Math.sin(a) * 4.08, entryY + 8.16, balconyZ + Math.cos(a) * 4.08);
    group.add(post);
  }
  const nameBand = new Mesh(
    new CylinderGeometry(4.34, 4.34, 0.48, 36, 1, true, -0.78, 1.56),
    lettering("KOELBEL", "#5a5148", "#d8cfc2", 1400),
  );
  nameBand.position.set(entryX, entryY + 7.28, balconyZ);
  group.add(nameBand);

  const recessGeom = new BoxGeometry(5.65, 7.35, 1.45);
  paintStone(recessGeom);
  const recess = new Mesh(recessGeom, stone);
  recess.position.set(entryX, entryY + 3.68, wallZ - 0.48);
  group.add(recess);
  const door = new Mesh(new BoxGeometry(3.55, 3.82, 0.12), doorMat);
  door.position.set(entryX, entryY + 1.94, wallZ + 0.22);
  group.add(door);
  for (const side of [-1.22, 0, 1.22]) {
    const leaf = new Mesh(new BoxGeometry(0.05, 3.52, 0.04), dark);
    leaf.position.set(entryX + side, entryY + 1.88, wallZ + 0.3);
    group.add(leaf);
  }
  const transom = new Mesh(new BoxGeometry(3.55, 0.78, 0.08), glassMat);
  transom.position.set(entryX, entryY + 4.22, wallZ + 0.24);
  group.add(transom);
  for (let step = 0; step < 11; step++) {
    const tread = new Mesh(new BoxGeometry(7.15 - step * 0.04, 0.14, 0.36), limestone);
    tread.position.set(entryX, entryY + 0.07 + step * 0.14, 379.18 + step * 0.34);
    tread.receiveShadow = true;
    group.add(tread);
  }
  for (const side of [-3.15, 3.15]) {
    const cheek = new Mesh(new BoxGeometry(0.38, 1.15, 3.45), limestone);
    cheek.position.set(entryX + side, entryY + 0.62, 380.55);
    cheek.rotation.x = -0.36;
    group.add(cheek);
    const railPost = new Mesh(new BoxGeometry(0.05, 0.08, 3.35), iron);
    railPost.position.set(entryX + side, entryY + 1.28, 380.62);
    railPost.rotation.x = -0.38;
    group.add(railPost);
    for (let k = 0; k < 8; k++) {
      const baluster = new Mesh(new BoxGeometry(0.032, 0.86, 0.032), iron);
      baluster.position.set(entryX + side, entryY + 0.62 + k * 0.12, 379.12 + k * 0.38);
      group.add(baluster);
    }
  }

  const arch = new Mesh(new CylinderGeometry(1.08, 1.08, 0.2, 28, 1, false, 0, Math.PI), limestone);
  arch.rotation.z = Math.PI / 2;
  arch.rotation.y = Math.PI / 2;
  arch.position.set(entryX, archY + 0.72, wallZ + 0.1);
  group.add(arch);
  const archGlass = new Mesh(new CylinderGeometry(0.84, 0.84, 0.06, 20, 1, false, 0, Math.PI), glassMat);
  archGlass.rotation.z = Math.PI / 2;
  archGlass.rotation.y = Math.PI / 2;
  archGlass.position.set(entryX, archY + 0.72, wallZ + 0.16);
  group.add(archGlass);
  const archBand = new Mesh(new BoxGeometry(2.55, 0.16, 0.2), limestone);
  archBand.position.set(entryX, archY - 0.9, wallZ + 0.12);
  group.add(archBand);
  for (let i = 0; i < 5; i++) {
    const spoke = new Mesh(new BoxGeometry(0.032, 0.82, 0.028), dark);
    const a = -0.7 + i * 0.35;
    spoke.position.set(entryX + Math.sin(a) * 0.4, archY + 0.96, wallZ + 0.18);
    spoke.rotation.z = a;
    group.add(spoke);
  }

  const drumZ = 371.15;
  const drum = new Mesh(octagonPrism(3.28, 4.45, eave - 0.12), stone);
  drum.position.set(entryX, 0, drumZ);
  drum.rotation.y = Math.PI / 8;
  drum.castShadow = drum.receiveShadow = true;
  group.add(drum);
  const cornice = new Mesh(new CylinderGeometry(3.78, 3.78, 0.38, 8), limestone);
  cornice.position.set(entryX, eave + 4.38, drumZ);
  cornice.rotation.y = Math.PI / 8;
  group.add(cornice);
  const drumBelt = new Mesh(new CylinderGeometry(3.58, 3.58, 0.22, 8), limestone);
  drumBelt.position.set(entryX, eave + 0.12, drumZ);
  drumBelt.rotation.y = Math.PI / 8;
  group.add(drumBelt);
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (Math.PI / 4) + Math.PI / 8;
    const wx = entryX + Math.sin(a) * 3.22;
    const wz = drumZ + Math.cos(a) * 3.22;
    const pane = new Mesh(new PlaneGeometry(0.82, 1.88), glassMat);
    pane.position.set(wx, eave + 2.12, wz);
    pane.rotation.y = a;
    group.add(pane);
    const frame = new Mesh(new BoxGeometry(1.14, 2.18, 0.16), limestone);
    frame.position.set(wx - Math.sin(a) * 0.05, eave + 2.12, wz - Math.cos(a) * 0.05);
    frame.rotation.y = a;
    group.add(frame);
    const pilaster = new Mesh(new BoxGeometry(0.24, 4.25, 0.24), limestone);
    const pa = i * (Math.PI / 4) + Math.PI / 8;
    pilaster.position.set(entryX + Math.sin(pa) * 3.34, eave + 2.08, drumZ + Math.cos(pa) * 3.34);
    pilaster.rotation.y = pa;
    group.add(pilaster);
  }
  const domeGeom = new SphereGeometry(3.48, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  projectFinish(domeGeom, "tile");
  const dome = new Mesh(domeGeom, tile);
  dome.position.set(entryX, eave + 4.48, drumZ);
  dome.castShadow = dome.receiveShadow = true;
  group.add(dome);
  for (let i = 0; i < 8; i++) {
    const a = i * (Math.PI / 4) + Math.PI / 8;
    for (let k = 0; k < 12; k++) {
      const t0 = (k / 12) * (Math.PI / 2);
      const t1 = ((k + 1) / 12) * (Math.PI / 2);
      const r0 = Math.sin(t0) * 3.52;
      const r1 = Math.sin(t1) * 3.52;
      const y0 = Math.cos(t0) * 3.52;
      const y1 = Math.cos(t1) * 3.52;
      const start = new Vector3(entryX + Math.sin(a) * r0, eave + 4.48 + y0, drumZ + Math.cos(a) * r0);
      const end = new Vector3(entryX + Math.sin(a) * r1, eave + 4.48 + y1, drumZ + Math.cos(a) * r1);
      const len = start.distanceTo(end);
      const ribMesh = new Mesh(new BoxGeometry(0.18, len, 0.12), rib);
      ribMesh.position.copy(start).add(end).multiplyScalar(0.5);
      ribMesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), end.clone().sub(start).normalize());
      group.add(ribMesh);
    }
  }
  addMesh(group, new CylinderGeometry(0.09, 0.13, 0.55, 8), limestone, entryX, eave + 8.12, drumZ);
  addMesh(group, new SphereGeometry(0.17, 10, 8), limestone, entryX, eave + 8.48, drumZ);

  const lanternX = 624.05;
  const lanternZ = 361.65;
  const lanternY = eave + 2.95;
  const lanternGeom = new BoxGeometry(4.15, 3.35, 3.85);
  paintStone(lanternGeom);
  const lantern = new Mesh(lanternGeom, stone);
  lantern.position.set(lanternX, lanternY + 1.62, lanternZ);
  lantern.castShadow = true;
  group.add(lantern);
  const lanternBelt = new Mesh(new BoxGeometry(4.42, 0.22, 4.12), limestone);
  lanternBelt.position.set(lanternX, lanternY + 3.32, lanternZ);
  group.add(lanternBelt);
  const lanternBase = new Mesh(new BoxGeometry(4.42, 0.22, 4.12), limestone);
  lanternBase.position.set(lanternX, lanternY + 0.08, lanternZ);
  group.add(lanternBase);
  for (const [dx, dz, yaw] of [
    [0, 1.98, 0],
    [0, -1.98, 0],
    [2.12, 0, Math.PI / 2],
    [-2.12, 0, Math.PI / 2],
  ] as const) {
    const louvers = new Mesh(new BoxGeometry(2.85, 2.35, 0.08), louver);
    louvers.position.set(lanternX + dx, lanternY + 1.68, lanternZ + dz);
    louvers.rotation.y = yaw;
    group.add(louvers);
    for (let k = -6; k <= 6; k++) {
      const slat = new Mesh(new BoxGeometry(2.68, 0.05, 0.12), iron);
      slat.position.set(lanternX + dx, lanternY + 1.68 + k * 0.16, lanternZ + dz);
      slat.rotation.y = yaw;
      group.add(slat);
    }
  }
  const lanternCap = new Mesh(hipRect(lanternX - 2.2, lanternZ - 2.05, lanternX + 2.2, lanternZ + 2.05, lanternY + 3.38, 1.18, 0.24), tile);
  lanternCap.castShadow = true;
  group.add(lanternCap);

  for (const [x, z, plaque] of [
    [608.61, 348.52, true],
    [605.04, 297.7, true],
  ] as const) {
    const y = ground(x, z);
    const canopy = new Mesh(new BoxGeometry(7.15, 0.42, 9.55), concrete);
    canopy.position.set(x - 3.62, y + 3.72, z);
    canopy.castShadow = true;
    group.add(canopy);
    const soffitCanopy = new Mesh(new BoxGeometry(6.85, 0.08, 9.15), limestone);
    soffitCanopy.position.set(x - 3.48, y + 3.46, z);
    group.add(soffitCanopy);
    const fasciaBand = new Mesh(new BoxGeometry(7.35, 1.18, 9.72), concrete);
    fasciaBand.position.set(x - 3.62, y + 4.42, z);
    group.add(fasciaBand);
    const drip = new Mesh(new BoxGeometry(7.48, 0.16, 9.82), concrete);
    drip.position.set(x - 3.68, y + 3.38, z);
    group.add(drip);
    const nose = new Mesh(new BoxGeometry(0.55, 0.72, 9.72), concrete);
    nose.position.set(x - 7.22, y + 4.18, z);
    group.add(nose);
    for (const side of [-3.55, 3.55]) {
      const pier = new Mesh(new BoxGeometry(1.38, 3.62, 1.38), concrete);
      pier.position.set(x - 6.42, y + 1.81, z + side);
      pier.castShadow = true;
      group.add(pier);
      const pierCap = new Mesh(new BoxGeometry(1.48, 0.2, 1.48), concrete);
      pierCap.position.set(x - 6.42, y + 3.62, z + side);
      group.add(pierCap);
    }
    const westDoor = new Mesh(new BoxGeometry(0.12, 3.22, 4.65), doorMat);
    westDoor.position.set(x - 0.08, y + 1.64, z);
    group.add(westDoor);
    const westGlass = new Mesh(new BoxGeometry(0.06, 2.98, 4.35), glassMat);
    westGlass.position.set(x - 0.16, y + 1.6, z);
    group.add(westGlass);
    for (const side of [-1.45, -0.48, 0.48, 1.45]) {
      const mull = new Mesh(new BoxGeometry(0.05, 2.98, 0.05), dark);
      mull.position.set(x - 0.2, y + 1.56, z + side);
      group.add(mull);
    }
    const belt = new Mesh(new BoxGeometry(0.22, 0.38, 8.25), limestone);
    belt.position.set(x - 0.12, y + 4.58, z);
    group.add(belt);
    if (plaque) {
      const sign = new Mesh(
        new PlaneGeometry(2.85, 0.38),
        lettering("Leeds School of Business", "#f4efe6", "#8b3d34", 1400),
      );
      sign.position.set(x - 7.52, y + 4.48, z);
      sign.rotation.y = -Math.PI / 2;
      group.add(sign);
    }
  }

  const annexX = 661.05;
  const annexZ = 360.4;
  const annexY = ground(annexX, annexZ);
  const portal = new Mesh(new BoxGeometry(0.78, 5.05, 5.65), limestone);
  portal.position.set(annexX + 0.08, annexY + 2.52, annexZ);
  group.add(portal);
  for (const side of [-1.68, 1.68]) {
    const pier = new Mesh(new CylinderGeometry(0.32, 0.34, 3.35, 16), limestone);
    pier.position.set(annexX + 0.52, annexY + 1.72, annexZ + side);
    group.add(pier);
    const pierBase = new Mesh(new BoxGeometry(0.76, 0.3, 0.76), limestone);
    pierBase.position.set(annexX + 0.52, annexY + 0.16, annexZ + side);
    group.add(pierBase);
    const pierCap = new Mesh(new BoxGeometry(0.78, 0.18, 0.78), limestone);
    pierCap.position.set(annexX + 0.52, annexY + 3.42, annexZ + side);
    group.add(pierCap);
  }
  const portalArch = new Mesh(new CylinderGeometry(1.58, 1.58, 0.8, 22, 1, false, 0, Math.PI), limestone);
  portalArch.rotation.z = Math.PI / 2;
  portalArch.position.set(annexX + 0.18, annexY + 3.88, annexZ);
  group.add(portalArch);
  const annexDoor = new Mesh(new BoxGeometry(0.1, 3.05, 2.35), doorMat);
  annexDoor.position.set(annexX + 0.44, annexY + 1.56, annexZ);
  group.add(annexDoor);
  const shed = new Mesh(hipRect(annexX - 3.6, annexZ - 3.2, annexX + 1.1, annexZ + 3.2, annexY + 4.55, 1.15, 0.18), tile);
  shed.castShadow = true;
  group.add(shed);
  const terrace = new Mesh(new BoxGeometry(4.35, 0.28, 15.1), limestone);
  terrace.position.set(663.45, annexY + 3.32, 360.5);
  terrace.castShadow = true;
  group.add(terrace);
  const terraceRail = new Mesh(new BoxGeometry(0.06, 0.08, 14.8), iron);
  terraceRail.position.set(665.42, annexY + 4.28, 360.5);
  group.add(terraceRail);
  for (let i = 0; i < 18; i++) {
    const post = new Mesh(new BoxGeometry(0.038, 0.88, 0.038), iron);
    post.position.set(665.42, annexY + 3.82, 353.35 + i * 0.86);
    group.add(post);
  }

  const eaveTrim = new Mesh(new BoxGeometry(44.6, 0.14, 0.2), eaveBoard);
  eaveTrim.position.set(631.8, eave + 0.02, 376.48);
  group.add(eaveTrim);

  function dressRustandy(ring: Ring, base: number) {
    eachWall(ring, (wall) => {
      const west = wall.ox < -0.62;
      const north = wall.oz < -0.62;
      const south = wall.oz > 0.62;
      const tower = west && wall.mz < 252.6 && wall.mx > 612.4;
      put(
        rustandyTrim,
        wall.mx + wall.ox * 0.06,
        rustandyEave - 0.02,
        wall.mz + wall.oz * 0.06,
        wall.length + 0.16,
        0.48,
        0.28,
        wall.yaw,
      );
      put(
        rustandyTrim,
        wall.mx + wall.ox * 0.05,
        base + 0.22,
        wall.mz + wall.oz * 0.05,
        wall.length + 0.1,
        0.32,
        0.16,
        wall.yaw,
      );
      if (tower) return;
      if (west && wall.mz > 252 && wall.mz < 280) {
        put(
          rustandyGlass,
          wall.mx + wall.ox * 0.1,
          base + 8.35,
          wall.mz + wall.oz * 0.1,
          Math.min(wall.length - 1.2, 19.2),
          2.85,
          1,
          wall.yaw,
        );
        put(
          rustandyTrim,
          wall.mx + wall.ox * 0.08,
          base + 6.78,
          wall.mz + wall.oz * 0.08,
          Math.min(wall.length - 0.9, 19.6),
          0.26,
          0.18,
          wall.yaw,
        );
        const spacing = 3.05;
        const bays = Math.max(1, Math.round((wall.length - 1.5) / spacing));
        for (let bay = 0; bay < bays; bay++) {
          const u = ((bay + 0.5) / bays) * wall.length;
          const px = wall.x + wall.ux * u + wall.ox * 0.08;
          const pz = wall.z + wall.uz * u + wall.oz * 0.08;
          for (let floor = 0; floor < 2; floor++) {
            const y = base + 1.72 + floor * rustandyStory;
            put(rustandyTrim, px + wall.ox * 0.04, y, pz + wall.oz * 0.04, 1.18, 2.22, 0.1, wall.yaw);
            put(rustandyGlass, px + wall.ox * 0.11, y, pz + wall.oz * 0.11, 0.92, 1.98, 1, wall.yaw);
          }
        }
        return;
      }
      if (north && wall.mx > 614 && wall.mx < 640) {
        put(
          rustandyGlass,
          wall.mx + wall.ox * 0.1,
          base + 7.25,
          wall.mz + wall.oz * 0.1,
          Math.min(wall.length - 0.8, 12.8),
          5.65,
          1,
          wall.yaw,
        );
        put(
          rustandyTrim,
          wall.mx + wall.ox * 0.08,
          base + 4.22,
          wall.mz + wall.oz * 0.08,
          Math.min(wall.length - 0.5, 13.2),
          0.3,
          0.18,
          wall.yaw,
        );
        const lights = 6;
        for (let i = 0; i < lights; i++) {
          const span = Math.min(wall.length - 1.0, 12.6);
          const u = ((i + 0.5) / lights) * span;
          const px = wall.mx - wall.ux * (span / 2) + wall.ux * u + wall.ox * 0.12;
          const pz = wall.mz - wall.uz * (span / 2) + wall.uz * u + wall.oz * 0.12;
          put(rustandyMuntin, px, base + 7.25, pz, 0.1, 5.55, 0.07, wall.yaw);
        }
        return;
      }
      const spacing = south ? 3.15 : 3.25;
      const bays = Math.max(1, Math.round((wall.length - 1.4) / spacing));
      for (let bay = 0; bay < bays; bay++) {
        const u = ((bay + 0.5) / bays) * wall.length;
        const px = wall.x + wall.ux * u + wall.ox * 0.08;
        const pz = wall.z + wall.uz * u + wall.oz * 0.08;
        for (let floor = 0; floor < 3; floor++) {
          const w = floor === 0 ? 0.88 : 0.8;
          const h = floor === 0 ? 1.72 : 2.05;
          const y = base + 1.68 + floor * rustandyStory;
          put(rustandyTrim, px + wall.ox * 0.04, y, pz + wall.oz * 0.04, w + 0.28, h + 0.24, 0.1, wall.yaw);
          put(rustandyGlass, px + wall.ox * 0.11, y, pz + wall.oz * 0.11, w, h, 1, wall.yaw);
        }
      }
    });
  }

  dressRustandy(rustandy.ring, rustandyGrade);
  group.add(panes(rustandyGlass, curtain, "rustandy-windows"));
  group.add(instances(rustandyTrim, limestone, "rustandy-trim"));
  group.add(instances(rustandyMuntin, limestone, "rustandy-muntins", false));

  const towerX = 613.83;
  const towerZ = 248.58;
  const towerY = ground(towerX, towerZ);
  const towerH = rustandyEave - towerY + 2.35;
  const curtainWall = new Mesh(new BoxGeometry(0.14, towerH - 1.05, 6.55), curtain);
  curtainWall.position.set(towerX - 0.16, towerY + towerH / 2 + 0.04, towerZ);
  group.add(curtainWall);
  for (const dz of [-3.32, 3.32]) {
    const jamb = new Mesh(new BoxGeometry(0.36, towerH - 0.15, 0.48), limestone);
    jamb.position.set(towerX - 0.2, towerY + towerH / 2 + 0.1, towerZ + dz);
    group.add(jamb);
  }
  for (const dz of [-2.32, -0.78, 0.78, 2.32]) {
    const fin = new Mesh(new BoxGeometry(0.42, towerH - 0.72, 0.38), limestone);
    fin.position.set(towerX - 0.34, towerY + towerH / 2 + 0.12, towerZ + dz);
    group.add(fin);
  }
  for (let floor = 1; floor < 4; floor++) {
    const bar = new Mesh(new BoxGeometry(0.24, 0.2, 6.55), limestone);
    bar.position.set(towerX - 0.24, towerY + 1.18 + floor * rustandyStory, towerZ);
    group.add(bar);
  }
  const signBand = new Mesh(new BoxGeometry(0.36, 0.82, 6.65), limestone);
  signBand.position.set(towerX - 0.26, towerY + 3.68, towerZ);
  group.add(signBand);
  const rustandySign = new Mesh(new PlaneGeometry(4.05, 0.52), lettering("RUSTANDY", "#4a433c", "#d9d1c5"));
  rustandySign.position.set(towerX - 0.46, towerY + 3.68, towerZ);
  rustandySign.rotation.y = -Math.PI / 2;
  group.add(rustandySign);
  const towerDoor = new Mesh(new BoxGeometry(0.12, 2.95, 2.85), doorMat);
  towerDoor.position.set(towerX - 0.24, towerY + 1.5, towerZ);
  group.add(towerDoor);
  for (let step = 0; step < 4; step++) {
    const tread = new Mesh(new BoxGeometry(0.44, 0.14, 3.75), concrete);
    tread.position.set(towerX - 0.62 - step * 0.42, towerY + 0.08 + step * 0.14, towerZ);
    group.add(tread);
  }

  const northGlass = new Mesh(new BoxGeometry(11.8, 5.65, 0.12), curtain);
  northGlass.position.set(619.93, rustandyGrade + 7.25, 245.22);
  group.add(northGlass);
  const connector = new Mesh(new BoxGeometry(12.8, 4.15, 0.12), curtain);
  connector.position.set(632.4, rustandyGrade + 5.85, 236.92);
  group.add(connector);
  const connectorHead = new Mesh(new BoxGeometry(13.1, 0.3, 0.24), limestone);
  connectorHead.position.set(632.4, rustandyGrade + 8.02, 236.88);
  group.add(connectorHead);
  for (let i = 0; i < 6; i++) {
    const mull = new Mesh(new BoxGeometry(0.12, 4.05, 0.08), limestone);
    mull.position.set(627.1 + i * 2.12, rustandyGrade + 5.85, 236.86);
    group.add(mull);
  }

  const towerCapGeom = new BoxGeometry(7.15, 1.65, 6.85);
  paintStone(towerCapGeom, 1.06, 0.08);
  const towerCap = new Mesh(towerCapGeom, rustandyStone);
  towerCap.position.set(617.05, rustandyEave + 0.88, 248.55);
  towerCap.castShadow = true;
  group.add(towerCap);
  const parapet = new Mesh(new BoxGeometry(7.35, 0.4, 7.05), limestone);
  parapet.position.set(617.05, rustandyEave + 1.82, 248.55);
  group.add(parapet);
  const towerCheekGeom = new BoxGeometry(3.25, towerH - 0.35, 0.46);
  paintStone(towerCheekGeom, 1.06, 0.08);
  const towerCheekL = new Mesh(towerCheekGeom, rustandyStone);
  towerCheekL.position.set(towerX + 1.58, towerY + towerH / 2, towerZ - 3.52);
  group.add(towerCheekL);
  const towerCheekR = towerCheekL.clone();
  towerCheekR.position.z = towerZ + 3.52;
  group.add(towerCheekR);

  const plaza = new Mesh(new BoxGeometry(8.8, 0.12, 19.2), concrete);
  plaza.position.set(606.3, ground(606.3, 258.2) + 0.06, 258.2);
  plaza.receiveShadow = true;
  group.add(plaza);

  return { group, rings: leedsRings };
}
