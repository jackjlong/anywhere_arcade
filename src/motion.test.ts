import {extent,districtWalls} from "./districts.ts";
import { parking } from "./parking.ts";
import { basinRing } from "./trumbo.ts";
import { fieldThresholds } from "./courts.ts";
import { historicRings } from "./historic.ts";
import { umcThreshold } from "./umc.ts";
import { northRings } from "./north.ts";
import { southObstacles, bakerThreshold } from "./south.ts";
import { sewallRings, sewallObstacles } from "./sewall.ts";
import { folsomRings } from "./folsom.ts";
import { lakeRings, bridgeWalk, bridgePoint, deck, lakeTerrain, shoreDistance } from "./varsitySite.ts";
import { continuousHeight } from "./terrain.ts";
import { terraceFurniture } from "./terrace.ts";

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  cameraReach,
  CHASE,
  CLOSE,
  createJump,
  followCamera,
  RUN,
  landingPoint,
  jumpFollow,
  thumbstick,
  WALK_LIMITS,
  MAX_ZOOM,
  travelTarget,
  WALK,
} from "./motion.ts";
import { norlinWalkway } from "./worlds/boulder/main-campus/core/norlin.ts";
import neighbors from "../data/processed/boulder/main-campus/core/neighbors.json" with { type: "json" };
import campus from "../data/processed/boulder/main-campus/core/buildings.json" with { type: "json" };

const empty = { rings: [], nearTrunks: [] };
const zero = () => ({ x: 0, z: 0 });
const east = { x: RUN, z: 0 };
const strip = [
  { x: 1, z: -8 },
  { x: 1.1, z: -8 },
  { x: 1.1, z: 8 },
  { x: 1, z: 8 },
];

test("walk speed and braking distance are consistent at 30, 60 and 144 Hz", () => {
  for (const hz of [30, 60, 144]) {
    const p = zero();
    const v = zero();
    const speed = advance(p, v, { x: WALK, z: 0 }, 1 / hz, empty);
    assert(speed > 0 && speed < WALK);
    for (let i = 1; i < hz; i++) advance(p, v, { x: WALK, z: 0 }, 1 / hz, empty);
    assert(Math.abs(v.x - WALK) < 0.001);
    assert(Math.abs(p.x - WALK * (1 - 1 / 11)) < 0.001);
    const atRelease = p.x;
    for (let i = 0; i < hz; i++) advance(p, v, zero(), 1 / hz, empty);
    assert(Math.abs(p.x - atRelease - WALK / 19) < 0.001);
    assert.deepEqual(v, zero());
  }
});

test("run into a narrow wall and slide along it for both footprint windings", () => {
  for (const ring of [strip, [...strip].reverse()]) {
    const p = zero();
    const target = { x: RUN / Math.SQRT2, z: RUN / Math.SQRT2 };
    advance(p, { ...target }, target, 1, { ...empty, rings: [ring] });
    assert(Math.abs(p.x - 0.58) < 0.001);
    assert(Math.abs(p.z - target.z) < 0.001);
  }
});

test("the central approach stops outside the mapped Norlin entrance", () => {
  const norlin = campus.buildings.find((building) => building.role === "norlin")!;
  const ring = norlin.ring.map(([x, z]) => ({ x, z }));
  const door = norlin.entrances.find(({ x, kind }) => x < 0 && kind === "main")!;
  const terrace = norlinWalkway(() => 0);
  const world = { ...empty, rings: [ring, ...terrace.rings] };
  const p = { x: -40, z: door.z };
  const v = zero();
  let previous = 0;
  for (let i = 0; i < 180; i++) {
    advance(p, v, east, 1 / 60, world);
    const height = terrace.elevationAt(p.x, p.z);
    assert(height >= previous && height - previous < 0.05);
    previous = height;
  }
  assert(previous > 1);
  assert(Math.abs(door.x - p.x - 0.42) < 0.001);
});

test("tree trunks stop a runner and the camera boom", () => {
  const world = { ...empty, nearTrunks: [{ x: 2, z: 0, r: 0.3 }] };
  const p = zero();
  advance(p, { ...east }, east, 1, world);
  assert(Math.abs(p.x - 1.28) < 0.001);
  assert(cameraReach(zero(), Math.PI / 2, world) < 1.5);
});

