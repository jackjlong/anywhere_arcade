import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import surfaces from "../data/processed/boulder/districts/surfaces.json" with { type: "json" };
import heights from "../data/processed/boulder/districts/heights.json" with { type: "json" };
import type { TreeInstance } from "./worlds/boulder/main-campus/landscape/types.ts";

export { sites, surfaces };

// The original 3 m lattice remains over Main Campus. The outer mesh advances
// nine metres per vertex. These endpoints align both grids at their seams.
export const extent = { left: -576, top: -1170, right: 2781, bottom: 1818 };
export const width = extent.right - extent.left,
  depth = extent.bottom - extent.top;
export const works = [
  [
    [378, 254],
    [474, 254],
    [474, 343],
    [378, 343],
  ],
  [
    [676, 273],
    [792, 273],
    [792, 343],
    [768, 387],
    [715, 434],
    [676, 410],
  ],
];
export const ringOf = (ring: number[][]) => ring.map(([x, z]) => ({ x, z }));
// The level-one connector between ITLL and the Discovery Learning
// Center spans Regent's west walkway. OSM way 242655942 continues below.
export const engineeringBridge = 706728928;
export const districtWalls = [
  ...sites.filter((b) => b.id !== engineeringBridge).map((b) => b.ring),
  ...works,
].map(ringOf);
// Short independent rail sections leave the bridge heads open.
export const rails: number[][][] = [];
for (const { id, line } of surfaces.streets) {
  if (![896855306, 665208361, 663976513].includes(id)) continue;
  for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i - 1],
      [a, b] = line[i],
      dx = a - x,
      dz = b - z,
      length = Math.hypot(dx, dz);
    for (const side of [-1, 1]) {
      const at = (u: number, r: number) => [
        x + dx * u + (side * r * dz) / length,
        z + dz * u - (side * r * dx) / length,
      ];
      rails.push([at(0, 1.85), at(1, 1.85), at(1, 1.99), at(0, 1.99)]);
    }
  }
}
export const banks = surfaces.water.map(ringOf);

// Decimetres relative to the original USGS datum. Blend out the fitted
// campus grades over the surrounding blocks without disturbing the quad.
export function outerGrade(x: number, z: number, inner: number) {
  const t = Math.max(0, Math.min(1, Math.max(-375 - x, x - 542, -259 - z, z - 465) / 90));
  if (!t) return inner;
  const u = Math.max(0, Math.min(heights[0].length - 1.001, (x + 576) / 24));
  const v = Math.max(0, Math.min(heights.length - 1.001, (z + 1176) / 24));
  const i = Math.floor(u),
    j = Math.floor(v);
  const row = (k: number) => heights[k][i] * (1 - u + i) + heights[k][i + 1] * (u - i);
  const y = (row(j) * (1 - v + j) + row(j + 1) * (v - j)) * 0.1;
  return inner + (y - inner) * t * t * (3 - 2 * t);
}

export function paintDistricts(ctx: CanvasRenderingContext2D) {
  const trace = (line: number[][]) => {
    ctx.beginPath();
    for (const [x, z] of line) ctx.lineTo(x, z);
  };
  for (const [color, areas] of [
    ["#ff42ff", surfaces.parking],
    ["#0030ff", surfaces.fields],
    ["#ff00aa", surfaces.water],
  ] as const) {
    ctx.fillStyle = color;
    for (const ring of areas) {
      trace(ring);
      ctx.fill();
    }
  }
  ctx.lineCap = ctx.lineJoin = "round";
  for (const kind of ["road", "path", "crossing"]) {
    ctx.strokeStyle = kind === "road" ? "#ff38ff" : "#ffbaff";
    ctx.setLineDash(kind === "crossing" ? [0.7, 0.65] : []);
    for (const s of surfaces.streets)
      if (s.kind === kind) {
        ctx.lineWidth = kind === "crossing" ? Math.max(3, s.width) : s.width;
        trace(s.line);
        ctx.stroke();
      }
  }
  ctx.setLineDash([]);
  ctx.fillStyle = "#ff79ff";
  for (const ring of works) {
    trace(ring);
    ctx.fill();
  }
}

// Sample lawn pixels after painting walks, building buffers and water.
// This keeps planting deterministic without testing each tree against
// thousands of outlines at startup.
export function districtTrees(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = "#ff00ff";
  ctx.lineWidth = 7;
  for (const { ring } of sites) {
    ctx.beginPath();
    for (const [x, z] of ring) ctx.lineTo(x, z);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  const pixels = ctx.getImageData(0, 0, width, depth).data;
  ctx.restore();
  let seed = 213;
  const random = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;
  const trees: TreeInstance[] = [];
  for (let a = 0; a < width; a += 19)
    for (let b = 0; b < depth; b += 19) {
      const i = a + 4 + Math.floor(random() * 11),
        j = b + 4 + Math.floor(random() * 11);
      const x = i + extent.left,
        z = j + extent.top;
      if (i >= width - 2 || j >= depth - 2 || (x > -410 && x < 576 && z > -307 && z < 486)) continue;
      if (x > 2150 && z > 200 && random() < 0.7) continue;
      if (
        [0, -1, 1, -width, width].some(
          (d) => pixels[4 * (j * width + i + d)] !== 0 || pixels[4 * (j * width + i + d) + 1] !== 0,
        )
      )
        continue;
      const pine = random() < 0.18,
        height = 6 + random() * 11;
      trees.push({
        x,
        z,
        height,
        trunk: 0.11 + height * 0.012,
        crown: height * (pine ? 0.23 : 0.31),
        mapped: false,
        form: pine ? "conifer" : "broadleaf",
      });
    }
  return trees;
}
