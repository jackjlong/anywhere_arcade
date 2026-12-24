import { addWalls, elevation, roof, addBox, addDoors, type Bucket, type Facade } from "./facade.ts";

// Use the mapped shell shared by the map and walker. The short service
// connection between JILA and Duane sits on an internal party wall.
export function labs(f: Facade): boolean {
  switch (f.building.name) {
    case "Benson Earth Sciences":
      benson(f);
      break;
    case "Gold Biosciences Building":
      gold(f);
      break;
    case "Muenzinger Psychology":
      muenzinger(f);
      break;
    case "Porter Biosciences":
      porter(f);
      break;
    case "Joint Institute for Lab Astrophysics":
      jila(f);
      break;
    default:
      return false;
  }
  addDoors(
    f.doors,
    f.ring,
    f.datum,
    f.building.entrances.filter((e) => e.kind !== "service"),
    f.trim,
    f.glass,
    f.elevationAt,
  );
  return true;
}

function block(b: Bucket, x: number, z: number, y: number, w: number, d: number, h: number) {
  addBox(
    b,
    { x: x - w / 2, y, z: z - d / 2 },
    { x: w, y: 0, z: 0 },
    { x: 0, y: h, z: 0 },
    { x: 0, y: 0, z: d },
  );
}

// Set out each run along its actual OSM slope. The grade can change by
// more than a full floor from one end of the science block to the other.
function windows(f: Facade, base: number, stories: number, skip: (x: number, z: number) => boolean) {
  for (const [i, a] of f.ring.entries()) {
    const b = f.ring[(i + 1) % f.ring.length];
    const x = (a.x + b.x) / 2,
      z = (a.z + b.z) / 2;
    const dx = b.x - a.x,
      dz = b.z - a.z,
      len = Math.hypot(dx, dz);
    if (len < 4.1 || skip(x, z)) continue;
    const g = elevation(f, x, z, base, dx / len, dz / len);
    const n = Math.max(1, Math.round((len - 1.35) / 3.5));
    for (let j = 0; j < n; j++) {
      const u = (len - 1.35) * ((j + 0.5) / n - 0.5),
        p = g.point(u, 0, 0);
      const near = f.building.entrances.some((e) => Math.hypot(p.x - e.x, p.z - e.z) < 2.15);
      const floor = f.elevationAt(p.x, p.z) - base;
      for (let k = 0; k < stories; k++) {
        const sill = 0.99 + 3.52 * k;
        if (sill >= floor + (near ? 3.53 : 0.2)) g.light(u, sill, 1.35, 1.88);
      }
    }
  }
}

// Segmental fanlight above the atrium glazing.
function fan(f: Facade, g: ReturnType<typeof elevation>, sill: number, r: number, rise: number) {
  const normal = g.point(0, 0, 1),
    origin = g.point(0, 0, 0);
  const out = { x: normal.x - origin.x, y: 0, z: normal.z - origin.z };
  const p = (i: number, w: number, d: number) =>
    g.point((r + w) * Math.cos((Math.PI * i) / 16), sill + (rise + w) * Math.sin((Math.PI * i) / 16), d);
  for (let i = 0; i < 16; i++) {
    f.doors.face([g.point(0, sill, 0.115), p(i, 0, 0.115), p(i + 1, 0, 0.115)], out);
    f.trim.face([p(i, 0, 0.215), p(i, 0.24, 0.215), p(i + 1, 0.24, 0.215), p(i + 1, 0, 0.215)], out);
    f.trim.face([p(i, 0, 0.215), p(i + 1, 0, 0.215), p(i + 1, 0, 0.04), p(i, 0, 0.04)], {
      x: 0,
      y: -1,
      z: 0,
    });
    if (rise > 2) {
      const at = (j: number, radius: number) =>
        g.point(radius * Math.cos((Math.PI * j) / 16), sill + radius * Math.sin((Math.PI * j) / 16), 0.151);
      f.trim.face([at(i, 1.61), at(i, 1.67), at(i + 1, 1.67), at(i + 1, 1.61)], out);
    }
    if (i && i % 4 === 0)
      f.trim.face([g.point(0, sill, 0.132), p(i - 0.062, 0, 0.132), p(i + 0.062, 0, 0.132)], out);
  }
}

