import {
  BackSide,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from "three";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { extruded, masonryKit, surface, type Elevation, type P2, type P3 } from "./masonry.ts";

type Ring = number[][];

// Fiske Planetarium, OSM way 46938901. Two photographs of the west entrance
// (docs/MAIN_CAMPUS_REFERENCES.md) were fitted to the outline: a wide concrete drum,
// a shallow silver dome sitting down inside its parapet, a battered stone cheek
// beside a diagonal poster wall, and a low wing with a frosted ribbon window.
// No photograph shows the uphill side, so the walls there are left plain.
export const fiskeId = 46938901;
export const fiskeIds = new Set([fiskeId]);

const site = sites.find((item) => item.id === fiskeId)!;
const ring = site.ring as Ring;

export const fiskeRing = ring.map(([x, z]) => ({ x, z }));
export const rings = [fiskeRing];

const DRUM = { x: 633.67, z: 564.83, r: 13.72 };
// The building is modelled square to its entrance front: x runs along the front,
// z comes out of it, the drum stands at the origin and y counts from the door sill.
const TURN = -Math.PI / 3;
const [COS, SIN] = [Math.cos(TURN), Math.sin(TURN)];
const local = (x: number, z: number): P2 => {
  const [a, b] = [x - DRUM.x, z - DRUM.z];
  return [a * COS - b * SIN, a * SIN + b * COS];
};
const world = (x: number, z: number): P2 => [DRUM.x + x * COS + z * SIN, DRUM.z - x * SIN + z * COS];

/** Pale warm grey board-formed concrete, close to the Engineering Center's. */
export function boardFormed() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  let seed = 1975;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const boards = 18;
  const board = size / boards;
  for (let i = 0; i < boards; i++) {
    const tone = Math.round((rand() - 0.5) * 6);
    ctx.fillStyle = `rgb(${177 + tone},${173 + tone},${167 + tone})`;
    ctx.fillRect(i * board, 0, board + 1, size);
    ctx.fillStyle = `rgba(74,70,64,${0.04 + rand() * 0.08})`;
    ctx.fillRect(i * board, 0, 1.4, size);
  }
  // Soft rain streaks.
  for (let i = 0; i < 70; i++) {
    const [x, y, length] = [rand() * size, rand() * size, 40 + rand() * 170];
    const streak = ctx.createLinearGradient(0, y, 0, y + length);
    const ink = rand() < 0.65 ? "72,66,58" : "226,221,211";
    streak.addColorStop(0, `rgba(${ink},${0.05 + rand() * 0.09})`);
    streak.addColorStop(1, `rgba(${ink},0)`);
    ctx.fillStyle = streak;
    ctx.fillRect(x, y, 3 + rand() * 9, length);
  }
  ctx.fillStyle = "rgba(92,86,78,0.75)";
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 4; col++) {
      ctx.beginPath();
      ctx.arc(64 + col * 128, 60 + row * 170, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.045, roughness: 0.88, metalness: 0.02 });
}

export function projectConcrete(geometry: BufferGeometry, scale = 3.6) {
  const p = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  const uv: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const across = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
    // Flat tops take one plain spot of the texture, or the boards show as stripes from above.
    if (Math.abs(n.getY(i)) > 0.65) uv.push(0.02, 0.5);
    else uv.push((across ? p.getZ(i) : p.getX(i)) / scale, p.getY(i) / scale);
  }
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
}

