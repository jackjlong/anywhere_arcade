import { readFileSync } from "node:fs";
import { createBicycles } from "./bicycles.ts";
import { fieldThresholds, publicCourts } from "./courts.ts";
import { banks, districtWalls, rails, ringOf, surfaces } from "./districts.ts";
import { courtRails } from "./engineeringCourt.ts";
import { folsomRings } from "./folsom.ts";
import { historicRings } from "./historic.ts";
import { northRings } from "./north.ts";
import { oldMainDetails } from "./oldMain.ts";
import { sewallObstacles, sewallRings } from "./sewall.ts";
import { bakerThreshold, southLamps, southObstacles } from "./south.ts";
import { terraceFurniture } from "./terrace.ts";
import { umcThreshold } from "./umc.ts";
import { lakeRings } from "./varsitySite.ts";
import { gardenWallRings } from "./wolfLaw.ts";
import { coreBuildings } from "./worlds/boulder/main-campus/core/footprints.ts";
import { regentPlanters } from "./worlds/boulder/main-campus/core/halls.ts";
import { norlinWalkway } from "./worlds/boulder/main-campus/core/norlin.ts";
import { mackyRails, mackyTurrets } from "./worlds/boulder/main-campus/core/quad.ts";
import type { GeoCollection, LineProps } from "./worlds/boulder/main-campus/grounds/types.ts";

/** Runs a builder that letters or paints a canvas, which Node does not have. The picture stays blank. */
export function withBlankCanvas<T>(build: () => T): T {
  const blank: unknown = new Proxy(() => {}, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => 1 : blank),
    set: () => true,
    apply: () => blank,
  });
  const scope = globalThis as { document?: unknown };
  scope.document = { createElement: () => ({ getContext: () => blank }) };
  try {
    return build();
  } finally {
    delete scope.document;
  }
}

const source = new URL("../data/processed/boulder/main-campus/grounds/roads.geojson", import.meta.url);
const roads: GeoCollection<LineProps> = JSON.parse(readFileSync(source, "utf8"));
// Rings are plans, so they do not depend on the ground height.
const flat = () => 0;
const courts = withBlankCanvas(() => publicCourts(flat));

const shared = [
  ...coreBuildings.map((building) => building.ring.map(([x, z]) => ({ x, z }))),
  ...sewallRings,
  ...sewallObstacles,
  ...folsomRings,
  ...northRings,
  ...historicRings,
  ...fieldThresholds,
  bakerThreshold,
  umcThreshold,
  ...createBicycles(flat).rings,
  ...districtWalls,
  ...terraceFurniture(flat).rings,
  ...norlinWalkway(flat).rings,
  ...mackyTurrets,
];

/** The rings and walks createCampus returns, which needs a browser. Only the
 * two globes at Benson, written inline there, and the trees are missing. */
export const campusWorld = {
  cameraRings: [...shared, ...courts.tall, ...southLamps],
  rings: [
    ...shared,
    ...banks,
    ...rails.map(ringOf),
    ...lakeRings,
    ...oldMainDetails(flat).rings,
    ...mackyRails,
    ...regentPlanters,
    ...courtRails,
    ...gardenWallRings,
    ...courts.rings,
    ...southObstacles,
  ],
  walks: [
    ...roads.features
      .filter((f) => !f.properties.tunnel && ["path", "cycle"].includes(f.properties.class))
      .map((f) => f.geometry.coordinates as number[][]),
    ...surfaces.streets.filter((s) => s.kind !== "road").map((s) => s.line),
  ],
  trunks: [],
  nearTrunks: [],
};