// Stone globes before the north entrance. Keep the pedestal extents
// aligned with the 1.2 m collision squares in campus.ts.
function globe(f: Facade, x: number) {
  const z = 60.8,
    y = f.elevationAt(x, z);
  block(f.walls, x, z, y - 0.34, 1.14, 1.14, 1.05);
  for (const [i, w] of [1.2, 0.94, 0.7, 0.53].entries()) block(f.trim, x, z, y + 0.71 + i * 0.13, w, w, 0.13);
  const at = (i: number, j: number) => {
    const a = (i * Math.PI) / 7 - Math.PI / 2,
      b = (j * Math.PI) / 7;
    return {
      x: x + 0.58 * Math.cos(a) * Math.cos(b),
      y: y + 1.78 + 0.58 * Math.sin(a),
      z: z + 0.58 * Math.cos(a) * Math.sin(b),
    };
  };
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 14; j++) {
      const p = at(i, j),
        q = at(i + 1, j),
        s = at(i, j + 1),
        t = at(i + 1, j + 1);
      f.slate.face(i === 0 ? [p, q, t] : i === 6 ? [p, q, s] : [p, q, t, s], {
        x: p.x - x,
        y: p.y - y - 1.78,
        z: p.z - z,
      });
    }
}

function benson(f: Facade) {
  const base = f.elevationAt(441.05, 91.79),
    top = base + 14.5;
  addWalls(f.walls, f.ring, f.y0 - 0.85, top);
  roof(f, 415.37, 79.53, 43.92, 30.19, top, 3.29);
  roof(f, 451.93, 79.7, 14.16, 30.29, top + 0.03, 2.51);
  block(f.trim, 441.06, 78.17, top - 0.12, 7.75, 27.41, 0.29);
  block(f.slate, 441.06, 78.17, top + 0.17, 5.25, 26.36, 0.21);
  for (const side of [-1, 1]) {
    const cx = side < 0 ? 441.05 : 440.78,
      cz = side < 0 ? 91.79 : 64.6;
    const y = f.elevationAt(cx, cz),
      g = elevation(f, cx, cz, y, side, 0);
    g.course(f.trim, 0, -0.19, 0.052, 7.49, 11.71, 0.12);
    for (const s of [-1, 1]) {
      g.light(s * 2.16, 0.18, 1.35, 3.12);
      g.light(s * 1.45, 3.44, 2.84, 4.46);
      g.course(f.trim, s * 3.01, -0.22, 0.214, 0.27, 8.15, 0.24);
    }
    fan(f, g, 7.91, 2.88, 2.86);
    g.course(f.trim, 0, 7.894, 0.152, 5.88, 0.066, 0.09);
    g.course(f.trim, 0, 11.45, 0.238, 7.65, 0.21, 0.27);
    for (let i = -2; i <= 2; i++) g.light(i * 1.36, 11.89, 1.11, 1.78);
  }
  // Projecting upper bays and the shallow tiled belt over the ground floor.
  const northeast = elevation(f, 451.92, 64.6, base, 1, 0);
  for (const h of [0.93, 4.45, 7.97, 11.49])
    for (const u of [-4.84, -1.61, 1.61, 4.84]) northeast.light(u, h, 1.52, 2.03);
  const east = elevation(f, 455.74, 77.54, base, 0, 1);
  for (const h of [4.23, 7.75, 11.27]) {
    east.light(0, h, 3.42, 2.61);
    for (const s of [-1, 1]) east.course(f.trim, s * 1.92, h - 0.43, 0.19, 0.28, 3.52, 0.22);
  }
  const north = elevation(f, 415.41, 64.592, base, 1, 0);
  north.course(f.trim, 0, 3.56, 0.23, 43.69, 0.32, 0.32);
  north.course(f.tile, 0, 3.88, 0.245, 43.69, 0.14, 0.4);
  for (let i = -6; i <= 6; i++) north.light(i * 3.2, 0.91, 1.51, 2.19);
  for (let j = -1; j <= 1; j++) {
    const c = j * 14.35;
    north.course(f.walls, c, 4, 0.14, 7.24, 10.53, 0.24);
    north.course(f.trim, c, 14.51, 0.23, 7.43, 0.22, 0.34);
    for (const sign of [-1, 1]) {
      for (const h of [4.63, 8.13, 11.65]) north.light(c + sign * 1.71, h, 1.49, 1.98, 0.13);
      if (j !== sign) for (const h of [4.63, 8.13]) north.light(c + sign * 5.51, h, 1.38, 1.98);
    }
  }
  for (const x of [436.2, 445.4]) globe(f, x);
  windows(f, base, 4, (x, z) => (z < 64.63 && x < 451) || (x > 437.32 && x < 444.91 && z > 91.7));
}

