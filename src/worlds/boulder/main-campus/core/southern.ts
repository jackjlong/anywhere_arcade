import {
  type Bucket,
  type Pt,
  type Bay,
  type Facade,
  addBox,
  addWalls,
  addCornice,
  addHip,
  addSouthGable,
  mass,
  clipX,
  clipZ,
  pushBay,
  addOpenings,
  addDoors,
} from "./facade.ts";

export function southern(f: Facade): boolean {
  const {
    building,
    ring,
    mains,
    y0,
    datum,
    hallEave,
    elevationAt,
    walls,
    tile,
    trim,
    doors,
    recesses,
    glass,
    frames,
  } = f;
  if (building.name === "Baker Hall") {
    const base = elevationAt(258.5, 221.5);
    addBaker(walls, tile, trim, doors, ring, base, glass, elevationAt);
    // The three-part courtyard facade has its own window spacing.
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length];
      const x = (a.x + b.x) / 2,
        z = (a.z + b.z) / 2;
      // Keep the long north/south returns at x=244.84 and 271.77 glazed.
      const insidePorch = Math.min(a.x, b.x) >= 244.8 && Math.max(a.x, b.x) <= 271.8;
      if (insidePorch && Math.min(a.z, b.z) > 216.8 && Math.abs(a.z - b.z) < 5) continue;
      // North arcade, south court returns and the two wing-end entries
      // already carry their own limestone openings.
      if (Math.abs(z - 196.28) < 0.45 && x > 244.8 && x < 272.1) continue;
      if (Math.abs(x - 232.92) < 0.4 && z > 196 && z < 210) continue;
      if (Math.abs(x - 283.91) < 0.4 && z > 196 && z < 210) continue;
      addOpenings([a, b], base, base + 14.05, mains, recesses, glass, 1, base + 0.95, frames);
    }
    addDoors(doors, ring, base, mains, trim, glass, elevationAt);
    return true;
  }
  const music = building.name === "Imig Music";
  const farrandHall = building.name === "Farrand Hall";
  if (!music && !farrandHall) return false;
  if (music) {
    // Split the teaching wing and theater roofs. A whole-footprint
    // cornice here would cross both the stair glazing and fly tower.
    const north = clipZ(ring, 273.8, "le");
    const west = clipX(clipZ(ring, 272.8, "ge"), 154, "le");
    for (const wing of [north, west]) mass(walls, tile, trim, wing, y0, datum - y0 + 9.25, 2.12);
    addWalls(walls, ring, y0 - 1, datum + 7.97);
    musicWing(walls, tile, trim, doors, glass, elevationAt);
  } else {
    // OSM traces both west and east courts. A whole-ring hip would lid
    // those openings; roof the wings and leave the court floors clear.
    const eave = datum + hallEave;
    addWalls(walls, ring, y0 - 0.45, eave);
    addCornice(trim, ring, eave);
    farrandRoofs(tile, eave);
    farrandCourt(walls, tile, trim, doors, glass, elevationAt, eave);
  }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length];
    const x = (a.x + b.x) / 2,
      z = (a.z + b.z) / 2;
    if (music && x > 190 && z > 280) continue;
    if (music && x < 134.2 && z > 286 && z < 308) continue;
    if (farrandHall && x > 425 && x < 429 && z > 284 && z < 311) continue;
    if (farrandHall && x < 407.2 && ((z > 270 && z < 286) || (z > 308 && z < 326))) continue;
    if (farrandHall && x > 456 && ((z > 270 && z < 286) || (z > 308 && z < 326))) continue;
    if (farrandHall && x > 438 && x < 445 && z > 284 && z < 311) continue;
    const arcade =
      farrandHall && x > 406 && x < 426 && (Math.abs(z - 284.7) < 0.25 || Math.abs(z - 310.2) < 0.25);
    if (music && z > 338) {
      // Teaching-wing south lights stay below the concert-hall eave.
      addOpenings(
        [
          { x: 128.8, z: 338.9 },
          { x: 152.6, z: 338.9 },
        ],
        datum,
        datum + 7.4,
        [],
        recesses,
        glass,
        1,
        datum + 1.11,
        frames,
        "standard",
        elevationAt,
      );
      continue;
    }
    addOpenings(
      [a, b],
      datum,
      datum + (music ? 8.68 : hallEave - 0.6),
      mains,
      recesses,
      glass,
      1,
      datum + (arcade ? 4.39 : 0.99),
      frames,
      music ? "standard" : "paired",
      elevationAt,
    );
  }
  addDoors(doors, ring, datum, mains, trim, glass, elevationAt);
  return true;
}

/**
 * Baker's south entrance. CU Living's baker_exterior_20160831_001_2
 * shows the flat projecting porch, grouped lights, and taller tiled ridge
 * behind. The porch and two wings follow the south returns of way 28775916.
 * Reuse the core wall, tile, trim and sash batches throughout.
 */
