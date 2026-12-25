import type { CampusWorld } from "./campus.ts";

type Ground = Pick<CampusWorld, "rings" | "nearTrunks"> & { cameraRings?: Point[][] };
type Point = { x: number; z: number };

export const WALK = 1.95;
export const RUN = 5.4;
export const STICK_RADIUS = 48;
export const BODY_RADIUS = 0.42;
// Keep the camera and the moving grass patch on the surveyed mesh.
export const WALK_LIMITS = { left: -505, right: 2720, top: -1100, bottom: 1740 } as const;

export function thumbstick(dx: number, dy: number) {
  const travel = Math.hypot(dx, dy);
  const pressure = Math.max(0, Math.min(1, (travel - 5) / (STICK_RADIUS - 5)));
  const sprint = Math.max(0, Math.min(1, (travel - STICK_RADIUS) / 36));
  const pace = WALK + (RUN - WALK) * sprint * sprint * (3 - 2 * sprint);
  const scale = pressure / (travel || 1);
  return { x: dx * scale, y: dy * scale, pace };
}

export function stepLength(speed: number): number {
  return 0.82 + 0.77 * Math.max(0, Math.min(1, (speed - WALK) / (RUN - WALK)));
}

// The survey rings remain fixed after scene construction. Cull distant walls
// before the finer tests used by both the player's body and the camera boom.
const bounds = new WeakMap<Point[], { left: number; right: number; top: number; bottom: number }>();
function nearby(p: Point, ring: Point[], r: number) {
  let b = bounds.get(ring);
  if (!b) {
    b = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    for (const { x, z } of ring) {
      b.left = Math.min(b.left, x);
      b.right = Math.max(b.right, x);
      b.top = Math.min(b.top, z);
      b.bottom = Math.max(b.bottom, z);
    }
    bounds.set(ring, b);
  }
  return p.x >= b.left - r && p.x <= b.right + r && p.z >= b.top - r && p.z <= b.bottom + r;
}

/** A ground-relative ballistic arc. Air travel still uses the normal horizontal
 * collision checks, including stairs, benches, piers and footprint edges. */
export function createJump() {
  const duration = 0.72;
  let elapsed = duration;
  return {
    get airborne() {
      return elapsed < duration;
    },
    get height() {
      return 6.2 * elapsed * (duration - elapsed);
    },
    begin() {
      if (elapsed === duration) elapsed = 0;
    },
    update(dt: number) {
      elapsed = Math.min(duration, elapsed + dt);
    },
    reset() {
      elapsed = duration;
    },
  };
}

export function travelTarget(yaw: number, forward: number, right: number, speed: number) {
  const scale = speed / Math.max(1, Math.hypot(right, forward));
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { x: (right * cos - forward * sin) * scale, z: (-right * sin - forward * cos) * scale };
}

// The surveyed footprints have mixed winding. Project onto the actual closest
// point, including corners, then push away from it on the outside of the ring.
function wallContact(p: Point, ring: Point[], radius: number) {
  let inside = false;
  let best = Infinity;
  let dx = 0;
  let dz = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j];
    const b = ring[i];
    const x = b.x - a.x;
    const z = b.z - a.z;
    if (a.z > p.z !== b.z > p.z && p.x < a.x + (x * (p.z - a.z)) / z) inside = !inside;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
    const qx = p.x - a.x - t * x;
    const qz = p.z - a.z - t * z;
    const d2 = qx * qx + qz * qz;
    if (d2 < best) {
      best = d2;
      dx = qx;
      dz = qz;
    }
  }
  if (!inside && best >= radius * radius) return false;
  if (best > 0) {
    const push = (inside ? -radius : radius) / Math.sqrt(best) - 1;
    p.x += dx * push;
    p.z += dz * push;
  }
  return true;
}

// Reuse nearby obstacles across the camera boom's 20 cm probes and
// pedestrian placement. Rings are static for the lifetime of the world.
const sectors = new WeakMap<Point[][], Map<number, Point[][]>>();
function localRings(rings: Point[][], p: Point) {
  if (rings.length < 500) return rings;
  const cell = (v: number) => Math.floor(v / 32);
  let grid = sectors.get(rings);
  if (!grid) {
    grid = new Map();
    for (const ring of rings) {
      if (!ring.length) continue;
      nearby(ring[0], ring, 0);
      const b = bounds.get(ring)!;
      for (let i = cell(b.left - 1); i <= cell(b.right + 1); i++)
        for (let j = cell(b.top - 1); j <= cell(b.bottom + 1); j++) {
          const key = i + j * 4096;
          const bucket = grid.get(key);
          if (bucket) bucket.push(ring);
          else grid.set(key, [ring]);
        }
    }
    sectors.set(rings, grid);
  }
  return grid.get(cell(p.x) + cell(p.z) * 4096) ?? [];
}

function resolve(p: Point, world: Ground, radius: number, rings = world.rings) {
  let hit = false;
  for (const ring of localRings(rings, p)) {
    if (nearby(p, ring, radius) && wallContact(p, ring, radius)) hit = true;
  }
  for (const trunk of world.nearTrunks) {
    const dx = p.x - trunk.x;
    const dz = p.z - trunk.z;
    const min = trunk.r + radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2);
    p.x = trunk.x + (d ? dx / d : 1) * min;
    p.z = trunk.z + (d ? dz / d : 0) * min;
    hit = true;
  }
  return hit;
}

function clampToGround(p: Point) {
  p.x = Math.max(WALK_LIMITS.left, Math.min(WALK_LIMITS.right, p.x));
  p.z = Math.max(WALK_LIMITS.top, Math.min(WALK_LIMITS.bottom, p.z));
}

