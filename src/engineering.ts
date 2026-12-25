import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { extruded, lengthSection, lettering, masonryKit, surface, type P2, type P3, type Side } from "./masonry.ts";
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];

// OSM parts of the 1965 Engineering Center, ITLL, Gallogly DLC and the
// enclosed connector. Rustandy stays with Leeds. The connector is drawn
// above grade so the Regent footpath remains open.
export const engineeringBridge = 706728928;
export const engineeringIds = new Set<number>([
  -2762971, // Administration Wing
  -9826676, // Integrated Teaching and Learning Laboratory
  -9826677, // Gallogly Discovery Learning Center
  205668771, // Aerospace Wing
  205668772, // Chemical Wing
  205668773, // Civil & Environmental Wing
  205668774, // Classroom Wing
  205668775, // Computer Science Department Wing
  205668776, // Electrical Wing
  205668778, // Mechanical Wing
  205668779, // North Tower
  205668780, // Engineering Center Office Tower
  205668781, // South Tower
  205668783, // Stores & Labs
  engineeringBridge,
]);

const parts = sites.filter((site) => engineeringIds.has(site.id));

function ringOf(ring: Ring) {
  return ring.map(([x, z]) => ({ x, z }));
}

export const engineeringRings = parts
  .filter((site) => site.id !== engineeringBridge)
  .map((site) => ringOf(site.ring));

// Plan positions and heights come from camera solves of five photographs: the
// CU aerial, the lawn, the Events Center, the west side and the west plaza.
// The surveyed office tower corners land within about 0.3 m in all five.
// Heights below are world heights on the scale of the Leeds solve.
//
// The east court really sits 1.5 to 5 m below the smoothed ground grid, and the
// west one is dug out by gradeEngineering. Raising the 1965 group by one metre keeps its lower windows and the
// west entrance above that ground. ITLL and the DLC meet the grid as measured.
const lift = 1;
const later = (y: number) => y - lift;
const foot = -21;

/**
 * The survey smooths over the sunken court on the west side, which buried the
 * lower windows and the stone base. The west photo puts its floor about 3 m
 * below the walk. Only corners of the 9 m by 3 m ground triangles move, so the
 * drawn ground and the walking height stay the same surface.
 */
export function gradeEngineering(base: Elevation): Elevation {
  const drop = (x: number, z: number) => {
    const y = base(x, z);
    if ((x === 603 || x === 612) && z >= 180 && z <= 219) return Math.min(0, (z < 195 ? -13 : -13.6) - y);
    if (x !== 594) return 0;
    // The bank along the stone base, back level at the west doors and the court walk.
    const t = Math.max(0, Math.min(1, (z - 171) / 9, (201 - z) / 9));
    return Math.min(0, -13.3 - y) * t * t * (3 - 2 * t);
  };
  return (x, z) => {
    const y = base(x, z);
    if (x <= 585 || x >= 621 || z <= 168 || z >= 222) return y;
    const a = Math.floor(x / 9) * 9,
      b = Math.floor(z / 3) * 3;
    const u = (x - a) / 9,
      v = (z - b) / 3;
    const far = u + v > 1;
    const corner = far ? drop(a + 9, b + 3) : drop(a, b);
    return (
      y +
      corner +
      (drop(a + 9, b) - corner) * (far ? 1 - v : u) +
      (drop(a, b + 3) - corner) * (far ? 1 - u : v)
    );
  };
}

/** Window tops in the office tower, 3.1 m a storey. */
const storeys = [6.4, 3.3, 0.2, -2.9, -6, -9.1];
const PANE = { width: 1.0, height: 1.95 };

type Shed = {
  x0: number;
  x1: number;
  /** The tall vertical wall, then the eave the tile falls to. */
  high: P2;
  low: P2;
  from: number;
};

/** Cast concrete with the narrow vertical boards and storey joints of the photos. */
function boardFormedTexture() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  let seed = 1965;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  ctx.fillStyle = "#b3aea5";
  ctx.fillRect(0, 0, size, size);
  const boards = 44;
  const w = size / boards;
  for (let i = 0; i < boards; i++) {
    for (const half of [0, 1]) {
      const tone = Math.round((rand() - 0.5) * 9);
      ctx.fillStyle = `rgb(${179 + tone},${174 + tone},${165 + tone})`;
      ctx.fillRect(i * w, (half * size) / 2, w, size / 2);
    }
    ctx.fillStyle = `rgba(74,70,64,${0.07 + rand() * 0.13})`;
    ctx.fillRect(i * w, 0, 2, size);
  }
  // Rain streaks run down from each storey joint.
  for (let i = 0; i < 230; i++) {
    const x = rand() * size;
    const top = rand() < 0.6 ? (rand() < 0.5 ? 0 : size / 2) : rand() * size;
    const length = 60 + rand() * 300;
    const streak = ctx.createLinearGradient(0, top, 0, top + length);
    const ink = rand() < 0.68 ? "72,66,58" : "226,221,211";
    streak.addColorStop(0, `rgba(${ink},${0.07 + rand() * 0.12})`);
    streak.addColorStop(1, `rgba(${ink},0)`);
    ctx.fillStyle = streak;
    ctx.fillRect(x, top, 3 + rand() * 13, length);
  }
  for (const y of [0, size / 2]) {
    ctx.fillStyle = "rgba(66,60,52,0.62)";
    ctx.fillRect(0, y, size, 3.4);
    ctx.fillStyle = "rgba(236,230,220,0.35)";
    ctx.fillRect(0, y + 3.4, size, 2);
  }
  return repeating(canvas);
}

/** Thin buff and pink Lyons courses, laid flat and uneven. */
function buffSandstoneTexture() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#7d6b58";
  ctx.fillRect(0, 0, size, size);
  const tones = ["#bfa68a", "#ae937a", "#cfb99c", "#a18674", "#c2a792", "#b69b78", "#d3c1a6", "#987d69", "#bb9f8f"];
  let seed = 1111;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let y = 0; y < size; ) {
    const h = size - y < 34 ? size - y : 14 + Math.floor(rand() * 20);
    const start = -Math.floor(rand() * 90);
    for (let x = start; x < size; ) {
      const w = 46 + Math.floor(rand() * 150);
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
      ctx.fillRect(x + 1.2, y + 1.2, w - 2.4, h - 2.4);
      ctx.fillStyle = "rgba(255,246,228,0.16)";
      ctx.fillRect(x + 1.2, y + 1.2, w - 2.4, 2.4);
      ctx.fillStyle = "rgba(70,50,34,0.2)";
      ctx.fillRect(x + 1.2, y + h - 4, w - 2.4, 2.6);
      x += w;
    }
    y += h;
  }
  return repeating(canvas);
}

