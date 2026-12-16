/**
 * The historic-core footprints stay on the surveyed rings.
 * Run: node --experimental-strip-types src/worlds/boulder/main-campus/core/check.ts
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

interface Building {
  name: string;
  role: string;
  ring: [number, number][];
}

const file = fileURLToPath(new URL("../../../../../data/processed/boulder/main-campus/core/buildings.json", import.meta.url));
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
if (data.origin.lat !== 40.00868 || data.origin.lon !== -105.27086) errors.push("origin moved off the Norlin lawn");
for (const name of ["Norlin Library", "Old Main", "Macky Auditorium", "University Memorial Center"]) {
  if (!data.buildings.some((building) => building.name === name)) errors.push(`missing ${name}`);
}
const norlin = data.buildings.find((building) => building.role === "norlin");
if (!norlin || !inside(0, 0, norlin.ring)) errors.push("shared origin is not inside the Norlin footprint");
const spawn: [number, number] = [-100.75, -1.12];
for (const building of data.buildings) {
  if (building.ring.length < 3) errors.push(`${building.name} ring is too short`);
  if (inside(spawn[0], spawn[1], building.ring)) errors.push(`quad spawn is inside ${building.name}`);
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(JSON.stringify({ buildings: data.buildings.length, spawn }));
console.log("ok");
