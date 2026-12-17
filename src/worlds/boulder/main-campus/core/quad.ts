import { Matrix4, Quaternion, Vector3 } from "three";
import {
  type Bucket,
  type Pt,
  type Facade,
  addBox,
  addWalls,
  addCornice,
  addHip,
  addSouthGable,
  addPyramid,
  mass,
  clipX,
  clipZ,
  addOpenings,
  addDoors,
  square,
  centroid,
} from "./facade.ts";

export function quad(f: Facade): boolean {
  const {
    building,
    ring,
    mains,
    y0,
    walls,
    buff,
    rose,
    tile,
    trim,
    doors,
    recesses,
    glass,
    frames,
    columns,
  } = f;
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
    mass(buff, tile, trim, ring, y0, 11, 3.8);
    addOpenings(ring, y0, y0 + 10.2, mains, recesses, glass);
    addDoors(doors, ring, y0, mains);
    addOldMainPorch(buff, trim, tile, columns, y0);
    addOldMainTower(buff, tile, trim, doors, ring, y0);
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

export function eatonTower({ walls, trim, tile, doors, datum }: Facade) {
  // Tiled stack and top-floor openings visible from the quad. CU ALC
  // exterior photo, dimensions estimated within the OSM west return.
  const tower = square({ x: -102.7, z: -49.14 }, 4.5);
  addWalls(walls, tower, datum + 10, datum + 18.2);
  addCornice(trim, tower, datum + 18.57);
  addHip(tile, tower, datum + 18.59, 0.28, 0.3);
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

function addOldMainPorch(walls: Bucket, trim: Bucket, tile: Bucket, columns: Matrix4[], y0: number) {
  const doorX = -213.15;
  const wallZ = -48.55;
  const depth = 3.15;
  const width = 12.2;
  const x0 = doorX - width / 2;
  const base = y0 + 0.06;
  addBox(
    walls,
    { x: x0, y: base, z: wallZ },
    { x: width, y: 0, z: 0 },
    { x: 0, y: 0.32, z: 0 },
    { x: 0, y: 0, z: depth },
  );
  for (let step = 0; step < 2; step++) {
    addBox(
      walls,
      { x: doorX - 2.4, y: base - 0.16 * (2 - step), z: wallZ + depth + step * 0.55 },
      { x: 4.8, y: 0, z: 0 },
      { x: 0, y: 0.16, z: 0 },
      { x: 0, y: 0, z: 0.6 },
    );
  }
  const shaftH = 4.15;
  const matrix = new Matrix4();
  const quat = new Quaternion();
  const scale = new Vector3(0.38, shaftH, 0.38);
  const pos = new Vector3();
  const count = 4;
  for (let i = 0; i < count; i++) {
    const x = x0 + 1.15 + (i * (width - 2.3)) / (count - 1);
    pos.set(x, base + 0.32 + shaftH / 2, wallZ + depth - 0.55);
    matrix.compose(pos, quat, scale);
    columns.push(matrix.clone());
    addBox(
      trim,
      { x: x - 0.48, y: base + 0.32, z: wallZ + depth - 1.05 },
      { x: 0.96, y: 0, z: 0 },
      { x: 0, y: 0.22, z: 0 },
      { x: 0, y: 0, z: 0.96 },
    );
    addBox(
      trim,
      { x: x - 0.5, y: base + 0.54 + shaftH, z: wallZ + depth - 1.08 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0.28, z: 0 },
      { x: 0, y: 0, z: 1 },
    );
  }
  const beamY = base + 0.54 + shaftH + 0.28;
  addBox(
    trim,
    { x: x0, y: beamY, z: wallZ + 0.15 },
    { x: width, y: 0, z: 0 },
    { x: 0, y: 0.48, z: 0 },
    { x: 0, y: 0, z: depth - 0.05 },
  );
  addBox(
    tile,
    { x: x0 - 0.25, y: beamY + 0.48, z: wallZ },
    { x: width + 0.5, y: 0, z: 0 },
    { x: 0, y: 0.16, z: 0 },
    { x: 0, y: 0, z: depth + 0.35 },
  );
}

function addOldMainTower(walls: Bucket, tile: Bucket, trim: Bucket, doors: Bucket, ring: Pt[], y0: number) {
  const c = centroid(ring);
  const s = 6.2;
  const foot = y0 + 10.4;
  const top = y0 + 19.6;
  addBox(
    walls,
    { x: c.x - s / 2, y: foot, z: c.z - s / 2 },
    { x: s, y: 0, z: 0 },
    { x: 0, y: top - foot, z: 0 },
    { x: 0, y: 0, z: s },
  );
  addCornice(trim, square(c, s), top);
  addPyramid(tile, square(c, s), top, 4.6, 0.4);
  addBox(
    doors,
    { x: c.x + s / 2 - 0.04, y: foot + 2.2, z: c.z - 0.55 },
    { x: 0.16, y: 0, z: 0 },
    { x: 0, y: 2.4, z: 0 },
    { x: 0, y: 0, z: 1.1 },
  );
  addBox(
    doors,
    { x: c.x - 0.55, y: foot + 2.2, z: c.z + s / 2 - 0.04 },
    { x: 1.1, y: 0, z: 0 },
    { x: 0, y: 2.4, z: 0 },
    { x: 0, y: 0, z: 0.16 },
  );
}

// Octagonal stair towers straddle the corners of Macky's recessed entrance.
function octagon(cx: number, cz: number, radius: number) {
  return Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) * Math.PI) / 4;
    return { x: cx + Math.cos(a) * radius, z: cz + Math.sin(a) * radius };
  });
}
export const mackyTurrets = [-182.75, -142.1].map((x) => octagon(x, -114.8, 2.42));

