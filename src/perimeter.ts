import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  ShapeUtils,
  Vector2,
} from "three";
import type { TreeInstance } from "./worlds/boulder/main-campus/landscape/types.ts";
import neighbors from "../data/processed/boulder/main-campus/core/neighbors.json" with { type: "json" };
import perimeter from "../data/processed/boulder/main-campus/core/perimeter.json" with { type: "json" };

// Negative IDs denote inferred door links or the two sidewalks of
// Wardenburg Drive. Way 477227318 has sidewalk=both. Offset its line to
// connect five residence walks and meet the mapped walks at both ends.
export const perimeterRoads = [...perimeter.roads, ...perimeter.walks];
export const fringeFootprints = perimeter.fringe.map(({ ring }) => ring.map(([x, z]) => ({ x, z })));
export const franklinField = perimeter.field;

// Inferred planting outside the walking area. Keep these in the same
// batches as the surveyed trees, without advancing the campus random seed.
export const perimeterTrees: TreeInstance[] = perimeter.trees.map(([x, z, height, crown]) => ({
  x,
  z,
  height,
  crown,
  trunk: height * 0.015,
  form: crown < height * 0.25 ? "conifer" : "broadleaf",
  mapped: false,
}));

// Bake surface details into the existing mask. This adds no transparent
// polygons or extra render passes. Green above the turf range with zero
// red denotes field paint, keeping the grass texture and blade coverage.
export function paintPerimeter(ctx: CanvasRenderingContext2D, trace: (line: number[][]) => void) {
  ctx.save();
  // A darker understory on the bluff between Hillside Road and Stadium
  // Drive. Soft blue-channel shadows follow the recorded woods without
  // changing the lawn classification or obscuring the paths painted later.
  for (const [x, z, r] of [
    [-130, -281, 39],
    [-82, -310, 52],
    [-21, -301, 54],
    [25, -266, 52],
    [84, -283, 61],
    [135, -276, 48],
    [174, -287, 55],
    [219, -286, 57],
    [266, -256, 43],
    [308, -270, 50],
    [345, -275, 41],
    [483, -258, 35],
  ]) {
    const shade = ctx.createRadialGradient(x, z, 0, x, z, r);
    shade.addColorStop(0, "#0000ad");
    shade.addColorStop(0.64, "#0000c3b8");
    shade.addColorStop(1, "#0000e000");
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, z - r, r * 2, r * 2);
  }
  const [[west, north], [, south], [east]] = perimeter.pitch.ring;
  const step = (south - north) / 24;
  ctx.lineWidth = 0.28;
  ctx.strokeStyle = "#00e0ff";
  ctx.strokeRect(west, north, east - west, south - north);
  // Yard lines every five yards, plus hash marks on each side of center.
  for (let i = 2; i <= 22; i++) {
    const z = north + i * step;
    trace([
      [west, z],
      [east, z],
    ]);
    ctx.stroke();
    if (i === 22) break;
    for (const x of [(west + east) / 2 - 6.1, (west + east) / 2 + 6.1]) {
      for (let j = 1; j <= 4; j++) {
        const zz = z + (j * step) / 5;
        trace([
          [x - 0.35, zz],
          [x + 0.35, zz],
        ]);
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = "#ff49ff";
  for (const { ring } of perimeter.parking) {
    trace(ring);
    ctx.fill();
  }
  // Restrict stall paint to the actual parking polygons.
  ctx.save();
  ctx.beginPath();
  for (const { ring } of perimeter.parking) {
    ctx.moveTo(ring[0][0], ring[0][1]);
    for (const [x, z] of ring) ctx.lineTo(x, z);
    ctx.closePath();
  }
  ctx.clip();
  // Illustrative stall spacing along the mapped aisles at Duane,
  // Mathematics, Euclid and the north end of the Regent lots.
  // The packed ground texture has ~27 cm texels at desktop size.
  // A narrow, low-contrast stripe disappears in the first few mip levels.
  const stripe = 0.33;
  ctx.fillStyle = "#ffeaff";
  for (const [start, end, ...rows] of [
    [83, 141, 340, 354, 359.5, 373.5, 475, 489],
    [70, 81, 354, 359.5, 373.5, 475, 489],
    [447, 480, 408, 414, 428],
    [447, 463.5, 395],
    [471.75, 480, 395],
    [554, 570, 384, 395, 405, 415, 424, 435, 462, 474, 481, 494],
    [-152, -104, -72.3, -60.9, -55.5, -41.3],
    [-261, -237, -243.5],
    [234, 255, -124.8, -113.6],
    [243, 252, 438.9],
  ]) {
    for (const x of rows) {
      for (let z = start; z <= end; z += 2.75) ctx.fillRect(x, z - stripe / 2, 5.1, stripe);
    }
  }

  // Paired rows between the three north-south aisles south of CASE.
  // Leave the cross-aisle clear. Run a continuous back line where a
  // pair of stalls meets, as in the diagonal lots below.
  for (const [z, count] of [
    [331, 9],
    [370, 12],
  ]) {
    for (const [x, width] of [
      [52.2, 5],
      [64.25, 8.9],
      [79.5, 9.9],
      [95.4, 4.5],
    ]) {
      for (let i = 0; i <= count; i++) ctx.fillRect(x, z + i * 2.75 - stripe / 2, width, stripe);
      if (width > 8) ctx.fillRect(x + width * 0.54, z, stripe, count * 2.75);
    }
  }

  // The diagonal rows at Regent follow the mapped parking aisles rather
  // than the axes used by the smaller lots.
  function bays(x: number, z: number, angle: number, count: number, rows: number[]) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(angle);
    for (let i = 0; i <= count; i++)
      for (const y of rows) ctx.fillRect(i * 2.75 - stripe / 2, y, stripe, 5.15);
    for (const y of rows) ctx.fillRect(0, y, count * 2.75, stripe);
    ctx.restore();
  }
  bays(188, 418.5, 0.625, 23, [3.55, 10.4, 23.25, 29.9]);
  bays(133, 421.9, 0.005, 13, [-8.5, 3.8, 12.2, 24.8]);
  bays(394, -224, 0, 17, [-8.3, 3.6, 16.6]);
  bays(-182, 219.8, 0, 17, [-6.55, 2.15]);
  bays(220, 241.4, 0, 11, [0]);
  bays(275, 241.3, 0, 16, [0]);
  bays(385, 250, 0, 11, [0]);
  bays(268, -209, 0, 5, [0, 14.6]);
  ctx.restore();

  // The theatre's two flights converge below the main doors. Keep
  // these approaches level with the terrain and retain the axial path.
  ctx.lineWidth = 2.5;
  for (const side of [-1, 1]) {
    trace([
      [-215.49 + side * 5.1, 38.6],
      [-215.49 + side * 2.5, 43.8],
    ]);
    ctx.stroke();
  }

  // Flares at the science buildings and small residence porticos.
  // The linework itself already reaches these surveyed door coordinates.
  ctx.fillStyle = "#ffbfff";
  for (const [x, z, w, h] of [
    [-220.4, 43.2, 9.8, 2.4], // University Theatre
    [-82.87, 86.65, 4.8, 3.4], // Ekeley
    [91.52, 66.8, 4.5, 4.5], // Ketchum
    [51.5, 56.8, 5.6, 3.7],
    [51.2, 76.87, 5.6, 3.7],
    [13.3, 66.6, 3.65, 4],
    [-217.41, -103.64, 3.6, 4.4], // McKenna
    [-226.27, 163.03, 3.5, 3.7], // Buchanan
    [-209.73, 115.04, 3.5, 3.7],
    [162.27, 30.47, 5.2, 3.9], // Muenzinger
    [438.45, 91.69, 5.2, 3.9], // Benson
    [455.64, 75.34, 4.2, 4.4],
    [438.18, 60.8, 5.2, 3.9],
    [180.6, 219.13, 4.45, 5.2], // JILA
    [-351.92, -44.7, 3.5, 3.1],
    [-352.13, -73.41, 3.5, 3.1],
    [91.89, -4.33, 3.1, 3.5],
    [110.4, 14.49, 3.1, 3.5],
    [-81.71, 105.41, 3.5, 3.1],
    [-164.79, 205.09, 3.5, 3.1],
    [-164.49, 186.66, 3.5, 3.1],
    [257, 370.43, 2.5, 3.1],
    [285.28, 387.94, 3.1, 2.5],
    [228.62, 387.63, 3.1, 2.5],
    [381.9, 184.43, 2.5, 3.1],
    [409.83, 201.97, 3.1, 2.5],
    [353.29, 201.89, 3.1, 2.5],
    [374.52, 213.08, 2.5, 3.1],
    [382.41, 387.29, 3.1, 2.5],
    [401.02, 387.85, 3.1, 2.5],
    [501.19, 398.17, 2.5, 3.1],
    [501.17, 416.3, 2.5, 3.1],
  ])
    ctx.fillRect(x, z, w, h);

  // Illustrative frontage walks use the same marked estimates as the
  // doors, so they cannot get out of step with their facades.
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = "#ffb8ff";
  for (const building of neighbors.buildings) {
    for (const entry of building.entrances) {
      if (!("walk" in entry) || !entry.walk) continue;
      trace([[entry.x, entry.z], entry.walk]);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillRect(entry.x - 1.64, entry.z - 1.64, 3.28, 3.28);
    }
  }

  for (const { line, width, kind } of perimeterRoads) {
    if (kind === "crossing") continue;
    trace(line);
    ctx.lineWidth = width;
    ctx.strokeStyle = kind === "walk" ? "#ffbfff" : "#ff3dff";
    ctx.stroke();
  }
  // Keep lane stripes above the junction fills, but below pedestrian crossings.
  ctx.setLineDash([3, 8]);
  ctx.lineCap = "butt";
  ctx.lineWidth = 0.23;
  ctx.strokeStyle = "#ffbaff";
  for (const { line, kind } of perimeterRoads) {
    if (kind !== "broadway") continue;
    trace(line);
    ctx.stroke();
  }
  ctx.restore();
}

export function paintCrossing(ctx: CanvasRenderingContext2D, width: number) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.lineCap = "butt";
  ctx.strokeStyle = "#ff4bff";
  ctx.stroke();
  ctx.strokeStyle = "#ffc3ff";
  ctx.setLineDash([0.59, 0.72]);
  ctx.stroke();
  ctx.restore();
}