test("camera arm shortens before crossing a wall, including a clear endpoint", () => {
  const world = { ...empty, rings: [strip] };
  assert.equal(cameraReach(zero(), -Math.PI / 2, world), 4.4);
  assert(cameraReach(zero(), Math.PI / 2, world) < 0.8);
});

test("the interpolated ground is continuous across a 12 m boundary and level at the stairs", () => {
  const ground = continuousHeight((x, z) => Math.floor(x / 12) + Math.floor(z / 12), 12);
  for (let x = -114; x < -58; x += 6) {
    assert(Math.abs(ground(x - 0.001, 1) - ground(x + 0.001, 1)) < 0.001);
  }
  const base = ground(-36.5, -1);
  for (let z = -14; z <= 12; z++) {
    assert.equal(ground(-36.5, z), base);
    assert.equal(ground(-41, z), base);
  }
});

test("the quad approach is clear between benches with solid stops at pier and parapet", () => {
  const ground = () => 0;
  const terrace = norlinWalkway(ground);
  const furniture = terraceFurniture(ground);
  const world = { rings: [...terrace.rings, ...furniture.rings], nearTrunks: [] };
  for (const [z, expected] of [
    [-1.12, -30],
    [-8.15, -40.46],
    [-3.53, -32.03],
    [-18, -36.92],
  ]) {
    const p = { x: -48, z };
    advance(p, { ...east }, east, 18 / RUN, world);
    assert(Math.abs(p.x - expected) < 0.001, JSON.stringify(p));
  }
});

test("third-person framing keeps the whole student below the entrance and above the lower edge", () => {
  const { up, back, pitch } = followCamera(CHASE, 0.06, CHASE, 52);
  const row = (height: number, depth = back) =>
    0.5 + Math.tan(Math.atan2(up - height, depth) + pitch) / (2 * Math.tan((26 * Math.PI) / 180));
  assert(row(0) > 0.84 && row(0) < 0.88);
  assert(row(1.82) > 0.54 && row(1.82) < 0.6);
  assert(row(1.82) > row(0, back + 70));
  assert(row(23, back + 70) > 0);
});

test("camera rises clear of the player when a wall blocks retraction", () => {
  const world = { ...empty, rings: [strip] };
  for (const distance of [CHASE, CLOSE]) {
    for (let x = -6; x < 0.59; x += 0.05) {
      const reach = cameraReach({ x, z: 0 }, Math.PI / 2, world, distance);
      const pose = followCamera(distance, 0.06, reach, 52);
      assert(pose.back + x <= 0.741);
      assert(Math.hypot(pose.back, pose.up - 1.82) > 1.5);
      assert(Number.isFinite(pose.pitch));
    }
  }
});

test("speed is normalized for diagonal keys and scales with analog stick pressure", () => {
  for (const speed of [WALK, RUN]) {
    for (const [forward, right, fraction] of [
      [1, 0, 1],
      [1, 1, 1],
      [0.3, 0.4, 0.5],
    ]) {
      const v = travelTarget(2.73, forward, right, speed);
      assert(Math.abs(Math.hypot(v.x, v.z) - speed * fraction) < 1e-8);
    }
  }
});

test("jump cannot restart in midair or carry a runner through a wall", () => {
  const arc = createJump();
  assert.equal(arc.height, 0);
  arc.begin();
  arc.update(0.36);
  assert(arc.airborne && arc.height > 0.8);
  arc.begin();
  const p = zero();
  const target = travelTarget(-Math.PI / 2, 1, 0, RUN);
  advance(p, { ...target }, target, 0.36, { ...empty, rings: [strip] });
  assert(Math.abs(p.x - 0.58) < 1e-6);
  arc.update(0.36);
  assert(!arc.airborne && arc.height === 0);
  arc.begin();
  assert(arc.airborne);
  arc.reset();
  assert(!arc.airborne && arc.height === 0);
});

