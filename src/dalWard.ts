import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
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
import neighbors from "../data/processed/boulder/main-campus/core/neighbors.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];
type Part = {
  id: number;
  ring: Ring;
  height: number;
  min: number;
  roof: "skillion" | "gabled" | "pyramidal" | null;
  roofH: number;
  dir: number | "along" | null;
};

// OSM ways 46371963 and 377378269, plus mapped building parts. Heights are
// the OSM tags. Dal Ward follows post-2016 Folsom photos: brick and sandstone,
// the gold FOLSOM FIELD panel, the arched tunnel, and the field-side club.
// Champions Center follows 2015–2016 Populous / CU photos: five-story
// sandstone, tall vertical windows, tile gables, limestone-capped tower, and
// an arched ground floor. Photographs are references, never textures.
export const dalWardId = "way/46371963";
export const championsCenterId = "way/377378269";
export const ids = new Set([dalWardId, championsCenterId]);

const dalWard = neighbors.buildings.find((building) => building.id === dalWardId)!;
const champions = neighbors.buildings.find((building) => building.id === championsCenterId)!;

function ringOf(ring: Ring) {
  return ring.map(([x, z]) => ({ x, z }));
}

export const dalWardRing = ringOf(dalWard.ring as Ring);
export const championsCenterRing = ringOf(champions.ring as Ring);
export const rings = [dalWardRing, championsCenterRing];

const dalWardParts: Part[] = [
  {
    id: 1348428909,
    height: 25,
    min: 0,
    roof: "skillion",
    roofH: 5,
    dir: 270,
    ring: [
      [320.49, -171.78],
      [320.32, -201.17],
      [312.73, -201.14],
      [312.74, -200.32],
      [306.59, -200.28],
      [306.6, -198.35],
      [303.65, -198.34],
      [303.77, -179.09],
      [309.59, -179.12],
      [309.63, -171.73],
      [313.08, -171.74],
    ],
  },
  {
    id: 1348429203,
    height: 25,
    min: 0,
    roof: "skillion",
    roofH: 5,
    dir: 90,
    ring: [
      [352.43, -171.98],
      [352.15, -201.48],
      [359.91, -201.45],
      [359.91, -200.63],
      [366.05, -200.66],
      [366.05, -198.73],
      [369.03, -198.72],
      [369.08, -195.33],
      [369.09, -179.53],
      [363.26, -179.51],
      [363.28, -172.04],
      [359.5, -171.97],
    ],
  },
  {
    id: 1348429204,
    height: 25,
    min: 0,
    roof: "skillion",
    roofH: 2,
    dir: 90,
    ring: [
      [320.32, -201.17],
      [320.49, -171.78],
      [323.11, -171.82],
      [323.11, -172.8],
      [323.07, -182.1],
      [322.99, -192.26],
      [322.94, -201.18],
    ],
  },
  {
    id: 1348429205,
    height: 25,
    min: 0,
    roof: "skillion",
    roofH: 2,
    dir: 270,
    ring: [
      [352.15, -201.48],
      [352.43, -171.98],
      [349.85, -171.95],
      [349.84, -172.95],
      [349.81, -182.22],
      [349.66, -192.38],
      [349.58, -201.46],
    ],
  },
  {
    id: 1348429690,
    height: 21,
    min: 0,
    roof: null,
    roofH: 0,
    dir: null,
    ring: [
      [322.99, -192.26],
      [349.66, -192.38],
      [349.81, -182.22],
      [323.07, -182.1],
    ],
  },
  {
    id: 1348429691,
    height: 23,
    min: 0,
    roof: "skillion",
    roofH: 5,
    dir: 0,
    ring: [
      [322.94, -201.18],
      [322.99, -192.26],
      [349.66, -192.38],
      [349.58, -201.46],
    ],
  },
  {
    id: 1348429692,
    height: 23,
    min: 0,
    roof: "skillion",
    roofH: 5,
    dir: 180,
    ring: [
      [323.07, -182.1],
      [323.11, -172.8],
      [323.11, -171.82],
      [324.93, -171.84],
      [326.14, -171.84],
      [346.95, -171.94],
      [349.85, -171.95],
      [349.84, -172.95],
      [349.81, -182.22],
    ],
  },
  {
    id: 1348427126,
    height: 17,
    min: 0,
    roof: null,
    roofH: 0,
    dir: null,
    ring: [
      [313.08, -171.74],
      [313.11, -168.62],
      [320.4, -168.7],
      [323.04, -168.68],
      [323.05, -170.74],
      [349.95, -170.93],
      [349.97, -169.16],
      [352.52, -169.18],
      [359.51, -169.19],
      [359.5, -171.97],
      [352.43, -171.98],
      [346.95, -171.94],
      [326.14, -171.84],
    ],
  },
];

