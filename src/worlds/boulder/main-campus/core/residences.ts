import {
  addWalls,
  addBox,
  addHip,
  addDoors,
  pushBay,
  type Facade,
  type Bucket,
  type Pt,
} from "./buildings.ts";

// Companion halls along Farrand Field and the north side of Regent.
// Local +u follows the outline. Local +d points into the courtyard.
export function elevation(f: Facade, x: number, z: number, base: number, ax: number, az: number) {
  const point = (u: number, h: number, d: number) => ({
    x: x + ax * u + az * d,
    y: base + h,
    z: z + az * u - ax * d,
  });
  function course(
    bucket: Bucket,
    u: number,
    h: number,
    depth: number,
    w: number,
    height: number,
    thick: number,
  ) {
    addBox(
      bucket,
      point(u - w / 2, h, depth - thick),
      { x: w * ax, y: 0, z: w * az },
      { x: 0, y: height, z: 0 },
      { x: az * thick, y: 0, z: -ax * thick },
    );
  }
  function light(u: number, h: number, w: number, height: number, d = 0) {
    const bay = (list: Facade["glass"], depth: number, width: number, size: number, thickness: number) => {
      const p = point(u, h + height / 2, d + depth);
      pushBay(list, p.x, p.y, p.z, ax, az, -az, ax, width, size, thickness);
    };
    bay(f.recesses, 0.025, w + 0.22, height + 0.21, 0.16);
    bay(f.glass, 0.116, w, height, 1);
  }
  return { point, course, light };
}

export function roof(f: Facade, x: number, z: number, w: number, d: number, h: number, rise: number) {
  const ring = [
    { x: x - w / 2, z: z - d / 2 },
    { x: x + w / 2, z: z - d / 2 },
    { x: x + w / 2, z: z + d / 2 },
    { x: x - w / 2, z: z + d / 2 },
  ];
  addHip(f.tile, ring, h, rise, 0.64);
}

// The four wing ends are separate roofs. Filling a concave H-shaped ring
// with one roof fan would cover the building's open courts.
function twinWings(f: Facade, x: number, z: number, top: number, cheyenne: boolean) {
  for (const side of [-1, 1]) {
    const cx = x + side * 28.25;
    for (const off of [-16.1, 16]) {
      roof(f, cx, z + off, 29.7, 13.95, top, 2.5);
      roof(f, cx + side * 13, z + off, 4.44, 9.66, top + 0.05, 1.03);
    }
    roof(f, x + side * 20.2, z, 13.75, 39, top + 0.03, 2.87);
  }
  roof(f, x, z - 2.46, 29, 26.41, top - 0.02, 2.75);
  roof(f, x, z + 15.49, 10.56, 10.19, top + 0.06, 1.65);
  if (!cheyenne) return;
  // Capped, vented stacks above the north return gables.
  for (const sign of [-1, 1]) {
    const cx = x + sign * 15.35,
      cz = z - 17.8;
    const g = elevation(f, cx, cz - 1.13, top, 1, 0);
    g.course(f.walls, 0, 0, 0, 2.72, 4.53, 2.26);
    for (const dx of [-0.77, 0, 0.77]) g.course(f.doors, dx, 3.04, 0.08, 0.51, 1.04, 0.15);
    for (const side of [-1, 1]) {
      const edge = elevation(f, cx + side * 1.36, cz, top, 0, side);
      edge.course(f.doors, 0, 3.04, 0.06, 0.69, 1.04, 0.14);
    }
    g.course(f.trim, 0, 4.37, 0.117, 2.97, 0.17, 2.5);
    roof(f, cx, cz, 2.88, 2.39, top + 4.53, 0.42);
  }
}

