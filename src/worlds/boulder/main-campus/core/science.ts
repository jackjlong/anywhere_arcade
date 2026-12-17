import {
  addBox,
  addDoors,
  addHip,
  addOpenings,
  addPyramid,
  addWalls,
  pushBay,
  type Bucket,
  type Facade,
  type Pt,
} from "./buildings.ts";

// One shared mesh per existing campus material. Footprints and ground-level
// doors stay on the OSM walls, including the stepped wings of the labs.
export function science(f: Facade): boolean {
  switch (f.building.name) {
    case "Hale Science":
      hale(f);
      break;
    case "Museum of Natural History - Henderson Building":
      henderson(f);
      break;
    case "Cristol Chemistry and Biochemistry":
      cristol(f);
      break;
    case "Ramaley Biology":
      ramaley(f);
      break;
    default:
      return false;
  }
  addDoors(f.doors, f.ring, f.datum, f.building.entrances, f.trim, f.glass, f.elevationAt);
  return true;
}

const north = 0,
  east = 1,
  south = 2,
  west = 3;
function rectangle(x: number, z: number, w: number, d: number): Pt[] {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sz]) => ({ x: x + (sx * w) / 2, z: z + (sz * d) / 2 }));
}
function box(b: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
  addBox(
    b,
    { x: x - w / 2, y: y - h / 2, z: z - d / 2 },
    { x: w, y: 0, z: 0 },
    { x: 0, y: h, z: 0 },
    { x: 0, y: 0, z: d },
  );
}

// Local u follows world x on a north/south front or z on an end wall.
// Positive depth always projects toward the viewer.
function face(f: Facade, side: number, plane: number) {
  const alongZ = side === east || side === west;
  const nx = side === east ? 1 : side === west ? -1 : 0,
    nz = side === south ? 1 : side === north ? -1 : 0;
  const origin = (u: number, d: number) => ({
    x: alongZ ? plane + nx * d : u,
    z: alongZ ? u : plane + nz * d,
  });
  function panel(b: Bucket, u: number, y: number, w: number, h: number, offset = 0.055, depth = 0.16) {
    const { x, z } = origin(u, offset);
    box(b, x, y, z, alongZ ? depth : w, h, alongZ ? w : depth);
  }
  function light(u: number, y: number, w: number, h: number, frame = true, offset = 0) {
    const { x, z } = origin(u, offset);
    if (frame) {
      pushBay(f.recesses, x + nx * 0.04, y, z + nz * 0.04, -nz, nx, -nx, -nz, w + 0.18, h + 0.19, 0.102);
      pushBay(
        f.frames,
        x + nx * 0.105,
        y - h / 2 - 0.084,
        z + nz * 0.105,
        -nz,
        nx,
        -nx,
        -nz,
        w + 0.27,
        0.137,
        0.26,
      );
    }
    pushBay(f.glass, x + nx * 0.11, y, z + nz * 0.11, -nz, nx, -nx, -nz, w, h, 1);
  }
  function arch(u: number, y: number, r: number, t: number) {
    const p = (a: number, radius: number, dist: number) => ({
      ...origin(u + radius * Math.cos(a), dist),
      y: y + radius * Math.sin(a),
    });
    const normal = { x: nx, y: 0, z: nz };
    const steps = r > 1 ? 12 : 8;
    for (let i = 0; i < steps; i++) {
      const a = (i * Math.PI) / steps,
        b = ((i + 1) * Math.PI) / steps;
      f.doors.face([p(a, 0, 0.13), p(a, r, 0.13), p(b, r, 0.13)], normal);
      f.trim.face([p(a, r, 0.21), p(a, r + t, 0.21), p(b, r + t, 0.21), p(b, r, 0.21)], normal);
      f.trim.face([p(a, r, 0.21), p(b, r, 0.21), p(b, r, -0.02), p(a, r, -0.02)], { x: 0, y: -1, z: 0 });
      f.trim.face([p(a, r + t, 0.21), p(b, r + t, 0.21), p(b, r + t, -0.02), p(a, r + t, -0.02)], {
        x: 0,
        y: 1,
        z: 0,
      });
    }
  }
  return { panel, light, arch };
}