// Gold faces the bronze buffalo. Small, evenly punched windows below
// a row of eleven larger bays and a pale gabled northern stair tower.
function gold(f: Facade) {
  const y = f.elevationAt(235.37, -2.25),
    top = y + 19.47;
  addWalls(f.rose, f.ring, y - 1, top);
  roof(f, 223.39, 6.76, 24.42, 49.71, top, 2.05);
  for (let j = -2; j <= 2; j++) {
    block(f.trim, 226.71, 6.76 + j * 8.21, top, 10.43, 6.52, 2.23);
    roof(f, 226.71, 6.76 + j * 8.21, 10.42, 6.51, top + 2.23, 0.82);
  }
  const east = elevation(f, 235.414, 6.76, y, 0.005, Math.sqrt(1 - 0.005 ** 2));
  east.course(f.trim, 0, -0.24, 0.061, 49.42, 4.42, 0.16);
  east.course(f.trim, 0, 14.44, 0.111, 49.4, 0.18, 0.18);
  east.course(f.trim, 0, 17.85, 0.154, 49.44, 1.29, 0.22);
  for (let j = -6; j <= 6; j++) {
    const u = j * 3.55;
    for (const h of [4.96, 8.48, 12]) east.light(u, h, 1.17, 1.86);
    if (j !== -4 && j !== -5) east.light(u, 0.82, 1.3, 2.32);
    if (Math.abs(j) < 6) east.light(u, 14.67, 2.73, 2.97);
    else east.light(u, 15.08, 1.14, 1.37);
    if (j === 6) continue;
    east.course(f.trim, u + 1.775, 14.53, 0.186, 0.76, 3.38, 0.24);
    east.course(f.trim, u + 1.775, 18.64, 0.219, 0.78, 0.68, 0.28);
  }
  // The recessed opening in CU's photograph has no mapped entrance.
  east.course(f.doors, -15.975, -0.32, 0.12, 5.13, 3.3, 0.16);
  for (const s of [-1, 1]) east.course(f.trim, -15.975 + s * 2.63, -0.28, 0.194, 0.24, 3.39, 0.22);
  const arch = elevation(f, 235.337, -9.215, y, 0, 1);
  fan(f, arch, 2.98, 2.53, 0.56);
  const end = elevation(f, 235.968, -23.44, y, 0, 1);
  end.course(f.trim, 0, -0.1, 0.072, 10.74, 19.64, 0.14);
  for (const h of [0.87, 4.95, 8.47, 11.99]) for (const s of [-1, 1]) end.light(2.73 * s, h, 1.84, 1.96);
  for (let j = -1; j <= 1; j++) end.light(j * 2.76, 14.91, 2.35, 2.66);
  block(f.trim, 223.64, -23.43, top - 0.14, 24.9, 10.93, 0.22);
  for (const [x, n] of [
    [236, 1],
    [211.19, -1],
  ]) {
    const at = elevation(f, x, -23.43, top, 0, n);
    f.trim.face([at.point(-5.48, 0, 0.014), at.point(0, 1.98, 0.014), at.point(5.48, 0, 0.014)], {
      x: n,
      y: 0,
      z: 0,
    });
  }
  for (const s of [-1, 1])
    addBox(
      f.tile,
      { x: 210.6, y: top + 1.99, z: -23.43 },
      { x: 25.94, y: 0, z: 0 },
      { x: 0, y: 0.15, z: 0 },
      { x: 0, y: -2.12, z: s * 5.87 },
    );
  const south = elevation(f, 227.77, 31.55, y, -1, 0.005);
  for (const h of [4.42, 7.96, 11.48, 15]) south.course(f.trim, 0, h, 0.135, 15.46, 0.57, 0.183);
  for (let j = -2; j <= 2; j++) {
    for (const h of [0.97, 5.54, 9.06, 12.58]) south.light(j * 2.77, h, 1.24, 1.63);
    south.light(j * 2.77, 15.8, 2.23, 2.84);
  }
  windows(f, y, 5, (x, z) => x > 235 || z > 31 || (x < 211.6 && (z < -18 || z > 16.7)));
}

