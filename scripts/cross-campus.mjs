// Run against the actual static collision rings and tree population exported
// by the WebKit runner. Simulate the same movement integration at 30 Hz.
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { advance, RUN } from "../src/motion.ts";
import { destination, bearing } from "../src/wayfinding/destination.ts";
import { walkingGrid, followRoute } from "../src/wayfinding/routes.ts";
import { sites } from "../src/districts.ts";
import { coreBuildings } from "../src/worlds/boulder/main-campus/core/footprints.ts";

// Each building starts afresh from the quad, so `share` of `parts` can walk alone.
function trial(ground, everyBuilding, share = 0, parts = 1) {
  const grid = walkingGrid(ground);
  const p = { x: -100.75, z: -1.12 },
    v = { x: 0, z: 0 };
  const world = { rings: ground.rings, nearTrunks: [] };
  const results = [];
  const spawn = { ...p };
  const buildings = [...coreBuildings, ...sites.filter((b) => b.name)];
  const loop = [
    "Old Main",
    "Macky Auditorium",
    "Varsity Lake",
    "University Memorial Center",
    "Baker Hall",
    "Farrand Hall",
    "Engineering Center Office Tower",
    "CU Events Center",
    "Fiske Planetarium",
    "Wolf Law",
    "Stearns West Hall",
    "Center for Community (C4C)",
    "Folsom Field",
    "Code Talker Hall",
    "Center for Innovation and Creativity",
    "Aerospace Engineering Sciences Building",
    "Sustainability, Energy and Environment Community",
    "Norlin Library",
  ].map((name) => buildings.find((b) => b.name === name) ?? { name, ring: [] });
  for (const place of everyBuilding ? buildings.filter((_, i) => i % parts === share) : loop) {
    const { name } = place;
    if (everyBuilding) {
      Object.assign(p, spawn);
      v.x = v.z = 0;
    }
    const goal = destination(place, p);
    if (!goal) throw Error("Missing destination " + name);
    const guide = followRoute(grid, goal);
    let distance = 0,
      idle = 0;
    for (let i = 0; !bearing(p, goal, 0).arrived; i++) {
      if (i % 30 === 0)
        world.nearTrunks = ground.trunks.filter((t) => Math.abs(t.x - p.x) < 10 && Math.abs(t.z - p.z) < 10);
      const cue = guide.update(p);
      if (cue.direct || idle > 30 || i > 35000) throw Error(JSON.stringify({ name, p, goal, cue, i, idle }));
      const dx = cue.next.x - p.x,
        dz = cue.next.z - p.z;
      const factor = RUN / (Math.hypot(dx, dz) || 1);
      const x = p.x,
        z = p.z;
      advance(p, v, { x: dx * factor, z: dz * factor }, 1 / 30, world);
      const d = Math.hypot(x - p.x, z - p.z);
      idle = d < 0.001 ? idle + 1 : 0;
      distance += d;
    }
    console.log("Walk", name, Math.round(distance), "m");
    results.push({ name, target: goal.target, metres: Math.round(distance), end: { ...p } });
  }
  // A separate planning check from spawn catches inaccessible shared
  // walls. It does not exercise motion to every door.
  if (everyBuilding) return results;
  const missed = buildings.filter((place) => {
    const end = destination(place, spawn);
    return !end || !grid.route(spawn, end);
  });
  if (missed.length) throw Error("Unreachable from Norlin: " + missed.map((b) => b.name).join(", "));
  console.log("Planned from Norlin to", buildings.length, "named building records");
  return results;
}

const thread = (...args) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: args });
    worker.once("message", resolve);
    worker.once("error", reject);
    worker.once("exit", (code) => reject(Error("Walk thread stopped early with code " + code)));
  });

export const loop = (ground) => thread(ground, false);

export async function everyBuilding(ground, parts = 6) {
  const shares = await Promise.all(Array.from({ length: parts }, (_, share) => thread(ground, true, share, parts)));
  // Deal the walks back in the order of the building list.
  const total = shares.reduce((sum, share) => sum + share.length, 0);
  return Array.from({ length: total }, (_, i) => shares[i % parts][Math.floor(i / parts)]);
}

if (!isMainThread) parentPort.postMessage(trial(...workerData));
