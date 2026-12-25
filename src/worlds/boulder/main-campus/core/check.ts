/**
 * The historic-core footprints stay on the surveyed rings.
 * Run: node --experimental-strip-types src/worlds/boulder/main-campus/core/check.ts
 */
import { mackyWalk, mackyRails, mackyTurrets } from "./quad.ts";
import { Bucket } from "./facade.ts";
import { buildFacadeBatches } from "./buildings.ts";
import { regentPlanters, regentWalk } from "./halls.ts";
import perimeter from "../../../../../data/processed/boulder/main-campus/core/perimeter.json" with { type: "json" };
import { sites, ringOf, surfaces } from "../../../../districts.ts";
import { oldMainDetails } from "../../../../oldMain.ts";
import { advance } from "../../../../motion.ts";
import { continuousHeight, interpolateCells } from "../../../../terrain.ts";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

interface Building {
  id: string;
  name: string;
  role: string;
  entrances: { x: number; z: number; estimated?: boolean; walk?: [number, number] }[];
  ring: [number, number][];
}

const file = fileURLToPath(
  new URL("../../../../../data/processed/boulder/main-campus/core/buildings.json", import.meta.url),
);
const data = JSON.parse(readFileSync(file, "utf8")) as {
  origin: { lat: number; lon: number };
  buildings: Building[];
};

