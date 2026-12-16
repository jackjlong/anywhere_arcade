/**
 * Exterior materials for campus ground. Colors are the real surfaces:
 * dark asphalt, light concrete walks, irrigated lawn. Not a stylized palette.
 */

export interface SurfaceMaterial {
  id: string;
  color: string;
  roughness: number;
  metalness: number;
}

const ASPHALT: SurfaceMaterial = { id: "asphalt", color: "#3a3d40", roughness: 0.92, metalness: 0 };
const CONCRETE: SurfaceMaterial = { id: "concrete", color: "#c4bfb6", roughness: 0.88, metalness: 0 };
const PAVERS: SurfaceMaterial = { id: "paving_stones", color: "#8f877c", roughness: 0.84, metalness: 0 };
const BRICK: SurfaceMaterial = { id: "brick", color: "#8a4b3c", roughness: 0.86, metalness: 0 };
const GRAVEL: SurfaceMaterial = { id: "gravel", color: "#b3a48c", roughness: 0.96, metalness: 0 };
const DIRT: SurfaceMaterial = { id: "dirt", color: "#8a7049", roughness: 0.97, metalness: 0 };
const GRASS: SurfaceMaterial = { id: "grass", color: "#4c7638", roughness: 0.95, metalness: 0 };
const GARDEN: SurfaceMaterial = { id: "garden", color: "#3f5c34", roughness: 0.96, metalness: 0 };
const METAL: SurfaceMaterial = { id: "metal", color: "#8d9296", roughness: 0.45, metalness: 0.55 };
const WOOD: SurfaceMaterial = { id: "wood", color: "#7a6248", roughness: 0.82, metalness: 0 };

const BY_SURFACE: Record<string, SurfaceMaterial> = {
  asphalt: ASPHALT,
  concrete: CONCRETE,
  paving_stones: PAVERS,
  sett: { id: "sett", color: "#6e6a66", roughness: 0.86, metalness: 0 },
  cobblestone: { id: "cobblestone", color: "#7a756f", roughness: 0.88, metalness: 0 },
  brick: BRICK,
  gravel: GRAVEL,
  fine_gravel: { id: "fine_gravel", color: "#c6b79a", roughness: 0.94, metalness: 0 },
  compacted: { id: "compacted", color: "#a09078", roughness: 0.95, metalness: 0 },
  dirt: DIRT,
  unpaved: DIRT,
  grass: GRASS,
  garden: GARDEN,
  paved: { id: "paved", color: "#9a958c", roughness: 0.9, metalness: 0 },
  metal: METAL,
  wood: WOOD,
};

export function materialForSurface(surface: string, roadClass: string): SurfaceMaterial {
  const known = BY_SURFACE[surface];
  if (known) return known;
  if (roadClass === "path" || roadClass === "cycle") return CONCRETE;
  if (roadClass === "quad" || roadClass === "lawn" || roadClass === "field") return GRASS;
  return ASPHALT;
}

export const QUAD_GRASS: SurfaceMaterial = GRASS;