function addBaker(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  ring: Pt[],
  y0: number,
  glass: Bay[],
  grade: (x: number, z: number) => number,
) {
  const center = 258.5;
  const porch = 221.47;
  const recess = 217.07;
  const eave = 14.72;
  function rect(x: number, z: number, w: number, d: number) {
    return [
      { x: x - w / 2, z: z - d / 2 },
      { x: x + w / 2, z: z - d / 2 },
      { x: x + w / 2, z: z + d / 2 },
      { x: x - w / 2, z: z + d / 2 },
    ];
  }
  // Z is the southern face, Y the bottom of the course.
  function block(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: y0 + y, z: z - d },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  function light(x: number, y: number, z: number, w: number, h: number, frame = true) {
    if (frame) block(trim, x, y - 0.12, z + 0.14, w + 0.28, h + 0.26, 0.26);
    block(doors, x, y, z + 0.16, w, h, 0.1);
    // South-facing, so local negative Z (sash front) points toward the field.
    pushBay(glass, x, y0 + y + h / 2, z + 0.167, -1, 0, 0, -1, w - 0.11, h - 0.11, 1);
    if (w > 1.26) {
      block(doors, x, y, z + 0.199, 0.048, h, 0.05);
      block(doors, x, y + h / 2, z + 0.195, w, 0.044, 0.05);
    }
  }
  addWalls(walls, ring, y0 - 3, y0 + eave);
  // Separate roofs keep the open east and west courts free of roof fans.
  for (const side of [-1, 1]) {
    const x = center + side * 29.05;
    const end = side < 0 ? 228.25 : 228.74;
    const stack = center + side * 19.5;
    for (const z of [183, end - 5.88]) {
      const wing = rect(x, z, 32.3, 11.95);
      addCornice(trim, wing, y0 + eave);
      addHip(tile, wing, y0 + eave, 2.55, 0.63);
      const tip = rect(x + side * 16.7, z, 5.6, 7.62);
      addHip(tile, tip, y0 + eave, 1.3, 0.26);
    }
    for (const height of [3.42, 7.05, 10.55, 14.13]) {
      block(trim, x, height, end + 0.21, 31.7, 0.139, 0.37);
      const wallX = side < 0 ? 244.84 : 271.77;
      block(trim, wallX, height, end, 0.31, 0.139, end - 217);
    }
    // Upper gabled section and the paired vents above the two side returns.
    const gable = rect(stack, 202.8, 11.65, 28.12);
    addWalls(walls, gable, y0 + eave - 0.15, y0 + 17.54);
    addSouthGable(walls, gable, y0 + 17.54, 2.17, 0);
    const ridge = rect(stack, 202.8, 11.73, 28.44);
    for (const slope of [-1, 1]) {
      const outer = stack + slope * 5.97;
      const a = { x: outer, y: y0 + 17.56, z: ridge[0].z };
      const b = { x: stack, y: y0 + 19.77, z: ridge[0].z };
      tile.face([a, b, { ...b, z: ridge[2].z }, { ...a, z: ridge[2].z }], { x: slope, y: 1, z: 0 });
    }
    const vent = stack + side * 0.37;
    archedChimney(walls, trim, doors, vent, 216.91, y0 + 16.9, 3.7, 2.26, 4.85);
    // Four tall reading-room lights fill each setback.
    const wing = center + side * 9.2;
    block(trim, wing, 6.83, recess + 0.12, 8.03, 2.72, 0.29);
    for (const dx of [-2.93, -0.98, 0.98, 2.93]) {
      light(wing + dx, 7.05, recess, 1.57, 2.26, false);
      light(wing + dx, 3.87, recess, 1.19, 2.01);
      // Deep lower openings and their raised sandstone lintels.
      light(wing + dx, 1.18, recess, 1.05, 1.03, false);
      block(trim, wing + dx, 2.25, recess + 0.21, 1.34, 0.12, 0.29);
    }
    block(trim, wing, 3.07, recess + 0.19, 8.09, 0.14, 0.34);
    block(trim, wing, 9.63, recess + 0.26, 8.09, 0.166, 0.41);
    block(trim, wing, 11.33, recess + 0.19, 8.1, 0.154, 0.36);
    for (const dx of [-2.93, -0.98, 0.98, 2.93]) light(wing + dx, 11.55, recess, 1.19, 2.01);
    block(trim, wing, 14.55, recess + 0.19, 8.1, 0.154, 0.36);
  }
  const bridge = rect(center, 204.63, 27.14, 16.74);
  addWalls(walls, bridge, y0 + eave - 0.12, y0 + 17.26);
  addHip(tile, bridge, y0 + 17.26, 2.77, 0.45);
  block(trim, center, 17.08, 213.16, 27.12, 0.21, 0.37);
  for (const dx of [-11.54, -7.41, -3.29, 3.29, 7.41, 11.54]) light(center + dx, 15.13, 213.04, 1.1, 1.51);
  // Low roof of the projecting bays, with a raised central ventilation stack.
  block(trim, center, eave, porch, 10.38, 0.11, 8.63);
  block(trim, center, eave, recess, 27.1, 0.08, 4.12);
  archedChimney(walls, trim, doors, center, 213.38, y0 + 16.85, 3.44, 2.67, 4.55);

  // Three clerestory bays, the elongated central light, and entry below.
  block(trim, center, 13.61, porch + 0.24, 10.59, 0.24, 0.45);
  block(trim, center, 10.84, porch + 0.146, 6.6, 2.72, 0.32);
  for (const dx of [-2.08, 0, 2.08]) light(center + dx, 11.07, porch, 1.65, 2.21, false);
  block(trim, center, 7.54, porch + 0.146, 6.6, 2.72, 0.32);
  for (const dx of [-2.08, 0, 2.08]) light(center + dx, 7.77, porch, 1.65, 2.21, false);
  light(center, 3.16, porch, 1.89, 3.04);
  // Thin iron guard across the central upper door in CU Living's south elevation.
  for (const height of [3.29, 4.14]) block(doors, center, height, porch + 0.242, 2.29, 0.053, 0.062);
  for (let i = -7; i <= 7; i++) block(doors, center + i * 0.156, 3.16, porch + 0.234, 0.029, 1, 0.03);
  for (const side of [-1, 1]) block(doors, center + side * 1.1, 4.14, porch + 0.242, 0.052, 0.053, 0.31);
  block(trim, center, 6.44, porch + 0.33, 5.97, 0.25, 0.5);
  block(trim, center, 2.89, porch + 0.28, 9.67, 0.27, 0.48);
  for (const side of [-1, 1]) {
    light(center + side * 2.13, 4.04, porch, 1.18, 1.99);
    for (const dx of [2.08, 3.65]) light(center + side * dx, 0.73, porch, 1.25, 1.91);
    block(trim, center + side * 1.19, -0.25, porch + 0.25, 0.31, 3.15, 0.48);
    block(doors, center + side * 1.28, 1.98, porch + 0.34, 0.18, 0.49, 0.27);
    block(trim, center + side * 1.28, 2.04, porch + 0.346, 0.143, 0.34, 0.05);
  }
  block(doors, center, -0.23, porch + 0.121, 2.13, 3.09, 0.25);
  for (const side of [-1, 1]) {
    light(center + side * 0.505, 0.53, porch, 0.88, 1.96, false);
    block(trim, center + side * 0.114, 0.97, porch + 0.24, 0.042, 0.51, 0.11);
    // BHA's south-plaza photo shows limestone columns flanking the doors.
    block(trim, center + side * 2.55, -0.18, porch + 0.42, 0.42, 3.35, 0.42);
    block(trim, center + side * 2.55, 3.17, porch + 0.46, 0.58, 0.22, 0.5);
  }
  block(trim, center, 3.39, porch + 0.4, 6.15, 0.28, 0.52);
  bakerNorth(walls, tile, trim, doors, glass, y0);
  bakerWings(walls, tile, trim, doors, glass, y0, grade);
}

