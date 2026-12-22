import assert from "node:assert/strict";
import { test } from "node:test";
import { folsomOutline, folsomRings } from "../folsom.ts";
import { advance, RUN, WALK_LIMITS } from "../motion.ts";
import { bakerThreshold, southObstacles } from "../south.ts";
import { bridgePoint, lakeOutline, lakeRings } from "../varsitySite.ts";
import { coreBuildings } from "../worlds/boulder/main-campus/core/footprints.ts";
import { bearing, destination } from "./destination.ts";

const quad = { x: -100.75, z: -1.12 };
const building = (name: string) => coreBuildings.find((b) => b.name === name)!;

test("the pin stays at the selected Norlin entrance as the walker changes sides", () => {
  const library = building("Norlin Library");
  const pin = destination(library, quad)!;
  const east = { x: 65, z: -5 };
  assert.equal(pin.target, "entrance");
  assert.equal(pin.x, -26.97);
  assert.ok(destination(library, east)!.x > 0);
  assert.ok(bearing(east, pin, 0).distance > 90);
  assert.equal(pin.x, -26.97);
});

test("ignore service doors, exits and doors beyond the walking boundary", () => {
  const { right } = WALK_LIMITS;
  const place = {
    name: "Hall",
    ring: [
      [right - 5, 0],
      [right + 5, 0],
      [right + 5, 10],
      [right - 5, 10],
    ],
    entrances: [
      { x: right + 1, z: 0, kind: "main" },
      { x: right - 4, z: 0, kind: "service" },
      { x: right - 3, z: 0, kind: "exit" },
      { x: right - 5, z: 10, kind: "yes" },
    ],
  };
  const from = { x: right - 1, z: -1 };
  assert.deepEqual(destination(place, from), { name: "Hall", x: right - 5, z: 10, target: "entrance" });
  const outside = [[right + 1, 0], [right + 1, 10]];
  assert.equal(destination({ name: "Beyond campus", ring: outside }, quad), undefined);
});

test("project to the nearest playable edge, including a clipped diagonal and a repeated point", () => {
  const { right } = WALK_LIMITS;
  const ring = [[right - 10, 10], [right + 10, -10], [right + 10, 20], [right - 10, 10]];
  const place = { name: "Field", ring };
  assert.deepEqual(destination(place, { x: right, z: -10 }), { name: "Field", x: right, z: 0, target: "edge" });
  assert.equal(destination(place, { x: right - 10, z: 0 })!.x, right - 5);
});

test("bearings use north-up map coordinates and clockwise angles relative to the camera", () => {
  const from = { x: 0, z: 0 };
  const east = { x: 5, z: 0 };
  assert.equal(bearing(from, east, -Math.PI / 2).relative, 0);
  assert.equal(bearing(from, east, 0).northUp, Math.PI / 2);
  assert.equal(bearing(from, { x: 0, z: -5 }, -Math.PI / 2).relative, -Math.PI / 2);
  assert.equal(bearing(from, { x: 3, z: 4 }, 0).distance, 5);
  assert.ok(!bearing(from, east, 0).arrived);
  assert.ok(bearing({ x: 1, z: 0 }, east, 0).arrived);
  assert.ok(bearing(east, east, 0).arrived);
});

test("a walker can reach exterior pins without crossing the modeled walls or lake", () => {
  const world = {
    nearTrunks: [],
    rings: [
      ...coreBuildings.map((b) => b.ring.map(([x, z]) => ({ x, z }))),
      ...folsomRings, ...lakeRings, bakerThreshold, ...southObstacles,
    ],
  };
  const places = [
    building("Guggenheim Geography"),
    building("Baker Hall"),
    building("Champions Center"),
    { name: "Folsom Field", ring: folsomOutline },
    { name: "Varsity Lake", ring: lakeOutline },
  ];
  const starts = [
    { x: -288.3, z: 90 },
    { x: 258.5, z: 250 },
    { x: 459, z: -168.61 },
    { x: 336, z: 79 },
    bridgePoint(15, 0),
  ];
  for (const [i, place] of places.entries()) {
    const p = starts[i];
    const pin = destination(place, p)!;
    const { distance, arrived } = bearing(p, pin, 0);
    assert.equal(arrived, false, place.name);
    const v = { x: RUN * (pin.x - p.x) / distance, z: RUN * (pin.z - p.z) / distance };
    advance(p, { ...v }, v, distance / RUN, world);
    assert.ok(bearing(p, pin, 0).arrived, place.name);
  }
});
