import { labs } from "./labs.ts";
import { central } from "./central.ts";
import { science } from "./science.ts";
import { residences } from "./residences.ts";
import { historicNames } from "../../../../historic.ts";
import { artsNames } from "../../../../arts.ts";
import { quad, eatonTower } from "./quad.ts";
import { eastern, championsTower } from "./eastern.ts";
import { southern } from "./southern.ts";
import { halls } from "./halls.ts";
import { ids as dalWardIds } from "../../../../dalWard.ts";
import { renderBatches } from "./batches.ts";
import { coreBuildings } from "./footprints.ts";
import {
  Bucket,
  addBox,
  addDoors,
  addOpenings,
  mass,
  openRing,
  groundOf,
  pushBay,
  type Bay,
  type Facade,
  type FacadeBatches,
} from "./facade.ts";

export { coreBuildings, type CoreBuilding } from "./footprints.ts";
export { mackyTurrets } from "./quad.ts";

export function createCoreBuildings(elevationAt: Facade["elevationAt"]) {
  return renderBatches(buildFacadeBatches(elevationAt), elevationAt);
}

// Return true when a district has supplied the complete facade, including its entrances.
const districts = [quad, eastern, southern, science, residences, central, labs, halls];

export function buildFacadeBatches(elevationAt: Facade["elevationAt"]): FacadeBatches {
  const materials = {
    walls: new Bucket(),
    buff: new Bucket(),
    rose: new Bucket(),
    slate: new Bucket(),
    tile: new Bucket(),
    trim: new Bucket(),
    precast: new Bucket(),
    doors: new Bucket(),
  };
  const batches: FacadeBatches = { ...materials, glass: [], recesses: [], frames: [] };
  const buckets = Object.values(materials);
  for (const building of coreBuildings) {
    // Standalone landmarks already provide their own walls and windows.
    if (
      historicNames.has(building.name) ||
      artsNames.has(building.name) ||
      dalWardIds.has(building.id) ||
      building.role === "umc" ||
      building.name === "CU Student Recreation Center" ||
      building.name === "Balch Fieldhouse" ||
      building.name === "Center for Community (C4C)"
    )
      continue;
    const ring = openRing(building.ring);
    const y0 = building.role === "macky" ? elevationAt(-163.46, -119.56) : groundOf(ring, elevationAt);
    const mains = building.entrances
      .filter((entrance) => entrance.kind === "main" || (building.role === "hall" && entrance.kind === "yes"))
      .map((entrance) => ({ x: entrance.x, z: entrance.z }));
    const levels = building.levels && building.levels > 0 ? building.levels : 3;
    const champions = building.name === "Champions Center";
    const hallEave = champions ? 31 : Math.min(levels, 6) * 3.4 + 0.85;
    const grade = mains.length ? elevationAt(mains[0].x, mains[0].z) : y0;
    const datum = Math.min(grade, y0 + 2.7);
    const details: Facade = { ...batches, building, ring, mains, y0, datum, levels, hallEave, elevationAt };
    if (!districts.some((build) => build(details))) standardHall(details);
    // Close every material once per footprint so culling never splits a building.
    for (const bucket of buckets) bucket.finishBuilding();
  }
  return batches;
}