/**
 * North courtyard arcade. BHA Design's main-entry photo shows the
 * limestone central arch, two flanking arches, tiled pent roofs and
 * the shield over the inner doorway. Keep the court floor open.
 */
function bakerNorth(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  y0: number,
) {
  const z = 196.28;
  const face = z - 1.55;
  function block(bucket: Bucket, x: number, y: number, zz: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: y0 + y, z: zz },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  function northLight(x: number, y: number, w: number, h: number) {
    block(trim, x, y - 0.1, face - 0.2, w + 0.26, h + 0.22, 0.22);
    pushBay(glass, x, y0 + y + h / 2, face - 0.1, 1, 0, 0, 1, w, h, 1);
  }
  // Project the arcade into the north court so the arches read past the OSM wall.
  block(walls, 258.4, 0, face, 26.8, 6.55, 1.55);
  for (const x of [246.3, 251.15, 255.55, 261.25, 265.65, 270.5]) {
    block(trim, x, 0, face - 0.18, 0.72, 5.55, 0.42);
    block(trim, x, 5.55, face - 0.22, 0.92, 0.28, 0.5);
  }
  block(trim, 258.4, 6.42, face - 0.16, 27.1, 0.28, 0.48);
  block(trim, 258.4, 6.7, face - 0.12, 27.3, 0.16, 0.4);
  // Limestone surround, quoins and shield from BHA's north-entry photo.
  block(trim, 258.4, 0, face - 0.28, 6.35, 6.85, 0.42);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++)
      block(trim, 258.4 + side * 2.72, 0.35 + i * 0.82, face - 0.42, 0.72, 0.38, 0.28);
  }
  northArch(trim, doors, 258.4, y0, face - 0.08, 3.55, 5.35, 0, -1);
  block(doors, 258.4, 0.08, face - 0.16, 1.85, 3.05, 0.16);
  pushBay(glass, 258.4, y0 + 1.55, face - 0.2, 1, 0, 0, 1, 1.55, 2.55, 1);
  block(trim, 258.4, 5.72, face - 0.34, 1.25, 1.45, 0.2);
  block(trim, 258.4, 6.95, face - 0.3, 6.55, 0.22, 0.38);
  block(tile, 258.4, 7.12, face - 0.55, 6.85, 0.16, 1.15);
  for (const x of [248.7, 268.1]) northArch(trim, doors, x, y0, face - 0.04, 3.15, 4.55, 0, -1);
  for (const x of [253.35, 263.45]) {
    northArch(trim, doors, x, y0, face - 0.04, 2.55, 4.15, 0, -1);
    block(tile, x, 4.55, face - 1.15, 4.55, 0.18, 1.35);
  }
  for (const x of [248.7, 253.35, 263.45, 268.1]) northLight(x, 7.15, 1.15, 1.85);
  for (const x of [248.7, 253.35, 258.4, 263.45, 268.1]) northLight(x, 9.35, 1.12, 1.72);
  for (const x of [248.7, 253.35, 258.4, 263.45, 268.1]) northLight(x, 12.55, 1.12, 1.72);
  block(trim, 258.4, 14.45, face - 0.08, 26.9, 0.18, 0.42);
}