/** South elevation after the 1952 and present-day Wikimedia Commons views.
 * All heights and individual tracery dimensions are photographic estimates. */
function addMacky(walls: Bucket, tile: Bucket, trim: Bucket, doors: Bucket, ring: Pt[], y0: number) {
  const body = clipZ(ring, -129, "le");
  mass(walls, tile, trim, body, y0 - 2, 17.9, 4.8);
  const front = clipZ(ring, -133, "ge");
  const center = clipX(clipX(front, -182.89, "ge"), -142.01, "le");
  addWalls(walls, center, y0 - 2.4, y0 + 22.8);
  addSouthGable(walls, center, y0 + 22.8, 9.3, 0);
  const mid = -162.45;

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
    for (let i = 0; i < count; i++) {
      const offset = -r + (i + 0.5) * bay;
      const inner = Math.min(1.48, lift * 0.7);
      arch(trim, x + offset, y + spring, z + 0.15, bay / 2 - 0.07, inner, 0.16);
      if (portal) {
        // Round tracery in each fanlight.
        for (let j = 0; j < 24; j++) {
          const t = (j * Math.PI) / 12;
          const point = (angle: number, radius: number) => ({
            x: x + offset + radius * Math.cos(angle),
            y: y0 + y + h + 0.48 + radius * Math.sin(angle),
            z: z + 0.17,
          });
          trim.face(
            [point(t, 0.84), point(t, 0.99), point(t + Math.PI / 12, 0.99), point(t + Math.PI / 12, 0.84)],
            { x: 0, y: 0, z: 1 },
          );
        }
        block(trim, x + offset, y, z + 0.04, bay - 0.08, h - 0.5, 0.11);
        for (let j = -3; j <= 3; j++)
          block(trim, x + offset + (j * bay) / 8, y, z + 0.088, 0.055, h - 0.5, 0.08);
        // Recessed pairs of panelled leaves and a central bronze pull.
        block(doors, x + offset, y, z + 0.136, 0.041, h - 0.5, 0.045);
        for (const s of [-1, 1]) {
          block(doors, x + offset + s * 0.136, y + 0.93, z + 0.17, 0.053, 0.56, 0.095);
          for (const yy of [0.42, 2.13]) {
            block(trim, x + offset + s * bay * 0.25, y + yy, z + 0.163, bay * 0.38, 1.38, 0.062);
          }
        }
      } else {
        block(trim, x + offset, y + h * 0.51, z + 0.1, bay, 0.75, 0.19);
        for (let j = 1; j <= 9; j++) block(walls, x + offset, y + (h * j) / 10, z + 0.02, bay, 0.033, 0.08);
      }
      if (i !== 0) block(trim, x + offset - bay / 2, y, z + 0.15, 0.18, h + 0.1, 0.33);
    }
  }

  // Three entry arches and a six-light window between the lancets.
  const face = -119.29;
  for (const s of [-1, 0, 1]) opening(mid + s * 12.45, 0.09, face, 8.22, 4.52, 2.32, 2, true);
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