function inside(x: number, z: number, ring: [number, number][]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const zi = ring[i][1];
    const xj = ring[j][0];
    const zj = ring[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

const errors: string[] = [];
const neighbors = JSON.parse(
  readFileSync(
    new URL("../../../../../data/processed/boulder/main-campus/core/neighbors.json", import.meta.url),
    "utf8",
  ),
) as typeof data;
if (data.origin.lat !== neighbors.origin.lat || data.origin.lon !== neighbors.origin.lon)
  errors.push("neighbor origin mismatch");
const all = [...data.buildings, ...neighbors.buildings];
if (new Set(all.map((b) => b.id)).size !== all.length) errors.push("duplicate building id");
if (data.origin.lat !== 40.00868 || data.origin.lon !== -105.27086)
  errors.push("origin moved off the Norlin lawn");
for (const name of ["Norlin Library", "Old Main", "Macky Auditorium", "University Memorial Center"]) {
  if (!data.buildings.some((building) => building.name === name)) errors.push(`missing ${name}`);
}
const norlin = data.buildings.find((building) => building.role === "norlin");
if (!norlin || !inside(0, 0, norlin.ring)) errors.push("shared origin is not inside the Norlin footprint");
const spawn: [number, number] = [-100.75, -1.12];
for (const building of all) {
  if (!building.ring.flat().every(Number.isFinite)) errors.push(building.name + " invalid coordinate");
  if (building.ring.length < 3) errors.push(`${building.name} ring is too short`);
  if (inside(spawn[0], spawn[1], building.ring)) errors.push(`quad spawn is inside ${building.name}`);
}
// Adjacent halls can share walls, but two walls must not cross through
// each other. Test strict intersections so shared OSM vertices are legal.
type Point = Building["ring"][number];
function turn(a: Point, b: Point, c: Point) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
}
for (const [i, building] of all.entries()) {
  const ring = building.ring;
  for (const other of all.slice(i + 1)) {
    const edges = other.ring;
    const crosses = ring.some((a, j) => {
      const b = ring[(j + 1) % ring.length];
      return edges.some((c, k) => {
        const d = edges[(k + 1) % edges.length];
        return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
      });
    });
    if (crosses) errors.push(`${building.name} crosses ${other.name}`);
  }
}
if (perimeter.origin.lat !== data.origin.lat || perimeter.origin.lon !== data.origin.lon)
  errors.push("perimeter origin mismatch");
const roads = [...perimeter.roads, ...perimeter.walks];
if (new Set(roads.map((r) => r.id)).size !== roads.length) errors.push("duplicate perimeter way");
for (const { id, line, width } of roads) {
  if (line.length < 2 || !line.flat().every(Number.isFinite) || !(width > 0))
    errors.push("invalid way/" + id);
}
const shells = [...perimeter.east, ...perimeter.fringe];
if (new Set(shells.map((s) => s.id)).size !== shells.length) errors.push("duplicate backdrop shell");
for (const { id, ring } of [perimeter.field, perimeter.pitch, ...perimeter.parking, ...shells]) {
  if (ring.length < 3 || !ring.flat().every(Number.isFinite)) errors.push("invalid area way/" + id);
}
// The former backdrop is now included in the solid district geometry.
const ids = new Set(sites.map((s) => s.id));
for (const { id } of shells) {
  if (all.some((b) => b.id === "way/" + id) || !ids.has(id)) errors.push("unmatched district way/" + id);
}
for (const b of sites) {
  const wall = ringOf(b.ring);
  if (wall.length < 3 || !wall.every((p) => Number.isFinite(p.x + p.z)) || !(b.levels > 0))
    errors.push("invalid district site " + b.id);
  for (const e of b.entrances)
    if (!wall.some((p) => Math.hypot(p.x - e.x, p.z - e.z) < 0.1)) errors.push("off-wall entrance " + b.id);
}
for (const way of surfaces.streets) {
  if (way.line.length < 2 || !way.line.flat().every(Number.isFinite) || way.width <= 0)
    errors.push("invalid way/" + way.id);
}
function obstructed(a: number[], b: number[]) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3);
  for (let i = 1; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n,
      z = a[1] + ((b[1] - a[1]) * i) / n;
    if (all.some(({ ring }) => inside(x, z, ring))) return true;
  }
  return false;
}
for (const { id, line, estimated } of perimeter.walks) {
  const [x, z] = line[0];
  if (id >= 0 || !estimated || !all.some((b) => b.entrances.some((e) => e.x === x && e.z === z)))
    errors.push("unmatched door link " + id);
  if (line.slice(1).some((p, i) => obstructed(line[i], p))) errors.push("obstructed door link " + id);
}
let entrances = 0;
for (const b of neighbors.buildings) {
  for (const entry of b.entrances) {
    if (!entry.estimated) continue;
    entrances++;
    if (!entry.walk || entry.walk.length !== 2 || !entry.walk.every(Number.isFinite)) {
      errors.push("missing frontage walk for " + b.name);
      continue;
    }
    if (obstructed([entry.x, entry.z], entry.walk)) errors.push("obstructed frontage walk for " + b.name);
  }
}
// A single high cell must extend across empty blocks instead of falling
// to zero. Keep the outdoor practice surface flat across the full pitch.
const sample = interpolateCells(new Map([["0,0", 7]]), 12);
if (sample(-355, 282) !== 7) errors.push("terrain drops at survey edge");
const surface = continuousHeight(sample, 12);
for (const [x, z] of perimeter.pitch.ring) {
  if (surface(x, z) !== -11) errors.push("Franklin Field is not level");
}
const centroid = (surface(246, 216) + surface(249, 213) + surface(249, 216)) / 3;
if (Math.abs(centroid - surface(248, 215)) > 1e-6) errors.push("Baker grade diverges from ground triangle");
// Exercise the actual district builders without a browser. Vary the grade to
// catch invalid sill heights and check the index spans used by visibility.
const batches = buildFacadeBatches((x, z) => z * 0.01 - x * 0.018);
for (const [name, batch] of Object.entries(batches)) {
  if (!(batch instanceof Bucket)) continue;
  const { positions, normals, indices, ends } = batch;
  if (!positions.length || positions.length !== normals.length || !positions.every(Number.isFinite))
    errors.push(name + " invalid facade vertices");
  if (ends.at(-1) !== indices.length || ends.some((n, i) => n % 3 || n <= (ends[i - 1] ?? 0)))
    errors.push(name + " invalid building ranges");
}
for (const bays of [batches.glass, batches.frames, batches.recesses]) {
  if (!bays.length || bays.some((bay) => !Object.values(bay).every(Number.isFinite)))
    errors.push("invalid facade instances");
}
// Walk both Old Main stairs to the mapped thresholds, check a sideways
// approach into each handrail and return along the same centerline.
const hall = all.find((b) => b.role === "old-main")!;
const ground = (_x: number, z: number) => 2 + z * 0.025;
const stairs = oldMainDetails(ground);
const grade = stairs.walk(ground);
const site = { rings: [...stairs.rings, hall.ring.map(([x, z]) => ({ x, z }))], nearTrunks: [] };
for (const door of hall.entrances) {
  const side = door.z < -60 ? -1 : 1;
  const walker = { x: door.x, z: door.z + side * 6 };
  let previous = grade(walker.x, walker.z);
  for (let i = 0; i < 60; i++) {
    const v = { x: 0, z: -side };
    advance(walker, { ...v }, v, 0.1, site);
    const current = grade(walker.x, walker.z);
    if (!Number.isFinite(current) || Math.abs(current - previous) > 0.14) errors.push("Old Main stair gap");
    previous = current;
  }
  if (Math.abs(walker.z - door.z) > 0.55 || previous < ground(door.x, door.z) + 1)
    errors.push("Old Main door unreachable");
  const lateral = { ...walker };
  advance(lateral, { x: 1, z: 0 }, { x: 1, z: 0 }, 3, site);
  if (lateral.x - door.x > 1.5) errors.push("Old Main rail crossed");
  advance(walker, { x: 0, z: side }, { x: 0, z: side }, 6, site);
  if (grade(walker.x, walker.z) !== ground(walker.x, walker.z)) errors.push("Old Main stair exit blocked");
}

