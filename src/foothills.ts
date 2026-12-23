import { terrainVisibility, type Volumes } from "./visibility.ts";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  ImageLoader,
  type LoadingManager,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Scene,
} from "three";
import { palette } from "./look.ts";

// Late sun leaves the east faces in open light. Keep the paint a little
// lighter than the campus so haze can separate the ridges.
const forest = new Color(0x34513f);
const meadow = new Color(0x9aa266);
const cliff = new Color(0xb08a7c);
const slabStone = new Color(palette.sandstone).lerp(new Color(0xc08a72), 0.8);
const crevice = new Color(0x6f5a68);

/**
 * The five numbered Flatirons, north to south. The 29 m terrain grid smooths
 * them away, so each is a slab lying on the sampled hillside, flush at its
 * foot and standing proud at its crest. The order, spacing around 39.988 N
 * and summits (metres above the campus datum) follow published figures.
 * Widths, notches and eastings are estimates by eye, and the slabs stand a
 * little prouder than life so they read from campus.
 * `crest` is the top edge across the slab, north to south.
 */
const flatirons = [
  { z: 1470, top: 560, width: 300, height: 400, proud: 80, crest: [0.3, 0.5, 0.74, 0.9, 1, 0.84, 0.6, 0.4, 0.2] },
  { z: 1850, top: 520, width: 200, height: 330, proud: 64, crest: [0.24, 0.5, 0.82, 1, 0.8, 0.66, 0.78, 0.5, 0.24] },
  { z: 2190, top: 590, width: 300, height: 440, proud: 88, crest: [0.2, 0.46, 0.76, 0.92, 1, 0.9, 0.66, 0.4, 0.2] },
  { z: 2560, top: 610, width: 170, height: 360, proud: 58, crest: [0.2, 0.42, 0.86, 0.72, 1, 0.62, 0.7, 0.42, 0.2] },
  { z: 2830, top: 500, width: 150, height: 290, proud: 54, crest: [0.16, 0.4, 0.8, 0.74, 1, 0.86, 0.5, 0.36, 0.16] },
  // Unnamed fins that break the pines around the five and toward Bear Peak.
  { z: 1290, top: 430, width: 110, height: 190, proud: 40, crest: [0.2, 0.6, 1, 0.7, 0.3] },
  { z: 1670, top: 420, width: 90, height: 170, proud: 36, crest: [0.3, 0.8, 1, 0.5, 0.2] },
  { z: 2030, top: 640, width: 100, height: 170, proud: 40, crest: [0.2, 0.7, 1, 0.6, 0.3] },
  { z: 2400, top: 430, width: 90, height: 180, proud: 34, crest: [0.2, 0.5, 1, 0.8, 0.2] },
  { z: 3120, top: 560, width: 130, height: 260, proud: 46, crest: [0.2, 0.6, 1, 0.8, 0.3] },
  { z: 3420, top: 480, width: 110, height: 210, proud: 40, crest: [0.3, 1, 0.7, 0.8, 0.2] },
  { z: 3780, top: 600, width: 150, height: 280, proud: 50, crest: [0.2, 0.5, 1, 0.7, 0.3] },
];

