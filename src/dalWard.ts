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
import { outwardSash } from "./landmarkMesh.ts";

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

// Clip a ring to one side of an axis-aligned line.
function half(ring: Ring, axis: 0 | 1, at: number, side: 1 | -1) {
  const kept: Ring = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const da = (a[axis] - at) * side;
    const db = (b[axis] - at) * side;
    if (da >= 0) kept.push(a);
    if (da * db < 0) {
      const t = da / (da - db);
      kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return kept;
}

// `dir` follows OSM roof:direction: the way a slope faces, square to the ridge.
// A ring only has corners, so the roof is built as two halves that meet on the
// ridge. Without that seam there is nothing to lift and the gable lies flat.
function gableRoof(ring: Ring, eave: number, rise: number, dir: number | "along" | null) {
  const xs = ring.map(([x]) => x);
  const zs = ring.map(([, z]) => z);
  const wide = Math.max(...xs) - Math.min(...xs);
  const deep = Math.max(...zs) - Math.min(...zs);
  const ridgeAlongX = dir === 0 || dir === 180 || (dir === "along" && wide >= deep);
  const axis = ridgeAlongX ? 1 : 0;
  const ridge = ridgeAlongX ? Math.min(...zs) + deep / 2 : Math.min(...xs) + wide / 2;
  const reach = Math.max(0.4, (ridgeAlongX ? deep : wide) / 2);
  const slopes = ([1, -1] as const).map((side) => {
    const geometry = extrude(half(ring, axis, ridge, side), eave, eave + 0.22, "tile");
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const across = ridgeAlongX ? position.getZ(i) : position.getX(i);
      const lift = rise * (1 - Math.min(1, Math.abs(across - ridge) / reach));
      position.setY(i, position.getY(i) + lift);
    }
    geometry.computeVertexNormals();
    projectFinish(geometry, "tile");
    return geometry;
  });
  return mergeGeometries(slopes, false)!;
}

// Hip or pyramid: lift the middle and leave every eave at the wall head.
function pyramidRoof(ring: Ring, eave: number, rise: number) {
  const geometry = extrude(ring, eave, eave + 0.22, "tile");
  const mid = centroid(ring);
  const position = geometry.getAttribute("position");
  let reach = 0.4;
  for (const [x, z] of ring) reach = Math.max(reach, Math.hypot(x - mid.x, z - mid.z));
  for (let i = 0; i < position.count; i++) {
    const radius = Math.hypot(position.getX(i) - mid.x, position.getZ(i) - mid.z);
    position.setY(i, position.getY(i) + rise * (1 - Math.min(1, radius / reach)));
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
    ctx.fillStyle = buff ? "#8a6d52" : "#b3a59a";
    ctx.fillRect(0, 0, size, size);
    const brickH = 18;
    const brickW = 46;
    const mortar = 3;
    const palette = buff
      ? ["#c4a07a", "#b8926c", "#d0ae88", "#c09a74", "#b38764", "#c9a57e"]
      : ["#9c8076", "#a58a80", "#917469", "#ad9389", "#977b70", "#a08479"];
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
    color: buff ? 0xf3e0c8 : 0xffffff,
    map,
    bumpMap: map,
    bumpScale: 0.06,
    roughness: 0.92,
  });
}

function folsomSign() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 184;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#77736b";
  ctx.fillRect(0, 0, 1024, 184);
  ctx.strokeStyle = "#2b323c";
  ctx.lineWidth = 26;
  ctx.strokeRect(0, 0, 1024, 184);
  ctx.fillStyle = "#e3c35a";
  ctx.font = "700 86px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const letters = [..."FOLSOM FIELD"];
  letters.forEach((letter, i) => ctx.fillText(letter, 512 + (i - (letters.length - 1) / 2) * 76, 96));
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
  ctx.fillStyle = "#cbb87a88";
  for (let x = 18; x < 512; x += 28) ctx.fillRect(x, 0, 2, 640);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.18, side: DoubleSide });
}