// CU Housing's Libby and Cheyenne Arapaho headers show the shared deep
// limestone colonnade, glazed lounge bays and a shallow red tile skirt.
// Recess the glazing *inside* the mapped rim. The shafts stay against that
// rim and the vestibule threshold remains at the surveyed door.
function colonnade(f: Facade, x: number, z: number, base: number, cheyenne: boolean) {
  const g = elevation(f, x, z, base, 1, 0);
  const step = cheyenne ? 3.115 : 3.29;
  for (const sign of [-1, 1]) {
    for (const j of [0.5, 1.5, 2.5, 3.5]) {
      const u = sign * step * j;
      const ground = f.elevationAt(x + u, z) - base;
      g.course(f.trim, u, ground - 0.18, 0.18, 0.62, 7.8 - ground, 0.97);
      g.course(f.trim, u, ground - 0.24, 0.226, 0.84, 0.67, 1.04);
      g.course(f.trim, u, 7.38, 0.25, 0.78, 0.21, 1.12);
      g.course(f.trim, u, 7.59, 0.36, 0.98, 0.15, 1.32);
    }
    for (const j of [2, 3]) {
      const u = step * j * sign;
      g.light(u, 0.64, 2.91, 6.03, -1.17);
      g.course(f.slate, u, 0.62, -0.984, 0.083, 6.15, 0.12);
      for (const h of [2.38, 4.52]) g.course(f.slate, u, h, -0.987, 2.96, 0.094, 0.136);
    }
    for (const h of [0.93, 4.33]) g.light(step * sign, h, 1.36, 1.88, -1.17);
  }
  g.light(0, 4.31, 1.48, 1.92);
  g.course(f.trim, 0, 7.69, 1.08, 26.39, 0.49, 2.47);
  g.course(f.trim, 0, 8.17, 1.22, 26.53, 0.149, 2.63);
  g.course(f.buff, 0, 7.72, 1.104, 1.47, 0.416, 0.094);
  const p = g.point;
  f.tile.face([p(-13.3, 8.31, 1.27), p(13.3, 8.31, 1.27), p(13.3, 9.61, -0.13), p(-13.3, 9.61, -0.13)], {
    x: 0,
    y: 1,
    z: -1,
  });
  // Bring the frieze forward across the central projecting vestibule.
  g.course(cheyenne ? f.rose : f.trim, 0, 8.31, 0.087, 26.37, 2.47, 1.42);
  g.course(f.slate, 0, 10.69, 0.168, 26.51, 0.123, 1.55);
}

function hallett(f: Facade, cx: number, z: number, base: number, side: number) {
  const g = elevation(f, cx, z, base, side, 0);
  // A tiled canopy with soffit beams fronts tall lounge lights. Its outer
  // edge stays above the rising close camera, including a jump at the doors.
  const p = g.point;
  f.tile.face([p(-14.44, 5.13, 1.97), p(14.44, 5.13, 1.97), p(14.44, 5.79, -0.06), p(-14.44, 5.79, -0.06)], {
    x: 0,
    y: 1,
    z: -side,
  });
  g.course(f.trim, 0, 4.99, 1.93, 28.84, 0.164, 2.01);
  g.course(f.tile, 0, 5.13, 2.02, 28.93, 0.116, 0.176);
  for (const s of [-1, 1]) {
    // The southeast return steps 25 cm north just beside the entrance.
    const inset = side < 0 && s < 0 ? -0.235 : 0;
    for (let i = 0; i < 3; i++) {
      const u = s * (3.63 + 4.13 * i);
      g.light(u, 0.73, 3.05, 3.45, inset);
      for (const ox of [-0.98, 0.98]) g.course(f.slate, u + ox, 0.73, inset + 0.158, 0.06, 3.45, 0.08);
      g.course(f.rose, u + s * 1.98, -0.47, inset + 0.18, 0.68, 5.49, 0.257);
      g.course(f.trim, u, 4.87, 1.94, 0.131, 0.16, 1.99);
    }
    g.course(f.rose, 1.59 * s, -0.4, 0.164, 0.48, 5.43, 0.22);
  }
}

// Projected openings in Willard's top ribbon are set between rose panels.
// A pale lintel and short metal brackets echo the University Housing view.
function ribbon(f: Facade, g: ReturnType<typeof elevation>, length: number, top: number) {
  const span = length - 2.43;
  const count = Math.max(2, Math.round(span / 3.47));
  const step = span / count;
  g.course(f.rose, 0, top - 3.32, 0.071, span, 2.85, 0.132);
  g.course(f.trim, 0, top - 3.43, 0.197, span + 0.26, 0.161, 0.31);
  for (let i = 0; i < count; i++) {
    const u = step * (i + 0.5 - count / 2);
    g.light(u, top - 3.06, step * 0.77, 2.31, 0.075);
    for (const s of [-1, 1]) g.course(f.doors, u + s * step * 0.137, top - 3.06, 0.219, 0.048, 2.31, 0.071);
    if (i > 0) g.course(f.slate, u - step * 0.5, top - 3.91, 0.158, 0.103, 0.487, 0.191);
  }
}

