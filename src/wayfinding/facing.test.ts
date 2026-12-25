import assert from "node:assert/strict";
import { test } from "node:test";
import { sites } from "../districts.ts";
import { coreBuildings } from "../worlds/boulder/main-campus/core/footprints.ts";
import { facing, FAR, NEAR, outlines } from "./facing.ts";

const box = (name: string | null, left: number, right: number, top: number, bottom: number) => ({
  name,
  ring: [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ],
});
const north = 0,
  east = -Math.PI / 2,
  south = Math.PI;
const hall = outlines([box("Hall", -20, 20, -30, 0)]);
const campus = outlines([...coreBuildings, ...sites]);

test("a building is named only when it is close and ahead", () => {
  assert.equal(facing(hall, { x: 0, z: 30 }, north), "Hall");
  assert.equal(facing(hall, { x: 0, z: 30 }, south), "");
  assert.equal(facing(hall, { x: 0, z: 30 }, east), "");
  assert.equal(facing(hall, { x: 0, z: NEAR + 5 }, north), "");
});

test("a name stays until the walker is well clear", () => {
  const between = { x: 0, z: (NEAR + FAR) / 2 };
  assert.equal(facing(hall, between, north), "");
  assert.equal(facing(hall, between, north, "Hall"), "Hall");
  assert.equal(facing(hall, { x: 0, z: FAR + 1 }, north, "Hall"), "");
  assert.equal(facing(hall, between, south, "Hall"), "");
});

test("neighbors do not trade places along their shared wall", () => {
  const pair = outlines([box("West", -40, 0, -30, 0), box("East", 0, 40, -30, 0)]);
  for (const x of [-1.5, -0.5, 0.5, 1.5]) {
    assert.equal(facing(pair, { x, z: 20 }, north, "West"), "West");
    assert.equal(facing(pair, { x, z: 20 }, north, "East"), "East");
  }
  assert.equal(facing(pair, { x: 12, z: 20 }, north, "West"), "East");
});

test("nearer walls hide a building, even when they have no name", () => {
  const behind = box("Hall", -20, 20, -30, 0);
  const at = { x: 0, z: 30 };
  assert.equal(facing(outlines([behind, box("Annex", -20, 20, 8, 12)]), at, north), "Annex");
  assert.equal(facing(outlines([behind, box(null, -20, 20, 8, 12)]), at, north, "Hall"), "");
});

test("known campus approaches show the building ahead", () => {
  assert.equal(facing(campus, { x: -211, z: -14 }, 0.055), "Old Main");
  assert.equal(facing(campus, { x: -61, z: -7 }, -1.765), "Norlin Library");
  assert.equal(facing(campus, { x: -128, z: 214 }, east), "University Memorial Center");
  assert.equal(facing(campus, { x: 632, z: 408 }, north), "Koelbel Building/Leeds School of Business");
  // The opening view is a lawn away from Norlin.
  assert.equal(facing(campus, { x: -100.75, z: -1.12 }, east), "");
});

test("a walk past several halls never returns to the name it just left", () => {
  const seen: string[] = [];
  let name = "";
  // Head east across the quad, looking half left at the halls on its north side.
  for (let x = -230; x < -40; x += 0.1) {
    const next = facing(campus, { x, z: -20 }, -0.7, name);
    if (next && next !== name) seen.push(next);
    name = next;
  }
  assert.ok(seen.length >= 3, seen.join(", "));
  assert.equal(new Set(seen).size, seen.length, seen.join(", "));
});