function secondary(f: Facade, top: number, skip: (x: number, z: number) => boolean) {
  for (const [i, a] of f.ring.entries()) {
    const b = f.ring[(i + 1) % f.ring.length];
    if (skip((a.x + b.x) / 2, (a.z + b.z) / 2)) continue;
    addOpenings(
      [a, b],
      f.datum,
      top,
      f.building.entrances,
      f.recesses,
      f.glass,
      1,
      f.datum + 0.8,
      f.frames,
      "standard",
      f.elevationAt,
    );
  }
}

function roof(f: Facade, x: number, y: number, z: number, w: number, d: number, h: number) {
  box(f.trim, x, y - 0.11, z, w + 0.89, 0.22, d + 0.89);
  addHip(f.tile, rectangle(x, z, w + 0.82, d + 0.82), y, h, 0.23);
}

// A steep slate ridge with masonry end walls and light rake trim. The
// cross gables face the lawn while the main ridge runs east–west.
function ridge(
  f: Facade,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  rise: number,
  cross = false,
) {
  const span = cross ? w : d,
    length = cross ? d : w;
  const p = (u: number, v: number, h: number) => ({
    x: x + (cross ? u : v),
    z: z + (cross ? v : u),
    y: y + h,
  });
  for (const s of [-1, 1]) {
    const v = (s * length) / 2;
    const normal = { x: cross ? 0 : s, y: 0, z: cross ? s : 0 };
    f.buff.face([p(-span / 2, v, -0.03), p(span / 2, v, -0.03), p(0, v, rise)], normal);
    for (const t of [-1, 1]) {
      const end = t * (span / 2 + 0.13);
      f.trim.face(
        [
          p(end, v * 1.001, -0.22),
          p(0, v * 1.001, rise - 0.13),
          p(0, v * 1.001, rise + 0.1),
          p(end, v * 1.001, 0.07),
        ],
        normal,
      );
    }
    const u = s * (span / 2 + 0.12);
    f.slate.face(
      [p(u, -length / 2, 0), p(u, length / 2, 0), p(0, length / 2, rise), p(0, -length / 2, rise)],
      { x: cross ? s : 0, y: 1, z: cross ? 0 : s },
    );
  }
  box(f.trim, x, y + rise, z, cross ? 0.19 : w + 0.19, 0.2, cross ? d + 0.19 : 0.19);
}