const championsParts: Part[] = [
  {
    id: 1351376968,
    height: 15,
    min: 10,
    roof: null,
    roofH: 0,
    dir: null,
    ring: [
      [369.03, -198.72],
      [386.17, -198.95],
      [386.21, -195.57],
      [369.08, -195.33],
    ],
  },
  {
    id: 1348572719,
    height: 20,
    min: 0,
    roof: "skillion",
    roofH: 1,
    dir: 270,
    ring: [
      [382.47, -184.22],
      [387.95, -193.49],
      [387.99, -200.9],
      [386.15, -200.86],
      [386.17, -198.95],
      [386.21, -195.57],
      [386.15, -193.54],
      [381.19, -185.26],
    ],
  },
  {
    id: 1351374526,
    height: 37,
    min: 0,
    roof: "skillion",
    roofH: 4,
    dir: 298,
    ring: [
      [387.95, -193.49],
      [387.95, -188.66],
      [396.25, -190.99],
      [387.79, -175.82],
      [379.78, -179.61],
      [382.47, -184.22],
    ],
  },
  {
    id: 1348572720,
    height: 37,
    min: 0,
    roof: "skillion",
    roofH: 4,
    dir: 118,
    ring: [
      [396.26, -190.96],
      [402.58, -187.69],
      [394.98, -171.94],
      [387.79, -175.82],
    ],
  },
  {
    id: 1351374527,
    height: 38,
    min: 0,
    roof: "skillion",
    roofH: 4,
    dir: 180,
    ring: [
      [387.95, -193.49],
      [402.5, -193.41],
      [402.58, -187.69],
      [396.26, -190.96],
      [387.95, -188.66],
    ],
  },
  {
    id: 1348572721,
    height: 38,
    min: 0,
    roof: "skillion",
    roofH: 2,
    dir: 0,
    ring: [
      [387.99, -200.9],
      [387.95, -193.49],
      [402.5, -193.41],
      [402.51, -196.55],
      [402.53, -199.34],
      [402.54, -201.03],
      [395.43, -196.63],
    ],
  },
  {
    id: 1349012652,
    height: 35,
    min: 0,
    roof: "gabled",
    roofH: 4,
    dir: "along",
    ring: [
      [402.54, -201.03],
      [440.58, -201.43],
      [440.53, -194.58],
      [436.25, -187.78],
      [402.58, -187.69],
      [402.5, -193.41],
      [402.51, -196.55],
      [402.53, -199.34],
    ],
  },
  {
    id: 1348572723,
    height: 35,
    min: 0,
    roof: "gabled",
    roofH: 2,
    dir: 90,
    ring: [
      [447.67, -194.52],
      [447.65, -142.7],
      [443.21, -142.62],
      [436.51, -142.65],
      [436.25, -187.78],
      [440.53, -194.58],
    ],
  },
  {
    id: 1351377183,
    height: 29,
    min: 0,
    roof: null,
    roofH: 0,
    dir: null,
    ring: [
      [394.98, -171.94],
      [406.61, -159.7],
      [409.31, -147.94],
      [409.41, -142.79],
      [411.55, -142.71],
      [418.91, -142.65],
      [434.38, -142.49],
      [436.51, -142.65],
      [436.25, -187.78],
      [402.58, -187.69],
    ],
  },
  {
    id: 1348572722,
    height: 45,
    min: 0,
    roof: "pyramidal",
    roofH: 2,
    dir: null,
    ring: [
      [440.58, -203.03],
      [440.58, -202.59],
      [440.58, -201.43],
      [440.53, -194.58],
      [447.67, -194.52],
      [449.05, -194.51],
      [449.11, -202.96],
    ],
  },
  {
    id: 1351251582,
    height: 30,
    min: 28,
    roof: null,
    roofH: 0,
    dir: null,
    ring: [
      [447.65, -142.7],
      [447.75, -132.79],
      [443.23, -132.54],
      [443.21, -142.62],
    ],
  },
];

function signedArea(ring: Ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [u, v] = ring[(i + 1) % ring.length];
    area += x * v - u * z;
  }
  return area / 2;
}

function centroid(ring: Ring) {
  return {
    x: ring.reduce((sum, [x]) => sum + x, 0) / ring.length,
    z: ring.reduce((sum, [, z]) => sum + z, 0) / ring.length,
  };
}

function outward(area: number, dx: number, dz: number, length: number) {
  const out = area < 0 ? -1 : 1;
  return { ox: (out * dz) / length, oz: (-out * dx) / length };
}

function footprint(ring: Ring) {
  const shape = new Shape();
  for (const [i, [x, z]] of ring.entries()) {
    if (i) shape.lineTo(x, -z);
    else shape.moveTo(x, -z);
  }
  return shape;
}

function extrude(ring: Ring, y0: number, y1: number, finish: "sandstone" | "tile") {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: Math.max(0.08, y1 - y0),
  });
  geometry.rotateX(-Math.PI / 2).translate(0, y0, 0);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  projectFinish(flat, finish);
  return flat;
}

function downhill(dir: number) {
  const rad = (dir * Math.PI) / 180;
  return { x: Math.sin(rad), z: -Math.cos(rad) };
}

function skillionRoof(ring: Ring, eave: number, rise: number, dir: number) {
  const geometry = extrude(ring, eave, eave + 0.28, "tile");
  const position = geometry.getAttribute("position");
  const fall = downhill(dir);
  let min = Infinity;
  let max = -Infinity;
  for (const [x, z] of ring) {
    const t = x * fall.x + z * fall.z;
    min = Math.min(min, t);
    max = Math.max(max, t);
  }
  const span = Math.max(0.4, max - min);
  for (let i = 0; i < position.count; i++) {
    const t = (position.getX(i) * fall.x + position.getZ(i) * fall.z - min) / span;
    position.setY(i, position.getY(i) + rise * (1 - t));
  }
  geometry.computeVertexNormals();
  projectFinish(geometry, "tile");
  return geometry;
}

function gableRoof(ring: Ring, eave: number, rise: number, dir: number | "along" | null) {
  const geometry = extrude(ring, eave, eave + 0.22, "tile");
  const xs = ring.map(([x]) => x);
  const zs = ring.map(([, z]) => z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const ridgeAlongX = dir === 90 || dir === 270 || (dir === "along" && maxX - minX >= maxZ - minZ);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < eave + 0.1) continue;
    const t = ridgeAlongX
      ? Math.abs(position.getZ(i) - (minZ + maxZ) / 2) / Math.max(0.4, (maxZ - minZ) / 2)
      : Math.abs(position.getX(i) - (minX + maxX) / 2) / Math.max(0.4, (maxX - minX) / 2);
    position.setY(i, eave + rise * (1 - Math.min(1, t)));
  }
  geometry.computeVertexNormals();
  projectFinish(geometry, "tile");
  return geometry;
}

function gableFace(
  cx: number,
  z: number,
  width: number,
  eave: number,
  rise: number,
  depth: number,
  finish: "sandstone" | "tile" = "sandstone",
) {
  const shape = new Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, rise);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { bevelEnabled: false, depth });
  geometry.translate(cx, eave, z);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  projectFinish(flat, finish);
  return flat;
}

