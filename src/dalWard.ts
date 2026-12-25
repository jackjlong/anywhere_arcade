import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import neighbors from "../data/processed/boulder/main-campus/core/neighbors.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";
import { outwardSash } from "./landmarkMesh.ts";
import { crossSection, lengthSection, masonryKit, surface, type P2, type P3 } from "./masonry.ts";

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

const championsParts: Part[] = [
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

type Opening = {
  at: P2;
  y: P2;
  rows?: number;
  cols?: number;
  trim?: boolean;
  balcony?: boolean;
};

// Dal Ward, in campus metres. The field side was fitted to the 2016 end-zone photograph
// and the street side to the Commons aerial from the north-east; both agree on the roof.
// The gold FOLSOM FIELD board that stood here belongs to the stadium's south gate: its
// "north side" photograph is lit by the midday sun and shows the same arch as Gate 4.
// The west and east walls are in neither view, so their windows are a plain guess.
function dalWardHall(
  group: Group,
  {
    stone,
    limestone,
    tile,
    glass,
    metal,
  }: Record<"stone" | "limestone" | "tile" | "glass" | "metal", MeshStandardMaterial>,
) {
  const kit = masonryKit(group, { glass, metal, trim: limestone, name: "dal-ward-parts" });
  const { box, bar } = kit;
  const finish = (color: number, roughness = 0.85, metalness = 0) =>
    new MeshStandardMaterial({ color, roughness, metalness });
  const spandrel = finish(0xb07c69);
  const grey = finish(0x8d9293, 0.6, 0.2);
  const pale = finish(0xd6d3cb);
  const board = finish(0x111315, 0.95);
  const seat = finish(0x4a4d50);
  const walls: BufferGeometry[] = [];
  const roofs: BufferGeometry[] = [];

  const BASE = -21; // below the ground and the sunken field; the seats belong to folsom.ts
  const CORNICE = -4.4;
  const NORTH = -198.6; // gable ends
  const rect = ([a0, a1]: P2, [b0, b1]: P2): P2[] => [
    [a0, b0],
    [a1, b0],
    [a1, b1],
    [a0, b1],
  ];

  // A wall skin with real openings, glazed a little way in. `out` is the way it faces.
  const REVEAL = 0.45;
  function front(x: P2, y: P2, face: number, out: 1 | -1, openings: Opening[]) {
    const back = face - out * REVEAL;
    const z: P2 = out > 0 ? [back, face] : [face, back];
    walls.push(crossSection(rect(x, y), ...z, openings.map((o) => rect(o.at, o.y))));
    for (const { at, y: h, rows = 1, cols = 2, trim, balcony } of openings) {
      const pane = back + out * 0.06;
      box(glass, ...at, ...h, back - out * 0.02, pane);
      for (let i = 0; i <= cols; i++) {
        const a = at[0] + ((at[1] - at[0]) * i) / cols;
        box(metal, a - 0.03, a + 0.03, ...h, pane, pane + out * 0.06);
      }
      for (let i = 0; i <= rows; i++) {
        const b = h[0] + ((h[1] - h[0]) * i) / rows;
        box(metal, ...at, b - 0.03, b + 0.03, pane, pane + out * 0.06);
      }
      if (trim) {
        const [p, q] = [face - out * 0.1, face + out * 0.05];
        for (const a of [at[0] - 0.09, at[1] + 0.09]) box(limestone, a - 0.09, a + 0.09, h[0] - 0.18, h[1] + 0.18, p, q);
        for (const b of [h[0] - 0.09, h[1] + 0.09]) box(limestone, ...at, b - 0.09, b + 0.09, p, q);
      }
      if (balcony) {
        const lip = face + out * 0.6;
        box(limestone, at[0] - 0.12, at[1] + 0.12, h[0] - 0.32, h[0], face, lip);
        for (const b of [0.12, 0.5, 0.95]) box(metal, at[0], at[1], h[0] + b, h[0] + b + 0.05, lip - out * 0.1, lip - out * 0.05);
        for (let a = at[0]; a <= at[1] + 0.01; a += (at[1] - at[0]) / 10)
          box(metal, a - 0.015, a + 0.015, h[0], h[0] + 1, lip - out * 0.1, lip - out * 0.06);
      }
    }
  }
  const solid = (x: P2, y: P2, z: P2) => walls.push(crossSection(rect(x, y), ...z));
  /** One roof plane across x or z, with its edge board and gutter. */
  const plane = (points: P3[]) => {
    roofs.push(surface([points], "tile"));
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      const drop = ([x, y, z]: P3): P3 => [x, y - 0.12, z];
      bar(limestone, drop(a), drop(b), 0.08, 0.13);
    });
  };

  // Two wings with off-centre ridges running north to south. The outer strip of each
  // stops short of the field, so the same slope ends in two steps.
  const wings = [
    { out: 303.7, step: 309.6, ridge: 319.6, inner: 323.05, top: 4.6, eave: 2.9, fieldZ: -171.73, stepZ: -179.1 },
    { out: 369.07, step: 363.27, ridge: 352.5, inner: 349.65, top: 5, eave: 3.4, fieldZ: -171.98, stepZ: -179.52 },
  ];
  const LOW = -3.7;
  for (const w of wings) {
    const mid = LOW + ((w.top - LOW) * (w.step - w.out)) / (w.ridge - w.out);
    const s = Math.sign(w.ridge - w.out);
    // The body stops well under the tiles; only the end walls run up to them.
    const mass = (points: P2[], z1: number) => {
      const under = points.map(([x, y]): P2 => [x, y > BASE ? y - 0.6 : y]);
      walls.push(
        crossSection(under, NORTH + 0.4, z1 - 0.4),
        crossSection(points, NORTH, NORTH + 0.4),
        crossSection(points, z1 - 0.4, z1),
      );
    };
    mass(
      [
        [w.step, BASE],
        [w.inner, BASE],
        [w.inner, w.eave],
        [w.ridge, w.top],
        [w.step, mid],
      ],
      w.fieldZ,
    );
    mass(
      [
        [w.out, BASE],
        [w.step, BASE],
        [w.step, mid],
        [w.out, LOW],
      ],
      w.stepZ,
    );
    // Eave walls close the gap above the lowered body.
    solid([Math.min(w.out, w.out + s * 0.3), Math.max(w.out, w.out + s * 0.3)], [LOW - 0.7, LOW], [NORTH, w.stepZ]);
    solid([Math.min(w.inner, w.inner - s * 0.3), Math.max(w.inner, w.inner - s * 0.3)], [w.eave - 0.7, w.eave], [NORTH, w.fieldZ]);
    solid([Math.min(w.step, w.step + s * 0.3), Math.max(w.step, w.step + s * 0.3)], [mid - 0.7, mid], [w.stepZ, w.fieldZ]);
    const slope = (mid - LOW) / Math.abs(w.step - w.out);
    const over = 0.4;
    const up = 0.14;
    const [n, f, t] = [NORTH - 0.3, w.fieldZ + 0.3, w.stepZ + 0.3];
    const lip = w.out - s * over;
    const lipY = LOW - slope * over + up;
    plane([
      [lip, lipY, n],
      [w.ridge, w.top + up, n],
      [w.ridge, w.top + up, f],
      [w.step - s * 0.3, mid - slope * 0.3 + up, f],
      [w.step - s * 0.3, mid - slope * 0.3 + up, t],
      [lip, lipY, t],
    ]);
    plane([
      [w.ridge, w.top + up, n],
      [w.inner + s * 0.3, w.eave - 0.14 + up, n],
      [w.inner + s * 0.3, w.eave - 0.14 + up, f],
      [w.ridge, w.top + up, f],
    ]);
    // Limestone string at the cornice line on the gable ends and the outer wall.
    const band = (x0: number, x1: number, z: number) => box(limestone, x0, x1, CORNICE - 0.25, CORNICE, z - 0.06, z + 0.06);
    band(w.out, w.inner, NORTH);
    band(w.out, w.step, w.stepZ);
    band(w.step, w.inner, w.fieldZ);
    box(limestone, w.out - 0.06, w.out + 0.06, CORNICE - 0.25, CORNICE, NORTH, w.stepZ);
    // Pale stone base round the field end, carried back along the outer wall as a guess.
    box(limestone, w.out - s * 0.06, w.out, BASE, -14.4, NORTH, w.stepZ + 0.06);
    box(limestone, w.out, w.step, BASE, -14.4, w.stepZ, w.stepZ + 0.06);
    box(limestone, w.step - s * 0.06, w.step, BASE, -14.4, w.stepZ, w.fieldZ + 0.06);
    box(limestone, w.step, s > 0 ? 313.1 : 359.5, BASE, -14.4, w.fieldZ, w.fieldZ + 0.06);
    // Small light high in each north gable.
    box(glass, w.ridge - 0.45, w.ridge + 0.45, 0.5, 2.2, NORTH - 0.04, NORTH);
    box(limestone, w.ridge - 0.55, w.ridge + 0.55, 0.34, 0.5, NORTH - 0.1, NORTH);
    // Guess: the small square lights of the field side carried along the outer wall.
    const wall = kit.onWall(s > 0 ? "W" : "E", w.out);
    for (let z = -194; z < w.stepZ - 1; z += 3.07)
      if (s > 0 || z > -193) kit.opening(wall, z, -8.6, -7.1, 1.2, { trim: 0.12, cols: 2, rows: 1 });
  }

  // Street front: a long low block set forward between the wings.
  const STREET = -201.3;
  const [westEnd, eastEnd] = [312.73, 359.9];
  const upper = [314.65, 317.7, 320.75, 323.8, 326.85, 329.9, 342.25, 345.3, 348.35, 351.4, 354.45, 357.5];
  front([westEnd, eastEnd], [-17.6, CORNICE], STREET, -1, [
    ...upper.map((x): Opening => ({ at: [x - 0.62, x + 0.62], y: [-8.75, -7.2], trim: true })),
    { at: [332.1, 334.25], y: [-8.9, -7.2], trim: true, cols: 3 },
    { at: [335.15, 337.05], y: [-9.7, -7.2], trim: true, rows: 2 },
    { at: [337.95, 340.1], y: [-8.9, -7.2], trim: true, cols: 3 },
    ...[314.75, 317.8, 320.9, 351.6, 354.55, 357.5].map(
      (x): Opening => ({ at: [x - 1.15, x + 1.15], y: [-15, -11.25], rows: 3 }),
    ),
    ...[325.2, 328.3, 344.8, 348.1].map((x): Opening => ({ at: [x - 0.8, x + 0.8], y: [-14, -11.6], rows: 2, trim: true })),
  ]);
  solid([westEnd, eastEnd], [BASE, CORNICE - 0.1], [STREET + REVEAL, NORTH]);
  solid([westEnd, eastEnd], [BASE, -15], [STREET - 0.04, STREET + REVEAL]);
  box(limestone, westEnd - 0.12, eastEnd + 0.12, CORNICE - 0.35, CORNICE + 0.1, STREET - 0.12, STREET + 0.6);
  for (const x of [westEnd, eastEnd]) box(limestone, x - 0.12, x + 0.12, CORNICE - 0.35, CORNICE + 0.1, STREET, NORTH);
  box(pale, westEnd, eastEnd, CORNICE - 0.1, CORNICE + 0.02, STREET + 0.6, NORTH);

  // Curved entrance bay with three openings and a terrace on top.
  const bow = { x: 336.1, z: -196.9, r: 7 };
  const reach = Math.asin(5.3 / bow.r);
  const arc = (a0: number, a1: number, r0: number, r1: number): Ring => {
    const steps = Math.max(2, Math.ceil((a1 - a0) / 0.1));
    const side = (r: number) =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const a = a0 + ((a1 - a0) * i) / steps;
        return [bow.x + Math.sin(a) * r, bow.z - Math.cos(a) * r];
      });
    return [...side(r1), ...side(r0).reverse()];
  };
  walls.push(extrude(arc(-reach, reach, bow.r - 0.5, bow.r), -10.8, -8.6, "sandstone"));
  kit.add(extrude(arc(-reach, reach, bow.r - 0.6, bow.r + 0.1), -8.6, -8.3, "sandstone"), limestone, "dal-ward-bow-coping");
  kit.add(extrude(arc(-reach, reach, bow.r - 0.05, bow.r + 0.05), -10.95, -10.75, "sandstone"), limestone, "dal-ward-bow-lintel");
  kit.add(extrude(arc(-reach, reach, 4.2, bow.r - 0.5), -9.9, -9.75, "sandstone"), pale, "dal-ward-bow-terrace");
  kit.add(extrude(arc(-reach, reach, bow.r - 0.75, bow.r - 0.68), -17, -10.8, "sandstone"), glass, "dal-ward-bow-glass");
  const pillar = 0.09;
  for (const a of [-reach + pillar, -reach / 3, reach / 3, reach - pillar])
    walls.push(extrude(arc(a - pillar, a + pillar, bow.r - 0.7, bow.r), BASE, -10.8, "sandstone"));
  for (const a of [-0.58, -0.44, -0.14, 0, 0.14, 0.44, 0.58])
    bar(
      metal,
      [bow.x + Math.sin(a) * 6.33, -16, bow.z - Math.cos(a) * 6.33],
      [bow.x + Math.sin(a) * 6.33, -10.8, bow.z - Math.cos(a) * 6.33],
      0.07,
    );

  // Service door on the west, and a walled landing outside the pair of doors on the east.
  box(grey, 304.9, 310.9, BASE, -10.6, NORTH - 0.05, NORTH);
  for (let y = -15; y < -10.7; y += 0.55) box(metal, 304.9, 310.9, y, y + 0.03, NORTH - 0.07, NORTH);
  box(limestone, 304.65, 311.15, -10.6, -10.3, NORTH - 0.12, NORTH);
  box(grey, 364, 366.6, -14.2, -11.4, NORTH - 0.06, NORTH);
  box(metal, 365.28, 365.32, -14.2, -11.4, NORTH - 0.08, NORTH);
  solid([359.9, 366.9], [BASE, -14.2], [-200.6, NORTH]);
  solid([359.9, 366.9], [-14.2, -13.4], [-200.6, -200.25]);
  solid([366.55, 366.9], [-14.2, -13.4], [-200.25, NORTH]);
  box(limestone, 359.9, 367, -13.4, -13.25, -200.7, -200.15);
  box(limestone, 366.45, 367, -13.4, -13.25, -200.15, NORTH);

  // Middle: a tile slope to the street over a low glazed band, a flat roof with its
  // plant behind, and another tile slope to the field.
  const [m0, m1] = [323.05, 349.65];
  walls.push(
    lengthSection(
      [
        [-199.2, BASE],
        [-171, BASE],
        [-171, CORNICE],
        [-172, -2.7],
        [-182.2, 2],
        [-192.3, 2],
        [-192.3, 3.1],
        [-199.2, -2.8],
      ],
      m0,
      m1,
    ),
  );
  plane([
    [m0, -2.65, -199.75],
    [m1, -2.65, -199.75],
    [m1, 3.7, -192.3],
    [m0, 3.7, -192.3],
  ]);
  plane([
    [m0, -2.1, -171.8],
    [m1, -2.1, -171.8],
    [m1, 3.1, -182.2],
    [m0, 3.1, -182.2],
  ]);
  box(glass, m0 + 0.5, m1 - 0.5, -3.9, -2.75, -199.24, -199.18);
  for (let i = 0; i <= 8; i++) {
    const x = m0 + 0.5 + ((m1 - m0 - 1) * i) / 8;
    box(stone, x - 0.22, x + 0.22, CORNICE, -2.6, -199.4, -199.15);
  }
  box(grey, m0, m1, 2, 3.25, -182.4, -182.15);
  box(grey, m0, m1, 2, 3.65, -192.35, -192.2);
  box(pale, m0, m1, 2, 2.08, -192.2, -182.4);
  box(seat, 336.8, m1 - 0.4, 2.08, 2.2, -191.6, -183);
  for (const [x, z, r] of [
    [326.5, -186.5, 0.8],
    [329.2, -187, 0.7],
    [331.8, -185, 0.6],
    [343, -187, 0.9],
  ])
    box(grey, x - r, x + r, 2.08, 3.1, z - r * 0.8, z + r * 0.8);
  box(pale, 334.4, 339.6, -0.8, 3.4, -178.4, -175);

  // Field front. It stands a hand's width clear of the stadium's own north wall.
  const wingFace = -168.3;
  const midFace = -170.45;
  const pair = (at: P2, top: P2, low: P2, balcony = false): Opening[] => [
    { at, y: top, balcony },
    { at, y: low, rows: 2 },
  ];
  front([313.1, m0], [BASE, CORNICE], wingFace, 1, [
    ...pair([313.75, 316.1], [-8.5, -6.5], [-14.1, -11.2]),
    ...pair([316.8, 319.1], [-9.4, -6.5], [-14.1, -11.2], true),
    ...pair([319.9, 322.2], [-8.5, -6.5], [-14.1, -11.2]),
  ]);
  front([m1 + 0.3, 359.5], [BASE, CORNICE], wingFace, 1, [
    ...pair([350.45, 352.8], [-8, -6], [-13.7, -10.7]),
    ...pair([353.5, 355.9], [-9, -6], [-13.7, -10.7], true),
    ...pair([356.6, 358.9], [-8, -6], [-13.7, -10.7]),
  ]);
  const bays: P2[] = [
    [323.8, 325.3],
    [326, 328.3],
    [329, 331.4],
    [332.2, 334.3],
    [335.4, 337.4],
    [338.4, 340.4],
    [341.3, 343.7],
    [344.4, 346.7],
    [347.4, 348.9],
  ];
  front(
    [m0, m1 + 0.3],
    [BASE, CORNICE],
    midFace,
    1,
    bays.flatMap((at, i) => (i > 2 && i < 6 ? pair(at, [-9.2, -6.25], [-14.1, -11.1], true) : pair(at, [-9.2, -6.9], [-14.1, -11.1]))),
  );
  solid([313.1, m0], [BASE, CORNICE - 0.05], [wings[0].fieldZ, wingFace - REVEAL]);
  solid([m1 + 0.3, 359.5], [BASE, CORNICE - 0.05], [wings[1].fieldZ, wingFace - REVEAL]);
  // Red panels between the storeys and over the upper lights.
  bays.forEach(([a, b], i) => {
    const tall = i > 2 && i < 6;
    box(spandrel, a, b, -11.1, tall ? -9.52 : -9.2, midFace, midFace + 0.03);
    if (!tall) box(spandrel, a, b, -6.9, -6.25, midFace, midFace + 0.03);
  });
  for (const [a, b, top, low, head] of [
    [313.75, 316.1, -8.5, -11.2, -6.5],
    [316.8, 319.1, -9.72, -11.2, -6.5],
    [319.9, 322.2, -8.5, -11.2, -6.5],
    [350.45, 352.8, -8, -10.7, -6],
    [353.5, 355.9, -9.32, -10.7, -6],
    [356.6, 358.9, -8, -10.7, -6],
  ]) {
    if (top < -9) box(spandrel, a, b, low, top, wingFace, wingFace + 0.03);
    box(spandrel, a, b, head, head + 0.45, wingFace, wingFace + 0.03);
  }
  const cap = (x0: number, x1: number, z: number) => box(limestone, x0, x1, CORNICE - 0.1, CORNICE + 0.35, z - 0.5, z + 0.12);
  cap(313, m0 + 0.1, wingFace);
  cap(m0, m1 + 0.3, midFace);
  cap(m1 + 0.2, 359.6, wingFace);
  box(pale, 313.1, m0, CORNICE - 0.05, CORNICE + 0.05, wings[0].fieldZ, wingFace);
  box(pale, m1, 359.5, CORNICE - 0.05, CORNICE + 0.05, wings[1].fieldZ, wingFace);
  for (const [x, w, z, y] of [
    [311.2, 1.2, wings[0].fieldZ, -8.55],
    [361.3, 1.2, wings[1].fieldZ, -7.85],
    [305.35, 1.05, wings[0].stepZ, -8.5],
    [307.65, 1.05, wings[0].stepZ, -8.5],
    [366.2, 1.05, wings[1].stepZ, -7.9],
  ] as const)
    kit.opening(kit.onWall("S", z), x, y, y + 1.45, w, { frame: null, rows: 1 });
  kit.opening(kit.onWall("S", wings[0].fieldZ), 311.2, -13.7, -11.6, 1.2, { frame: null });
  kit.opening(kit.onWall("S", wings[1].fieldZ), 361.3, -12.9, -10.9, 1.2, { frame: null });

  // Gable fittings: a plain roundel, a pair of speakers and a dark panel.
  wings.forEach((w, i) => {
    const disc = kit.add(new CylinderGeometry(0.9, 0.9, 0.16, 32).rotateX(Math.PI / 2), limestone, "dal-ward-roundel");
    disc.position.set(w.ridge, i ? 1.4 : 0.95, w.fieldZ + 0.08);
    const ring = kit.add(new TorusGeometry(0.72, 0.035, 6, 32), metal, "dal-ward-roundel");
    ring.position.set(w.ridge, i ? 1.4 : 0.95, w.fieldZ + 0.17);
    const y = i ? -2.8 : -3.1;
    for (const x of i ? [355.8, 357.7] : [312.9, 314.7]) box(board, x, x + 1.6, y, y + 1.9, w.fieldZ, w.fieldZ + 0.9);
    const x = i ? 352.1 : 317.6;
    box(board, x, x + 2.1, y, y + 2.1, w.fieldZ, w.fieldZ + 0.15);
  });

  // Chimneys stand on the front wall beside each gable.
  for (const x of [323.92, 348.25]) {
    const [a, b] = [x - 1.13, x + 1.13];
    const z: P2 = [-172.75, midFace];
    solid([a, b], [CORNICE - 0.2, 5.6], z);
    for (const dx of [-0.6, 0, 0.6])
      for (const face of z) box(board, x + dx - 0.18, x + dx + 0.18, 4.65, 5.3, face - 0.03, face + 0.03);
    box(limestone, a - 0.08, b + 0.08, 4.4, 4.52, z[0] - 0.08, z[1] + 0.08);
    const eave = 5.6;
    const [n, s] = [z[0] - 0.2, z[1] + 0.2];
    roofs.push(
      surface(
        [
          [[a - 0.2, eave, s], [b + 0.2, eave, s], [b + 0.2, eave + 0.6, (n + s) / 2], [a - 0.2, eave + 0.6, (n + s) / 2]],
          [[a - 0.2, eave, n], [b + 0.2, eave, n], [b + 0.2, eave + 0.6, (n + s) / 2], [a - 0.2, eave + 0.6, (n + s) / 2]],
        ] as P3[][],
        "tile",
      ),
    );
    box(limestone, a - 0.18, b + 0.18, eave - 0.1, eave, n, s);
  }

  // Video board with a blank screen, its back frame and four thin masts, and the
  // long plain banner under it.
  const [b0, b1] = [328.15, 344.1];
  box(board, b0, b1, -1.4, 9, -170.3, -169.6);
  for (let y = -0.6; y < 9; y += 1.2) box(metal, b0, b1, y, y + 0.12, -170.42, -170.3);
  for (const x of [331.5, 334.3, 337.7, 340.5]) {
    box(metal, x - 0.12, x + 0.12, CORNICE, 9, -170.65, -170.4);
    bar(metal, [x, 9, -170.5], [x, 14.5, -170.5], 0.08);
  }
  for (const x of [331.5, 340.5]) bar(grey, [x, 5, -170.6], [x, -1.4, -174.4], 0.2);
  box(board, b0, b1, -2, -1.75, -170.6, -169.2);
  box(grey, m0 + 0.4, m1 - 0.3, -3.6, -2.2, midFace - 0.15, midFace + 0.1);

  // Bridge to Champions Center, a plain pale box with three square lights.
  const bridge = { x: [369.07, 386.2] as P2, y: [-9.9, -2.6] as P2, z: [-198.85, -195.45] as P2 };
  kit.add(crossSection(rect(bridge.x, bridge.y), ...bridge.z), pale, "dal-ward-bridge");
  box(limestone, ...bridge.x, -2.6, -2.35, bridge.z[0] - 0.1, bridge.z[1] + 0.1);
  for (const [side, z] of [
    ["N", bridge.z[0]],
    ["S", bridge.z[1]],
  ] as const)
    for (const x of [373.25, 376.2, 379.2]) kit.opening(kit.onWall(side, z), x, -8, -5.05, 1.75, { frame: null, rows: 2 });

  for (const [parts, material, name] of [
    [walls, stone, "dal-ward-walls"],
    [roofs, tile, "dal-ward-tiles"],
  ] as const) {
    const merged = mergeGeometries(parts, false);
    if (!merged) throw new Error("Dal Ward geometry merge failed");
    kit.add(merged, material, name);
  }
  kit.flush();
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
  const dark = new MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.55, metalness: 0.22 });
  const glassDark = new MeshStandardMaterial({
    color: 0x1a2226,
    roughness: 0.18,
    metalness: 0.28,
    side: DoubleSide,
  });
  const iron = new MeshStandardMaterial({ color: 0x1d1c1a, roughness: 0.48, metalness: 0.35 });

  const stoneGeoms: BufferGeometry[] = [];
  const roofGeoms: BufferGeometry[] = [];
  const flatRoofs: BufferGeometry[] = [];
  const panes: Matrix4[] = [];
  const frames: Matrix4[] = [];

  // OSM tags run tall against the photographs. Keep the surveyed rings and
  // use photo heights: Champions is five stories.
  const photoHeight: Record<number, number> = {
    1348572719: 20.4,
    1351377183: 18.5,
    1351374526: 20.6,
    1348572720: 20.6,
    1351374527: 20.8,
    1348572721: 20.8,
    1349012652: 22.4,
    1348572723: 22.9,
    1348572722: 24.4,
  };

  // Champions aerials show a flat terrace behind the field pavilions, not the
  // OSM skillions that otherwise hang as loose tile planes over the south face.
  const flat = new Set([
    1348572719, 1351374526, 1348572720,
    1351374527, 1348572721,
  ]);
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
    else if (part.roof === "skillion" && typeof part.dir === "number")
      roofGeoms.push(skillionRoof(part.ring, eave, Math.min(part.roofH, 1.35), part.dir));
    else roofGeoms.push(gableRoof(part.ring, eave, Math.min(part.roofH, 2.8), part.dir));
    return { grade, eave, y0 };
  }

  // OSM 1351251582 is a thin rooftop canopy outside the walls. No photo shows its
  // supports, and drawn alone it hangs in the air.
  const detached = 1351251582;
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

  wallBand(champions.ring as Ring, champGrade + 5.28, 0.26, 0.42, limestone);

  dalWardHall(group, { stone, limestone, tile, glass: glassDark, metal: iron });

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

  const stoneWalls = mergeGeometries(stoneGeoms, false);
  const roofs = mergeGeometries(roofGeoms, false);
  if (!stoneWalls || !roofs) throw new Error("Champions Center geometry merge failed");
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
