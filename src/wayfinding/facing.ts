type Point = { x: number; z: number };
type Building = { name: string | null; ring: number[][] };
export type Outline = Building & { left: number; right: number; top: number; bottom: number };

// A name appears at the near range and stays until the far one, so
// stepping back and forth at the edge does not switch it on and off.
export const NEAR = 45;
export const FAR = 60;
// Half the view of an upright phone, so a named wall is always on screen.
const SPREAD = 0.27;
const RAYS = 11;

export function outlines(buildings: Building[]): Outline[] {
  return buildings.map(({ name, ring }) => {
    const xs = ring.map(([x]) => x),
      zs = ring.map(([, z]) => z);
    return {
      name,
      ring,
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...zs),
      bottom: Math.max(...zs),
    };
  });
}

// Look ahead through a narrow fan and name the building that fills most of
// it. Each ray stops at the first wall, so nothing is named through another
// building. Unnamed footprints only block. The current name keeps its place
// until a neighbor is clearly ahead.
export function facing(places: Outline[], from: Point, yaw: number, current = ""): string {
  const { x, z } = from;
  const close = places.filter(
    (b) => x > b.left - FAR && x < b.right + FAR && z > b.top - FAR && z < b.bottom + FAR,
  );
  const shares = new Map<string, number>();
  let total = 0;
  for (let ray = 0; ray < RAYS; ray++) {
    const side = (2 * ray) / (RAYS - 1) - 1;
    const angle = yaw + side * SPREAD;
    const dx = -Math.sin(angle),
      dz = -Math.cos(angle);
    let reach = FAR;
    let name = "";
    for (const place of close) {
      const { ring } = place;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const ax = ring[j][0] - x,
          az = ring[j][1] - z;
        const ex = ring[i][0] - ring[j][0],
          ez = ring[i][1] - ring[j][1];
        const cross = dx * ez - dz * ex;
        if (!cross) continue;
        const d = (ax * ez - az * ex) / cross;
        const along = (ax * dz - az * dx) / cross;
        if (d >= 0 && d < reach && along >= 0 && along <= 1) {
          reach = d;
          name = place.name ?? "";
        }
      }
    }
    // The middle of the view counts for more than its edges.
    const weight = 1.5 - Math.abs(side);
    total += weight;
    if (name && (reach <= NEAR || name === current)) shares.set(name, (shares.get(name) ?? 0) + weight);
  }
  let best = "";
  let most = 0;
  for (const [name, share] of shares) {
    if (share > most) {
      best = name;
      most = share;
    }
  }
  const kept = shares.get(current) ?? 0;
  if (kept >= total * 0.15 && most < kept + total * 0.45) return current;
  return most >= total * 0.35 ? best : "";
}