function bakerWings(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  y0: number,
  grade: (x: number, z: number) => number,
) {
  // Wing-end entries from BHA's landscape photo: arched limestone
  // surround, stacked lights and a small tiled gable.
  for (const side of [-1, 1] as const) {
    const x = side < 0 ? 232.92 : 283.91;
    const z = side < 0 ? 202.86 : 203.04;
    const y = grade(x, z);
    const outward = side;
    northArch(trim, doors, x, y, z, 2.35, 3.85, outward, 0);
    addBox(
      doors,
      { x: x + outward * 0.08, y: y + 0.06, z: z - 0.85 },
      { x: outward * 0.14, y: 0, z: 0 },
      { x: 0, y: 2.85, z: 0 },
      { x: 0, y: 0, z: 1.7 },
    );
    pushBay(glass, x + outward * 0.16, y + 1.48, z, 0, 1, -outward, 0, 1.35, 2.35, 1);
    for (const h of [4.55, 7.55, 10.35]) {
      addBox(
        trim,
        { x: x + outward * 0.12, y: y + h - 0.12, z: z - 0.72 },
        { x: outward * 0.2, y: 0, z: 0 },
        { x: 0, y: 2.05, z: 0 },
        { x: 0, y: 0, z: 1.44 },
      );
      pushBay(glass, x + outward * 0.18, y + h + 0.85, z, 0, 1, -outward, 0, 1.05, 1.72, 1);
    }
    addBox(
      trim,
      { x: x - 0.15, y: y + 12.15, z: z - 1.55 },
      { x: 0.3, y: 0, z: 0 },
      { x: 0, y: 0.22, z: 0 },
      { x: 0, y: 0, z: 3.1 },
    );
    const gable = [
      { x: x - 1.7, z: z - 2.4 },
      { x: x + 1.7, z: z - 2.4 },
      { x: x + 1.7, z: z + 2.4 },
      { x: x - 1.7, z: z + 2.4 },
    ];
    addSouthGable(tile, gable, y + 12.2, 1.15, 0.18);
  }
  // North gable chimneys matching the capped stacks in the courtyard photos.
  for (const x of [216.4, 300.6]) archedChimney(walls, trim, doors, x, 179.55, y0 + 11.2, 2.42, 2.28, 5.15);
  for (const side of [-1, 1] as const) {
    const x = side < 0 ? 232.92 : 283.91;
    const z = side < 0 ? 202.86 : 203.04;
    archedChimney(walls, trim, doors, x + side * 6.4, z, grade(x, z) + 11.35, 2.28, 2.18, 4.85);
  }
}

function northArch(
  trim: Bucket,
  doors: Bucket,
  x: number,
  y0: number,
  z: number,
  w: number,
  h: number,
  ox: number,
  oz: number,
) {
  const along = ox === 0 ? 1 : 0;
  addBox(
    doors,
    {
      x: x - (along ? w / 2 : 0.1) + ox * 0.02,
      y: y0,
      z: z - (along ? 0.1 : w / 2) + oz * 0.02,
    },
    { x: along ? w : 0.2, y: 0, z: 0 },
    { x: 0, y: h * 0.62, z: 0 },
    { x: 0, y: 0, z: along ? 0.2 : w },
  );
  for (let i = 0; i < 10; i++) {
    const a0 = (i * Math.PI) / 10;
    const a1 = ((i + 1) * Math.PI) / 10;
    const r0 = w * 0.5;
    const r1 = w * 0.5 + 0.28;
    const p = (a: number, r: number) => ({
      x: x + Math.cos(a) * r * (along ? 1 : 0) + ox * 0.12,
      y: y0 + h * 0.62 + Math.sin(a) * r * 0.72,
      z: z + Math.cos(a) * r * (along ? 0 : 1) + oz * 0.12,
    });
    trim.face([p(a0, r0), p(a0, r1), p(a1, r1), p(a1, r0)], { x: ox, y: 0.2, z: oz });
  }
}

