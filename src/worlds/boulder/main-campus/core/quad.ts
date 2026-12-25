import {
  type Bucket,
  type Pt,
  type Facade,
  addBox,
  addWalls,
  addCornice,
  addHip,
  addSouthGable,
  mass,
  clipX,
  clipZ,
  addOpenings,
  addDoors,
  square,
} from "./facade.ts";

export function quad(f: Facade): boolean {
  const { building, ring, mains, y0, walls, buff, rose, tile, trim, doors, recesses, glass, frames } = f;
  if (building.role === "norlin") {
    // The west terrace replaces the generic extrusion up to the returns.
    const west = clipX(clipX(ring, -16.78, "ge"), 29, "le");
    const east = clipX(ring, 22, "ge");
    mass(walls, tile, trim, west, y0, 12.5, 3.8);
    mass(walls, tile, trim, east, y0, 16.3, 2.4);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      if ((a.x + b.x) / 2 < -16.8) continue;
      addOpenings([a, b], y0, y0 + 11.6, mains, recesses, glass, 1, y0 + 1.15, frames);
      if ((a.x + b.x) / 2 > 36) addOpenings([a, b], y0, y0 + 15.2, mains, recesses, glass, 1, y0 + 11.4);
    }
    addDoors(
      doors,
      ring,
      y0,
      mains.filter((door) => door.x > 0),
    );
  } else if (building.role === "old-main") {
    // Old Main's towers, both entries and all three floors of windows share
    // the local datum in oldMain.ts. A second sash pass overlaps the arches.
    addWalls(buff, ring, y0 - 0.45, y0 + 13.45);
    addCornice(trim, ring, y0 + 13.45);
  } else if (building.role === "macky") {
    addMacky(rose, tile, trim, doors, ring, y0);
    for (let i = 0; i < ring.length; i++) {
      const edge = [ring[i], ring[(i + 1) % ring.length]];
      if (edge.every((p) => p.z > -120)) continue;
      addOpenings(edge, y0, y0 + 12.2, mains, recesses, glass);
    }
  } else return false;
  return true;
}

export function eatonTower({ walls, trim, doors, datum }: Facade) {
  // Flat round limestone disc cap and belfry openings visible from the quad.
  // Dimensions estimated from CU Eaton Humanities exterior views within the OSM return.
  const cx = -102.7,
    cz = -49.14;
  const tower = square({ x: cx, z: cz }, 4.5);
  addWalls(walls, tower, datum + 10, datum + 18.2);
  const discR = 3.55,
    yBot = datum + 18.2,
    yTop = datum + 18.55,
    sides = 24;
  const topCenter = { x: cx, y: yTop, z: cz };
  const botCenter = { x: cx, y: yBot, z: cz };
  for (let i = 0; i < sides; i++) {
    const a0 = (i * Math.PI * 2) / sides;
    const a1 = ((i + 1) * Math.PI * 2) / sides;
    const x0 = cx + Math.cos(a0) * discR,
      z0 = cz + Math.sin(a0) * discR;
    const x1 = cx + Math.cos(a1) * discR,
      z1 = cz + Math.sin(a1) * discR;
    const amid = (a0 + a1) / 2;
    trim.face([{ x: x0, y: yTop, z: z0 }, { x: x1, y: yTop, z: z1 }, topCenter], { x: 0, y: 1, z: 0 });
    trim.face([{ x: x1, y: yBot, z: z1 }, { x: x0, y: yBot, z: z0 }, botCenter], { x: 0, y: -1, z: 0 });
    trim.face(
      [
        { x: x0, y: yBot, z: z0 },
        { x: x1, y: yBot, z: z1 },
        { x: x1, y: yTop, z: z1 },
        { x: x0, y: yTop, z: z0 },
      ],
      { x: Math.cos(amid), y: 0, z: Math.sin(amid) },
    );
  }
  for (const sign of [-1, 1]) {
    addBox(
      doors,
      { x: -103.6, y: datum + 15.95, z: -49.14 + sign * 2.25 - 0.061 },
      { x: 1.8, y: 0, z: 0 },
      { x: 0, y: 1.99, z: 0 },
      { x: 0, y: 0, z: 0.125 },
    );
    addBox(
      doors,
      { x: -102.7 + sign * 2.25 - 0.061, y: datum + 15.95, z: -50.04 },
      { x: 0.125, y: 0, z: 0 },
      { x: 0, y: 1.99, z: 0 },
      { x: 0, y: 0, z: 1.8 },
    );
  }
}