test("portrait framing clears the stacked title while keeping jumps and the roof in view", () => {
  const { up, back, pitch } = followCamera(CHASE, 0.06, CHASE, 67);
  const row = (height: number, depth = back) =>
    0.5 + Math.tan(Math.atan2(up - height, depth) + pitch) / (2 * Math.tan((33.5 * Math.PI) / 180));
  assert(Math.abs(row(0) - 0.71) < 0.001);
  assert(row(1.82 + 0.803) > 0.33);
  assert(row(23, back + 70) > 0.12);
});

test("thumb control reaches walking speed at the rim then accelerates to sprint", () => {
  let previous = 0;
  for (let d = 0; d < 120; d++) {
    const stick = thumbstick(0.6 * d, -0.8 * d);
    const v = travelTarget(0, -stick.y, stick.x, stick.pace);
    const speed = Math.hypot(v.x, v.z);
    assert(speed >= previous - 1e-8 && speed <= RUN + 1e-8);
    if (d <= 5) assert.equal(speed, 0);
    if (d === 48) assert(Math.abs(speed - WALK) < 1e-8);
    if (d > 48 && d < 84) assert(speed > WALK && speed < RUN);
    if (d >= 84) assert(Math.abs(speed - RUN) < 1e-8);
    previous = speed;
  }
});

test("release from a corner works immediately in the opposite direction", () => {
  const p = { x: WALK_LIMITS.right - 0.1, z: WALK_LIMITS.bottom - 0.1 };
  const v = { x: 3, z: 3 };
  advance(p, v, { ...v }, 0.2, empty);
  assert.deepEqual(p, { x: WALK_LIMITS.right, z: WALK_LIMITS.bottom });
  advance(p, v, { x: -3, z: -3 }, 1 / 60, empty);
  assert(p.x < WALK_LIMITS.right && p.z < WALK_LIMITS.bottom);
});

const footprints = [...campus.buildings, ...neighbors.buildings].map((b) =>
  b.ring.map(([x, z]) => ({ x, z })),
);
footprints.push(
  ...sewallRings,
  ...sewallObstacles,
  ...folsomRings,
  ...lakeRings,
  ...northRings,
  ...historicRings,
  ...fieldThresholds,
  umcThreshold,
  bakerThreshold,
  ...southObstacles,
);
const buildings = { ...empty, rings: footprints };

test("every mapped building vertex offers a clear landing and an exit direction", () => {
  for (const { x, z } of footprints.flat()) {
    const p = landingPoint(x, z, buildings);
    let exit = false;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      assert.equal(cameraReach(p, angle, buildings, 0.12), 0.12);
      const q = { ...p };
      const v = travelTarget(angle, 1, 0, RUN);
      advance(q, { ...v }, v, 0.1, buildings);
      if (Math.hypot(q.x - p.x, q.z - p.z) > 0.15) exit = true;
    }
    assert(exit, "No escape from footprint vertex " + x + ", " + z);
  }
});

test("camera and player remain on terrain around buildings crossing every map edge", () => {
  const limits = WALK_LIMITS;
  const buildings={...empty,rings:[...footprints,...districtWalls]};
  for (let i = 0; i <= 80; i++) {
    const x = limits.left + ((limits.right - limits.left) * i) / 80;
    const z = limits.top + ((limits.bottom - limits.top) * i) / 80;
    for (const [px, pz, yaw] of [
      [x, limits.top, -Math.PI],
      [x, limits.bottom, 0],
      [limits.left, z, -Math.PI / 2],
      [limits.right, z, Math.PI / 2],
    ]) {
      const p = landingPoint(px, pz, buildings);
      const v = travelTarget(yaw, -1, 0, RUN);
      advance(p, { ...v }, v, 0.35, buildings);
      assert(p.x >= limits.left && p.x <= limits.right && p.z >= limits.top && p.z <= limits.bottom);
      const d = cameraReach(p, yaw, buildings, MAX_ZOOM);
      assert(d > 0.1);
      const cx = p.x + Math.sin(yaw) * d,
        cz = p.z + Math.cos(yaw) * d;
      assert(cx>extent.left&&cx<extent.right&&cz>extent.top&&cz<extent.bottom);
    }
  }
});

