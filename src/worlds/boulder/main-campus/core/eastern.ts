import {
  type Bucket,
  type Pt,
  type Bay,
  type Facade,
  addBox,
  addWalls,
  addCornice,
  addPyramid,
  mass,
  clipX,
  clipZ,
  pushBay,
  addOpenings,
  addDoors,
  square,
  groundOf,
} from "./facade.ts";

export function eastern(f: Facade): boolean {
  const { building, ring, y0, elevationAt, walls, tile, trim, doors, recesses, glass, frames } = f;
  if (building.name === "Indoor Practice Facility and Parking Garage") {
    practiceHall(walls, tile, trim, doors, glass, ring, y0);
    return true;
  }

  if (building.name !== "Duane Physics and Astrophysics") return false;
  // The narrow connector to the tower is part of the collision ring.
  addGamow(walls, trim, tile, glass, elevationAt(257.74, 55.91));
  // Separate the low teaching wing from the square tower so that its
  // tiled hip cannot protrude through the windows of the high rise.
  const mainsForDuane = building.entrances.filter((p) => p.kind === "main");
  const wing = clipX(clipZ(ring, 75.85, "ge"), 272.46, "le");
  const east = clipX(ring, 272.46, "ge");
  const base = elevationAt(277.53, 68.59);
  const neck = [
    { x: 255.74, z: 73.85 },
    { x: 259.68, z: 73.85 },
    { x: 259.68, z: 75.98 },
    { x: 255.74, z: 75.98 },
  ];
  mass(walls, tile, trim, neck, base - 1, 8, 1);
  for (const low of [wing, east]) {
    mass(
      walls,
      tile,
      trim,
      low,
      groundOf(low, elevationAt),
      base - groundOf(low, elevationAt) + (low === wing ? 8.3 : 13.9),
      2.9,
    );
    addOpenings(
      low,
      base,
      base + (low === wing ? 8 : 13.6),
      mainsForDuane,
      recesses,
      glass,
      1,
      base + 1,
      frames,
      "gallery",
      elevationAt,
    );
  }
  addDoors(doors, ring, base, mainsForDuane, trim, glass, elevationAt);

  return true;
}

export function championsTower({ walls, trim, tile, recesses, glass, frames, datum }: Facade) {
  const tower = square({ x: 444.8, z: -198.7 }, 8.48);
  addWalls(walls, tower, datum + 29, datum + 42.2);
  addCornice(trim, tower, datum + 42.2);
  addPyramid(tile, tower, datum + 42.2, 2.8, 0.34);
  addOpenings(tower, datum + 32, datum + 42, [], recesses, glass, 1, datum + 32.7, frames);
}