function hale(f: Facade) {
  // CU Master Plan's archival porch and the modern Flatirons view from
  // AboutBoulder. The two end wings sit one storey below the center.
  const base = f.elevationAt(-350.17, -44.59),
    eave = base + 12.41;
  addWalls(f.buff, f.ring, f.y0 - 0.8, base + 8.83);
  box(f.buff, -350.05, base + 10.46, -56.9, 30.64, 3.9, 16.05);
  ridge(f, -350.05, eave, -56.9, 30.74, 16.16, 5.72);
  for (const s of [-1, 1]) {
    const x = -350.16 + s * 11.63;
    box(f.buff, x, base + 10.38, -57.13, 7.77, 4.07, 18.15);
    ridge(f, x, eave, -57.13, 7.83, 18.28, 5.78, true);
    const end = -350.19 + s * 23.11;
    ridge(f, end, base + 8.81, -57.06, 16.06, 15.95, 4.07);
    const elevation = face(f, s > 0 ? east : west, s > 0 ? -319.18 : -381.29);
    for (const z of [-63, -60, -57, -54, -51])
      for (const y of [2.67, 6.48]) elevation.light(z, base + y, 1.22, 2.21);
    face(f, s > 0 ? east : west, end + s * 8.04).light(-57, base + 10.34, 0.69, 1.55);
    for (const side of [south, north]) {
      const front = side === south;
      const g = face(f, side, front ? -47.97 : -66.33);
      for (const t of [-1, 1]) {
        for (const y of [2.48, 6.31, 10.33]) {
          const u = x + t * 1.64;
          g.light(u, base + y, 1.33, 2.24);
          if (y > 9) g.arch(u, base + y + 1.1, 0.66, 0.22);
          else g.panel(f.trim, u, base + y + 1.24, 1.77, 0.24);
        }
        g.light(x + t * 0.75, base + 14.08, 1.04, 1.55);
        g.arch(x + t * 0.75, base + 14.84, 0.52, 0.16);
      }
      const wing = face(f, side, front ? (s > 0 ? -49.43 : -49.04) : s > 0 ? -65.04 : -64.73);
      for (let j = -2; j <= 2; j++)
        for (const y of [2.53, 6.39]) {
          wing.light(end + j * 2.74, base + y, 1.43, 2.44);
          wing.panel(f.trim, end + j * 2.74, base + y + 1.35, 1.87, 0.25);
        }
      for (const h of [1.04, 4.67, 8.41]) {
        wing.panel(f.trim, end, base + h, 15.61, 0.22);
        g.panel(f.trim, x, base + h, 7.81, 0.17);
      }
      for (const y of [2.45, 6.37, 10.36]) {
        const plane = front ? (s > 0 ? -48.6 : -48.7) : s > 0 ? -64.69 : -64.31;
        const inner = face(f, side, y < 9 ? plane : front ? -48.86 : -64.95);
        for (const t of [-1, 1]) inner.light(-350.16 + s * 5.56 + t * 0.87, base + y, 1.16, 2.26);
      }
    }
  }
  // Deep centered entry, paired tower windows and corner shafts.
  for (const side of [south, north]) {
    const front = side === south;
    const x = front ? -350.17 : -350.38,
      z = front ? -44.56 : -70.45;
    const g = face(f, side, z);
    const top = base + 15.36;
    const width = front ? 4.77 : 6.61;
    const center = z + (front ? -3.3 : 3.3);
    box(f.buff, x, (top + base + 8.62) / 2, center, width, top - base - 8.62, 6.58);
    addPyramid(f.slate, rectangle(x, center, width + 0.28, 6.84), top, 5.75, 0.12);
    box(f.trim, x, top + 5.75, center, 0.08, 1.15, 0.08);
    g.arch(x, f.elevationAt(x, z) + 3.37, 1.22, 0.37);
    for (const t of [-1, 1]) {
      g.panel(f.trim, x + t * (width / 2 - 0.19), (top + f.y0 - 0.2) / 2, 0.29, top - f.y0 + 0.2, 0.07, 0.25);
      for (let y = base + 6.54; y < top - 1; y += 3.49) {
        g.light(x + t * 0.77, y, 0.99, 1.93);
        g.arch(x + t * 0.77, y + 0.96, 0.49, 0.14);
      }
    }
    for (const y of [base + 4.94, base + 8.34, top - 0.12])
      g.panel(f.trim, x, y, width + 0.12, 0.19, 0.072, 0.29);
    if (!front) {
      // North-facing tower carries twin lancet groups in light masonry.
      for (const t of [-1, 1]) {
        const u = x + t * 2.24;
        g.panel(f.trim, u, base + 13.21, 1.28, 4.17, 0.036, 0.14);
        g.light(u, base + 13.44, 0.86, 1.88, false, 0.017);
        g.arch(u, base + 14.37, 0.43, 0.13);
      }
    }
  }
}

