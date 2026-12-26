import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  ShapeUtils,
  Vector2,
} from "three";
import type { CoreBuilding } from "./worlds/boulder/main-campus/core/footprints.ts";
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";
import { breezeTime } from "./breeze.ts";
import data from "../data/processed/boulder/main-campus/core/sewall.json" with { type: "json" };

// OSM contributors, relation 2735662 (ways 46275959/60), field 203657391,
// passage 438929280 and fountain 571147054. All dimensions above grade
// and the extent of the west arch are interpretations.
type Point = [number, number];
type P3 = [number, number, number];
const outer = data.outer as Point[];
export const sewallField = data.field as Point[];
export const sewallCourt = data.inner as Point[];
export const sewallHall: CoreBuilding = {
  id: "relation/2735662",
  name: "Sewall Hall",
  role: "hall",
  levels: null,
  material: "sandstone",
  roof: null,
  ring: outer,
  entrances: [
    { x: -2.56, z: -176.89, kind: "main" },
    { x: 14.52, z: -189.3, kind: "yes" },
    { x: -27.83, z: -202.27, kind: "main" },
    { x: -37.59, z: -193.76, kind: "yes" },
    { x: -37.71, z: -208.99, kind: "yes" },
  ],
};
// Cut the continuous ring through its west passage so both the collision
// system and camera can traverse it from the driveway to the lawn.
const contour = [
  ...outer.slice(2),
  outer[0],
  ...sewallCourt.slice(5),
  ...sewallCourt.slice(0, 3),
  [-59.1, -204.22] as Point,
];
const points = (ring: number[][]) => ring.map(([x, z]) => ({ x, z }));
export const sewallRings = [points(contour)];
const urns = [
  [-29.02, -204.73],
  [-29.02, -199.81],
  [-66.94, -207.82],
  [-66.02, -197.17],
];
const benches = [
  [-33.59, -198.09],
  [-33.59, -206.35],
];
function obstacle(x: number, z: number, w: number, d: number) {
  return points([
    [x - w, z - d],
    [x + w, z - d],
    [x + w, z + d],
    [x - w, z + d],
  ]);
}
export const sewallObstacles = [
  ...urns.map(([x, z]) => obstacle(x, z, 0.38, 0.38)),
  ...benches.map(([x, z]) => obstacle(x, z, 1.03, 0.32)),
  points(data.fountain),
  ...[-1, 1].map((side) => {
    const x = -22.58 + side * 6.2;
    return points([
      [x - 4.25, -171.5],
      [x + 4.25, -171.5],
      [x + 4.25, -171],
      [x - 4.25, -171],
    ]);
  }),
];

function batch(
  group: Group,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  name: string,
  cast = true,
) {
  const matrices: Matrix4[] = [];
  const colors: number[] = [];
  return {
    add(x: number, y: number, z: number, w: number, h: number, d: number, tint: number, yaw = 0, tilt = 0) {
      matrices.push(
        new Matrix4()
          .makeRotationY(yaw)
          .multiply(new Matrix4().makeRotationZ(tilt))
          .multiply(new Matrix4().makeScale(w, h, d))
          .setPosition(x, y, z),
      );
      colors.push(tint);
    },
    finish() {
      const mesh = new InstancedMesh(geometry, material, matrices.length);
      mesh.name = "sewall-" + name;
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      const color = new Color();
      matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, color.setHex(colors[i]));
      });
      group.add(mesh);
    },
  };
}

