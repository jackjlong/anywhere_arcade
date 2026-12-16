import { Clock, Color, Mesh, MeshStandardMaterial, PerspectiveCamera, SphereGeometry, CylinderGeometry, Group, WebGLRenderer } from "three";
import { createCampus, SPAWN } from "./campus.ts";
import { createWalker } from "./walk.ts";

const canvas = document.querySelector<HTMLCanvasElement>("#view");
const walkButton = document.querySelector<HTMLButtonElement>("#walk");
if (!canvas || !walkButton) throw new Error("missing canvas");

const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, Math.min(window.innerWidth, window.innerHeight) < 760 ? 1.25 : 1.6));
renderer.setSize(window.innerWidth, window.innerHeight);

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const world = createCampus(renderer);
const camera = new PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.15, 800);
const walker = createWalker(canvas, world);
const avatar = makeAvatar();
if (shot) avatar.visible = false;
world.scene.add(avatar);
if (shot) walkButton.classList.add("hidden");
else {
  walkButton.addEventListener("click", () => {
    walkButton.classList.add("hidden");
    canvas.requestPointerLock();
  });
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvas) walkButton.classList.add("hidden");
  });
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

world.compact(SPAWN.x, SPAWN.z);
const clock = new Clock();
let shadowX = Number.NaN;
let shadowZ = Number.NaN;
let frames = 0;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!shot) walker.update(dt);
  const feet = walker.position;
  avatar.position.set(feet.x, feet.y, feet.z);
  avatar.rotation.y = walker.yaw;
  const moved = (feet.x - shadowX) ** 2 + (feet.z - shadowZ) ** 2;
  if (moved > 6 * 6 || frames < 2) world.compact(feet.x, feet.z);
  if (moved > 0.4 * 0.4 || frames < 3) {
    world.sun.position.set(feet.x - 74, feet.y + 128, feet.z + 52);
    world.sun.target.position.set(feet.x, feet.y + 6, feet.z);
    world.sun.target.updateMatrixWorld();
    world.sun.shadow.needsUpdate = true;
    shadowX = feet.x;
    shadowZ = feet.z;
  }
  if (shot === "old-main") {
    const y = world.elevationAt(-170, -85);
    camera.position.set(-170, y + 4.2, -85);
    camera.lookAt(-210, y + 11, -58);
  } else if (shot === "macky") {
    const y = world.elevationAt(-168, -78);
    camera.position.set(-168, y + 5, -78);
    camera.lookAt(-160, y + 11, -130);
  } else if (shot === "portico") {
    const y = world.elevationAt(-60, -8);
    camera.position.set(-60, y + 2.8, -8);
    camera.lookAt(-30, y + 6.4, -1);
  } else if (shot) {
    const y = world.elevationAt(-104, -4);
    camera.position.set(-104, y + 2.4, -4);
    camera.lookAt(-31, y + 5.2, -1);
  } else {
    walker.placeCamera(camera, world);
  }
  renderer.render(world.scene, camera);
  frames += 1;
  if (frames === 4) {
    (window as unknown as { __campusReady?: boolean }).__campusReady = true;
  }
  requestAnimationFrame(frame);
}

frame();

function makeAvatar(): Group {
  const group = new Group();
  group.name = "walker";
  const cloth = new MeshStandardMaterial({ color: new Color(0x3e4c5c), roughness: 0.8, metalness: 0 });
  const body = new Mesh(new CylinderGeometry(0.28, 0.32, 1.15, 8), cloth);
  body.position.y = 0.85;
  body.castShadow = true;
  body.receiveShadow = true;
  const head = new Mesh(new SphereGeometry(0.18, 8, 6), cloth);
  head.position.y = 1.58;
  head.castShadow = true;
  group.add(body, head);
  return group;
}
