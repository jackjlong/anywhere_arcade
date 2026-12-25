/** Colors of the real walk and road surfaces. Not a stylized palette. */
const COLORS: Record<string, string> = {
  asphalt: "#3a3d40",
  concrete: "#c4bfb6",
  paving_stones: "#8f877c",
  sett: "#6e6a66",
  cobblestone: "#7a756f",
  brick: "#8a4b3c",
  gravel: "#b3a48c",
  fine_gravel: "#c6b79a",
  compacted: "#a09078",
  dirt: "#8a7049",
  unpaved: "#8a7049",
  grass: "#4c7638",
  garden: "#3f5c34",
  paved: "#9a958c",
  metal: "#8d9296",
  wood: "#7a6248",
};

export function surfaceColor(surface: string, roadClass: string): string {
  return COLORS[surface] ?? COLORS[roadClass === "path" || roadClass === "cycle" ? "concrete" : "asphalt"];
}