function slabs(ground: (x: number, z: number) => number) {
  const positions: number[] = [];
  const colors: number[] = [];
  let seed = 811;
  const random = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;
  const quad = (a: number[], b: number[], c: number[], d: number[], color: Color) => {
    for (const point of [a, b, c, a, c, d]) {
      positions.push(...point);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (const { z, top, width, height, proud, crest } of flatirons) {
    const climb = (level: number) => {
      let x = -1100;
      while (x > -3600 && ground(x, z) < level) x -= 8;
      return x;
    };
    const foot = climb(top - height),
      summit = climb(top - proud);
    const columns = Math.max(8, Math.round(width / 14)),
      rows = 12;
    const edge = (u: number) => {
      const t = u * (crest.length - 1),
        i = Math.min(crest.length - 2, Math.floor(t));
      return crest[i] + (crest[i + 1] - crest[i]) * (t - i);
    };
    // Ribs run up the dip, which is what makes the faces read as slabs.
    const rib = Array.from({ length: columns + 1 }, () => random());
    const at = (i: number, j: number) => {
      const u = i / columns;
      const v = (j / rows) * edge(u);
      const x = foot + (summit - foot) * v;
      const zz = z + (u - 0.5) * width * (1 - 0.5 * v);
      const plane = top - height + height * v + (rib[i] - 0.5) * 13 * v;
      return [x, Math.max(plane, ground(x, zz) + 10 + proud * 0.55 * v), zz];
    };
    const buried = ([x, y, zz]: number[]) => [x - 34, Math.min(y, ground(x - 34, zz)) - 40, zz];
    for (let i = 0; i < columns; i++) {
      const streak = 0.88 + 0.2 * ((rib[i] + rib[i + 1]) / 2);
      const deep = rib[i] < 0.12 && i > 2 && i < columns - 3;
      for (let j = 0; j < rows; j++) {
        const face = slabStone
          .clone()
          .lerp(crevice, deep ? 0.5 : 0)
          .multiplyScalar(streak * (0.95 + 0.08 * random()) * (0.9 + 0.13 * (j / rows)));
        quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), face);
      }
      // A dark broken edge behind the crest gives the slab its thickness.
      const a = at(i, rows),
        b = at(i + 1, rows);
      quad(a, b, buried(b), buried(a), crevice);
    }
    for (const i of [0, columns])
      for (let j = 0; j < rows; j++) {
        const a = at(i, j),
          b = at(i, j + 1);
        quad(a, b, buried(b), buried(a), crevice);
      }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.name = "Flatirons";
  return mesh;
}

/** Mapzen Terrarium DEM, zoom 12. At Norlin's latitude a pixel spans
 * 29.27 m. PNG stores (height in metres - 1500) / 5, every other row. */
export function addFoothills(scene: Scene, manager: LoadingManager) {
  let filter: ((view: Volumes) => void) | undefined;
  new ImageLoader(manager).load("./terrain/front-range.png", (image) => {
    const canvas = document.createElement("canvas");
    const w = (canvas.width = image.width),
      h = (canvas.height = image.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const heights = context.getImageData(0, 0, w, h).data;
    const step = 29.27;
    const left = (10.5 - 320.396) * step,
      top = (72.5 - 392.013) * step;
    const surface = new PlaneGeometry((w - 1) * step, (h - 1) * 2 * step, w - 1, h - 1);
    surface.rotateX(-Math.PI / 2);
    surface.translate(left + ((w - 1) / 2) * step, 0, top + (h - 1) * step);
    const p = surface.getAttribute("position");
    const height = (i: number) => heights[4 * i] * 5 + 1500 - 1646.9;
    for (let i = 0; i < p.count; i++) p.setY(i, height(i));
    surface.computeVertexNormals();
    const normal = surface.getAttribute("normal");
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      const slope = 1 - normal.getY(i);
      const y = p.getY(i);
      const strata = Math.sin(p.getX(i) * 0.032 + y * 0.049 + p.getZ(i) * 0.003);
      // Grass on the mesa, pine above it, rock only on the steepest ground.
      const pines = Math.min(1, Math.max(0, (y - 70 + 40 * strata) / 90 + (slope - 0.05) * 5));
      const stone = Math.min(1, Math.max(0, (slope - 0.2) * 4 + 0.08 * strata));
      const shape = 0.86 + 0.42 * normal.getX(i) - 0.3 * normal.getZ(i);
      const color = meadow
        .clone()
        .lerp(forest, pines)
        .lerp(cliff, stone * 0.75)
        .multiplyScalar(Math.max(0.62, Math.min(1.18, shape)));
      colors.push(color.r, color.g, color.b);
    }
    surface.setAttribute("color", new Float32BufferAttribute(colors, 3));
    // Fogged with the campus, so every ridge steps toward the horizon color.
    const hills = new Mesh(surface, new MeshBasicMaterial({ vertexColors: true }));
    hills.name = "Front Range";
    scene.add(hills);
    const ground = (x: number, z: number) => {
      const u = Math.max(0, Math.min(w - 1.001, (x - left) / step));
      const v = Math.max(0, Math.min(h - 1.001, (z - top) / (2 * step)));
      const i = Math.floor(u),
        j = Math.floor(v);
      const row = (k: number) => height(k * w + i) * (1 - u + i) + height(k * w + i + 1) * (u - i);
      return row(j) * (1 - v + j) + row(j + 1) * (v - j);
    };
    scene.add(slabs(ground));
    // The full western DEM spans 18 km north to south. Its bounding sphere
    // intersects even when looking east. Cull by tiles using the same views
    // as the campus surface. The mountains have no distance limit.
    const cull = terrainVisibility(surface, Infinity);
    filter = (view) => {
      cull(view);
      hills.visible = surface.drawRange.count > 0;
    };
  });
  return (view: Volumes) => filter?.(view);
}
