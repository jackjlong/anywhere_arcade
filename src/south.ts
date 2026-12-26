import {
  BoxGeometry,
  BufferGeometry,
  Color,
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
import { coreBuildings } from "./worlds/boulder/main-campus/core/footprints.ts";
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type P = [number, number, number];
type Lot = [number, number, number, number];
type Grade = (x: number, z: number) => number;
const signs = [-1, 1];
const stone = 0xd8c6a7,
  metal = 0x2c2a27,
  gold = 0xffdea0;

// Coordinates of the tree pits, handrails and low walls also constrain footsteps.
// Keep the centre aisle and paths between the beds open to both side courts.
const beds: Lot[] = signs.flatMap((side): Lot[] => [
  [258.5 + 7.8 * side, 225.4, 4.6, 2.52],
  [258.5 + 9 * side, 218.4, 6.35, 1.48],
  [501.86 + 8.2 * side, 438.25, 6.85, 1.65],
]);
const rails: Lot[] = signs.map((side) => [258.5 + 3.55 * side, 226.65, 0.17, 6.5]);
const posts: Lot[] = signs.flatMap((side): Lot[] => [
  [258.5 + 3.55 * side, 230, 0.4, 0.4],
  [258.5 + 1.31 * side, 230, 0.32, 0.32],
]);
function obstacle([x, z, w, d]: Lot) {
  return [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ].map(([u, v]) => ({ x: x + (u * w) / 2, z: z + (v * d) / 2 }));
}
// The door cap projects 36 cm beyond the surveyed porch. Keep both
// shoulders and the rising camera outside its face at the jump apex.
export const bakerThreshold = obstacle([258.5, 221.61, 2.94, 0.46]);
export const southObstacles = [...beds, ...rails, ...posts].map(obstacle);
// Only the lanterns rise above the camera. Don't pull in the boom across
// the full length of the handrails and low planters.
export const southLamps = rails.map(([x, z, , d]) => obstacle([x, z - d / 2, 0.16, 0.16]));

function batch(
  parent: Group,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  name: string,
  cast = true,
) {
  const transforms: Matrix4[] = [],
    colors: number[] = [];
  function put(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    yaw = 0,
    tilt = 0,
  ) {
    const m = new Matrix4().makeRotationY(yaw);
    if (tilt) m.multiply(new Matrix4().makeRotationZ(tilt));
    transforms.push(m.multiply(new Matrix4().makeScale(w, h, d)).setPosition(x, y, z));
    colors.push(color);
  }
  function finish() {
    const mesh = new InstancedMesh(geometry, material, transforms.length);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    const color = new Color();
    transforms.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, color.setHex(colors[i]));
    });
    parent.add(mesh);
  }
  return { put, finish };
}