// Octagonal stair towers straddle the corners of Macky's recessed entrance.
function octagon(cx: number, cz: number, radius: number) {
  return Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) * Math.PI) / 4;
    return { x: cx + Math.cos(a) * radius, z: cz + Math.sin(a) * radius };
  });
}
export const mackyTurrets = [-182.75, -142.1].map((x) => octagon(x, -114.8, 2.42));

// The published front entrance waypoint is on this landing, ~4 m south
// of the OSM threshold. Fit the outer ramps behind the two planted beds.
const mid = -162.45,
  landing = -114.6,
  stair = -111.7;
const half = 5.3,
  edge = 17.9,
  height = 0.8,
  tread = 0.37,
  stepCount = 5;
const ramp = height / (edge - half);

export function mackyWalk(base: Facade["elevationAt"]) {
  const deck = base(-163.46, -119.56) + height;
  return (x: number, z: number) => {
    const y = base(x, z),
      u = Math.abs(x - mid);
    if (u > edge || z < -119.62 || z > stair + stepCount * tread) return y;
    if (z <= landing) return deck;
    if (u > half) return z <= stair ? Math.max(y, deck - ramp * (u - half)) : y;
    if (z <= stair) return deck;
    return y + (deck - y) * (1 - (z - stair) / (stepCount * tread));
  };
}

function obstacle(x: number, z: number, w: number, d: number) {
  return [
    { x, z },
    { x: x + w, z },
    { x: x + w, z: z + d },
    { x, z: z + d },
  ];
}
export const mackyRails = [-1, 1].flatMap((s) => [
  obstacle(mid + s * 1.81 - 0.035, stair - 0.36, 0.07, stepCount * tread + 0.6),
  obstacle(mid + (s < 0 ? -edge : half), landing - 0.1, edge - half, 0.2),
  obstacle(mid + s * half - 0.14, stair - 0.07, 0.28, stepCount * tread + 0.14),
]);

function mackyCourt(walls: Bucket, trim: Bucket, metal: Bucket, y0: number) {
  // Shared step and ramp dimensions drive the rendered and walked surfaces.
  function slab(
    bucket: Bucket,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    dy = 0,
    dz = 0,
  ) {
    addBox(bucket, { x, y: y0 + y, z }, { x: w, y: dy, z: 0 }, { x: 0, y: h, z: 0 }, { x: 0, y: dz, z: d });
  }
  slab(trim, mid - edge, -0.1, -119.62, edge * 2, height + 0.1, landing + 119.62);
  slab(trim, mid - half, -0.1, landing, half * 2, height + 0.1, stair - landing);
  for (let i = 0; i < stepCount; i++) {
    const y = height * (1 - (i + 0.5) / stepCount);
    slab(walls, mid - half, -0.1, stair + i * tread, half * 2, y + 0.06, tread);
    slab(trim, mid - half, y - 0.04, stair + i * tread, half * 2, 0.04, tread);
  }
  for (const side of [-1, 1]) {
    const x = mid + side * 1.81;
    slab(metal, x - 0.035, height + 0.88, stair - 0.36, 0.07, 0.07, 0.36);
    slab(metal, x - 0.035, height + 0.88, stair, 0.07, 0.07, stepCount * tread, 0, -height);
    slab(metal, x - 0.035, height, stair - 0.36, 0.07, 0.92, 0.07);
    slab(metal, x - 0.035, -0.06, stair + stepCount * tread - 0.07, 0.07, 1, 0.07);
    slab(walls, mid + side * half - 0.14, -0.1, stair - 0.07, 0.28, height + 0.25, stepCount * tread + 0.14);
    const u = mid + (side < 0 ? -edge : half);
    slab(trim, u, side < 0 ? -1 : height - 1, landing, edge - half, 1, stair - landing, -side * height);
    slab(walls, u, -0.1, landing - 0.1, edge - half, height + 0.28, 0.2);
    slab(metal, u, height + 0.88, landing - 0.03, edge - half, 0.06, 0.06);
    for (let i = 0; i <= 7; i++)
      slab(metal, u + (i * (edge - half)) / 7, height, landing - 0.03, 0.06, 0.93, 0.06);
  }
}

/** South elevation after CU's Scenic Photo Opportunities and Wikimedia Commons views.
 * All heights and individual tracery dimensions are photographic estimates. */
