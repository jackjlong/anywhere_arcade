import { readFileSync } from "node:fs";
import { buildUmcFarrand, validateUmcFarrand } from "./geometry.ts";
import { site } from "./site.ts";

const built = buildUmcFarrand();
const errors = validateUmcFarrand(built);
const buildings = JSON.parse(
  readFileSync(new URL("../../../../../data/processed/boulder/main-campus/umc-farrand/buildings.geojson", import.meta.url), "utf8"),
);
const ring = buildings.features[0].geometry.coordinates[0];
const first = site.umc.ring[0];
if (ring[0][0] !== first.x || ring[0][1] !== first.z) {
  errors.push("buildings.geojson does not match the drawn footprint");
}
const greens = JSON.parse(
  readFileSync(new URL("../../../../../data/processed/boulder/main-campus/umc-farrand/greens.geojson", import.meta.url), "utf8"),
);
const field = greens.features[0].geometry.coordinates[0];
const fieldPoint = site.farrand.ring[0];
if (field[0][0] !== fieldPoint.x || field[0][1] !== fieldPoint.z) {
  errors.push("greens.geojson does not match the drawn field");
}

console.log(JSON.stringify(built.stats));
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("ok");
