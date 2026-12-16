import greensJson from "../../../../../data/processed/boulder/main-campus/landscape/greens.json" with { type: "json" }
import mappedJson from "../../../../../data/processed/boulder/main-campus/landscape/mapped-trees.json" with { type: "json" }
import treeZonesJson from "../../../../../data/processed/boulder/main-campus/landscape/tree-zones.json" with { type: "json" }
import landmarksJson from "../../../../../data/processed/boulder/main-campus/landscape/landmarks.json" with { type: "json" }
import { createMainCampusLandscape } from "./createLandscape.ts"
import { placeCampusTrees } from "./placeTrees.ts"
import type { GreenCollection, MappedTreeCollection, TreeInstance, ZoneCollection } from "./types.ts"

export { ORIGIN, projectToLocal, RM, RN } from "./coordinates.ts"
export { createMainCampusLandscape } from "./createLandscape.ts"
export { placeCampusTrees } from "./placeTrees.ts"
export type { LandscapeBuildOptions } from "./createLandscape.ts"
export type { TreeInstance } from "./types.ts"

export const greens = greensJson as GreenCollection
export const treeZones = treeZonesJson as ZoneCollection
export const mappedTrees = mappedJson as MappedTreeCollection
export const landmarks = landmarksJson

export interface CampusLandscapeOptions {
  seed?: number
  elevationAt?: (x: number, z: number) => number
  trees?: TreeInstance[]
}

/** Lawns plus the full tree canopy for the main campus. */
export function createCampusLandscape(options: CampusLandscapeOptions = {}) {
  const trees = options.trees ?? placeCampusTrees(treeZones, mappedTrees, options.seed)
  return createMainCampusLandscape({
    greens,
    trees,
    elevationAt: options.elevationAt,
  })
}
