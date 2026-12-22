import { bridgePoint } from "../varsitySite.ts";
import { WALK_LIMITS } from "../motion.ts";

type Point = { x: number; z: number };
export type Place = {
  name: string;
  ring: number[][];
  entrances?: (Point & { kind?: string })[];
};
export type Destination = Point & { name: string; target: "entrance" | "edge" | "approach" };

// Coordinates in local metres. Use the modeled threshold when a surveyed
// door sits behind steps, or a named landmark has its own exterior entrance.
const approaches = new Map<string, Point>([
  ["Farrand Hall", { x: 376, z: 298 }],
  ["Chemistry and Applied Mathematics", { x: 674, z: 340 }],
  ["Guggenheim Geography", { x: -288.3, z: 73.39 }],
  ["Baker Hall", { x: 258.5, z: 222.27 }],
  ["Balch Fieldhouse", { x: 250.19, z: -38.28 }],
  ["Center for Community (C4C)", { x: 501.86, z: 448.33 }],
  ["Folsom Field", { x: 336, z: 36.5 }],
  ["Varsity Lake", bridgePoint(0, 0)],
  // These buildings lack public door coordinates. Their nearest edge can
  // fall on a shared wall, inside the stadium or behind the walking limit.
  ["Porter Biosciences", { x: 140.47, z: -40.52 }],
  ["Albert and Vera Ramírez Temporary Building 1", { x: 19.08, z: -198.63 }],
  ["Claire Small Arts and Sciences", { x: 51.65, z: -210.01 }],
  ["Duane D-Wing", { x: 178.14, z: 77.79 }],
  ["Dal Ward Athletic Center", { x: 336.25, z: -202.32 }],
  ["Gold Biosciences Building", { x: 236.45, z: 14.62 }],
  ["Champions Center", { x: 448.66, z: -168.61 }],
  // Exterior approaches for connected wings. A nearest edge or tagged
  // door can be on a shared interior wall, especially at Engineering.
  ["Administration Wing", { x: 722.5, z: 156.5 }],
  ["Civil & Environmental Wing", { x: 724.6, z: 169.4 }],
  ["Electrical Wing", { x: 724.8, z: 149.6 }],
  ["North Tower", { x: 682.9, z: 103.3 }],
  // South Tower has no outside face. Use the shared west lobby.
  ["South Tower", { x: 632.85, z: 164.82 }],
  ["Stores & Labs", { x: 701.2, z: 244.3 }],
  ["Stearns East Hall", { x: 1664.2, z: 1090.7 }],
  ["Arnett Hall", { x: 842.4, z: 591.9 }],
  ["955 Broadway", { x: 15.59, z: 450.06 }],
]);

function inBounds({ x, z }: Point) {
  const { left, right, top, bottom } = WALK_LIMITS;
  return x >= left && x <= right && z >= top && z <= bottom;
}

// Resolve once when selecting the place. Switching to a different door as
// the walker goes around a building would move the goal underneath them.
export function destination(place: Place, from: Point): Destination | undefined {
  const { name, ring } = place;
  const approach = approaches.get(name);
  if (approach && inBounds(approach)) return { name, ...approach, target: "approach" };
  let closest: Destination | undefined;
  let best = Infinity;
  function consider(point: Point, target: Destination["target"]) {
    const d = Math.hypot(point.x - from.x, point.z - from.z);
    if (d < best && inBounds(point)) {
      best = d;
      closest = { name, x: point.x, z: point.z, target };
    }
  }
  for (const door of place.entrances ?? []) {
    const { kind } = door;
    if (kind === "main" || kind === "yes") consider(door, "entrance");
    else if (!kind || kind === "estimated") consider(door, "approach");
  }
  if (closest) return closest;

  // Project onto the closest in-bounds part of each edge. A footprint
  // completely outside the playable area stays searchable but cannot be pinned.
  const { left, right, top, bottom } = WALK_LIMITS;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, z] = ring[j];
    const dx = ring[i][0] - x,
      dz = ring[i][1] - z;
    const t = ((from.x - x) * dx + (from.z - z) * dz) / (dx * dx + dz * dz || 1);
    const candidates = [0, t];
    if (dx) candidates.push((left - x) / dx, (right - x) / dx);
    if (dz) candidates.push((top - z) / dz, (bottom - z) / dz);
    for (const u of candidates) {
      if (u >= 0 && u <= 1) consider({ x: x + dx * u, z: z + dz * u }, "edge");
    }
  }
  return closest;
}

export function bearing(from: Point, to: Point, yaw: number) {
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  // North is negative Z. The camera yaw increases leftward, but the
  // on-screen arrow rotates clockwise from the top of its circle.
  const northUp = Math.atan2(dx, -dz);
  return { distance, northUp, relative: northUp + yaw, arrived: distance <= 4 };
}
