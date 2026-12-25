/**
 * Checks the processed grounds against the totals the pipeline wrote to sources.json.
 * Run: node --experimental-strip-types src/worlds/boulder/main-campus/grounds/validate.ts
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { METERS_PER_DEGREE_LAT, METERS_PER_DEGREE_LON, ORIGIN_LAT, ORIGIN_LON, project } from "./coordinates.ts";
import type { GeoCollection, GreenProps, Landmark, LineProps, PlazaProps } from "./types.ts";

const root = resolve(import.meta.dirname, "../../../../../");
const dir = resolve(root, "data/processed/boulder/main-campus/grounds");

function load<T>(name: string): T {
  return JSON.parse(readFileSync(resolve(dir, name), "utf8")) as T;
}

function fail(message: string): never {
  throw new Error(message);
}

function assert(condition: unknown, message: string): void {
  if (!condition) fail(message);
}

function projectionCheck(): void {
  const origin = project(ORIGIN_LAT, ORIGIN_LON);
  assert(Math.abs(origin.x) < 1e-6 && Math.abs(origin.z) < 1e-6, "origin projects to 0");
  const northEast = project(ORIGIN_LAT + 0.01, ORIGIN_LON + 0.01);
  assert(
    Math.abs(northEast.x - METERS_PER_DEGREE_LON / 100) < 1e-4 && Math.abs(northEast.z + METERS_PER_DEGREE_LAT / 100) < 1e-4,
    "x runs east and z runs south",
  );
  assert(METERS_PER_DEGREE_LAT > 110000 && METERS_PER_DEGREE_LON > 80000, "meter scale");
}

interface Totals {
  counts: Record<string, number>;
  kilometers: Record<string, number>;
  greens: { count: number; hectares: number };
}

function ringArea(ring: number[][]): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return Math.abs(area) / 2;
}

function networkCheck(roads: GeoCollection<LineProps>, sources: Totals): void {
  const key = (x: number, z: number) => `${x.toFixed(2)},${z.toFixed(2)}`;
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let cursor = id;
    while (parent.get(cursor) !== root) {
      const next = parent.get(cursor)!;
      parent.set(cursor, root);
      cursor = next;
    }
    return root;
  };
  const unite = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  const ensure = (id: string) => {
    if (!parent.has(id)) parent.set(id, id);
  };

  let length = 0;
  const counts: Record<string, number> = {};
  const metres: Record<string, number> = {};
  const lengthAt = new Map<string, number>();
  for (const feature of roads.features) {
    const coords = feature.geometry.coordinates as number[][];
    assert(feature.geometry.type === "LineString", "roads are lines");
    assert(coords.length >= 2, `short line ${feature.properties.osm_id}`);
    const cls = feature.properties.class;
    assert(cls === "arterial" || cls === "street" || cls === "path" || cls === "cycle", `class ${cls}`);
    assert(feature.properties.width_m > 0, "width");
    assert(!("building" in feature.properties), "no buildings in roads");
    let featureLength = 0;
    const ids: string[] = [];
    for (let i = 0; i < coords.length; i++) {
      const [x, z, y] = coords[i];
      assert(Number.isFinite(x) && Number.isFinite(z) && Number.isFinite(y), "finite coord");
      assert(x > -600 && x < 1200 && z > -700 && z < 1100, `coord out of campus ${x},${z}`);
      assert(y > -80 && y < 80, `elevation ${y}`);
      const id = key(x, z);
      ids.push(id);
      ensure(id);
      if (i > 0) {
        const step = Math.hypot(x - coords[i - 1][0], z - coords[i - 1][1]);
        featureLength += step;
        unite(ids[i - 1], id);
      }
    }
    assert(featureLength > 0.02, `collapsed line ${feature.properties.osm_id}`);
    counts[cls] = (counts[cls] ?? 0) + 1;
    metres[cls] = (metres[cls] ?? 0) + featureLength;
    length += featureLength;
    lengthAt.set(ids[0], (lengthAt.get(ids[0]) ?? 0) + featureLength);
  }

  const byRoot = new Map<string, number>();
  for (const [id, featureLength] of lengthAt) {
    const root = find(id);
    byRoot.set(root, (byRoot.get(root) ?? 0) + featureLength);
  }
  let largest = 0;
  const roots = new Set<string>();
  for (const id of parent.keys()) roots.add(find(id));
  for (const value of byRoot.values()) largest = Math.max(largest, value);
  const share = largest / length;
  console.log(
    `network ${(length / 1000).toFixed(2)} km, components ${roots.size}, largest ${(share * 100).toFixed(1)}%`,
  );
  for (const cls of ["arterial", "street", "path", "cycle"]) {
    assert(counts[cls] === sources.counts[cls], `${counts[cls]} ${cls} lines, sources.json says ${sources.counts[cls]}`);
    const km = (metres[cls] ?? 0) / 1000;
    assert(Math.abs(km - sources.kilometers[cls]) < 0.001, `${km} km of ${cls}, sources.json says ${sources.kilometers[cls]}`);
  }
  assert(share > 0.99, `walks do not form one campus network (${(share * 100).toFixed(1)}%)`);
}

function main(): void {
  projectionCheck();
  const roads = load<GeoCollection<LineProps>>("roads.geojson");
  const plazas = load<GeoCollection<PlazaProps>>("plazas.geojson");
  const greens = load<GeoCollection<GreenProps>>("greens.geojson");
  const landmarks = load<Landmark[]>("landmarks.json");
  const sources = load<{
    projection: { meters_per_degree_lat: number; meters_per_degree_lon: number };
    elevation: { origin_absolute_m: number };
  } & Totals>("sources.json");

  assert(Math.abs(sources.projection.meters_per_degree_lat - METERS_PER_DEGREE_LAT) < 1e-6, "lat scale drift");
  assert(Math.abs(sources.projection.meters_per_degree_lon - METERS_PER_DEGREE_LON) < 1e-6, "lon scale drift");
  assert(sources.elevation.origin_absolute_m > 1600 && sources.elevation.origin_absolute_m < 1700, "origin elevation");
  // sources.json does not count the plazas.
  assert(plazas.features.length === 11, `${plazas.features.length} plazas`);
  for (const feature of plazas.features) {
    const area = ringArea((feature.geometry.coordinates as number[][][])[0]);
    assert(area > 300, `plaza ${feature.properties.osm_id} is only ${area} m2`);
  }
  assert(greens.features.length === sources.greens.count, `${greens.features.length} lawns, sources.json says ${sources.greens.count}`);
  const greenNames = new Set(greens.features.map((feature) => feature.properties.name));
  for (const required of ["Norlin Quadrangle", "Norlin Quad", "Hawthorne Lawn", "Sewall Field", "Farrand Field", "Engebretson Quad"]) {
    assert(greenNames.has(required), `missing quad ${required}`);
  }
  let greenArea = 0;
  for (const feature of greens.features) {
    const area = ringArea((feature.geometry.coordinates as number[][][])[0]);
    assert(area > 30, `${feature.properties.osm_id} is tiny`);
    greenArea += area;
  }
  const hectares = greenArea / 10000;
  assert(Math.abs(hectares - sources.greens.hectares) < 0.005, `${hectares} ha of lawn, sources.json says ${sources.greens.hectares}`);

  const names = new Set(landmarks.map((item) => item.name));
  for (const required of ["Norlin Quadrangle", "Pleasant Street", "Euclid Avenue", "Farrand Field", "Engebretson Quad"]) {
    assert(names.has(required), `missing landmark ${required}`);
  }
  for (const landmark of landmarks) {
    assert(landmark.note.length > 20 && !landmark.note.includes("\n"), `note ${landmark.name}`);
  }

  networkCheck(roads, sources);
  console.log(
    `ok roads ${roads.features.length} plazas ${plazas.features.length} greens ${greens.features.length}`,
  );
}

main();
