import { entranceFront } from "./districtFronts.ts";
import { leedsIds } from "./koelbel.ts";
import { engineeringIds } from "./engineering.ts";
import { eventsCenterIds } from "./eventsCenter.ts";
import { fiskeIds } from "./fiske.ts";
import { ids as kittredgeIds } from "./kittredge.ts";
import { wolfLawIds } from "./wolfLaw.ts";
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
import { glsl, palette } from "./look.ts";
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
type RoofRing = number[][];
function roofArea(ring: RoofRing) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i],
      [xx, zz] = ring[(i + 1) % ring.length];
    area += x * zz - xx * z;
  }
  return area / 2;
}
function cleanRoofRing(ring: RoofRing) {
  const out: RoofRing = [];
  for (const [x, z] of ring) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(last[0] - x, last[1] - z) > 0.08) out.push([x, z]);
  }
  if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.08)
    out.pop();
  return out;
}
function simplifyRoofRing(ring: RoofRing, maxDepth: number, maxSpan: number) {
  const pts = cleanRoofRing(ring);
  for (let n = 0; n < 120 && pts.length > 4; n++) {
    let drop = -1,
      best = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[(i + pts.length - 1) % pts.length],
        cur = pts[i],
        next = pts[(i + 1) % pts.length];
      const ab = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]),
        bc = Math.hypot(next[0] - cur[0], next[1] - cur[1]),
        ac = Math.hypot(next[0] - prev[0], next[1] - prev[1]) || 1e-9;
      const depth = Math.abs((cur[0] - prev[0]) * (next[1] - prev[1]) - (cur[1] - prev[1]) * (next[0] - prev[0])) / ac;
      if (ab < 0.55 || depth < 0.28) {
        drop = i;
        break;
      }
      if (depth <= maxDepth && Math.max(ab, bc) <= maxSpan && ac <= maxSpan + 4 && depth < best) {
        best = depth;
        drop = i;
      }
    }
    if (drop < 0) break;
    pts.splice(drop, 1);
  }
  return pts;
}
function offsetRoofRing(ring: RoofRing, dist: number) {
  const area = roofArea(ring);
  return ring.map((cur, i) => {
    const prev = ring[(i + ring.length - 1) % ring.length],
      next = ring[(i + 1) % ring.length];
    const inward = (a: number[], b: number[]) => {
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        length = Math.hypot(dx, dz) || 1;
      return area > 0 ? ([-dz / length, dx / length] as const) : ([dz / length, -dx / length] as const);
    };
    const n1 = inward(prev, cur),
      n2 = inward(cur, next);
    let bx = n1[0] + n2[0],
      bz = n1[1] + n2[1];
    const span = Math.hypot(bx, bz);
    if (span < 1e-6) {
      bx = n2[0];
      bz = n2[1];
    } else {
      bx /= span;
      bz /= span;
    }
    const miter = Math.min(dist / Math.max(0.25, n2[0] * bx + n2[1] * bz), dist * 2.4);
    return [cur[0] + bx * miter, cur[1] + bz * miter];
  });
}
function roofPointIn(x: number, z: number, ring: RoofRing) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i],
      [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-18) + xi) inside = !inside;
  }
  return inside;
}
function roofSelfIntersects(ring: RoofRing) {
  const orient = (p: number[], q: number[], r: number[]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length];
    for (let j = i + 1; j < ring.length; j++) {
      if ((i + 1) % ring.length === j || (j + 1) % ring.length === i) continue;
      const c = ring[j],
        d = ring[(j + 1) % ring.length];
      const o1 = orient(a, b, c),
        o2 = orient(a, b, d),
        o3 = orient(c, d, a),
        o4 = orient(c, d, b);
      if (o1 * o2 < 0 && o3 * o4 < 0) return true;
    }
  }
  return false;
}
function roofCapFits(ring: RoofRing, cap: RoofRing) {
  if (Math.abs(roofArea(cap)) < 6 || roofArea(cap) * roofArea(ring) <= 0 || roofSelfIntersects(cap)) return false;
  return cap.every(([x, z]) => roofPointIn(x, z, ring));
}
// Long Main Campus halls keep OSM jogs in the walls. Pitch only when an
// inward offset, or a notch-filled copy of that ring, stays inside.
function pitchedCampusRoof(ring: RoofRing, distance: number) {
  const cleaned = cleanRoofRing(ring);
  if (cleaned.length < 3) return null;
  const prefer = Math.min(4.6, Math.max(1.7, distance * 0.15));
  const candidates: RoofRing[] = [ring, cleaned];
  for (const [depth, span] of [
    [2.4, 7],
    [3.5, 10],
    [5, 14],
    [7, 18],
  ] as const)
    candidates.push(simplifyRoofRing(cleaned, depth, span));
  for (const roof of candidates) {
    if (roof.length < 3) continue;
    for (const dist of [prefer, prefer * 0.75, 2.4, 1.8, 1.4]) {
      const cap = offsetRoofRing(roof, dist);
      if (roofCapFits(roof, cap) && roofCapFits(cleaned, cap))
        return { ring: roof, cap, rise: Math.min(4.4, Math.max(1.15, dist * 0.92)), separate: roof.length !== ring.length };
    }
  }
  return null;
}
function ringSpanArea(ring: RoofRing) {
  return Math.abs(roofArea(ring));
}
// Engineering sheds rise toward the office tower, matching the lawn
// and west-side photos of monopitch tile over board-formed concrete.
const ECOT = { x: 656.2, z: 160.0 };
function shedTowardTower(ring: RoofRing, x: number, z: number, rise: number) {
  const xs = ring.map((p) => p[0]),
    zs = ring.map((p) => p[1]);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minZ = Math.min(...zs),
    maxZ = Math.max(...zs);
  const midX = (minX + maxX) / 2,
    midZ = (minZ + maxZ) / 2;
  const alongX = Math.abs(ECOT.x - midX) >= Math.abs(ECOT.z - midZ);
  const highPositive = alongX ? ECOT.x >= midX : ECOT.z >= midZ;
  const span = alongX ? Math.max(1, maxX - minX) : Math.max(1, maxZ - minZ);
  const t = alongX ? (x - minX) / span : (z - minZ) / span;
  return rise * (highPositive ? t : 1 - t);
}
const WEST_LINKS = [
  [543.6, 646.6, 557.4, 668.4],
  [547.6, 626.9, 568.8, 647.4],
  [564.1, 639.9, 580.8, 658.4],
] as const;
function inWestLink(x: number, z: number) {
  return WEST_LINKS.some(([x0, z0, x1, z1]) => x >= x0 - 0.6 && x <= x1 + 0.6 && z >= z0 - 0.6 && z <= z1 + 0.6);
}
const ENGINEERING_MUCHOW = new Set([
  -2762971, 205668771, 205668772, 205668773, 205668774, 205668775, 205668776, 205668778, 205668779, 205668780,
  205668781, 205668783,
]);
const ENGINEERING_LATER = new Set([-9826676, -9826677]);
const KITTREDGE = new Set([-12097289, 46938908, 46938896, 46938897, 216535335, -11964909]);
const KITTREDGE_HALL = new Set([46938896, 46938897, 216535335, -11964909]);
const SERVICE = new Set([359421635, 46938870, 46938873, 949127181, 216703114]);
function campusFloors(id: number, name: string, levels: number, area: number) {
  if (id === 205668780) return 2;
  if (id === 46938908 || id === -12097289) return 4;
  if (KITTREDGE.has(id) && !(name === "Arnett Hall" && area < 90)) return 3;
  if (id === 46938871) return 5;
  if (id === 46938901) return 2;
  if (id === 301963744) return 4;
  if (id === 1436763895) return 4;
  if (id === 46938905) return 3;
  if (id === 46938894) return 3;
  if (id === 46938873) return 2;
  if (id === 206682696) return 2;
  if (/Athens Court|Faculty Staff Court|Marine Court/.test(name)) return 2;
  if (!name && area < 90) return 1;
  return levels;
}