function henderson(f: Facade) {
  // The south front of Henderson has a continuous run of tall steel
  // glazing over buff panels, interrupted by the blockwork door surround.
  const base = f.elevationAt(-163.04, 205.19),
    eave = base + 10.87;
  addWalls(f.walls, f.ring, f.y0 - 0.8, eave);
  roof(f, -163.62, eave, 197.41, 46.95, 15.77, 2.28);
  const front = face(f, south, 205.24);
  for (let i = -4; i <= 4; i++) {
    const x = -163.04 + i * 3.47;
    const sill = i ? base + 3.51 : base + 4.16;
    const h = base + 9.48 - sill;
    front.panel(f.trim, x, base + 9.68, 2.36, 0.38, 0.06, 0.26);
    for (const t of [-1, 1]) {
      front.light(x + t * 0.52, sill + h * 0.5, 0.99, h, false, 0.045);
      front.panel(f.trim, x + t * 1.105, base + 5.62, 0.105, 8.28, 0.082, 0.17);
    }
    for (let j = 1; j < 6; j++) front.panel(f.doors, x, sill + (j * h) / 6, 2.07, 0.049, 0.184, 0.047);
    if (i) {
      front.panel(f.rose, x, base + 2.49, 2.12, 1.94, 0.041, 0.14);
      front.panel(f.trim, x, base + 1.45, 2.34, 0.15, 0.068, 0.17);
    }
  }
  for (const side of [-1, 1]) {
    const cx = -163.04 + side * 1.33;
    for (let j = 0; j < 9; j++)
      front.panel(f.trim, cx, base + 0.17 + j * 0.369, j % 2 ? 0.51 : 0.64, 0.334, 0.094, 0.219);
    front.panel(f.trim, -163.04 + side * 1.88, base + 9.69, 0.61, 0.91, 0.08, 0.3);
    front.panel(f.rose, -163.04 + side * 1.88, base + 9.69, 0.31, 0.63, 0.25, 0.08);
    const x = side > 0 ? -144.55 : -182.13,
      z = side > 0 ? 210.11 : 209.82;
    const wing = face(f, south, z);
    box(f.walls, x, eave + 1.05, z - 6.29, 5.77, 2.48, 12.53);
    roof(f, x, eave + 2.31, z - 6.29, 5.84, 12.53, 0.97);
    for (const t of [-1, 1]) {
      wing.light(x + t * 0.61, eave + 1.05, 0.87, 1.47);
      wing.arch(x + t * 0.61, eave + 1.77, 0.43, 0.136);
      for (const y of [2.27, 5.78, 9]) wing.light(x + t * 1.13, base + y, 1.16, 1.97);
    }
    const tx = x + side * 2.01;
    box(f.walls, tx, eave + 2.37, z - 1.11, 1.79, 5.07, 1.93);
    box(f.trim, tx, eave + 4.91, z - 1.11, 2.03, 0.16, 2.14);
    addPyramid(f.tile, rectangle(tx, z - 1.11, 1.95, 2.06), eave + 5, 0.49, 0.07);
    wing.panel(f.doors, tx, eave + 4.27, 0.81, 0.86, -0.08, 0.16);
  }
  front.panel(f.trim, -163.04, base + 3.51, 3.3, 0.25, 0.051, 0.186);
  secondary(f, eave - 0.35, (_, z) => z > 204.9);
}