// The oblique CU photograph looks over the south wings into the
// courtyard. Give the rear block its own long pitched roof and shorter
// return, keeping the interior courtyard completely open overhead.
function porter(f: Facade) {
  const y = f.elevationAt(178, -36.55),
    top = y + 15.46;
  addWalls(f.walls, f.ring, f.y0 - 1, top);
  roof(f, 140.28, -29.97, 43.53, 19.69, top, 2.7);
  roof(f, 186.45, -28.59, 49.73, 16.41, top + 0.04, 2.43);
  roof(f, 191.75, -21.41, 39.08, 6.91, top, 1.53);
  block(f.trim, 214.29, -30.21, top - 0.18, 7.1, 3.26, 0.29);
  for (const cx of [122.51, 159.13, 208.97]) {
    const z = cx < 162 ? -35.42 : -32.65;
    block(f.rose, cx, z, top - 2.46, 3.28, 6.72, 5.56);
    block(f.trim, cx, z, top + 3.1, 3.45, 6.88, 0.23);
    for (const s of [-1, 1]) block(f.slate, cx + s * 0.67, z, top + 3.33, 0.59, 1.2, 0.78);
  }
  const front = elevation(f, 140.48, -39.526, y, 1, -0.004);
  for (let j = -5; j <= 5; j++) {
    for (const h of [1.03, 4.57, 8.11, 11.65]) {
      const u = j * 3.55,
        p = front.point(u, 0, 0);
      if (f.elevationAt(p.x, p.z) > y + h - 0.3) continue;
      for (const s of [-1, 1]) front.light(u + s * 0.61, h, 0.94, 2.23);
    }
  }
  for (const h of [3.84, 10.91, 14.83]) front.course(f.trim, 0, h, 0.19, 42.77, 0.31, 0.22);
  windows(f, y, 4, (x, z) => z < -39 || (x > 211 && z > -31.5) || (x > 134 && x < 142.3 && z > -21));
}