export function residences(f: Facade): boolean {
  const { name, entrances } = f.building;
  const libby = name === "Libby Hall",
    cheyenne = name === "Cheyenne Arapaho Hall";
  const twins = libby || cheyenne,
    willard = name === "Willard Hall";
  if (!twins && !willard && name !== "Hallett Hall") return false;
  const x = libby ? 383.15 : 258.25,
    z = libby ? 187.43 : 373.43;
  const base = twins ? f.elevationAt(x, z) : f.datum;
  const height = twins ? 10.85 : willard ? 13.72 : 14.4;
  const top = base + height;
  const ring: Pt[] = [];
  for (let i = 0; i < f.ring.length; i++) {
    const a = f.ring[i],
      b = f.ring[(i + 1) % f.ring.length];
    ring.push(a);
    const dx = b.x - a.x,
      dz = b.z - a.z,
      len = Math.hypot(dx, dz);
    const middleX = (a.x + b.x) / 2,
      middleZ = (a.z + b.z) / 2;
    const g = elevation(f, middleX, middleZ, base, dx / len, dz / len);
    const porch = twins && Math.abs(middleZ - z) < 0.11 && Math.abs(middleX - x) < 11 && len > 10;
    if (porch) {
      const l = Math.max(a.x, x - 12.95),
        r = Math.min(b.x, x + 12.95);
      const start = a.x < x - 1 ? l : x + 1.53,
        end = b.x > x + 1 ? r : x - 1.53;
      ring.push({ x: start, z }, { x: start, z: z + 1.17 }, { x: end, z: z + 1.17 }, { x: end, z });
      continue;
    }
    if (len < 0.4) continue;
    g.course(f.trim, 0, height - 0.43, 0.41, len + 0.053, 0.47, 0.51);
    if (len < 3.7) continue;
    const isStrip = willard && len > 13;
    const hasCanopy =
      !twins && !willard && Math.abs(middleX - 502) < 17 && middleZ > 401 && Math.abs(dz) < 0.35;
    if (isStrip) ribbon(f, g, len, height);
    if (!willard) g.course(f.trim, 0, twins ? 7.14 : 7.41, 0.132, len, 0.113, 0.194);
    const count = Math.max(1, Math.floor(len / (willard ? 3.47 : 3.75)));
    const pitch = (len - 0.75) / count;
    for (let i = 0; i < count; i++) {
      const u = pitch * (i + 0.5 - count / 2);
      const p = g.point(u, 0, 0);
      const ground = f.elevationAt(p.x, p.z) - base;
      const near = entrances.some((d) => Math.hypot(p.x - d.x, p.z - d.z) < 2.14);
      if (hasCanopy && Math.abs(p.x - 502.44) < 14.37 && i % 3 === 1) {
        g.course(f.rose, u + pitch / 2, 5.66, 0.2, 0.96, height - 6, 0.28);
      }
      if (cheyenne && len > 16 && Math.abs(dz) < 0.3) g.course(f.rose, u, 7.28, 0.05, pitch, 2.89, 0.102);
      const floors = twins || isStrip ? 3 : 4;
      for (let floor = 0; floor < floors; floor++) {
        const sill = 0.92 + floor * 3.4;
        if (
          sill < ground + 0.18 ||
          (near && sill < ground + 3.56) ||
          (hasCanopy && Math.abs(p.x - 502.44) < 14.37 && floor < 2)
        )
          continue;
        g.light(u, sill, twins ? 1.41 : 1.28, 1.84);
      }
      if (ground < -1.26 && !near) g.light(u, -0.94, 1.29, 0.91);
    }
  }
  addWalls(f.walls, ring, f.y0 - 1, top);
  addDoors(f.doors, f.ring, base, entrances, f.trim, f.glass, f.elevationAt);
  if (twins) {
    twinWings(f, x, libby ? 203.01 : 388.9, top, cheyenne);
    colonnade(f, x, z, base, cheyenne);
  } else if (willard) {
    for (const z of [366.6, 411.86]) {
      roof(f, 392.34, z, 60.57, 13.88, top, 2.58);
      for (const x of [362.51, 422.29]) roof(f, x, z, 4.29, 5.89, top + 0.043, 1.09);
    }
    roof(f, 392.08, 389, 13.99, 40.72, top + 0.05, 3.12);
    roof(f, 395.41, 389.1, 12.14, 13.04, top + 0.08, 2.41);
  } else {
    roof(f, 502, 408.8, 85.4, 15.86, top, 2.95);
    for (const x of [466.03, 538.6]) {
      roof(f, x, 392.44, 13.61, 44.67, top + 0.061, 2.79);
      for (const z of [371.31, 414.2]) roof(f, x, z, 8.69, 7, top + 0.1, 1.45);
    }
    hallett(f, 502.44, 401.17, base, 1);
    hallett(f, 502.42, 416.4, base, -1);
  }
  return true;
}
