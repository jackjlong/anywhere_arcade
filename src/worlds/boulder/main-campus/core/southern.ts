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
    addBaker(walls, tile, trim, doors, ring, base, glass);
    // The three-part courtyard facade has its own window spacing.
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length];
      // Keep the long north/south returns at x=244.84 and 271.77 glazed.
      const insidePorch = Math.min(a.x, b.x) >= 244.8 && Math.max(a.x, b.x) <= 271.8;
      if (insidePorch && Math.min(a.z, b.z) > 216.8 && Math.abs(a.z - b.z) < 5) continue;
      addOpenings([a, b], base, base + 10.8, mains, recesses, glass, 1, base + 0.95, frames);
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
    mass(walls, tile, trim, ring, y0, datum - y0 + hallEave, Math.min(4.2, 2.6 + hallEave * 0.08));
    farrandCourt(walls, tile, trim, doors, glass, elevationAt, datum + hallEave);
  }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length];
    const x = (a.x + b.x) / 2,
      z = (a.z + b.z) / 2;
    if (music && x > 190 && z > 280) continue;
    if (farrandHall && x > 425 && x < 429 && z > 284 && z < 311) continue;
    const arcade =
      farrandHall && x > 406 && x < 426 && (Math.abs(z - 284.7) < 0.25 || Math.abs(z - 310.2) < 0.25);
    if (music && z > 338) {
      addOpenings(
        [{ x: 153, z: 338.9 }, b],
        datum,
        datum + 8.7,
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
) {
  const center = 258.5;
  const porch = 221.47;
  const recess = 217.07;
  const eave = 11.42;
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
    for (const height of [3.42, 10.83]) {
      block(trim, x, height, end + 0.21, 31.7, 0.139, 0.37);
      const wallX = side < 0 ? 244.84 : 271.77;
      block(trim, wallX, height, end, 0.31, 0.139, end - 217);
    }
    // Upper gabled section and the paired vents above the two side returns.
    const gable = rect(stack, 202.8, 11.65, 28.12);
    addWalls(walls, gable, y0 + eave - 0.15, y0 + 14.24);
    addSouthGable(walls, gable, y0 + 14.24, 2.17, 0);
    const ridge = rect(stack, 202.8, 11.73, 28.44);
    for (const slope of [-1, 1]) {
      const outer = stack + slope * 5.97;
      const a = { x: outer, y: y0 + 14.26, z: ridge[0].z };
      const b = { x: stack, y: y0 + 16.47, z: ridge[0].z };
      tile.face([a, b, { ...b, z: ridge[2].z }, { ...a, z: ridge[2].z }], { x: slope, y: 1, z: 0 });
    }
    const vent = stack + side * 0.37;
    block(walls, vent, 14.21, 216.91, 3.7, 4.39, 2.26);
    for (const dx of [-1.01, 0, 1.01]) block(doors, vent + dx, 17.02, 216.99, 0.63, 1.05, 0.19);
    block(trim, vent, 18.37, 217.05, 3.88, 0.23, 2.51);
    block(tile, vent, 18.59, 217.13, 4.08, 0.15, 2.65);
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
  }
  const bridge = rect(center, 204.63, 27.14, 16.74);
  addWalls(walls, bridge, y0 + eave - 0.12, y0 + 13.96);
  addHip(tile, bridge, y0 + 13.96, 2.77, 0.45);
  block(trim, center, 13.78, 213.16, 27.12, 0.21, 0.37);
  for (const dx of [-11.54, -7.41, -3.29, 3.29, 7.41, 11.54]) light(center + dx, 11.83, 213.04, 1.1, 1.51);
  // Low roof of the projecting bays, with a raised central ventilation stack.
  block(trim, center, eave, porch, 10.38, 0.11, 8.63);
  block(trim, center, eave, recess, 27.1, 0.08, 4.12);
  block(walls, center, 13.79, 213.38, 3.44, 3.01, 2.67);
  block(trim, center, 16.64, 213.48, 3.62, 0.18, 2.85);
  block(tile, center, 16.82, 213.51, 3.73, 0.12, 2.92);
  block(doors, center, 14.06, 213.41, 0.39, 1.96, 0.13);

  // Three clerestory bays, the elongated central light, and entry below.
  block(trim, center, 10.31, porch + 0.24, 10.59, 0.24, 0.45);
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
  // Fly tower, recital hall and lower east rehearsal rooms. Leave the
  // mapped service recess between z=312 and 317 clear.
  volume(153, 175.8, 273.5, 338.98, 16.6, 2.1);
  volume(175.8, 184.1, 302.5, 338.79, 8.84, 1.32);
  volume(175.9, 191.2, 274.7, 286.6, 7.3, 1.24);
  volume(159, 181, 286, 319, 21.6, 1.4);
  volume(176, 190.6, 287, 328, 17, 1.35);
  volume(184, 199.08, 317.56, 338.72, 10.15, 1.48);
  volume(181, 197.32, 282.79, 311.92, 10.32, 1.55);
  function south(x: number, y: number, w: number, h: number, z: number) {
    block(trim, x, y, z, w + 0.34, h + 0.35, 0.245);
    pushBay(glass, x, base + y, z + 0.13, -1, 0, 0, -1, w, h, 1);
  }
  function east(z: number, y: number, w: number, h: number, x: number) {
    block(trim, x, y, z, 0.33, h + 0.37, w + 0.38);
    pushBay(glass, x + 0.18, base + y, z, 0, 1, -1, 0, w, h, 1);
  }
  // Tall framed stair window over the arcade. Pair two stacked sashes
  // so the glazing carries the narrow, repeating divisions of the photo.
  block(doors, 164.3, 1.8, 339.07, 21.4, 3.8, 0.23);
  for (const x of [154, 157.7, 161.95, 166.2, 170.5, 175.2]) block(walls, x, 1.69, 339.1, 0.86, 4.13, 0.39);
  for (const x of [159.7, 164.13, 168.4, 172.92]) south(x, 1.53, 2.21, 2.78, 339.14);
  block(trim, 159.72, 9.26, 339.25, 5.87, 11.86, 0.46);
  for (const s of [-1, 1])
    for (const h of [6.96, 12.06])
      pushBay(glass, 159.72 + s * 1.19, base + h, 339.496, -1, 0, 0, -1, 2.36, 5.07, 1);
  for (const x of [164.45, 167.24, 170.03, 172.82])
    for (const h of [6.21, 12.7]) south(x, h, 1.06, 2.27, 339.04);
  south(192.4, 5.17, 3.73, 6.39, 338.86);
  for (const x of [177.65, 180.15, 182.65]) for (const y of [2.33, 5.81]) south(x, y, 1.25, 2.1, 338.99);
  south(155.89, 12.3, 1.04, 2.43, 339.04);
  for (const z of [321.09, 328.05, 335.01]) {
    block(trim, 199.23, 4.48, z, 0.61, 7.36, 3.92);
    east(z, 4.92, 3.33, 6.14, 199.43);
  }
  for (const z of [285.01, 307.4]) east(z, 2.16, 2.16, 4.45, 197.64);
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