// The south blocks of Muenzinger have different setback lines. Each
// has a concrete frame, long upper clerestory and broad sloping tile.
function muenzinger(f: Facade) {
  const y = f.elevationAt(164.87, 30.57),
    top = y + 16.78;
  addWalls(f.rose, f.ring, f.y0 - 0.8, top);
  roof(f, 139.26, -1.85, 19.59, 29.78, top, 2.27);
  roof(f, 138.46, -17.16, 7.62, 6.95, top + 0.04, 1.19);
  roof(f, 138.1, 15.29, 12.62, 5.04, top + 0.06, 0.89);
  for (const [cx, z, w, d] of [
    [140.08, 34.055, 36.23, 17.71],
    [188.18, 30.494, 40.14, 17.52],
  ]) {
    block(f.slate, cx, z - d / 2, top - 0.15, w, d, 0.22);
    const g = elevation(f, cx, z, y, -1, 0.004);
    addBox(
      f.tile,
      { x: cx - w / 2 - 0.14, y: top - 0.12, z: z + 0.53 },
      { x: w + 0.28, y: 0, z: -0.004 * w },
      { x: 0, y: 0.17, z: 0 },
      { x: 0, y: 2.93, z: -5.93 },
    );
    block(f.trim, cx, z - 7.33, top, w - 0.43, 4.19, 2.64);
    g.course(f.doors, 0, 18.08, -5.12, w - 1.11, 0.69, 0.34);
    g.course(f.trim, 0, 18.81, -5.08, w - 0.63, 0.22, 0.21);
    for (const h of [3.68, 7.19, 10.7, 14.21, 16.42]) g.course(f.trim, 0, h, 0.163, w, 0.36, 0.23);
    const pitch = w / 5;
    for (let j = -2; j <= 2; j++) {
      const c = j * pitch;
      const p = g.point(c, 0, 0);
      if (y + 1.08 > f.elevationAt(p.x, p.z) + 0.28) g.light(c, 1.08, 2.54, 2.14);
      g.course(f.trim, c, 5.17, 0.063, pitch - 0.49, 0.91, 0.14);
      for (const s of [-1, 1]) {
        g.light(c + s * pitch * 0.24, 11.4, pitch * 0.45, 2.39);
        g.light(c + s * pitch * 0.24, 14.84, pitch * 0.45, 1.23);
        for (const h of [4.43, 7.97]) g.light(c + s * pitch * 0.325, h, 1.08, 2.17);
      }
      g.light(c, 7.97, 1.28, 2.17);
    }
    for (let j = 0; j <= 5; j++) g.course(f.trim, (j - 2.5) * pitch, -2.4, 0.217, 0.32, 18.88, 0.26);
  }
  for (const [x, z, w, d] of [
    [120.2, 27.43, 3.33, 15.28],
    [159.84, 25.87, 3.74, 17.91],
    [164.87, 23.68, 6.63, 13.78],
    [209.79, 24.15, 3.21, 14.91],
  ]) {
    block(f.trim, x, z, top - 0.06, w, d, 3.29);
    block(f.slate, x, z, top + 3.23, w + 0.14, d + 0.11, 0.19);
    const g = elevation(f, x, z + d / 2, y, -1, 0);
    for (const s of [-1, 1]) g.course(f.trim, s * (w / 2 - 0.17), -2.5, 0.142, 0.36, 19.38, 0.22);
    if (x === 164.87) {
      for (const h of [4.24, 7.74, 11.24, 14.74]) g.light(0, h, 4.4, 2.49);
      for (const s of [-1, 1]) g.light(2.05 * s, 0.37, 1.13, 2.66);
    }
  }
  windows(f, y, 4, (x, z) => z > 30.31 || (z < -20 && x > 134 && x < 143) || x > 211.29);
}