function addMacky(walls: Bucket, tile: Bucket, trim: Bucket, doors: Bucket, ring: Pt[], y0: number) {
  const body = clipZ(ring, -129, "le");
  mass(walls, tile, trim, body, y0 - 2, 17.9, 4.8);
  const front = clipZ(ring, -133, "ge");
  const center = clipX(clipX(front, -182.89, "ge"), -142.01, "le");
  addWalls(walls, center, y0 - 2.4, y0 + 22.8);
  addSouthGable(walls, center, y0 + 22.8, 9.3, 0);
  mackyCourt(walls, trim, doors, y0);

  function block(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: y0 + y, z: z - d },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  function rake(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, slope: number) {
    addBox(
      bucket,
      { x, y: y0 + y, z: z - 0.38 },
      { x: w, y: slope * w, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: 0.46 },
    );
  }

  // A pair of quadratic curves meets at a pointed crown. Keep each wedge in
  // the existing stone and shadow batches instead of drawing separate meshes.
  function arch(bucket: Bucket, x: number, y: number, z: number, r: number, rise: number, thickness: number) {
    for (const sign of [-1, 1]) {
      const point = (i: number, outer: boolean) => {
        const t = i / 9;
        const offset = outer ? thickness : 0;
        return {
          x: x + sign * (r + offset) * (1 - t * t),
          y: y0 + y + (rise + offset) * t * (1.55 - 0.55 * t),
          z,
        };
      };
      for (let i = 0; i < 9; i++) {
        const a = point(i, false),
          b = point(i + 1, false);
        if (thickness > 0) {
          bucket.face([a, b, point(i + 1, true), point(i, true)], { x: 0, y: 0, z: 1 });
        } else {
          const sill = { x: b.x, y: y0 + y, z };
          bucket.face([a, b, sill, i === 0 ? sill : { x: a.x, y: y0 + y, z }], { x: 0, y: 0, z: 1 });
        }
      }
    }
  }
  // Four cusps are visible in the upper lights and over each paired door.
  function quatrefoil(x: number, y: number, z: number, radius: number) {
    function point(j: number, border: number) {
      const a = (j * Math.PI) / 16;
      const r = radius * (0.82 + 0.18 * Math.cos(4 * a)) + border;
      return { x: x + r * Math.cos(a), y: y0 + y + r * Math.sin(a), z };
    }
    for (let j = 0; j < 32; j++) {
      trim.face([point(j, 0), point(j + 1, 0), point(j + 1, 0.13), point(j, 0.13)], { x: 0, y: 0, z: 1 });
    }
  }
  function opening(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    lift: number,
    count: number,
    portal = false,
  ) {
    const r = w / 2;
    block(doors, x, y, z, w, h, 0.32);
    arch(doors, x, y + h, z, r, lift, 0);
    arch(trim, x, y + h, z + 0.12, r, lift, 0.46);
    arch(doors, x, y + h, z + 0.15, r + 0.46, lift + 0.46, 0.08);
    for (const s of [-1, 1]) block(trim, x + s * (r + 0.21), y, z + 0.17, 0.46, h, 0.48);
    block(trim, x, y - 0.19, z + 0.25, w + 1.28, 0.28, 0.6);
    const bay = w / count;
    const spring = portal ? h - 0.09 : h - 0.6;
    if (portal) quatrefoil(x, y + h + 1.36, z + 0.18, 0.51);
    if (count === 6) {
      for (const s of [-1, 1]) quatrefoil(x + s * bay, y + h + 1.52, z + 0.18, 0.64);
    }
    for (let i = 0; i < count; i++) {
      const offset = -r + (i + 0.5) * bay;
      const inner = Math.min(1.48, lift * 0.7);
      arch(trim, x + offset, y + spring, z + 0.15, bay / 2 - 0.07, inner, 0.16);
      if (portal) {
        quatrefoil(x + offset, y + h + 0.48, z + 0.17, 0.89);
        block(trim, x + offset, y, z + 0.04, bay - 0.08, h - 0.5, 0.11);
        for (let j = -3; j <= 3; j++)
          block(trim, x + offset + (j * bay) / 8, y, z + 0.088, 0.055, h - 0.5, 0.08);
        // Recessed pairs of panelled leaves and a central bronze pull.
        block(doors, x + offset, y, z + 0.136, 0.041, h - 0.5, 0.045);
        for (const s of [-1, 1]) {
          block(doors, x + offset + s * 0.136, y + 0.93, z + 0.17, 0.053, 0.56, 0.095);
          for (const yy of [0.34, 1.83]) {
            block(trim, x + offset + s * bay * 0.25, y + yy, z + 0.163, bay * 0.38, 1.17, 0.062);
          }
        }
      } else {
        block(trim, x + offset, y + h * 0.45, z + 0.1, bay, 1.21, 0.19);
        arch(trim, x + offset, y + h * 0.43, z + 0.123, bay / 2 - 0.08, 0.2, 0.16);
        for (let j = 1; j <= 9; j++) block(walls, x + offset, y + (h * j) / 10, z + 0.02, bay, 0.033, 0.08);
      }
      if (i !== 0) block(trim, x + offset - bay / 2, y, z + 0.15, 0.18, h + 0.1, 0.33);
    }
  }

  // Three entry arches and a six-light window between the lancets.
  const face = -119.29;
  for (const s of [-1, 0, 1]) opening(mid + s * 12.45, height, face, 8.22, 4.52 - height, 2.32, 2, true);
  block(trim, mid, 30.21, face + 0.16, 0.84, 3.59, 0.56);
  block(trim, mid, 33.76, face + 0.2, 1.12, 0.19, 0.71);
  opening(mid, 9.74, face, 11.26, 9.39, 3.35, 6);
  for (const s of [-1, 1]) opening(mid + s * 12.68, 9.74, face, 2.75, 9.25, 2.23, 1);
  block(trim, mid, 7.74, face + 0.3, 41, 0.25, 0.65);
  block(walls, mid, 8, face + 0.26, 41, 0.82, 0.68);
  for (let i = -7; i <= 7; i++) {
    block(walls, mid + i * 2.66, 8.82, face + 0.26, 1.32, 0.74, 0.72);
    block(trim, mid + i * 2.66, 9.56, face + 0.34, 1.45, 0.14, 0.86);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = mid + s * i * 3;
      const y = 32.06 - i * 1.36;
      rake(walls, x, y - 0.15, face, s * 1.65, 1.37, -s * 0.45);
      rake(trim, x, y + 1.22, face + 0.055, s * 1.65, 0.16, -s * 0.45);
    }
    rake(trim, mid, 30.29, face, 20.41 * s, 0.28, -s * 0.45);

    const shaft = clipX(front, s < 0 ? -182.92 : -141.97, s < 0 ? "le" : "ge");
    addWalls(walls, shaft, y0 - 2.3, y0 + 33.45);
    addCornice(trim, shaft, y0 + 33.48);
    addHip(tile, shaft, y0 + 33.51, 0.38, 0);
    const cx = s < 0 ? -189.76 : -135.33;
    const z = -113.76;
    opening(cx, 0.09, z, 7.22, 4.52, 2.3, 2, true);
    opening(cx, 9.74, z, 6.55, 9.4, 2.61, 4);
    for (const y of [7.8, 23.69, 31.99]) block(trim, cx, y, z + 0.23, 13.74, 0.38, 0.72);
    for (const dx of [-2.31, -0.77, 0.77, 2.31]) {
      block(trim, cx + dx, 25.03, z + 0.03, 1.55, 5.73, 0.39);
      block(doors, cx + dx, 25.26, z + 0.084, 1.16, 5.15, 0.12);
      block(trim, cx + dx, 28.54, z + 0.2, 1.56, 0.21, 0.24);
    }
    block(trim, cx, 30.75, z + 0.27, 7.4, 0.44, 0.61);
    for (let i = -4; i <= 4; i++) {
      const h = 2.1 + (i % 3 === 0 ? 0.99 : 0);
      block(trim, cx + i * 1.49, 32.36, z + 0.08, 1.47, h, 0.61);
      block(walls, cx + i * 1.49, 32.56, z + 0.11, 1.18, h - 0.65, 0.18);
      block(trim, cx + i * 1.49, 32.55, z + 0.13, 0.94, h - 0.78, 0.16);
    }
    const turret = mackyTurrets[s < 0 ? 0 : 1];
    const tx = s < 0 ? -182.75 : -142.1;
    addWalls(walls, turret, y0 - 2.34, y0 + 37.28);
    for (const y of [8.07, 19.8, 27.5, 36.78]) {
      addWalls(trim, octagon(tx, -114.8, 2.62), y0 + y, y0 + y + 0.29);
    }
    addWalls(trim, octagon(tx, -114.8, 2.72), y0 + 37, y0 + 38.15, 2.6);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      block(trim, tx + 2.09 * Math.cos(a), 38.14, -114.25 + 2.09 * Math.sin(a), 1.08, 0.83, 1.1);
    }
    for (const y of [2.42, 15.63, 21.44, 29.14]) {
      block(trim, tx, y, -112.44, 1.16, 3.01, 0.24);
      block(doors, tx, y + 0.17, -112.39, 0.51, 2.51, 0.11);
    }
  }
}