/** Dome cap of triangular pyramids, cut off below `floor`. */
function geodesic(radius: number, peak: number, centre: number, floor: number) {
  const source = new IcosahedronGeometry(radius, 3).toNonIndexed().getAttribute("position");
  const kept: number[] = [];
  for (let i = 0; i < source.count; i += 3) {
    const corners = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(source, i + k));
    if (Math.max(...corners.map((c) => c.y)) + centre < floor) continue;
    const top = corners[0].clone().add(corners[1]).add(corners[2]).setLength(peak);
    for (let k = 0; k < 3; k++) for (const p of [corners[k], corners[(k + 1) % 3], top]) kept.push(p.x, p.y + centre, p.z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(kept, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createFiske(ground: Elevation, buildings: Group) {
  const outer = new Group();
  outer.name = "fiske-planetarium";
  const entry = site.entrances[0] ?? { x: 613.48, z: 567.25 };
  const sill = ground(entry.x, entry.z);
  const group = new Group();
  group.position.set(DRUM.x, sill, DRUM.z);
  group.rotation.y = TURN;
  outer.add(group);
  const shared = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return (source as Mesh<BufferGeometry, MeshStandardMaterial>).material;
  };
  const stone = shared("sandstone-walls");
  const limestone = shared("limestone-trim");
  const doorMat = shared("doors");
  const concrete = boardFormed();
  const finish = (color: number, roughness: number, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
  const silver = finish(0xd3d8de, 0.36, 0.35);
  silver.side = DoubleSide;
  const frost = finish(0x9fb7b2, 0.35, 0.1);
  const metal = finish(0x1c1e20, 0.5, 0.2);
  const glass = finish(0x2b3840, 0.15, 0.4);
  const { add, bar, onWall, flush } = masonryKit(group, { glass, metal, trim: limestone, name: "fiske-parts" });

  /** Upright concrete block over a plan outline. */
  const prism = (plan: P2[], y0: number, y1: number, name = "fiske-concrete") => {
    const geometry = extruded(plan.map(([x, z]): P2 => [x, -z]), y1 - y0).rotateX(-Math.PI / 2).translate(0, y0, 0);
    geometry.computeVertexNormals();
    projectConcrete(geometry);
    return add(geometry, concrete, name);
  };
  const slab = (polygon: P3[], material = concrete, name = "fiske-concrete") => {
    const geometry = surface([polygon], "sandstone");
    if (material === concrete) projectConcrete(geometry);
    return add(geometry, material, name);
  };
  // Slopes and copings are seen from both sides at their ends.
  concrete.side = DoubleSide;
  concrete.shadowSide = BackSide; // or flat roofs shade themselves in fine rings

  const FOOT = -2.4;
  const EAVE = 4.3;
  const HIGH = 5.65;
  const RIM = 8.55;
  const FACE = 19.6;
  const plan = ring.map(([x, z]) => local(x, z));

  /** Ground height above the door sill. */
  const at = (x: number, z: number) => {
    const [u, v] = world(x, z);
    return ground(u, v) - sill;
  };

  // Drum and parapet.
  const drum = new CylinderGeometry(DRUM.r, DRUM.r, RIM - FOOT, 56, 1, true).translate(0, (RIM + FOOT) / 2, 0);
  const wrap = drum.getAttribute("uv");
  for (let i = 0; i < wrap.count; i++) wrap.setXY(i, wrap.getX(i) * 24, (wrap.getY(i) * (RIM - FOOT)) / 3.6);
  add(drum, concrete, "fiske-drum");
  for (const [y0, y1, r] of [
    [RIM - 1.55, RIM - 1.5, DRUM.r + 0.03],
    [RIM - 0.02, RIM, DRUM.r],
  ]) {
    const line = new CylinderGeometry(r, r, y1 - y0, 56, 1, true).translate(0, (y0 + y1) / 2, 0);
    projectConcrete(line);
    add(line, concrete, "fiske-drum");
  }
  // Inside face of the parapet, its top, and the gutter round the dome.
  const inside = new CylinderGeometry(DRUM.r - 0.35, DRUM.r - 0.35, 1.2, 56, 1, true).translate(0, RIM - 0.6, 0);
  projectConcrete(inside);
  add(inside, concrete, "fiske-drum");
  const circle = (r: number, y: number) =>
    Array.from({ length: 56 }, (_, i): P3 => [r * Math.sin((i * Math.PI) / 28), y, r * Math.cos((i * Math.PI) / 28)]);
  const [rim, lip, deck] = [circle(DRUM.r, RIM), circle(DRUM.r - 0.35, RIM), circle(DRUM.r - 0.35, RIM - 1)];
  const coping = surface(rim.map((p, i) => [p, rim[(i + 1) % 56], lip[(i + 1) % 56], lip[i]]), "sandstone");
  projectConcrete(coping);
  add(coping, concrete, "fiske-drum");
  slab(deck, concrete, "fiske-roof");
  // The dome is a cap of a sphere centred well below the parapet.
  add(geodesic(12, 12.45, 4.45, RIM - 1.2), silver, "fiske-dome");

  // Low wing right of the doors. Its stone panel leans back to a frosted ribbon window.
  prism([[-5.87, 10], ...[[-5.87, FACE], [12.05, FACE], [20.75, 4.72]] as P2[], [20.86, 0], [12, 0]], FOOT, EAVE);
  const front = onWall("S", FACE);
  prism([[-5.87, FACE - 0.1], [-5.87, FACE + 0.32], [12.1, FACE + 0.32], [12.1, FACE - 0.1]], 3, EAVE);
  front(metal, -5.87, 12.1, 3.66, 3.7, 0.32, 0.325);
  prism([[-5.87, FACE - 0.1], [-5.87, FACE + 0.3], [-5.55, FACE + 0.3], [-5.55, FACE - 0.1]], FOOT, 3);
  const lights: P2[] = [[-5.4, -0.25], [0.05, 5.2], [5.5, 11.6]];
  for (const [a, b] of lights) {
    front(frost, a, b, 2.24, 2.98, 0, 0.05);
    front(limestone, a, b, 2.16, 2.24, 0, 0.12);
    front(metal, (a + b) / 2 - 0.02, (a + b) / 2 + 0.02, 2.24, 2.98, 0.05, 0.08);
  }
  // Ground climbs to the right, so the concrete footing under the stone climbs too.
  const foot = Array.from({ length: 7 }, (_, i) => -5.3 + (i * 17.05) / 6);
  foot.slice(1).forEach((b, i) => {
    const a = foot[i];
    const [ya, yb] = [a, b].map((x) => Math.max(0.1, at(x, 20.4) + 0.32));
    slab([[a, ya, 20.32], [b, yb, 20.32], [b, 2.18, FACE + 0.06], [a, 2.18, FACE + 0.06]], stone, "fiske-sandstone");
    slab([[a, FOOT, 20.4], [b, FOOT, 20.4], [b, yb, 20.4], [a, ya, 20.4]]);
    slab([[a, ya, 20.4], [b, yb, 20.4], [b, yb, 20.2], [a, ya, 20.2]]);
  });
  // Leaning concrete frame at the left end of the panel.
  slab([[-5.55, FOOT, 20.5], [-5.2, FOOT, 20.5], [-5.2, 0, 20.5], [-5.2, 2.2, FACE + 0.2], [-5.55, 2.2, FACE + 0.2], [-5.55, 0, 20.5]]);
  slab([[-5.55, FOOT, 20.5], [-5.55, 0, 20.5], [-5.55, 2.2, FACE + 0.2], [-5.55, 2.2, 18.6], [-5.55, FOOT, 18.6]]);
  slab([[12.05, FOOT, 20.4], [12.05, 0.6, 20.4], [12.05, 2.18, FACE], [12.05, FOOT, FACE]]);
  // The same ribbon turns the corner along the diagonal end.
  const [ca, cb]: P2[] = [[12.05, FACE], [20.75, 4.72]];
  const side = (t: number, y: number, out: number): P3 => {
    const length = Math.hypot(cb[0] - ca[0], cb[1] - ca[1]);
    const [ux, uz] = [(cb[0] - ca[0]) / length, (cb[1] - ca[1]) / length];
    return [ca[0] + (cb[0] - ca[0]) * t - uz * out, y, ca[1] + (cb[1] - ca[1]) * t + ux * out];
  };
  slab([side(0, FOOT, 0.04), side(1, FOOT, 0.04), side(1, 2.18, 0.04), side(0, 2.18, 0.04)], stone, "fiske-sandstone");
  for (const [a, b] of [[0.05, 0.48], [0.52, 0.95]]) slab([side(a, 2.24, 0.05), side(b, 2.24, 0.05), side(b, 2.98, 0.05), side(a, 2.98, 0.05)], frost, "fiske-ribbon");

  // High block behind the poster wall, and the battered stone cheek in front of it.
  const wallX = (z: number) => -14.78 + (26.11 - z) * 0.6237;
  const TOP = 22.8;
  prism([[-17.9, TOP], [wallX(TOP), TOP], [wallX(14.1), 14.1], [-6, 11], [-13, 2], [-17.9, 6]], FOOT, HIGH);
  const base = Math.min(at(-15, 26.6), at(-22, 26.6)) + 0.4;
  const top = 4.3;
  slab([[-22.4, base, 26], [-15.3, base, 26], [wallX(TOP) - 0.5, top, TOP + 0.03], [-17.9, top, TOP + 0.03]], stone, "fiske-sandstone");
  slab([[-21.94, base, 15.56], [-22.4, base, 26], [-17.9, top, TOP + 0.03], [-17.9, top, 15.56]], stone, "fiske-sandstone");
  slab([[-22.45, FOOT, 26.08], [-14.78, FOOT, 26.08], [-14.78, base, 26.08], [-22.45, base, 26.08]]);
  slab([[-21.96, FOOT, 15.56], [-22.45, FOOT, 26.08], [-22.45, base, 26.08], [-21.96, base, 15.56]]);
  slab([[-21.96, FOOT, 15.56], [-21.96, base, 15.56], [-17.9, top, 15.56], [-17.9, FOOT, 15.56]]);
  // Slanted concrete edge between the stone and the poster wall.
  slab([[-15.4, base, 26.08], [-14.78, base, 26.08], [wallX(TOP), top, TOP + 0.1], [wallX(TOP) - 0.6, top, TOP + 0.1]]);
  slab([[-14.78, FOOT, 26.11], [-14.78, base, 26.11], [wallX(TOP), top, TOP], [wallX(TOP), FOOT, TOP]]);

  // Rest of the outline: low concrete walls set into the hill.
  prism([[-21.94, 15.56], [-17.8, 15.56], [-10, 6], [-7.77, -11.29], ...plan.slice(1, 11).reverse()], FOOT, EAVE, "fiske-roof");
  prism([[11, 8], [20.8, 4.7], ...plan.slice(17, 25).reverse()], FOOT, 6.4, "fiske-roof");

  // Doors under a concrete canopy between the two wings.
  const canopy = 19.25;
  prism([[wallX(canopy), canopy], [-5.87, canopy], [-5.87, 12], [wallX(14.1), 14.1]], 2.45, 4.17, "fiske-canopy");
  onWall("S", canopy)(metal, wallX(canopy), -5.87, 3.5, 3.54, 0, 0.005);
  const door = onWall("S", 18.55);
  door(metal, -10.05, -5.9, FOOT, 2.45, -0.4, 0);
  door(glass, -9.95, -5.95, 0.05, 2.4, 0, 0.04);
  for (const a of [-10.02, -9.05, -7.98, -6.92, -5.95]) door(metal, a - 0.06, a + 0.06, 0, 2.45, 0, 0.1);
  for (const [a, b] of [[-8.98, -8.02], [-7.94, -6.98]]) {
    door(doorMat, a, b, 0, 0.35, 0.03, 0.08);
    door(doorMat, a, b, 2.2, 2.4, 0.03, 0.08);
    door(limestone, a + 0.05, b - 0.05, 1.02, 1.08, 0.08, 0.14);
  }

  // Four poster cases on the diagonal wall.
  const glow = [0x3d5a86, 0x343a5c, 0x7a4a58, 0x4d7fa8].map((color) => finish(color, 0.4));
  [23, 21.92, 20.86, 19.84].forEach((z, i) => {
    const place = (dz: number, y: number, out: number): P3 => [wallX(z + dz) + out * 0.848, y, z + dz + out * 0.529];
    bar(metal, place(0.36, 1.53, 0.05), place(-0.36, 1.53, 0.05), 0.12, 1.3);
    bar(glow[i], place(0.28, 1.53, 0.1), place(-0.28, 1.53, 0.1), 0.08, 1.06);
  });

  // Two low stone seats beside the walk.
  for (const [a, b] of [[[-14.3, 31], [-12.95, 27.5]], [[-8, 29.4], [-5.9, 32.5]]] as [P2, P2][]) {
    const y = Math.min(at(...a), at(...b));
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, nz] = [(-(b[1] - a[1]) / long) * 0.32, ((b[0] - a[0]) / long) * 0.32];
    const plan4 = (g: number): P2[] => [
      [a[0] + nx * g, a[1] + nz * g],
      [b[0] + nx * g, b[1] + nz * g],
      [b[0] - nx * g, b[1] - nz * g],
      [a[0] - nx * g, a[1] - nz * g],
    ];
    const corners = plan4(1);
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % 4];
      slab([[p[0], y - 0.4, p[1]], [q[0], y - 0.4, q[1]], [q[0], y + 0.5, q[1]], [p[0], y + 0.5, p[1]]], stone, "fiske-seat");
    });
    prism(plan4(1.15), y + 0.5, y + 0.6, "fiske-seat");
  }
  flush();
  return outer;
}