function mesh(geometry: BufferGeometry, material: MeshStandardMaterial, name: string) {
  const item = new Mesh(geometry, material);
  item.name = name;
  item.castShadow = item.receiveShadow = true;
  return item;
}

function addBox(
  group: Group,
  material: MeshStandardMaterial,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  yaw = 0,
) {
  const item = new Mesh(new BoxGeometry(w, h, d), material);
  item.position.set(x, y, z);
  item.rotation.y = yaw;
  item.castShadow = item.receiveShadow = true;
  group.add(item);
  return item;
}

function canvasTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 512) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!, size);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function brickMaterial(buff = false) {
  const map = canvasTexture((ctx, size) => {
    ctx.fillStyle = buff ? "#8a6d52" : "#6a4a40";
    ctx.fillRect(0, 0, size, size);
    const brickH = 18;
    const brickW = 46;
    const mortar = 3;
    const palette = buff
      ? ["#c4a07a", "#b8926c", "#d0ae88", "#c09a74", "#b38764", "#c9a57e"]
      : ["#8d4336", "#9a4c3b", "#7c3a30", "#a35642", "#864033", "#934838"];
    for (let row = 0, y = 0; y < size; row++, y += brickH + mortar) {
      const shift = row % 2 ? brickW / 2 : 0;
      for (let x = -brickW; x < size + brickW; x += brickW + mortar) {
        ctx.fillStyle = palette[(row * 7 + Math.floor((x + shift) / 11)) % palette.length];
        ctx.fillRect(x + shift, y, brickW, brickH);
        ctx.fillStyle = "#ffffff14";
        ctx.fillRect(x + shift, y, brickW, 2);
        ctx.fillStyle = "#2a120e33";
        ctx.fillRect(x + shift, y + brickH - 3, brickW, 3);
      }
    }
  });
  return new MeshStandardMaterial({
    color: buff ? 0xf3e0c8 : 0xf0d2c4,
    map,
    bumpMap: map,
    bumpScale: 0.06,
    roughness: 0.92,
  });
}

function folsomSign() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#e4dcc8";
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = "#b8923a";
  ctx.font = "700 92px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("FOLSOM FIELD", 512, 100);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshStandardMaterial({ map, roughness: 0.62, side: DoubleSide });
}

function championsSign() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#e8dcc6";
  ctx.fillRect(0, 0, 1024, 160);
  ctx.fillStyle = "#2c2824";
  ctx.font = "700 54px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("CHAMPIONS CENTER", 512, 84);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, roughness: 0.7, side: DoubleSide });
}

function archedTunnel(width: number, height: number, depth: number) {
  const shape = new Shape();
  const r = width / 2;
  shape.moveTo(-r, 0);
  shape.lineTo(-r, height - r);
  shape.absarc(0, height - r, r, Math.PI, 0, true);
  shape.lineTo(r, 0);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { bevelEnabled: false, depth });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function lunette(radius: number) {
  const shape = new Shape();
  shape.moveTo(-radius, 0);
  shape.absarc(0, 0, radius, Math.PI, 0, true);
  shape.closePath();
  return new ExtrudeGeometry(shape, { bevelEnabled: false, depth: 0.12 });
}

function goldPanelMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext("2d")!;
  const wash = ctx.createLinearGradient(0, 0, 512, 640);
  wash.addColorStop(0, "#efe4b8");
  wash.addColorStop(0.45, "#e2d39a");
  wash.addColorStop(1, "#d4c48a");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = "#cbb87a55";
  for (let x = 18; x < 512; x += 28) ctx.fillRect(x, 0, 2, 640);
  ctx.fillStyle = "#1c1b19";
  ctx.fillRect(148, 36, 58, 548);
  ctx.fillRect(306, 36, 58, 548);
  ctx.fillStyle = "#2a2824";
  ctx.fillRect(148, 36, 58, 10);
  ctx.fillRect(306, 36, 58, 10);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.18, side: DoubleSide });
}