// CU Athletics 2018 guide, p. 15. The gable is the full width of the field.
// OSM parts 1348157845 and 1348572722 set the roof and tower heights.
function practiceHall(
  walls: Bucket,
  tile: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  ring: Pt[],
  ground: number,
) {
  const cx = 514.68,
    field = -11,
    eave = field + 10.5,
    ridge = field + 27;
  const front = -84.15,
    rear = -211.21;
  addWalls(walls, ring, ground - 0.6, eave);
  // Carry the fascia along the side walls only. A continuous cornice
  // across the gable would bisect the arched south window.
  for (const x of [476.89, 552.39]) {
    addBox(
      trim,
      { x: x - 0.49, y: eave - 0.43, z: -204.6 },
      { x: 0.98, y: 0, z: 0 },
      { x: 0, y: 0.49, z: 0 },
      { x: 0, y: 0, z: 120.4 },
    );
  }
  for (const z of [front, rear]) {
    const a = { x: cx - 37.8, y: eave, z },
      b = { x: cx + 37.8, y: eave, z },
      c = { x: cx, y: ridge, z };
    walls.face([a, b, c, c], { x: 0, y: 0, z: z === front ? 1 : -1 });
  }
  for (const side of [-1, 1]) {
    function slope(bucket: Bucket, u: number, v: number, a: number, b: number, lift: number) {
      const point = (s: number, z: number) => ({
        x: cx + side * s,
        y: ridge + lift - (s * (ridge - eave)) / 38.5,
        z,
      });
      bucket.face([point(u, a), point(v, a), point(v, b), point(u, b)], { x: side * 0.4, y: 1, z: 0 });
    }
    slope(tile, 0, 38.5, rear - 0.6, front + 0.6, 0);
    for (let i = 0; i < 17; i++) {
      const z = rear + 11 + i * 6.25;
      slope(doors, 2.5, 32, z, z + 6.06, 0.14);
      slope(trim, 2.55, 31.95, z, z + 0.055, 0.17);
    }
    const x = cx + side * 37.74;
    for (let k = 0; k < 20; k++) {
      const z = front - 7 - k * 5.6;
      pushBay(glass, x + side * 0.17, eave - 3.16, z, 0, side, -side, 0, 2.25, 4.5, 1);
    }
  }
  // Dark arch with radial divisions and horizontal rails above the portal.
  const point = (x: number, y: number, z: number) => ({ x: cx + x, y: field + y, z: front + z });
  const radius = 13.8;
  const high = (u: number) => 5.4 + Math.sqrt(Math.max(0, radius ** 2 - u * u));
  const outward = { x: 0, y: 0, z: 1 };
  for (let i = 0; i < 48; i++) {
    const a = radius * Math.cos(((i + 1) * Math.PI) / 48),
      b = radius * Math.cos((i * Math.PI) / 48);
    doors.face(
      [point(a, 5.35, 0.06), point(b, 5.35, 0.06), point(b, high(b), 0.06), point(a, high(a), 0.06)],
      outward,
    );
    trim.face(
      [
        point(a, high(a), 0.07),
        point(b, high(b), 0.07),
        point(b, high(b) + 0.25, 0.07),
        point(a, high(a) + 0.25, 0.07),
      ],
      outward,
    );
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.47;
    for (let row = 0; row < 4; row++) {
      const sill = 5.56 + 3.33 * row;
      const h = Math.min(3.16, high(Math.abs(x) + 1.19) - sill - 0.12);
      if (h > 0.35) pushBay(glass, cx + x, field + sill + h / 2, front + 0.09, -1, 0, 0, -1, 2.31, h, 1);
    }
  }
  addBox(
    doors,
    point(-2.78, -0.15, 0),
    { x: 5.56, y: 0, z: 0 },
    { x: 0, y: 4.86, z: 0 },
    { x: 0, y: 0, z: 0.13 },
  );
  for (const s of [-1, 1]) {
    pushBay(glass, cx + s * 1.35, field + 2.29, front + 0.145, -1, 0, 0, -1, 2.53, 4.38, 1);
    for (let i = 0; i < 4; i++)
      pushBay(glass, cx + s * (19 + i * 4.7), field + 6, front + 0.08, -1, 0, 0, -1, 4.56, 4.65, 1);
  }
}

// Gamow Tower. The plan, roof breaks and service core follow OSM parts
// 571146910 and 1353020700–704. The grid and high observation windows
// are proportioned from CU's aerial photograph libraries_cc24_2.jpg.
function addGamow(walls: Bucket, trim: Bucket, tile: Bucket, glass: Bay[], base: number) {
  const center = { x: 257.74, z: 64.9 };
  const tower = square(center, 17.7);
  addWalls(walls, tower, base - 0.65, base + 36);
  addCornice(trim, tower, base + 36);
  const upper = square(center, 6.34);
  addWalls(trim, upper, base + 39.8, base + 41);
  addBox(
    trim,
    { x: 254.5, y: base + 40.95, z: 61.65 },
    { x: 6.5, y: 0, z: 0 },
    { x: 0, y: 0.17, z: 0 },
    { x: 0, y: 0, z: 6.5 },
  );
  const eaves = square(center, 18.6);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const a = tower[i],
      b = tower[j];
    const dx = (b.x - a.x) / 17.7,
      dz = (b.z - a.z) / 17.7;
    tile.face(
      [
        { ...eaves[i], y: base + 36 },
        { ...eaves[j], y: base + 36 },
        { ...upper[j], y: base + 40 },
        { ...upper[i], y: base + 40 },
      ],
      { x: dz, y: 1, z: -dx },
    );
    function band(u: number, y: number, w: number, h: number) {
      addBox(
        trim,
        { x: a.x + dx * u, y: base + y, z: a.z + dz * u },
        { x: dx * w, y: 0, z: dz * w },
        { x: 0, y: h, z: 0 },
        { x: dz * 0.16, y: 0, z: -dx * 0.16 },
      );
    }
    for (let k = 0; k <= 6; k++) band(k * 2.95 - 0.085, 0, 0.17, 35.9);
    for (let floor = 0; floor < 12; floor++) {
      band(-0.14, floor * 3, 17.98, 0.16);
      for (let k = 0; k < 6; k++) {
        const u = (k + 0.5) * 2.95;
        const top = floor === 11;
        pushBay(
          glass,
          a.x + dx * u + dz * 0.07,
          base + floor * 3 + 1.65,
          a.z + dz * u - dx * 0.07,
          dx,
          dz,
          -dz,
          dx,
          top ? 2.68 : 1.13,
          top ? 2.37 : 1.93,
          1,
        );
      }
    }
  }
}
