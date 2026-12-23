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

const meadow = new Color(0x8ca46d);
const pineDark = new Color(0x30493b);
const pineMid = new Color(0x455853);
const slabRock = new Color(0xbca7a8);
const shadowFlank = new Color(0x5b4e56);

/**
 * True Norlin-origin coordinates for the five numbered Flatirons plus Green
 * Mountain and Bear Peak crests. Each Flatiron is sculpted as a separate,
 * narrow, pointed, right-leaning tilted sandstone slab rising out of deep
 * dark pine forest gullies above the Chautauqua meadow.
 */
const flatirons = [
  // First through Fifth Flatirons (summits in Norlin-origin metres)
  { x: -2031, z: 2054, top: 569, runX: 390, width: 108, lean: 62, proud: 82, crest: [0.05, 0.24, 0.62, 1.0, 0.82, 0.5, 0.22, 0.05] },
  { x: -1890, z: 2174, top: 426, runX: 340, width: 92, lean: 52, proud: 66, crest: [0.05, 0.26, 0.68, 1.0, 0.76, 0.44, 0.18, 0.05] },
  { x: -1976, z: 2907, top: 534, runX: 360, width: 72, lean: 48, proud: 78, crest: [0.05, 0.25, 0.64, 1.0, 0.78, 0.46, 0.18, 0.05] },
  { x: -2024, z: 2897, top: 486, runX: 320, width: 62, lean: 44, proud: 58, crest: [0.05, 0.28, 0.7, 1.0, 0.72, 0.4, 0.16, 0.05] },
  { x: -1890, z: 2962, top: 527, runX: 330, width: 68, lean: 46, proud: 72, crest: [0.05, 0.26, 0.66, 1.0, 0.76, 0.44, 0.18, 0.05] },
  // Well-separated flanking fins framing the northern approach and southern ridge
  { x: -2140, z: 1620, top: 425, runX: 310, width: 74, lean: 46, proud: 54, crest: [0.06, 0.3, 0.74, 1.0, 0.68, 0.36, 0.15, 0.05] },
  { x: -1960, z: 2560, top: 430, runX: 300, width: 66, lean: 44, proud: 52, crest: [0.06, 0.28, 0.7, 1.0, 0.72, 0.38, 0.16, 0.05] },
  { x: -1990, z: 3420, top: 540, runX: 340, width: 84, lean: 50, proud: 64, crest: [0.05, 0.26, 0.68, 1.0, 0.76, 0.42, 0.18, 0.05] },
];

const peaks = [
  // Green Mountain and Bear Peak crests above the campus datum
  { x: -2633, z: 3251, top: 837, radius: 280 },
  { x: -2087, z: 5372, top: 931, radius: 240 },
];