// Buildings with their own photo-matched module. The generic pass must not draw them too.
const modeled = new Set<number>([
  ...leedsIds,
  ...engineeringIds,
  ...eventsCenterIds,
  ...fiskeIds,
  ...kittredgeIds,
  ...wolfLawIds,
]);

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
    if (modeled.has(id)) continue;
    const mainCampus = district === 46226108;
    const dorm = /Hall|Stearns|Darley|Court|Kittredge/.test(name);
    const lab =
      !mainCampus &&
      /Aerospace Engineering|Sustainability|Biotec|Space Science|Wolf Law|Learning Laboratory/.test(name);
    const arena = id === 46938886;
    const highRise = levels >= 6;
    const chap = id === 1436763895;
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1]);
    const grades = ring.map(([x, z]) => ground(x, z));
    const min = Math.min(...grades);
    const max = Math.max(...grades);
    const area = ringSpanArea(ring);
    const arnettBridge = name === "Arnett Hall" && area < 90;
    const suspended = id === engineeringBridge || arnettBridge;
    const bottom = id === engineeringBridge ? max + 5.2 : arnettBridge ? max + 3.55 : min - 3;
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
    const muchow = ENGINEERING_MUCHOW.has(id);
    const laterEng = ENGINEERING_LATER.has(id);
    const engineering = muchow || laterEng || id === engineeringBridge;
    const tower = id === 205668779 || id === 205668781;
    const office = id === 205668780;
    const kittredge = KITTREDGE.has(id);
    const kittredgeWest = id === 46938908;
    const kittredgeCentral = id === -12097289;
    const kittredgeHall = KITTREDGE_HALL.has(id);
    const andrews = id === 46938896;
    const buckingham = id === 46938897;
    const smith = id === 216535335;
    const arnett = id === -11964909;
    const wolf = id === -12098405;
    const fiske = id === 46938901;
    const observatory = id === 46938893;
    const autopark = id === 46938871;
    const practice = id === 206682696;
    const education = id === 46938905;
    const slhs = id === 46938894;
    const energy = id === 301963744;
    const grounds = id === 359421635;
    const police = id === 46938870;
    const ehs = id === 46938873;
    const athens = /Athens Court/.test(name);
    const facultyCourt = /Faculty Staff Court/.test(name);
    const marine = /Marine Court/.test(name);
    const housingCourt = athens || facultyCourt || marine;
    const service = SERVICE.has(id);
    const shedlet = mainCampus && !name && area < 90 && !suspended;
    const floors = mainCampus ? campusFloors(id, name, levels, area) : levels;
    const story = muchow || laterEng
      ? 3.42
      : kittredgeWest
        ? 3.18
        : kittredgeCentral
          ? 3.34
          : kittredgeHall
            ? 3.24
            : kittredge
              ? 3.22
              : wolf
                ? 3.28
                : fiske
                  ? 3.15
                  : arena
                    ? 5.1
                    : practice
                      ? 6.4
                      : autopark
                        ? 3.05
                        : energy
                          ? 4.55
                          : housingCourt
                            ? 2.88
                            : observatory
                              ? 3.4
                              : education
                                ? 3.42
                                : slhs
                                  ? 3.22
                                  : chap
                                    ? 4.05
                                    : ehs
                                      ? 3.55
                                      : police
                                        ? 3.35
                                        : shedlet
                                          ? 2.7
                                          : id === -12098405
                                            ? 3.3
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
          : fiske
            ? grade + 6.55
            : arena
              ? grade + 20.4
              : observatory
                ? grade + 4.55
                : practice
                  ? grade + 15.6
                  : autopark
                    ? grade + 15.6
                    : energy
                      ? grade + 19.4
                      : chap
                        ? grade + 16.8
                        : tower
                          ? grade + 5 * 3.42 + 1.35
                          : grade + floors * story + 1.1;
    const stone = chap
      ? 0xc4a06a
      : muchow || tower
        ? 0x9a958c
        : laterEng
          ? 0xc4a07a
          : fiske
            ? 0x9a958c
            : arena
              ? 0xa89886
              : autopark
                ? 0xc4beb2
                : observatory
                  ? 0xb08968
                  : practice
                    ? 0xb7b1a6
                    : energy
                      ? 0xb9866b
                      : grounds
                        ? 0xa89886
                        : police
                          ? 0xb08968
                          : ehs
                            ? 0x9a958c
                            : service
                              ? 0xa89886
                              : wolf
                                ? 0xc4a07a
                                : kittredgeWest
                                  ? 0xc4a882
                                  : andrews
                                    ? 0xc4a882
                                    : buckingham
                                      ? 0xbf9374
                                      : smith
                                        ? 0xc39982
                                        : arnett
                                          ? 0xb9866b
                                          : kittredge
                                            ? 0xb9866b
                                            : education
                                              ? 0xc4a07a
                                              : slhs
                                                ? 0xb9866b
                                                : athens
                                                  ? 0x6a4036
                                                  : facultyCourt
                                                    ? 0x7a4c3c
                                                    : marine
                                                      ? 0xc4a06a
                                                      : shedlet
                                                        ? 0xa89886
                                                        : lab
                                                          ? 0xc79171
                                                          : highRise && dorm
                                                            ? id === 1352305804
                                                              ? 0xd0aa87
                                                              : 0x9f6046
                                                            : mainCampus
                                                              ? [0xbf9374, 0xb9866b, 0xad785d, 0xc39982, 0xbd8c6d][Math.abs(id) % 5]
                                                              : [0x895747, 0xb48c72, 0xc0a894, 0xa07565][Math.abs(id) % 4];
    const lowX = Math.min(...xs),
      highX = Math.max(...xs);
    const lowZ = Math.min(...zs),
      highZ = Math.max(...zs);
    const distance = Math.min(highX - lowX, highZ - lowZ);
    const shed = muchow && !tower && !office && !suspended;
    // A flat roof keeps long commercial frontages and the dense
    // Broadway courtyard from folding over their own concave corners.
    // Main Campus halls take a tile pitch when the inset stays inside
    // the footprint. The office-tower podium stays flat under the shaft.
    const campusPitch =
      mainCampus &&
      (ring.length > 8 || slhs) &&
      !suspended &&
      !stage &&
      !lab &&
      !arena &&
      !highRise &&
      !chap &&
      !fiske &&
      !autopark &&
      !service &&
      !shed &&
      !office &&
      !tower &&
      !practice &&
      !energy &&
      !ehs
        ? pitchedCampusRoof(ring, distance)
        : null;
    const flat =
      suspended ||
      stage ||
      lab ||
      arena ||
      highRise ||
      chap ||
      fiske ||
      autopark ||
      service ||
      office ||
      tower ||
      practice ||
      energy ||
      ehs ||
      (ring.length > 26 && !campusPitch && !shed) ||
      id === 431976854 ||
      id === 1382710922 ||
      (highX < -469 && lowZ < 290);
    const rise = shed
      ? Math.min(7.2, Math.max(3.1, Math.max(highX - lowX, highZ - lowZ) * 0.26))
      : tower || flat
        ? 0
        : campusPitch
          ? campusPitch.rise
          : Math.min(housingCourt ? 2.15 : slhs ? 2.8 : 4.4, distance * (housingCourt ? 0.16 : slhs ? 0.15 : 0.14));
    const cap = buckingham
      ? 0x8a8d8c
      : muchow || laterEng || kittredge || wolf || education || slhs || housingCourt || observatory || police
        ? 0x994d38
        : chap
          ? 0xc4b08a
          : tower || office || flat
            ? fiske
              ? 0xa89f90
              : practice || energy || autopark || ehs
                ? 0x8d877c
                : arena
                  ? 0x6a6660
                  : 0x68655e
            : mainCampus || engineering || levels >= 3
              ? 0x994d38
              : 0x574944;
    const top = new Vector2((lowX + highX) / 2, (lowZ + highZ) / 2);
    const wallTop = (px: number, pz: number) => (shed ? eave + shedTowardTower(ring, px, pz, rise) : eave);
    // Fiske's 65-foot projection dome sits on a board-formed drum.
    // The radius and center follow the arc in the mapped northeast wall.
    if (fiske) {
      const drumTop = grade + 8.35;
      for (let i = 0; i < 28; i++) {
        const a0 = (i * Math.PI * 2) / 28,
          a1 = ((i + 1) * Math.PI * 2) / 28;
        face(
          0x9a958c,
          [633.67 + 13.72 * Math.cos(a0), grade - 0.15, 564.83 + 13.72 * Math.sin(a0)],
          [633.67 + 13.72 * Math.cos(a1), grade - 0.15, 564.83 + 13.72 * Math.sin(a1)],
          [633.67 + 13.72 * Math.cos(a1), drumTop, 564.83 + 13.72 * Math.sin(a1)],
          [633.67 + 13.72 * Math.cos(a0), drumTop, 564.83 + 13.72 * Math.sin(a0)],
        );
      }
      const crown = (i: number, j: number): Point => {
        const a = ((i + (j % 2) * 0.5) * Math.PI) / 12,
          b = (j * Math.PI) / 14;
        return [
          633.67 + 11.35 * Math.cos(a) * Math.cos(b),
          drumTop - 0.15 + 10.7 * Math.sin(b),
          564.83 + 11.35 * Math.sin(a) * Math.cos(b),
        ];
      };
      for (let j = 0; j < 7; j++)
        for (let i = 0; i < 24; i++) {
          const a = crown(i, j),
            b = crown(i + 1, j),
            c = crown(i + 1, j + 1),
            d = crown(i, j + 1);
          face(0xd5d8dc, a, b, d);
          if (j < 6) face(0xc5c9ce, b, c, d);
        }
    }
    entranceFront(id, ground, face);
    const polygon = ring.map(([x, z]) => new Vector2(x, z));
    const separateRoof = Boolean(campusPitch?.separate);
    const inset = (i: number): Point => {
      if (campusPitch && !separateRoof) {
        const [x, z] = campusPitch.cap[i] ?? campusPitch.cap[i % campusPitch.cap.length];
        return [x, eave + rise, z];
      }
      const v = polygon[i].clone().lerp(top, tower || flat || separateRoof ? 0 : 0.34);
      return [v.x, eave + rise, v.y];
    };
    if (chap) {
      for (let level = 1; level <= floors; level++) {
        const y = grade + level * story;
        for (const [a, b, c] of ShapeUtils.triangulateShape(polygon, []))
          face(0xd8c39a, [polygon[a].x, y, polygon[a].y], [polygon[b].x, y, polygon[b].y], [polygon[c].x, y, polygon[c].y]);
      }
    } else if (shed) {
      const peak = (i: number): Point => [polygon[i].x, wallTop(polygon[i].x, polygon[i].y) + 0.12, polygon[i].y];
      for (const [a, b, c] of ShapeUtils.triangulateShape(polygon, [])) face(cap, peak(a), peak(b), peak(c));
    } else for (const [a, b, c] of ShapeUtils.triangulateShape(polygon, [])) face(cap, inset(a), inset(b), inset(c));
    if (separateRoof && campusPitch) {
      const roof = campusPitch.ring.map(([x, z]) => new Vector2(x, z));
      const peak = (i: number): Point => [campusPitch.cap[i][0], eave + rise, campusPitch.cap[i][1]];
      for (const [a, b, c] of ShapeUtils.triangulateShape(roof, [])) face(cap, peak(a), peak(b), peak(c));
      for (let i = 0; i < campusPitch.ring.length; i++) {
        const j = (i + 1) % campusPitch.ring.length;
        const [x, z] = campusPitch.ring[i],
          [xx, zz] = campusPitch.ring[j];
        face(cap, [x, eave, z], [xx, eave, zz], peak(j), peak(i));
      }
    }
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
      const topA = wallTop(x, z),
        topB = wallTop(xx, zz);
      if (!chap && (muchow || practice || energy) && !suspended) {
        const baseTop = Math.min(eave - 0.35, grade + (practice ? 2.4 : energy ? 3.4 : 3.15));
        face(0xbf9374, [x, bottom, z], [xx, bottom, zz], [xx, baseTop, zz], [x, baseTop, z]);
        face(stone, [x, baseTop, z], [xx, baseTop, zz], [xx, topB, zz], [x, topA, z]);
      } else if (!chap) face(stone, [x, bottom, z], [xx, bottom, zz], [xx, topB, zz], [x, topA, z]);
      if (rise && !separateRoof && !shed) face(cap, [x, eave, z], [xx, eave, zz], inset(j), inset(i));
      // Nearby academic elevations have individual bays. Residential
      // context uses continuous recessed bands to limit geometry.
      const point = (u: number, y: number): Point => [
        x + dx * u + (0.09 * dz * winding) / length,
        y,
        z + dz * u - (0.09 * dx * winding) / length,
      ];
      if (chap) {
        for (let level = 0; level < floors; level++) {
          const y = grade + 0.35 + level * story;
          face(0xd8c39a, point(0.02, y), point(0.98, y), point(0.98, y + 0.28), point(0.02, y + 0.28));
          face(0xc45a28, point(0, y + story - 0.55), point(1, y + story - 0.55), point(1, y + story - 0.38), point(0, y + story - 0.38));
        }
        continue;
      }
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
        face(
          muchow ? 0x8d877c : kittredgeWest || wolf ? 0xe4d8c4 : 0xd7c5b3,
          point(0, (shed ? Math.min(topA, topB) : eave) - 0.36),
          point(1, (shed ? Math.min(topA, topB) : eave) - 0.36),
          point(1, shed ? topB : eave),
          point(0, shed ? topA : eave),
        );
      if (length < 2.3) continue;
      const mx = (x + xx) / 2,
        mz = (z + zz) / 2;
      if (kittredgeWest && inWestLink(mx, mz) && length > 3.4) {
        const glassLow = grade + 3.28,
          glassHigh = eave - 0.18;
        face(0x3d515c, point(0.04, glassLow), point(0.96, glassLow), point(0.96, glassHigh), point(0.04, glassHigh));
        const mullions = Math.max(2, Math.round(length / 1.35));
        for (let m = 0; m <= mullions; m++) {
          const u = m / mullions;
          face(0x1c1f22, point(u - 0.012, glassLow), point(u + 0.012, glassLow), point(u + 0.012, glassHigh), point(u - 0.012, glassHigh));
        }
        face(0xd8cbb4, point(0, glassLow - 0.22), point(1, glassLow - 0.22), point(1, glassLow), point(0, glassLow));
        continue;
      }
      const spacing = wolf
        ? 2.25
        : laterEng
          ? 3.15
          : muchow
            ? 2.7
            : kittredgeCentral
              ? 2.85
              : kittredge
                ? 3.15
                : housingCourt
                  ? 2.85
                  : practice
                    ? 8.4
                    : arena
                      ? 6.4
                      : autopark
                        ? 5.2
                        : education
                          ? 2.55
                          : slhs
                            ? 3.15
                            : energy || ehs
                              ? 4.6
                              : police
                                ? 3.2
                                : lab
                                  ? 3
                                  : dorm
                                    ? 3.3
                                    : engineering
                                      ? 4.65
                                      : 4.1;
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
      if (fiske) {
        if (length > 6) {
          const y = grade + 1.35;
          face(0x2a3a42, point(0.28, y), point(0.72, y), point(0.72, y + 1.55), point(0.28, y + 1.55));
        }
        continue;
      }
      if (observatory) {
        if (length > 3.2) {
          const lights = Math.max(1, Math.floor(length / 3.4));
          for (let k = 0; k < lights; k++) {
            const u = (k + 0.32) / lights,
              v = (k + 0.68) / lights;
            face(0xd8cbb4, point(u - 0.04 / lights, grade + 1.05), point(v + 0.04 / lights, grade + 1.05), point(v + 0.04 / lights, grade + 1.22), point(u - 0.04 / lights, grade + 1.22));
            face(0x2a3338, point(u, grade + 1.22), point(v, grade + 1.22), point(v, grade + 3.35), point(u, grade + 3.35));
          }
        }
        continue;
      }
      if (autopark) {
        for (let level = 0; level < floors; level++) {
          const y = grade + 0.55 + level * story;
          face(0x3a4248, point(0.06, y), point(0.94, y), point(0.94, y + 1.85), point(0.06, y + 1.85));
          face(0xc4beb2, point(0, y + 1.85), point(1, y + 1.85), point(1, y + 2.18), point(0, y + 2.18));
        }
        continue;
      }
      if (practice) {
        if (length > 8) {
          face(0x8d2f2a, point(0.08, grade + 0.2), point(0.22, grade + 0.2), point(0.22, grade + 3.15), point(0.08, grade + 3.15));
          face(0x2a3338, point(0.42, grade + 8.6), point(0.58, grade + 8.6), point(0.58, grade + 10.4), point(0.42, grade + 10.4));
        }
        face(0x994d38, point(0, eave - 1.15), point(1, eave - 1.15), point(1, eave), point(0, eave));
        continue;
      }
      if (housingCourt) {
        for (let level = 0; level < floors; level++) {
          const y = grade + 0.95 + level * story;
          const units = Math.max(1, Math.floor(length / 2.85));
          for (let k = 0; k < units; k++) {
            const u = (k + 0.18) / units,
              v = (k + 0.48) / units,
              d0 = (k + 0.62) / units,
              d1 = (k + 0.82) / units;
            face(athens || facultyCourt ? 0x3a2a24 : 0x3b3029, point(d0, grade + level * story), point(d1, grade + level * story), point(d1, grade + level * story + 2.15), point(d0, grade + level * story + 2.15));
            face(0x394852, point(u, y), point(v, y), point(v, y + 1.35), point(u, y + 1.35));
          }
        }
        if (athens && length > 8) {
          const railY = grade + story + 0.15;
          face(0xb5523a, point(0.02, railY), point(0.98, railY), point(0.98, railY + 0.92), point(0.02, railY + 0.92));
          face(0x8d3d2c, point(0.02, railY + 0.92), point(0.98, railY + 0.92), point(0.98, railY + 1.04), point(0.02, railY + 1.04));
        }
        continue;
      }
      for (let level = tower || arena ? Math.max(0, floors - 1) : 0; level < (seec ? 2 : floors); level++) {
        const y = grade + (lab ? 0.48 : muchow ? 1.35 : 1.1) + level * story;
        if (lab || highRise || chap || arena) {
          face(
            chap ? 0xccccbd : arena ? 0x65483a : 0xe0c9ad,
            point(0, y - 0.46),
            point(1, y - 0.46),
            point(1, y - 0.2),
            point(0, y - 0.2),
          );
        }
        for (let k = 0; k < bays; k++) {
          const gap = wolf ? 0.34 : muchow ? 0.28 : education ? 0.18 : id === -12098405 ? 0.265 : lab || chap ? 0.045 : highRise ? 0.15 : 0.21;
          const u = (k + gap) / bays,
            v = (k + 1 - gap) / bays;
          if (!level && doors.some((d) => d.u > u - 1.5 / length && d.u < v + 1.5 / length)) continue;
          if (lab || highRise || chap) {
            const h = chap ? 3 : lab ? 3.23 : 1.7;
            const mid = (u + v) / 2;
            for (const [a, b] of [
              [u, mid - 0.05 / length],
              [mid + 0.05 / length, v],
            ]) {
              face(
                chap ? 0x413835 : (k + level) % 4 ? 0x375363 : 0x637983,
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
              wolf || kittredge || education || slhs || police ? 0xd8cbb4 : 0xd4c6b1,
              point(u - 0.04 / bays, y - 0.2),
              point(v + 0.04 / bays, y - 0.2),
              point(v + 0.04 / bays, y),
              point(u - 0.04 / bays, y),
            );
          const paneH = wolf
            ? level === 0
              ? 2.85
              : 2.55
            : muchow
              ? 1.52
              : laterEng
                ? 2.15
                : education
                  ? level === 0
                    ? 2.45
                    : 2.15
                  : slhs
                    ? 1.72
                    : energy || ehs
                      ? 1.45
                      : kittredgeCentral
                        ? 1.94
                        : 1.89;
          face(
            muchow ? ((k + level) % 3 ? 0x2a3338 : 0x375363) : (k + level) % 3 ? 0x394852 : 0x53616a,
            point(u, y),
            point(v, y),
            point(v, y + paneH),
            point(u, y + paneH),
          );
        }
      }
    }
    const prism = (color: number, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => {
      face(color, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]);
      face(color, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]);
      face(color, [x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]);
      face(color, [x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]);
      face(color, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
    };
    if (wolf) {
      for (const [cx, cz, h] of [
        [712.4, 838.6, 14.8],
        [724.6, 838.8, 14.6],
        [709.8, 852.4, 15.4],
        [748.2, 818.5, 16.8],
        [688.4, 822.6, 15.2],
        [756.4, 868.2, 16.4],
      ] as const) {
        const y0 = ground(cx, cz);
        prism(0xc4a07a, cx - 0.78, cz - 0.78, cx + 0.78, cz + 0.78, y0 + h - 3.4, y0 + h);
        prism(0xd8cbb4, cx - 0.9, cz - 0.9, cx + 0.9, cz + 0.9, y0 + h, y0 + h + 0.22);
      }
    }
    if (observatory) {
      const cx = 670.2,
        cz = 556.0;
      for (let j = 0; j < 6; j++)
        for (let i = 0; i < 18; i++) {
          const dome = (ii: number, jj: number): Point => {
            const a = (ii * Math.PI * 2) / 18,
              b = (jj * Math.PI) / 12;
            return [cx + 4.6 * Math.cos(a) * Math.cos(b), eave + 0.35 + 4.4 * Math.sin(b), cz + 4.6 * Math.sin(a) * Math.cos(b)];
          };
          face(0xe8e4dc, dome(i, j), dome(i + 1, j), dome(i, j + 1));
          if (j < 5) face(0xd5d0c6, dome(i + 1, j), dome(i + 1, j + 1), dome(i, j + 1));
        }
      face(0x6a6660, [cx - 0.18, eave + 0.55, cz - 4.55], [cx + 0.18, eave + 0.55, cz - 4.55], [cx + 0.18, eave + 4.55, cz - 0.2], [cx - 0.18, eave + 4.55, cz - 0.2]);
    }
    if (education) {
      const towerTop = grade + 5 * 3.42 + 0.85;
      prism(0xc4a07a, 577.2, 717.5, 608.9, 769.2, eave - 0.15, towerTop);
      for (let floor = 0; floor < 5; floor++) {
        const y = grade + (floor === 0 ? 0.55 : 1.15) + floor * 3.42;
        const h = floor === 0 ? 2.85 : 1.95;
        for (const zFace of [717.35, 769.35]) {
          for (let bay = 0; bay < 4; bay++) {
            const x0 = 579.4 + bay * 7.1;
            face(0xd8cbb4, [x0 - 0.12, y - 0.12, zFace], [x0 + 5.15, y - 0.12, zFace], [x0 + 5.15, y, zFace], [x0 - 0.12, y, zFace]);
            face(0x2f3c44, [x0, y, zFace], [x0 + 2.35, y, zFace], [x0 + 2.35, y + h, zFace], [x0, y + h, zFace]);
            face(0x2f3c44, [x0 + 2.55, y, zFace], [x0 + 4.95, y, zFace], [x0 + 4.95, y + h, zFace], [x0 + 2.55, y + h, zFace]);
          }
        }
        face(0x2f3c44, [577.05, y + 0.35, 728.4], [577.05, y + 0.35, 730.1], [577.05, y + 2.55, 730.1], [577.05, y + 2.55, 728.4]);
        face(0x2f3c44, [577.05, y + 0.35, 756.8], [577.05, y + 0.35, 758.5], [577.05, y + 2.55, 758.5], [577.05, y + 2.55, 756.8]);
      }
      face(0x3a3834, [576.9, towerTop, 717.2], [609.2, towerTop, 717.2], [609.2, towerTop, 769.5], [576.9, towerTop, 769.5]);
      face(0x2c2b28, [576.9, towerTop, 717.2], [609.2, towerTop, 717.2], [609.2, towerTop + 0.38, 717.2], [576.9, towerTop + 0.38, 717.2]);
      face(0x2c2b28, [576.9, towerTop, 769.5], [609.2, towerTop, 769.5], [609.2, towerTop + 0.38, 769.5], [576.9, towerTop + 0.38, 769.5]);
      face(0x2c2b28, [576.9, towerTop, 717.2], [576.9, towerTop, 769.5], [576.9, towerTop + 0.38, 769.5], [576.9, towerTop + 0.38, 717.2]);
      face(0x2c2b28, [609.2, towerTop, 717.2], [609.2, towerTop, 769.5], [609.2, towerTop + 0.38, 769.5], [609.2, towerTop + 0.38, 717.2]);
    }
    if (autopark) {
      const towerTop = grade + 18.4;
      prism(0xc4a07a, 859.2, 228.4, 868.6, 242.2, grade - 0.2, towerTop);
      for (let floor = 0; floor < 5; floor++) {
        const y = grade + 1.1 + floor * 3.05;
        face(0x3d515c, [858.95, y, 230.2], [858.95, y, 240.4], [858.95, y + 2.15, 240.4], [858.95, y + 2.15, 230.2]);
      }
      face(0x994d38, [858.8, towerTop, 228.0], [869.0, towerTop, 228.0], [863.9, towerTop + 2.15, 235.3], [858.8, towerTop, 228.0]);
      face(0x994d38, [869.0, towerTop, 228.0], [869.0, towerTop, 242.6], [863.9, towerTop + 2.15, 235.3], [869.0, towerTop, 228.0]);
      face(0x994d38, [869.0, towerTop, 242.6], [858.8, towerTop, 242.6], [863.9, towerTop + 2.15, 235.3], [869.0, towerTop, 242.6]);
      face(0x994d38, [858.8, towerTop, 242.6], [858.8, towerTop, 228.0], [863.9, towerTop + 2.15, 235.3], [858.8, towerTop, 242.6]);
    }
    if (energy) {
      prism(0x8d877c, 958.4, 318.6, 961.2, 321.4, eave - 0.4, eave + 11.6);
      prism(0x8d877c, 966.8, 318.6, 969.6, 321.4, eave - 0.4, eave + 13.2);
      prism(0x9a958c, 934.2, 328.4, 948.6, 338.8, grade - 0.2, grade + 6.4);
      face(0x3d515c, [933.95, grade + 0.4, 329.2], [933.95, grade + 0.4, 338.0], [933.95, grade + 5.6, 338.0], [933.95, grade + 5.6, 329.2]);
    }
    if (ehs) {
      prism(0x9a958c, 934.4, 262.6, 946.8, 274.2, eave - 0.2, eave + 3.4);
      face(0x994d38, [934.1, eave + 3.4, 262.3], [947.1, eave + 3.4, 262.3], [940.6, eave + 4.55, 268.4], [934.1, eave + 3.4, 262.3]);
      face(0x994d38, [947.1, eave + 3.4, 262.3], [947.1, eave + 3.4, 274.5], [940.6, eave + 4.55, 268.4], [947.1, eave + 3.4, 262.3]);
      face(0x994d38, [947.1, eave + 3.4, 274.5], [934.1, eave + 3.4, 274.5], [940.6, eave + 4.55, 268.4], [947.1, eave + 3.4, 274.5]);
      face(0x994d38, [934.1, eave + 3.4, 274.5], [934.1, eave + 3.4, 262.3], [940.6, eave + 4.55, 268.4], [934.1, eave + 3.4, 274.5]);
    }
    if (chap) {
      for (let x = 704; x <= 770; x += 8.2)
        for (let z = 344; z <= 410; z += 8.2) {
          if (!roofPointIn(x, z, ring) || x < lowX + 3 || x > highX - 3 || z < lowZ + 3 || z > highZ - 3) continue;
          prism(0xc4a06a, x - 0.28, z - 0.28, x + 0.28, z + 0.28, grade, eave);
        }
    }
    if (kittredgeCentral) {
      const bridgeY = grade + 7.55;
      prism(0xd8cbb4, 647.7, 669.9, 667.3, 674.3, bridgeY - 1.45, bridgeY - 1.15);
      prism(0x3d515c, 648.1, 670.15, 666.9, 674.05, bridgeY - 1.15, bridgeY + 1.35);
      prism(0xd8cbb4, 647.9, 670.05, 667.1, 674.15, bridgeY + 1.35, bridgeY + 1.72);
      prism(0x994d38, 647.5, 669.7, 667.5, 674.5, bridgeY + 1.72, bridgeY + 2.28);
      const towerTop = ground(684.4, 621.8) + 19.4;
      prism(0xb9866b, 680.6, 617.7, 688.2, 625.9, grade - 0.4, towerTop);
      face(0x994d38, [680.2, towerTop, 617.3], [688.6, towerTop, 617.3], [684.4, towerTop + 2.05, 621.8], [680.2, towerTop, 617.3]);
      face(0x994d38, [688.6, towerTop, 617.3], [688.6, towerTop, 626.3], [684.4, towerTop + 2.05, 621.8], [688.6, towerTop, 617.3]);
      face(0x994d38, [688.6, towerTop, 626.3], [680.2, towerTop, 626.3], [684.4, towerTop + 2.05, 621.8], [688.6, towerTop, 626.3]);
      face(0x994d38, [680.2, towerTop, 626.3], [680.2, towerTop, 617.3], [684.4, towerTop + 2.05, 621.8], [680.2, towerTop, 626.3]);
    }
    if (id === -9826677) {
      const dlcEave = eave;
      for (let i = 0; i < 16; i++) {
        const a0 = (i * Math.PI * 2) / 16,
          a1 = ((i + 1) * Math.PI * 2) / 16;
        face(
          0xd8cbb4,
          [786.2 + 2.2 * Math.cos(a0), dlcEave, 124.8 + 2.2 * Math.sin(a0)],
          [786.2 + 2.2 * Math.cos(a1), dlcEave, 124.8 + 2.2 * Math.sin(a1)],
          [786.2 + 2.2 * Math.cos(a1), dlcEave + 1.3, 124.8 + 2.2 * Math.sin(a1)],
          [786.2 + 2.2 * Math.cos(a0), dlcEave + 1.3, 124.8 + 2.2 * Math.sin(a0)],
        );
      }
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 14; i++) {
          const dome = (ii: number, jj: number): Point => {
            const a = (ii * Math.PI * 2) / 14,
              b = (jj * Math.PI) / 10;
            return [786.2 + 2.25 * Math.cos(a) * Math.cos(b), dlcEave + 1.3 + 2.15 * Math.sin(b), 124.8 + 2.25 * Math.sin(a) * Math.cos(b)];
          };
          face(0xe8e4dc, dome(i, j), dome(i + 1, j), dome(i, j + 1));
          if (j < 4) face(0xd5d0c6, dome(i + 1, j), dome(i + 1, j + 1), dome(i, j + 1));
        }
    }
    if (tower) {
      face(0x2c2e30, [lowX + 1.2, eave - 1.35, lowZ - 0.08], [highX - 1.2, eave - 1.35, lowZ - 0.08], [highX - 1.2, eave - 0.25, lowZ - 0.08], [lowX + 1.2, eave - 0.25, lowZ - 0.08]);
      face(0x2c2e30, [lowX + 1.2, eave - 1.35, highZ + 0.08], [highX - 1.2, eave - 1.35, highZ + 0.08], [highX - 1.2, eave - 0.25, highZ + 0.08], [lowX + 1.2, eave - 0.25, highZ + 0.08]);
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
  // ECOT: OSM levels=2 is the podium. CU counts eleven floors on the
  // board-formed shaft, with sandstone stair bays and a monopitch crown.
  const y = ground(ECOT.x, ECOT.z);
  const shaft = [
    [ECOT.x - 8.4, ECOT.z - 6.7],
    [ECOT.x + 8.4, ECOT.z - 6.7],
    [ECOT.x + 8.4, ECOT.z + 6.7],
    [ECOT.x - 8.4, ECOT.z + 6.7],
  ];
  const shaftTop = y + 11 * 3.48;
  for (let i = 0; i < 4; i++) {
    const [x, z] = shaft[i],
      [xx, zz] = shaft[(i + 1) % 4];
    face(0x9a958c, [x, y + 5.1, z], [xx, y + 5.1, zz], [xx, shaftTop, zz], [x, shaftTop, z]);
    const corner = (u: number, h: number): Point => [
      x + (xx - x) * u + 0.04 * (zz - z),
      h,
      z + (zz - z) * u - 0.04 * (xx - x),
    ];
    face(0x2c2e30, corner(0.08, shaftTop - 2.35), corner(0.92, shaftTop - 2.35), corner(0.92, shaftTop - 0.85), corner(0.08, shaftTop - 0.85));
    const lights = Math.abs(xx - x) > 12 ? 4 : 3;
    for (let n = 0; n < lights; n++) {
      const u = (n + 0.5) / lights;
      face(0x35434c, corner(u - 0.018, shaftTop + 0.55), corner(u + 0.018, shaftTop + 0.55), corner(u + 0.018, shaftTop + 2.55), corner(u - 0.018, shaftTop + 2.55));
    }
  }
  const crownHigh = shaftTop + 6.4,
    crownLow = shaftTop + 3.55;
  face(0x9a958c, [shaft[0][0] - 0.25, shaftTop, shaft[0][1] - 0.25], [shaft[1][0] + 0.25, shaftTop, shaft[1][1] - 0.25], [shaft[1][0] + 0.25, crownHigh, shaft[1][1] - 0.25], [shaft[0][0] - 0.25, crownHigh, shaft[0][1] - 0.25]);
  face(0x9a958c, [shaft[3][0] - 0.25, shaftTop, shaft[3][1] + 0.25], [shaft[2][0] + 0.25, shaftTop, shaft[2][1] + 0.25], [shaft[2][0] + 0.25, crownLow, shaft[2][1] + 0.25], [shaft[3][0] - 0.25, crownLow, shaft[3][1] + 0.25]);
  face(
    0x8d877c,
    [shaft[0][0] - 0.25, crownHigh, shaft[0][1] - 0.25],
    [shaft[1][0] + 0.25, crownHigh, shaft[1][1] - 0.25],
    [shaft[2][0] + 0.25, crownLow, shaft[2][1] + 0.25],
    [shaft[3][0] - 0.25, crownLow, shaft[3][1] + 0.25],
  );
  for (const [sx, sz, faceDir] of [
    [638.6, 168.4, -1],
    [649.6, 139.4, 1],
  ] as const) {
    const stairH = 24.8;
    face(0x9a958c, [sx - 2.8, y, sz - 2.9], [sx + 2.8, y, sz - 2.9], [sx + 2.8, y + stairH, sz - 2.9], [sx - 2.8, y + stairH, sz - 2.9]);
    face(0x9a958c, [sx + 2.8, y, sz - 2.9], [sx + 2.8, y, sz + 2.9], [sx + 2.8, y + stairH, sz + 2.9], [sx + 2.8, y + stairH, sz - 2.9]);
    face(0x9a958c, [sx + 2.8, y, sz + 2.9], [sx - 2.8, y, sz + 2.9], [sx - 2.8, y + stairH, sz + 2.9], [sx + 2.8, y + stairH, sz + 2.9]);
    face(0x9a958c, [sx - 2.8, y, sz + 2.9], [sx - 2.8, y, sz - 2.9], [sx - 2.8, y + stairH, sz - 2.9], [sx - 2.8, y + stairH, sz + 2.9]);
    face(0xb5987c, [sx + faceDir * 2.86, y + 1.1, sz - 1.25], [sx + faceDir * 2.86, y + 1.1, sz + 1.25], [sx + faceDir * 2.86, y + stairH - 1.1, sz + 1.25], [sx + faceDir * 2.86, y + stairH - 1.1, sz - 1.25]);
    for (let floor = 0; floor < 8; floor++) {
      const paneY = y + 2.25 + floor * 2.72;
      face(0x35434c, [sx + faceDir * 2.94, paneY, sz - 0.55], [sx + faceDir * 2.94, paneY, sz + 0.55], [sx + faceDir * 2.94, paneY + 1.22, sz + 0.55], [sx + faceDir * 2.94, paneY + 1.22, sz - 0.55]);
    }
    face(0x994d38, [sx - 3.0, y + stairH, sz - 3.1], [sx + 3.0, y + stairH, sz - 3.1], [sx + 3.0, y + stairH + 1.8, sz + 3.1], [sx - 3.0, y + stairH + 1.8, sz + 3.1]);
  }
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
          vec3 sky=vec3(.11,.17,.25)*(.6+.7*sash.y);
          diffuseColor.rgb=mix(diffuseColor.rgb*.3+sky,${glsl(palette.ink)},bars);
       } else if(normalAxis.y<.18 && diffuseColor.r>diffuseColor.g*1.25){
          diffuseColor.rgb*=1.+nearby*(.4*(seed-.5)-.34*joint);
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