function createCourt(group: Group, grade: Grade) {
  const trim = new MeshStandardMaterial({ roughness: 0.89 });
  const details = batch(group, new BoxGeometry(), trim, "south-court-stonework");
  const shrubs = batch(group, new IcosahedronGeometry(1, 0), trim, "south-court-planting");
  const box = details.put;
  let seed = 2513;
  const rand = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;
  // Shallow planted terraces from CU Living's south entrance photograph.
  // Each cap follows the local slope across the apron.
  for (const [x, z, w, d] of beds) {
    const segments = Math.ceil(w / 1.25);
    const width = w / segments;
    for (let i = 0; i < segments; i++) {
      const px = x - w / 2 + (i + 0.5) * width;
      const y = grade(px, z);
      box(px, y - 0.08, z, width, 0.96, d, 0xb57658);
      box(px, y + 0.42, z, width + 0.012, 0.12, d + 0.07, stone);
      box(px, y + 0.49, z, width, 0.04, d - 0.29, 0x533c2c);
      for (let j = 0; j < 7; j++) {
        const a = px + (rand() - 0.5) * width,
          b = z + (rand() - 0.5) * (d - 0.55);
        const h = 0.21 + rand() * 0.38;
        shrubs.put(a, y + 0.54, b, 0.37, h, 0.39, rand() > 0.6 ? 0x4f6828 : 0x687938, rand() * 3);
        if (j % 2 === 0)
          shrubs.put(
            a,
            y + 0.54 + h * 0.82,
            b,
            0.125,
            0.114,
            0.14,
            x > 400 ? 0xf2e5c4 : 0xebbc46,
            rand() * 3,
          );
      }
    }
  }
  for (const [x, z, w, d] of posts) {
    const y = grade(x, z);
    box(x, y + 0.31, z, w, 0.87, d, 0xc98b72);
    box(x, y + 0.76, z, w + 0.025, 0.06, d + 0.025, stone);
    box(x, y + 0.12, z, w + 0.04, 0.24, d + 0.04, 0xb57e65);
    box(x, y + 0.677, z, w + 0.015, 0.036, d + 0.015, 0xa76e54);
  }
  for (const [x, z, , length] of rails) {
    const spacing = length / 5;
    for (let i = 0; i <= 5; i++) {
      const p = z - length / 2 + i * spacing;
      const y = grade(x, p);
      box(x, y + 0.415, p, 0.056, 1.16, 0.056, metal);
      if (i === 5) continue;
      const dy = grade(x, p + spacing) - y;
      for (const h of [0.64, 0.98])
        box(
          x,
          y + dy / 2 + h,
          p + spacing / 2,
          Math.hypot(spacing, dy) + 0.05,
          0.044,
          0.054,
          metal,
          -Math.PI / 2,
          Math.atan2(dy, spacing),
        );
    }
  }
  // Pair of lanterns beside the entry aisle.
  for (const side of signs) {
    const x = 258.5 + side * 3.55,
      z = 223.4,
      y = grade(x, z);
    box(x, y + 1.84, z, 0.082, 3.85, 0.082, metal);
    box(x, y + 3.8, z, 0.28, 0.15, 0.28, metal);
    box(x, y + 4.1, z, 0.31, 0.48, 0.31, gold);
    for (const u of signs)
      for (const v of signs) box(x + u * 0.15, y + 4.1, z + v * 0.15, 0.03, 0.5, 0.03, metal);
    box(x, y + 4.36, z, 0.44, 0.09, 0.44, metal);
    box(x, y + 4.45, z, 0.34, 0.12, 0.34, metal);
    box(x, y + 4.53, z, 0.21, 0.07, 0.21, metal);
    box(x, y + 4.63, z, 0.063, 0.19, 0.063, metal);
    box(x, y + 3.66, z, 0.19, 0.14, 0.19, metal);
    box(x, y + 3.57, z, 0.146, 0.047, 0.146, gold);
  }
  details.finish();
  shrubs.finish();
}