function cristol(f: Facade) {
  // Separate west, connector and teaching roofs instead of spanning
  // Cristol's deep re-entrant corners with one roof fan.
  const base = f.elevationAt(-79.96, 108.41),
    eave = base + 12.33;
  addWalls(f.walls, f.ring, f.y0 - 1, eave);
  roof(f, -61.01, eave, 114.75, 82.98, 13.69, 2.61);
  roof(f, -67.38, eave, 120.22, 35.25, 16.48, 2.98);
  roof(f, -6.19, eave, 115.55, 27.13, 27.05, 2.91);
  roof(f, -22.54, eave, 141.89, 38.11, 22.41, 3.36);
  box(f.trim, -10.69, eave - 0.14, 129.92, 18.86, 0.25, 2.66);
  roof(f, -19.33, eave, 158.97, 31.09, 16.08, 2.58);
  roof(f, -8.46, eave, 100.33, 10.19, 5.86, 0.97);
  roof(f, 2.57, eave, 102.83, 12.12, 7.56, 1.36);
  roof(f, -29.59, eave, 167.75, 11.11, 5.84, 0.9);
  const entry = face(f, north, 108.34);
  for (const s of [-1, 1]) {
    entry.panel(f.trim, -79.96 + s * 1.51, base + 4.77, 0.31, 9.54, 0.073, 0.25);
    entry.light(-79.96 + s * 0.61, base + 6.59, 1.16, 5.71);
    const x = -67.35 + s * 12.06;
    box(f.walls, x, eave + 2.69, 117.47, 2.47, 5.89, 3.36);
    box(f.trim, x, eave + 5.51, 117.47, 2.77, 0.27, 3.72);
    for (let i = -1; i <= 1; i++) box(f.doors, x + i * 0.61, eave + 4.63, 115.76, 0.42, 1.14, 0.16);
    addPyramid(f.tile, rectangle(x, 117.47, 2.65, 3.71), eave + 5.62, 0.68, 0.11);
  }
  entry.panel(f.trim, -79.96, base + 9.71, 3.74, 0.37, 0.065, 0.29);
  for (const y of [3.67, 6.61, 9.42]) entry.panel(f.doors, -79.96, base + y, 2.63, 0.14, 0.18, 0.08);
  // The Fountain Court photo shows five west-facing panels, a tapered
  // skylight and a square belfry at the south end of the composition.
  const gallery = face(f, west, -41.47);
  for (let i = 0; i < 5; i++) {
    const z = 132.68 + i * 2.81;
    gallery.panel(f.rose, z, base + 2.86, 1.81, 5.91, 0.035, 0.14);
    gallery.light(z, base + 6.79, 1.65, 2.23);
    gallery.light(z, base + 10.21, 1.65, 2.09);
    for (const s of [-1, 1]) gallery.panel(f.trim, z + s * 0.96, base + 4.06, 0.134, 8.29);
  }
  // The high tile pitch faces the plaza. Bridge the step down to
  // the long windows on the south return beyond the tower.
  addBox(
    f.tile,
    { x: -42.05, y: eave, z: 130.59 },
    { x: 4.12, y: 3.37, z: 0 },
    { x: 0, y: 0.12, z: 0 },
    { x: 0, y: 0, z: 16.33 },
  );
  box(f.trim, -37.91, eave + 3.48, 138.75, 0.37, 0.4, 16.47);
  for (const u of [155.83, 163.89, 167.48]) {
    const wing = face(f, west, u < 159 ? -35.14 : u < 165 ? -35.08 : -35.04);
    wing.light(u, base + 5.11, 1.98, 8.17);
    for (const t of [-1, 1]) wing.panel(f.trim, u + t * 1.06, base + 5.11, 0.16, 8.47);
    wing.panel(f.trim, u, base + 9.31, 2.31, 0.22);
    wing.panel(f.trim, u, base + 5.11, 0.063, 8.16, 0.141, 0.058);
  }
  face(f, west, -35.11).light(159.79, base + 6.42, 1.91, 5.56);
  const x = -38.34,
    z = 150.04,
    w = 6.18;
  box(f.walls, x, base + 9.52, z, w, 19.12, w);
  for (const y of [4.1, 7.57, 11.61, 15.56, 18.73])
    box(f.trim, x, base + y, z, w + 0.31, y > 15 ? 0.34 : 0.145, w + 0.31);
  for (const side of [south, west, east, north]) {
    const horizontal = side === south || side === north;
    const center = horizontal ? x : z;
    const wall = face(f, side, (horizontal ? z : x) + (side === north || side === west ? -1 : 1) * w * 0.5);
    for (const s of [-1, 1]) {
      wall.panel(f.trim, center + s * 0.48, base + 10.89, 0.098, 10.32);
      wall.panel(f.trim, center + s * 1.45, base + 2.86, 0.147, 5.9);
    }
    wall.panel(f.rose, center, base + 2.84, 2.76, 5.81);
    wall.panel(f.rose, center, base + 10.89, 0.86, 10.3, 0.04, 0.115);
    for (const y of [5.1, 8.22, 12.25, 15.46]) wall.light(center, base + y, 0.74, 0.78, false, 0.115);
    for (let i = -1; i <= 1; i++) wall.light(center + i * 1.76, base + 17.07, 1.19, 1.95);
  }
  box(f.trim, x, base + 19.07, z, 6.71, 0.27, 6.71);
  addPyramid(f.doors, rectangle(x, z, 4.08, 4.08), base + 19.21, 1.94, 0.06);
  secondary(
    f,
    eave - 0.41,
    (x, z) => (x < -41 && z > 130 && z < 153) || (x < -34.9 && z > 150) || (z < 110 && Math.abs(x + 80) < 4),
  );
}