// The square east tower anchors the low north connector. At the X-wing
// a tiered loggia wraps toward the tall west-facing stair beside Imig.
function jila(f: Facade) {
  const y = f.elevationAt(184.95, 221.73),
    top = y + 14.42;
  // Sink the upper balcony into the west wall so its railing and piers
  // still stay on the original solid perimeter of the ground floor.
  const inset = f.ring.map((p) => (p.x < 172 ? { x: p.x + 1.35, z: p.z } : p));
  // The OSM ring includes the tower. Keep the low-wing walls, and let the
  // photographed east, north and south colonnade sit under a free shaft.
  const wing = inset.filter((p) => !(p.x > 197.4 && p.z < 148));
  addWalls(f.walls, wing, f.y0 - 0.72, top);
  roof(f, 187, 123.9, 15.98, 74.32, top, 2.38);
  roof(f, 187.64, 162.72, 14.19, 4.51, top + 0.01, 0.69);
  block(f.trim, 196.42, 138.24, top - 0.22, 3.18, 9.16, 0.29);
  const towerBase = f.elevationAt(206.1, 138.79);
  const floorH = 3.25;
  const tower = towerBase + floorH * 10;
  const soffit = towerBase + floorH;
  // No photo shows a west colonnade. Close that ground-floor face where the
  // low wing meets the shaft, and leave the photographed faces open.
  block(f.walls, 197.47, 138.79, towerBase - 0.72, 0.55, 17.3, floorH + 0.72);
  block(f.doors, 206.1, 138.79, towerBase - 0.18, 12.4, 12.4, floorH);
  const bayPitch = 17.26 / 5;
  const col = 0.62;
  for (let k = 0; k <= 5; k++) {
    const u = (k - 2.5) * bayPitch;
    block(f.trim, 214.73, 138.79 + u, towerBase - 0.12, col, col, floorH + 0.12);
    if (k > 0 && k < 5) {
      block(f.trim, 206.1 + u, 130.14, towerBase - 0.12, col, col, floorH + 0.12);
      block(f.trim, 206.1 + u, 147.44, towerBase - 0.12, col, col, floorH + 0.12);
    }
  }
  block(f.trim, 197.47, 130.14, towerBase - 0.12, col, col, floorH + 0.12);
  block(f.trim, 197.47, 147.44, towerBase - 0.12, col, col, floorH + 0.12);
  block(f.trim, 206.1, 138.79, soffit - 0.2, 17.56, 17.58, 0.24);
  block(f.walls, 206.1, 138.79, soffit - 0.08, 17.26, 17.3, tower - soffit + 0.08);
  block(f.trim, 206.1, 138.79, tower - 0.34, 17.76, 17.78, 0.42);
  // Red clay tile hipped roof rising to the concrete penthouse, matching Gamow.
  const eaveHalf = 9.08;
  const pentW = 10.14;
  const pentD = 9.43;
  const hipTop = tower + 2.7;
  for (let i = 0; i < 4; i++) {
    const corners = [
      [-eaveHalf, -eaveHalf, -pentW / 2, -pentD / 2],
      [eaveHalf, -eaveHalf, pentW / 2, -pentD / 2],
      [eaveHalf, eaveHalf, pentW / 2, pentD / 2],
      [-eaveHalf, eaveHalf, -pentW / 2, pentD / 2],
    ];
    const [ax0, az0, bx0, bz0] = corners[i];
    const [ax1, az1, bx1, bz1] = corners[(i + 1) % 4];
    const nx = -(az1 - az0);
    const nz = ax1 - ax0;
    f.tile.face(
      [
        { x: 206.1 + ax0, y: tower, z: 138.79 + az0 },
        { x: 206.1 + ax1, y: tower, z: 138.79 + az1 },
        { x: 206.1 + bx1, y: hipTop, z: 138.79 + bz1 },
        { x: 206.1 + bx0, y: hipTop, z: 138.79 + bz0 },
      ],
      { x: nx, y: Math.hypot(nx, nz), z: nz },
    );
  }
  block(f.trim, 206.1, 138.79, hipTop - 0.3, pentW, pentD, 2.25);
  block(f.slate, 206.1, 138.79, hipTop + 1.95, pentW + 0.16, pentD + 0.16, 0.16);
  // Precast concrete grid above the colonnade. The west face stays closed
  // through the low-wing roof, then picks up the same bay rhythm.
  for (const s of [-1, 1]) {
    for (const g of [
      elevation(f, 206.1, 138.79 - s * 8.65, towerBase, s, 0),
      elevation(f, 206.1 + s * 8.63, 138.79, towerBase, 0, s),
    ]) {
      const west = g.point(0, 0, 0).x < 198;
      for (let k = 0; k <= 5; k++) {
        // Middle west piers start at the low-wing roof. End piers follow the
        // exposed OSM returns down to the soffit.
        const pilasterStart = west && k > 0 && k < 5 ? top - towerBase : floorH;
        g.course(f.trim, (k - 2.5) * bayPitch, pilasterStart, 0.16, 0.24, floorH * 10 - pilasterStart, 0.2);
      }
      for (let floor = 0; floor < 10; floor++) {
        const h = floor * floorH;
        if (floor === 0) continue;
        if (!west || h >= top - towerBase - 0.2) g.course(f.trim, 0, h, 0.16, 17.56, 0.22, 0.2);
        const strip = floor === 9;
        for (let k = 0; k < 5; k++) {
          // OSM leaves the north and south west returns outside the low wing.
          if (west && floor < 5 && k !== 0 && k !== 4) continue;
          const u = (k - 2) * bayPitch;
          const p = g.point(u, 0, 0);
          const sill = h + (strip ? 0.72 : 0.88);
          if (towerBase + sill < f.elevationAt(p.x, p.z) + 0.25) continue;
          g.light(u, sill, strip ? 3.05 : 1.85, strip ? 2.15 : 2.02);
        }
      }
    }
  }
  // The broadest part of the south wing steps back in two stages.
  roof(f, 185.73, 202.64, 28.94, 29.22, top, 2.51);
  roof(f, 187.73, 176.47, 24.76, 23.61, top + 0.03, 2.61);
  for (const j of [0, 1]) {
    const x = 189.13 + j * 1.87,
      z = 191.7 - j * 1.44,
      w = 21.78 - j * 3.78,
      d = 50.59 - j * 2.88;
    const h = top + j * 3.48;
    block(f.rose, x, z, h, w, d, 3.58);
    roof(f, x, z, w, d, h + 3.58, 1.83);
    const west = elevation(f, x - w / 2, z, h, 0, -1);
    for (let k = -6; k <= 6; k++) west.light(k * 3.48, 0.62, 1.53, 2.07);
    for (const side of [-1, 1]) {
      const g = elevation(f, x, z - (side * d) / 2, h, side, 0);
      for (let k = -2; k <= 2; k++) g.light(k * 3.19, 0.68, 1.49, 2.02);
    }
  }
  const stair = elevation(f, 184.95, 222.13, y, 0, -1);
  block(f.walls, 191.42, 222.13, top - 0.14, 12.91, 10.34, 6.64);
  roof(f, 191.42, 222.13, 12.94, 10.39, top + 6.5, 1.64);
  stair.course(f.trim, 0, -0.44, 0.051, 10.31, 4.43, 0.17);
  stair.course(f.trim, 0, 17.58, 0.058, 10.31, 3.29, 0.17);
  for (const s of [-1, 1]) {
    stair.light(s * 2.38, 0.23, 1.68, 3.31);
    for (let k = 0; k < 4; k++) stair.light(s * 2.22, 4.25 + k * 3.37, 2.32, 3.11);
    stair.course(f.trim, s * 1.2, 3.97, 0.164, 0.19, 13.89, 0.21);
  }
  for (let i = -1; i <= 1; i++) stair.light(i * 3.07, 17.91, 2.8, 1.98);
  for (const h of [3.77, 7.42, 10.79, 14.16, 17.53]) stair.course(f.trim, 0, h, 0.142, 7.43, 0.19, 0.23);
  const gallery = elevation(f, 171.31, 202.58, y, 0, -1);
  gallery.course(f.walls, 0, -2.58, 0, 28.81, 6.73, 1.65);
  gallery.course(f.walls, 0, 9.41, 0, 28.81, 5.01, 1.65);
  for (let j = 0; j < 6; j++) {
    const u = (j - 2.5) * 4.5;
    gallery.light(u, 0.98, 1.3, 2.11);
    gallery.light(u, 4.58, 3.95, 4.57, -1.35);
    gallery.light(u, 11.04, 2.14, 2.24);
    for (let i = -3; i <= 3; i++) gallery.course(f.doors, u + i * 0.51, 4.53, 0.186, 0.047, 1.04, 0.075);
  }
  for (const s of [-1, 1]) gallery.course(f.walls, s * 14.05, 4.14, 0.025, 0.69, 5.37, 1.65);
  for (let j = -3; j <= 3; j++) gallery.course(f.trim, j * 4.5, 4.12, 0.229, 0.49, 5.49, 0.91);
  gallery.course(f.doors, 0, 5.56, 0.205, 27.1, 0.088, 0.111);
  for (const h of [3.87, 9.42]) gallery.course(f.trim, 0, h, 0.231, 28.71, 0.47, 0.25);
  addBox(
    f.tile,
    { x: 171.08, y: y + 9.87, z: 188.19 },
    { x: 2.31, y: 0.79, z: 0 },
    { x: 0, y: 0.18, z: 0 },
    { x: 0, y: 0, z: 28.81 },
  );
  windows(
    f,
    y,
    4,
    (x, z) =>
      (x > 197.39 && z < 148) || (x < 172 && z > 188) || (x < 185 && x > 184.9 && z > 217) || z < 90.78,
  );
}