export function createSewall(elevationAt: (x: number, z: number) => number, buildings: Group) {
  const group = new Group();
  group.name = "sewall-hall";
  const getMaterial = (name: string) =>
    (buildings.getObjectByName(name) as Mesh<BufferGeometry, MeshStandardMaterial>).material;
  const grade = elevationAt(-22.58, -171.26);
  group.position.y = grade;
  const stone = 0xddcbb0,
    cap = 0xf0dec1,
    dark = 0x43312b;
  const trim = new MeshStandardMaterial({ roughness: 0.87 });
  const boxes = batch(group, new BoxGeometry(), trim, "trim");
  const box = boxes.add;
  const panes = batch(group, new PlaneGeometry(), getMaterial("window-bays"), "sashes", false);
  const walls: number[] = [],
    tiles: number[] = [];
  function face(target: number[], a: P3, b: P3, c: P3, d?: P3) {
    target.push(...a, ...b, ...c);
    if (d) target.push(...a, ...c, ...d);
  }
  const eave = 11.18;
  const portals = [
    [-2.56, -176.89, Math.PI / 2],
    [14.52, -189.3, Math.PI],
    [-27.83, -202.27, -Math.PI / 2],
    [-37.59, -193.76, Math.PI],
    [-37.71, -208.99, 0],
  ];

  // A repeating pair of narrow, divided sashes. Keep the lintel, sill and
  // window head at the same level as the land drops toward Boulder Creek.
  for (let i = 0; i < contour.length; i++) {
    const [x, z] = contour[i],
      [u, v] = contour[(i + 1) % contour.length];
    const len = Math.hypot(u - x, v - z),
      cs = (x - u) / len,
      sn = (v - z) / len;
    const yaw = Math.atan2(sn, cs);
    const local = (s: number, y: number, d: number): P3 => [u + cs * s + sn * d, y, v - sn * s + cs * d];
    face(walls, local(0, -5, 0), local(len, -5, 0), local(len, eave, 0), local(0, eave, 0));
    const through = i === outer.length - 2 || i === contour.length - 1;
    if (through) continue;
    box(...local(len / 2, eave - 0.08, 0.09), len + 0.08, 0.24, 0.41, dark, yaw);
    box(...local(len / 2, eave - 0.29, 0.06), len + 0.04, 0.16, 0.24, stone, yaw);
    box(...local(len / 2, 0.44, 0.03), len + 0.06, 0.19, 0.2, stone, yaw);
    if (len < 2.1) continue;
    for (let s = 0.36; s < len; s += 0.78) box(...local(s, eave - 0.32, 0.17), 0.19, 0.39, 0.37, dark, yaw);
    const garden = x < -12 && u < -12 && z > -183 && v > -183 && x > -34 && u > -34 && len > 15;
    const count = garden ? 5 : Math.max(1, Math.round((len - 0.7) / 3.8));
    for (let j = 0; j < count; j++) {
      const t = ((j + 0.5) * len) / count;
      const [px, , pz] = local(t, 0, 0);
      const door = portals.some(([dx, dz]) => Math.hypot(dx - px, dz - pz) < 2.25);
      const wide = len / count > 3.25;
      const ground = elevationAt(px, pz) - grade;
      for (let k = ground < -1.63 ? -1 : 0; k < 3; k++) {
        if (k <= 0 && door) continue;
        const bottom = k < 0 ? -1.28 : 0.88 + k * 3.48;
        const height = k < 0 ? 1.1 : k === 0 && garden ? 2.45 : 1.93;
        const w = wide ? 1.83 : 1.11;
        box(...local(t, bottom + height / 2, 0.043), w + 0.18, height + 0.18, 0.15, 0x72513f, yaw);
        box(...local(t, bottom - 0.06, 0.105), w + 0.39, 0.16, 0.39, cap, yaw);
        box(...local(t, bottom + height + 0.095, 0.055), w + 0.24, 0.18, 0.18, stone, yaw);
        for (let f = 0; f < (wide ? 2 : 1); f++) {
          const center = wide ? t + (f - 0.5) * 0.94 : t;
          const tint = [0xf2eee6, 0xd2e3ef, 0xe1e7ee, 0xe8d7c9, 0xb6c3cb][(i + j + 2 * k + 3 * f + 5) % 5];
          panes.add(...local(center, bottom + height / 2, 0.131), wide ? 0.88 : w, height, 1, tint, yaw);
        }
        if (wide) box(...local(t, bottom + height / 2, 0.133), 0.1, height, 0.092, stone, yaw);
        if (!k && garden) {
          box(...local(t, bottom + height + 0.24, 0.1), w + 0.48, 0.13, 0.33, cap, yaw);
          for (const side of [-1, 1])
            box(...local(t + side * 1.01, bottom + height / 2, 0.088), 0.18, height, 0.29, stone, yaw);
        }
      }
    }
  }

  // A shadowed ceiling closes the irregular eave beneath intersecting hips.
  const capPoint = (i: number): P3 => [contour[i][0], eave, contour[i][1]];
  for (const [a, b, c] of ShapeUtils.triangulateShape(
    contour.map(([x, z]) => new Vector2(x, z)),
    [],
  )) {
    face(walls, capPoint(a), capPoint(b), capPoint(c));
  }
  function hip(x: number, z: number, w: number, d: number, rise: number, y = eave) {
    const dx = Math.max(0, (w - d) * 0.5),
      dz = Math.max(0, (d - w) * 0.5);
    const corners: P3[] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => [x + (a * w) / 2, y, z + (b * d) / 2]);
    const ridge: P3[] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => [x + a * dx, y + rise, z + b * dz]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(tiles, corners[i], ridge[i], corners[j]);
      if (ridge[i][0] !== ridge[j][0] || ridge[i][2] !== ridge[j][2]) face(tiles, ridge[i], ridge[j], corners[j]);
    }
    box(x, y - 0.029, z, w, 0.11, d, 0x6b3e2d);
    box(x, y + rise, z, dx * 2 + 0.24, 0.175, dz * 2 + 0.24, 0xa84931);
  }
  for (const north of [false, true]) {
    const z = north ? -218.85 : -184;
    hip(-49.65, z, 27.4, 11.1, 2.64);
    hip(5.25, z, 24.6, 11.1, 2.64);
    hip(-66.4, north ? -217.6 : -185.1, 9.75, 7.23, 1.87, eave + 0.12);
    hip(-22.77, north ? -215.8 : -188, 22.05, north ? 10.65 : 12.52, 2.88, eave + 0.03);
    for (const x of [-38.3, -7.65]) {
      const center = north ? -219 : -184;
      hip(x, center, 10.78, 20.56, 3.65, eave + 0.085);
      const stackX = x + (x < -20 ? -2.75 : 2.75);
      box(stackX, 13.72, center, 1.36, 4.62, 1.03, 0xba8262);
      for (const dy of [15.5, 16.08]) box(stackX, dy, center, 1.63, 0.2, 1.29, stone);
      for (const offset of [-0.37, 0.37]) box(stackX + offset, 16.3, center, 0.43, 0.53, 0.53, 0x925a42);
    }
  }
  hip(-22.65, -201.5, 11.1, 33.2, 3.26, eave + 0.14);
  hip(-62.55, -201, 7.95, 27.16, 2.21, eave + 0.09);

  // Vault between the two actual wall returns. Each side follows its own
  // width so the inner arch meets both sides of the tapered passage.
  const archEnds = [
    [outer[0], outer[2]],
    [sewallCourt[5], contour[contour.length - 1]],
  ];
  const archSpring = 2.94;
  function vault(end: number, t: number): P3 {
    const [[ax, az], [bx, bz]] = archEnds[end];
    const f = (Math.cos(t) + 1) / 2;
    return [ax + (bx - ax) * f, archSpring + Math.sin(t) * 1.78, az + (bz - az) * f];
  }
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * i) / 16,
      b = (Math.PI * (i + 1)) / 16;
    for (const end of [0, 1]) {
      const p = vault(end, a),
        q = vault(end, b);
      face(walls, p, q, [q[0], eave, q[2]], [p[0], eave, p[2]]);
    }
    face(walls, vault(0, a), vault(1, a), vault(1, b), vault(0, b));
  }
  const arches = archEnds.map(([[ax, az], [bx, bz]], i) => [
    (ax + bx) / 2,
    (az + bz) / 2,
    Math.atan2((i ? 1 : -1) * (az - bz), (i ? 1 : -1) * (bx - ax)),
  ]);
  for (const [x, z, yaw] of [...portals, ...arches]) {
    const passage = x < -50,
      y = passage ? -0.35 : elevationAt(x, z) - grade;
    const width = passage ? 1.78 : 1.03;
    const h = passage ? 3.29 : 2.61;
    const bar = (
      u: number,
      v: number,
      d: number,
      w: number,
      height: number,
      depth: number,
      tint: number,
      tilt = 0,
    ) =>
      box(
        x + Math.cos(yaw) * u + Math.sin(yaw) * d,
        y + v,
        z - Math.sin(yaw) * u + Math.cos(yaw) * d,
        w,
        height,
        depth,
        tint,
        yaw,
        tilt,
      );
    if (passage) {
      // Lanterns project from the masonry on short iron brackets.
      for (const sign of [-1, 1]) {
        const u = sign * 2.13;
        bar(u, 2.04, 0.21, 0.13, 0.64, 0.19, dark);
        bar(u, 2.43, 0.34, 0.11, 0.11, 0.5, dark);
        bar(u, 2.08, 0.52, 0.254, 0.56, 0.26, 0xffdf9b);
        for (const edge of [-1, 1]) {
          bar(u + edge * 0.126, 2.08, 0.65, 0.039, 0.58, 0.05, dark);
          bar(u, 2.08 + edge * 0.29, 0.52, 0.37, 0.084, 0.36, dark);
        }
      }
      bar(0, 9.12, 0.028, 2.23, 2.25, 0.22, dark);
      for (const sign of [-1, 1])
        panes.add(
          x + Math.sin(yaw) * 0.18 + sign * Math.cos(yaw) * 0.535,
          8.77,
          z - sign * Math.sin(yaw) * 0.535 + Math.cos(yaw) * 0.18,
          1,
          2.04,
          1,
          0xf0efe8,
          yaw,
        );
      bar(0, 7.98, 0.094, 2.56, 0.15, 0.41, cap);
    } else {
      bar(0, 1.5, 0.052, 2.19, 3.16, 0.14, 0x392723);
      for (const sign of [-1, 1]) {
        bar(0.51 * sign, 1.58, 0.124, 0.85, 1.85, 0.03, 0x33464e);
        bar(0.51 * sign, 0.39, 0.135, 0.85, 0.42, 0.056, 0x684738);
        bar(0.15 * sign, 1.02, 0.178, 0.052, 0.48, 0.091, 0xd1a45b);
        for (const v of [1.38, 1.98]) bar(0.51 * sign, v, 0.16, 0.85, 0.045, 0.035, dark);
      }
    }
    for (const sign of [-1, 1]) {
      bar(sign * (width + 0.13), h / 2 - 0.12, 0.03, 0.36, h + 0.3, 0.43, stone);
      bar(sign * (width + 0.13), h, 0.05, 0.59, 0.24, 0.53, cap);
      bar(sign * (width + 0.13), 0.24, 0.07, 0.52, 0.51, 0.53, stone);
    }
    for (let n = 0; n < 15; n++) {
      const a = (Math.PI * (n + 0.5)) / 15;
      const r = width + 0.13;
      bar(
        r * Math.cos(a),
        h + r * Math.sin(a),
        0.05,
        n === 7 ? 0.49 : 0.36,
        0.214 * r,
        0.45,
        n % 3 === 0 ? cap : stone,
        a,
      );
      if (!passage) {
        bar(0.5 * Math.cos(a), h + 0.5 * Math.sin(a), 0.024, 1.07, 0.24, 0.12, dark, a);
        if (n % 3 === 1) bar(0.49 * Math.cos(a), h + 0.49 * Math.sin(a), 0.138, 0.97, 0.028, 0.045, 0xb9976c, a);
      }
    }
  }

  function shell(points: number[], finish: "sandstone" | "tile") {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(points, 3));
    geo.computeVertexNormals();
    projectFinish(geo, finish);
    const mat = getMaterial(finish === "tile" ? "terracotta-roofs" : "sandstone-walls").clone();
    mat.side = DoubleSide;
    const mesh = new Mesh(geo, mat);
    mesh.name = "sewall-" + finish;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  for (const sign of [-1, 1]) {
    const x = -22.58 + sign * 6.2;
    for (const z of [-171.519, -171.001]) {
      face(walls, [x - 4.25, -0.13, z], [x + 4.25, -0.13, z], [x + 4.25, 0.81, z], [x - 4.25, 0.81, z]);
    }
  }
  shell(walls, "sandstone");
  shell(tiles, "tile");
  panes.finish();

  // Klauder's south rose garden and recirculating lion fountain, described
  // in CU Boulder's Campus Design Guidelines, Landscaping Elements.
  const ornaments = batch(group, new IcosahedronGeometry(1, 0), trim, "garden");
  const oval = ornaments.add;
  const cx = -22.58,
    cz = -171.26;
  const basin = batch(group, new CylinderGeometry(1, 1, 1, 48), trim, "fountain");
  basin.add(cx, 0.138, cz, 1.72, 0.66, 1.72, 0xc39876);
  basin.add(cx, 0.403, cz, 1.78, 0.193, 1.78, stone);
  basin.add(cx, 0.51, cz, 1.53, 0.04, 1.53, 0x386468);
  for (let j = 0; j < 32; j++) {
    const a = (Math.PI * j) / 16;
    box(cx + 1.65 * Math.sin(a), 0.56, cz + 1.65 * Math.cos(a), 0.322, 0.159, 0.314, j % 3 ? stone : cap, a);
  }
  let seed = 436;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const sign of [-1, 1]) {
    const x = cx + sign * 6.2;
    box(x, 0.31, cz, 8.5, 0.93, 0.5, 0xb68462);
    box(x, 0.8, cz, 8.53, 0.14, 0.62, stone);
    for (const r of [2.01, 10.09]) {
      box(cx + sign * r, 0.55, cz, 0.73, 1.38, 0.73, 0xb8825e);
      box(cx + sign * r, 1.24, cz, 0.9, 0.17, 0.91, cap);
    }
    const lion = cx + sign * 2.01;
    oval(lion, 1.68, cz, 0.38, 0.5, 0.29, stone);
    oval(lion + sign * 0.18, 1.52, cz, 0.27, 0.25, 0.31, stone);
    oval(lion - sign * 0.154, 2.04, cz, 0.37, 0.39, 0.37, 0xbfaa8d);
    oval(lion - sign * 0.32, 2.05, cz, 0.29, 0.26, 0.27, cap);
    oval(lion - sign * 0.49, 1.98, cz, 0.2, 0.14, 0.19, stone);
    for (const side of [-1, 1]) {
      oval(lion - sign * 0.22, 2.28, cz + side * 0.21, 0.11, 0.112, 0.084, stone);
      oval(lion - sign * 0.53, 2.11, cz + side * 0.122, 0.035, 0.038, 0.035, dark);
      oval(lion - sign * 0.24, 1.51, cz + side * 0.15, 0.12, 0.28, 0.114, cap);
      oval(lion - sign * 0.318, 1.364, cz + side * 0.15, 0.17, 0.086, 0.118, stone);
    }
    for (let i = 0; i < 80; i++) {
      const px = x + (rand() - 0.5) * 7.65,
        pz = cz - 0.73 - rand() * 1.37;
      const h = 0.31 + 0.28 * rand();
      oval(px, h - 0.065, pz, 0.52, h + 0.08, 0.49, [0x486028, 0x334721, 0x617436][i % 3]);
      for (let k = 0; k < 3; k++)
        oval(
          px + rand() * 0.43 - 0.21,
          h * 2 + 0.026,
          pz + rand() * 0.43 - 0.21,
          0.079,
          0.063,
          0.077,
          [0xb42043, 0xf58172, 0xe74e53][k],
        );
    }
  }
  // The court paths stay clear. Two slatted benches sit just inside
  // the lawn and a pair of stone urns frame the inner doors.
  for (const [x, z] of benches) {
    const y = elevationAt(x, z) - grade;
    const side = z < -202 ? -1 : 1;
    for (const end of [-1, 1]) {
      box(x + 0.78 * end, y + 0.18, z, 0.22, 0.59, 0.54, stone);
      box(x + 0.78 * end, y + 0.64, z + 0.26 * side, 0.084, 0.8, 0.086, dark);
    }
    for (let i = 0; i < 5; i++) box(x, y + 0.48, z + (i - 2) * 0.11, 2.05, 0.072, 0.095, 0x885133);
    for (let i = 0; i < 3; i++) box(x, y + 0.68 + i * 0.134, z + 0.2 * side, 2.05, 0.115, 0.07, 0x70412a);
  }
  for (const [x, z] of urns) {
    const y = elevationAt(x, z) - grade;
    for (const [r, h, base] of [
      [0.39, 0.22, 0.02],
      [0.26, 0.48, 0.3],
      [0.39, 0.15, 0.575],
      [0.45, 0.12, 0.71],
    ])
      basin.add(x, y + base, z, r, h, r, stone);
    for (let k = 0; k < 60; k++) {
      const t = k / 60,
        r = 0.48 * (1 - t),
        a = k * 2.4;
      oval(
        x + r * Math.cos(a) * 0.63,
        y + 1 + t * 1.97,
        z + r * Math.sin(a) * 0.63,
        0.09 + r * 0.66,
        0.35,
        0.09 + r * 0.66,
        [0x355730, 0x486a3d, 0x203f2b][k % 3],
      );
    }
  }
  for (const z of [-211.5, -191.05]) {
    for (let i = 0; i < 120; i++) {
      const x = -56 + rand() * 11.6,
        pz = z + rand() * 1.96 - 0.98;
      const h = rand() * 0.42 + 0.37;
      oval(
        x,
        elevationAt(x, pz) - grade + h - 0.12,
        pz,
        0.59,
        h + 0.09,
        0.56,
        [0x33552a, 0x576e2f, 0x435f27][i % 3],
      );
    }
  }
  const water = new MeshStandardMaterial({ color: 0xc0e9ed, roughness: 0.19, metalness: 0.23 });
  water.onBeforeCompile = (shader) => {
    shader.uniforms.breezeTime = breezeTime;
    shader.vertexShader =
      "varying float jetDistance;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      jetDistance = 1.4 - abs((instanceMatrix * vec4(position,1.)).x + 22.58);
    `,
      );
    shader.fragmentShader =
      "varying float jetDistance; uniform float breezeTime;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 float phase = jetDistance*35. - breezeTime*14.;
 diffuseColor.rgb *= .82+.46*sin(phase);
 `,
      );
  };
  const streams = batch(group, new CylinderGeometry(1, 1, 1, 6), water, "jets", false);
  for (const sign of [-1, 1]) {
    const jet = (t: number) => 1.96 + 0.68 * t - 2.12 * t * t;
    for (let i = 0; i < 20; i++) {
      const t = i / 20,
        dy = jet(t + 0.05) - jet(t);
      streams.add(
        cx + sign * (1.4 - t - 0.025),
        jet(t) + dy * 0.5,
        cz,
        0.023,
        Math.hypot(0.05, dy) + 0.015,
        0.023,
        0xffffff,
        0,
        Math.atan2(sign * 0.05, dy),
      );
    }
  }
  boxes.finish();
  ornaments.finish();
  basin.finish();
  streams.finish();
  return group;
}
