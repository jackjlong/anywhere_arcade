import mappedJson from "../../../../../data/processed/boulder/main-campus/landscape/mapped-trees.json" with { type: "json" }
import treeZonesJson from "../../../../../data/processed/boulder/main-campus/landscape/tree-zones.json" with { type: "json" }
import type { MappedTreeCollection, ZoneCollection } from "./types.ts"

export { placeCampusTrees } from "./placeTrees.ts"

export const treeZones = treeZonesJson as ZoneCollection
export const mappedTrees = mappedJson as MappedTreeCollection