function standardHall(f: Facade) {
  const {
    building,
    ring,
    mains,
    datum,
    y0,
    hallEave,
    elevationAt,
    walls,
    buff,
    rose,
    slate,
    tile,
    trim,
    doors,
    glass,
    frames,
    recesses,
  } = f;
  // Dormitory roofs and off-campus houses have different pitches.
  // The Hill variants are contextual, not surveyed house finishes.
  const koenig = building.name === "Koenig Alumni Center";
  const hill = building.entrances.some((e) => "estimated" in e);
  const style = Number(building.id.split("/")[1]) % 5;
  const facade = koenig
    ? buff
    : !hill
      ? walls
      : style === 0 || style === 2
        ? buff
        : style === 1
          ? rose
          : walls;
  mass(
    facade,
    koenig || (hill && style !== 3) ? slate : tile,
    trim,
    ring,
    y0,
    datum - y0 + hallEave,
    hill ? 1.72 + 0.37 * style : Math.min(4.2, 2.6 + hallEave * 0.08),
  );
  if (koenig) koenigPorch(walls, slate, trim, doors, glass, elevationAt(-419.5, -139.5), datum + hallEave);
  if (building.name === "Champions Center") championsTower(f);
  const layout = /Hall$/.test(building.name)
    ? "paired"
    : /Center|Museum|Biosciences|Physics|Sciences|Laboratory|ATLAS/.test(building.name)
      ? "gallery"
      : "standard";
  addOpenings(
    ring,
    datum,
    datum + hallEave - 0.6,
    mains,
    recesses,
    glass,
    1,
    datum + 0.99,
    frames,
    hill && style % 2 === 0 ? "paired" : layout,
    elevationAt,
  );
  addDoors(doors, ring, datum, mains, trim, glass, elevationAt);
  if (building.name === "Eaton Humanities") eatonTower(f);
}

// CU Coloradan's Koenig exterior shows a pale columned veranda, central
// gable and brick chimneys. The house sits outside the west walk boundary.
function koenigPorch(
  walls: Bucket,
  slate: Bucket,
  trim: Bucket,
  doors: Bucket,
  glass: Bay[],
  base: number,
  eave: number,
) {
  function part(bucket: Bucket, x: number, y: number, z: number, w: number, h: number, d: number) {
    addBox(
      bucket,
      { x: x - w / 2, y: y - h / 2, z: z - d / 2 },
      { x: w, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: d },
    );
  }
  part(trim, -418.06, base - 0.26, -139.4, 3.53, 1.36, 15.4);
  part(doors, -419.24, base + 1.73, -139.4, 0.32, 2.65, 1.81);
  for (const z of [-146.7, -143.32, -140.7, -138.1, -135.48, -132.32]) {
    part(trim, -416.65, base + 1.95, z, 0.29, 3.39, 0.29);
    part(trim, -416.65, base + 3.46, z, 0.53, 0.21, 0.53);
  }
  for (const sign of [-1, 1]) {
    part(trim, -416.65, base + 1.29, -139.4 + sign * 4.33, 0.16, 0.16, 5.96);
    for (let i = 0; i < 18; i++)
      part(trim, -416.65, base + 0.86, -139.4 + sign * (1.52 + i * 0.29), 0.074, 0.83, 0.074);
    part(walls, -426.3, eave + 0.83, -139.5 + sign * 6.3, 0.93, 4.38, 1.17);
    part(trim, -426.3, eave + 3.08, -139.5 + sign * 6.3, 1.2, 0.24, 1.39);
  }
  part(trim, -417.85, base + 3.73, -139.43, 3.76, 0.38, 15.95);
  part(slate, -417.85, base + 4, -139.43, 3.98, 0.18, 16.02);
  const front = -418.93;
  walls.face(
    [
      { x: front, y: eave - 0.8, z: -141.9 },
      { x: front, y: eave - 0.8, z: -136.9 },
      { x: front, y: eave + 2.6, z: -139.4 },
    ],
    { x: 1, y: 0, z: 0 },
  );
  for (const side of [-1, 1]) {
    const z = -139.4 + side * 2.83;
    slate.face(
      [
        { x: -418.56, y: eave - 0.61, z },
        { x: -418.56, y: eave + 2.91, z: -139.4 },
        { x: -425.65, y: eave + 2.91, z: -139.4 },
        { x: -425.65, y: eave - 0.61, z },
      ],
      { x: 0, y: 1, z: side },
    );
    pushBay(glass, -418.89, eave + 0.72, -139.4 + side * 0.48, 0, 1, -1, 0, 0.74, 1.08, 1);
  }
}