// The south extension and field elevation of Imig share a tall concert
// volume. Sizes are inferred from CU Music's two exterior views, fitted
// inside the existing OSM outline. Keep the original west and north walls.
function musicWing(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  grade: (x: number, z: number) => number,
) {
  const base = grade(162, 338.84);
  function block(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: base + y - h / 2, z: z - d / 2 },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  function volume(x0: number, x1: number, z0: number, z1: number, h: number, rise: number) {
    const ring = [
      { x: x0, z: z0 },
      { x: x1, z: z0 },
      { x: x1, z: z1 },
      { x: x0, z: z1 },
    ];
    addWalls(walls, ring, base - 3.2, base + h);
    addSouthGable(tile, ring, base + h, rise, 0.15);
    for (const x of [x0, x1]) block(doors, x, h, z0 + (z1 - z0) / 2, 0.25, 0.17, z1 - z0 + 0.2);
  }
  // Teaching wing stays lower and tiled. The concert hall, fly tower and
  // recital rooms rise behind the Wardenburg stair curtain.
  volume(128.8, 152.7, 318.4, 338.92, 8.55, 1.72);
  volume(153, 175.8, 273.5, 338.98, 16.6, 2.35);
  volume(175.8, 184.1, 302.5, 338.79, 8.84, 1.32);
  volume(175.9, 191.2, 274.7, 286.6, 7.3, 1.24);
  volume(159, 181, 286, 319, 21.6, 1.55);
  volume(176, 190.6, 287, 328, 17.2, 1.85);
  volume(184, 199.08, 317.56, 338.72, 10.15, 1.62);
  volume(181, 197.32, 282.79, 311.92, 10.32, 1.72);
  function south(x: number, y: number, w: number, h: number, z: number) {
    block(trim, x, y, z, w + 0.34, h + 0.35, 0.245);
    pushBay(glass, x, base + y, z + 0.13, -1, 0, 0, -1, w, h, 1);
  }
  function east(z: number, y: number, w: number, h: number, x: number) {
    block(trim, x, y, z, 0.33, h + 0.37, w + 0.38);
    pushBay(glass, x + 0.18, base + y, z, 0, 1, -1, 0, w, h, 1);
  }
  // South arcade and the limestone stair curtain from CU Music's
  // Wardenburg photos. Keep the projecting glass inside z=339.55.
  block(doors, 164.3, 1.8, 339.07, 21.4, 3.8, 0.23);
  for (const x of [154, 157.7, 161.95, 166.2, 170.5, 175.2]) block(walls, x, 1.69, 339.1, 0.86, 4.13, 0.39);
  for (const x of [159.7, 164.13, 168.4, 172.92]) south(x, 1.53, 2.21, 2.78, 339.14);
  block(trim, 159.72, 9.35, 339.22, 6.15, 12.35, 0.42);
  block(trim, 159.72, 3.18, 339.28, 6.35, 0.42, 0.5);
  block(trim, 159.72, 2.62, 339.34, 6.45, 0.38, 0.52);
  pushBay(glass, 159.72, base + 9.35, 339.49, -1, 0, 0, -1, 5.35, 11.55, 1);
  for (const x of [158.05, 159.72, 161.39]) block(doors, x, 9.35, 339.5, 0.07, 11.45, 0.05);
  for (const y of [5.55, 7.55, 9.55, 11.55, 13.55]) block(doors, 159.72, y, 339.5, 5.35, 0.06, 0.05);
  for (const x of [164.45, 167.24, 170.03, 172.82])
    for (const h of [6.21, 12.7]) south(x, h, 1.06, 2.27, 339.04);
  // Teaching-wing chimneys from the Wardenburg expansion photos.
  for (const x of [136.4, 146.8]) {
    archedChimney(walls, trim, doors, x, 336.2, base + 8.15, 1.35, 1.22, 2.55);
  }
  for (const x of [138.2, 149.6]) {
    south(x, 2.15, 1.18, 2.05, 339.02);
    south(x, 5.35, 1.18, 2.05, 339.02);
  }
  south(192.4, 5.17, 3.73, 6.39, 338.86);
  for (const x of [177.65, 180.15, 182.65]) for (const y of [2.33, 5.81]) south(x, y, 1.25, 2.1, 338.99);
  south(155.89, 12.3, 1.04, 2.43, 339.04);
  for (const z of [321.09, 328.05, 335.01]) {
    block(trim, 199.23, 4.48, z, 0.61, 7.36, 3.92);
    east(z, 4.92, 3.33, 6.14, 199.43);
    for (const dz of [-0.82, 0.82]) block(doors, 199.48, 4.92, z + dz, 0.05, 6.05, 0.07);
    for (const y of [3.15, 4.92, 6.7]) block(doors, 199.48, y, z, 0.05, 0.07, 3.2);
  }
  for (const z of [285.01, 307.4]) east(z, 2.16, 2.16, 4.45, 197.64);
  // Field-facing entry pavilion and the south arched opening.
  block(walls, 197.85, 2.15, 313.55, 1.55, 4.3, 3.4);
  addSouthGable(
    tile,
    [
      { x: 196.9, z: 311.7 },
      { x: 199.15, z: 311.7 },
      { x: 199.15, z: 315.4 },
      { x: 196.9, z: 315.4 },
    ],
    base + 4.3,
    1.05,
    0.12,
  );
  east(313.55, 1.55, 1.85, 2.55, 198.85);
  northArch(trim, doors, 198.55, base, 284.55, 2.15, 3.55, 1, 0);
  // The lower roof and paired lights occupy the return between the east
  // rehearsal rooms. Keep the walking recess open.
  block(doors, 191.49, 0.54, 314.76, 0.14, 4.11, 4.91);
  for (const z of [313.7, 315.83]) east(z, 0.56, 1.67, 3.61, 191.51);
  block(trim, 191.51, 2.97, 314.76, 0.48, 0.46, 5.24);
  block(tile, 191.55, 3.29, 314.76, 0.63, 0.28, 5.29);
  for (const z of [284.98, 307.53]) east(z, 7.16, 1.58, 2.48, 197.51);
  // The central bays sit on a slight bow. Keep the upper row proud of
  // the curved wall instead of sinking back into the original footprint.
  block(walls, 198.2, 7.57, 296.62, 2.18, 3.65, 16.59);
  block(tile, 198.17, 9.53, 296.62, 2.73, 0.39, 16.84);
  for (let i = 0; i < 5; i++) east(290.18 + i * 2.96, 7.77, 1.05, 1.52, 199.34);
  // Recessed display bays and carved heads facing Farrand Field.
  block(walls, 198.41, 1.7, 296.62, 1.71, 8.21, 16.59);
  block(trim, 199.3, 5.63, 296.62, 0.47, 0.27, 16.93);
  for (let i = -2; i <= 2; i++) {
    block(trim, 199.32, 2.09, 296.62 + i * 3.21, 0.26, 6.98, 0.19);
    block(trim, 199.31, 5.34, 296.62 + i * 3.21, 0.43, 0.38, 0.56);
  }
  for (let i = -1.5; i < 2; i++) {
    const z = 296.62 + i * 3.21;
    block(trim, 199.34, 4.53, z, 0.22, 0.19, 2.7);
    for (let j = -2; j <= 2; j++) block(doors, 199.33, 4.97, z + j * 0.49, 0.12, 0.56, 0.35);
  }
  for (const z of [292, 296, 300, 304]) east(z, 14.37, 0.99, 2.12, 190.65);
  for (const z of [293, 298, 303, 308]) east(z, 18.94, 1.02, 1.96, 181.08);
}

