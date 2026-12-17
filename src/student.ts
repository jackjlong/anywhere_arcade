import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  MathUtils,
  MeshBasicMaterial,
  RingGeometry,
  TorusGeometry,
  Vector2,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RUN, WALK, stepLength } from "./motion.ts";

const gold = 0xf5b429,
  rib = 0xc58823,
  seam = 0xffce58;
const denim = 0x30445a,
  navy = 0x1b293a,
  cream = 0xf5edda;
const skin = 0xb87355,
  dark = 0x281c1a,
  trim = 0x101925;

/** All the details on each rigid body part share one draw call. Local -Z is forward. */
export function createStudent(grade: (x: number, z: number) => number) {
  const group = new Group();
  group.name = "student";
  const fabric = new MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
  const parts = new Map<Group, BufferGeometry[]>();

  function joint(parent: Group, x: number, y: number, z: number) {
    const pivot = new Group();
    pivot.position.set(x, y, z);
    parent.add(pivot);
    parts.set(pivot, []);
    return pivot;
  }
  function shape(
    parent: Group,
    geometry: BufferGeometry,
    tint: number,
    x: number,
    y: number,
    z: number,
    tilt = 0,
  ) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const color = new Color(tint);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    g.rotateX(tilt).translate(x, y, z);
    parts.get(parent)!.push(g);
  }
  function soft(
    parent: Group,
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    radius = 0.025,
    tilt = 0,
  ) {
    shape(parent, new RoundedBoxGeometry(w, h, d, 2, radius), tint, x, y, z, tilt);
  }
  function oval(
    parent: Group,
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    shape(parent, new SphereGeometry(1, 14, 10).scale(w, h, d), tint, x, y, z);
  }
  function tube(parent: Group, tint: number, y: number, top: number, bottom: number, height: number) {
    shape(parent, new CylinderGeometry(top, bottom, height, 14), tint, 0, y, 0);
  }

  function folded(parent: Group, tint: number, profile: [number, number][], depth = 1) {
    const points = profile.map(([radius, y]) => new Vector2(radius, y));
    shape(parent, new LatheGeometry(points, 16).scale(1, 1, depth), tint, 0, 0, 0);
  }

  // A very soft patch of ambient occlusion grounds both sneakers. The sun
  // provides the directional shadow separately, including away from the feet.
  const imprint = new RingGeometry(0, 0.42, 28, 8);
  const fade = [];
  for (let i = 0; i < imprint.attributes.position.count; i++) {
    const { position } = imprint.attributes;
    const radius = Math.hypot(position.getX(i), position.getY(i)) / 0.42;
    fade.push(0.025, 0.023, 0.02, 0.48 * (1 - radius ** 1.6) ** 3);
  }
  imprint.setAttribute("color", new Float32BufferAttribute(fade, 4));
  const contact = new Mesh(
    imprint,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.021;
  contact.scale.set(1.2, 0.89, 1);
  group.add(contact);

  const hips = joint(group, 0, 0.9, 0);
  soft(hips, denim, 0, 0.015, 0, 0.359, 0.183, 0.237, 0.078);
  const torso = joint(hips, 0, 0.03, 0);
  folded(
    torso,
    gold,
    [
      [0.159, 0.045],
      [0.197, 0.069],
      [0.196, 0.086],
      [0.203, 0.094],
      [0.21, 0.118],
      [0.194, 0.188],
      [0.193, 0.254],
      [0.214, 0.398],
      [0.218, 0.443],
      [0.19, 0.491],
      [0.124, 0.529],
      [0.066, 0.541],
    ],
    0.71,
  );
  soft(torso, rib, 0, 0.05, 0, 0.363, 0.064, 0.249);
  soft(torso, gold, 0, 0.17, -0.127, 0.262, 0.139, 0.04);
  oval(torso, rib, 0, 0.493, 0.094, 0.183, 0.089, 0.119);
  oval(torso, gold, 0, 0.538, 0.083, 0.176, 0.059, 0.128);
  shape(torso, new TorusGeometry(0.113, 0.034, 8, 24).scale(1.21, 1, 1), seam, 0, 0.545, 0.003, 1.37);
  tube(torso, skin, 0.572, 0.069, 0.086, 0.12);

  // Mountain daypack with a leather base, webbing, bottle and sunrise patch.
  const leather = 0xa3613a;
  const brass = 0xe2ac58;
  soft(torso, trim, 0, 0.276, 0.184, 0.335, 0.436, 0.17, 0.071);
  soft(torso, 0x26445c, 0, 0.271, 0.214, 0.332, 0.434, 0.157, 0.063);
  soft(torso, leather, 0, 0.089, 0.22, 0.332, 0.088, 0.164, 0.028);
  soft(torso, 0x385774, 0, 0.389, 0.261, 0.308, 0.151, 0.09, 0.038);
  soft(torso, leather, 0, 0.322, 0.299, 0.271, 0.013, 0.016, 0.006);
  for (const sign of [-1, 1]) {
    soft(torso, navy, sign * 0.101, 0.37, 0.311, 0.03, 0.151, 0.021, 0.005);
    soft(torso, brass, sign * 0.101, 0.324, 0.321, 0.043, 0.041, 0.013, 0.005);
    soft(torso, leather, sign * 0.101, 0.303, 0.326, 0.026, 0.059, 0.01, 0.003);
  }
  shape(torso, new CylinderGeometry(0.038, 0.04, 0.217, 12), 0x1e8389, 0.165, 0.232, 0.231);
  shape(torso, new CylinderGeometry(0.033, 0.036, 0.029, 12), cream, 0.165, 0.354, 0.231);
  soft(torso, navy, 0.162, 0.164, 0.231, 0.095, 0.152, 0.088);
  soft(torso, 0x374f65, 0.162, 0.225, 0.231, 0.101, 0.023, 0.098, 0.008);
  soft(torso, 0x334559, 0, 0.172, 0.29, 0.268, 0.176, 0.082, 0.038);
  soft(torso, trim, 0, 0.219, 0.329, 0.243, 0.01, 0.006);
  soft(torso, 0xb87940, -0.096, 0.197, 0.338, 0.015, 0.048, 0.008);
  soft(torso, cream, 0, 0.394, 0.308, 0.11, 0.076, 0.008, 0.004);
  soft(torso, 0xe37d42, 0, 0.394, 0.313, 0.099, 0.065, 0.005, 0.002);
  oval(torso, seam, 0.016, 0.404, 0.318, 0.019, 0.019, 0.004);
  for (const side of [-1, 1]) {
    shape(
      torso,
      new CylinderGeometry(0, 0.036, 0.037, 4).rotateY(Math.PI / 4).scale(1, 1, 0.15),
      side > 0 ? navy : cream,
      side * 0.021,
      0.382,
      0.321,
    );
  }
  const head = joint(torso, 0, 0.586, -0.022);
  oval(head, skin, 0, 0.094, -0.012, 0.105, 0.134, 0.115);
  oval(head, skin, 0, 0.079, -0.122, 0.017, 0.022, 0.019);
  oval(head, dark, 0, 0.155, 0.018, 0.121, 0.112, 0.126);
  for (let i = 0; i < 13; i++) {
    const a = (i * Math.PI * 2) / 13;
    oval(
      head,
      i % 3 ? dark : 0x362522,
      Math.sin(a) * 0.081,
      0.169 + 0.022 * Math.cos(a * 3),
      Math.cos(a) * 0.087,
      0.05,
      0.062,
      0.058,
    );
  }
  // A few loose curls and padded, over-ear headphones.
  for (let i = 0; i < 11; i++) {
    const a = (i - 5) * 0.29;
    oval(
      head,
      i % 2 ? 0x38231e : dark,
      Math.sin(a) * 0.094,
      0.112 + Math.sin(i * 5) * 0.015,
      0.025 + Math.cos(a) * 0.092,
      0.028,
      0.035 + (i % 3) * 0.008,
      0.032,
    );
  }
  shape(head, new TorusGeometry(0.147, 0.017, 8, 28, Math.PI).scale(1, 1.18, 1.45), trim, 0, 0.103, 0.008);
  soft(head, trim, 0, 0.106, -0.121, 0.043, 0.009, 0.014);
  shape(head, new TorusGeometry(0.028, 0.0035, 6, 12, 1.83).rotateZ(3.8), 0x713223, 0, 0.057, -0.113);

  const limbs = [-1, 1].map((side) => {
    oval(head, skin, side * 0.103, 0.074, -0.002, 0.017, 0.035, 0.021);
    oval(head, trim, side * 0.135, 0.089, 0.003, 0.047, 0.073, 0.065);
    shape(
      head,
      new CylinderGeometry(0.057, 0.057, 0.022, 18).rotateZ(Math.PI / 2),
      rib,
      side * 0.169,
      0.093,
      0.003,
    );
    shape(
      head,
      new CylinderGeometry(0.05, 0.05, 0.024, 18).rotateZ(Math.PI / 2),
      navy,
      side * 0.171,
      0.093,
      0.003,
    );
    oval(head, trim, side * 0.052, 0.099, -0.113, 0.047, 0.036, 0.014);
    oval(head, 0x2a4657, side * 0.052, 0.099, -0.12, 0.04, 0.03, 0.01);
    oval(head, 0x628296, side * 0.052 - 0.01, 0.111, -0.128, 0.014, 0.004, 0.003);
    soft(head, trim, side * 0.097, 0.107, -0.058, 0.012, 0.012, 0.113);
    soft(torso, cream, side * 0.04, 0.429, -0.138, 0.008, 0.155, 0.009);
    soft(torso, navy, side * 0.132, 0.416, -0.101, 0.058, 0.296, 0.045, 0.21);
    soft(torso, navy, side * 0.132, 0.515, -0.009, 0.058, 0.055, 0.225);

    const thigh = joint(hips, side * 0.091, 0, 0);
    folded(
      thigh,
      denim,
      [
        [0.069, -0.425],
        [0.073, -0.375],
        [0.071, -0.359],
        [0.077, -0.347],
        [0.087, -0.216],
        [0.092, -0.106],
        [0.09, -0.023],
        [0.082, 0.013],
      ],
      1.12,
    );
    soft(thigh, 0x263951, 0, -0.081, 0.096, 0.126, 0.13, 0.014, 0.005);
    soft(thigh, 0x496079, 0, -0.028, 0.103, 0.126, 0.01, 0.007, 0.003);
    const shin = joint(thigh, 0, -0.421, 0);
    oval(shin, denim, 0, 0, 0, 0.07, 0.072, 0.071);
    folded(
      shin,
      denim,
      [
        [0.052, -0.39],
        [0.057, -0.338],
        [0.061, -0.319],
        [0.059, -0.304],
        [0.067, -0.28],
        [0.066, -0.251],
        [0.074, -0.147],
        [0.076, -0.096],
        [0.067, -0.068],
        [0.074, -0.062],
        [0.071, -0.045],
        [0.066, 0.013],
      ],
      1.055,
    );
    tube(shin, 0x51697d, -0.362, 0.059, 0.058, 0.045);
    const shoe = joint(shin, 0, -0.409, 0);
    soft(shoe, cream, 0, -0.072, -0.053, 0.131, 0.036, 0.261);
    soft(shoe, cream, 0, -0.026, -0.053, 0.128, 0.082, 0.251, 0.04);
    soft(shoe, navy, 0, -0.011, 0.014, 0.132, 0.084, 0.134, 0.03);
    soft(shoe, seam, 0, -0.008, 0.079, 0.073, 0.032, 0.011);
    soft(shoe, 0xb6824d, 0, -0.084, -0.053, 0.132, 0.015, 0.259, 0.007);
    soft(shoe, cream, 0, 0.022, 0.084, 0.026, 0.061, 0.013, 0.005);
    for (const z of [-0.063, -0.086, -0.109]) soft(shoe, navy, 0, 0.016, z, 0.082, 0.008, 0.009);

    const arm = joint(torso, side * 0.211, 0.443, 0);
    oval(arm, gold, 0, 0, 0, 0.082, 0.087, 0.086);
    folded(arm, gold, [
      [0.068, -0.285],
      [0.08, -0.251],
      [0.076, -0.235],
      [0.081, -0.225],
      [0.086, -0.088],
      [0.081, 0],
    ]);
    tube(arm, navy, -0.112, 0.087, 0.086, 0.04);
    tube(arm, cream, -0.153, 0.085, 0.085, 0.018);
    const forearm = joint(arm, 0, -0.277, 0);
    oval(forearm, gold, 0, 0, 0, 0.068, 0.066, 0.069);
    folded(forearm, gold, [
      [0.053, -0.229],
      [0.066, -0.208],
      [0.063, -0.192],
      [0.074, -0.181],
      [0.074, -0.163],
      [0.07, -0.131],
      [0.079, -0.096],
      [0.08, -0.061],
      [0.071, -0.033],
      [0.066, 0],
    ]);
    tube(forearm, rib, -0.234, 0.055, 0.046, 0.057);
    oval(forearm, skin, 0, -0.301, 0, 0.039, 0.056, 0.05);
    oval(forearm, skin, -side * 0.025, -0.311, -0.037, 0.023, 0.037, 0.022);
    for (let k = 0; k < 4; k++)
      oval(forearm, skin, 0, -0.339 + k * 0.003, k * 0.018 - 0.026, 0.027, 0.03, 0.014);
    return { side, thigh, shin, shoe, arm, forearm };
  });

  for (const [pivot, geometries] of parts) {
    const mesh = new Mesh(mergeGeometries(geometries), fabric);
    mesh.castShadow = mesh.receiveShadow = true;
    pivot.add(mesh);
  }
  parts.clear();

  let phase = 0;
  let time = 0;
  let facing = 0;
  let pace = 0;
  let airborne = false;
  let sinceLanding = 1;
  const last = group.position.clone();

  function animate(dt: number, speed: number, jumpHeight = 0) {
    const air = MathUtils.smoothstep(jumpHeight, 0, 0.68);
    contact.position.y = 0.021 - jumpHeight;
    contact.material.opacity = 1 - 0.66 * air;
    const dx = group.position.x - last.x;
    const dz = group.position.z - last.z;
    last.copy(group.position);
    const moved = Math.hypot(dx, dz);
    // Flex both knees on contact, then extend into the next stride.
    if (airborne && !jumpHeight && moved < 1) sinceLanding = 0;
    if (moved > 1) sinceLanding = 1;
    airborne = jumpHeight > 0;
    sinceLanding += dt;
    const compression = 0.085 * Math.sin(Math.PI * Math.min(1, sinceLanding / 0.205));
    const heading = moved > 0.0001 && speed > 0.04 ? Math.atan2(-dx, -dz) : facing;
    const delta = Math.atan2(Math.sin(heading - facing), Math.cos(heading - facing));
    if (moved > 1 || time === 0) {
      facing = group.rotation.y;
      pace = 0;
      phase = 0;
    } else {
      facing += delta * (1 - Math.exp(-dt * 14));
    }
    contact.rotation.z = hips.rotation.y = facing - group.rotation.y;
    time += dt;
    pace = MathUtils.damp(pace, speed, 16, dt);
    const amount = Math.min(1, pace / WALK);
    const run = MathUtils.clamp((pace - WALK) / (RUN - WALK), 0, 1);
    const stride = stepLength(pace);
    phase = (phase + (speed * dt) / (stride * 2)) % 1;
    const swing = Math.cos(phase * Math.PI * 2) * amount;
    const cycle = phase * Math.PI * 4;
    const walkHeight = 0.847 - Math.cos(cycle) * 0.041;
    const runHeight = 0.804 - Math.sin(cycle) * 0.044;
    hips.position.y = MathUtils.lerp(0.91, MathUtils.lerp(walkHeight, runHeight, run), amount) - compression;
    const idle = 1 - amount;
    hips.position.x = idle * 0.009 * Math.sin(time * 1.39) + amount * 0.018 * Math.sin(phase * Math.PI * 2);
    torso.rotation.z = -MathUtils.clamp(delta * 0.09, -0.125, 0.125) * amount;
    torso.rotation.x = -0.03 - run * 0.24 - compression;
    torso.rotation.y = swing * 0.12;
    torso.position.y = 0.03 + Math.sin(time * 2.7) * 0.004;
    head.rotation.x = 0.03 + run * 0.2;
    head.rotation.y =
      -torso.rotation.y * 0.8 +
      idle * 0.095 * Math.sin(time * 0.87) +
      MathUtils.clamp(delta * 0.22, -0.28, 0.28);
    head.rotation.z = idle * 0.031 * Math.sin(time * 1.4);
    for (const { side, thigh, shin, shoe, arm, forearm } of limbs) {
      // Each foot travels backward at ground speed during stance. Solve the
      // two leg angles from the desired ankle position on the return arc.
      const p = (phase + (side > 0 ? 0.5 : 0)) % 1;
      // Keep stance length bounded through the walk-to-run transition.
      const stance = MathUtils.lerp(0.41, 0.39, run) / stride;
      const t = Math.max(0, (p - stance) / (1 - stance));
      const lift = Math.sin(Math.PI * t) * amount;
      const forward =
        side * idle * 0.072 +
        stride * amount * (p < stance ? stance - 2 * p : -stance * Math.cos(Math.PI * t));
      // Follow the grade of each planted foot independently on banks
      // and stairs. Limit extension at curbs and while crossing a sill.
      const x = group.position.x + side * 0.091 * Math.cos(facing) - forward * Math.sin(facing);
      const z = group.position.z - side * 0.091 * Math.sin(facing) - forward * Math.cos(facing);
      const slope = MathUtils.clamp(grade(x, z) - group.position.y + jumpHeight, -0.12, 0.15);
      const height = hips.position.y - 0.09 - lift * (0.115 + run * 0.24) - slope * (1 - air);
      const bend = Math.acos(Math.min(1, Math.hypot(height, forward) / 0.83));
      thigh.rotation.z = side * (0.019 + idle * 0.038) - hips.position.x / 0.83;
      thigh.rotation.x = Math.atan2(forward, height) + bend;
      shin.rotation.x = -2 * bend;
      shoe.rotation.x = -thigh.rotation.x - shin.rotation.x - lift * (0.26 + 0.55 * run);
      shoe.rotation.y = -side * (0.055 + idle * 0.108);
      shoe.rotation.z = -thigh.rotation.z;
      arm.rotation.x =
        idle * (0.026 * Math.sin(time * 2.1) + side * 0.105) -
        0.21 -
        0.42 * run +
        side * swing * (0.42 + run * 0.25);
      arm.rotation.z = side * 0.165;
      forearm.rotation.z = -side * 0.131;
      forearm.rotation.x = 0.39 + run * 0.9;
      if (air > 0) {
        thigh.rotation.x = MathUtils.lerp(thigh.rotation.x, 0.54 + side * 0.51, air);
        shin.rotation.x = MathUtils.lerp(shin.rotation.x, -1.05 - side * 0.21, air);
        shoe.rotation.x = MathUtils.lerp(shoe.rotation.x, 0.24, air);
        arm.rotation.x = MathUtils.lerp(arm.rotation.x, -side * 0.88, air);
        arm.rotation.z += air * side * 0.33;
        forearm.rotation.x = MathUtils.lerp(forearm.rotation.x, 1.05, air);
      }
    }
  }
  return { group, animate };
}
