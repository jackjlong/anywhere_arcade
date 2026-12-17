import neighbors from "../../../../../data/processed/boulder/main-campus/core/neighbors.json" with { type: "json" };
import coreData from "../../../../../data/processed/boulder/main-campus/core/buildings.json" with { type: "json" };

/** Surveyed OSM footprints for the historic core. Rings are [east, south] meters. */
export interface CoreBuilding {
  id: string;
  name: string;
  role: "norlin" | "old-main" | "macky" | "umc" | "hall";
  levels: number | null;
  material: string | null;
  roof: string | null;
  entrances: { x: number; z: number; kind: string }[];
  ring: [number, number][];
}

export const coreBuildings = [...coreData.buildings, ...neighbors.buildings] as CoreBuilding[];
