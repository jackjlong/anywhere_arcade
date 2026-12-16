import { PerspectiveCamera, Vector3 } from "three";
import type { CampusWorld, NearTrunk } from "./campus.ts";
import { SPAWN } from "./campus.ts";

const EYE = 1.55;
const WALK = 4.4;
const RUN = 8.2;

export interface Walker {
  yaw: number;
  pitch: number;
  readonly position: Vector3;
  update: (dt: number) => void;
  placeCamera: (camera: PerspectiveCamera, world: CampusWorld) => void;
}

export function createWalker(canvas: HTMLCanvasElement, world: CampusWorld): Walker {
  const keys = new Set<string>();
  const position = new Vector3(SPAWN.x, world.elevationAt(SPAWN.x, SPAWN.z), SPAWN.z);
  let yaw = -Math.PI / 2;
  let pitch = 0.08;

  const onKey = (event: KeyboardEvent, down: boolean) => {
    keys.add(event.code);
    if (!down) keys.delete(event.code);
  };
  window.addEventListener("keydown", (event) => onKey(event, true));
  window.addEventListener("keyup", (event) => onKey(event, false));
  window.addEventListener("blur", () => keys.clear());
  document.addEventListener("mousemove", (event) => {
    if (document.pointerLockElement !== canvas) return;
    yaw -= event.movementX * 0.0022;
    pitch = Math.max(-0.35, Math.min(0.55, pitch - event.movementY * 0.0018));
  });

  const update = (dt: number) => {
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    let mx = 0;
    let mz = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) {
      mx += forwardX;
      mz += forwardZ;
    }
    if (keys.has("KeyS") || keys.has("ArrowDown")) {
      mx -= forwardX;
      mz -= forwardZ;
    }
    if (keys.has("KeyD") || keys.has("ArrowRight")) {
      mx += rightX;
      mz += rightZ;
    }
    if (keys.has("KeyA") || keys.has("ArrowLeft")) {
      mx -= rightX;
      mz -= rightZ;
    }
    const len = Math.hypot(mx, mz);
    if (len > 0) {
      const speed = keys.has("ShiftLeft") || keys.has("ShiftRight") ? RUN : WALK;
      const step = (speed * dt) / len;
      let x = position.x + mx * step;
      let z = position.z + mz * step;
      const solved = resolve(x, z, world.rings, world.nearTrunks);
      x = Math.max(-340, Math.min(340, solved.x));
      z = Math.max(-220, Math.min(400, solved.z));
      position.x = x;
      position.z = z;
    }
    position.y = world.elevationAt(position.x, position.z);
  };

  const placeCamera = (camera: PerspectiveCamera, campus: CampusWorld) => {
    const dist = 8.4;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const back = dist * Math.cos(pitch);
    let cx = position.x - forwardX * back;
    let cz = position.z - forwardZ * back;
    const cy = position.y + 2.35 + dist * Math.sin(pitch);
    for (let i = 0; i < 4; i++) {
      if (!campus.rings.some((ring) => inside(cx, cz, ring))) break;
      cx = position.x + (cx - position.x) * 0.6;
      cz = position.z + (cz - position.z) * 0.6;
    }
    camera.position.set(cx, cy, cz);
    camera.lookAt(position.x, position.y + EYE, position.z);
  };

  return {
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    position,
    update,
    placeCamera,
  };
}

function resolve(x: number, z: number, rings: { x: number; z: number }[][], trunks: NearTrunk[]): { x: number; z: number } {
  let px = x;
  let pz = z;
  const radius = 0.42;
  for (let pass = 0; pass < 2; pass++) {
    for (const ring of rings) {
      const hit = closest(px, pz, ring);
      if (!hit) continue;
      if (hit.inside) {
        px += hit.nx * (hit.dist + radius);
        pz += hit.nz * (hit.dist + radius);
      } else if (hit.dist < radius) {
        px += hit.nx * (radius - hit.dist);
        pz += hit.nz * (radius - hit.dist);
      }
    }
    for (const trunk of trunks) {
      const dx = px - trunk.x;
      const dz = pz - trunk.z;
      const min = trunk.r + 0.28;
      const dist = Math.hypot(dx, dz);
      if (dist < min && dist > 1e-4) {
        px = trunk.x + (dx / dist) * min;
        pz = trunk.z + (dz / dist) * min;
      }
    }
  }
  return { x: px, z: pz };
}

function closest(px: number, pz: number, ring: { x: number; z: number }[]) {
  let best = Infinity;
  let nx = 0;
  let nz = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / len2));
    const x = a.x + dx * t;
    const z = a.z + dz * t;
    const dist = Math.hypot(px - x, pz - z);
    if (dist < best) {
      best = dist;
      const len = Math.sqrt(len2);
      nx = dz / len;
      nz = -dx / len;
    }
  }
  if (!Number.isFinite(best)) return null;
  return { dist: best, nx, nz, inside: inside(px, pz, ring) };
}

function inside(x: number, z: number, ring: { x: number; z: number }[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}