function repeating(canvas: HTMLCanvasElement) {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** One texture repeat is two storeys, so the joints fall on floor lines. */
function projectConcrete(geometry: BufferGeometry) {
  const p = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  const uv: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const across = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
    const flat = Math.abs(n.getY(i)) > 0.65;
    uv.push((across ? p.getZ(i) : p.getX(i)) / 6.2, (flat ? p.getZ(i) : p.getY(i) + 6.8) / 6.2);
  }
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return geometry;
}

const outlineOf = (ring: Ring) => {
  const shape = new Shape();
  ring.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  return shape;
};

function mass(ring: Ring, y0: number, y1: number) {
  const geometry = new ExtrudeGeometry(outlineOf(ring), { bevelEnabled: false, depth: y1 - y0 })
    .rotateX(-Math.PI / 2)
    .translate(0, y0, 0)
    .toNonIndexed();
  return projectConcrete(geometry);
}

const rect = (x0: number, z0: number, x1: number, z1: number): Ring => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];

/** The cast surround of a window: two splayed cheeks, a sloping hood and a sill panel. */
function hoodGeometry() {
  const across = (points: P2[], a0: number, a1: number) =>
    extruded(points, a1 - a0)
      .rotateY(-Math.PI / 2)
      .translate(a1, 0, 0);
  const cheek: P2[] = [
    [0, 0.34],
    [0.44, 0.04],
    [0.44, -2.3],
    [0, -2.42],
  ];
  const half = PANE.width / 2;
  const pieces = [
    across(cheek, -half - 0.13, -half),
    across(cheek, half, half + 0.13),
    across(
      [
        [0, 0.34],
        [0.44, 0.04],
        [0.44, -0.07],
        [0, 0.14],
      ],
      -half,
      half,
    ),
    across(
      [
        [0, -1.93],
        [0.26, -1.93],
        [0.26, -2.4],
        [0, -2.4],
      ],
      -half,
      half,
    ),
  ];
  return projectConcrete(mergeGeometries(pieces));
}

const yaw: Record<Side, number> = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 };