export function createDalWard(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "dal-ward-champions";
  const find = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return source as Mesh<BufferGeometry, MeshStandardMaterial>;
  };
  const stone = find("sandstone-walls").material.clone();
  stone.color.setHex(0xe4c8b0);
  const tile = find("terracotta-roofs").material.clone();
  tile.side = DoubleSide;
  const limestone = find("limestone-trim").material;
  const sash = find("window-bays");
  const glass = sash.material.clone();
  glass.side = DoubleSide;
  const doorMat = find("doors").material;
  const brick = brickMaterial();
  const buff = brickMaterial(true);
  const gold = goldPanelMaterial();
  const goldMetal = new MeshStandardMaterial({ color: 0xe2d39a, roughness: 0.4, metalness: 0.16 });
  const dark = new MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.55, metalness: 0.22 });
  const fascia = new MeshStandardMaterial({ color: 0x2a2826, roughness: 0.7 });
  const cream = new MeshStandardMaterial({ color: 0xe4dcc8, roughness: 0.72 });
  const seat = new MeshStandardMaterial({ color: 0x3f3c38, roughness: 0.86 });
  const glassDark = new MeshStandardMaterial({
    color: 0x1a2226,
    roughness: 0.18,
    metalness: 0.28,
    side: DoubleSide,
  });
  const bronze = new MeshStandardMaterial({ color: 0x2a2622, roughness: 0.38, metalness: 0.32 });
  const iron = new MeshStandardMaterial({ color: 0x1d1c1a, roughness: 0.48, metalness: 0.35 });

  const brickGeoms: BufferGeometry[] = [];
  const buffGeoms: BufferGeometry[] = [];
  const stoneGeoms: BufferGeometry[] = [];
  const roofGeoms: BufferGeometry[] = [];
  const panes: Matrix4[] = [];
  const frames: Matrix4[] = [];

  // OSM tags run tall against the photographs. Keep the surveyed rings and
  // use photo heights: Dal Ward is a low brick block, Champions is five stories.
  const photoHeight: Record<number, number> = {
    1348427126: 10.2,
    1348429690: 14.2,
    1348429691: 15.6,
    1348429692: 14.8,
    1348428909: 13.8,
    1348429203: 13.8,
    1348429204: 15.4,
    1348429205: 15.4,
    1348572719: 13.6,
    1351377183: 20.8,
    1351374526: 22.6,
    1348572720: 22.6,
    1351374527: 23.0,
    1348572721: 23.0,
    1349012652: 22.8,
    1348572723: 22.8,
    1348572722: 33.6,
    1351376968: 14.8,
    1351251582: 20.6,
  };

  const fieldDalWard = new Set([1348427126, 1348429692]);

  function raise(part: Part, walls: BufferGeometry[]) {
    const mid = centroid(part.ring);
    const grade = ground(mid.x, mid.z);
    const height = photoHeight[part.id] ?? part.height;
    const min = part.id === 1351251582 ? 16 : part.min;
    const y0 = grade + min - (min > 0 ? 0 : 1.15);
    const roofH = part.roof ? Math.min(part.roofH, part.id === 1348572722 ? 0.35 : 2.4) : 0.22;
    const eave = grade + height - roofH;
    walls.push(extrude(part.ring, y0, eave, "sandstone"));
    if (part.id === 1348572722) roofGeoms.push(extrude(part.ring, eave, eave + 0.18, "tile"));
    else if (part.id === 1348429692 || part.id === 1348428909 || part.id === 1348429203)
      roofGeoms.push(gableRoof(part.ring, eave, part.id === 1348429692 ? 3.4 : 2.2, part.id === 1348429692 ? 0 : 90));
    else if (part.roof === "skillion" && typeof part.dir === "number")
      roofGeoms.push(skillionRoof(part.ring, eave, Math.min(part.roofH, 1.35), part.dir));
    else if (part.roof === "gabled") roofGeoms.push(gableRoof(part.ring, eave, Math.min(part.roofH, 2.8), part.dir));
    else roofGeoms.push(extrude(part.ring, eave, eave + 0.22, "tile"));
    return { grade, eave, y0 };
  }

  dalWardParts.forEach((part) => raise(part, fieldDalWard.has(part.id) ? buffGeoms : brickGeoms));
  const championsMass = championsParts.map((part) => ({ part, ...raise(part, stoneGeoms) }));

  function pane(x: number, y: number, z: number, yaw: number, w: number, h: number, ox = 0, oz = 0) {
    panes.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(w, h, 1)).setPosition(x, y, z));
    frames.push(
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(w + 0.22, h + 0.2, 0.12))
        .setPosition(x + ox * 0.02, y, z + oz * 0.02),
    );
  }

  function dress(
    ring: Ring,
    grade: number,
    stories: number,
    story: number,
    sill0: number,
    wide: boolean,
    skip?: (x: number, z: number, floor: number, ox: number, oz: number) => boolean,
  ) {
    const area = signedArea(ring);
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [xx, zz] = ring[(i + 1) % ring.length];
      const dx = xx - x;
      const dz = zz - z;
      const length = Math.hypot(dx, dz);
      if (length < 3.4) continue;
      const ux = dx / length;
      const uz = dz / length;
      const { ox, oz } = outward(area, dx, dz, length);
      const yaw = Math.atan2(ox, oz);
      const spacing = wide ? 2.35 : 3.15;
      const bays = Math.max(1, Math.floor((length - 1.8) / spacing));
      for (let bay = 0; bay < bays; bay++) {
        const u = ((bay + 0.5) / bays) * length;
        const px = x + ux * u + ox * 0.12;
        const pz = z + uz * u + oz * 0.12;
        for (let floor = 0; floor < stories; floor++) {
          if (skip?.(px, pz, floor, ox, oz)) continue;
          const y = grade + sill0 + floor * story;
          const w = wide ? 0.72 : 1.05;
          const h = wide ? 3.85 : floor === 0 ? 2.15 : 2.05;
          pane(px, y, pz, yaw, w, h, ox, oz);
        }
      }
    }
  }

  function wallBand(
    ring: Ring,
    y: number,
    h: number,
    depth: number,
    material: MeshStandardMaterial,
    minLength = 2.2,
    skip?: (x: number, z: number, ox: number, oz: number) => boolean,
  ) {
    const area = signedArea(ring);
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [xx, zz] = ring[(i + 1) % ring.length];
      const dx = xx - x;
      const dz = zz - z;
      const length = Math.hypot(dx, dz);
      if (length < minLength) continue;
      const { ox, oz } = outward(area, dx, dz, length);
      const mx = (x + xx) / 2;
      const mz = (z + zz) / 2;
      if (skip?.(mx, mz, ox, oz)) continue;
      addBox(group, material, mx + ox * (depth / 2), y, mz + oz * (depth / 2), length + 0.08, h, depth, Math.atan2(ox, oz));
    }
  }

  function addArch(x: number, y: number, z: number, yaw: number, width: number, height: number, depth: number) {
    const nx = Math.sin(yaw);
    const nz = Math.cos(yaw);
    const tx = Math.cos(yaw);
    const tz = -Math.sin(yaw);
    const recess = new Mesh(archedTunnel(width * 0.9, height * 0.94, depth * 0.62), dark);
    recess.position.set(x + nx * 0.05, y, z + nz * 0.05);
    recess.rotation.y = yaw;
    recess.castShadow = recess.receiveShadow = true;
    group.add(recess);
    addBox(
      group,
      limestone,
      x - tx * (width / 2 + 0.2),
      y + height * 0.4,
      z - tz * (width / 2 + 0.2),
      0.38,
      height * 0.8,
      depth,
      yaw,
    );
    addBox(
      group,
      limestone,
      x + tx * (width / 2 + 0.2),
      y + height * 0.4,
      z + tz * (width / 2 + 0.2),
      0.38,
      height * 0.8,
      depth,
      yaw,
    );
    const radius = width / 2;
    for (let k = 0; k < 15; k++) {
      const t = (Math.PI * (k + 0.5)) / 15;
      addBox(
        group,
        limestone,
        x + tx * Math.cos(t) * radius + nx * 0.04,
        y + height - radius + Math.sin(t) * radius * 0.94,
        z + tz * Math.cos(t) * radius + nz * 0.04,
        0.28,
        0.28,
        depth,
        yaw,
      );
    }
    addBox(group, limestone, x, y + height + 0.16, z, width + 0.85, 0.26, depth + 0.08, yaw);
  }

  const dalGrade = (dalWard.ring as Ring).reduce((sum, [x, z]) => sum + ground(x, z), 0) / dalWard.ring.length;
  const champGrade =
    (champions.ring as Ring).reduce((sum, [x, z]) => sum + ground(x, z), 0) / champions.ring.length;

  dress(dalWard.ring as Ring, dalGrade, 3, 3.05, 2.25, false, (x, z, _floor, _ox, oz) => {
    if (z < -199.2 && x > 326.8 && x < 346.2) return true;
    if (oz > 0.45 && z > -173.2) return true;
    return false;
  });
  dress(champions.ring as Ring, champGrade, 5, 3.38, 6.55, true, (x, z, floor, ox, oz) => {
    if (floor === 0) return true;
    if (x > 439.2 && z < -193.2) return true;
    if (oz > 0.4 && z > -148.5) return true;
    if (ox > 0.5 && z < -190) return true;
    if (oz < -0.45 && z < -199.4) return true;
    return false;
  });

  wallBand(dalWard.ring as Ring, dalGrade + 1.95, 3.9, 0.28, stone, 2.2, (_x, z, _ox, oz) => oz > 0.45 && z > -173);
  wallBand(dalWard.ring as Ring, dalGrade + 4.05, 0.2, 0.36, limestone);
  wallBand(dalWard.ring as Ring, dalGrade + 12.55, 1.15, 0.18, cream, 4, (_x, z) => z < -199.4);
  wallBand(dalWard.ring as Ring, dalGrade + 13.55, 0.42, 0.22, fascia, 4);
  wallBand(champions.ring as Ring, champGrade + 2.55, 5.15, 0.32, limestone);
  wallBand(champions.ring as Ring, champGrade + 5.28, 0.26, 0.42, limestone);
  wallBand(champions.ring as Ring, champGrade + 19.55, 0.22, 0.28, limestone, 4);

  // Stadium Drive north face: brick field, sandstone base, pale gold panel, arched tunnel.
  const entryX = 336.4;
  const entryZ = -201.62;
  const entryY = ground(entryX, entryZ);
  addBox(group, goldMetal, entryX, entryY + 12.35, entryZ - 0.16, 13.4, 10.2, 0.22);
  const goldFace = new Mesh(new PlaneGeometry(13.2, 10.0), gold);
  goldFace.position.set(entryX, entryY + 12.35, entryZ - 0.3);
  goldFace.rotation.y = Math.PI;
  group.add(goldFace);
  addBox(group, dark, entryX - 3.85, entryY + 8.35, entryZ - 0.22, 0.28, 13.1, 0.28);
  addBox(group, dark, entryX + 3.85, entryY + 8.35, entryZ - 0.22, 0.28, 13.1, 0.28);
  const sign = new Mesh(new PlaneGeometry(12.4, 1.48), folsomSign());
  sign.position.set(entryX, entryY + 6.58, entryZ - 0.52);
  sign.rotation.y = Math.PI;
  group.add(sign);
  addBox(group, cream, entryX, entryY + 6.58, entryZ - 0.3, 12.85, 1.72, 0.18);
  addBox(group, fascia, entryX, entryY + 7.52, entryZ - 0.28, 13.15, 0.16, 0.2);
  addArch(entryX, entryY, entryZ + 0.12, Math.PI, 3.55, 4.75, 0.68);
  addBox(group, stone, entryX, entryY + 2.35, entryZ + 0.08, 5.4, 4.7, 0.22);
  for (const x of [314.8, 320.6, 326.4, 346.4, 352.2, 358.0, 363.6]) {
    addBox(group, stone, x, entryY + 7.35, entryZ + 0.06, 0.78, 11.1, 0.18);
  }
  for (const x of [317.6, 323.4, 349.4, 355.2, 361.0]) {
    pane(x, entryY + 2.45, entryZ - 0.08, Math.PI, 1.12, 2.35);
    pane(x, entryY + 5.85, entryZ - 0.08, Math.PI, 1.12, 2.55);
    pane(x, entryY + 9.15, entryZ - 0.08, Math.PI, 1.12, 2.45);
    addBox(group, limestone, x, entryY + 1.22, entryZ - 0.02, 1.32, 0.12, 0.16);
    addBox(group, limestone, x, entryY + 4.52, entryZ - 0.02, 1.32, 0.12, 0.16);
    addBox(group, limestone, x, entryY + 7.82, entryZ - 0.02, 1.32, 0.12, 0.16);
  }
  for (const x of [312.4, 324.8, 348.2, 360.6]) {
    const mast = new Mesh(new CylinderGeometry(0.09, 0.12, 16.4, 8), iron);
    mast.position.set(x, entryY + 8.2, entryZ - 1.15);
    mast.castShadow = true;
    group.add(mast);
  }
  addBox(group, fascia, 336.4, entryY + 14.55, -201.35, 64.2, 0.55, 0.28);

  // West street return: sandstone double-arch portal under the brick wall.
  const westX = 303.42;
  const westZ = -188.6;
  const westEntryY = ground(westX, westZ);
  addBox(group, stone, westX + 0.18, westEntryY + 3.15, westZ, 0.42, 6.3, 8.6);
  addArch(westX - 0.08, westEntryY, westZ - 1.85, -Math.PI / 2, 2.55, 4.15, 0.52);
  addArch(westX - 0.08, westEntryY, westZ + 1.85, -Math.PI / 2, 2.55, 4.15, 0.52);
  addBox(group, doorMat, westX + 0.12, westEntryY + 1.85, westZ - 1.85, 0.12, 3.45, 1.85);
  addBox(group, doorMat, westX + 0.12, westEntryY + 1.85, westZ + 1.85, 0.12, 3.45, 1.85);
  for (let step = 0; step < 4; step++) {
    addBox(group, limestone, westX - 0.85 - step * 0.38, westEntryY + 0.14 + step * 0.15, westZ, 0.42, 0.15, 7.4);
  }

  // West street wing keeps the small tile eave and sandstone cheek from the north photos.
  const westY = ground(308.2, -200.4);
  addBox(group, stone, 308.15, westY + 7.2, -200.55, 8.6, 14.4, 0.22);
  roofGeoms.push(
    gableRoof(
      [
        [304.1, -201.4],
        [312.4, -201.4],
        [312.4, -197.6],
        [304.1, -197.6],
      ],
      westY + 14.2,
      1.85,
      90,
    ),
  );

  // Field side after the Touchdown Club work: tan gables, video-board silhouette, loge boxes.
  const gables = [
    { x: 324.4, width: 12.2 },
    { x: 348.6, width: 12.2 },
  ];
  for (const gable of gables) {
    const y = ground(gable.x, -172.3);
    buffGeoms.push(gableFace(gable.x, -171.55, gable.width, y + 14.35, 4.55, 1.65));
    roofGeoms.push(
      gableRoof(
        [
          [gable.x - gable.width / 2 - 0.25, -173.45],
          [gable.x + gable.width / 2 + 0.25, -173.45],
          [gable.x + gable.width / 2 + 0.25, -171.25],
          [gable.x - gable.width / 2 - 0.25, -171.25],
        ],
        y + 14.35,
        4.55,
        0,
      ),
    );
    addBox(group, buff, gable.x + (gable.x < 336 ? 4.55 : -4.55), y + 18.65, -172.15, 1.2, 5.6, 1.2);
    addBox(group, limestone, gable.x + (gable.x < 336 ? 4.55 : -4.55), y + 21.55, -172.15, 1.4, 0.22, 1.4);
    const roundel = new Mesh(new CircleGeometry(0.78, 22), limestone);
    roundel.position.set(gable.x, y + 16.75, -169.82);
    group.add(roundel);
    pane(gable.x - 1.45, y + 15.45, -169.88, 0, 1.15, 0.95);
    pane(gable.x + 1.45, y + 15.45, -169.88, 0, 1.15, 0.95);
    pane(gable.x - 2.55, y + 12.55, -169.88, 0, 0.85, 1.15);
    pane(gable.x + 2.55, y + 12.55, -169.88, 0, 0.85, 1.15);
  }
  const boardY = ground(336.5, -172.1);
  addBox(group, dark, 336.5, boardY + 17.15, -170.55, 10.6, 6.6, 0.42);
  addBox(group, limestone, 336.5, boardY + 20.55, -170.55, 11.1, 0.26, 0.5);
  addBox(group, limestone, 336.5, boardY + 13.75, -170.55, 11.1, 0.26, 0.5);
  addBox(group, buff, 336.5, boardY + 12.35, -171.35, 12.6, 2.2, 1.25);

  const clubY = ground(336.4, -168.8);
  addBox(group, buff, 336.4, clubY + 8.35, -169.72, 47.4, 9.1, 1.55);
  addBox(group, stone, 336.4, clubY + 2.15, -169.15, 47.6, 4.3, 0.42);
  for (let i = 0; i < 13; i++) {
    const x = 315.4 + i * 3.5;
    addBox(group, buff, x, clubY + 8.35, -168.78, 0.42, 8.6, 0.42);
    addBox(group, glassDark, x + 1.72, clubY + 10.15, -168.68, 2.55, 2.85, 0.12);
    addBox(group, limestone, x + 1.72, clubY + 11.68, -168.68, 2.75, 0.14, 0.18);
    addBox(group, glassDark, x + 1.72, clubY + 6.55, -168.68, 2.55, 2.75, 0.12);
    addBox(group, limestone, x + 1.72, clubY + 8.02, -168.68, 2.75, 0.14, 0.18);
  }
  addBox(group, limestone, 336.4, clubY + 12.05, -168.92, 47.2, 0.24, 0.58);
  addBox(group, limestone, 336.4, clubY + 4.35, -169.05, 47.2, 0.28, 0.72);
  addBox(group, fascia, 336.4, clubY + 12.45, -169.35, 47.4, 0.32, 0.85);
  for (let row = 0; row < 5; row++) {
    const z = -167.55 + row * 1.22;
    const y = clubY + 0.72 + row * 0.34;
    addBox(group, seat, 336.4, y, z, 44.2, 0.26, 1.05);
    addBox(group, iron, 336.4, y + 0.42, z + 0.42, 44.2, 0.06, 0.06);
  }

  // Champions Center: limestone arcade, tower crown, field loggia, rooftop rail.
  const arcadeY = ground(444.1, -194.2);
  addBox(group, limestone, 444.55, arcadeY + 2.65, -203.15, 9.8, 5.3, 0.58);
  addArch(441.55, arcadeY, -203.42, Math.PI, 2.95, 4.25, 0.5);
  addArch(447.45, arcadeY, -203.42, Math.PI, 3.05, 4.25, 0.5);
  const champPlaque = new Mesh(new PlaneGeometry(7.6, 0.72), championsSign());
  champPlaque.position.set(444.55, arcadeY + 5.45, -203.52);
  champPlaque.rotation.y = Math.PI;
  group.add(champPlaque);
  addBox(group, doorMat, 441.55, arcadeY + 1.9, -203.18, 2.2, 3.55, 0.12);
  addBox(group, doorMat, 447.45, arcadeY + 1.9, -203.18, 2.25, 3.55, 0.12);
  for (let step = 0; step < 5; step++) {
    addBox(group, limestone, 444.55, arcadeY + 0.18 + step * 0.16, -204.55 - step * 0.38, 8.4, 0.16, 0.42);
  }

  const streetArches: [number, number, number][] = [
    [408.6, -201.22, Math.PI],
    [416.8, -201.26, Math.PI],
    [425.2, -201.32, Math.PI],
    [433.4, -201.38, Math.PI],
    [448.98, -186.4, Math.PI / 2],
    [448.98, -172.6, Math.PI / 2],
    [448.98, -158.4, Math.PI / 2],
    [448.98, -148.2, Math.PI / 2],
  ];
  for (const [x, z, yaw] of streetArches) addArch(x, ground(x, z), z, yaw, 2.45, 3.95, 0.44);

  const tower = championsMass.find((item) => item.part.id === 1348572722)!;
  addBox(group, limestone, 444.82, tower.grade + 2.55, -198.75, 9.35, 5.15, 9.15);
  for (let floor = 0; floor < 4; floor++) {
    const y = tower.grade + 8.35 + floor * 4.55;
    for (const dx of [-1.62, 0, 1.62]) {
      pane(444.82 + dx, y, -203.22, Math.PI, 0.58, 3.55);
      pane(449.32, y, -198.75 + dx, Math.PI / 2, 0.58, 3.55);
      addBox(group, limestone, 444.82 + dx, y - 1.92, -203.18, 0.78, 0.12, 0.16);
      addBox(group, bronze, 444.82 + dx, y, -203.28, 0.08, 3.55, 0.08);
    }
  }
  addBox(group, limestone, 444.82, tower.grade + 30.55, -198.75, 9.35, 4.15, 9.15);
  addBox(group, limestone, 444.82, tower.grade + 32.75, -198.75, 9.75, 0.28, 9.55);
  addBox(group, limestone, 444.82, tower.grade + 28.55, -198.75, 9.55, 0.22, 9.35);
  for (const [x, z, yaw] of [
    [444.82, -203.38, Math.PI],
    [449.48, -198.75, Math.PI / 2],
    [444.82, -194.12, 0],
    [440.16, -198.75, -Math.PI / 2],
  ] as const) {
    for (const dx of [-1.62, 0, 1.62]) {
      pane(x + Math.cos(yaw) * dx, tower.grade + 30.55, z - Math.sin(yaw) * dx, yaw, 0.48, 2.35);
    }
  }

  // Street wings: mixed punched lights and grouped tall stacks from the Populous elevation.
  for (let floor = 1; floor < 5; floor++) {
    const y = champGrade + 6.45 + floor * 3.38;
    for (const x of [406.4, 409.6, 412.8, 421.6, 424.8, 428.0, 436.2]) pane(x, y, -201.58, Math.PI, 0.92, 2.85);
    for (const x of [415.4, 431.6]) {
      pane(x, y, -201.58, Math.PI, 0.58, 3.45);
      pane(x + 0.95, y, -201.58, Math.PI, 0.58, 3.45);
      pane(x + 1.9, y, -201.58, Math.PI, 0.58, 3.45);
    }
  }
  for (let floor = 1; floor < 5; floor++) {
    const y = champGrade + 6.45 + floor * 3.38;
    for (const z of [-188.4, -181.2, -174.0, -166.8, -159.6, -152.4]) pane(449.18, y, z, Math.PI / 2, 0.92, 2.85);
    for (const z of [-184.6, -163.2]) {
      pane(449.18, y, z, Math.PI / 2, 0.58, 3.45);
      pane(449.18, y, z + 0.95, Math.PI / 2, 0.58, 3.45);
      pane(449.18, y, z + 1.9, Math.PI / 2, 0.58, 3.45);
    }
  }

  const lanternY = ground(427.4, -147.2);
  addBox(group, stone, 427.4, lanternY + 22.15, -147.2, 4.6, 3.8, 4.6);
  addBox(group, limestone, 427.4, lanternY + 24.15, -147.2, 4.9, 0.22, 4.9);
  roofGeoms.push(
    gableRoof(
      [
        [424.85, -149.75],
        [429.95, -149.75],
        [429.95, -144.65],
        [424.85, -144.65],
      ],
      lanternY + 24.25,
      1.55,
      90,
    ),
  );
  for (const [dx, dz, yaw] of [
    [0, 2.35, 0],
    [2.35, 0, Math.PI / 2],
    [0, -2.35, Math.PI],
    [-2.35, 0, -Math.PI / 2],
  ] as const) {
    pane(427.4 + dx, lanternY + 22.15, -147.2 + dz, yaw, 0.55, 1.55);
    pane(427.4 + dx + Math.cos(yaw) * 0.85, lanternY + 22.15, -147.2 + dz - Math.sin(yaw) * 0.85, yaw, 0.55, 1.55);
    pane(427.4 + dx - Math.cos(yaw) * 0.85, lanternY + 22.15, -147.2 + dz + Math.sin(yaw) * 0.85, yaw, 0.55, 1.55);
  }

  // Field pavilions and two-level loggia from the 2016 end-zone photos.
  const leftPavY = ground(404.8, -148.4);
  addBox(group, stone, 404.8, leftPavY + 12.4, -143.05, 11.6, 16.8, 0.28);
  roofGeoms.push(
    gableRoof(
      [
        [398.8, -149.4],
        [410.8, -149.4],
        [410.8, -142.5],
        [398.8, -142.5],
      ],
      leftPavY + 20.55,
      3.25,
      0,
    ),
  );
  stoneGeoms.push(gableFace(404.8, -142.42, 11.4, leftPavY + 20.55, 3.25, 0.28));
  const oculus = new Mesh(lunette(0.92), glassDark);
  oculus.position.set(404.8, leftPavY + 21.35, -142.18);
  group.add(oculus);
  addBox(group, limestone, 404.8, leftPavY + 21.35, -142.22, 2.05, 0.12, 0.16);
  for (const x of [401.6, 404.8, 408.0]) {
    pane(x, leftPavY + 15.55, -142.38, 0, 0.92, 5.85);
    pane(x, leftPavY + 9.45, -142.38, 0, 0.92, 4.85);
    addBox(group, limestone, x, leftPavY + 12.52, -142.32, 1.12, 0.12, 0.16);
    addBox(group, limestone, x, leftPavY + 6.92, -142.32, 1.12, 0.12, 0.16);
  }
  addBox(group, stone, 401.2, leftPavY + 21.15, -147.6, 1.15, 3.6, 1.15);
  addBox(group, stone, 408.4, leftPavY + 21.35, -147.4, 1.05, 3.9, 1.05);

  const rightPavY = ground(441.6, -148.2);
  addBox(group, stone, 441.6, rightPavY + 12.4, -142.85, 10.8, 16.8, 0.28);
  roofGeoms.push(
    gableRoof(
      [
        [436.2, -149.2],
        [447.2, -149.2],
        [447.2, -142.4],
        [436.2, -142.4],
      ],
      rightPavY + 20.55,
      3.15,
      0,
    ),
  );
  stoneGeoms.push(gableFace(441.6, -142.38, 10.6, rightPavY + 20.55, 3.15, 0.28));
  addBox(group, dark, 441.6, rightPavY + 21.55, -142.18, 2.4, 1.15, 0.12);
  addBox(group, stone, 441.6, rightPavY + 21.05, -147.4, 1.15, 3.4, 1.15);
  for (const x of [438.6, 441.6, 444.6]) {
    pane(x, rightPavY + 15.45, -142.32, 0, 0.88, 5.65);
    pane(x, rightPavY + 9.35, -142.32, 0, 0.88, 4.65);
    addBox(group, limestone, x, rightPavY + 12.52, -142.26, 1.08, 0.12, 0.16);
    addBox(group, limestone, x, rightPavY + 6.92, -142.26, 1.08, 0.12, 0.16);
  }

  for (let i = 0; i < 11; i++) {
    const x = 412.2 + i * 2.25;
    const y = ground(x, -143.05);
    addBox(group, limestone, x, y + 7.15, -142.42, 0.4, 4.6, 0.4);
    addBox(group, limestone, x, y + 12.15, -142.42, 0.4, 4.4, 0.4);
    addBox(group, glassDark, x + 1.12, y + 7.25, -142.28, 1.55, 3.55, 0.1);
    addBox(group, glassDark, x + 1.12, y + 12.15, -142.28, 1.55, 3.35, 0.1);
  }
  addBox(group, limestone, 423.4, ground(423.4, -143.05) + 9.55, -142.55, 25.6, 0.28, 1.15);
  addBox(group, limestone, 423.4, ground(423.4, -143.05) + 14.55, -142.55, 25.6, 0.28, 1.15);
  addBox(group, stone, 423.4, ground(423.4, -143.2) + 17.55, -143.05, 25.8, 4.8, 0.28);
  for (let i = 0; i < 14; i++) {
    pane(411.8 + i * 1.75, ground(423.4, -143.2) + 17.65, -142.78, 0, 0.72, 2.35);
  }

  const terraceY = champGrade + 21.35;
  addBox(group, limestone, 421.4, terraceY, -194.4, 36.4, 0.18, 0.22);
  addBox(group, limestone, 444.9, terraceY, -168.6, 0.22, 0.18, 48.2);
  addBox(group, limestone, 421.4, terraceY + 0.55, -194.4, 36.4, 0.08, 0.08);
  addBox(group, limestone, 444.9, terraceY + 0.55, -168.6, 0.08, 0.08, 48.2);
  addBox(group, stone, 422.6, champGrade + 20.75, -186.4, 28.4, 0.22, 16.8);

  const bridge = championsMass.find((item) => item.part.id === 1351376968)!;
  addBox(group, glassDark, 377.6, bridge.grade + 12.35, -197.15, 16.4, 2.15, 0.12);
  addBox(group, limestone, 377.6, bridge.grade + 13.55, -197.15, 16.8, 0.18, 0.22);
  addBox(group, stone, 377.6, bridge.grade + 11.15, -197.15, 16.6, 0.28, 3.4);

  const brickWalls = mergeGeometries(brickGeoms, false);
  const buffWalls = mergeGeometries(buffGeoms, false);
  const stoneWalls = mergeGeometries(stoneGeoms, false);
  const roofs = mergeGeometries(roofGeoms, false);
  if (!brickWalls || !buffWalls || !stoneWalls || !roofs) throw new Error("Dal Ward geometry merge failed");
  group.add(mesh(brickWalls, brick, "dal-ward-walls"));
  group.add(mesh(buffWalls, buff, "dal-ward-field-walls"));
  group.add(mesh(stoneWalls, stone, "champions-walls"));

  const surrounds = new InstancedMesh(new BoxGeometry(1, 1, 1), limestone, Math.max(1, frames.length));
  surrounds.name = "dal-ward-trim";
  frames.forEach((matrix, i) => surrounds.setMatrixAt(i, matrix));
  surrounds.castShadow = surrounds.receiveShadow = true;
  group.add(surrounds);

  group.add(mesh(roofs, tile, "dal-ward-roofs"));

  const windows = new InstancedMesh(sash.geometry, glass, Math.max(1, panes.length));
  windows.name = "dal-ward-windows";
  panes.forEach((matrix, i) => windows.setMatrixAt(i, matrix));
  windows.castShadow = false;
  windows.receiveShadow = true;
  group.add(windows);

  return { group, rings };
}
