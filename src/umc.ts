import {
  Box3,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import { glassMaterial, palette } from "./look.ts";
import {
  archOutline,
  blockOf,
  crossSection,
  hip,
  lengthSection,
  lettering,
  masonryKit,
  surface,
  type Elevation,
  type P2,
  type P3,
  type Side,
  type Wall,
} from "./masonry.ts";

// The southern doors and lintels project beyond the OSM wall plane.
export const umcThreshold = [
  { x: -63.11, z: 238.7 },
  { x: -59.15, z: 238.7 },
  { x: -59.15, z: 239.34 },
  { x: -63.11, z: 239.34 },
];

// Plan dimensions follow the surveyed ring (OSM way/46217915). Heights and
// everything inside the ring come from a camera solve of four ground photos
// and one aerial (see docs/MAIN_CAMPUS_REFERENCES.md). All heights are world
// heights: the solve is anchored to the surveyed ground at the west podium.
const footing = -3;
const west = -103.07;
const wingEast = -84.95;
const south = 265.65;
const gable = 256.1;
// The 1953 west front is symmetric about this line.
const axis = 221.57;
const mirror = (z: number) => 2 * axis - z;
const block = { x: -109.2, z0: 208.81, z1: 230.04, eave: 15.6 };
const upper = { x: -106.3, z0: 208.7, z1: 228.6, eave: 20.2, back: -94, top: 25.3 };
const podium = { x: -111.88, z0: 210.78, z1: 228.14, top: 8.2 };
const ledge = 7.25;
const wallEave = 18.2;
const shedTop = { x: -95.5, y: 21.6 };
const lowRoof = 18.75;
const spine = { west: -85.8, east: -75.2, ridge: -80.7, north: 175.6, south: 224, eave: 21.24, crown: 23.4 };
const portal = { west: -86.08, east: -74.4, front: 170.87, eave: 15.4 };
const tower = { west: -85.05, east: -75.4, front: 238.86, eave: 22, foot: 25.7, back: 224 };
const arcade = { front: 238.72, east: -23.2, eave: 10.6, ridge: 230.4, crown: 15.6 };
const core = { west: -76, east: -35.6, north: 203, roof: 15.4 };
const eastWing = { east: -6.7, roof: 9.1 };

/** A slice of solid masonry through the core halls. Whatever it covers from the south is not drawn. */
export const umcScreen = new Box3(new Vector3(-75, 0, 226), new Vector3(-37, 15, 226.3));

/** Voussoirs around a round-headed opening, standing `depth` out from a north or south wall. */
function archBand(x: number, radius: number, spring: number, width: number, z: number, depth: number) {
  return crossSection(bandOutline(x, radius, spring, width), z, z + depth);
}
/** The same band on an east or west wall. */
function archBandX(z: number, radius: number, spring: number, width: number, x: number, depth: number) {
  return lengthSection(bandOutline(z, radius, spring, width), x, x + depth);
}
function bandOutline(at: number, radius: number, spring: number, width: number, steps = 20): P2[] {
  const arc = (r: number) =>
    Array.from({ length: steps + 1 }, (_, i): P2 => {
      const angle = (Math.PI * i) / steps;
      return [at + r * Math.cos(angle), spring + r * Math.sin(angle)];
    });
  return [...arc(radius + width), ...arc(radius).reverse()];
}

/**
 * University Memorial Center: the west front with its bowed limestone bay, a
 * colonnade at each end, the entrance towers on both plazas, the two arcades
 * and the low eastern half behind them.
 */
export function createUmc(buildings: Group, elevationAt: Elevation) {
  const group = new Group();
  group.name = "umc-farrand";
  const shared = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    const material = (source as Mesh<BufferGeometry, MeshStandardMaterial>).material.clone();
    material.side = DoubleSide;
    return material;
  };
  const stone = shared("sandstone-walls");
  const tile = shared("terracotta-roofs");
  const limestone = shared("limestone-trim");
  // The west bay reads as warm grey limestone, not the cream campus trim.
  limestone.color.set(0xcdc3b0);
  const finish = (color: number, roughness: number, metalness = 0) =>
    new MeshStandardMaterial({ color, roughness, metalness });
  const glass = glassMaterial();
  const doorGlass = glassMaterial();
  const metal = finish(palette.ink, 0.6);
  const joint = finish(0x8b8577, 0.95);
  const gutter = finish(0x3a2f26, 0.62, 0.2);
  const gravel = finish(0xb7a284, 0.98);
  const stucco = finish(0xe9dfcc, 0.94);
  const shade = finish(0x15181b, 0.9);
  const solar = finish(0x223c5e, 0.25, 0.5);
  const lamp = finish(0xf3efe4, 0.5);

  const { add, box, bar, onWall, opening, flush } = masonryKit(group, {
    glass,
    metal,
    trim: limestone,
    name: "umc-parts",
  });
  const walls = (geometry: BufferGeometry) => add(geometry, stone, "umc-walls");
  const roofs: P3[][] = [];
  const roof = (...ring: P3[]) => roofs.push(ring);
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number) => box(gravel, x0, x1, y - 0.3, y, z0, z1);
  /** A tile roof falling to one eave, with its gutter and a closed soffit. */
  const shed = (side: Side, a0: number, a1: number, low: P2, high: P2, over = 0.4) => {
    const slope = (high[1] - low[1]) / (high[0] - low[0]);
    const d = low[0] - Math.sign(high[0] - low[0]) * over;
    const y = low[1] + slope * (d - low[0]);
    const at = (a: number, p: number, h: number): P3 => (side === "E" || side === "W" ? [p, h, a] : [a, h, p]);
    roof(at(a0, d, y), at(a1, d, y), at(a1, high[0], high[1]), at(a0, high[0], high[1]));
    bar(gutter, at(a0, d, y - 0.07), at(a1, d, y - 0.07), 0.16, 0.14);
    const inner = low[0];
    bar(limestone, at(a0, (d + inner) / 2, y - 0.2), at(a1, (d + inner) / 2, y - 0.2), Math.abs(d - inner), 0.12);
  };
  /** Tile capping along a parapet. */
  const coping = (x0: number, z0: number, x1: number, z1: number, y: number, side: Side, w = 0.9) => {
    const horizontal = side === "N" || side === "S";
    const out = side === "S" || side === "E" ? 1 : -1;
    const line = horizontal ? z0 : x0;
    shed(side, horizontal ? x0 : z0, horizontal ? x1 : z1, [line, y], [line - out * w, y + w * 0.55], 0.3);
  };
  /** Limestone-faced wall with the horizontal joints seen on the west front. */
  const banded = (wall: Wall, a0: number, a1: number, y0: number, y1: number, d0: number, d1: number) => {
    wall(joint, a0, a1, y0, y1, d0, d1 - 0.03);
    const n = Math.max(1, Math.round((y1 - y0) / 0.46));
    for (let i = 0; i < n; i++) {
      const y = y0 + ((y1 - y0) * i) / n;
      wall(limestone, a0, a1, y, y + (y1 - y0) / n - 0.035, d0, d1);
    }
  };
  const sconce = (wall: Wall, at: number, y0: number, y1: number, w = 0.2) => {
    wall(lamp, at - w / 2, at + w / 2, y0, y1, 0.05, 0.28);
    for (const y of [y0, (y0 + y1) / 2, y1])
      wall(metal, at - w / 2 - 0.03, at + w / 2 + 0.03, y - 0.05, y + 0.05, 0, 0.32);
  };
  const column = (x: number, z: number, y0: number, y1: number, r: number) => {
    add(new CylinderGeometry(r * 0.84, r, y1 - y0 - 0.26, 20).translate(x, (y0 + y1 - 0.26) / 2, z), limestone);
    box(limestone, x - r * 1.14, x + r * 1.14, y1 - 0.13, y1, z - r * 1.14, z + r * 1.14);
    add(new CylinderGeometry(r * 1.1, r * 0.86, 0.13, 20).translate(x, y1 - 0.195, z), limestone);
  };
  /** Pierced limestone screen of linked circles, as on the terrace colonnades. */
  const screen = (wall: Wall, z: number, a0: number, a1: number, y0: number, y1: number) => {
    wall(limestone, a0, a1, y0, y0 + 0.08, -0.06, 0.06);
    wall(limestone, a0, a1, y1 - 0.08, y1, -0.06, 0.06);
    const rows = 3;
    const h = (y1 - y0 - 0.16) / rows;
    const n = Math.max(3, Math.round((a1 - a0) / h));
    const w = (a1 - a0) / n;
    for (let r = 0; r < rows; r++) {
      const cy = y0 + 0.08 + (r + 0.5) * h;
      for (let i = 0; i < n; i++) {
        const cx = a0 + (i + 0.5) * w;
        const rad = Math.min(w, h) * 0.32;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const b = ((k + 1) / 8) * Math.PI * 2;
          bar(
            limestone,
            [cx + rad * Math.cos(a), cy + rad * Math.sin(a), z],
            [cx + rad * Math.cos(b), cy + rad * Math.sin(b), z],
            0.035,
          );
        }
      }
    }
  };
  /** Square flue tower with openings under a shallow tile cap. */
  const chimney = (
    [x0, x1, z0, z1]: [number, number, number, number],
    y0: number,
    eave: number,
    peak: number,
    slots: Partial<Record<Side, number>>,
    slot = { y0: eave - 1.55, y1: eave - 0.45, w: 0.52 },
  ) => {
    walls(blockOf(x0, x1, y0, eave, z0, z1));
    const run = Math.min(x1 - x0, z1 - z0) / 2;
    roofs.push(...hip(x0, z0, x1, z1, eave, (peak - eave) / run, peak, 0.22));
    box(limestone, x0 - 0.08, x1 + 0.08, eave - 0.18, eave, z0 - 0.08, z1 + 0.08);
    for (const [side, n] of Object.entries(slots) as [Side, number][]) {
      const across = side === "N" || side === "S";
      const [a, b] = across ? [x0, x1] : [z0, z1];
      const wall = onWall(side, { N: z0, S: z1, W: x0, E: x1 }[side]);
      for (let i = 0; i < n; i++) {
        const at = a + ((b - a) * (i + 0.5)) / n;
        const w = Math.min(slot.w, ((b - a) / n) * 0.7);
        wall(shade, at - w / 2, at + w / 2, slot.y0, slot.y1, -0.1, 0.015);
        wall(limestone, at - w / 2 - 0.08, at + w / 2 + 0.08, slot.y0 - 0.1, slot.y0, 0, 0.08);
      }
    }
  };

  // ---- West front, built once and mirrored -----------------------------------
  const rise = (shedTop.y - wallEave) / (shedTop.x - west);
  for (const flip of [false, true]) {
    const m = flip ? mirror : (z: number) => z;
    const span = (a: number, b: number): [number, number] => [Math.min(m(a), m(b)), Math.max(m(a), m(b))];
    const [z0, z1] = span(block.z1 - 1, gable);
    const end: Side = flip ? "N" : "S";
    // Three-storey range: a lean-to rising to the flue, then a lower flat roof.
    walls(
      crossSection(
        [
          [west, footing],
          [wingEast, footing],
          [wingEast, lowRoof],
          [shedTop.x + 3.7, lowRoof],
          [shedTop.x + 3.7, shedTop.y],
          [shedTop.x, shedTop.y],
          [west, wallEave],
        ],
        z0,
        z1,
      ),
    );
    shed("W", ...span(block.z1 - 1, gable + 0.12), [west, wallEave], [shedTop.x + 0.3, shedTop.y + rise * 0.3]);
    bar(
      gutter,
      [west - 0.4, wallEave - 0.2, m(gable + 0.1)],
      [shedTop.x, shedTop.y - 0.02, m(gable + 0.1)],
      0.12,
      0.14,
    );
    flat(shedTop.x + 3.7, wingEast, z0, z1, lowRoof + 0.1);
    box(stucco, shedTop.x + 0.35, shedTop.x + 0.75, lowRoof, shedTop.y - 0.1, ...span(block.z1 - 1, gable - 3));
    coping(shedTop.x + 3.75, m(gable) + (flip ? -0.02 : 0.02), wingEast + 0.3, 0, lowRoof, end);
    coping(wingEast, z0, 0, z1, lowRoof, "E");
    const gableWall = onWall(end, m(gable));
    gableWall(limestone, shedTop.x + 3.75, wingEast, lowRoof - 0.42, lowRoof - 0.12, 0, 0.12);
    const railY = lowRoof + 1.1;
    if (!flip) {
      bar(metal, [shedTop.x + 4, railY, m(gable - 0.9)], [wingEast - 2.5, railY, m(gable - 0.9)], 0.05);
      for (let x = shedTop.x + 4; x < wingEast - 2; x += 2.6)
        box(metal, x, x + 0.05, lowRoof, railY, m(gable - 0.9), m(gable - 0.9) + 0.05);
    }
    chimney([shedTop.x, shedTop.x + 3.75, ...span(gable - 3, gable + 0.02)], lowRoof - 4, 24.1, 24.75, {
      S: 3,
      N: 3,
      W: 1,
    });
    if (!flip) opening(gableWall, -95.95 + 0.4, 18.62, 19.63, 0.72, { trim: 0.18, cols: 1, rows: 1 });

    // Colonnade wing: ledge, six columns, a lettered lintel and a tile lean-to.
    const front = m(south);
    const wing = onWall(end, front);
    const topY = 15.5;
    const eave = 11.35;
    const side: P2[] = [
      [m(gable), footing],
      [front, footing],
      [front, eave],
      [m(gable), topY],
    ];
    const outline = flip ? side.slice().reverse() : side;
    const back = m(262.2);
    walls(lengthSection(outline, west, west + 1.3));
    walls(lengthSection(outline, wingEast - 1.35, wingEast));
    walls(blockOf(west, wingEast, footing, 7.05, ...span(gable, south)));
    walls(blockOf(west, wingEast, footing, 12.6, ...span(gable, 262.2)));
    box(limestone, west - 0.1, wingEast + 0.1, 7.05, ledge, ...span(gable, south + 0.1));
    box(limestone, west + 1.25, wingEast - 1.3, 10.6, eave - 0.05, ...span(south - 0.75, south + 0.04));
    shed(end, west - 0.3, wingEast + 0.3, [front, eave], [m(gable), topY]);
    for (const x of [west - 0.28, wingEast + 0.28])
      bar(gutter, [x, eave - 0.12, front], [x, topY - 0.08, m(gable)], 0.1, 0.16);
    bar(joint, [west - 0.2, topY + 0.02, m(gable + 0.05)], [wingEast + 0.2, topY + 0.02, m(gable + 0.05)], 0.3, 0.1);
    const posts = [-99.87, -97.6, -95.3, -93.06, -90.84, -88.58];
    const zPost = m(south - 0.42);
    for (const x of posts) column(x, zPost, ledge, 10.6, 0.33);
    for (const x of [west + 1.42, wingEast - 1.48])
      box(limestone, x - 0.14, x + 0.14, ledge, 10.6, zPost - 0.36, zPost + 0.36);
    const bays = [west + 1.56, ...posts, wingEast - 1.62];
    const parapet = onWall(end, m(south - 0.2));
    bays
      .slice(1)
      .forEach((x, i) => screen(parapet, m(south - 0.2), bays[i] + (i ? 0.34 : 0), x - (i < 6 ? 0.34 : 0), 7.35, 8.28));
    const glazing = onWall(end, back);
    glazing(glass, west + 1.3, wingEast - 1.35, ledge, 10.6, 0, 0.06);
    for (let x = west + 1.3; x <= wingEast - 1.3; x += 0.76)
      glazing(metal, x - 0.03, x + 0.03, ledge, 10.6, 0.04, 0.12);
    for (const y of [8.1, 9.5]) glazing(metal, west + 1.3, wingEast - 1.35, y - 0.03, y + 0.03, 0.04, 0.11);
    if (!flip) {
      const sign = new Mesh(
        new PlaneGeometry(13.6, 0.85),
        lettering("UNIVERSITY MEMORIAL CENTER", "#857c6c", null, 2048, 75, 62),
      );
      sign.position.set((west + wingEast) / 2, 10.83, front + 0.06);
      sign.renderOrder = 1;
      group.add(sign);
    } else {
      // The ground falls away here, so a further storey shows below the ledge.
      for (const x of [-89.48, -94.43, -99.3]) opening(wing, x, 3.75, 5.92, 1.45, { cols: 1, rows: 2, trim: 0.2 });
    }

    // Long west wall: a clerestory strip over tall limestone panels.
    const long = onWall("W", west);
    const strip0 = flip ? 189.9 : 231.3;
    const strip1 = flip ? 205.2 : 250.4;
    long(limestone, strip0, strip1, 15.6, 15.86, 0, 0.12);
    long(limestone, strip0, strip1, 17.52, 17.86, 0, 0.12);
    const panes = flip ? 10 : 12;
    for (let i = 0; i <= panes; i++) {
      const z = flip ? 204.4 - i * 1.53 : 232.66 + i * 1.535;
      const post = flip ? z + 0.765 : z - 0.7675;
      long(limestone, post - 0.2, post + 0.2, 15.86, 17.52, 0, 0.1);
      if (i < panes) opening(long, z, 15.88, 17.5, 1.1, { frame: null, cols: 1, rows: 2 });
    }
    if (!flip) opening(long, 254.08, 15.55, 17.26, 2.4, { cols: 2, rows: 1, trim: 0.22 });
    for (let i = 0; i < (flip ? 4 : 5); i++) {
      const z = flip ? 202.85 - i * 4.7 : 235.1 + i * 4.7;
      const doorway = flip && i === 3;
      long(limestone, z - 1.32, z + 1.32, 7.55, 14.8, 0, 0.05);
      opening(long, z, 12.82, 14.46, 2.35, { trim: 0.14, cols: 2, rows: 2 });
      if (!doorway) opening(long, z, 8.75, 10.88, 1.45, { trim: 0.12, cols: 1, rows: 2 });
    }
    long(limestone, ...span(block.z1, south), 7.35, 7.55, 0, 0.12);
    opening(long, m(257.83), 12.25, 13.34, 0.6, { cols: 1, rows: 1, trim: 0.16 });
    opening(onWall("E", wingEast), m(257.83), 12.25, 13.34, 0.6, { cols: 1, rows: 1, trim: 0.16 });

    // Shoulders of the centre block, each with one row of windows.
    const shoulder = onWall(end, m(block.z1));
    for (const x of [-107.55, -105.94, -104.3])
      opening(shoulder, x, 12.85, 14.4, 1.24, { cols: 1, rows: 2, trim: 0.2 });
    shoulder(limestone, block.x, west, 7.3, 7.5, 0, 0.12);
  }

  // ---- Centre block and bowed bay --------------------------------------------
  const middle = { x: upper.x - 0.45, z0: 213.05, z1: 225.2 };
  const bow = { z0: 213.42, z1: 225.72, depth: 0.95 };
  const bowX = (z: number) => {
    const t = (z - axis) / ((bow.z1 - bow.z0) / 2);
    return block.x + bow.depth * Math.max(0, 1 - t * t) + 0.05;
  };
  walls(blockOf(block.x + bow.depth + 0.4, west + 1, footing, block.eave, block.z0, block.z1));
  walls(blockOf(block.x, block.x + bow.depth + 0.4, footing, block.eave, block.z0, bow.z0));
  walls(blockOf(block.x, block.x + bow.depth + 0.4, footing, block.eave, bow.z1, block.z1));
  const lights = [216.52, 219.99, 223.3].map((z) => [z - 1.06, z + 1.06] as P2);
  const steps = 26;
  const strip = (m: MeshStandardMaterial, z0: number, z1: number, y0: number, y1: number, out: number, thick = 0.35) =>
    bar(
      m,
      [bowX(z0) - out + thick / 2, (y0 + y1) / 2, z0],
      [bowX(z1) - out + thick / 2, (y0 + y1) / 2, z1],
      thick,
      y1 - y0,
    );
  const edges = [bow.z0, ...lights.flat(), bow.z1].sort((a, b) => a - b);
  for (let i = 0; i < edges.length - 1; i++) {
    const [a, b] = [edges[i], edges[i + 1]];
    const n = Math.max(1, Math.round(((b - a) / (bow.z1 - bow.z0)) * steps));
    const opened = i % 2 === 1;
    for (let k = 0; k < n; k++) {
      const z0 = a + ((b - a) * k) / n;
      const z1 = a + ((b - a) * (k + 1)) / n;
      const bottom = opened ? 14.75 : podium.top;
      const rows = Math.max(1, Math.round((15.55 - bottom) / 0.46));
      strip(joint, z0, z1, bottom, 15.55, -0.03);
      for (let r = 0; r < rows; r++) {
        const y = bottom + ((15.55 - bottom) * r) / rows;
        strip(limestone, z0, z1, y, y + (15.55 - bottom) / rows - 0.035, 0);
      }
      if (opened) strip(glass, z0, z1, podium.top, 14.75, -0.16, 0.08);
    }
    if (!opened) continue;
    for (const z of [a, (a + b) / 2, b])
      box(metal, bowX(z) + 0.02, bowX(z) + 0.14, podium.top, 14.75, z - 0.045, z + 0.045);
    for (const y of [podium.top + 0.05, 10.7, 10.95, 12.55, 13.55, 13.9, 14.72])
      strip(metal, a, b, y - 0.04, y + 0.04, -0.02, 0.12);
  }
  for (const z of [214.6, 218.25, 221.65, 225.05]) sconce(onWall("W", bowX(z)), z, 9.95, 10.7);

  const face = onWall("W", block.x);
  face(limestone, block.z0, podium.z0, 7.3, 7.5, 0, 0.12);
  face(limestone, podium.z1, block.z1, 7.3, 7.5, 0, 0.12);
  // Tile skirt between the bay and the raised centre.
  const skirtTop: P2 = [upper.x + 0.05, 17.5];
  const lowEdge = block.x - 0.4;
  const sag = (z: number) => (z > bow.z0 && z < bow.z1 ? bowX(z) - 0.45 : lowEdge);
  const ends = [
    block.z0 - 0.35,
    bow.z0,
    ...Array.from({ length: 11 }, (_, i) => bow.z0 + ((i + 1) * (bow.z1 - bow.z0)) / 12),
    bow.z1,
    block.z1 + 0.35,
  ];
  ends.slice(1).forEach((z, i) => {
    const a = ends[i];
    const mid = (a + z) / 2;
    const tuck = mid > middle.z0 && mid < middle.z1;
    const back: P2 = tuck ? [middle.x + 0.05, 16.72] : skirtTop;
    roof([sag(a + 1e-3), 15.42, a], [sag(z - 1e-3), 15.42, z], [back[0], back[1], z], [back[0], back[1], a]);
    bar(gutter, [sag(a + 1e-3), 15.36, a], [sag(z - 1e-3), 15.36, z], 0.16, 0.14);
  });
  for (const [z, out] of [
    [block.z0, -0.35],
    [block.z1, 0.35],
  ]) {
    walls(
      crossSection(
        [
          [block.x, 15],
          [west + 0.5, 15],
          [west + 0.5, 18.7],
          [upper.x, 17.4],
          [block.x, 15.55],
        ],
        z - 0.15,
        z + 0.15,
      ),
    );
    roof([upper.x, 17.46, z + out], [west, 19, z + out], [west, 19, z - out * 4], [upper.x, 17.46, z - out * 4]);
  }

  // Oval medallions and flues. The centre block sits a little north of the wings' axis.
  for (const z of [210.87, 226.45]) {
    add(new SphereGeometry(1, 24, 14).scale(0.16, 0.78, 0.46).translate(upper.x, 19, z), limestone);
    add(new SphereGeometry(1, 24, 14).scale(0.12, 0.56, 0.31).translate(upper.x - 0.08, 19.08, z), stucco);
  }
  for (const [z0, z1] of [
    [207.7, 209.85],
    [228.2, 230.35],
  ]) {
    chimney([-96.2, -91.6, z0, z1], lowRoof - 1, 27.7, 28.35, { W: 1, N: 4, S: 4 });
  }
  // Raised centre with louvres over a band of windows.
  const crown = (upper.top - upper.eave) / (upper.back - upper.x);
  walls(
    crossSection(
      [
        [upper.x, 14],
        [upper.back, 14],
        [upper.back, upper.top],
        [upper.x, upper.eave],
      ],
      upper.z0,
      upper.z1,
    ),
  );
  walls(blockOf(middle.x, upper.x + 1, 14, upper.eave + 0.1, middle.z0, middle.z1));
  shed("W", upper.z0 - 0.3, middle.z0, [upper.x, upper.eave], [upper.back + 0.3, upper.top]);
  shed("W", middle.z1, upper.z1 + 0.3, [upper.x, upper.eave], [upper.back + 0.3, upper.top]);
  shed(
    "W",
    middle.z0 - 0.2,
    middle.z1 + 0.2,
    [middle.x, upper.eave + 0.16 - 0.45 * crown + 0.2],
    [upper.back + 0.3, upper.top + 0.08],
  );
  for (const z of [upper.z0 - 0.28, upper.z1 + 0.28])
    bar(gutter, [upper.x - 0.4, upper.eave - 0.22, z], [upper.back, upper.top - 0.08, z], 0.1, 0.16);
  box(stucco, upper.back, upper.back + 0.2, lowRoof, upper.top - 0.1, upper.z0, upper.z1);
  box(metal, upper.back + 0.2, upper.back + 0.24, 22.2, 23.1, 216, 221.6);
  const louvres = onWall("W", middle.x);
  louvres(limestone, 215.75, 222.6, 18, 19.8, 0, 0.1);
  for (let i = 0; i < 5; i++) {
    const z0 = 215.92 + i * 1.33;
    louvres(shade, z0, z0 + 1.18, 18.15, 19.7, 0.09, 0.115);
    for (let y = 18.25; y < 19.7; y += 0.16) louvres(metal, z0, z0 + 1.18, y, y + 0.05, 0.1, 0.17);
  }
  louvres(limestone, 215.4, 222.95, 16.6, 17.75, 0, 0.12);
  for (const z of [216.95, 219.2, 221.45]) opening(louvres, z, 16.2, 17.35, 1.95, { frame: null, cols: 2, rows: 1 });
  for (const z of [215.62, 218.08, 220.33, 222.75]) sconce(louvres, z, 17.05, 17.4, 0.16);

  // Terrace podium with its piers, railing and basement windows.
  const base = onWall("W", podium.x);
  walls(blockOf(podium.x + 0.5, block.x + 1, footing, podium.top - 0.1, podium.z0 + 0.1, podium.z1 - 0.1));
  banded(base, podium.z0, podium.z1, footing + 5, 7.86, -0.6, 0);
  box(limestone, podium.x - 0.12, block.x + 1.2, 7.86, podium.top, podium.z0, podium.z1);
  for (const [a, b] of [
    [podium.z0, 212.57],
    [226.87, podium.z1],
  ]) {
    banded(base, a, b, 7.86, 9.08, -1.7, 0.03);
    box(limestone, podium.x - 0.12, podium.x + 1.8, 9.08, 9.25, a - 0.08, b + 0.08);
    for (const side of ["N", "S"] as const)
      banded(onWall(side, side === "N" ? podium.z0 : podium.z1), podium.x, block.x, footing + 5, 7.86, -0.5, 0);
  }
  for (const [z0, z1] of [
    [212.55, 213.78],
    [215.93, 217.33],
    [219.6, 220.98],
    [223.1, 224.24],
    [226.05, 226.85],
  ]) {
    opening(base, (z0 + z1) / 2, 5.75, 7.15, z1 - z0, { frame: null, cols: 1, rows: 1 });
    for (let z = z0 + 0.12; z < z1 - 0.08; z += 0.16)
      base(metal, z - 0.012, z + 0.012, 5.78, 7.12, 0.06, 0.1);
  }
  for (const y of [8.32, 9.16]) bar(metal, [podium.x + 0.15, y, 212.57], [podium.x + 0.15, y, 226.87], 0.05);
  for (let i = 0; i <= 96; i++) {
    const z = 212.6 + (i * 14.22) / 96;
    const w = i % 8 ? 0.016 : 0.045;
    box(metal, podium.x + 0.15 - w / 2, podium.x + 0.15 + w / 2, podium.top, 9.2, z - w / 2, z + w / 2);
  }
  // Basement door at the north re-entrant corner.
  onWall("W", west)(metal, 205.86, 206.7, 4.25, 5.74, 0, 0.08);

  // ---- East side of the south-west wing (survey drawing of the terrace) --------
  const court = onWall("E", wingEast);
  const ground = elevationAt(-79.9, 241);
  const dooryard = Math.max(ground, elevationAt(-84.2, 254.3));
  walls(blockOf(-92, wingEast, footing, lowRoof, 238, gable - 0.05));
  court(limestone, tower.front, 252, 13.55, 13.8, 0, 0.14);
  for (let i = 0; i < 5; i++) {
    const z = 240.4 + i * 2.35;
    opening(court, z, 14.2, 16.3, 1.15, { trim: 0.18, cols: 2, rows: 4 });
    opening(court, z, 10.7, 12.6, 1.15, { trim: 0.18, cols: 2, rows: 4 });
    opening(court, z, ground + 0.75, 8.9, 1.15, { trim: 0.18, cols: 2, rows: 4 });
  }
  opening(court, 253.6, 13.1, 15.3, 1.2, { trim: 0.18, cols: 2, rows: 4 });
  opening(court, 253.6, 9.6, 11.6, 1.2, { trim: 0.18, cols: 2, rows: 4 });
  opening(court, 254.31, dooryard + 0.02, dooryard + 2.25, 1.7, { trim: 0.24, cols: 2, rows: 1 });
  opening(court, 260, 11.0, 12.1, 0.62, { trim: 0.16, cols: 1, rows: 2 });

  // ---- Spine between the two entrance towers ---------------------------------
  walls(
    crossSection(
      [
        [spine.west, footing],
        [spine.east, footing],
        [spine.east, spine.eave],
        [spine.ridge, spine.crown],
        [spine.west, spine.eave],
      ],
      spine.north,
      spine.south + 1,
    ),
  );
  shed("E", spine.north - 0.25, spine.south, [spine.east, spine.eave], [spine.ridge, spine.crown + 0.06]);
  shed("W", spine.north - 0.25, spine.south, [spine.west, spine.eave], [spine.ridge, spine.crown + 0.06]);
  for (const s of [spine.east + 0.4, spine.west - 0.4])
    bar(gutter, [s, spine.eave - 0.2, spine.north - 0.22], [spine.ridge, spine.crown, spine.north - 0.22], 0.1, 0.12);
  // Roof glazing beside the ridge.
  box(stucco, spine.ridge - 2.4, spine.ridge + 0.5, spine.crown - 1.1, spine.crown + 0.35, 188, 214);
  bar(solar, [spine.ridge - 0.9, spine.crown + 0.5, 188], [spine.ridge - 0.9, spine.crown + 0.5, 214], 3.1, 0.12);
  const spineEast = onWall("E", spine.east);
  for (let i = 0; i < 8; i++) opening(spineEast, 183.2 + i * 4.95, 19.35, 20.35, 0.8, { trim: 0.16, cols: 1, rows: 1 });
  for (let i = 0; i < 4; i++) opening(spineEast, 183.8 + i * 4.9, 12.6, 16.8, 1, { trim: 0.2, cols: 1, rows: 4 });
  opening(onWall("N", spine.north), -80.65, 18.91, 20.6, 1.8, { trim: 0.2, cols: 2, rows: 2 });

  // ---- North entrance tower --------------------------------------------------
  const door = { x0: -82.55, x1: -77.75, top: 10.4 };
  const slab = elevationAt(-80.1, 169.6) + 0.05;
  const frontWall: P2[] = [
    [portal.west, footing],
    [door.x0, footing],
    [door.x0, door.top],
    [door.x1, door.top],
    [door.x1, footing],
    [portal.east, footing],
    [portal.east, portal.eave],
    [portal.west, portal.eave],
  ];
  const porch = portal.front + 5;
  walls(crossSection(frontWall, portal.front, porch));
  walls(
    lengthSection(
      [
        [portal.front, 15],
        [portal.front, portal.eave],
        [spine.north + 0.3, 17.6],
        [spine.north + 0.3, 15],
      ],
      portal.west,
      portal.east,
    ),
  );
  box(stucco, door.x0, door.x1, door.top - 0.04, door.top, portal.front + 0.3, porch);
  shed("N", portal.west - 0.12, portal.east + 0.12, [portal.front, portal.eave], [spine.north, 17.75]);
  const north = onWall("N", portal.front);
  const jamb = 0.62;
  north(limestone, door.x0 - jamb, door.x0, footing, door.top, -0.3, 0.28);
  north(limestone, door.x1, door.x1 + jamb, footing, door.top, -0.3, 0.28);
  north(limestone, door.x0 - jamb, door.x1 + jamb, door.top, 11.72, -0.3, 0.28);
  north(limestone, door.x0 - jamb - 0.16, door.x1 + jamb + 0.16, 11.72, 12.1, -0.1, 0.5);
  opening(north, -80.29, 12.59, 14.63, 2.1, { trim: 0.38, cols: 2, rows: 2 });
  for (const x of [-75.72, -84.55]) sconce(north, x, 6.5, 7.95, 0.26);
  for (const x of [-83.95, -84.75, -76.3]) north(metal, x - 0.25, x + 0.25, 4.3, 4.65, 0, 0.03);
  const entry = (wall: Wall, x0: number, x1: number, y0: number, y1: number) => {
    wall(doorGlass, x0, x1, y0, y1, 0, 0.05);
    for (let i = 0; i <= 6; i++)
      wall(metal, x0 + ((x1 - x0) * i) / 6 - 0.04, x0 + ((x1 - x0) * i) / 6 + 0.04, y0, y1, 0.02, 0.13);
    const head = y0 + 2.5;
    wall(metal, x0, x1, head - 0.07, head + 0.07, 0.02, 0.15);
    for (let y = head + 1.15; y < y1; y += 1.15) wall(metal, x0, x1, y - 0.035, y + 0.035, 0.02, 0.12);
    for (let i = 0; i < 3; i++) {
      const at = x0 + ((x1 - x0) * (i + 0.5)) / 3;
      for (const s of [-1, 1]) wall(lamp, at + s * 0.1 - 0.015, at + s * 0.1 + 0.015, y0 + 0.9, y0 + 1.35, 0.14, 0.2);
    }
  };
  // Doors sit just inside the limestone surround. The spine wall starts behind the porch.
  entry(onWall("N", portal.front + 0.55), door.x0 + 0.12, door.x1 - 0.12, slab, door.top - 0.2);
  box(limestone, door.x0 - 0.9, door.x1 + 0.9, footing, slab, portal.front - 1.1, porch + 0.1);
  // North wing link behind the colonnade.
  walls(blockOf(-92, spine.west + 0.3, footing, lowRoof, mirror(gable) + 0.05, 206));

  // ---- South entrance tower --------------------------------------------------
  const gate = { x0: -81.95, x1: -77.95, top: 12.3 };
  walls(
    crossSection(
      [
        [tower.west, footing],
        [gate.x0, footing],
        [gate.x0, gate.top],
        [gate.x1, gate.top],
        [gate.x1, footing],
        [tower.east, footing],
        [tower.east, tower.eave],
        [tower.west, tower.eave],
      ],
      tower.front - 2.2,
      tower.front,
      [-82.05, -80.05, -78.05].map((x) => archOutline(x - 0.15, 0.76, 15.2, 20.1)),
    ),
  );
  const towerRise = (tower.foot - tower.eave) / 5.9;
  const ridgeY = tower.eave + (tower.front - tower.back) * towerRise * 0.72;
  walls(
    lengthSection(
      [
        [tower.back, footing],
        [tower.front - 2, footing],
        [tower.front - 2, tower.eave],
        [tower.front, tower.eave],
        [tower.front - 5.9, tower.foot],
        [tower.back, ridgeY],
      ],
      tower.west,
      tower.east,
    ),
  );
  shed("S", tower.west - 0.3, tower.east + 0.3, [tower.front, tower.eave], [tower.front - 5.9, tower.foot + 0.05]);
  roof(
    [tower.west - 0.3, tower.foot + 0.05, tower.front - 5.9],
    [tower.east + 0.3, tower.foot + 0.05, tower.front - 5.9],
    [tower.east + 0.3, ridgeY + 0.05, tower.back],
    [tower.west - 0.3, ridgeY + 0.05, tower.back],
  );
  const terrace = onWall("S", tower.front);
  onWall("S", tower.front - 2)(glass, tower.west + 0.4, tower.east - 0.4, 15.2, 21, 0, 0.05);
  for (const x of [-82.2, -80.2, -78.2]) {
    for (const y of [16.4, 17.6, 18.8, 20])
      onWall("S", tower.front - 2)(metal, x - 0.8, x + 0.8, y - 0.03, y + 0.03, 0.04, 0.1);
    onWall("S", tower.front - 2)(metal, x - 0.03, x + 0.03, 15.2, 21, 0.04, 0.1);
  }
  // Limestone screen around the triple arches, above the balcony and portal.
  add(
    crossSection(
      [
        [-83.35, 14.55],
        [-77.05, 14.55],
        [-77.05, 21.75],
        [-83.35, 21.75],
      ],
      tower.front - 0.1,
      tower.front + 0.07,
      [-82.2, -80.2, -78.2].map((x) => archOutline(x, 0.76, 15.2, 20.1)),
    ),
    limestone,
    "umc-trim",
  );
  for (const x of [-82.2, -80.2, -78.2])
    add(archBand(x, 0.76, 20.1, 0.24, tower.front + 0.05, 0.1), limestone, "umc-trim");
  terrace(limestone, -83.6, -76.8, 14.55, 14.8, 0, 0.75);
  for (const x of [-83.1, -81.2, -79.2, -77.3]) terrace(limestone, x - 0.16, x + 0.16, 14.15, 14.55, 0, 0.55);
  terrace(limestone, tower.west, tower.east, 13.2, 13.42, 0, 0.16);
  terrace(limestone, gate.x0 - 0.55, gate.x0, footing, gate.top, -0.3, 0.3);
  terrace(limestone, gate.x1, gate.x1 + 0.55, footing, gate.top, -0.3, 0.3);
  terrace(limestone, gate.x0 - 0.55, gate.x1 + 0.55, gate.top, 13.2, -0.3, 0.34);
  entry(onWall("S", tower.front - 2.2), gate.x0, gate.x1, ground + 0.04, gate.top);
  box(limestone, gate.x0 - 0.8, gate.x1 + 0.8, footing, ground + 0.04, tower.front - 2.3, tower.front + 0.8);
  for (const x of [-83.75, -76.7]) {
    opening(terrace, x, 6.45, 8.3, 1, { trim: 0.2, cols: 2, rows: 4 });
    opening(terrace, x, 10.98, 12.95, 1, { trim: 0.2, cols: 2, rows: 4 });
    opening(terrace, x, 14.9, 16.6, 1, { trim: 0.2, cols: 2, rows: 4 });
  }
  for (const z of [231.4, 232.6]) opening(onWall("E", tower.east), z, 18.2, 20, 0.62, { trim: 0.14, cols: 1, rows: 1 });
  chimney([-83, -78.4, 227.6, 232.9], 22, 29, 30, { W: 4, E: 4 }, { y0: 26.9, y1: 28.4, w: 0.6 });
  const vent = onWall("S", 232.9);
  vent(shade, -82, -79.5, 27.35, 28.2, 0, 0.02);
  vent(limestone, -82.1, -79.4, 27.2, 27.35, 0, 0.08);

  // ---- South arcade ----------------------------------------------------------
  const pitchS = (arcade.crown - arcade.eave) / (arcade.front - arcade.ridge);
  const spring = 7.35;
  const radius = 1.74;
  const arches = Array.from({ length: 10 }, (_, i) => -70.75 + i * 4.77);
  walls(
    crossSection(
      [
        [tower.east, footing],
        [arcade.east, footing],
        [arcade.east, arcade.eave],
        [tower.east, arcade.eave],
      ],
      arcade.front - 0.7,
      arcade.front,
      arches.map((x) => archOutline(x, radius, elevationAt(x, arcade.front) - 0.05, spring)),
    ),
  );
  const recess = arcade.front - 4;
  walls(blockOf(tower.east, arcade.east, footing, arcade.eave, arcade.ridge, recess));
  box(stucco, tower.east, arcade.east, arcade.eave - 0.25, arcade.eave, recess, arcade.front - 0.6);
  walls(
    lengthSection(
      [
        [arcade.front, arcade.eave],
        [arcade.ridge, arcade.crown],
        [arcade.ridge - 3, arcade.crown - 1.8],
        [arcade.ridge - 3, 8],
        [arcade.front - 0.75, 8],
      ],
      arcade.east - 0.7,
      arcade.east,
      [archOutline(235.2, 0.7, 9.75, 11.6)],
    ),
  );
  walls(blockOf(arcade.east - 0.7, arcade.east, footing, 9, arcade.ridge - 3, arcade.front));
  shed("S", tower.east, arcade.east + 0.3, [arcade.front, arcade.eave], [arcade.ridge, arcade.crown]);
  roof(
    [core.east - 0.5, arcade.crown, arcade.ridge],
    [arcade.east + 0.3, arcade.crown, arcade.ridge],
    [arcade.east + 0.3, arcade.crown - 1.95, arcade.ridge - 3.3],
    [core.east - 0.5, arcade.crown - 1.95, arcade.ridge - 3.3],
  );
  bar(
    gutter,
    [arcade.east + 0.28, arcade.eave - 0.1, arcade.front],
    [arcade.east + 0.28, arcade.crown - 0.06, arcade.ridge],
    0.1,
    0.16,
  );
  add(archBandX(235.2, 0.7, 11.6, 0.26, arcade.east, 0.12), limestone, "umc-trim");
  onWall("E", arcade.east - 0.5)(glass, 234.5, 235.9, 9.75, 12.3, 0, 0.05);
  for (const [z, y] of [
    [231.6, 12.6],
    [228.9, 12.6],
  ])
    opening(onWall("E", arcade.east), z, y, y + 1, 0.62, { trim: 0.16, cols: 1, rows: 1 });
  const cloister = onWall("S", arcade.front);
  const inner = onWall("S", recess);
  arches.forEach((x, i) => {
    add(archBand(x, radius, spring, 0.42, arcade.front, 0.09), limestone, "umc-trim");
    cloister(limestone, x - 0.17, x + 0.17, spring + radius - 0.02, spring + radius + 0.62, 0, 0.15);
    for (const s of [-1, 1])
      cloister(limestone, x + s * (radius + 0.2) - 0.3, x + s * (radius + 0.2) + 0.3, spring - 0.3, spring, -0.7, 0.13);
    const y = elevationAt(x, arcade.front);
    if (i < 2) {
      // The first two bays are filled, with a pair of small windows each.
      const infill = onWall("S", arcade.front - 0.45);
      add(
        crossSection(archOutline(x, radius + 0.05, y - 0.3, spring), arcade.front - 0.65, arcade.front - 0.45),
        limestone,
        "umc-trim",
      );
      for (const s of [-0.62, 0.62])
        opening(infill, x + s, spring - 0.9, spring + 0.1, 0.5, { trim: 0.07, cols: 1, rows: 1 });
      return;
    }
    inner(glass, x - 1.55, x + 1.55, y, y + 3.1, 0, 0.05);
    for (const d of [-1.55, -0.78, 0, 0.78, 1.55]) inner(metal, x + d - 0.05, x + d + 0.05, y, y + 3.1, 0.02, 0.13);
    for (const h of [0.08, 2.35, 3.1]) inner(metal, x - 1.55, x + 1.55, y + h - 0.05, y + h + 0.05, 0.02, 0.13);
    for (const d of [-0.12, 0.12]) inner(lamp, x + d - 0.015, x + d + 0.015, y + 0.9, y + 1.35, 0.13, 0.18);
  });
  for (let x = tower.east; x < arcade.east; x += 6) {
    const y = Math.min(elevationAt(x, 236), elevationAt(x + 6, 236), elevationAt(x, 238.6)) - 0.02;
    box(limestone, x, Math.min(x + 6, arcade.east), footing, y, recess, arcade.front - 0.05);
  }

  // Flue tower with a lean-to beside it, riding on the arcade roof.
  const loft = { x0: -37.2, x1: -25.6, front: 234.7, back: 230.3, foot: 11, eave: 15.95, top: 18.1 };
  chimney([loft.x0, -32.6, 225.5, loft.back], 13, 19.4, 20.6, { S: 3 }, { y0: 18.2, y1: 19.1, w: 0.75 });
  walls(
    lengthSection(
      [
        [loft.front, loft.foot],
        [loft.front, loft.eave],
        [loft.back, loft.top],
        [loft.back - 2.4, 16.3],
        [loft.back - 2.4, loft.foot],
      ],
      loft.x0,
      loft.x1,
    ),
  );
  shed("S", loft.x0 - 0.2, loft.x1 + 0.3, [loft.front, loft.eave], [loft.back, loft.top + 0.05]);
  roof(
    [-32.6, loft.top + 0.05, loft.back],
    [loft.x1 + 0.3, loft.top + 0.05, loft.back],
    [loft.x1 + 0.3, 16.1, loft.back - 2.7],
    [-32.6, 16.1, loft.back - 2.7],
  );
  for (const x of [-35, -31.4, -27.8])
    opening(onWall("S", loft.front), x, 14.35, 15.35, 0.6, { trim: 0.18, cols: 1, rows: 1 });

  // ---- Core halls and the low eastern half (plan read from the aerial) ---------
  walls(blockOf(core.west, core.east, footing, core.roof, core.north, arcade.ridge));
  flat(core.west, core.east, core.north, arcade.ridge, core.roof + 0.06);
  coping(-66.5, core.north, core.west + 1.5, core.north, core.roof, "N");
  for (const [x, z, w] of [
    [-47, 212, 3.2],
    [-55, 218, 3.2],
    [-63, 222, 3.2],
  ])
    box(solar, x - w / 2, x + w / 2, core.roof, core.roof + 0.5, z - w / 2, z + w / 2);
  for (const [x, z] of [
    [-40, 221],
    [-69, 210],
    [-71, 210],
  ])
    box(stucco, x - 0.7, x + 0.7, core.roof, core.roof + 1.4, z - 0.7, z + 0.7);
  // Lower block on the north side, with a row of windows under its eave.
  const annex = { x0: -65.5, x1: -47.5, z: 197.5, eave: 12.3 };
  walls(blockOf(annex.x0, annex.x1, footing, annex.eave, annex.z, core.north + 1));
  walls(
    lengthSection(
      [
        [annex.z, 12],
        [annex.z, annex.eave],
        [core.north, core.roof],
        [core.north, 12],
      ],
      annex.x0,
      annex.x1,
    ),
  );
  shed("N", annex.x0 - 0.3, annex.x1 + 0.3, [annex.z, annex.eave], [core.north, core.roof + 0.1]);
  for (let x = annex.x0 + 1.8; x < annex.x1; x += 2.4)
    opening(onWall("N", annex.z), x, 10, 11.6, 1.3, { trim: 0.18, cols: 2, rows: 1 });
  for (const x of [-73.2, -70.6, -68, -45, -42.2, -39.4]) {
    const z = core.north;
    add(crossSection(archOutline(x, 0.8, 9.3, 11.6), z - 0.06, z), glass);
    add(archBand(x, 0.8, 11.6, 0.24, z - 0.14, 0.12), limestone, "umc-trim");
  }
  // Tile hip falling east from the core roof.
  const hipEast = { x: -27.4, eave: 12 };
  walls(blockOf(core.east - 1, hipEast.x, footing, hipEast.eave, 205, arcade.ridge - 1));
  walls(blockOf(hipEast.x - 1, -23.9, footing, 11.3, 204.8, 211.5));
  const hipTop = core.roof + 0.25;
  roof(
    [hipEast.x + 0.4, hipEast.eave - 0.15, 204.7],
    [hipEast.x + 0.4, hipEast.eave - 0.15, 229],
    [core.east, hipTop, 229],
    [core.east, hipTop, 208],
  );
  roof(
    [hipEast.x + 0.4, hipEast.eave - 0.15, 204.7],
    [core.east, hipTop, 208],
    [core.east, hipEast.eave - 0.15, 204.7],
  );
  shed("E", 204.5, 211.8, [-23.9, 11.3], [hipEast.x + 0.4, hipEast.eave + 0.15]);
  for (let i = 0; i < 4; i++) opening(onWall("E", -23.9), 206 + i * 1.5, 9.4, 11, 1.1, { trim: 0.1, cols: 1, rows: 1 });
  for (const z of [214.5, 218, 222])
    opening(onWall("E", hipEast.x), z, 10.2, 11.1, 0.6, { trim: 0.16, cols: 1, rows: 1 });

  // Single-storey ranges along the north and east sides.
  const low = eastWing.roof;
  const loggiaBack = 172.7;
  walls(blockOf(spine.east - 0.5, -24.1, footing, low, 175.3, core.north + 1));
  walls(blockOf(-47.2, -24.1, footing, 8.3, 171, 175.5));
  walls(blockOf(-24.2, -19.63, footing, low, 177.54, 240));
  walls(blockOf(-19.7, -8.52, footing, low, 190.31, 240));
  walls(blockOf(-8.6, eastWing.east, footing, low, 206.1, 231.1));
  walls(blockOf(arcade.east - 0.05, -8.56, footing, low + 0.6, 230, 244.67));
  flat(spine.east, -24.2, loggiaBack, core.north, low + 0.05);
  flat(-24.3, -19.7, 177.6, 206, low + 0.05);
  flat(-28, -8.6, 190.4, 244.6, low + 0.62);
  flat(-8.7, eastWing.east + 0.02, 206.1, 231.1, low + 0.05);
  coping(eastWing.east, 206.1, 0, 231.1, low, "E", 1.8);
  coping(-8.56, 231.1, 0, 244.67, low + 0.6, "E", 0.9);
  coping(-8.52, 190.31, 0, 206.1, low, "E", 0.9);
  coping(-19.63, 190.31, -8.52, 0, low, "N", 0.9);
  coping(-24.1, 177.54, -19.63, 0, low, "N", 0.9);
  coping(arcade.east, 244.67, -8.56, 0, low + 0.6, "S", 0.6);
  walls(blockOf(-35.5, -26, low, 10.9, 197.8, 203.6));
  roofs.push(...hip(-35.5, 197.8, -26, 203.6, 10.9, 0.55, 12.4, 0.3));
  // Main east doors.
  const eastDoor = elevationAt(-13.4, 189.4);
  const dock = onWall("N", 190.31);
  dock(limestone, -15.6, -11.2, eastDoor - 0.3, eastDoor + 3.15, 0, 0.18);
  opening(dock, -13.4, eastDoor + 0.02, eastDoor + 2.7, 3.6, { frame: null, cols: 4, rows: 2 });
  const eastFace = onWall("E", eastWing.east);
  for (let z = 208.4; z < 230; z += 3.6) opening(eastFace, z, 5.4, 7.5, 1.7, { trim: 0.2, cols: 2, rows: 2 });
  const southEast = onWall("S", 244.67);
  for (const x of [-20.5, -16, -11.5]) opening(southEast, x, 6.6, 8.5, 1.6, { trim: 0.2, cols: 2, rows: 2 });

  // ---- North arcade ----------------------------------------------------------
  const loggia = { front: 170.65, spring: 4.95, radius: 1.95 };
  const vaults = Array.from({ length: 5 }, (_, i) => -69.4 + i * 4.8);
  walls(
    crossSection(
      [
        [portal.east, footing],
        [-24.1, footing],
        [-24.1, 8.35],
        [portal.east, 8.35],
      ],
      loggia.front,
      loggia.front + 0.8,
      vaults.map((x) => archOutline(x, loggia.radius, elevationAt(x, loggia.front) + 0.1, loggia.spring)),
    ),
  );
  shed("N", portal.east, -24.1, [loggia.front, 8.35], [loggia.front + 2.2, 9.5]);
  walls(blockOf(portal.east, -47, footing, 8.3, 174.6, 175.4));
  box(stucco, portal.east, -47, 8.1, 8.35, loggia.front + 0.7, 174.7);
  const cloisterN = onWall("N", 174.6);
  for (const x of vaults) {
    const y = elevationAt(x, loggia.front);
    add(archBand(x, loggia.radius, loggia.spring, 0.5, loggia.front - 0.03, 0.05), stone, "umc-walls");
    cloisterN(glass, x - 1.7, x + 1.7, y, y + 3, 0, 0.05);
    for (const d of [-1.7, -0.85, 0, 0.85, 1.7]) cloisterN(metal, x + d - 0.05, x + d + 0.05, y, y + 3, 0.02, 0.13);
    for (const h of [2.3, 3]) cloisterN(metal, x - 1.7, x + 1.7, y + h - 0.05, y + h + 0.05, 0.02, 0.13);
    box(limestone, x - 2.4, x + 2.4, footing, y + 0.08, loggia.front - 0.1, 174.6);
  }
  const northFace = onWall("N", loggia.front);
  for (let x = -44.5; x < -26; x += 4.8) opening(northFace, x, 4.6, 6.8, 1.8, { trim: 0.2, cols: 2, rows: 2 });

  // Mapped side doors on the west and north walls.
  const westDoor = elevationAt(-104, 188.6);
  opening(onWall("W", west), 188.6, westDoor + 0.02, westDoor + 2.35, 1.3, { trim: 0.2, cols: 1, rows: 1 });
  const wingDoor = elevationAt(-96.75, 176.8);
  opening(onWall("N", mirror(south)), -96.75, wingDoor + 0.02, wingDoor + 2.3, 1.2, { trim: 0.2, cols: 1, rows: 1 });

  add(surface(roofs, "tile"), tile, "umc-roof");
  flush();
  return {
    group,
    screen: umcScreen,
  };
}