function ramaley(f: Facade) {
  // CU Events' oblique photo shows concrete structural bands, narrow
  // paired windows, a strip clerestory and deep stacks between tile roofs.
  const base = f.elevationAt(94.89, -2.58),
    eave = base + 12.95;
  addWalls(f.rose, f.ring, f.y0 - 0.7, eave);
  for (const [x, z, w, d] of [
    [71.1, -63.6, 25.91, 21.61],
    [73.61, -59.18, 42.45, 12.81],
    [104.49, -54.88, 19.41, 25.73],
    [99.71, -37.12, 12.17, 10.25],
    [101.95, -26.78, 16.87, 11.73],
    [102.76, -1.96, 15.59, 40.03],
    [102.04, 22.8, 16.97, 11.46],
    [117.41, -2.31, 14.35, 16.24],
  ]) {
    roof(f, x, eave, z, w, d, 2.47);
  }
  for (const [x, z, w, d, h] of [
    [102, -26.62, 16.83, 7.39, 16.84],
    [102.05, 22.75, 16.91, 6.1, 15.45],
    [121.86, -2.14, 7.33, 5.67, 15.74],
    [71.06, -68.13, 6.73, 12.51, 16.16],
  ]) {
    box(f.walls, x, base + h - 0.5 * (h - 9), z, w, h - 9, d);
    for (const y of [10.91, h - 0.52])
      box(f.trim, x, base + y, z, w + 0.13, y === 10.91 ? 0.35 : 1.09, d + 0.13);
    box(f.slate, x, base + h + 0.04, z, w + 0.25, 0.19, d + 0.25);
    for (let j = -1; j <= 1; j++) {
      box(f.slate, x + j * 1.74, base + h + 0.4, z, 0.89, 0.78, 0.82);
      box(f.trim, x + j * 1.74, base + h + 0.85, z, 1.04, 0.15, 0.99);
    }
  }
  const entry = face(f, west, 94.81);
  for (const h of [3.34, 6.77, 10.23]) entry.panel(f.trim, -2.13, base + h, 38.97, 0.37);
  for (let j = -6; j <= 6; j++) {
    const z = -2.1 + j * 2.97;
    entry.light(z, base + 11.65, 2.62, 1.24);
    if (j !== 0)
      for (const h of [1.79, 5.03, 8.5]) {
        const width = j % 2 === 0 ? 1.04 : 0.6;
        entry.light(z, base + h, width, 2.53);
      }
    if (j % 2 === 0) entry.panel(f.trim, z + 1.41, base + 5.07, 0.26, 10.52, 0.103, 0.244);
  }
  entry.light(-2.32, base + 6.76, 2.01, 6.28);
  entry.panel(f.trim, -2.58, base + 3.35, 3.53, 0.26, 0.034, 0.16);
  for (const side of [east, west]) {
    for (const z of [-26.62, 22.75]) {
      const end = face(f, side, side === west ? 93.54 : z < 0 ? 110.42 : 110.52);
      for (const h of [3.51, 6.78, 10.91]) end.panel(f.trim, z, base + h, 5.91, 0.27);
      // Center the uprights between side windows on the unequal returns.
      const posts =
        z < 0
          ? side === east
            ? [-30.21, -24.38]
            : [-30.25, -23.18]
          : side === east
            ? [20.62, 25.66]
            : [19.84, 26.11];
      for (const u of posts) end.panel(f.trim, u, base + 7.3, 0.33, 14.92);
    }
  }
  secondary(f, eave - 0.47, (x, z) => x > 94.78 && x < 95 && z > -21.73 && z < 17.51);
}