// Context only, across Folsom Street and around the walk boundary. Use
// mapped outlines and a single vertex-colored batch. The stepped stone
// towers and low roof pitches follow CU's Engineering Center photo and
// floor plan (civil.colorado.edu/~balajir/eng_map.pdf). Heights estimated.
export function eastSkyline(ground: (x: number, z: number) => number) {
  const positions: number[] = [],
    colors: number[] = [];
  const tint = new Color();
  const indices: number[] = [],
    ends: number[] = [];
  type Point = [number, number, number];
  function face(color: number, a: Point, b: Point, c: Point, d?: Point) {
    tint.setHex(color);
    const i = positions.length / 3;
    indices.push(i, i + 1, i + 2);
    if (d) indices.push(i, i + 2, i + 3);
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      positions.push(...p);
      colors.push(tint.r, tint.g, tint.b);
    }
  }

  for (const { id, ring, levels } of [...perimeter.east, ...perimeter.fringe]) {
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1]);
    const grades = ring.map(([x, z]) => ground(x, z));
    const min = Math.min(...grades);
    const max = Math.max(...grades);
    const bottom = min - 3;
    // The Hillside houses face uphill toward campus. Keep their first
    // windows just above street grade even where the rear falls 8 m.
    const grade = ring[0][1] < -259 ? Math.max((min + max) / 2, max - 1.15) : (min + max) / 2;
    const east = ring[0][0] > 560;
    const story = east ? 3.8 : 3.28;
    const eave = grade + levels * story + 1.1;
    const tower = id === 205668779 || id === 205668781;
    const engineering = id >= 205668771 && id <= 205668783;
    const stone = tower
      ? 0xc5b59e
      : engineering
        ? 0xb5987c
        : [0x895747, 0xb48c72, 0xc0a894, 0xa07565][id % 4];
    const lowX = Math.min(...xs),
      highX = Math.max(...xs);
    const lowZ = Math.min(...zs),
      highZ = Math.max(...zs);
    const distance = Math.min(highX - lowX, highZ - lowZ);
    // A flat roof keeps long commercial frontages and the dense
    // Broadway courtyard from folding over their own concave corners.
    const flat = id === 431976854 || id === 1382710922 || (highX < -469 && lowZ < 290);
    const rise = tower || flat ? 0 : Math.min(4.4, distance * 0.14);
    const cap = tower || flat ? 0x68655e : engineering || levels >= 3 ? 0x994d38 : 0x574944;
    const top = new Vector2((lowX + highX) / 2, (lowZ + highZ) / 2);
    const polygon = ring.map(([x, z]) => new Vector2(x, z));
    const inset = (i: number): Point => {
      const v = polygon[i].clone().lerp(top, tower || flat ? 0 : 0.34);
      return [v.x, eave + rise, v.y];
    };
    for (const [a, b, c] of ShapeUtils.triangulateShape(polygon, [])) face(cap, inset(a), inset(b), inset(c));
    // Shorter, paired lights on the blocks directly across Euclid
    // and Broadway. The distant commercial blocks use single panes.
    const near = [431976854, 210256197, 103498259, 242398221, 242398194, 215702009].includes(id);
    // Orient the public faces outward, regardless of way winding.
    const winding = ShapeUtils.isClockWise(polygon) ? -1 : 1;
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const [x, z] = ring[i],
        [xx, zz] = ring[j];
      const dx = xx - x,
        dz = zz - z;
      const length = Math.hypot(dx, dz);
      if (length < 0.01) continue;
      face(stone, [x, bottom, z], [xx, bottom, zz], [xx, eave, zz], [x, eave, z]);
      if (rise) face(cap, [x, eave, z], [xx, eave, zz], inset(j), inset(i));
      // Omit small trim on faces looking away from the walkable area.
      // The solid shell remains intact even at oblique angles.
      if (
        east
          ? dz * winding > 0.7 * length
          : ring[0][0] < -364
            ? dz * winding < -0.25 * length
            : dx * winding * Math.sign(z) < -0.25 * length
      )
        continue;
      const point = (u: number, y: number): Point => [
        x + dx * u + (0.09 * dz * winding) / length,
        y,
        z + dz * u - (0.09 * dx * winding) / length,
      ];
      if (length > 2)
        face(0xd7c5b3, point(0, eave - 0.36), point(1, eave - 0.36), point(1, eave), point(0, eave));
      const spacing = near ? 3.6 : lowX > 645 || highX < -450 ? 6.25 : engineering ? 4.65 : 4.1;
      const bays = Math.floor(length / spacing);
      for (let level = tower ? levels - 1 : 0; level < levels; level++) {
        const y = grade + 1.3 + level * story;
        for (let k = 0; k < bays; k++) {
          const u = (k + 0.19) / bays,
            v = (k + 0.81) / bays;
          if (near) {
            const mid = (u + v) / 2;
            const radius = Math.min(0.84 / length, (v - u) / 2);
            const bar = 0.05 / length;
            const sill = radius + 0.13 / length;
            face(
              0xd4bda5,
              point(mid - sill, y - 0.16),
              point(mid + sill, y - 0.16),
              point(mid + sill, y),
              point(mid - sill, y),
            );
            for (const side of [-1, 1]) {
              const start = mid + side * bar,
                end = mid + side * radius;
              face(
                (level + k) % 2 ? 0x536673 : 0x465962,
                point(start, y),
                point(end, y),
                point(end, y + 1.72),
                point(start, y + 1.72),
              );
            }
            continue;
          }
          if (east && x < 612 && level === 0)
            face(
              0xd4c6b1,
              point(u - 0.04 / bays, y - 0.2),
              point(v + 0.04 / bays, y - 0.2),
              point(v + 0.04 / bays, y),
              point(u - 0.04 / bays, y),
            );
          face(
            (k + level) % 3 ? 0x394852 : 0x53616a,
            point(u, y),
            point(v, y),
            point(v, y + 1.89),
            point(u, y + 1.89),
          );
        }
      }
    }
    ends.push(indices.length);
  }
  // Only the central shaft rises eight stories above the ECOT lobby.
  const y = ground(632, 148);
  const ring = [
    [625.5, 141.8],
    [638.1, 141.8],
    [638.1, 153.4],
    [625.5, 153.4],
  ];
  for (let i = 0; i < 4; i++) {
    const [x, z] = ring[i],
      [xx, zz] = ring[(i + 1) % 4];
    face(0xc8b8a4, [x, y + 5, z], [xx, y + 5, zz], [xx, y + 31, zz], [x, y + 31, z]);
    for (let floor = 3; floor < 8; floor++) {
      const b = y + floor * 3.8 + 1;
      const corner = (u: number, h: number): Point => [
        x + (xx - x) * u + 0.007 * (zz - z),
        h,
        z + (zz - z) * u - 0.007 * (xx - x),
      ];
      face(0x35434c, corner(0.08, b), corner(0.92, b), corner(0.92, b + 1.85), corner(0.08, b + 1.85));
    }
  }
  const [a, b, c, d] = ring.map(([x, z]): Point => [x, y + 31, z]);
  face(0x726969, a, b, c, d);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  ends.push(indices.length);
  geometry.setIndex(indices);
  geometry.userData.buildingEnds = ends;
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }));
  mesh.name = "Campus perimeter backdrop";
  return mesh;
}
