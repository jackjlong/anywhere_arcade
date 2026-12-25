import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import neighbors from "../data/processed/boulder/main-campus/core/neighbors.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";
import {
  archOutline,
  crossSection,
  hip,
  lengthSection,
  masonryKit,
  surface,
  type P2,
  type P3,
  type Side,
} from "./masonry.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];
// Dal Ward and Champions Center, OSM ways 46371963 and 377378269. Both follow the survey
// outline and are measured from photographs; the notes on each builder say which.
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

function championsRoofMarkMaterial() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  // Large grey interlocking CU monogram (aerial Appendix B #8).
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = "#8f959c";
  ctx.fillStyle = "#8f959c";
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

type Mats = Record<"stone" | "limestone" | "tile" | "glass" | "metal", MeshStandardMaterial>;
type Opening = {
  at: P2;
  y: P2;
  rows?: number;
  cols?: number;
  trim?: boolean;
  balcony?: boolean;
  rail?: boolean;
  inset?: number; // how far the glass sits behind the face
};

const rect = ([a0, a1]: P2, [b0, b1]: P2): P2[] => [
  [a0, b0],
  [a1, b0],
  [a1, b1],
  [a0, b1],
];

function shaded(geometry: BufferGeometry, material: MeshStandardMaterial) {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Stone walls with real openings, tile planes and trim, gathered for one group. */
function builder(group: Group, { stone, limestone, tile, glass, metal }: Mats, name: string) {
  const kit = masonryKit(group, { glass, metal, trim: limestone, name: name + "-parts" });
  const { box, bar } = kit;
  const walls: BufferGeometry[] = [];
  const roofs: BufferGeometry[] = [];

  // A wall skin with its glass set some way in. `out` is the way it faces.
  function front(outline: P2[], face: number, out: 1 | -1, openings: Opening[], thick = 0.45) {
    const back = face - out * thick;
    const z: P2 = out > 0 ? [back, face] : [face, back];
    walls.push(crossSection(outline, ...z, openings.map((o) => rect(o.at, o.y))));
    for (const { at, y: h, rows = 1, cols = 2, trim, balcony, rail, inset = thick } of openings) {
      const behind = face - out * inset;
      const pane = behind + out * 0.06;
      box(glass, ...at, ...h, behind - out * 0.02, pane);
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
      if (balcony || rail) {
        const lip = face + out * (balcony ? 0.6 : -0.1);
        if (balcony) box(limestone, at[0] - 0.12, at[1] + 0.12, h[0] - 0.32, h[0], face, lip);
        for (const b of [0.12, 0.5, 0.95]) box(metal, at[0], at[1], h[0] + b, h[0] + b + 0.05, lip - out * 0.1, lip - out * 0.05);
        for (let a = at[0]; a <= at[1] + 0.01; a += (at[1] - at[0]) / 10)
          box(metal, a - 0.015, a + 0.015, h[0], h[0] + 1, lip - out * 0.1, lip - out * 0.06);
      }
    }
  }
  const solid = (x: P2, y: P2, z: P2) => walls.push(crossSection(rect(x, y), ...z));
  /** One roof plane with its edge boards. */
  const plane = (points: P3[]) => {
    roofs.push(surface([points], "tile"));
    points.forEach((a, i) => {
      const drop = ([x, y, z]: P3): P3 => [x, y - 0.12, z];
      bar(limestone, drop(a), drop(points[(i + 1) % points.length]), 0.08, 0.13);
    });
  };
  /** Draw everything gathered so far. */
  const finish = () => {
    for (const [parts, material, kind] of [
      [walls, stone, "-walls"],
      [roofs, tile, "-tiles"],
    ] as const) {
      if (!parts.length) continue;
      const merged = mergeGeometries(parts, false);
      if (!merged) throw new Error(name + " geometry merge failed");
      kit.add(merged, material, name + kind);
    }
    kit.flush();
  };
  return { kit, walls, roofs, front, solid, plane, finish };
}

// Dal Ward, in campus metres. The field side was fitted to the 2016 end-zone photograph
// and the street side to the Commons aerial from the north-east; both agree on the roof.
// The gold FOLSOM FIELD board that stood here belongs to the stadium's south gate: its
// "north side" photograph is lit by the midday sun and shows the same arch as Gate 4.
// The west and east walls are in neither view, so their windows are a plain guess.
function dalWardHall(group: Group, mats: Mats) {
  const { stone, limestone, glass, metal } = mats;
  const hall = builder(group, mats, "dal-ward");
  const { kit, walls, roofs, front, solid, plane } = hall;
  const { box, bar } = kit;
  const finish = (color: number, roughness = 0.85, metalness = 0) =>
    new MeshStandardMaterial({ color, roughness, metalness });
  const spandrel = finish(0xb07c69);
  const grey = finish(0x8d9293, 0.6, 0.2);
  const pale = finish(0xd6d3cb);
  const board = finish(0x111315, 0.95);
  const seat = finish(0x4a4d50);
  const BASE = -21; // below the ground and the sunken field; the seats belong to folsom.ts
  const CORNICE = -4.4;
  const NORTH = -198.6; // gable ends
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
  front(rect([westEnd, eastEnd], [-17.6, CORNICE]), STREET, -1, [
    ...upper.map((x): Opening => ({ at: [x - 0.62, x + 0.62], y: [-8.75, -7.2], trim: true })),
    { at: [332.1, 334.25], y: [-8.9, -7.2], trim: true, cols: 3 },
    { at: [335.15, 337.05], y: [-9.7, -7.2], trim: true, rows: 2 },
    { at: [337.95, 340.1], y: [-8.9, -7.2], trim: true, cols: 3 },
    ...[314.75, 317.8, 320.9, 351.6, 354.55, 357.5].map(
      (x): Opening => ({ at: [x - 1.15, x + 1.15], y: [-15, -11.25], rows: 3 }),
    ),
    ...[325.2, 328.3, 344.8, 348.1].map((x): Opening => ({ at: [x - 0.8, x + 0.8], y: [-14, -11.6], rows: 2, trim: true })),
  ]);
  solid([westEnd, eastEnd], [BASE, CORNICE - 0.1], [STREET + 0.45, NORTH]);
  solid([westEnd, eastEnd], [BASE, -15], [STREET - 0.04, STREET + 0.45]);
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
  front(rect([313.1, m0], [BASE, CORNICE]), wingFace, 1, [
    ...pair([313.75, 316.1], [-8.5, -6.5], [-14.1, -11.2]),
    ...pair([316.8, 319.1], [-9.4, -6.5], [-14.1, -11.2], true),
    ...pair([319.9, 322.2], [-8.5, -6.5], [-14.1, -11.2]),
  ]);
  front(rect([m1 + 0.3, 359.5], [BASE, CORNICE]), wingFace, 1, [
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
    rect([m0, m1 + 0.3], [BASE, CORNICE]),
    midFace,
    1,
    bays.flatMap((at, i) => (i > 2 && i < 6 ? pair(at, [-9.2, -6.25], [-14.1, -11.1], true) : pair(at, [-9.2, -6.9], [-14.1, -11.1]))),
  );
  solid([313.1, m0], [BASE, CORNICE - 0.05], [wings[0].fieldZ, wingFace - 0.45]);
  solid([m1 + 0.3, 359.5], [BASE, CORNICE - 0.05], [wings[1].fieldZ, wingFace - 0.45]);
  // Red panels between the storeys and over the upper lights.
  bays.forEach(([a, b], i) => {
    const tall = i > 2 && i < 6;
    box(spandrel, a, b, -11.1, tall ? -9.52 : -9.2, midFace, midFace + 0.1);
    if (!tall) box(spandrel, a, b, -6.9, -6.25, midFace, midFace + 0.1);
  });
  for (const [a, b, top, low, head] of [
    [313.75, 316.1, -8.5, -11.2, -6.5],
    [316.8, 319.1, -9.72, -11.2, -6.5],
    [319.9, 322.2, -8.5, -11.2, -6.5],
    [350.45, 352.8, -8, -10.7, -6],
    [353.5, 355.9, -9.32, -10.7, -6],
    [356.6, 358.9, -8, -10.7, -6],
  ]) {
    if (top < -9) box(spandrel, a, b, low, top, wingFace, wingFace + 0.1);
    box(spandrel, a, b, head, head + 0.45, wingFace, wingFace + 0.1);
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

  hall.finish();
}

// Champions Center, in campus metres. The field side was fitted to the 2016 west-stand
// photograph and the street side to the Commons aerial; the two share the gables and the
// corner tower, which pins the heights. Floors repeat every 4.45 m on every side. Photographs
// are references, never textures. The survey street lies two to three metres lower than in
// the aerial, so the pale base simply runs further down.
function championsHall(group: Group, mats: Mats) {
  const { limestone, glass, metal } = mats;
  const BASE = -21;
  const DECK = 10.4;
  const dark = new MeshStandardMaterial({ color: 0x17191b, roughness: 0.8 });
  const pale = new MeshStandardMaterial({ color: 0xc8c4bc, roughness: 0.92 });
  const hall = builder(group, mats, "champions");
  const { kit, walls, roofs, front, solid, plane } = hall;
  const { box } = kit;
  const plan = (ring: Ring, y0: number, y1: number) => walls.push(extrude(ring, y0, y1, "sandstone"));

  type Row = P2; // sill and head
  const ROWS: Row[] = [
    [6.5, 8.95],
    [2.1, 4.55],
    [-2.5, -0.05],
  ];
  const lights = (side: Side, face: number, at: number[], rows: Row[], w = 1.45) => {
    const wall = kit.onWall(side, face);
    for (const a of at) for (const [y0, y1] of rows) kit.opening(wall, a, y0, y1, w, { trim: 0.13, rows: 2 });
  };

  /** Main roof along x with a gable of the same height breaking out to the north. */
  function crossGable([x0, x1]: P2, [z0, z1]: P2, [g0, g1]: P2, eave: number, top: number) {
    const [zm, gm] = [(z0 + z1) / 2, (g0 + g1) / 2];
    walls.push(
      lengthSection(
        [
          [z0, BASE],
          [z1, BASE],
          [z1, eave],
          [zm, top],
          [z0, eave],
        ],
        x0,
        x1,
      ),
      crossSection(
        [
          [g0, eave - 0.1],
          [g1, eave - 0.1],
          [gm, top],
        ],
        z0,
        z0 + 0.4,
      ),
    );
    const up = 0.25;
    const over = 0.35;
    const fall = (over * (top - eave)) / (zm - z0);
    const [low, high] = [eave - fall + up, top + up];
    const [w, e, n, s] = [x0 - over, x1 + over, z0 - over, z1 + over];
    plane([[w, low, s], [e, low, s], [e, high, zm], [w, high, zm]]);
    plane([[w, low, n], [e, low, n], [e, high, zm], [w, high, zm]]);
    for (const g of [g0, g1]) plane([[g < gm ? g - over : g + over, low, n], [gm, high, n], [gm, high, zm]]);
  }

  // North-west pavilion: gables to the west and to the street over three storeys of lights.
  const WEST: P2 = [388, 401.6];
  const NORTH = -201;
  crossGable(WEST, [NORTH, -189], WEST, 14.7, 19.2);
  lights("N", NORTH, [392.35, 394.4, 396.45], [[10.2, 13.9]], 1.75);
  lights("N", NORTH, [390.2, 394.4, 398.7], [ROWS[0], ROWS[1]], 1.6);
  lights("W", WEST[0], [-199.35, -196.2], [[10.7, 13.1], [6.4, 8.8], [1.95, 4.35]], 1.5);
  box(limestone, WEST[0] - 0.06, WEST[1] + 0.06, 9.35, 9.6, NORTH - 0.06, NORTH);
  box(limestone, WEST[0] - 0.06, WEST[0], 9.35, 9.6, NORTH, -189);
  // Its broad chimney stands on the east end under a pale cap.
  solid([398.7, 400.9], [14, 19.8], [-198.2, -194.2]);
  box(limestone, 398.6, 401, 19.8, 20.6, -198.3, -194.1);
  box(dark, 399.3, 400.3, 20.58, 20.62, -197.2, -195.2);

  // Three-storey entrance block in front of it, facing the street.
  const porch: P2 = [386.2, 397];
  const porchZ = -202.2;
  const porchX = [388.15, 391.4, 394.65];
  front(rect(porch, [-17.4, -2.4]), porchZ, -1, [
    ...porchX.flatMap((x): Opening[] => [
      { at: [x - 0.9, x + 0.9], y: [-6.2, -3.7], rows: 2, trim: true },
      { at: [x - 0.9, x + 0.9], y: [-11, -8.3], rows: 2, trim: true },
      { at: [x - 0.95, x + 0.95], y: [-17.3, -11.8], rows: 3, trim: true },
    ]),
  ]);
  solid(porch, [BASE, -2.4], [porchZ + 0.45, NORTH + 0.2]);
  solid(porch, [BASE, -17.4], [porchZ, porchZ + 0.45]);
  box(limestone, porch[0] - 0.12, porch[1] + 0.12, -2.4, -1.95, porchZ - 0.12, NORTH);
  box(limestone, porch[0], porch[1], -7.45, -7.2, porchZ - 0.05, porchZ);

  // Lean-to stair along the west wall.
  const stair: Ring = [
    [382.47, -184.22],
    [387.95, -193.49],
    [387.99, -200.9],
    [386.15, -200.86],
    [386.15, -193.54],
    [381.19, -185.26],
  ];
  plan(stair, BASE, -0.4);
  plane([[380.9, -0.4, -185.1], [385.85, -0.4, -193.6], [388, 1.4, -193.5], [382.5, 1.4, -184.2]]);
  plane([[385.85, -0.4, -193.6], [385.85, -0.4, -201.1], [388, 1.4, -201.1], [388, 1.4, -193.5]]);

  // Long wings to the street and to the east. Each has a tile skirt over its lower
  // storeys, a tall glazed middle, a pillared bay on the skirt and a clerestory set back
  // into the roof. The east wing is only seen at a slant, so its far half repeats the near.
  const EAVE = 11.4;
  const RIDGE = 16.9;
  type Long = {
    ends: P2; // along the wing
    mid: P2;
    wall: number;
    skirt: number;
    ridge: number;
    foot: number; // where the back slope meets the terrace
    tall: number[];
    side: "N" | "E";
  };
  const wings: Long[] = [
    {
      ends: [401.6, 440.6],
      mid: [411.6, 430.4],
      wall: -199.6,
      skirt: -201.4,
      ridge: -194,
      foot: -187.7,
      tall: [413.75, 417.45, 421.15, 424.8, 428.45],
      side: "N",
    },
    {
      ends: [-194.5, -157.7],
      mid: [-187, -169],
      wall: 445.3,
      skirt: 447.67,
      ridge: 440,
      foot: 434,
      tall: [-185, -181.5, -178, -174.5, -171],
      side: "E",
    },
  ];
  for (const { ends, mid, wall, skirt, ridge, foot, tall, side } of wings) {
    const north = side === "N";
    const out = Math.sign(wall - ridge);
    const slope = (RIDGE - EAVE) / Math.abs(wall - ridge);
    // `a` runs along the wing and `d` across it.
    const at = (a: number, y: number, d: number): P3 => (north ? [a, y, d] : [d, y, a]);
    const prism = (points: P2[], a0: number, a1: number) =>
      walls.push(north ? lengthSection(points, a0, a1) : crossSection(points, a0, a1));
    const body: P2[] = [
      [foot, BASE],
      [foot, DECK],
      [ridge, RIDGE],
    ];
    const stepBack = wall - out * 2.3;
    const cut = RIDGE - slope * Math.abs(stepBack - ridge);
    for (const [a0, a1] of [
      [ends[0], mid[0]],
      [mid[1], ends[1]],
    ])
      prism([...body, [wall, EAVE], [wall, BASE]], a0, a1);
    prism([...body, [stepBack, cut], [stepBack, EAVE], [wall, EAVE], [wall, BASE]], ...mid);
    prism(
      [
        [wall, BASE],
        [wall, -3.4],
        [skirt, -3.9],
        [skirt, BASE],
      ],
      ...ends,
    );
    const up = 0.25;
    const y = (d: number) => RIDGE + up - slope * Math.abs(d - ridge);
    const eave = wall + out * 0.45;
    const quad = (a0: number, a1: number, d0: number, d1: number) =>
      plane([at(a0, y(d0), d0), at(a1, y(d0), d0), at(a1, y(d1), d1), at(a0, y(d1), d1)]);
    quad(ends[0], mid[0], eave, ridge);
    quad(mid[0], mid[1], stepBack + out * 0.3, ridge);
    quad(mid[1], ends[1], eave, ridge);
    plane([at(ends[0], RIDGE + up, ridge), at(ends[1], RIDGE + up, ridge), at(ends[1], DECK + 0.15, foot), at(ends[0], DECK + 0.15, foot)]);
    const lip = skirt + out * 0.5;
    for (const [a0, a1] of [
      [ends[0], mid[0]],
      [mid[1], ends[1]],
    ])
      plane([at(a0, -3.95, lip), at(a1, -3.95, lip), at(a1, -2.95, wall), at(a0, -2.95, wall)]);

    const upper = kit.onWall(side, wall);
    const low = kit.onWall(side, skirt);
    const high = kit.onWall(side, stepBack);
    for (const a of tall) {
      kit.opening(upper, a, 2.6, 9.4, 1.5, { trim: 0.16, rows: 6 });
      kit.opening(high, a, EAVE + 0.45, 13.3, 1.9, { trim: 0.16, rows: 1 });
    }
    upper(limestone, mid[0], mid[1], EAVE - 0.1, EAVE + 0.35, -0.5, 0.12);
    upper(limestone, ends[0], ends[1], 5.9, 6.1, 0, 0.05);
    low(limestone, ends[0], ends[1], BASE, -10.4, 0, 0.2);
    // Pillared bay standing on the skirt wall.
    const face = skirt + out * 0.25;
    const pillars = [mid[0] + 0.45, ...tall.slice(1).map((a, i) => (a + tall[i]) / 2), mid[1] - 0.45];
    const p0 = Math.min(wall, face);
    const p1 = Math.max(wall, face);
    for (const a of pillars)
      if (north) solid([a - 0.45, a + 0.45], [-4.4, 1.7], [p0, p1]);
      else solid([p0, p1], [-4.4, 1.7], [a - 0.45, a + 0.45]);
    if (north) solid(mid, [-4.9, -4.4], [p0, p1]);
    else solid([p0, p1], [-4.9, -4.4], mid);
    const bay = kit.onWall(side, face);
    bay(limestone, mid[0] - 0.1, mid[1] + 0.1, 1.7, 2.45, -Math.abs(face - wall), 0.15);
    for (const a of pillars) bay(limestone, a - 0.5, a + 0.5, 1.25, 1.7, -0.9, 0.06);
    bay(glass, mid[0], mid[1], -4.4, 1.7, -0.8, -0.7);
    bay(metal, mid[0], mid[1], -1.5, -1.4, -0.7, -0.62);
    bay(limestone, mid[0], mid[1], -4.6, -4.35, -0.5, 0.1);
  }
  lights("N", -199.6, [402.9, 406.1, 409.35, 432, 435.35, 438.65], ROWS);
  const street = [402.8, 405.95, 409.1, 413.4, 417.05, 420.8, 424.45, 428.15, 431.8, 435.1, 438.3];
  lights("N", -201.4, street, [[-9.55, -6.05]], 1.55);
  lights("N", -201.6, street.slice(0, -1), [[-15.2, -13.35]], 1.55);
  lights("E", 445.3, [-159.3, -162.3, -165.3, -189.8], ROWS);
  lights("E", 447.67, Array.from({ length: 11 }, (_, i) => -159.4 - i * 3.2), [[-8.6, -6]], 1.4);

  // Corner tower: a pale crown with three narrow lights a side under a low hip.
  const T = { x: [440.6, 449.1] as P2, z: [-203, -194.5] as P2 };
  const middle = { N: 444.85, S: 444.85, E: -198.75, W: -198.75 };
  solid(T.x, [BASE, 19], T.z);
  box(limestone, T.x[0] - 0.05, T.x[1] + 0.05, 19, 23.4, T.z[0] - 0.05, T.z[1] + 0.05);
  box(limestone, T.x[0] - 0.18, T.x[1] + 0.18, 18.75, 19.05, T.z[0] - 0.18, T.z[1] + 0.18);
  roofs.push(surface(hip(T.x[0], T.z[0], T.x[1], T.z[1], 23.45, 0.8, 26.85, 0.55) as P3[][], "tile"));
  box(limestone, T.x[0] - 0.4, T.x[1] + 0.4, 22.95, 23.1, T.z[0] - 0.4, T.z[1] + 0.4);
  for (const [side, face] of [
    ["N", T.z[0] - 0.05],
    ["S", T.z[1] + 0.05],
    ["E", T.x[1] + 0.05],
    ["W", T.x[0] - 0.05],
  ] as const) {
    const wall = kit.onWall(side, face);
    for (const d of [-2.25, 0, 2.25]) kit.opening(wall, middle[side] + d, 19.5, 22.3, 0.75, { frame: null, cols: 1, rows: 2 });
  }
  for (const [side, face] of [
    ["N", T.z[0]],
    ["E", T.x[1]],
  ] as const) {
    const wall = kit.onWall(side, face);
    const c = middle[side];
    for (const y of [-2.8, 1.95, 6.65, 11.9]) {
      for (const d of [-1.15, 0, 1.15]) kit.opening(wall, c + d, y, y + 3.9, 0.85, { trim: 0.15, head: 0.3, cols: 1, rows: 3 });
      wall(limestone, c - 4.2, c + 4.2, y - 0.4, y - 0.2, 0, 0.06);
    }
    for (const d of [-2.25, 0, 2.25]) kit.opening(wall, c + d, -8.6, -5.6, 0.8, { trim: 0.12, cols: 1, rows: 2 });
  }
  const [nx, ez] = [T.z[0] - 0.75, T.x[1] + 0.75];
  plane([[T.x[0], -4.3, nx], [ez, -4.3, nx], [T.x[1], -3.4, T.z[0]], [T.x[0], -3.4, T.z[0]]]);
  plane([[ez, -4.3, nx], [ez, -4.3, T.z[1]], [T.x[1], -3.4, T.z[1]], [T.x[1], -3.4, T.z[0]]]);

  // Pale arcade under the tower, open to the street and to the east.
  const arch = (at: number) => archOutline(at, 2.7, BASE, -14.6);
  const foot: P2 = [BASE - 0.1, -9.1];
  kit.add(crossSection(rect([439.95, 449.55], foot), T.z[0] - 0.45, T.z[0] + 0.02, [arch(444.75)]), limestone, "champions-arcade");
  kit.add(lengthSection(rect([T.z[0] - 0.4, -194.4], foot), T.x[1] - 0.02, T.x[1] + 0.45, [arch(-198.75)]), limestone, "champions-arcade");
  box(dark, 441.6, 447.9, BASE, -11.8, T.z[0] - 0.06, T.z[0]);
  box(dark, T.x[1], T.x[1] + 0.06, BASE, -11.8, -201.9, -195.6);
  box(limestone, 439.85, 449.7, -9.2, -8.95, T.z[0] - 0.6, T.z[0]);
  box(limestone, T.x[1], 449.7, -9.2, -8.95, T.z[0] - 0.6, -194.4);
  for (const [x, z, yaw] of [
    [444.75, T.z[0] - 0.47, Math.PI],
    [T.x[1] + 0.47, -198.75, Math.PI / 2],
  ]) {
    const sign = new Mesh(new PlaneGeometry(6.6, 0.8), championsSign());
    sign.position.set(x, -10.4, z);
    sign.rotation.y = yaw;
    group.add(sign);
  }

  // South-east block beside the stadium: a gable to the east and one to the north.
  const SOUTH: P2 = [434.2, 447.67];
  crossGable(SOUTH, [-157.7, -147], [434.2, 445.5], 17.8, 21.3);
  solid([436.5, 447.65], [BASE, 11.4], [-147, -142.65]);
  for (const z of [-153.9, -152.7, -151.5, -150.3]) kit.opening(kit.onWall("E", SOUTH[1]), z, 17, 19, 0.75, { trim: 0.14, cols: 1, rows: 1 });
  lights("E", SOUTH[1], [-150, -154.9], [[9.9, 11.6], [5.4, 7.1]], 1);
  box(dark, SOUTH[0] - 0.06, SOUTH[0], 14.4, 16.7, -152.6, -147.6);
  box(limestone, SOUTH[0] - 0.12, SOUTH[0], 14.2, 14.4, -152.8, -147.4);
  solid([434.4, 436.3], [17, 22], [-157.75, -155.9]);
  for (const d of [-0.45, 0.45]) box(dark, 435.35 + d - 0.22, 435.35 + d + 0.22, 20.8, 21.5, -157.8, -155.85);
  roofs.push(surface(hip(434.4, -157.75, 436.3, -155.9, 22, 0.5, 22.5, 0.2) as P3[][], "tile"));
  // Small two-storey porch at its foot.
  const court: P2 = [-154.4, -145];
  walls.push(crossSection(rect([447.6, 448.8], [BASE, 1.4]), ...court));
  box(limestone, 447.6, 448.9, 1.4, 1.8, court[0] - 0.1, court[1] + 0.1);
  lights("E", 448.8, [-152.5, -149.7, -146.9], [[-2.6, 0], [-7.4, -4.4]], 1.6);

  // Field side. Each stretch is drawn square to its own wall and turned into place. The
  // ends are survey corners. The bend between the loggias is not: the west-stand and
  // end-zone photographs both put it 3 m north of the survey's (406.61, -159.7), give or
  // take half a metre.
  const corners: P2[] = [
    [379.78, -179.61],
    [394.98, -171.94],
    [405.65, -162.65],
    [409.31, -147.94],
    [409.41, -142.65],
  ];
  const stretch = (i: number) => {
    const [[ax, az], [bx, bz]] = [corners[i], corners[i + 1]];
    const turned = new Group();
    turned.position.set(ax, 0, az);
    turned.rotation.y = -Math.atan2(bz - az, bx - ax);
    group.add(turned);
    return { ...builder(turned, mats, "champions-field"), span: Math.hypot(bx - ax, bz - az) };
  };

  // Gabled block with three tall windows and a round-headed light in the gable.
  {
    const block = stretch(0);
    const w = block.span;
    const [eave, top, deep] = [13.6, 17.25, 17.6];
    const gable: P2[] = [
      [0, BASE],
      [w, BASE],
      [w, eave],
      [w / 2, top],
      [0, eave],
    ];
    block.front(gable, 0, 1, [
      ...[
        [3.1, 5.5],
        [7.3, 9.7],
        [11.55, 13.95],
      ].flatMap((at): Opening[] => [
        { at: at as P2, y: [1.2, 8.8], rows: 4, trim: true },
        { at: at as P2, y: [-3.1, -0.95], rows: 1 },
      ]),
    ]);
    block.walls.push(crossSection(gable, -deep, -0.45));
    block.kit.add(crossSection(archOutline(w / 2, 1.2, 12.8, 12.8), 0, 0.05), glass, "champions-lunette");
    block.kit.box(limestone, w / 2 - 1.4, w / 2 + 1.4, 12.62, 12.8, 0, 0.12);
    block.kit.box(limestone, 0, w, 9, 9.2, 0, 0.07);
    block.kit.box(limestone, 0, w, -0.55, -0.35, 0, 0.05);
    const wall = block.kit.onWall("W", 0);
    for (const z of [-2.2, -5]) for (const [y0, y1] of ROWS) block.kit.opening(wall, z, y0, y1, 0.8, { trim: 0.12, cols: 1, rows: 2 });
    const fall = ((top - eave) / (w / 2)) * 0.4;
    for (const [x, s] of [
      [0, -1],
      [w, 1],
    ])
      block.plane([
        [x + s * 0.4, eave - fall + 0.25, 0.4],
        [w / 2, top + 0.25, 0.4],
        [w / 2, top + 0.25, -deep],
        [x + s * 0.4, eave - fall + 0.25, -deep],
      ]);
    // Little tiled chimney near the terrace.
    block.solid([14.9, 16.3], [13, 16.1], [-2.6, -1.2]);
    block.kit.box(dark, 15.4, 15.8, 15.2, 15.7, -2.65, -1.15);
    block.roofs.push(surface(hip(14.9, -2.6, 16.3, -1.2, 16.1, 0.8, 16.7, 0.2) as P3[][], "tile"));
    block.finish();
  }

  // Terrace over two storeys of open loggias, with a row of plain windows above them.
  // The body stays behind the loggias, which are cut into a thick skin on the survey line.
  plan(
    [
      [394.98, -171.94],
      [396.23, -173.37],
      [407.35, -163.69],
      [411.15, -148.4],
      [410, -147.9],
      [410, -142.7],
      [436.5, -142.7],
      [436.4, -188],
      [402.6, -188],
    ],
    BASE,
    DECK - 0.1,
  );
  group.add(shaded(extrude([...corners.slice(1), [436.5, -142.65], [436.4, -188], [402.6, -188]], DECK - 0.1, DECK, "tile"), pale));
  // The seats' walkway stops at the survey line, so carry it back to the wall in its color,
  // starting just under its edge.
  const walkway = new MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.82 });
  group.add(shaded(extrude([corners[1], [394.76, -171.73], [406.39, -159.49], [406.61, -159.7], corners[2]], -3.56, -3.26, "sandstone"), walkway));
  // Eight even openings, four on each side of the bend, under two small windows apiece.
  const loggias: [number, number, number][] = [
    [1, 0.15, 0.85],
    [2, 0.4, 1],
  ];
  for (const [i, first, light] of loggias) {
    const open = [0, 1, 2, 3].map((n): P2 => [first + n * 3.6, first + n * 3.6 + 2.85]);
    const small = Array.from({ length: 8 }, (_, n) => light + n * 1.8);
    const bay = stretch(i);
    const w = bay.span;
    const thick = 1.9;
    bay.front(
      rect([0, w], [BASE, 11.4]),
      0,
      1,
      [
        ...open.flatMap((at): Opening[] => [
          { at, y: [1.55, 4.5], rows: 1, cols: 3, rail: true },
          { at, y: [-3.2, -0.55], rows: 1, cols: 3 },
        ]),
        ...small.map((s): Opening => ({ at: [s - 0.6, s + 0.6], y: [6.6, 8.9], rows: 3, inset: 0.3 })),
      ],
      thick,
    );
    bay.kit.box(limestone, 0, w, 11.4, 11.6, -0.45, 0.1);
    for (const [y, h] of [
      [6.05, 0.18],
      [9.1, 0.14],
      [1.35, 0.14],
    ])
      bay.kit.box(limestone, 0, w, y, y + h, 0, 0.07);
    bay.finish();
  }

  // West return and south wall with five tall slots.
  const slots = [413.1, 416.7, 420.2, 423.7, 427.1];
  solid([409.36, 410], [BASE, 11.4], [-147.94, -142.65]);
  lights("W", 409.36, [-144.1, -146.4], [[6.4, 8.8], [1.4, 4.3]], 1.1);
  solid([409.4, 436.5], [BASE, 11.4], [-143.1, -142.65]);
  const wall = kit.onWall("S", -142.65);
  for (const x of slots) kit.opening(wall, x, 2.9, 9.05, 1.2, { trim: 0.2, cols: 1, rows: 4 });
  lights("S", -142.65, [410.7], [[6.4, 8.8], [2, 4.2]], 1);
  lights("S", -142.65, slots.slice(1, 4), [[-1.45, 0.95]], 1.4);
  box(limestone, 409.3, 436.6, 11.4, 11.6, -143.2, -142.55);

  // Large grey CU mark on the terrace, placed and turned as in the aerial.
  const mark = new Mesh(new PlaneGeometry(36, 36), championsRoofMarkMaterial());
  mark.rotation.set(-Math.PI / 2, -1.2, 0, "YXZ");
  mark.position.set(419.5, DECK + 0.05, -168.1);
  mark.receiveShadow = true;
  mark.name = "champions-roof-cu-mark";
  group.add(mark);
  hall.finish();
}

export function createDalWard(_ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "dal-ward-champions";
  const shared = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return (source as Mesh<BufferGeometry, MeshStandardMaterial>).material;
  };
  const stone = shared("sandstone-walls").clone();
  stone.color.setRGB(1.12, 1.14, 1.1);
  // Champions sandstone is a pale tan, sampled on the 2016 west-stand photograph.
  const buff = stone.clone();
  buff.color.setRGB(1.19, 1.58, 1.8);
  const tile = shared("terracotta-roofs").clone();
  tile.side = DoubleSide;
  const limestone = shared("limestone-trim");
  const glass = new MeshStandardMaterial({ color: 0x1a2226, roughness: 0.18, metalness: 0.28, side: DoubleSide });
  const metal = new MeshStandardMaterial({ color: 0x1d1c1a, roughness: 0.48, metalness: 0.35 });
  dalWardHall(group, { stone, limestone, tile, glass, metal });
  championsHall(group, { stone: buff, limestone, tile, glass, metal });
  return { group, rings };
}