// Climb Regent's front steps from the lawn to the mapped north door.
const regentHall = all.find((b) => b.name === "Regent Administrative Building")!;
const regentDoor = regentHall.entrances.find((e) => e.z < 460)!;
const lawn = (_x: number, z: number) => 2.1 + (z - 426) * 0.088;
const climb = regentWalk(lawn);
{
  const p = { x: 326.5, z: 420 };
  const v = { x: 0, z: 1 };
  const plaza = { rings: [...regentPlanters, regentHall.ring.map(([x, z]) => ({ x, z }))], nearTrunks: [] };
  let previous = climb(p.x, p.z);
  for (let i = 0; i < 360; i++) {
    advance(p, { ...v }, v, 0.1, plaza);
    if (Math.abs(climb(p.x, p.z) - previous) > 0.14) errors.push("Regent stair gap");
    previous = climb(p.x, p.z);
  }
  if (Math.abs(p.z - regentDoor.z) > 0.8) errors.push("Regent door unreachable");
}

// CU's Macky entrance waypoint projects onto the raised landing.
const macky = all.find((b) => b.role === "macky")!;
const court = {
  rings: [...mackyRails, ...mackyTurrets, macky.ring.map(([x, z]) => ({ x, z }))],
  nearTrunks: [],
};
const landing = mackyWalk(() => 0);
const visitor = { x: -162.39849, z: -109 };
advance(visitor, { x: 0, z: -1 }, { x: 0, z: -1 }, 6.69823, court);
if (Math.abs(visitor.z + 115.69823) > 0.01 || landing(visitor.x, visitor.z) < 0.7)
  errors.push("Macky stair approach blocked");
for (const s of [-1, 1]) {
  const approach = { x: -162.45 + s * 19, z: -112.1 };
  advance(approach, { x: -s, z: 0 }, { x: -s, z: 0 }, 19, court);
  if (Math.abs(approach.x + 162.45) > 0.5 || landing(approach.x, approach.z) < 0.7)
    errors.push("Macky ramp blocked");
  for (let i = 0; i <= 60; i++) {
    const x = -162.45 + s * (5.3 + 0.21 * i);
    if (Math.abs(landing(x, -113) - 0.8 * (1 - i / 60)) > 0.01) errors.push("Macky ramp gap");
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(
  JSON.stringify({
    buildings: all.length,
    perimeterWays: perimeter.roads.length,
    doorLinks: perimeter.walks.length,
    districtSites: sites.length,
    parking: perimeter.parking.length,
    districtNamed: sites.filter(b=>b.name).length,
    estimatedEntries: entrances,
    spawn,
  }),
);
console.log("ok");
