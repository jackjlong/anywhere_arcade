import { addWalls, elevation, roof, addBox, addDoors, type Bucket, type Facade } from "./facade.ts";
import { frontSteps, fronts, sillAt } from "./halls.ts";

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
  for (const s of fronts) if (s.hall === f.building.name) frontSteps(f, s);
  addDoors(
    f.doors,
    f.ring,
    f.datum,
    f.building.entrances.filter((e) => e.kind !== "service"),
    f.trim,
    f.glass,
    (x, z) => sillAt(f, x, z),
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
  jilaTower(f, top);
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
  jilaStair(f, y, top);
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
      (x > 197.39 && z < 148) || z > 216.9 || (x < 172 && z > 188) || (x < 185 && x > 184.9 && z > 217) || z < 90.78,
  );
}

// JILA's tower, measured on the photograph of its east and north faces. A
// recessed ground floor carries eight equal storeys of 3.07 m and a glazed top
// storey. Concrete bands and piers frame sandstone panels, with narrow lights
// in the piers. No photograph shows the west or south face. They repeat these two.
function jilaTower(f: Facade, wingTop: number) {
  const x = 206.1,
    z = 138.79,
    half = 8.62;
  const base = f.elevationAt(x, z),
    first = 3.7,
    storey = 3.07;
  const attic = first + storey * 8,
    eave = attic + 3.04;
  block(f.walls, x, z, base + first, half * 2, half * 2, eave - first);
  block(f.trim, x, z, base + first - 0.22, half * 2 + 0.1, half * 2 + 0.1, 0.3);
  // The low wing meets the west side, so that ground floor is closed.
  block(f.walls, x - half + 0.28, z, base - 0.72, 0.55, half * 2, first + 0.6);
  block(f.doors, x, z, base - 0.6, 12.1, 12.1, first + 0.5);

  const lights: [number, number][] = [-5.95, -3.15, -0.33, 0.33, 3.15, 5.95].map((u) => [u, Math.abs(u) > 5 ? 0.78 : 0.48]);
  // Centre and width of each concrete pier. The stone shows between them.
  const piers: [number, number][] = [
    [0, 1.54],
    [-3.25, 1.1],
    [3.25, 1.1],
    [-6, 1.2],
    [6, 1.2],
    [-8.41, 0.44],
    [8.41, 0.44],
  ];
  for (const [ax, az] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ]) {
    const g = elevation(f, x + az * half, z - ax * half, base, ax, az);
    const west = az < 0;
    const from = west ? wingTop - base : first;
    for (const [u, w] of piers) g.course(f.trim, u, from, 0.09, w, attic + 0.3 - from, 0.12);
    for (let k = 0; k < 8; k++) {
      const h = first + k * storey;
      if (h < from) continue;
      g.course(f.trim, 0, h, 0.1, half * 2 + 0.2, 0.55, 0.14);
      g.course(f.trim, 0, h + 2.4, 0.1, half * 2 + 0.2, 0.25, 0.14);
      for (const [u, w] of lights) {
        g.light(u, h + 0.72, w, 1.56);
        g.light(u, h + 2.74, w, 0.26);
      }
    }
    g.course(f.trim, 0, attic, 0.1, half * 2 + 0.2, 0.3, 0.14);
    g.course(f.trim, 0, attic + 0.65, 0.1, half * 2 + 0.2, eave - attic - 0.65, 0.14);
    for (const [u, w] of piers) g.course(f.trim, u, attic + 0.3, 0.09, w, 0.4, 0.12);
    for (const [u, w] of lights) g.light(u, attic + 0.42, w, 1.6);
    for (const [u, w] of [
      [1.74, 1.7],
      [4.6, 1.4],
      [7.4, 1.35],
    ])
      for (const side of [-1, 1]) g.light(side * u, attic + 0.9, w, 1.15);
    if (west) continue;
    // Columns stand back under the floor, with brackets tapering to its edge.
    const outward = { x: az, y: 0, z: -ax };
    for (const u of [-6, -2, 2, 6]) {
      g.course(f.trim, u, -0.6, -2.2, 0.5, first + 0.5, 0.45);
      const p = (side: number, h: number, d: number) => g.point(u + side * 0.25, h, d);
      for (const side of [-1, 1])
        f.trim.face([p(side, 2.35, -2.25), p(side, 3.1, 0), p(side, first, 0), p(side, first, -2.25)], {
          x: ax * side,
          y: 0,
          z: az * side,
        });
      f.trim.face([p(-1, 2.35, -2.25), p(1, 2.35, -2.25), p(1, 3.1, 0), p(-1, 3.1, 0)], { x: outward.x, y: -2, z: outward.z });
      f.trim.face([p(-1, 3.1, 0), p(1, 3.1, 0), p(1, first, 0), p(-1, first, 0)], outward);
    }
  }

  // Low tile hip up to four concrete screens that stop short of the corners.
  const top = base + eave,
    ridge = top + 2.6,
    out = 9.15,
    inner = 3.3;
  block(f.tile, x, z, top - 0.05, out * 2, out * 2, 0.1);
  for (const [nx, nz] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    const p = (along: number, d: number, h: number) => ({ x: x + nx * d - nz * along, y: h, z: z + nz * d + nx * along });
    f.tile.face([p(-out, out, top + 0.04), p(out, out, top + 0.04), p(inner, inner, ridge), p(-inner, inner, ridge)], {
      x: nx,
      y: 2,
      z: nz,
    });
    const g = elevation(f, x + nx * inner, z + nz * inner, ridge, -nz, nx);
    g.course(f.trim, 0, -0.35, 0.1, 5.7, 2.25, 0.24);
  }
  block(f.slate, x, z, ridge - 0.1, inner * 2, inner * 2, 0.12);
}

