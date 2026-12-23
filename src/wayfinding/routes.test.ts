import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { historicRings } from "../historic.ts";
import { northRings } from "../north.ts";
import { norlinWalkway } from "../worlds/boulder/main-campus/core/norlin.ts";
import { fieldThresholds } from "../courts.ts";
import { umcThreshold } from "../umc.ts";
import { advance, RUN, WALK_LIMITS } from "../motion.ts";
import { folsomRings } from "../folsom.ts";
import { sewallRings, sewallObstacles } from "../sewall.ts";
import { regentPlanters } from "../worlds/boulder/main-campus/core/halls.ts";
import { bakerThreshold, southObstacles } from "../south.ts";
import { bridgePoint, lakeRings } from "../varsitySite.ts";
import { coreBuildings } from "../worlds/boulder/main-campus/core/footprints.ts";
import type { GeoCollection, LineProps } from "../worlds/boulder/main-campus/grounds/types.ts";
import { bearing, destination } from "./destination.ts";
import { walkingGrid, followRoute } from "./routes.ts";

const source = new URL("../../data/processed/boulder/main-campus/grounds/roads.geojson", import.meta.url);
const roads: GeoCollection<LineProps> = JSON.parse(readFileSync(source, "utf8"));
const world = {
  rings: [
    ...coreBuildings.map((b) => b.ring.map(([x, z]) => ({ x, z }))),
    ...norlinWalkway(() => 0).rings,
    ...historicRings,
    ...northRings,
    ...fieldThresholds,
    umcThreshold,
    ...lakeRings,
    ...folsomRings,
    ...sewallRings,
    ...sewallObstacles,
    bakerThreshold,
    ...southObstacles,
    ...regentPlanters,
  ],
  walks: roads.features
    .filter((f) => f.properties.class === "path" && !f.properties.tunnel)
    .map((f) => f.geometry.coordinates as number[][]),
  trunks: [],
  nearTrunks: [],
};
const grid = walkingGrid(world);
const quad = { x: -100.75, z: -1.12 };
const place = (name: string) => coreBuildings.find((b) => b.name === name)!;

test("Norlin's clear approach keeps the 74 m opening bearing", () => {
  const target = destination(place("Norlin Library"), quad)!;
  const guide = followRoute(grid, target);
  const cue = guide.update(quad);
  assert.equal(cue.direct, false);
  assert.equal(Math.round(cue.distance), 74);
  assert.equal(guide.points.length, 1);
  assert.ok(Math.abs(bearing(quad, cue.next, -Math.PI / 2).relative) < 0.01);
});

test("Varsity bridge uses one straight crossing without a turn at each grid cell", () => {
  for (const direction of [-1, 1]) {
    const a = bridgePoint(direction * 18, 0),
      b = bridgePoint(-direction * 18, 0);
    assert.equal(grid.route(a, b)?.length, 1);
  }
});

test("walking cues lead between campus landmarks through actual motion and footprint collisions", () => {
  const p = { ...quad },
    v = { x: 0, z: 0 };
  for (const name of [
    "Old Main",
    "Macky Auditorium",
    "Varsity Lake",
    "University Memorial Center",
    "Baker Hall",
    "Center for Community (C4C)",
    "Folsom Field",
    "CU Student Recreation Center",
    "Norlin Library",
    "Old Main",
  ]) {
    const target = destination(place(name) ?? { name, ring: [] }, p);
    assert.ok(target, name);
    const guide = followRoute(grid, target);
    for (let frame = 0; !bearing(p, target, 0).arrived; frame++) {
      assert.ok(frame < 7000, name + " stalled at " + JSON.stringify(p));
      const { next, direct } = guide.update(p);
      assert.ok(!direct, name + JSON.stringify({ p, frame }));
      const length = Math.hypot(next.x - p.x, next.z - p.z);
      const desired = { x: ((next.x - p.x) * RUN) / length, z: ((next.z - p.z) * RUN) / length };
      advance(p, v, desired, 1 / 30, world);
    }
  }
});

const box = [
  [-8, -8],
  [8, -8],
  [8, 8],
  [-8, 8],
].map(([x, z]) => ({ x, z }));

test("a mapped walk breaks a tie between two sides of a building", () => {
  for (const side of [-1, 1]) {
    const walks = [
      [
        [-22, 0],
        [-10, side * 11],
        [10, side * 11],
        [22, 0],
      ],
    ];
    const local = walkingGrid({ rings: [box], trunks: [], walks });
    const route = local.route({ x: -25, z: 0 }, { x: 25, z: 0 })!;
    assert.equal(Math.sign(route[0].z), side);
  }
});

test("a detour replans around trunks and a sealed courtyard falls back to a direct bearing", () => {
  const local = walkingGrid({ rings: [box], trunks: [{ x: 20, z: 0, r: 0.5 }], walks: [] });
  const guide = followRoute(local, { x: 40, z: 0 });
  assert.ok(guide.update({ x: -40, z: 0 }).distance > 80);
  const cue = guide.update({ x: 10, z: 0 });
  assert.notEqual(cue.next.z, 0);
  assert.ok(cue.distance > 30 && cue.distance < 36);
  const sealed = followRoute(local, { x: 40, z: 0 });
  assert.ok(sealed.update({ x: 0, z: 0 }).direct);
});

test("the grid reaches the playable edges without wrapping across rows", () => {
  const { left, top, right, bottom } = WALK_LIMITS;
  const local = walkingGrid({ rings: [], trunks: [{ x: right - 12, z: bottom, r: 1 }], walks: [] });
  const goal = { x: right, z: bottom };
  const route = local.route({ x: left, z: bottom }, goal)!;
  assert.ok(route.length > 1);
  assert.ok(route.every(({ x, z }) => x >= left && x <= right && z >= top && z <= bottom));
  assert.ok(bearing(route.at(-1)!, goal, 0).arrived);
});

test("leaving the recessed Wolf Law wall finds a safe cell without crossing the wall", () => {
  const ring = [
    { x: 677, z: 801.78 },
    { x: 764, z: 801.78 },
    { x: 764, z: 875 },
    { x: 677, z: 875 },
  ];
  const local = walkingGrid({ rings: [ring], trunks: [], walks: [] });
  const route = local.route({ x: 687.7078, z: 801.33632 }, { x: 720, z: 900 });
  assert.ok(route);
  assert.ok(route[0].z < 801);
  assert.ok(route.some(({ x }) => x < 677 || x > 764));
});
