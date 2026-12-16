/**
 * Checks the processed grounds and the ribbon/polygon meshes.
 * Run: node --experimental-strip-types src/worlds/boulder/main-campus/grounds/validate.ts
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { METERS_PER_DEGREE_LAT, METERS_PER_DEGREE_LON, ORIGIN_LAT, ORIGIN_LON, fromCoordinate, project } from "./coordinates.ts";
import { buildRibbon, horizontalArea, lineLength, triangulateRing } from "./mesh.ts";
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

function meshSelfTest(): void {
  const straight = [
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
  ];
  const ribbon = buildRibbon(straight, 2);
  assert(ribbon, "straight ribbon");
  const area = horizontalArea(ribbon!);
  assert(Math.abs(area - 20) < 0.05, `straight area ${area}`);

  const elbow = [
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
    { x: 10, y: 0, z: 10 },
  ];
  const bent = buildRibbon(elbow, 2);
  assert(bent, "elbow ribbon");
  const bentArea = horizontalArea(bent!);
  assert(bentArea > 32 && bentArea < 48, `elbow area ${bentArea}`);
  for (let i = 0; i < bent!.positions.length; i++) {
    assert(Number.isFinite(bent!.positions[i]), "finite elbow vertex");
  }

  const square = [
    { x: 0, y: 1, z: 0 },
    { x: 4, y: 1, z: 0 },
    { x: 4, y: 1, z: 3 },
    { x: 0, y: 1, z: 3 },
  ];
  const tris = triangulateRing(square);
  assert(tris, "square triangulation");
  assert(Math.abs(horizontalArea(tris!) - 12) < 0.05, `square area ${horizontalArea(tris!)}`);

  const origin = project(ORIGIN_LAT, ORIGIN_LON);
  assert(Math.abs(origin.x) < 1e-6 && Math.abs(origin.z) < 1e-6, "origin projects to 0");
  assert(METERS_PER_DEGREE_LAT > 110000 && METERS_PER_DEGREE_LON > 80000, "meter scale");
}

function networkCheck(roads: GeoCollection<LineProps>): void {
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
  assert(length / 1000 > 25, "campus walks are too short");
  assert(share > 0.55, `walks do not form one campus network (${(share * 100).toFixed(1)}%)`);
}

function main(): void {
  meshSelfTest();
  const roads = load<GeoCollection<LineProps>>("roads.geojson");
  const plazas = load<GeoCollection<PlazaProps>>("plazas.geojson");
  const greens = load<GeoCollection<GreenProps>>("greens.geojson");
  const landmarks = load<Landmark[]>("landmarks.json");
  const sources = load<{
    projection: { meters_per_degree_lat: number; meters_per_degree_lon: number };
    elevation: { origin_absolute_m: number };
    kilometers: Record<string, number>;
  }>("sources.json");

  assert(Math.abs(sources.projection.meters_per_degree_lat - METERS_PER_DEGREE_LAT) < 1e-6, "lat scale drift");
  assert(Math.abs(sources.projection.meters_per_degree_lon - METERS_PER_DEGREE_LON) < 1e-6, "lon scale drift");
  assert(sources.elevation.origin_absolute_m > 1600 && sources.elevation.origin_absolute_m < 1700, "origin elevation");
  assert(roads.features.length > 700, `only ${roads.features.length} centerlines`);
  assert(plazas.features.length >= 8, "plazas");
  assert(greens.features.length >= 80, `only ${greens.features.length} lawns`);
  const greenNames = new Set(greens.features.map((feature) => feature.properties.name));
  for (const required of ["Norlin Quadrangle", "Norlin Quad", "Hawthorne Lawn", "Sewall Field", "Farrand Field", "Engebretson Quad"]) {
    assert(greenNames.has(required), `missing quad ${required}`);
  }
  let greenArea = 0;
  for (const feature of greens.features) {
    const ring = (feature.geometry.coordinates as number[][][])[0];
    let area = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    }
    greenArea += Math.abs(area) / 2;
  }
  assert(greenArea > 50000, `lawns only ${Math.round(greenArea)} m2`);

  const names = new Set(landmarks.map((item) => item.name));
  for (const required of ["Norlin Quadrangle", "Pleasant Street", "Euclid Avenue", "Farrand Field", "Engebretson Quad"]) {
    assert(names.has(required), `missing landmark ${required}`);
  }
  for (const landmark of landmarks) {
    assert(landmark.note.length > 20 && !landmark.note.includes("\n"), `note ${landmark.name}`);
  }

  let meshCount = 0;
  let meshArea = 0;
  for (const feature of roads.features) {
    const coords = (feature.geometry.coordinates as number[][]).map(fromCoordinate);
    const mesh = buildRibbon(coords, feature.properties.width_m);
    assert(mesh, `mesh ${feature.properties.osm_id}`);
    const area = horizontalArea(mesh!);
    const length = lineLength(coords);
    const expected = length * feature.properties.width_m;
    assert(area > expected * 0.7 && area < expected * 1.45, `ribbon area ${feature.properties.osm_id} ${area} vs ${expected}`);
    meshCount += 1;
    meshArea += area;
  }
  for (const feature of greens.features) {
    const ring = (feature.geometry.coordinates as number[][][])[0].map(fromCoordinate);
    const mesh = triangulateRing(ring);
    assert(mesh, `green mesh ${feature.properties.osm_id}`);
    assert(horizontalArea(mesh!) > 30, `${feature.properties.osm_id} is tiny`);
  }
  for (const feature of plazas.features) {
    const ring = (feature.geometry.coordinates as number[][][])[0].map(fromCoordinate);
    const mesh = triangulateRing(ring);
    assert(mesh, `plaza mesh ${feature.properties.osm_id}`);
  }

  networkCheck(roads);
  const pathKm = sources.kilometers.path ?? 0;
  const streetKm = sources.kilometers.street ?? 0;
  assert(pathKm > 15, `paths only ${pathKm} km`);
  assert(streetKm > 2, `streets only ${streetKm} km`);
  console.log(
    `ok roads ${roads.features.length} plazas ${plazas.features.length} greens ${greens.features.length} meshes ${meshCount} ribbon area ${Math.round(meshArea)} m2`,
  );
}

main();