// Farrand's inner west court has a shallow curved central bay. Keep trim
// close to the surveyed arc so the camera and the front walk stay clear.
function farrandCourt(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  grade: (x: number, z: number) => number,
  top: number,
) {
  const base = grade(426.49, 298.08);
  const volume = [
    { x: 426.6, z: 293.25 },
    { x: 431, z: 293.25 },
    { x: 431, z: 302.32 },
    { x: 426.6, z: 302.32 },
  ];
  addWalls(walls, volume, base - 0.8, top + 1.41);
  addHip(tile, volume, top + 1.41, 1.32, 0.16);
  farrandWest(walls, tile, trim, doors, glass, grade, top);
  farrandEast(walls, tile, trim, doors, glass, grade, top);
  function part(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: base + y - h / 2, z: z - d / 2 },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  for (const y of [3.83, 7.04, 10.5]) {
    part(trim, 426.44, y, 297.83, 0.36, 0.22, 9.27);
    for (const dz of [-2.77, 0, 2.77]) {
      const z = 297.83 + dz;
      part(trim, 426.42, y + 1.53, z, 0.19, 2.4, 1.73);
      pushBay(glass, 426.306, base + y + 1.53, z, 0, -1, 1, 0, 1.49, 2.14, 1);
    }
  }
  part(trim, 426.28, 13.47, 297.83, 0.54, 0.32, 9.47);
  // Balustrade beneath the main upper bay.
  for (const y of [4.14, 5.17]) part(trim, 426.15, y, 297.83, 0.33, 0.14, 4.73);
  for (let i = -6; i <= 6; i++) part(trim, 426.15, 4.65, 297.83 + i * 0.37, 0.12, 0.99, 0.105);
  for (const dz of [-2.9, -1.48, 1.48, 2.9]) part(trim, 426.41, 1.83, 298.08 + dz, 0.42, 4.02, 0.29);
  part(doors, 426.33, 3.53, 298.08, 0.27, 0.49, 4.6);
  // Shaded arched lights facing into the court from each return.
  for (const side of [-1, 1]) {
    const z = side > 0 ? 284.8 : 310.11;
    for (const x of [408.6, 412.1, 415.6, 419.1, 422.6]) {
      part(trim, x, 1.76, z, 2.45, 2.27, 0.28);
      pushBay(glass, x, base + 1.77, z + side * 0.158, -side, 0, 0, -side, 2.13, 2.07, 1);
      for (let i = 0; i < 12; i++) {
        function pt(n: number, r: number) {
          const angle = (n * Math.PI) / 12;
          return {
            x: x + Math.cos(angle) * r,
            y: base + 2.84 + Math.sin(angle) * r * 0.68,
            z: z + side * 0.163,
          };
        }
        const outward = { x: 0, y: 0, z: side };
        trim.face([pt(i, 1.09), pt(i, 1.24), pt(i + 1, 1.24), pt(i + 1, 1.09)], outward);
        doors.face([pt(i, 0), pt(i, 1.09), pt(i + 1, 1.09)], outward);
      }
    }
  }
}

/**
 * Farrand's west court stays recognizable behind the work fence:
 * capped chimneys, gable loggias and the arched ground openings from
 * the 2013 west-side photo. Keep balcony trim inside x=427.41.
 */