function settle(p: Point, world: Ground) {
  // A wall crossing the edge of the map may push the body outside the
  // playable area. Recheck both constraints before accepting the step.
  for (let pass = 0; pass < 4; pass++) {
    clampToGround(p);
    if (!resolve(p, world, BODY_RADIUS)) return true;
  }
  clampToGround(p);
  return !resolve({ ...p }, world, BODY_RADIUS - 1e-6);
}

/** A saved map stop can land inside a newly surveyed building. Prefer the
 * nearest wall, then search outward for clear ground at a crowded corner. */
export function landingPoint(x: number, z: number, world: Ground) {
  const origin = { x, z };
  clampToGround(origin);
  const p = { ...origin };
  if (settle(p, world)) return p;
  for (let radius = 0.5; radius <= 128; radius += 0.5) {
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * i) / 12;
      p.x = origin.x + radius * Math.cos(angle);
      p.z = origin.z + radius * Math.sin(angle);
      clampToGround(p);
      if (!resolve(p, world, BODY_RADIUS)) return p;
    }
  }
  throw new Error("No walkable ground near this map stop");
}

/** Integrate a damped velocity exactly so a given input travels the same
 * distance at 30 and 144 Hz. Bound each sweep to less than the body radius. */
export function advance(p: Point, velocity: Point, target: Point, dt: number, world: Ground): number {
  if (dt <= 0) return 0;
  const startX = p.x;
  const startZ = p.z;
  const rate = target.x || target.z ? 11 : 19;
  const blend = 1 - Math.exp(-rate * dt);
  const changeX = (target.x - velocity.x) * blend;
  const changeZ = (target.z - velocity.z) * blend;
  velocity.x += changeX;
  velocity.z += changeZ;
  const dx = target.x * dt - changeX / rate;
  const dz = target.z * dt - changeZ / rate;
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.24);
  for (let i = 0; i < steps; i++) {
    const x = p.x;
    const z = p.z;
    const nextX = x + dx / steps;
    const nextZ = z + dz / steps;
    p.x = nextX;
    p.z = nextZ;
    if (!settle(p, world)) {
      p.x = x;
      p.z = z;
    }
    // Cancel only velocity into the obstruction. This lets the player turn
    // away immediately while remaining free to slide along the boundary.
    const nx = p.x - nextX;
    const nz = p.z - nextZ;
    const d2 = nx * nx + nz * nz;
    if (d2 > 1e-12) {
      const into = Math.min(0, (velocity.x * nx + velocity.z * nz) / d2);
      velocity.x -= nx * into;
      velocity.z -= nz * into;
    }
  }
  if (Math.hypot(velocity.x, velocity.z) < 0.001) velocity.x = velocity.z = 0;
  return Math.hypot(p.x - startX, p.z - startZ) / dt;
}

/** Follow the full boom to catch narrow walls even when its tip is clear.
 * Refine the last interval to avoid visible 20 cm jumps while backing up. */
export function cameraReach(p: Point, yaw: number, world: Ground, distance = 4.4): number {
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  const sample = { x: p.x, z: p.z };
  const blocked = (length: number) => {
    sample.x = p.x + dx * length;
    sample.z = p.z + dz * length;
    return resolve(sample, world, 0.26, world.cameraRings);
  };
  const count = Math.ceil(distance / 0.2);
  for (let i = 1; i <= count; i++) {
    let far = Math.min(distance, i * 0.2);
    if (!blocked(far)) continue;
    let near = (i - 1) * 0.2;
    for (let j = 0; j < 6; j++) {
      const mid = (near + far) / 2;
      if (blocked(mid)) far = mid;
      else near = mid;
    }
    return near;
  }
  return distance;
}

export const CHASE = 6.2;
export const CLOSE = 4;
export const MIN_ZOOM = 3.3;
export const MAX_ZOOM = 8;

// At the doorway a compressed camera can lose the jumper's head. Track
// vertical travel at short range, fading out to a steady horizon in open space.
export function jumpFollow(back: number, jumpHeight: number) {
  const t = Math.max(0, Math.min(1, (4.8 - back) / 1.6));
  return jumpHeight * t * t * (3 - 2 * t);
}

/**
 * The orbit pivots near the student's waist. As a wall closes in behind,
 * the arm first retracts, then rises into an overhead follow view so it
 * never has to disappear inside the student's head. Return the signed
 * optical pitch separately to preserve the horizon above the shoulders.
 */
export function followCamera(distance: number, tilt: number, clearance: number, fovDegrees: number) {
  const orbit = Math.min(1.22, Math.max(-0.16, 0.274 - tilt));
  // Ease to overhead at the last few centimetres. Sills project beyond
  // the surveyed walls and must stay behind the camera's near plane.
  const safe = clearance < 1 ? clearance * clearance * (2 - clearance) : clearance;
  const back = Math.min(safe, distance * Math.cos(orbit));
  const height = 1 + back * Math.tan(orbit);
  // A quartic easing avoids the abrupt vertical acceleration of a circular
  // sweep at the transition between the normal and close-quarters views.
  const lift = Math.max(0, 1 - (back / 3.5) ** 2) ** 2;
  const up = Math.max(0.52, height + lift * (3.85 - height));
  // Portrait uses a wider vertical FOV and a stacked HUD below the player.
  const feetRow = fovDegrees > 60 ? 0.71 : 0.86;
  const angle = Math.atan(Math.tan((fovDegrees * Math.PI) / 360) * (2 * feetRow - 1));
  const framing = angle * (1 - 0.87 * lift);
  return { back, up, pitch: framing - Math.atan2(up, back) };
}
