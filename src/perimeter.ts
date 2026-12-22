import { entranceFront } from "./districtFronts.ts";
import { sites, works, rails, engineeringBridge } from "./districts.ts";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  Uint8BufferAttribute,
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

// Campus districts and surrounding city blocks share one draw. Use
// mapped outlines and a single vertex-colored batch. The stepped stone
// towers and low roof pitches follow CU's Engineering Center photo and
// floor plan (civil.colorado.edu/~balajir/eng_map.pdf). Heights estimated.
export function eastSkyline(ground: (x: number, z: number) => number) {
  const positions: number[] = [],
    colors: number[] = [];
  const tint = new Color();
  const pane: number[] = [];
  const indices: number[] = [],
    ends: number[] = [];
  type Point = [number, number, number];
  function face(color: number, a: Point, b: Point, c: Point, d?: Point) {
    tint.setHex(color);
    const i = positions.length / 3;
    indices.push(i, i + 1, i + 2);
    if (d) indices.push(i, i + 2, i + 3);
    // Local corners for a recessed frame and sky gradient on each pane.
    const window = tint.b > tint.r && tint.b > tint.g;
    if (window) pane.push(0, 0, 255, 0, 255, 255, 0, 255);
    else pane.push(0, 0, 0, 0, 0, 0, ...(d ? [0, 0] : []));
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      positions.push(...p);
      colors.push(tint.r, tint.g, tint.b);
    }
  }

  for (const { id, ring, levels, district, entrances, name } of sites) {
    const dorm = /Hall|Stearns|Darley|Court|Kittredge/.test(name);
    const lab = /Aerospace Engineering|Sustainability|Biotec|Space Science|Wolf Law|Learning Laboratory/.test(
      name,
    );
    const arena = id === 46938886;
    const highRise = levels >= 6;
    const project = id === 1436763895;
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1]);
    const grades = ring.map(([x, z]) => ground(x, z));
    const min = Math.min(...grades);
    const max = Math.max(...grades);
    const suspended = id === engineeringBridge;
    const bottom = suspended ? max + 5.2 : min - 3;
    // The Hillside houses face uphill toward campus. Keep their first
    // windows just above street grade even where the rear falls 8 m.
    const midpoint = (min + max) / 2;
    // Tie bespoke roofs to the same threshold as their facade. Averaging
    // uphill and downhill grades can open a gap under the roofline.
    let grade = ring[0][1] < -259 ? Math.max(midpoint, max - 1.15) : midpoint;
    if (id === -12098405) grade = ground(723.2, 805.68);
    if (id === 99613171) grade = ground(2397.76, -88.21);
    if (id === 734712836) grade = ground(2315.63, -122.42);
    const east = ring[0][0] > 560;
    const story =
      id === -12098405
        ? 3.3
        : id === 46938901
          ? 2.15
          : arena
            ? 5.2
            : lab
              ? 4.4
              : dorm
                ? 3.15
                : east
                  ? 3.8
                  : 3.28;
    const stage = id === 878376684;
    const seec = id === 99613171;
    const eave = suspended
      ? bottom + 4.3
      : seec
        ? grade + 10.5
        : stage
          ? max + 0.6
          : grade + levels * story + 1.1;
    const tower = id === 205668779 || id === 205668781;
    const engineering = id >= 205668771 && id <= 205668783;
    const stone = project
      ? 0x867569
      : arena
        ? 0x94755d
        : lab
          ? 0xc79171
          : highRise && dorm
            ? id === 1352305804
              ? 0xd0aa87
              : 0x9f6046
            : tower
              ? 0xc5b59e
              : engineering
                ? 0xb5987c
                : [0x895747, 0xb48c72, 0xc0a894, 0xa07565][Math.abs(id) % 4];
    const lowX = Math.min(...xs),
      highX = Math.max(...xs);
    const lowZ = Math.min(...zs),
      highZ = Math.max(...zs);
    const distance = Math.min(highX - lowX, highZ - lowZ);
    // A flat roof keeps long commercial frontages and the dense
    // Broadway courtyard from folding over their own concave corners.
    const flat =
      suspended ||
      stage ||
      lab ||
      arena ||
      highRise ||
      project ||
      id === 46938901 ||
      ring.length > 26 ||
      id === 431976854 ||
      id === 1382710922 ||
      (highX < -469 && lowZ < 290);
    const rise = tower || flat ? 0 : Math.min(4.4, distance * 0.14);
    const cap = tower || flat ? 0x68655e : engineering || levels >= 3 ? 0x994d38 : 0x574944;
    const top = new Vector2((lowX + highX) / 2, (lowZ + highZ) / 2);
    // Fiske's 65-foot projection dome is housed inside a faceted shell.
    // The radius and center follow the arc in the mapped northeast wall.
    if (id === 46938901) {
      const crown = (i: number, j: number): Point => {
        const a = ((i + (j % 2) * 0.5) * Math.PI) / 12,
          b = (j * Math.PI) / 14;
        return [
          633 + 14 * Math.cos(a) * Math.cos(b),
          eave - 0.25 + 10.7 * Math.sin(b),
          565 + 14 * Math.sin(a) * Math.cos(b),
        ];
      };
      for (let j = 0; j < 7; j++)
        for (let i = 0; i < 24; i++) {
          const a = crown(i, j),
            b = crown(i + 1, j),
            c = crown(i + 1, j + 1),
            d = crown(i, j + 1);
          face(0xd2cfc7, a, b, d);
          if (j < 6) face(0xc5c1b9, b, c, d);
        }
    }
    entranceFront(id, ground, face);
    const polygon = ring.map(([x, z]) => new Vector2(x, z));
    const inset = (i: number): Point => {
      const v = polygon[i].clone().lerp(top, tower || flat ? 0 : 0.34);
      return [v.x, eave + rise, v.y];
    };
    for (const [a, b, c] of ShapeUtils.triangulateShape(polygon, [])) face(cap, inset(a), inset(b), inset(c));
    if (suspended) {
      const under = (i: number): Point => [polygon[i].x, bottom, polygon[i].y];
      for (const [a, b, c] of ShapeUtils.triangulateShape(polygon, []))
        face(0x928377, under(a), under(b), under(c));
    }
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
      // Nearby academic elevations have individual bays. Residential
      // context uses continuous recessed bands to limit geometry.
      const point = (u: number, y: number): Point => [
        x + dx * u + (0.09 * dz * winding) / length,
        y,
        z + dz * u - (0.09 * dx * winding) / length,
      ];
      if (suspended) {
        const panes = Math.max(1, Math.ceil(length / 2));
        for (let k = 0; k < panes; k++) {
          const a = (k + 0.04) / panes,
            b = (k + 0.96) / panes;
          face(
            0x465962,
            point(a, bottom + 0.57),
            point(b, bottom + 0.57),
            point(b, eave - 0.4),
            point(a, eave - 0.4),
          );
        }
        continue;
      }
      if (stage) continue;
      if (length > 2)
        face(0xd7c5b3, point(0, eave - 0.36), point(1, eave - 0.36), point(1, eave), point(0, eave));
      if (length < 2.3) continue;
      const spacing = lab ? 3 : dorm ? 3.3 : engineering ? 4.65 : 4.1;
      const bays = Math.max(1, Math.floor(length / spacing));
      const doors = entrances
        .map(({ x: ex, z: ez }) => ({
          u: ((ex - x) * dx + (ez - z) * dz) / length ** 2,
          offset: Math.abs((ex - x) * dz - (ez - z) * dx) / length,
          y: ground(ex, ez),
        }))
        .filter((d) => d.u >= 0 && d.u <= 1 && d.offset < 0.12);
      for (const { u, y } of doors) {
        const half = Math.min(1.28 / length, 0.4);
        const a = Math.min(1 - half, Math.max(half, u));
        face(
          0x3b3029,
          point(a - half, y - 0.35),
          point(a + half, y - 0.35),
          point(a + half, y + 2.9),
          point(a - half, y + 2.9),
        );
        if (district) {
          const awning = (side: number, h: number, depth: number): Point => {
            const p = point(a + side * (half + 0.5 / length), y + h);
            p[0] += (depth * dz * winding) / length;
            p[2] -= (depth * dx * winding) / length;
            return p;
          };
          const depth = arena || lab ? 2.4 : 1.15;
          face(0xac9e8d, awning(-1, 3, 0), awning(1, 3, 0), awning(1, 3, depth), awning(-1, 3, depth));
          face(
            0xd9c9ad,
            awning(-1, 3, depth),
            awning(1, 3, depth),
            awning(1, 3.24, depth),
            awning(-1, 3.24, depth),
          );
        }
        const glass = (s: number, h: number) => {
          const p = point(s, h);
          p[0] += (0.03 * dz * winding) / length;
          p[2] -= (0.03 * dx * winding) / length;
          return p;
        };
        for (const side of [-1, 1]) {
          const l = a + side * half * 0.08,
            r = a + side * half * 0.86;
          face(0x688184, glass(l, y + 0.37), glass(r, y + 0.37), glass(r, y + 2.27), glass(l, y + 2.27));
        }
      }
      if (district && length > 4) {
        const b = grade + 0.43;
        face(0xb19c85, point(0, b - 1.8), point(1, b - 1.8), point(1, b), point(0, b));
      }
      if (!district && !near) {
        if (length > 5)
          for (let l = 0; l < Math.min(levels, 4); l++) {
            const y = grade + 1 + l * story;
            face(0x47575b, point(0.16, y), point(0.84, y), point(0.84, y + 1.43), point(0.16, y + 1.43));
          }
        continue;
      }
      for (let level = tower || arena ? levels - 1 : 0; level < (seec ? 2 : levels); level++) {
        const y = grade + (lab ? 0.48 : 1.1) + level * story;
        if (lab || highRise || project || arena) {
          face(
            project ? 0xccccbd : arena ? 0x65483a : 0xe0c9ad,
            point(0, y - 0.46),
            point(1, y - 0.46),
            point(1, y - 0.2),
            point(0, y - 0.2),
          );
        }
        for (let k = 0; k < bays; k++) {
          const gap = id === -12098405 ? 0.265 : lab || project ? 0.045 : highRise ? 0.15 : 0.21;
          const u = (k + gap) / bays,
            v = (k + 1 - gap) / bays;
          if (!level && doors.some((d) => d.u > u - 1.5 / length && d.u < v + 1.5 / length)) continue;
          if (lab || highRise || project) {
            const h = project ? 3 : lab ? 3.23 : 1.7;
            const mid = (u + v) / 2;
            for (const [a, b] of [
              [u, mid - 0.05 / length],
              [mid + 0.05 / length, v],
            ]) {
              face(
                project ? 0x413835 : (k + level) % 4 ? 0x375363 : 0x637983,
                point(a, y),
                point(b, y),
                point(b, y + h),
                point(a, y + h),
              );
            }
            continue;
          }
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
          if (district && !arena)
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
  // Pedestrian bridge rails follow the walking surface, including the
  // curved descent from Stadium Drive. Deck heights are approximate.
  for (const [a, b, c, d] of rails) {
    const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2);
    const at = (i: number, h: number, outer = false): Point => {
      const [x, z] = outer ? d : a,
        [u, v] = outer ? c : b;
      const px = x + ((u - x) * i) / n,
        pz = z + ((v - z) * i) / n;
      return [px, ground(px, pz) + h, pz];
    };
    for (let i = 0; i < n; i++) {
      for (const h of [0.27, 0.66, 1.1])
        face(0x583e33, at(i, h), at(i + 1, h), at(i + 1, h + 0.09), at(i, h + 0.09));
      face(0x98674c, at(i, 1.19), at(i + 1, 1.19), at(i + 1, 1.19, true), at(i, 1.19, true));
      face(0x493328, at(i, -0.12), at(i + 0.07, -0.12), at(i + 0.07, 1.16), at(i, 1.16));
    }
    ends.push(indices.length);
  }
  // Four enclosed suspended passages connect the two Darley towers.
  for (const low of [6, 14, 22, 30]) {
    const y = ground(1581, 1173) + low;
    for (const x of [1578, 1582]) {
      face(0x536673, [x, y, 1167], [x, y, 1179], [x, y + 4, 1179], [x, y + 4, 1167]);
    }
    face(0x847366, [1578, y, 1167], [1582, y, 1167], [1582, y, 1179], [1578, y, 1179]);
    face(0x847366, [1578, y + 4, 1167], [1582, y + 4, 1167], [1582, y + 4, 1179], [1578, y + 4, 1179]);
  }
  ends.push(indices.length);
  // Approximate December work perimeters. Match the collision polygons.
  for (const ring of works) {
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i],
        [xx, zz] = ring[(i + 1) % ring.length];
      const count = Math.ceil(Math.hypot(xx - x, zz - z) / 3);
      function post(k: number, h: number): Point {
        const a = x + ((xx - x) * k) / count,
          b = z + ((zz - z) * k) / count;
        return [a, ground(a, b) + h, b];
      }
      for (let k = 0; k < count; k++) {
        face(0x394641, post(k, -0.25), post(k + 1, -0.25), post(k + 1, 1.86), post(k, 1.86));
        face(
          k % 3 === 0 ? 0xe8b64e : 0xaba69a,
          post(k, 1.86),
          post(k + 1, 1.86),
          post(k + 1, 1.98),
          post(k, 1.98),
        );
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
  geometry.setAttribute("pane", new Uint8BufferAttribute(pane, 2, true));
  geometry.setIndex(indices);
  geometry.userData.buildingEnds = ends;
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }));
  mesh.material.onBeforeCompile = (shader) => {
    const vary = "varying vec2 sash; varying vec3 localPoint;\n";
    shader.vertexShader =
      vary +
      "attribute vec2 pane;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
       #include <begin_vertex>
       sash=pane; localPoint=position;
    `,
      );
    shader.fragmentShader =
      vary +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
       #include <color_fragment>
       // Vary courses at metre scale and fade joints in the distance.
       vec3 normalAxis=abs(normalize(cross(dFdx(localPoint),dFdy(localPoint))));
       float h=localPoint.y*3.7;
       float u=(normalAxis.x>normalAxis.z?localPoint.z:localPoint.x)*1.48;
       vec2 stone=vec2(u+floor(h)*.41,h);
       vec2 edge=abs(fract(stone)-.5);
       float nearby=1.-smoothstep(42.,135.,length(vViewPosition));
       float seed=fract(sin(dot(floor(stone),vec2(12.9898,78.233)))*4375.54);
       float joint=smoothstep(.446,.5,max(edge.x,edge.y));
       if (sash.x+sash.y>0.) {
          vec2 frame=abs(sash-.5);
          float bars=max(smoothstep(.445,.49,max(frame.x,frame.y)),1.-smoothstep(.006,.023,abs(sash.y-.71)));
          vec3 sky=vec3(.19,.29,.38)*(.26+.74*sash.y);
          diffuseColor.rgb=mix(diffuseColor.rgb*.75+sky,vec3(.042,.039,.034),bars);
       } else if(normalAxis.y<.18 && diffuseColor.r>diffuseColor.g*1.25){
          diffuseColor.rgb*=1.22+nearby*(.35*(seed-.5)-.36*joint);
       }
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
       if(sash.x+sash.y>0.)outgoingLight+=diffuseColor.rgb*.31;
       #include <opaque_fragment>
    `,
        );
  };
  mesh.name = "Campus districts";
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