test("Norlin doorway keeps the jumping student in frame against a compressed camera", () => {
  const position = { x: -29, z: -1.03 };
  const clearance = cameraReach(position, Math.PI / 2, buildings, CHASE);
  assert(Math.abs(clearance - 1.77) < 0.02);
  for (const fov of [52, 67]) {
    const pose = followCamera(CHASE, 0.06, clearance, fov);
    const jump = createJump();
    jump.begin();
    for (let i = 0; i <= 48; i++) {
      const eye = pose.up + jumpFollow(pose.back, jump.height);
      for (const y of [jump.height, jump.height + 1.82]) {
        const angle = Math.atan2(eye - y, pose.back) + pose.pitch;
        const row = 0.5 + Math.tan(angle) / (2 * Math.tan((fov * Math.PI) / 360));
        assert(row > 0.04 && row < 0.96, "body outside frame at " + row);
      }
      assert.equal(jumpFollow(CHASE, jump.height), 0);
      jump.update(0.015);
    }
  }
});

test("Varsity Bridge crosses both shores on grade and parapets keep feet out of water", () => {
  const ground = bridgeWalk(lakeTerrain(() => 1));
  const world = { ...buildings, cameraRings: sewallRings };
  for (const sign of [-1, 1]) {
    const p = bridgePoint(sign * -17, 0);
    const end = bridgePoint(sign * 17, 0);
    const v = { x: ((end.x - p.x) / 34) * RUN, z: ((end.z - p.z) / 34) * RUN };
    let last = ground(p.x, p.z);
    for (let i = 0; i < 340; i++) {
      advance(p, { ...v }, v, 0.1 / RUN, world);
      const y = ground(p.x, p.z);
      assert(Math.abs(y - last) < 0.09);
      last = y;
    }
    assert(Math.hypot(p.x - end.x, p.z - end.z) < 0.01);
    const center = bridgePoint(0, 0);
    assert.equal(ground(center.x, center.z), deck(0));
    const push = { x: -v.z, z: v.x };
    const start = { ...center };
    advance(center, { ...push }, push, 1, world);
    assert(Math.abs(Math.hypot(center.x - start.x, center.z - start.z) - 1) < 0.001);
    assert.equal(cameraReach(center, Math.atan2(push.x, push.z), world, 6), 6);
  }
  const shore = { x: -285, z: -145 };
  advance(shore, { x: 0, z: RUN }, { x: 0, z: RUN }, 3, world);
  assert(shoreDistance(shore.x, shore.z) > 0.4);
});
test("Sewall west passage opens onto the inner court in both directions", () => {
  for (const sign of [-1, 1]) {
    const p = { x: sign > 0 ? -70 : -34, z: -202.5 };
    const v = { x: sign * RUN, z: 0 };
    advance(p, { ...v }, v, 36 / RUN, buildings);
    assert(Math.abs(p.x - (sign > 0 ? -34 : -70)) < 0.01);
    assert(Math.abs(p.z + 202.5) < 0.01);
  }
});
test("Folsom south approach stops outside the supports and the horseshoe", () => {
  for (const x of [323, 330.2, 336, 341.8, 349]) {
    const p = { x, z: 46 },
      v = { x: 0, z: -RUN };
    advance(p, { ...v }, v, 5, buildings);
    assert(p.z > 33 && p.z < 37);
    advance(p, zero(), { x: 0, z: RUN }, 0.5, buildings);
    assert(p.z > 35);
  }
});

test("new entrances, bronze and pool stop a sprint and allow a retreat", () => {
  for (const [x, z, goal] of [
    [-60.56, 250, 239.76],
    [108.39, -81, -97.77],
    [250.19, -10, -38.28],
    [77, -104, -110.58],
    [263.85, 30, 23.36],
    [258.5, 250, 222.26],
    [501.86, 426, 448.33],
  ]) {
    const p = { x, z },
      v = { x: 0, z: Math.sign(goal - z) * RUN };
    const velocity = zero();
    for (let i = 0; i < 360; i++) advance(p, velocity, v, 1 / 60, buildings);
    assert(Math.abs(p.z - goal) < 0.08, JSON.stringify(p));
    advance(p, velocity, { x: 0, z: -v.z }, 0.5, buildings);
    assert(Math.abs(p.z - goal) > 1.5);
  }
});