function championsRoofMarkMaterial() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  // Large grey interlocking CU monogram (aerial Appendix B #8).
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = "#696f76";
  ctx.fillStyle = "#696f76";
  const drawPath = (pts: [number, number][], lw: number) => {
    ctx.lineWidth = lw;
    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  // Athletic octagonal "C" on left/upper-left, opening right.
  drawPath(
    [
      [34, -84],
      [34, -124],
      [-126, -124],
      [-156, -94],
      [-156, 46],
      [-126, 76],
      [34, 76],
      [34, 36],
    ],
    40,
  );
  // Interlocking athletic "U" on right/lower-right, opening up.
  ctx.globalCompositeOperation = "destination-out";
  drawPath(
    [
      [-34, -46],
      [-34, 108],
      [-6, 136],
      [120, 136],
      [148, 108],
      [148, -46],
    ],
    58,
  );
  ctx.globalCompositeOperation = "source-over";
  drawPath(
    [
      [-34, -42],
      [-34, 108],
      [-6, 136],
      [120, 136],
      [148, 108],
      [148, -42],
    ],
    40,
  );
  ctx.fillRect(-58, -50, 48, 18);
  ctx.fillRect(124, -50, 48, 18);
  ctx.restore();
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    roughness: 0.9,
    metalness: 0.02,
  });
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
  stone.color.setRGB(1.12, 1.14, 1.1);
  // Champions sandstone is a warm golden buff in the 2016 field and street photos.
  const paleStone = stone.clone();
  paleStone.color.setRGB(1.18, 1.1, 0.96);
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
  const flatRoofs: BufferGeometry[] = [];
  const panes: Matrix4[] = [];
  const frames: Matrix4[] = [];

  // OSM tags run tall against the photographs. Keep the surveyed rings and
  // use photo heights: Dal Ward is a low brick block, Champions is five stories.
  const photoHeight: Record<number, number> = {
    1348427126: 10.2,
    1348429690: 13.9,
    1348429691: 13.9,
    1348429692: 14.8,
    1348428909: 13.9,
    1348429203: 13.9,
    1348429204: 13.9,
    1348429205: 13.9,
    1348572719: 20.4,
    1351377183: 18.5,
    1351374526: 20.6,
    1348572720: 20.6,
    1351374527: 20.8,
    1348572721: 20.8,
    1349012652: 22.4,
    1348572723: 22.9,
    1348572722: 24.4,
    1351376968: 14.8,
  };

  // The street block hides a flat roof behind its pale parapet.
  // Champions aerials show a flat terrace behind the field pavilions, not the
  // OSM skillions that otherwise hang as loose tile planes over the south face.
  const flat = new Set([
    1348429690, 1348429691, 1348428909, 1348429203, 1348429204, 1348429205, 1348572719, 1351374526, 1348572720,
    1351374527, 1348572721,
  ]);
  const fieldDalWard = new Set([1348427126, 1348429692]);

  function raise(part: Part, walls: BufferGeometry[], datum?: number) {
    const mid = centroid(part.ring);
    const grade = datum ?? ground(mid.x, mid.z);
    const height = photoHeight[part.id] ?? part.height;
    const min = part.min;
    const y0 = grade + min - (min > 0 ? 0 : 1.15);
    const level = !part.roof || flat.has(part.id);
    const roofH = !level ? Math.min(part.roofH, part.id === 1348572722 ? 0.35 : 2.4) : 0.22;
    const eave = grade + height - roofH;
    walls.push(extrude(part.ring, y0, eave, "sandstone"));
    if (level) flatRoofs.push(extrude(part.ring, eave, eave + 0.22, "tile"));
    else if (part.id === 1348572722) roofGeoms.push(pyramidRoof(part.ring, eave + 4.48, 2.15));
    else if (part.id === 1348429692) roofGeoms.push(gableRoof(part.ring, eave, 3.4, 0));
    else if (part.roof === "skillion" && typeof part.dir === "number")
      roofGeoms.push(skillionRoof(part.ring, eave, Math.min(part.roofH, 1.35), part.dir));
    else roofGeoms.push(gableRoof(part.ring, eave, Math.min(part.roofH, 2.8), part.dir));
    return { grade, eave, y0 };
  }

  // OSM 1351251582 is a thin rooftop canopy outside the walls. No photo shows its
  // supports, and drawn alone it hangs in the air.
  const detached = 1351251582;
  const dalGrade = ground(336.4, -201.6);
  dalWardParts.forEach((part) =>
    fieldDalWard.has(part.id) ? raise(part, buffGeoms) : raise(part, brickGeoms, dalGrade),
  );
  const championsMass = championsParts.filter((part) => part.id !== detached).map((part) => ({ part, ...raise(part, stoneGeoms) }));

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
          const h = wide ? 2.5 : floor === 0 ? 2.15 : 2.05;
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

  function addArch(
    x: number,
    y: number,
    z: number,
    yaw: number,
    width: number,
    height: number,
    depth: number,
    voussoir = limestone,
  ) {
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
      voussoir,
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
      voussoir,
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
        voussoir,
        x + tx * Math.cos(t) * radius + nx * 0.04,
        y + height - radius + Math.sin(t) * radius * 0.94,
        z + tz * Math.cos(t) * radius + nz * 0.04,
        0.28,
        0.28,
        depth,
        yaw,
      );
    }
    addBox(group, voussoir, x, y + height + 0.16, z, width + 0.85, 0.26, depth + 0.08, yaw);
  }

  const champGrade =
    (champions.ring as Ring).reduce((sum, [x, z]) => sum + ground(x, z), 0) / champions.ring.length;

  dress(dalWard.ring as Ring, dalGrade, 2, 5.2, 2.6, false, (_x, z, _floor, _ox, oz) => oz < -0.45 || (oz > 0.45 && z > -173.2));
  // Champions windows are placed from the street and field photos below. The
  // generic ring dress doubled those bays and ignored the corner tower groups.

  const fieldSide = (_x: number, z: number, _ox: number, oz: number) => oz > 0.45 && z > -173;
  wallBand(dalWard.ring as Ring, dalGrade + 1.85, 5.7, 0.24, stone, 0.5, fieldSide);
  wallBand(dalWard.ring as Ring, dalGrade + 12.8, 2.25, 0.16, cream, 0.5, fieldSide);
  wallBand(champions.ring as Ring, champGrade + 5.28, 0.26, 0.42, limestone);

  // Stadium Drive north face, laid out from the straight-on photo. The arch is
  // about 2.8 m wide there, which sets 5 m bays, a sandstone storey to 4.7 m, one
  // tall brick storey and a pale parapet. The scoreboard backs hang above it on
  // posts that stand clear of the wall.
  const entryX = 336.4;
  const northWall = (x: number) => -201.14 - (x - 312.7) * 0.0081;
  const steel = new MeshStandardMaterial({ color: 0x38414d, roughness: 0.55, metalness: 0.25 });
  const lights = (x: number, y: number, h: number, leaves: number) => {
    const z = northWall(x) - 0.2;
    addBox(group, glassDark, x, dalGrade + y, z, 1.65, h, 0.22);
    for (let i = 0; i <= leaves; i++)
      addBox(group, steel, x, dalGrade + y - h / 2 + (h * i) / leaves, z - 0.12, 1.65, 0.07, 0.05);
    for (const side of [-0.82, 0.82]) addBox(group, steel, x + side, dalGrade + y, z - 0.12, 0.07, h, 0.05);
  };

  for (const x of [331.9, 340.9, 327, 322.2, 317.4, 345.5, 349.8, 354.1]) {
    lights(x, 7.85, 3.9, 5);
    if (x > 325) lights(x, 2.5, 2.25, 3);
  }
  for (const x of [312.95, 315, 319.8, 324.6, 329.4, 343.4, 347.6, 352])
    addBox(group, cream, x, dalGrade + 8.2, northWall(x) - 0.06, 0.55, 7, 0.24);
  addBox(group, stone, 358.1, dalGrade + 6.9, northWall(358.1) - 0.04, 3.6, 13.9, 0.24);
  lights(358.1, 7.85, 3.9, 5);

  // Entry bay: sandstone from the arch to the parapet between two steel columns.
  addBox(group, stone, entryX, dalGrade + 6.9, northWall(entryX) - 0.12, 5, 13.8, 0.36);
  lights(entryX, 7.85, 3.9, 5);
  addArch(entryX, dalGrade, northWall(entryX) - 0.5, Math.PI, 2.8, 4.3, 0.5, stone);
  for (const side of [-2.5, 2.5]) {
    const x = entryX + side;
    addBox(group, stone, x, dalGrade + 2.2, northWall(x) - 0.85, 2.1, 5.4, 1.4);
    addBox(group, limestone, x, dalGrade + 5.02, northWall(x) - 0.85, 2.3, 0.28, 1.6);
    addBox(group, steel, x, dalGrade + 15.5, northWall(x) - 1.25, 1.2, 20.7, 0.7);
  }
  const panelZ = northWall(entryX) - 0.85;
  addBox(group, goldMetal, entryX, dalGrade + 21.5, panelZ, 13.4, 13.8, 1.1);
  // Dark steel backing ribs on the field side of the north scoreboard panel.
  addBox(group, fascia, entryX, dalGrade + 21.5, panelZ + 0.56, 13.2, 13.6, 0.14);
  for (const dx of [-5.2, -2.5, 2.5, 5.2]) {
    addBox(group, steel, entryX + dx, dalGrade + 21.5, panelZ + 0.68, 0.45, 13.6, 0.24);
  }
  const goldFace = new Mesh(new PlaneGeometry(13.4, 13.8), gold);
  goldFace.position.set(entryX, dalGrade + 21.5, panelZ - 0.57);
  goldFace.rotation.y = Math.PI;
  group.add(goldFace);
  addBox(group, steel, entryX, dalGrade + 12.95, panelZ - 0.86, 12.9, 2.35, 0.16);
  const sign = new Mesh(new PlaneGeometry(12.9, 2.35), folsomSign());
  sign.position.set(entryX, dalGrade + 12.95, panelZ - 0.96);
  sign.rotation.y = Math.PI;
  group.add(sign);

  // Scoreboard backs and their posts. The posts carry on up as flagpoles.
  for (const [from, to] of [
    [313.2, 329.5],
    [343.3, 361.2],
  ])
    addBox(group, steel, (from + to) / 2, dalGrade + 15.8, northWall(entryX) - 0.45, to - from, 2.1, 0.5);
  for (const [x, top, tip] of [
    [329.4, 23.8, 32],
    [343.4, 23.8, 32],
    [324.6, 20.6, 25],
    [319.8, 16.9, 22],
    [315, 16.9, 22],
    [347.6, 20.4, 26.6],
    [352, 16.9, 22],
    [356.4, 16.6, 20.2],
    [360, 16.6, 20.2],
  ]) {
    const z = northWall(x) - 0.82;
    const post = new Mesh(new CylinderGeometry(0.16, 0.16, top - 5.8, 10), steel);
    post.position.set(x, dalGrade + (top + 5.8) / 2, z);
    const pole = new Mesh(new CylinderGeometry(0.05, 0.07, tip - top, 8), steel);
    pole.position.set(x, dalGrade + (tip + top) / 2, z);
    for (const item of [post, pole]) {
      item.castShadow = true;
      group.add(item);
    }
    for (const y of [6.3, 10.6]) addBox(group, steel, x, dalGrade + y, z + 0.38, 0.22, 0.5, 0.7);
  }

  // Tiled ticket windows west of the entry.
  roofGeoms.push(skillionRoof([[312.7, -202.7], [324.7, -202.8], [324.7, -201.2], [312.7, -201.1]], dalGrade + 3.9, 1.35, 0));
  addBox(group, steel, 318.7, dalGrade + 3.82, -202.66, 12, 0.2, 0.14);
  for (const x of [314.6, 316.6, 318.6, 320.6, 322.6]) addBox(group, glassDark, x, dalGrade + 2.1, northWall(x) - 0.2, 1.1, 1.3, 0.24);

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

  // Field side after the Touchdown Club work: proud twin gables, center video board, loge boxes.
  const clubY = ground(336.4, -168.8);
  const gables = [
    { x: 324.4, width: 12.6 },
    { x: 348.6, width: 12.6 },
  ];
  for (const gable of gables) {
    const y = clubY;
    addBox(group, buff, gable.x, y + 13.55, -171.8, gable.width, 1.9, 5.6);
    buffGeoms.push(gableFace(gable.x, -174.6, gable.width, y + 14.35, 4.95, 5.6));
    roofGeoms.push(
      gableRoof(
        [
          [gable.x - gable.width / 2 - 0.35, -174.75],
          [gable.x + gable.width / 2 + 0.35, -174.75],
          [gable.x + gable.width / 2 + 0.35, -168.85],
          [gable.x - gable.width / 2 - 0.35, -168.85],
        ],
        y + 14.35,
        4.95,
        0,
      ),
    );
    addBox(group, buff, gable.x + (gable.x < 336 ? 4.55 : -4.55), y + 18.95, -172.15, 1.25, 5.8, 1.25);
    addBox(group, limestone, gable.x + (gable.x < 336 ? 4.55 : -4.55), y + 21.95, -172.15, 1.45, 0.24, 1.45);
    const roundel = new Mesh(new CircleGeometry(0.84, 22), limestone);
    roundel.position.set(gable.x, y + 16.95, -168.96);
    group.add(roundel);
    pane(gable.x - 1.5, y + 15.5, -169.0, 0, 1.18, 1.05);
    pane(gable.x + 1.5, y + 15.5, -169.0, 0, 1.18, 1.05);
    pane(gable.x - 2.6, y + 13.45, -169.0, 0, 0.92, 1.25);
    pane(gable.x + 2.6, y + 13.45, -169.0, 0, 0.92, 1.25);
  }
  addBox(group, dark, 336.5, clubY + 16.85, -169.25, 10.8, 6.6, 0.46);
  addBox(group, limestone, 336.5, clubY + 20.25, -169.25, 11.3, 0.28, 0.56);
  addBox(group, limestone, 336.5, clubY + 13.45, -169.25, 11.3, 0.28, 0.56);
  addBox(group, buff, 336.5, clubY + 12.15, -170.35, 12.6, 2.4, 2.4);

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
  for (const sideX of [314.1, 358.7]) {
    addBox(group, limestone, sideX, clubY + 1.35, -165.1, 0.42, 2.4, 6.2);
  }

  // Champions Center: limestone arcade, tower crown, field loggia, rooftop rail.
  // Street grade sits about 8 m below the field, so windows use the local wall grade.
  const tower = championsMass.find((item) => item.part.id === 1348572722)!;
  const arcadeY = ground(444.82, -203.2);
  const eastArcadeY = ground(449.1, -198.75);
  // Naming and plaza photos show a limestone base wrapping the northeast corner.
  addBox(group, limestone, 444.82, arcadeY + 2.85, -203.22, 9.7, 5.7, 0.7);
  addBox(group, limestone, 449.18, eastArcadeY + 2.85, -198.75, 0.7, 5.7, 9.5);
  addArch(442.15, arcadeY, -203.52, Math.PI, 2.9, 4.45, 0.55);
  addArch(447.35, arcadeY, -203.52, Math.PI, 3.4, 4.55, 0.55);
  addArch(449.52, eastArcadeY, -198.75, Math.PI / 2, 3.3, 4.5, 0.55);
  const champPlaque = new Mesh(new PlaneGeometry(7.6, 0.62), championsSign());
  champPlaque.position.set(444.82, arcadeY + 5.72, -203.62);
  champPlaque.rotation.y = Math.PI;
  group.add(champPlaque);
  const eastPlaque = new Mesh(new PlaneGeometry(7.2, 0.58), championsSign());
  eastPlaque.position.set(449.62, eastArcadeY + 5.68, -198.75);
  eastPlaque.rotation.y = Math.PI / 2;
  group.add(eastPlaque);
  addBox(group, glassDark, 442.15, arcadeY + 2.05, -203.24, 2.2, 3.8, 0.12);
  addBox(group, glassDark, 447.35, arcadeY + 2.1, -203.24, 2.6, 3.9, 0.12);
  addBox(group, glassDark, 449.22, eastArcadeY + 2.08, -198.75, 0.12, 3.85, 2.5);
  for (let step = 0; step < 7; step++) {
    addBox(group, limestone, 436.4, arcadeY + 0.12 + step * 0.16, -204.55 - step * 0.38, 7.4, 0.16, 0.42);
  }

  // Continuous limestone ground-floor podium along Stadium Drive and the East drive,
  // stepped to local grade so ground windows and arches sit cleanly in front of it.
  for (const [x, w] of [
    [407.5, 10.5],
    [417.5, 10.5],
    [427.5, 10.5],
    [436.5, 8.5],
  ]) {
    const gy = ground(x, -201.3);
    const topY = champGrade + 5.1;
    const h = Math.max(2.2, topY - (gy - 0.6));
    addBox(group, limestone, x, gy - 0.6 + h / 2, -201.18 - (x - 402.54) * 0.0105, w, h, 0.34);
  }
  for (const [z, d] of [
    [-187.5, 14.2],
    [-173.5, 14.2],
    [-158.5, 16.2],
  ]) {
    const gy = ground(449.0, z);
    const topY = champGrade + 5.1;
    const h = Math.max(2.2, topY - (gy - 0.6));
    addBox(group, limestone, 448.92, gy - 0.6 + h / 2, z, 0.34, h, d);
  }
  const streetArches: [number, number, number][] = [
    [408.6, -201.22, Math.PI],
    [416.8, -201.26, Math.PI],
    [425.2, -201.32, Math.PI],
    [433.4, -201.38, Math.PI],
    [449.12, -186.4, Math.PI / 2],
    [449.12, -172.6, Math.PI / 2],
    [449.12, -158.4, Math.PI / 2],
  ];
  for (const [x, z, yaw] of streetArches) {
    addArch(x + Math.sin(yaw) * 0.28, ground(x, z), z + Math.cos(yaw) * 0.28, yaw, 2.35, 3.85, 0.42);
  }

  // Street photos show two stacks of three tall lights on each tower face,
  // with limestone spandrel bands and the #CFB87C/limestone tower crown.
  const crownMat = limestone.clone();
  crownMat.color.setHex(0xdccda4);
  for (let floor = 0; floor < 4; floor++) {
    const y = tower.grade + 8.35 + floor * 3.85;
    for (const dx of [-2.15, -1.25, -0.35, 0.55, 1.45, 2.35]) {
      pane(444.82 + dx, y, -203.28, Math.PI, 0.7, 3.05);
      pane(449.38, y, -198.75 + dx, Math.PI / 2, 0.7, 3.05);
    }
    if (floor < 3) {
      addBox(group, crownMat, 444.82, y + 1.92, -203.16, 6.2, 0.32, 0.24);
      addBox(group, crownMat, 449.26, y + 1.92, -198.75, 0.24, 0.32, 6.2);
    }
  }
  addBox(group, crownMat, 444.82, tower.eave + 2.15, -198.75, 9.55, 4.3, 9.35);
  addBox(group, crownMat, 444.82, tower.eave + 4.4, -198.75, 9.95, 0.28, 9.75);
  addBox(group, crownMat, 444.82, tower.eave + 0.12, -198.75, 9.75, 0.22, 9.55);
  for (const [x, z, yaw] of [
    [444.82, -203.42, Math.PI],
    [449.55, -198.75, Math.PI / 2],
    [444.82, -194.08, 0],
    [440.1, -198.75, -Math.PI / 2],
  ] as const) {
    for (const dx of [-1.55, 0, 1.55]) {
      pane(x + Math.cos(yaw) * dx, tower.eave + 2.15, z - Math.sin(yaw) * dx, yaw, 0.46, 2.45);
    }
  }

  // Street wings: punched lights, with the tall stacks and east bay from the 2016 plaza photo.
  const northZ = (x: number) => -201.18 - (x - 402.54) * 0.0105;
  for (let floor = 0; floor < 4; floor++) {
    for (const x of [406.2, 409.4, 412.6, 418.8, 422.0, 425.2, 434.6, 437.6]) {
      const y = ground(x, northZ(x)) + 7.45 + floor * 3.35;
      pane(x, y, northZ(x) - 0.16, Math.PI, 0.95, 2.45);
    }
    for (const x of [415.2, 428.4]) {
      const y = ground(x, northZ(x)) + 7.55 + floor * 3.35;
      pane(x, y, northZ(x) - 0.16, Math.PI, 0.62, 3.05);
      pane(x + 0.95, y, northZ(x) - 0.16, Math.PI, 0.62, 3.05);
      pane(x + 1.9, y, northZ(x) - 0.16, Math.PI, 0.62, 3.05);
    }
  }
  for (const x of [407.4, 412.2, 420.6, 426.4, 432.2, 437.4]) {
    pane(x, ground(x, northZ(x)) + 2.45, northZ(x) - 0.16, Math.PI, 0.85, 1.75);
  }
  for (let floor = 0; floor < 4; floor++) {
    for (const z of [-189.6, -183.8, -178.0, -160.4, -154.6, -148.8]) {
      pane(449.22, ground(449.05, z) + 7.45 + floor * 3.35, z, Math.PI / 2, 0.95, 2.45);
    }
  }
  addBox(group, paleStone, 449.58, ground(449.2, -171.2) + 11.2, -171.2, 1.15, 10.4, 12.4);
  for (let floor = 0; floor < 3; floor++) {
    for (const z of [-175.4, -172.6, -169.8, -167.0]) {
      pane(450.22, ground(449.2, -171.2) + 8.05 + floor * 3.25, z, Math.PI / 2, 1.55, 2.75);
    }
  }

  const lanternY = ground(427.4, -147.2);
  addBox(group, paleStone, 427.4, lanternY + 17.55, -147.2, 4.8, 3.6, 4.8);
  addBox(group, limestone, 427.4, lanternY + 19.45, -147.2, 5.1, 0.22, 5.1);
  roofGeoms.push(
    gableRoof(
      [
        [424.75, -149.85],
        [430.05, -149.85],
        [430.05, -144.55],
        [424.75, -144.55],
      ],
      lanternY + 19.55,
      1.45,
      90,
    ),
  );
  for (const z of [-149.66, -144.94]) stoneGeoms.push(gableFace(427.4, z, 5.1, lanternY + 19.55, 1.45, 0.2));
  for (const [dx, dz, yaw] of [
    [0, 2.45, 0],
    [2.45, 0, Math.PI / 2],
    [0, -2.45, Math.PI],
    [-2.45, 0, -Math.PI / 2],
  ] as const) {
    pane(427.4 + dx, lanternY + 17.55, -147.2 + dz, yaw, 0.52, 1.55);
    pane(427.4 + dx + Math.cos(yaw) * 0.9, lanternY + 17.55, -147.2 + dz - Math.sin(yaw) * 0.9, yaw, 0.52, 1.55);
    pane(427.4 + dx - Math.cos(yaw) * 0.9, lanternY + 17.55, -147.2 + dz + Math.sin(yaw) * 0.9, yaw, 0.52, 1.55);
  }

  // Field pavilions and two-level loggia from the 2015 and 2016 end-zone photos.
  const leftPavY = ground(404.8, -148.4);
  addBox(group, paleStone, 404.8, leftPavY + 9.15, -143.05, 12.2, 16.4, 0.32);
  roofGeoms.push(
    gableRoof(
      [
        [398.6, -149.6],
        [411.0, -149.6],
        [411.0, -142.4],
        [398.6, -142.4],
      ],
      leftPavY + 17.15,
      2.85,
      0,
    ),
  );
  stoneGeoms.push(gableFace(404.8, -142.38, 12.0, leftPavY + 17.15, 2.85, 0.28));
  const oculus = new Mesh(lunette(0.88), glassDark);
  oculus.position.set(404.8, leftPavY + 17.85, -142.16);
  group.add(oculus);
  addBox(group, limestone, 404.8, leftPavY + 17.85, -142.2, 1.95, 0.12, 0.16);
  for (const x of [401.5, 404.8, 408.1]) {
    pane(x, leftPavY + 13.55, -142.36, 0, 1.05, 5.55);
    pane(x, leftPavY + 7.85, -142.36, 0, 1.05, 4.55);
    addBox(group, limestone, x, leftPavY + 10.72, -142.3, 1.22, 0.12, 0.16);
    addBox(group, limestone, x, leftPavY + 5.52, -142.3, 1.22, 0.12, 0.16);
  }
  addBox(group, paleStone, 400.6, leftPavY + 18.35, -147.8, 1.15, 3.4, 1.15);
  addBox(group, paleStone, 408.6, leftPavY + 18.55, -147.5, 1.05, 3.7, 1.05);

  const rightPavY = ground(441.6, -148.2);
  addBox(group, paleStone, 441.6, rightPavY + 9.15, -142.85, 11.2, 16.4, 0.32);
  roofGeoms.push(
    gableRoof(
      [
        [436.2, -149.4],
        [447.4, -149.4],
        [447.4, -142.4],
        [436.2, -142.4],
      ],
      rightPavY + 17.25,
      2.95,
      0,
    ),
  );
  stoneGeoms.push(gableFace(441.8, -142.38, 10.8, rightPavY + 17.25, 2.95, 0.28));
  addBox(group, paleStone, 441.6, rightPavY + 18.35, -147.4, 1.15, 3.3, 1.15);
  for (const x of [438.5, 441.6, 444.7]) {
    pane(x, rightPavY + 13.45, -142.32, 0, 1.02, 5.45);
    pane(x, rightPavY + 7.75, -142.32, 0, 1.02, 4.45);
    addBox(group, limestone, x, rightPavY + 10.62, -142.26, 1.18, 0.12, 0.16);
    addBox(group, limestone, x, rightPavY + 5.48, -142.26, 1.18, 0.12, 0.16);
  }

  for (let i = 0; i < 10; i++) {
    const x = 412.4 + i * 2.15;
    const y = ground(x, -143.05);
    addBox(group, limestone, x, y + 6.35, -142.38, 0.42, 4.3, 0.42);
    addBox(group, limestone, x, y + 10.85, -142.38, 0.42, 4.1, 0.42);
    addBox(group, glassDark, x + 1.08, y + 6.45, -142.24, 1.45, 3.35, 0.1);
    addBox(group, glassDark, x + 1.08, y + 10.85, -142.24, 1.45, 3.15, 0.1);
  }
  addBox(group, limestone, 423.2, ground(423.2, -143.05) + 8.55, -142.52, 23.4, 0.28, 1.15);
  addBox(group, limestone, 423.2, ground(423.2, -143.05) + 12.95, -142.52, 23.4, 0.28, 1.15);
  addBox(group, paleStone, 423.2, ground(423.2, -143.2) + 15.55, -143.02, 23.6, 4.4, 0.28);
  for (let i = 0; i < 13; i++) {
    pane(412.0 + i * 1.75, ground(423.2, -143.2) + 15.65, -142.76, 0, 0.78, 2.25);
  }

  const terraceY = ground(421.4, -186.4) + 20.55;
  addBox(group, limestone, 421.4, terraceY, -187.55, 36.4, 0.85, 0.28);
  addBox(group, limestone, 436.15, terraceY, -168.6, 0.28, 0.85, 36.4);
  addBox(group, paleStone, 421.4, terraceY - 0.55, -186.4, 28.4, 0.22, 16.8);

  const bridge = championsMass.find((item) => item.part.id === 1351376968)!;
  addBox(group, glassDark, 377.6, bridge.grade + 12.35, -197.15, 16.4, 2.15, 0.12);
  addBox(group, limestone, 377.6, bridge.grade + 13.55, -197.15, 16.8, 0.18, 0.22);
  addBox(group, paleStone, 377.6, bridge.grade + 11.15, -197.15, 16.6, 0.28, 3.4);

  const brickWalls = mergeGeometries(brickGeoms, false);
  const buffWalls = mergeGeometries(buffGeoms, false);
  const stoneWalls = mergeGeometries(stoneGeoms, false);
  const roofs = mergeGeometries(roofGeoms, false);
  if (!brickWalls || !buffWalls || !stoneWalls || !roofs) throw new Error("Dal Ward geometry merge failed");
  group.add(mesh(brickWalls, brick, "dal-ward-walls"));
  group.add(mesh(buffWalls, buff, "dal-ward-field-walls"));
  group.add(mesh(stoneWalls, paleStone, "champions-walls"));

  const surrounds = new InstancedMesh(new BoxGeometry(1, 1, 1), limestone, Math.max(1, frames.length));
  surrounds.name = "dal-ward-trim";
  frames.forEach((matrix, i) => surrounds.setMatrixAt(i, matrix));
  surrounds.castShadow = surrounds.receiveShadow = true;
  group.add(surrounds);

  group.add(mesh(roofs, tile, "dal-ward-roofs"));
  // Large grey CU mark on Champions Center's flat terrace roof (aer1051, Appendix B #8).
  const flatTerrace = championsMass.find((item) => item.part.id === 1351377183)!;
  const cuMark = new Mesh(new PlaneGeometry(21, 21), championsRoofMarkMaterial());
  cuMark.rotation.order = "YXZ";
  cuMark.rotation.x = -Math.PI / 2;
  cuMark.rotation.y = -0.68;
  cuMark.position.set(418.2, flatTerrace.eave + 0.26, -169.5);
  cuMark.receiveShadow = true;
  cuMark.name = "champions-roof-cu-mark";
  group.add(cuMark);

  const membrane = mergeGeometries(flatRoofs, false);
  if (membrane)
    group.add(mesh(membrane, new MeshStandardMaterial({ color: 0xc8c4bc, roughness: 0.92 }), "dal-ward-flat-roofs"));

  const windows = new InstancedMesh(outwardSash(sash.geometry), glass, Math.max(1, panes.length));
  windows.name = "dal-ward-windows";
  panes.forEach((matrix, i) => windows.setMatrixAt(i, matrix));
  windows.castShadow = false;
  windows.receiveShadow = true;
  group.add(windows);

  return { group, rings };
}