function farrandWest(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  grade: (x: number, z: number) => number,
  top: number,
) {
  function chimney(x: number, z: number) {
    const y = grade(x, z);
    archedChimney(walls, trim, doors, x, z, y + 11.85, 2.55, 2.38, 7.45);
  }
  chimney(399.4, 266.2);
  chimney(399.6, 328.4);
  chimney(400.15, 277.4);
  chimney(400.25, 317.6);
  chimney(433.2, 265.4);
  chimney(433.4, 329.1);
  chimney(418.6, 259.4);
  chimney(418.8, 335.4);
  for (const z of [277.4, 317.6]) {
    const y = grade(405.9, z);
    addBox(
      walls,
      { x: 403.4, y: top - 0.35, z: z - 3.85 },
      { x: 3.7, y: 0, z: 0 },
      { x: 0, y: 5.35, z: 0 },
      { x: 0, y: 0, z: 7.7 },
    );
    westGable(tile, 403.15, 407.45, z, top + 4.85, 1.85, 4.05);
    for (const dz of [-1.35, 1.35]) {
      northArch(trim, doors, 405.85, top - 0.55, z + dz, 2.05, 3.15, -1, 0);
      pushBay(glass, 405.7, top + 1.05, z + dz, 0, -1, 1, 0, 1.45, 2.15, 1);
    }
    addBox(
      trim,
      { x: 405.55, y: top - 0.7, z: z - 2.55 },
      { x: 0.28, y: 0, z: 0 },
      { x: 0, y: 0.16, z: 0 },
      { x: 0, y: 0, z: 5.1 },
    );
    for (let i = -5; i <= 5; i++)
      addBox(
        trim,
        { x: 405.52, y: top - 1.6, z: z + i * 0.42 },
        { x: 0.12, y: 0, z: 0 },
        { x: 0, y: 0.9, z: 0 },
        { x: 0, y: 0, z: 0.1 },
      );
    for (const h of [1.15, 4.55, 7.95, 11.35]) {
      for (const dz of [-2.15, 0, 2.15]) {
        addBox(
          trim,
          { x: 405.72, y: y + h - 0.1, z: z + dz - 0.7 },
          { x: 0.18, y: 0, z: 0 },
          { x: 0, y: 2.15, z: 0 },
          { x: 0, y: 0, z: 1.4 },
        );
        pushBay(glass, 405.62, y + h + 0.95, z + dz, 0, -1, 1, 0, 1.12, 1.85, 1);
      }
    }
    northArch(trim, doors, 405.9, y, z, 2.45, 3.45, -1, 0);
  }
  // West court returns keep the arched ground lights readable from the field.
  for (const z of [284.75, 310.15]) {
    const y = grade(412, z);
    addBox(
      trim,
      { x: 406.2, y: y + 3.55, z: z - 0.18 },
      { x: 20.4, y: 0, z: 0 },
      { x: 0, y: 0.16, z: 0 },
      { x: 0, y: 0, z: 0.36 },
    );
  }
}

function westGable(
  tile: Bucket,
  x0: number,
  x1: number,
  z: number,
  yEave: number,
  rise: number,
  half: number,
) {
  const mid = (x0 + x1) / 2;
  const yR = yEave + rise;
  tile.face(
    [
      { x: x0, y: yEave, z: z - half },
      { x: x0, y: yEave, z: z + half },
      { x: mid, y: yR, z: z + half },
      { x: mid, y: yR, z: z - half },
    ],
    { x: -1, y: 0.75, z: 0 },
  );
  tile.face(
    [
      { x: x1, y: yEave, z: z + half },
      { x: x1, y: yEave, z: z - half },
      { x: mid, y: yR, z: z - half },
      { x: mid, y: yR, z: z + half },
    ],
    { x: 1, y: 0.75, z: 0 },
  );
  tile.face(
    [
      { x: x0, y: yEave, z: z + half },
      { x: x1, y: yEave, z: z + half },
      { x: mid, y: yR, z: z + half },
      { x: mid, y: yR, z: z + half },
    ],
    { x: 0, y: 0.25, z: 1 },
  );
  tile.face(
    [
      { x: x1, y: yEave, z: z - half },
      { x: x0, y: yEave, z: z - half },
      { x: mid, y: yR, z: z - half },
      { x: mid, y: yR, z: z - half },
    ],
    { x: 0, y: 0.25, z: -1 },
  );
}

/**
 * East court mirrors the west courtyard language from the 2013 west-side
 * photo: gable loggias, arched ground openings and capped chimneys.
 * Commons has no dedicated east elevation, so counts stay conservative.
 */
function farrandEast(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  grade: (x: number, z: number) => number,
  top: number,
) {
  for (const [x, z] of [
    [467.4, 266.4],
    [467.6, 328.6],
    [448.8, 259.6],
    [449.1, 335.2],
  ] as const) {
    archedChimney(walls, trim, doors, x, z, grade(x, z) + 11.85, 2.55, 2.38, 7.45);
  }
  archedChimney(walls, trim, doors, 466.9, 277.6, grade(466.9, 277.6) + 11.85, 2.55, 2.38, 7.45);
  archedChimney(walls, trim, doors, 467.0, 317.8, grade(467.0, 317.8) + 11.85, 2.55, 2.38, 7.45);
  for (const z of [277.6, 317.8]) {
    const y = grade(460.4, z);
    addBox(
      walls,
      { x: 458.4, y: top - 0.35, z: z - 3.85 },
      { x: 3.7, y: 0, z: 0 },
      { x: 0, y: 5.35, z: 0 },
      { x: 0, y: 0, z: 7.7 },
    );
    eastGable(tile, 458.15, 462.45, z, top + 4.85, 1.85, 4.05);
    for (const dz of [-1.35, 1.35]) {
      northArch(trim, doors, 460.55, top - 0.55, z + dz, 2.05, 3.15, 1, 0);
      pushBay(glass, 460.7, top + 1.05, z + dz, 0, 1, -1, 0, 1.45, 2.15, 1);
    }
    for (const h of [1.15, 4.55, 7.95, 11.35]) {
      for (const dz of [-2.15, 0, 2.15]) {
        addBox(
          trim,
          { x: 460.48, y: y + h - 0.1, z: z + dz - 0.7 },
          { x: 0.18, y: 0, z: 0 },
          { x: 0, y: 2.15, z: 0 },
          { x: 0, y: 0, z: 1.4 },
        );
        pushBay(glass, 460.58, y + h + 0.95, z + dz, 0, 1, -1, 0, 1.12, 1.85, 1);
      }
    }
    northArch(trim, doors, 460.5, y, z, 2.45, 3.45, 1, 0);
  }
  for (const z of [284.85, 310.25]) {
    const y = grade(452, z);
    addBox(
      trim,
      { x: 443.6, y: y + 3.55, z: z - 0.18 },
      { x: 20.2, y: 0, z: 0 },
      { x: 0, y: 0.16, z: 0 },
      { x: 0, y: 0, z: 0.36 },
    );
    for (const x of [446.4, 449.9, 453.4, 456.9]) {
      northArch(trim, doors, x, y, z, 2.25, 3.15, 0, z > 297 ? 1 : -1);
      pushBay(glass, x, y + 1.72, z + (z > 297 ? 0.16 : -0.16), z > 297 ? -1 : 1, 0, 0, z > 297 ? -1 : 1, 1.85, 1.95, 1);
    }
  }
}