function slabs(ground: (x: number, z: number) => number) {
  const positions: number[] = [];
  const colors: number[] = [];
  let seed = 811;
  const random = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;

  const pushTri = (a: number[], ca: Color, b: number[], cb: Color, c: number[], cc: Color) => {
    positions.push(...a, ...b, ...c);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };
  const quad = (a: number[], b: number[], c: number[], d: number[], ca: Color, cb = ca, cc = ca, cd = ca) => {
    pushTri(a, ca, b, cb, c, cc);
    pushTri(a, ca, c, cc, d, cd);
  };

  for (const { x: sx, z: sz, top, runX, width, lean, proud, crest } of flatirons) {
    const columns = 8;
    const rows = 8;
    const footX = sx + runX;
    const footZ = sz + lean;
    const baseY = ground(footX, footZ) - 10;
    const peakY = Math.max(top, ground(sx, sz) + proud);

    const edge = (u: number) => {
      const t = u * (crest.length - 1);
      const i = Math.min(crest.length - 2, Math.floor(t));
      return crest[i] + (crest[i + 1] - crest[i]) * (t - i);
    };

    const rib = Array.from({ length: columns + 1 }, () => random());
    const grid: number[][][] = [];
    const shade: Color[][] = [];

    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const e = edge(u);
      const colPts: number[][] = [];
      const colClr: Color[] = [];
      const streak = 0.91 + 0.14 * rib[i];
      const fissure = rib[i] < 0.16 && i > 1 && i < columns - 1;

      for (let j = 0; j <= rows; j++) {
        const v = (j / rows) * e;
        const px = footX + (sx - footX) * v;
        const pz = footZ - lean * v + (u - 0.5) * width * (1 - 0.78 * v);
        const plane = baseY + (peakY - baseY) * Math.pow(v, 0.92) + (rib[i] - 0.5) * 9 * v;
        const py = j === 0 ? ground(px, pz) - 10 : Math.max(plane, ground(px, pz) + 8 + proud * 0.58 * v);
        colPts.push([px, py, pz]);

        const c = slabRock.clone();
        if (fissure) c.lerp(shadowFlank, 0.42);
        c.multiplyScalar(streak * (0.94 + 0.1 * (j / rows)));
        if (j === 0) c.lerp(pineDark, 0.85);
        else if (j === 1) c.lerp(pineMid, 0.28);
        // Subtle darker edge on the south/left rim so adjacent slabs separate sharply.
        if (i === columns) c.lerp(shadowFlank, 0.55);
        colClr.push(c);
      }
      grid.push(colPts);
      shade.push(colClr);
    }

    const buried = ([px, py, pz]: number[]) => [px - 38, Math.min(py, ground(px - 38, pz)) - 44, pz + 10];
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        quad(
          grid[i][j],
          grid[i + 1][j],
          grid[i + 1][j + 1],
          grid[i][j + 1],
          shade[i][j],
          shade[i + 1][j],
          shade[i + 1][j + 1],
          shade[i][j + 1],
        );
      }
      const a = grid[i][rows],
        b = grid[i + 1][rows];
      quad(a, b, buried(b), buried(a), shadowFlank);
    }
    for (const i of [0, columns]) {
      for (let j = 0; j < rows; j++) {
        const a = grid[i][j],
          b = grid[i][j + 1];
        quad(a, b, buried(b), buried(a), shadowFlank);
      }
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
    const rawHeight = (i: number) => heights[4 * i] * 5 + 1500 - 1646.9;
    const heightAt = (i: number) => {
      let y = rawHeight(i);
      const px = p.getX(i),
        pz = p.getZ(i);
      for (const peak of peaks) {
        const d2 = (px - peak.x) ** 2 + (pz - peak.z) ** 2;
        if (d2 < peak.radius ** 2) {
          const lift = Math.max(0, peak.top - y);
          y += lift * Math.exp(-d2 / (2 * (peak.radius * 0.42) ** 2));
        }
      }
      return y;
    };
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(i));
    surface.computeVertexNormals();
    const normal = surface.getAttribute("normal");
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      const slope = 1 - normal.getY(i);
      const px = p.getX(i),
        y = p.getY(i),
        pz = p.getZ(i);
      const strata = Math.sin(px * 0.032 + y * 0.049 + pz * 0.003);
      // Bright green meadow at the foot, deep dark pine forest filling the slopes and gullies.
      const pines = Math.min(1, Math.max(0, (y - 125 + 32 * strata) / 85 + (slope - 0.06) * 4.5));
      const inFlatirons = px > -2350 && px < -1450 && pz > 1550 && pz < 3500;
      const stone = inFlatirons
        ? 0
        : Math.min(1, Math.max(0, (slope - 0.25) * 3.6 + (y - 640) / 360 + 0.06 * strata));
      const shape = Math.max(0.68, Math.min(1.14, 0.88 + 0.34 * normal.getX(i) - 0.24 * normal.getZ(i)));
      const pineTone = pineDark.clone().lerp(pineMid, 0.5 + 0.4 * strata);
      const rockTone = normal.getX(i) > 0.12 ? slabRock : shadowFlank;
      const color = meadow
        .clone()
        .lerp(pineTone, pines)
        .lerp(rockTone, stone * 0.65)
        .multiplyScalar(shape);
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
      const row = (k: number) => rawHeight(k * w + i) * (1 - u + i) + rawHeight(k * w + i + 1) * (u - i);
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