export function createEngineering(elevationAt: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "engineering-center";
  group.position.y = lift;
  const ground: Elevation = (x, z) => elevationAt(x, z) - lift;
  const shared = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return (source as Mesh<BufferGeometry, MeshStandardMaterial>).material;
  };

  const boards = boardFormedTexture();
  const concrete = new MeshStandardMaterial({
    name: "eng-concrete",
    color: 0xffffff,
    map: boards,
    bumpMap: boards,
    bumpScale: 0.5,
    roughness: 0.94,
  });
  const courses = buffSandstoneTexture();
  const stone = new MeshStandardMaterial({
    name: "eng-sandstone",
    color: 0xffffff,
    map: courses,
    bumpMap: courses,
    bumpScale: 0.5,
    roughness: 0.94,
  });
  const tile = shared("terracotta-roofs").clone();
  tile.name = "eng-tile";
  tile.side = DoubleSide;
  tile.color.setRGB(0.86, 0.84, 0.74);
  const finish = (color: number, roughness: number, metalness = 0) =>
    new MeshStandardMaterial({ color, roughness, metalness });
  const glass = finish(0x20272b, 0.2, 0.35);
  const metal = finish(0x2b2724, 0.55, 0.3);
  const gutter = finish(0x33291f, 0.7, 0.15);
  const louver = finish(0x3b3630, 0.85);
  const slat = finish(0x6e6558, 0.8);
  const roofing = finish(0xbfb09c, 0.95);
  const gravel = finish(0xa8937c, 0.95);
  const duct = finish(0xb7babb, 0.5, 0.4);
  const skylight = finish(0xb9c1b8, 0.35, 0.1);
  const domeMat = finish(0xe6e2da, 0.44, 0.08);

  const { add, box, bar, onWall, opening, flush } = masonryKit(group, {
    glass,
    metal,
    trim: concrete,
    name: "engineering-parts",
  });

  // ---- Doors ----------------------------------------------------------------
  // Each surveyed entrance keeps its place on the wall of its own ring.
  const doors = parts.flatMap(({ ring, entrances }) =>
    entrances.map((entrance) => {
      let best = { away: Infinity, side: "S" as Side, plane: 0, at: 0, ground: 0 };
      const area = ring.reduce((sum, [x, z], i) => {
        const [xx, zz] = ring[(i + 1) % ring.length];
        return sum + x * zz - xx * z;
      }, 0);
      ring.forEach(([x, z], i) => {
        const [xx, zz] = ring[(i + 1) % ring.length];
        const dx = xx - x;
        const dz = zz - z;
        const length = Math.hypot(dx, dz);
        if (length < 0.4) return;
        const u = Math.max(0, Math.min(1, ((entrance.x - x) * dx + (entrance.z - z) * dz) / length ** 2));
        const px = x + dx * u;
        const pz = z + dz * u;
        const away = Math.hypot(entrance.x - px, entrance.z - pz);
        if (away >= best.away) return;
        const nx = Math.sign(area) * dz;
        const nz = -Math.sign(area) * dx;
        const side: Side = Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? "E" : "W") : nz > 0 ? "S" : "N";
        const eastWest = side === "E" || side === "W";
        best = { away, side, plane: eastWest ? px : pz, at: eastWest ? pz : px, ground: ground(px, pz) };
      });
      return best;
    }),
  );
  for (const door of doors) {
    // The wall drawn at the Discovery Learning door stands just proud of its ring.
    const wall = onWall(door.side, door.plane + (Math.abs(door.at - 765.48) < 0.1 ? 0.18 : 0));
    const y = door.ground;
    wall(metal, door.at - 1.32, door.at + 1.32, y - 0.4, y + 2.72, -0.2, 0.09);
    for (const s of [-0.62, 0.62]) {
      wall(glass, door.at + s - 0.5, door.at + s + 0.5, y + 0.16, y + 2.2, 0.1, 0.14);
      wall(slat, door.at + s * 0.32 - 0.03, door.at + s * 0.32 + 0.03, y + 0.75, y + 1.45, 0.14, 0.2);
    }
    wall(glass, door.at - 1.12, door.at + 1.12, y + 2.28, y + 2.6, 0.1, 0.14);
    wall(concrete, door.at - 1.6, door.at + 1.6, y - 0.5, y + 0.03, 0.09, 1);
  }
  const nearDoor = (side: Side, plane: number, at: number, bottom: number) =>
    doors.some(
      (door) =>
        door.side === side && Math.abs(door.plane - plane) < 1 && Math.abs(door.at - at) < 2.1 && bottom < door.ground + 2.9,
    );

  // ---- Parts ----------------------------------------------------------------
  const sheds: Shed[] = [];
  const copings: (() => void)[] = [];
  const flats: { ring: Ring; y: number }[] = [];
  const windows: (() => void)[] = [];
  const hoods: Matrix4[] = [];

  /** Roof quad with dark metal edges, like the flashing in every photo. */
  const tileRoof = (x0: number, x1: number, [z0, y0]: P2, [z1, y1]: P2, edges = [1, 1, 1, 1]) => {
    const slope = (y1 - y0) / (z1 - z0);
    const reach = 0.16 * Math.sign(z1 - z0);
    const line = (z: number) => y0 + slope * (z - z0) + 0.13;
    const [a, b] = [z0 - (edges[2] ? reach : 0), z1 + (edges[3] ? reach : 0)];
    const [w, e] = [x0 - (edges[0] ? 0.16 : 0), x1 + (edges[1] ? 0.16 : 0)];
    const quad: P3[] = [
      [w, line(a), a],
      [e, line(a), a],
      [e, line(b), b],
      [w, line(b), b],
    ];
    add(surface([quad], "tile"), tile, "eng-tile");
    const down = (p: P3): P3 => [p[0], p[1] - 0.08, p[2]];
    const [nw, ne, se, sw] = quad.map(down);
    if (edges[0]) bar(gutter, nw, sw, 0.13, 0.26);
    if (edges[1]) bar(gutter, ne, se, 0.13, 0.26);
    if (edges[2]) bar(gutter, nw, ne, 0.13, 0.3);
    if (edges[3]) bar(gutter, sw, se, 0.16, 0.24);
  };
  const shed = (part: Shed) => {
    const { x0, x1, high, low, from } = part;
    sheds.push(part);
    add(projectConcrete(lengthSection([[high[0], from], [low[0], from], low, high], x0, x1)), concrete, "eng-concrete");
    tileRoof(x0, x1, high, low);
  };

  /** Dark roof edge, left out wherever a shed wall rises flush with it. */
  const coping = (ring: Ring, y: number) =>
    copings.push(() =>
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length];
        const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
        if (Math.min(Math.abs(bx - ax), Math.abs(bz - az)) > 0.6) return bar(gutter, [ax, y + 0.06, az], [bx, y + 0.06, bz], 0.3, 0.22);
        const [p0, p1] = alongX ? [ax, bx].sort((m, n) => m - n) : [az, bz].sort((m, n) => m - n);
        const plane = alongX ? (az + bz) / 2 : (ax + bx) / 2;
        const gaps = sheds
          .filter((s) => Math.min(s.high[1], s.low[1]) > y - 0.5 && s.from < y + 0.3)
          .map((s) => ({ x: [s.x0, s.x1], z: [s.high[0], s.low[0]].sort((m, n) => m - n) }))
          .filter(({ x, z }) => {
            const [m, n] = alongX ? z : x;
            return plane > m - 0.3 && plane < n + 0.3;
          })
          .map(({ x, z }) => (alongX ? x : z))
          .sort((m, n) => m[0] - n[0]);
        let from = p0;
        for (const [m, n] of [...gaps, [p1, p1]]) {
          const to = Math.min(m, p1);
          if (to - from > 0.1)
            if (alongX) box(gutter, from, to, y - 0.05, y + 0.17, plane - 0.15, plane + 0.15);
            else box(gutter, plane - 0.15, plane + 0.15, y - 0.05, y + 0.17, from, to);
          from = Math.max(from, n);
        }
      }),
    );
  const flatBlock = (ring: Ring, y: number, cover = roofing) => {
    add(mass(ring, foot, y), concrete, "eng-concrete");
    const top = new ShapeGeometry(outlineOf(ring)).rotateX(-Math.PI / 2).translate(0, y + 0.1, 0);
    add(top.toNonIndexed(), cover, "eng-roofing").castShadow = false;
    flats.push({ ring, y });
    coping(ring, y);
  };
  /** True where a lower flat roof meets the wall part way up a window. */
  const buried = (x: number, z: number, bottom: number) =>
    flats.some(({ ring, y }) => {
      if (y < bottom) return false;
      let inside = false;
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length];
        if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az)) inside = !inside;
      });
      return inside;
    });

  const groundBy = (side: Side, plane: number, at: number) =>
    side === "E" || side === "W" ? ground(plane + (side === "E" ? 0.6 : -0.6), at) : ground(at, plane + (side === "S" ? 0.6 : -0.6));

  const hood = (side: Side, plane: number, at: number, top: number) => {
    if (top - 2.3 < groundBy(side, plane, at) || nearDoor(side, plane, at, top - 2.4)) return;
    const eastWest = side === "E" || side === "W";
    const front = plane + (side === "S" || side === "E" ? 0.6 : -0.6);
    // Wait for every roof to be known before placing the window.
    windows.push(() => {
      if (buried(eastWest ? front : at, eastWest ? at : front, top - 2.1)) return;
      hoods.push(
        new Matrix4().makeRotationY(yaw[side]).setPosition(eastWest ? plane : at, top, eastWest ? at : plane),
      );
      onWall(side, plane)(glass, at - PANE.width / 2, at + PANE.width / 2, top - PANE.height, top + 0.16, 0.02, 0.07);
    });
  };
  const stonePanel = (side: Side, plane: number, a0: number, a1: number, y0: number, y1: number) => {
    const low = Math.max(y0, Math.min(groundBy(side, plane, a0), groundBy(side, plane, a1)) - 0.6);
    if (y1 - low < 0.35 || a1 - a0 < 0.3) return;
    const out = side === "S" || side === "E" ? 1 : -1;
    const [d0, d1] = [plane - out * 0.1, plane + out * 0.045].sort((m, n) => m - n);
    const eastWest = side === "E" || side === "W";
    const ring = eastWest ? rect(d0, a0, d1, a1) : rect(a0, d0, a1, d1);
    const geometry = mass(ring, low, y1);
    projectFinish(geometry, "sandstone");
    add(geometry, stone, "eng-sandstone");
  };
  /** Sandstone infill between concrete bands, broken by groups of hooded windows. */
  const dress = (
    side: Side,
    plane: number,
    a0: number,
    a1: number,
    tops: number[],
    windows: number[],
    { edge = 0.42, drop = 2.2, stones = true }: { edge?: number; drop?: number; stones?: boolean } = {},
  ) => {
    const list = [...windows].sort((m, n) => m - n);
    for (const top of tops) {
      for (const at of list) hood(side, plane, at, top);
      if (!stones) continue;
      let from = a0 + edge;
      for (const at of [...list, Infinity]) {
        const to = Math.min(at - 0.78, a1 - edge);
        stonePanel(side, plane, from, to, top - drop, top + 0.36);
        from = at + 0.78;
      }
    }
  };
  const grille = (side: Side, plane: number, a0: number, a1: number, y0: number, y1: number, posts = 0) => {
    const wall = onWall(side, plane);
    wall(louver, a0, a1, y0, y1, -0.05, 0.05);
    const rows = Math.max(3, Math.round((y1 - y0) / 0.27));
    for (let i = 1; i < rows; i++) {
      const y = y0 + ((y1 - y0) * i) / rows;
      wall(slat, a0, a1, y - 0.03, y + 0.03, 0.05, 0.11);
    }
    for (let i = 0; i <= posts + 1; i++) {
      const a = a0 + ((a1 - a0) * i) / (posts + 1);
      wall(metal, a - 0.04, a + 0.04, y0, y1, 0.02, 0.13);
    }
  };
  const pane = (side: Side, plane: number, a0: number, a1: number, y0: number, y1: number, cols = 1, rows = 1) => {
    if (y1 - 0.5 < groundBy(side, plane, (a0 + a1) / 2)) return;
    opening(onWall(side, plane), (a0 + a1) / 2, y0, y1, a1 - a0, { frame: null, cols, rows });
  };

  // ---- Office tower ---------------------------------------------------------
  // Four square office blocks turn around the elevator core, each with its
  // own stair. The tall core falls to the north.
  const core = { x0: 638.1, x1: 650.7, z0: 147, z1: 159.6 };
  shed({ x0: core.x0, x1: core.x1, high: [core.z1, 25.7], low: [core.z0, 18.9], from: foot });
  for (const [a0, a1] of [
    [638.65, 644.1],
    [644.85, 650.25],
  ])
    grille("S", core.z1, a0, a1, 17.85, 20.25, 3);
  for (const x of [646.4, 647.55, 648.7]) onWall("S", core.z1)(louver, x - 0.17, x + 0.17, 22.9, 24.65, 0, 0.16);
  for (const z of [152.3, 154.3, 156.3, 158.2]) {
    onWall("W", core.x0)(louver, z - 0.5, z + 0.5, 17.6, 20.55, 0, 0.1);
    onWall("W", core.x0)(slat, z - 0.27, z + 0.27, 17.8, 20.4, 0.1, 0.34);
  }
  for (const z of [154.3, 155.3, 156.3]) onWall("E", core.x1)(louver, z - 0.17, z + 0.17, 16.95, 18.9, 0, 0.12);
  grille("S", core.z1, 646.5, 647.9, 12.1, 13.5);
  grille("E", core.x1, 147.9, 150.1, 11.35, 13.2);
  add(new CylinderGeometry(0.04, 0.07, 7.6, 6).translate(638.9, 29, 158.3), duct, "eng-mast");

  /** Dark glass under an office block, set back from its walls. */
  const base = -12.4;
  const plinth = (x0: number, z0: number, x1: number, z1: number, top: number, inset = 0.45) => {
    box(glass, x0 + inset, x1 - inset, foot, top + 0.05, z0 + inset, z1 - inset);
    for (const [x, z] of [
      [x0 + 0.24, z0 + 0.24],
      [x1 - 0.24, z0 + 0.24],
      [x1 - 0.24, z1 - 0.24],
      [x0 + 0.24, z1 - 0.24],
    ])
      box(concrete, x - 0.23, x + 0.23, foot, top + 0.05, z - 0.23, z + 0.23);
  };
  const pattern = (a0: number, a1: number) => {
    const mid = (a0 + a1) / 2;
    return [a0 + 1.35, mid - 0.78, mid + 0.78, a1 - 1.35];
  };
  const upper = storeys;
  const lower = storeys.slice(1).map((y) => y + 0.15);

  // West block and its stair, whose tall stack of windows faces the plaza.
  shed({ x0: 625.5, x1: 638.05, high: [153.4, 13.6], low: [141.8, 7.4], from: base });
  plinth(625.5, 141.8, 638.05, 153.4, base);
  dress("S", 153.4, 625.5, 637.5, upper, pattern(625.5, 637.5));
  dress("N", 141.8, 625.5, 638.05, upper, pattern(625.5, 638.05));
  dress("W", 625.5, 149.85, 153.4, upper, []);
  dress("W", 625.5, 141.8, 146.9, upper, []);
  for (const [x0, x1] of [
    [627.4, 630.4],
    [633.6, 636.6],
  ])
    pane("S", 153.4, x0, x1, 8.85, 10.85, 2);
  shed({ x0: 619.5, x1: 625.45, high: [146.9, 11.95], low: [149.8, 10.45], from: foot });
  for (let i = 0; i < 7; i++) pane("W", 619.5, 147.45, 149.25, 6.75 - 3.05 * i, 8.5 - 3.05 * i);

  // South block. The tile is cut open over a small roof court.
  const south = { high: [159.65, 10.85] as P2, low: [172.25, 5] as P2 };
  const southY = (z: number) => 10.85 - ((z - 159.65) * 5.85) / 12.6;
  const court = { x0: 636.4, x1: 642.1, z0: 166.1, z1: 170.1, floor: 4 };
  const strip = (x0: number, x1: number, points: P2[]) =>
    add(projectConcrete(lengthSection(points, x0, x1)), concrete, "eng-concrete");
  const whole: P2[] = [[south.high[0], base], [south.low[0], base], south.low, south.high];
  strip(632.8, court.x0, whole);
  strip(court.x1, 644.3, whole);
  strip(court.x0, court.x1, [
    [south.high[0], base],
    [south.low[0], base],
    south.low,
    [court.z1, southY(court.z1)],
    [court.z1, court.floor],
    [court.z0, court.floor],
    [court.z0, southY(court.z0)],
    south.high,
  ]);
  tileRoof(632.8, court.x0, south.high, south.low, [1, 0, 1, 1]);
  tileRoof(court.x1, 644.3, south.high, south.low, [0, 1, 1, 1]);
  tileRoof(court.x0, court.x1, south.high, [court.z0, southY(court.z0)], [0, 0, 1, 0]);
  tileRoof(court.x0, court.x1, [court.z1, southY(court.z1)], south.low, [0, 0, 0, 1]);
  plinth(632.8, 159.65, 644.3, 172.25, base, 0.3);
  dress("E", 644.3, 159.65, 172.25, lower, pattern(159.65, 172.25));
  dress("W", 632.8, 159.65, 172.25, lower, pattern(159.65, 172.25));
  dress("S", 172.25, 632.8, 638.1, lower, [634.15]);
  dress("S", 172.25, 641.2, 644.3, lower, []);
  shed({ x0: 638.1, x1: 641.2, high: [172.2, 5.02], low: [178, 2], from: foot });
  for (let i = 0; i < 4; i++) pane("S", 178, 638.75, 640.55, -2.05 - 3.05 * i, -0.3 - 3.05 * i);

  // East block, a lower laboratory shed that falls the other way, and a stair.
  shed({ x0: 650.75, x1: 662.5, high: [152.95, 11], low: [165.55, 5.1], from: base });
  plinth(650.75, 152.95, 662.5, 165.55, base);
  dress("S", 165.55, 650.75, 662.5, lower, pattern(650.75, 662.5));
  dress("W", 650.75, 159.7, 165.55, lower, [162.6]);
  dress("N", 152.95, 655.4, 662.5, upper, [658.95]);
  shed({ x0: 662.55, x1: 674.85, high: [165.55, 2.35], low: [152.95, -4.2], from: foot });
  for (const [x0, x1] of [
    [664.2, 666.6],
    [670.3, 672.7],
  ])
    pane("S", 165.55, x0, x1, -3.05, -1.2, 2);
  dress("S", 165.55, 662.55, 674.85, [-5, -8.1], [664.1, 667.9, 669.5, 673.4]);
  dress("E", 674.85, 162, 165.55, [-2.9, -6], []);
  shed({ x0: 674.9, x1: 680.9, high: [158.8, 0.45], low: [161.9, -1.1], from: foot });
  for (let i = 0; i < 3; i++) pane("E", 680.9, 159.45, 161.25, -4.8 - 3.1 * i, -2.9 - 3.1 * i);

  // North block. Its stair face is hidden in every photo and copies the south one.
  shed({ x0: 643.8, x1: 655.3, high: [147.3, 13.85], low: [134.5, 7.4], from: base });
  plinth(643.8, 134.5, 655.3, 147.3, base);
  dress("E", 655.3, 134.5, 147.3, upper, pattern(134.5, 147.3));
  dress("W", 643.8, 134.5, 147.3, upper, pattern(134.5, 141.8 + 5.5));
  dress("N", 134.5, 650.25, 655.3, upper, [653.9]);
  dress("N", 134.5, 643.8, 647.3, upper, []);
  shed({ x0: 647.3, x1: 650.2, high: [134.45, 7.35], low: [128.5, 4.25], from: foot });
  for (let i = 0; i < 5; i++) pane("N", 128.5, 647.85, 649.65, 0.2 - 3.05 * i, 1.95 - 3.05 * i);

  // ---- Classroom Wing and the west entrance ---------------------------------
  const deck = -7.4;
  // The lecture hall stands on piers over the west doors. Its soffit is 1 m
  // higher than measured because the ground grid is higher there.
  const soffit = -9.15;
  shed({ x0: 607.3, x1: 619.75, high: [161.9, 0.95], low: [173.7, -5], from: soffit });
  add(mass(rect(608.05, 162.7, 619, 177.8), foot, soffit - 0.02), glass, "eng-lobby");
  for (const z of [162.2, 169.6, 173.4]) {
    box(concrete, 607.32, 607.86, foot, soffit, z - 0.27, z + 0.27);
    box(concrete, 619.2, 619.73, foot, soffit, z - 0.27, z + 0.27);
  }
  for (const x of [611.4, 615.6]) box(concrete, x - 0.27, x + 0.27, foot, soffit, 161.93, 162.46);
  // The survey outline runs on to a low planter wall north of the hall.
  box(concrete, 607.35, 619.7, foot, Math.max(ground(607, 159.4), ground(613, 159.4)) + 0.75, 159.55, 159.95);
  box(concrete, 607.35, 607.75, foot, ground(607, 159.4) + 0.75, 159.95, 161.9);
  for (let z = 163.3; z < 177.5; z += 1.5) {
    if (Math.abs(z - 165.93) < 1.4) continue;
    box(metal, 607.96, 608.06, foot, soffit, z - 0.04, z + 0.04);
  }
  const plaque = new Mesh(
    new BoxGeometry(1.75, 0.36, 0.05),
    lettering("College of Engineering", "#f1e6dc", "#97382c", 1024, 40, 54),
  );
  plaque.rotation.y = yaw.W;
  plaque.position.set(607.24, soffit + 0.42, 165.93);
  group.add(plaque);
  // Glazed link between the hall and the next shed.
  flatBlock(rect(608.2, 173.7, 619.75, 178), -5.95, gravel);
  pane("W", 608.2, 173.85, 177.85, -10.9, -7, 4);

  flatBlock(
    [
      [597.9, 178],
      [638.05, 178],
      [638.05, 237.1],
      [626.15, 237.1],
      [626.15, 217.9],
      [610.4, 217.9],
      [610.4, 196.7],
      [597.9, 196.7],
    ],
    deck,
    gravel,
  );
  shed({ x0: 597.9, x1: 610.3, high: [178, 0.05], low: [190, -6.3], from: deck });
  pane("W", 597.9, 190.5, 196.25, -11.75, -8.65, 5);
  stonePanel("W", 597.9, 178.2, 196.4, foot, -12.35);
  shed({ x0: 610.4, x1: 620, high: [217.9, 2.75], low: [205.25, -3.75], from: deck });
  dress("W", 610.4, 196.7, 217.9, [-8.7, -11.8], [198.2, 199.72, 201.24, 202.76, 204.28, 206, 207.6, 209.2, 210.8, 212.4, 214, 215.6], {
    stones: false,
  });
  dress("E", 638.05, 178.2, 208, [-8.75, -11.85], [181, 182.55, 187.4, 188.95, 194, 195.55, 201, 202.55]);
  // The dish that shows over the west roofs.
  {
    const dish = new Mesh(new SphereGeometry(2.6, 20, 6, 0, Math.PI * 2, 0, 0.75), domeMat.clone());
    (dish.material as MeshStandardMaterial).side = DoubleSide;
    dish.scale.y = 0.7;
    dish.rotation.set(-2.05, 0, 0.35);
    dish.position.set(620.6, deck + 2.6, 188.4);
    dish.castShadow = true;
    dish.name = "eng-dish";
    group.add(dish);
    box(duct, 620.1, 620.7, deck, deck + 2, 186.6, 187.2);
  }

  // Computer Science. No photo shows its street walls, so they are a plain guess.
  const cs = parts.find((site) => site.id === 205668775)!.ring;
  flatBlock(cs, -2.6);
  dress("W", 598.15, 218, 245.6, [-4.7, -7.9], [222.4, 223.95, 230.2, 231.75, 233.3, 239.6, 241.15]);
  dress("N", 217.9, 598.2, 607.4, [-4.7, -7.9, -11.1], [602, 603.6]);
  box(gutter, 626.1, 626.24, -4.4, -2.65, 218, 237);

  // ---- South sheds and the Chemical Wing ------------------------------------
  const chem = -7.8;
  flatBlock(
    [
      [638.05, 217.65],
      [699.3, 217.65],
      [699.3, 254.4],
      [653.3, 254.4],
      [638.05, 237.2],
    ],
    chem,
  );
  shed({ x0: 643.4, x1: 653.35, high: [243, 8.3], low: [230.8, 1.95], from: chem });
  shed({ x0: 664.55, x1: 676.85, high: [255.35, 2.15], low: [242.9, -4.3], from: chem });
  shed({ x0: 680.3, x1: 686.75, high: [254.35, 1.3], low: [247.8, -2.2], from: chem });
  shed({ x0: 680.4, x1: 687, high: [217.65, 0.3], low: [223.85, -2.7], from: chem });
  shed({ x0: 687.05, x1: 693.5, high: [217.6, -1.3], low: [208.7, -5.9], from: -9.7 });
  // The largest shed crosses to the courtyard, with paired hoods along its foot.
  shed({ x0: 638.2, x1: 674.85, high: [208.15, 2.75], low: [217.6, -2.25], from: foot });
  for (const at of [640.2, 641.75, 646.4, 647.95, 652.4, 653.95, 658.4, 659.95]) hood("S", 217.6, at, -5.35);
  dress("N", 208.15, 638.2, 665.2, [-5.4, -8.5, -11.6], [642.5, 644.05, 650.5, 652.05, 658.5, 660.05]);
  grille("S", 255.35, 665, 667.2, -6.8, -5.1);
  grille("S", 255.35, 673.2, 675.6, -6.6, -4.9);
  grille("E", 676.85, 252.9, 254.3, -6.9, -2.3);
  grille("E", 686.75, 249.9, 252.1, -7.7, -2.8);
  grille("S", 217.6, 688.9, 691.7, -7.7, -6);
  dress("S", 254.4, 653.3, 699.3, [-8.9], [662.6, 664.1, 665.6, 667.12, 668.64, 670.16, 678.1, 681, 682.52, 684.04, 685.56, 688.4, 689.92, 696.4]);
  dress("E", 699.3, 242.3, 254.4, [-8.9], [247.8, 249.32]);
  // The service yard hides this wall in the lawn photo. Two pairs show from the air.
  for (const at of [223, 224.55, 230, 231.55]) hood("E", 699.3, at, -8.9);
  stonePanel("E", 699.3, 242.8, 253.9, -14.6, -12.3);
  // Exhaust stacks and the long duct that crosses the roof.
  for (const x of [661.6, 668.9, 675.1, 681.3]) {
    box(duct, x - 1.3, x + 1.3, chem, chem + 1.9, 235, 237.6);
    box(duct, x + 1.6, x + 4.2, chem, chem + 2.6, 232, 234.4);
    add(new CylinderGeometry(0.42, 0.42, 3.9, 10).translate(x, chem + 3.8, 236.3), roofing, "eng-stack");
  }
  box(duct, 649, 691, chem + 0.4, chem + 1.7, 226.2, 227.6);
  box(duct, 689.6, 691, chem + 0.4, chem + 1.5, 227.6, 247);

  // ---- Stores and the service yard ------------------------------------------
  const yard = -9.7;
  flatBlock(
    [
      [674.9, 208.1],
      [714.4, 208.1],
      [714.4, 223.8],
      [711.5, 223.8],
      [711.5, 217.9],
      [708.2, 217.9],
      [708.2, 242.3],
      [699.35, 242.3],
      [699.35, 217.6],
      [674.9, 217.6],
    ],
    yard,
    gravel,
  );
  shed({ x0: 702, x1: 708.2, high: [242.3, -6.1], low: [234.8, -9.6], from: yard });
  shed({ x0: 711.6, x1: 714.95, high: [217.6, -5.55], low: [223.75, -8.5], from: yard });
  grille("E", 708.2, 236.6, 239.4, -10.9, -8.7);
  dress("S", 242.3, 699.35, 708.2, [-11.5], [], { drop: 3.4 });
  dress("E", 708.2, 218.2, 234.6, [-11], [], { drop: 3.4 });
  for (const [x0, x1, z0, z1] of [
    [694.3, 700.4, 208.9, 213],
    [702.2, 709, 209, 213.6],
  ])
    add(
      lengthSection(
        [
          [z0, yard],
          [z1, yard],
          [z1, yard + 0.5],
          [(z0 + z1) / 2, yard + 1.9],
          [z0, yard + 0.5],
        ],
        x0,
        x1,
      ),
      skylight,
      "eng-skylight",
    );

  // ---- Civil and Administration ---------------------------------------------
  const civil = -8.7;
  flatBlock(
    [
      [665.35, 165.65],
      [683.5, 165.65],
      [683.5, 171.4],
      [732.6, 171.4],
      [732.6, 218.7],
      [720.2, 218.7],
      [720.2, 208.05],
      [665.35, 208.05],
    ],
    civil,
  );
  const apron: Ring = [
    [732.6, 218.75],
    ...parts.find((site) => site.id === 205668773)!.ring.slice(0, 8),
    [720.2, 218.75],
  ];
  flatBlock(apron, -11, gravel);
  shed({ x0: 666.4, x1: 690.3, high: [189.6, -0.15], low: [202.3, -6.25], from: civil });
  shed({ x0: 718.75, x1: 731.1, high: [200.9, 0.1], low: [188.1, -6.8], from: civil });
  shed({ x0: 718.1, x1: 721.4, high: [206.85, -6], low: [212.9, -8.55], from: civil });
  shed({ x0: 707, x1: 720.05, high: [170.35, -4.15], low: [161.6, -8.4], from: civil });
  flatBlock(rect(673.1, 172.2, 685.2, 184.4), -5.5, gravel);
  dress("E", 685.2, 172.2, 184.4, [-6.35], [], { drop: 1.7 });
  grille("S", 200.9, 719.3, 723.1, civil + 0.05, -7.4);
  grille("S", 200.9, 726.6, 730.4, civil + 0.05, -7.2);
  grille("S", 170.35, 708.2, 711.6, -7.4, -5.1, 1);
  grille("E", 690.3, 194, 196, -6.4, -3.9);
  dress("E", 732.6, 187.1, 218.7, [-9.6], [202.7, 204.22, 205.74, 207.26, 212.9, 214.42]);
  pane("E", 732.6, 185.2, 187.4, -12.7, -9.6, 2);
  stonePanel("E", 732.6, 201, 218.3, foot, -12.4);
  dress("W", 665.35, 171.8, 207.8, [-9.6, -12.7], [176, 177.55, 184, 185.55, 192, 193.55, 200, 201.55]);
  box(duct, 698.5, 703.8, civil, civil + 1.9, 200.4, 204);
  box(skylight, 722.4, 729.6, civil, civil + 0.45, 211.3, 215.8);

  // The office end of Administration is a storey lower beside the tower.
  flatBlock(
    [
      [674.95, 147.65],
      [690, 147.65],
      [690, 171.35],
      [683.55, 171.35],
      [683.55, 165.6],
      [674.95, 165.6],
    ],
    -10.7,
    gravel,
  );
  flatBlock(rect(690.05, 147.65, 720.6, 171.35), civil);
  dress("E", 720.6, 147.8, 171.2, [-9.6, -12.7], [151, 152.55, 158.3, 159.85, 166, 167.55]);

  // ---- Electrical, towers and the north wings -------------------------------
  const electric = -6.5;
  flatBlock(rect(671.5, 110.45, 738.8, 147.6), electric);
  shed({ x0: 671.55, x1: 690.2, high: [135, 1.7], low: [122, -5], from: electric });
  pane("S", 135, 672.6, 675.2, -1.4, 0.3, 2);
  pane("S", 135, 678.3, 681, -1.4, 0.3, 2);
  // A glazed roof room beside the shed.
  flatBlock(rect(691.7, 125.4, 698.6, 135.8), -3.5, gravel);
  for (const z of [126.8, 131.2]) pane("E", 698.6, z, z + 3.8, -5.6, -4.3, 4);
  for (const x of [692.4, 694.6, 696.8, 699, 701.2, 703.4, 705.6, 707.8, 710, 712.2]) hood("S", 147.6, x, -7.1);
  dress("S", 147.6, 720.7, 738.8, [-7.7, -11.5], [723.1, 724.65, 735.6, 737.15]);
  dress("E", 738.8, 110.4, 131.8, [-8.1, -11.6], [121.6, 123.15]);
  dress("N", 110.45, 696.2, 738.8, [-8.1, -11.6], [702, 703.55, 712.5, 714.05, 723, 724.55, 733.4, 734.95]);
  box(roofing, 717.5, 722.6, electric, electric + 2.6, 124, 128);
  box(duct, 706.4, 709.2, electric, electric + 1.4, 131, 133.8);

  shed({ x0: 647.4, x1: 680.9, high: [101.05, -0.1], low: [110.4, -4.75], from: foot });
  dress("S", 110.4, 647.4, 671.4, [-6.2, -9.3], [651, 652.55, 657.8, 659.35, 664.6, 666.15]);
  dress("E", 680.9, 101.2, 110.3, [-6.2], [], { drop: 1.6 });

  // Mechanical and Aerospace. The aerial shows their roofs and sheds. Their
  // walls repeat the stone and hood pattern of the south wings as a guess.
  flatBlock(
    [
      [598.4, 101],
      [647.3, 101],
      [647.3, 132.2],
      [598.4, 132.2],
    ],
    deck,
    gravel,
  );
  shed({ x0: 610.6, x1: 622.9, high: [105.6, 1.8], low: [116.2, -3.2], from: deck });
  const wingWindows = [-8.75, -11.85];
  dress("W", 598.4, 101, 132.2, wingWindows, [105.4, 106.95, 114, 115.55, 117.1, 124.8, 126.35]);
  dress("S", 132.2, 598.4, 647.2, wingWindows, [603, 604.55, 611.4, 612.95, 614.5, 622, 623.55, 631.6, 633.15]);
  dress("N", 101, 598.4, 622.6, wingWindows, [603, 604.55, 612, 613.55, 615.1]);
  dress("E", 647.3, 110.6, 128, wingWindows, [114, 115.55, 121.4, 122.95]);
  // Real grade falls away north-east, so this roof is 3 m higher than measured.
  const aero = -9.3;
  flatBlock(rect(622.7, 76.35, 696.1, 101), aero, gravel);
  shed({ x0: 640, x1: 652.4, high: [98.2, 0.5], low: [86, -5.9], from: aero });
  shed({ x0: 689.7, x1: 695.95, high: [91, -5], low: [97.1, -8], from: aero });
  dress("N", 76.35, 622.7, 696.1, [-10.7], [627, 628.55, 630.1, 640, 641.55, 652, 653.55, 655.1, 666, 667.55, 678, 679.55, 681.1, 690.4, 691.95]);
  dress("W", 622.7, 76.35, 100.8, [-10.7], [82, 83.55, 92, 93.55]);
  dress("E", 696.1, 76.35, 101, [-10.7], [81, 82.55, 93.6, 95.15]);

  // ---- ITLL -----------------------------------------------------------------
  const labs = later(-7);
  flatBlock(rect(763.5, 183.1, 790.9, 214.4 - 1.5), labs, gravel);
  // Deep concrete grid across the south front, in the plane of the survey wall.
  flatBlock(rect(782.6, 212.95, 790.9, 214.4), labs, gravel);
  const grid = { x0: 762.6, x1: 782.5, z0: 212.9, z1: 214.4, cols: 6, rows: 4, bottom: later(-15.6) };
  for (let i = 0; i <= grid.cols; i++) {
    const x = grid.x0 + 0.16 + ((grid.x1 - grid.x0 - 0.32) * i) / grid.cols;
    box(concrete, x - 0.16, x + 0.16, foot, labs, grid.z0, grid.z1);
  }
  for (let i = 1; i <= grid.rows; i++) {
    const y = grid.bottom + ((labs - grid.bottom) * i) / grid.rows;
    box(concrete, grid.x0 + 0.05, grid.x1 - 0.05, y - 0.3, y + 0.02, grid.z0 + 0.02, grid.z1 - 0.02);
  }
  for (let i = 0; i < grid.cols; i++) {
    const x = grid.x0 + ((grid.x1 - grid.x0) * (i + 0.5)) / grid.cols;
    for (let row = 0; row < grid.rows; row++) {
      const y = grid.bottom + ((labs - grid.bottom) * row) / grid.rows;
      if (x < 763.6 || (i === grid.cols - 1 && row === 0)) continue;
      pane("S", 212.9, Math.max(763.6, x - 1.4), x + 1.4, y + 0.25, y + 1.75, 2);
    }
  }
  const saw: [number, number][] = [
    [207.85, 201.65],
    [198.85, 192.6],
    [189.8, 183.5],
  ];
  for (const [z0, z1] of saw)
    shed({ x0: 769.4, x1: 781.9, high: [z1, later(0.15)], low: [z0, later(-3)], from: labs });
  for (const [z0, z1] of [
    [198.9, 201.6],
    [189.85, 192.55],
  ])
    box(concrete, 769.7, 781.6, labs, later(-4.5), z0, z1);
  dress(
    "E",
    790.9,
    183.1,
    214.4,
    [later(-8.65)],
    [184, 185.6, 187.2, 188.8, 190.4, 194.6, 196.15, 200.4, 201.95, 203.5, 205.05, 206.6],
  );
  dress("E", 790.9, 183.1, 214.4, [later(-12.4)], [184.2, 188, 189.6, 200.5, 202.1, 207.2], { drop: 3.4 });
  dress("N", 183.1, 781.1, 790.9, [later(-8.65), later(-12.4)], [785.2, 786.75]);
  dress("W", 763.5, 184, 212.4, [later(-8.65), later(-12.4)], [189, 190.55, 198, 199.55, 207, 208.55]);

  // Glazed arm from ITLL to the Civil Wing.
  const arm = later(-8);
  flatBlock(rect(732.65, 176.95, 780.7, 183.05), arm, gravel);
  for (let x = 733.4; x < 780; x += 5.35) {
    const to = Math.min(x + 4.7, 780.3);
    if (to < 763.4) {
      pane("S", 183.05, x, to, later(-11.6), later(-9.1), 3);
      pane("S", 183.05, x, to, later(-15.2), later(-12.4), 3);
    }
    if (to < 774.6) {
      pane("N", 176.95, x, to, later(-11.6), later(-9.1), 3);
      pane("N", 176.95, x, to, later(-15.2), later(-12.4), 3);
    }
  }

  // ---- Gallogly Discovery Learning Center -----------------------------------
  // The aerial shows its south front and flat roofs. The other walls are guesses.
  const learning = later(-3);
  flatBlock(rect(738.85, 131.9, 757, 138.4), later(-6.4), gravel);
  for (const [y0, y1] of [
    [-9.3, -7.5],
    [-13.4, -10.8],
  ])
    for (const x of [743.4, 746.9, 750.4]) pane("S", 138.4, x, x + 3, later(y0), later(y1), 2);
  dress("N", 131.9, 738.85, 757, [later(-8), later(-11.6)], [743.8, 745.35, 751, 752.55]);
  stonePanel("S", 138.4, 739.2, 743, foot, later(-7.1));
  flatBlock(
    [
      [757.05, 118.2],
      [762.9, 118.2],
      [762.9, 105.2],
      [757, 105.2],
      [757, 97.95],
      [790.9, 97.95],
      [790.9, 105],
      [784.2, 105],
      [784.2, 118.2],
      [791, 118.2],
      [791, 132],
      [781, 132],
      [781, 141.7],
      [757.05, 141.7],
    ],
    learning,
    gravel,
  );
  const learningRows = [later(-4.6), later(-8.3), later(-12)];
  for (const [y0, y1] of [
    [-8.2, -6.2],
    [-5.9, -4.1],
  ])
    for (let i = 0; i < 7; i++) pane("S", 141.7, 758.2 + i * 3.25, 761 + i * 3.25, later(y0), later(y1), 2);
  for (let i = 0; i <= 7; i++) {
    const x = 757.9 + i * 3.25;
    box(concrete, x - 0.2, x + 0.2, later(-8.6), later(-3.5), 141.6, 142.95);
  }
  for (const y of [-8.6, -6.15, -3.9]) box(concrete, 757.72, 780.83, later(y), later(y + 0.36), 141.62, 142.93);
  for (const x of [758.4, 770.8, 774.2]) pane("S", 141.7, x, x + 2.8, later(-14.6), later(-10), 2, 2);
  dress("E", 791, 118.2, 132, learningRows, [123.2, 124.75, 126.3]);
  dress("E", 790.9, 97.95, 105, learningRows, [101.5]);
  dress("N", 97.95, 757, 790.9, learningRows, [762, 763.55, 770, 771.55, 773.1, 774.65, 782, 783.55]);
  dress("W", 757.05, 118.2, 131.8, learningRows, [122, 123.55, 127, 128.55]);
  dress("W", 757, 97.95, 105.2, learningRows, [101.6]);
  dress("S", 132, 781, 791, learningRows, [785.2, 786.75]);
  // CU describes a rooftop observatory. Its place on the roof is a guess.
  add(new CylinderGeometry(2.15, 2.25, 1.35, 20).translate(786.2, learning + 0.75, 124.8), concrete, "dlc-dome-drum");
  add(new SphereGeometry(2.25, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(786.2, learning + 1.4, 124.8), domeMat, "dlc-dome");

  // Enclosed bridge over the Regent walk. Its underside is 1.4 m higher than
  // measured so the path below stays comfortable on the sim ground.
  const bridge = parts.find((site) => site.id === engineeringBridge)!.ring;
  const clear = Math.max(...bridge.map(([x, z]) => ground(x, z))) + 3.4;
  const span: Ring = [
    [774.75, 141.75],
    [780.8, 141.75],
    [780.8, 152.4],
    [784.2, 152.4],
    [784.2, 164.9],
    [780.8, 164.9],
    [780.8, 176.9],
    [774.75, 176.9],
  ];
  const over = clear + 4.4;
  add(mass(span, clear, over), concrete, "itll-connector");
  add(new ShapeGeometry(outlineOf(span)).rotateX(-Math.PI / 2).translate(0, over + 0.1, 0).toNonIndexed(), gravel, "eng-roofing");
  coping(span, over);
  const glazed = (side: Side, plane: number, a0: number, a1: number) =>
    opening(onWall(side, plane), (a0 + a1) / 2, clear + 1.15, over - 1, a1 - a0, { frame: null, cols: 4, rows: 2 });
  for (const [a0, a1] of [
    [142.6, 146.8],
    [147.4, 151.6],
    [165.7, 170.2],
    [170.8, 175.9],
  ])
    glazed("E", 780.8, a0, a1);
  for (let z = 142.6; z < 175; z += 5.65) glazed("W", 774.75, z, z + 5);
  glazed("E", 784.2, 153.2, 156.6);
  for (const at of [158.6, 160.1]) hood("E", 784.2, at, over - 0.95);
  for (const z of [143.5, 152.8, 164.5, 175.2])
    for (const x of [775.15, 780.4]) box(concrete, x - 0.28, x + 0.28, foot, clear, z - 0.28, z + 0.28);

  copings.forEach((draw) => draw());
  windows.forEach((draw) => draw());
  const surrounds = new InstancedMesh(hoodGeometry(), concrete, hoods.length);
  surrounds.name = "engineering-hoods";
  hoods.forEach((matrix, i) => surrounds.setMatrixAt(i, matrix));
  surrounds.castShadow = surrounds.receiveShadow = true;
  surrounds.computeBoundingSphere();
  group.add(surrounds);
  flush();
  return { group, rings: engineeringRings };
}