function eastGable(
  tile: Bucket,
  x0: number,
  x1: number,
  z: number,
  yEave: number,
  rise: number,
  half: number,
) {
  westGable(tile, x0, x1, z, yEave, rise, half);
}

function rect(x: number, z: number, w: number, d: number): Pt[] {
  return [
    { x: x - w / 2, z: z - d / 2 },
    { x: x + w / 2, z: z - d / 2 },
    { x: x + w / 2, z: z + d / 2 },
    { x: x - w / 2, z: z + d / 2 },
  ];
}

/**
 * Roof the Farrand wings and leave both courtyard floors open. A single
 * hip over the OSM ring would lid the west and east courts.
 */
function farrandRoofs(tile: Bucket, eave: number) {
  const wings: [number, number, number, number, number][] = [
    [412.7, 271.35, 29.2, 26.7, 2.85],
    [415.75, 323.6, 35.3, 26.9, 2.85],
    [450.0, 271.55, 37.5, 26.8, 2.85],
    [451.05, 323.65, 35.5, 26.8, 2.85],
    [435.3, 297.5, 16.2, 49.4, 2.55],
  ];
  for (const [x, z, w, d, rise] of wings) addHip(tile, rect(x, z, w, d), eave, rise, 0.52);
  westGable(tile, 398.3, 406.4, 277.4, eave + 0.08, 2.15, 4.55);
  westGable(tile, 398.3, 406.4, 317.6, eave + 0.08, 2.15, 4.55);
  eastGable(tile, 459.8, 468.5, 277.6, eave + 0.08, 2.15, 4.55);
  eastGable(tile, 459.8, 468.5, 317.8, eave + 0.08, 2.15, 4.55);
}

/** Klauder dovecote stack: sandstone shaft, arched vents, limestone cap. */
function archedChimney(
  walls: Bucket,
  trim: Bucket,
  doors: Bucket,
  x: number,
  z: number,
  y: number,
  w: number,
  d: number,
  h: number,
) {
  addBox(walls, { x: x - w / 2, y, z: z - d / 2 }, { x: w, y: 0, z: 0 }, { x: 0, y: h, z: 0 }, { x: 0, y: 0, z: d });
  addBox(
    trim,
    { x: x - w / 2 - 0.12, y: y + h - 0.08, z: z - d / 2 - 0.12 },
    { x: w + 0.24, y: 0, z: 0 },
    { x: 0, y: 0.22, z: 0 },
    { x: 0, y: 0, z: d + 0.24 },
  );
  addHip(trim, rect(x, z, w + 0.18, d + 0.18), y + h + 0.12, 0.38, 0.08);
  const ventY = y + h - 1.55;
  const openings = w > 2.1 ? [-0.62, 0, 0.62] : [-0.38, 0.38];
  for (const dx of openings) {
    addBox(
      doors,
      { x: x + dx - 0.22, y: ventY, z: z - d / 2 - 0.04 },
      { x: 0.44, y: 0, z: 0 },
      { x: 0, y: 0.92, z: 0 },
      { x: 0, y: 0, z: 0.12 },
    );
    addBox(
      doors,
      { x: x + dx - 0.22, y: ventY, z: z + d / 2 - 0.08 },
      { x: 0.44, y: 0, z: 0 },
      { x: 0, y: 0.92, z: 0 },
      { x: 0, y: 0, z: 0.12 },
    );
    for (let i = 0; i < 8; i++) {
      const a0 = (i * Math.PI) / 8;
      const a1 = ((i + 1) * Math.PI) / 8;
      const p = (a: number, r: number, face: number) => ({
        x: x + dx + Math.cos(a) * r,
        y: ventY + 0.92 + Math.sin(a) * r * 0.72,
        z: z + face,
      });
      trim.face(
        [p(a0, 0.22, -d / 2 - 0.05), p(a0, 0.34, -d / 2 - 0.05), p(a1, 0.34, -d / 2 - 0.05), p(a1, 0.22, -d / 2 - 0.05)],
        { x: 0, y: 0.2, z: -1 },
      );
      trim.face(
        [p(a0, 0.22, d / 2 + 0.05), p(a1, 0.22, d / 2 + 0.05), p(a1, 0.34, d / 2 + 0.05), p(a0, 0.34, d / 2 + 0.05)],
        { x: 0, y: 0.2, z: 1 },
      );
    }
  }
}
