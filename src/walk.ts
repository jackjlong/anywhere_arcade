import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { SPAWN, type CampusWorld } from "./campus.ts";
import {
  advance,
  cameraReach,
  createJump,
  landingPoint,
  jumpFollow,
  thumbstick,
  STICK_RADIUS,
  travelTarget,
  CHASE,
  CLOSE,
  followCamera,
  MAX_ZOOM,
  MIN_ZOOM,
  RUN,
  WALK,
} from "./motion.ts";

export interface Walker {
  readonly yaw: number;
  readonly pitch: number;
  readonly position: Vector3;
  readonly thirdPerson: boolean;
  readonly showAvatar: boolean;
  readonly closeView: boolean;
  readonly distance: number;
  readonly speed: number;
  toggleView: () => void;
  reset: () => void;
  teleport: (x: number, z: number, yaw?: number, pitch?: number) => void;
  readonly airborne: boolean;
  readonly jumpHeight: number;
  jump: () => void;
  update: (dt: number) => void;
  placeCamera: (camera: PerspectiveCamera, world: CampusWorld) => void;
}

type Drag = { id: number; x: number; y: number };

export function createWalker(canvas: HTMLCanvasElement, world: CampusWorld): Walker {
  const keys = new Set<string>();
  const jump = createJump();
  const down = (key: string) => Number(keys.has(key));
  const position = new Vector3();
  const velocity = { x: 0, z: 0 };
  let stick = thumbstick(0, 0);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let yaw = 0;
  let pitch = 0;
  let speed = 0;
  let groundY = 0;
  let viewYaw = 0;
  let viewTilt = 0;
  let zoom = CHASE;
  let distance = CHASE;
  let clearance = MAX_ZOOM;
  let fresh = true;
  let pinch: Drag | undefined;
  let drive: Drag | undefined;
  let drag: Drag | undefined;

  // The stick appears at the first left-thumb contact and follows that pointer
  // even when the second thumb crosses the center of the screen.
  const base = document.createElement("div");
  const knob = document.createElement("div");
  base.setAttribute("aria-hidden", "true");
  base.style.cssText = `position:fixed;pointer-events:none;border-radius:50%;width:${STICK_RADIUS * 2}px;height:${STICK_RADIUS * 2}px;transform:translate(-50%,-50%);background:#14171944;border:1px solid #ffffff88`;
  knob.style.cssText =
    "position:absolute;left:50%;top:50%;margin:-16px;width:32px;height:32px;border-radius:50%;background:#ffffffcc";
  base.hidden = true;
  base.append(knob);
  document.body.append(base);

  function releaseStick() {
    drive = undefined;
    stick = thumbstick(0, 0);
    base.hidden = true;
  }

  function stop() {
    keys.clear();
    releaseStick();
    drag = pinch = undefined;
    speed = velocity.x = velocity.z = 0;
  }

  function teleport(x: number, z: number, heading = -Math.PI / 2, tilt = 0.06) {
    stop();
    jump.reset();
    const ground = landingPoint(x, z, world);
    position.set(ground.x, world.elevationAt(ground.x, ground.z), ground.z);
    groundY = position.y;
    viewYaw = yaw = heading;
    viewTilt = pitch = tilt;
    distance = zoom;
    fresh = true;
  }

  function reset() {
    zoom = CHASE;
    teleport(SPAWN.x, SPAWN.z);
  }

  function toggleView() {
    zoom = zoom < (CHASE + CLOSE) / 2 ? CHASE : CLOSE;
  }

  function look(dx: number, dy: number) {
    yaw -= dx;
    pitch = MathUtils.clamp(pitch - dy, -0.946, 0.434);
  }

  reset();
  window.addEventListener("keydown", (event) => {
    if (canvas.inert) return;
    // Browsers can suppress keyup while a system shortcut owns the keyboard.
    if (event.metaKey || event.ctrlKey || event.altKey || event.code === "Escape") {
      stop();
      return;
    }
    if (event.defaultPrevented) return;
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("dialog[open], input, textarea, select, [contenteditable]")
    )
      return;
    if (event.code === "Space") {
      if (event.target instanceof HTMLElement && event.target.closest("button:focus-visible")) return;
      event.preventDefault();
      if (!event.repeat) jump.begin();
      return;
    }
    if (event.code.startsWith("Arrow")) event.preventDefault();
    if (event.repeat) return;
    if (event.code === "KeyR") reset();
    else if (event.code === "KeyV") toggleView();
    else keys.add(event.code);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", stop);
  window.addEventListener("pagehide", stop);
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  document.addEventListener("focusin", (event) => {
    if (event.target instanceof HTMLElement && event.target.closest("dialog[open]")) stop();
  });
  document.addEventListener("visibilitychange", stop);
  document.addEventListener("pointerlockchange", () => {
    drag = undefined;
    if (document.pointerLockElement !== canvas) stop();
  });
  document.addEventListener("mousemove", (event) => {
    if (document.pointerLockElement === canvas) look(event.movementX * 0.0022, event.movementY * 0.0022);
  });

  canvas.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || event.metaKey) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      event.preventDefault();
      zoom = MathUtils.clamp(zoom + event.deltaY * unit * 0.005, MIN_ZOOM, MAX_ZOOM);
    },
    { passive: false },
  );

  canvas.addEventListener("pointerdown", (event) => {
    if (document.pointerLockElement === canvas || event.button !== 0) return;
    const point = { id: event.pointerId, x: event.clientX, y: event.clientY };
    if (event.pointerType === "touch" && point.x < window.innerWidth / 2) {
      if (drive) return;
      drive = point;
      base.style.left = point.x + "px";
      base.style.top = point.y + "px";
      knob.style.transform = "";
      knob.style.background = "#ffffffcc";
      base.style.borderColor = "#ffffff88";
      base.hidden = false;
    } else {
      if (!drag) drag = point;
      else if (event.pointerType === "touch" && !pinch) pinch = point;
      else return;
    }
    if (canvas.hasPointerCapture(event.pointerId) === false) canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
      release(event);
      return;
    }
    if (drive?.id === event.pointerId) {
      stick = thumbstick(event.clientX - drive.x, event.clientY - drive.y);
      const running = stick.pace > WALK;
      base.style.borderColor = running ? "#ffd36b" : "#ffffff88";
      knob.style.background = running ? "#ffd36b" : "#ffffffcc";
      knob.style.transform = `translate(${stick.x * STICK_RADIUS}px,${stick.y * STICK_RADIUS}px)`;
    } else if (pinch && drag && (pinch.id === event.pointerId || drag.id === event.pointerId)) {
      // A second finger on the orbit side zooms independently of the left stick.
      const before = Math.hypot(pinch.x - drag.x, pinch.y - drag.y);
      const current = pinch.id === event.pointerId ? pinch : drag;
      current.x = event.clientX;
      current.y = event.clientY;
      const after = Math.hypot(pinch.x - drag.x, pinch.y - drag.y);
      zoom = MathUtils.clamp(zoom + (before - after) * 0.025, MIN_ZOOM, MAX_ZOOM);
    } else if (drag?.id === event.pointerId) {
      const sensitivity = event.pointerType === "touch" ? 0.005 : 0.0035;
      look((event.clientX - drag.x) * sensitivity, (event.clientY - drag.y) * sensitivity);
      drag.x = event.clientX;
      drag.y = event.clientY;
    }
  });
  function release(event: PointerEvent) {
    if (drive?.id === event.pointerId) releaseStick();
    if (drag?.id === event.pointerId) {
      drag = pinch;
      pinch = undefined;
    } else if (pinch?.id === event.pointerId) pinch = undefined;
  }
  canvas.addEventListener("lostpointercapture", release);

  function update(dt: number) {
    look((down("KeyL") - down("KeyJ")) * dt * 1.8, (down("KeyK") - down("KeyI")) * dt * 1.35);
    const forward = down("KeyW") + down("ArrowUp") - down("KeyS") - down("ArrowDown") - stick.y;
    const right = down("KeyD") + down("ArrowRight") - down("KeyA") - down("ArrowLeft") + stick.x;
    const pace = down("ShiftLeft") || down("ShiftRight") ? RUN : stick.pace;
    speed = advance(position, velocity, travelTarget(yaw, forward, right, pace), dt, world);
    jump.update(dt);
    const surface = world.elevationAt(position.x, position.z);
    position.y = surface + jump.height;
    const damp = (value: number, target: number, rate: number) =>
      reduced.matches || Math.abs(value - target) < 0.00001 ? target : MathUtils.damp(value, target, rate, dt);
    groundY = damp(groundY, surface, 18);
    viewYaw = damp(viewYaw, yaw, 27);
    viewTilt = damp(viewTilt, pitch, 27);
    distance = damp(distance, zoom, 11);
    const space = cameraReach(position, viewYaw, world, distance);
    clearance = fresh ? space : Math.min(space, damp(clearance, space, 7));
    fresh = false;
  }

  function placeCamera(camera: PerspectiveCamera, campus: CampusWorld) {
    // Preset renders and map jumps may place a camera before the next tick.
    if (fresh) {
      clearance = cameraReach(position, viewYaw, campus, distance);
      fresh = false;
    }
    const pose = followCamera(distance, viewTilt, clearance, camera.fov);
    const x = position.x + Math.sin(viewYaw) * pose.back;
    const z = position.z + Math.cos(viewYaw) * pose.back;
    const up = Math.max(pose.up, campus.elevationAt(x, z) + 0.45 - groundY);
    const correction = Math.atan2(pose.up, pose.back) - Math.atan2(up, pose.back);
    camera.position.set(x, groundY + up + jumpFollow(pose.back, jump.height), z);
    camera.rotation.set(pose.pitch + correction, viewYaw, 0, "YXZ");
  }

  return {
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    get speed() {
      return speed;
    },
    jump: jump.begin,
    get airborne() {
      return jump.airborne;
    },
    get jumpHeight() {
      return jump.height;
    },
    thirdPerson: true,
    showAvatar: true,
    get closeView() {
      return zoom < (CHASE + CLOSE) / 2;
    },
    get distance() {
      return distance;
    },
    position,
    reset,
    teleport,
    toggleView,
    update,
    placeCamera,
  };
}