function fanlight() {
  const positions: number[] = [],
    colors: number[] = [];
  const color = new Color();
  function face(tint: number, ...vertices: P[]) {
    color.setHex(tint);
    for (const p of vertices) {
      positions.push(...p);
      colors.push(color.r, color.g, color.b);
    }
  }
  const arc = (a: number, r: number, d: number): P => [r * Math.cos(a), r * Math.sin(a), d];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 16,
      b = ((i + 1) * Math.PI) / 16;
    face(i < 8 ? 0x526675 : 0x46596a, [0, 0, -0.025], arc(a, 1, -0.025), arc(b, 1, -0.025));
    if (i > 0 && i % 4 === 0)
      face(metal, [0, 0, -0.011], arc(a - 0.026, 1, -0.011), arc(a + 0.026, 1, -0.011));
    const p = arc(a, 1, 0),
      q = arc(a, 1.14, 0),
      r = arc(b, 1.14, 0),
      s = arc(b, 1, 0);
    face(stone, p, q, s, s, q, r);
    const t = arc(a, 1.14, -0.15),
      u = arc(b, 1.14, -0.15);
    face(stone, q, t, r, r, t, u);
    const v = arc(a, 1, -0.025),
      w = arc(b, 1, -0.025);
    face(0xb6a58a, p, s, v, v, s, w);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// OSM way 81175983. The CU and Centerbrook east and oblique views establish the
// triple-arched tower, stepped roof lines and groups of tall windows. The north
// portal and elevations are interpretations of that vocabulary on the mapped ring.
export function createSouth(grade: Grade, buildings: Group): Group {
  const south = new Group();
  south.name = "south-courts";
  createCourt(south, grade);
  const center = new Group();
  center.name = "center-for-community";
  south.add(center);
  const c4c = coreBuildings.find((b) => b.id === "way/81175983")!;
  const ring = c4c.ring;
  const elevation = grade(501.86, 448.75);
  center.position.y = elevation;
  const material = (name: string) =>
    (buildings.getObjectByName(name) as Mesh<BufferGeometry, MeshStandardMaterial>).material;
  // One reusable half-round fanlight. Inset the glass between the radial
  // muntins and the face of the trim so it stays legible from the walkway.
  const fans = batch(
    center,
    fanlight(),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.64 }),
    "c4c-fanlights",
    false,
  );
  const trim = batch(center, new BoxGeometry(), new MeshStandardMaterial({ roughness: 0.83 }), "c4c-reveals");
  const glass = batch(center, new PlaneGeometry(), material("window-bays"), "c4c-sashes", false);
  const box = trim.put;
  const walls: number[] = [],
    roof: number[] = [];
  function face(buffer: number[], a: P, b: P, c: P, d?: P) {
    buffer.push(...a, ...b, ...c);
    if (d) buffer.push(...a, ...c, ...d);
  }
  // Align openings to each return. The OSM outline winds counterclockwise in east/north.
  function facade(x: number, z: number, yaw: number) {
    const u = Math.cos(yaw),
      v = Math.sin(yaw);
    function part(
      dx: number,
      y: number,
      depth: number,
      w: number,
      h: number,
      d: number,
      color: number,
      roll = 0,
    ) {
      box(x + dx * u + depth * v, y, z - dx * v + depth * u, w, h, d, color, yaw, roll);
    }
    function pane(dx: number, y: number, w: number, h: number, arch = false) {
      const radius = w / 2;
      const tint = Math.sin(x + z + dx * 1.3 + y * 1.78) > 0.52 ? 0xd5c6a8 : 0xc9dbe7;
      part(dx, y, 0.04, w + 0.27, h + (arch ? 0 : 0.25), 0.16, stone);
      glass.put(x + dx * u + 0.132 * v, y, z - dx * v + 0.132 * u, w, h, 1, tint, yaw);
      if (!arch) return;
      fans.put(x + dx * u + 0.123 * v, y + h / 2, z - dx * v + 0.123 * u, radius, radius, 1, 0xffffff, yaw);
      part(dx, y + h / 2, 0.126, w, 0.066, 0.04, metal);
    }
    return { part, pane };
  }
  const eave = 12.82;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i],
      [u, v] = ring[(i + 1) % ring.length];
    const len = Math.hypot(u - x, v - z);
    face(walls, [x, -8, z], [u, -8, v], [u, eave, v], [x, eave, z]);
    const cx = (x + u) / 2,
      cz = (z + v) / 2;
    const { part, pane } = facade(cx, cz, Math.atan2(z - v, u - x));
    // Along the ring the outside normal in (x,z) is (-dz,dx).
    part(0, eave - 0.16, 0.045, len + 0.05, 0.15, 0.31, stone);
    const entrance = c4c.entrances.find((a) => Math.hypot(x - a.x, z - a.z) < 0.12);
    if (entrance) {
      const { part, pane } = facade(x, z, Math.atan2(z - v, u - x));
      const base = grade(x, z) - elevation,
        main = entrance.kind === "main";
      const w = main ? 6.8 : 3.5;
      // Clear the raised third-person camera at a jump apex against the door.
      part(0, base + 2.34, 0.035, w, 5.24, 0.118, metal);
      for (const s of signs) {
        const dx = s * (w / 2 + 0.21);
        part(dx, base + 2.44, 0.062, 0.4, 5.52, 0.29, stone);
        part(dx, base + 2.35, 0.31, 0.206, 0.89, 0.12, metal);
        part(dx, base + 2.35, 0.371, 0.17, 0.74, 0.054, gold);
        pane(s * 0.68, base + 1.49, 1.22, 2.6);
        part(s * 0.16, base + 1.1, 0.24, 0.06, 0.57, 0.14, metal);
        if (main) pane(s * 2.34, base + 1.49, 1.55, 2.6);
        else pane(s * 0.68, base + 3.89, 1.22, 1.84);
      }
      if (main) {
        // Recessed transoms and a deep bronze fascia. The lettering itself
        // is in the common sign atlas in courts.ts.
        for (const s of signs) {
          for (const dx of [0.68, 2.34]) pane(s * dx, base + 3.88, dx === 0.68 ? 1.22 : 1.55, 1.8);
          part(s * 3.61, base + 0.25, 0.12, 0.55, 0.69, 0.45, stone);
          for (const dy of [-0.3, 0, 0.3]) part(s * 3.61, base + 2.35 + dy, 0.413, 0.183, 0.038, 0.04, metal);
          for (const dx of [1, 2, 3]) part(s * dx, base + 4.93, 0.71, 0.14, 0.136, 1.36, metal);
        }
        part(0, base + 5.2, 1.45, 8.1, 0.56, 0.16, 0x372e27);
        part(0, base + 5.51, 0.705, 8.43, 0.133, 1.79, stone);
        part(0, base + 5.19, 0.63, 8.05, 0.43, 1.54, metal);
        part(0, base + 4.93, 1.47, 8.18, 0.054, 0.182, 0xb59865);
      } else {
        part(0, base + 5.1, 0.6, w + 1.3, 0.28, 1.76, stone);
        part(0, base + 4.93, 0.6, w + 1.15, 0.11, 1.64, metal);
      }
    }
    if (len < 3.75) continue;
    const north = cz < 449 && u < x;
    const gable = north && cz < 443;
    const bays = Math.max(1, Math.floor(len / 3.42));
    for (let j = 0; j < bays; j++) {
      const dx = len * ((j + 0.5) / bays - 0.5);
      const bx = cx + (dx * (u - x)) / len,
        bz = cz + (dx * (v - z)) / len;
      const distance = Math.min(
        ...c4c.entrances.map((a) => Math.hypot(a.x - bx, a.z - bz) - (a.kind === "main" ? 4.9 : 3.55)),
      );
      if (distance > 0) pane(dx, 2.29, 1.96, 2.42, north);
      pane(dx, distance <= 0 ? 7.07 : 6.24, 2.02, distance <= 0 ? 1.79 : 2.06);
      if (!gable) pane(dx, 10.41, 1.96, 2.13);
    }
    if (gable) {
      pane(0, 10.79, 2.01, 2.67, true);
      for (const side of signs) pane(side * 2.89, 10.53, 1.81, 2.11);
    }
  }
  const cap = ring.map(([x, z]) => new Vector2(x, z));
  const top = (i: number): P => [ring[i][0], eave, ring[i][1]];
  for (const [a, b, c] of ShapeUtils.triangulateShape(cap, [])) face(roof, top(a), top(b), top(c));
  // Each ridge is a rectangular volume with two projecting slopes. The upper
  // atrium and the transepts sit above the roofs of the four long wings.
  function gable(x: number, z: number, w: number, d: number, y: number, rise: number, east = false) {
    function p(u: number, h: number, v: number): P {
      return east ? [x + v, h, z - u] : [x + u, h, z + v];
    }
    const a = w / 2,
      b = d / 2;
    for (const sign of signs) {
      const u = sign * a,
        v = sign * b;
      if (y > eave) {
        face(walls, p(-a, eave, v), p(a, eave, v), p(a, y, v), p(-a, y, v));
        face(walls, p(u, eave, -b), p(u, eave, b), p(u, y, b), p(u, y, -b));
      }
      face(walls, p(-a, y, v), p(0, y + rise, v), p(a, y, v));
      const outer = sign * (a + 0.33);
      face(
        roof,
        p(outer, y - 0.06, -b - 0.24),
        p(0, y + rise + 0.07, -b - 0.24),
        p(0, y + rise + 0.07, b + 0.24),
        p(outer, y - 0.06, b + 0.24),
      );
    }
  }
  gable(502, 455.22, 13.12, 119, eave, 2.56, true);
  gable(503, 498.07, 16.69, 87, eave, 2.98, true);
  gable(504, 476, 22.41, 53, 17.7, 3.5);
  for (const [x, z] of [
    [465.14, 441.84],
    [539.03, 442.5],
  ]) {
    gable(x, z + 10.05, 9.79, 20.1, eave, 2.12);
    gable(x, 454.23, 4.28, 5.3, 16.56, 0.74);
    for (const s of [-1, 0, 1]) facade(x, 451.58, Math.PI).pane(s * 1.09, 15.68, 0.66, 1.04, true);
  }
  for (const side of signs) {
    const x = 502 + side * 22.25;
    gable(x, 453.29, 19.05, 18.28, eave, 2.81);
    gable(x, 496.1, 12.6, 15.2, eave, 2.37);
  }
  for (let i = -2; i <= 2; i++) facade(504, 449.5, Math.PI).pane(i * 3.56, 16.24, 1.91, 1.7, true);
  const towerX = 524.4,
    towerZ = 460;
  gable(towerX, towerZ, 5.1, 5.1, 23.8, 1.01);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const panel = facade(towerX + Math.sin(angle) * 2.55, towerZ + Math.cos(angle) * 2.55, angle);
    for (const s of [-1, 0, 1]) panel.pane(s * 1.27, 21.12, 0.88, 3.41, true);
    panel.part(0, 18.98, 0.09, 5.27, 0.21, 0.28, stone);
  }
  for (const [buffer, finish] of [
    [walls, "sandstone"],
    [roof, "tile"],
  ] as const) {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(buffer, 3));
    geo.computeVertexNormals();
    projectFinish(geo, finish);
    const mat = material(finish === "tile" ? "terracotta-roofs" : "sandstone-walls").clone();
    mat.side = DoubleSide;
    const mesh = new Mesh(geo, mat);
    mesh.name = "c4c-" + finish;
    mesh.castShadow = mesh.receiveShadow = true;
    center.add(mesh);
  }
  fans.finish();
  trim.finish();
  glass.finish();
  return south;
}