// JILA's stair tower beside the entrance, from three photographs of its west and
// south faces: a glazed concrete base, columns of paired lights beside stone
// panels, and a concrete head whose top lights step down like the shallow arch.
function jilaStair(f: Facade, y: number, top: number) {
  const x = 191.42,
    z = 222.13,
    w = 12.91,
    d = 10.34,
    head = top - y + 6.5;
  block(f.walls, x, z, top - 0.14, w, d, 6.64);
  roof(f, x, z, w, d, y + head, 1.5);
  const rows: [number, number][] = [
    [5.5, 1.55],
    [7.5, 0.72],
    [9.05, 1.65],
    [11.05, 0.98],
    [12.75, 2],
  ];
  const bands: [number, number][] = [
    [4.9, 0.4],
    [7.16, 0.22],
    [8.38, 0.5],
    [10.82, 0.13],
    [12.2, 0.4],
    [14.92, 0.55],
  ];
  const faces = [
    { g: elevation(f, x - w / 2, z, y, 0, -1), wide: d, cols: [-2.45, 2.45], light: 1.9, door: true },
    { g: elevation(f, x, z + d / 2, y, -1, 0), wide: w, cols: [-3.9, 0, 3.9], light: 2.05, door: false },
  ];
  for (const { g, wide, cols, light, door } of faces) {
    g.course(f.trim, 0, -2.4, 0.07, wide + 0.1, 7.35, 0.17);
    g.course(f.trim, 0, 15.4, 0.07, wide + 0.1, head - 15.4, 0.17);
    const reach = Math.max(...cols) + light / 2 + 0.3;
    for (const u of cols) for (const s of [-1, 1]) g.course(f.trim, u + s * (light / 2 + 0.2), 4.9, 0.075, 0.28, 10.5, 0.16);
    if (door) g.course(f.trim, 0, 4.9, 0.075, 0.24, 10.5, 0.16);
    for (const [h, tall] of bands) g.course(f.trim, 0, h, 0.08, reach * 2, tall, 0.16);
    for (const u of cols)
      for (const [h, tall] of rows)
        if (u) g.light(u, h, light, tall);
        else for (const s of [-0.62, 0.62]) g.light(s, h, 1.02, tall);
    const span = wide / 10.34;
    for (const s of [-1, 1]) {
      g.light(s * 0.62, 16, 1.02, 1.9);
      g.light(s * 0.62, 18.25, 1.02, 1.75);
      g.light(s * 2.75 * span, 16, 1.95, 1.9);
      g.light(s * 2.75 * span, 18.25, 1.95, 1.4);
      g.light(s * 4.3 * span, 18.25, 0.62, 0.85);
      g.light(s * (door ? 2.95 : 3.9), door ? 0.95 : 0.5, 1.75, door ? 3.4 : 3.8);
    }
    if (!door) for (const s of [-0.62, 0.62]) g.light(s, 0.5, 1.02, 3.8);
  }

  // South end of the west wing: stone panels in a concrete grid over a covered
  // terrace. The real terrace is open; here it is drawn on the mapped wall.
  const g = elevation(f, 178.1, 217, y, -1, 0);
  const wide = 13.5;
  g.course(f.trim, 0, -2.6, 0.09, wide, 3.7, 0.2);
  for (const u of [-6.55, -3.3, 0, 3.3, 6.55]) g.course(f.trim, u, 1.1, 0.3, 0.5, 4, 0.4);
  g.course(f.doors, 0, 1.1, 0.05, wide - 0.4, 3.9, 0.12);
  g.course(f.trim, 0, 4.7, 0.32, wide, 0.6, 0.42);
  for (const h of [1.42, 2.1]) g.course(f.doors, 0, h, 0.26, wide - 0.6, 0.06, 0.06);
  for (let u = -6.2; u < 6.3; u += 0.31) g.course(f.doors, u, 1.42, 0.25, 0.035, 0.7, 0.04);
  for (const u of [-6.55, -3.3, 0, 3.3, 6.55]) g.course(f.trim, u, 5.3, 0.09, 0.42, top - y - 5.3, 0.16);
  for (const h of [8.3, 11.3, top - y - 0.6]) g.course(f.trim, 0, h, 0.1, wide, 0.42, 0.16);
  // Tile pent over the terrace.
  const p = (u: number, h: number, out: number) => g.point(u, h, out);
  f.tile.face([p(-6.9, 5.35, 0.9), p(6.9, 5.35, 0.9), p(6.9, 5.95, 0), p(-6.9, 5.95, 0)], { x: 0, y: 1.6, z: 1 });
  g.course(f.trim, 0, 5.2, 0.9, 13.8, 0.14, 0.9);
}