test("reverse jump at Baker keeps the sightline outside the projecting door cap", () => {
  const p = { x: 258.5, z: 230 };
  advance(p, zero(), { x: 0, z: -RUN }, 2, buildings);
  const reach = cameraReach(p, Math.PI, buildings, CHASE);
  const pose = followCamera(CHASE, 0.06, reach, 52);
  assert(p.z - pose.back > 221.84 + 0.23);
});

test("historic approaches, field entrances and arts lobbies permit retreat", () => {
  for (const [x, z, tx, tz] of [
    [-125.61, -35, -125.61, -54.7],
    [-288.3, 90, -288.3, 73.385],
    [-162.57, 77, -162.57, 109.4],
    [-162.57, 169, -162.57, 150.22],
    [159.72, 350, 159.72, 339.97],
    [413, 298.08, 425.62, 298.08],
    [92.62, 96, 92.62, 102.42],
    [41.35, 290, 41.35, 278.18],
  ]) {
    const p = { x, z },
      v = { x: Math.sign(tx - x) * RUN, z: Math.sign(tz - z) * RUN };
    // Check 300 ms after first contact, matching the keyboard approach.
    // Continuing to push against a skew wall slides along its tangent.
    const duration = Math.hypot(tx - x, tz - z) / RUN + 0.3;
    advance(p, { ...v }, v, duration, buildings);
    assert(Math.hypot(p.x - tx, p.z - tz) < 0.2, JSON.stringify({ x, z, p }));
    advance(p, zero(), { x: -v.x, z: -v.z }, 0.55, buildings);
    assert(Math.hypot(p.x - tx, p.z - tz) > 1.6);
  }
});

test("new lecture and residence hall entries reach the wall and allow retreat", () => {
  for (const [x, z, tx, tz] of [
    [-350.17, -34, -350.17, -44.17],
    [84, -2.58, 94.47, -2.58],
    [-163.04, 219, -163.04, 205.61],
    [-79.96, 96, -79.96, 107.99],
    [383.15, 173, 383.15, 187.01],
    [373, 388.54, 384.99, 388.54],
    [502.44, 387, 502.44, 400.75],
    [258.25, 360, 258.25, 373.01],
  ]) {
    const p = { x, z },
      v = { x: Math.sign(tx - x) * RUN, z: Math.sign(tz - z) * RUN };
    advance(p, { ...v }, v, Math.hypot(tx - x, tz - z) / RUN + 0.3, buildings);
    assert(Math.hypot(p.x - tx, p.z - tz) < 0.12, JSON.stringify(p));
    advance(p, zero(), { x: -v.x, z: -v.z }, 0.55, buildings);
    assert(Math.hypot(p.x - tx, p.z - tz) > 1.6);
  }
});

test("Trumbo basin edges and parked vehicles stop a runner while adjacent aisles stay open", () => {
  const parked: { x: number; z: number }[][] = [];
  const noop = () => {};
  parking(() => 0, noop, noop, parked);
  assert.equal(parked.length, 39);
  assert(parked.slice(30).every((ring) => ring.every((point) => point.z > 462)));
  const obstacles = { ...empty, rings: [...parked, basinRing.map(([x, z]) => ({ x, z }))] };
  for (const [x, z, end] of [
    [-89, 154.74, -79.65],
    [60, 332.375, 64.12],
  ]) {
    const p = { x, z },
      v = { x: RUN, z: 0 };
    advance(p, { ...v }, v, 3, obstacles);
    assert(Math.abs(p.x - end) < 0.04);
    advance(p, zero(), { x: -RUN, z: 0 }, 0.6, obstacles);
    assert(p.x < end - 1.5);
  }
  const p = { x: 75, z: 330 };
  advance(p, { x: 0, z: RUN }, { x: 0, z: RUN }, 8, obstacles);
  assert(p.z > 370 && p.x === 75);
});
