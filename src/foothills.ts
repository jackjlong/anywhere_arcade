import { terrainVisibility, type Volumes } from "./visibility.ts";
import { extent } from "./districts.ts";
import { palette } from "./look.ts";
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
 *
 * `top` is the published summit above the 1646.9 m campus datum. `proud` is
 * only mid-face clearance above the DEM, so it cannot lift a summit past `top`.
 */
const flatirons = [
  // First through Fifth Flatirons (summits in Norlin-origin metres)
  { x: -2031.3, z: 2054.1, top: 569, runX: 372, width: 58, lean: 46, proud: 22, crest: [0.02, 0.08, 0.22, 0.52, 1.0, 0.5, 0.2, 0.07, 0.02] },
  { x: -1953.6, z: 2109.5, top: 517, runX: 328, width: 32, lean: 54, proud: 18, crest: [0.02, 0.09, 0.26, 0.56, 1.0, 0.48, 0.18, 0.06, 0.02] },
  { x: -1916.8, z: 2372.8, top: 560, runX: 348, width: 56, lean: 46, proud: 20, crest: [0.02, 0.08, 0.24, 0.54, 1.0, 0.5, 0.2, 0.07, 0.02] },
  { x: -2024.4, z: 2896.9, top: 699, runX: 312, width: 64, lean: 42, proud: 22, crest: [0.02, 0.07, 0.2, 0.5, 1.0, 0.52, 0.22, 0.08, 0.02] },
  { x: -1945.9, z: 3021.3, top: 619, runX: 322, width: 40, lean: 44, proud: 20, crest: [0.02, 0.09, 0.25, 0.55, 1.0, 0.48, 0.18, 0.06, 0.02] },
];

const peaks = [
  // Green Mountain and Bear Peak crests above the campus datum
  { x: -2610.2, z: 2960.2, top: 837, radius: 280 },
  { x: -2087, z: 5372, top: 931, radius: 240 },
];

/** How strongly a DEM sample sits under a numbered slab, 0 in the gullies. */
function slabCover(px: number, pz: number) {
  let cover = 0;
  for (const { x: sx, z: sz, runX, width, lean } of flatirons) {
    const footX = sx + runX;
    const v = (footX - px) / runX;
    if (v < -0.04 || v > 1.06) continue;
    const t = Math.max(0, Math.min(1, v));
    const zc = sz + lean - lean * t;
    const half = 0.5 * width * (1 - 0.9 * t) + 10;
    cover = Math.max(cover, 1 - Math.abs(pz - zc) / half);
  }
  return Math.max(0, Math.min(1, cover));
}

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
    // Keep the published summit. A 12 m DEM pad only matters if a later top
    // is edited below the bench.
    const peakY = Math.max(top, ground(sx, sz) + 12);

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
        // Strong taper toward the summit so each iron reads as a point, not a ramp.
        const pz = footZ - lean * v + (u - 0.5) * width * (1 - 0.9 * v);
        const plane = baseY + (peakY - baseY) * Math.pow(v, 0.86) + (rib[i] - 0.5) * 7 * v;
        const stand = 6 + proud * Math.sin(Math.PI * Math.min(1, v));
        const lifted = Math.max(plane, ground(px, pz) + stand);
        const py = j === 0 ? ground(px, pz) - 10 : Math.min(peakY, lifted);
        colPts.push([px, py, pz]);

        const c = slabRock.clone();
        if (fissure) c.lerp(shadowFlank, 0.42);
        c.multiplyScalar(streak * (0.94 + 0.1 * (j / rows)));
        if (j === 0) c.lerp(pineDark, 0.88);
        else if (j === 1) c.lerp(pineMid, 0.32);
        // Darken both rims so neighboring slabs separate across the gully.
        if (i === 0 || i === columns) c.lerp(shadowFlank, 0.58);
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

type Ground = (x: number, z: number) => number;

/**
 * The mountain survey stops on a straight line just west of campus and the
 * campus survey stops a few blocks out. This plain low country joins the two.
 * It is a guess: heights blend from both surveyed edges toward the level of
 * the open plains east of Boulder, and it carries no streets or buildings.
 * It also runs well below the campus, so no sky shows past the drawn ground.
 */
function plains(west: number, rows: number[], hillAt: Ground, campusAt: Ground) {
  const columns = [west];
  for (let step = 60; columns[columns.length - 1] < 12000; ) {
    const x = columns[columns.length - 1] + step;
    columns.push(x);
    if (x > extent.right) step *= 1.3;
  }
  const clampTo = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
  // The lowest nearby grade, so a creek or a sunken court never dips under it.
  // Past the survey the grade is constant outward, so one sample will do.
  const floorAt = (x: number, z: number) => {
    const near = campusAt(clampTo(x, extent.left, extent.right), clampTo(z, extent.top, extent.bottom));
    if (x < extent.left - 60 || x > extent.right + 60 || z < extent.top - 60 || z > extent.bottom + 60) return near;
    let low = near;
    for (let dx = -60; dx <= 60; dx += 20)
      for (let dz = -60; dz <= 60; dz += 20)
        low = Math.min(low, campusAt(clampTo(x + dx, extent.left, extent.right), clampTo(z + dz, extent.top, extent.bottom)));
    return low;
  };
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const turf = new Color(palette.grass).lerp(new Color(palette.dryGrass), 0.45);
  const tone = new Color();
  for (const z of rows)
    for (const x of columns) {
      const away = Math.hypot(
        x - clampTo(x, extent.left, extent.right),
        z - clampTo(z, extent.top, extent.bottom),
      );
      // The campus mesh runs 828 m past its survey at the grade of its edge.
      const sink = 12 * (1 - clampTo((away - 700) / 400, 0, 1));
      const fromHills = x - west;
      const hill = 1 / Math.max(1, fromHills),
        campus = 1 / Math.max(1, away - 828),
        open = 1 / 2500;
      const y =
        fromHills === 0
          ? hillAt(x, z)
          : away <= 829
            ? floorAt(x, z) - sink
            : (hillAt(west, z) * hill + (floorAt(x, z) - sink) * campus - 45 * open) / (hill + campus + open);
      positions.push(x, y, z);
      const drift = 0.5 + 0.5 * Math.sin(x * 0.0031 + 1.7 * Math.sin(z * 0.0023)) * Math.cos(z * 0.0037 - x * 0.0011);
      tone.copy(meadow).lerp(turf, Math.min(1, fromHills / 1200)).multiplyScalar(0.9 + 0.14 * drift);
      colors.push(tone.r, tone.g, tone.b);
    }
  const n = columns.length;
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i + 1 < n; i++) {
      const a = j * n + i;
      indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true }));
  mesh.name = "Plains";
  return mesh;
}

/** Mapzen Terrarium DEM, zoom 12. At Norlin's latitude a pixel spans
 * 29.27 m. PNG stores (height in metres - 1500) / 5, every other row. */
export function addFoothills(scene: Scene, manager: LoadingManager, campusAt: Ground) {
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
      const inFlatirons = px > -2350 && px < -1450 && pz > 1550 && pz < 3500;
      const cover = inFlatirons ? slabCover(px, pz) : 0;
      // Bright green meadow at the foot, deep dark pine forest filling the slopes and gullies.
      const meadowFoot = inFlatirons && y < 245 && px > -1760 && slope < 0.22;
      const pines = meadowFoot
        ? 0.06
        : Math.min(1, Math.max(0, (y - 118 + 28 * strata) / 72 + (slope - 0.05) * 5.1));
      const gully = inFlatirons ? (1 - cover) * Math.min(1, Math.max(0, (y - 210) / 90)) : 0;
      const stone = inFlatirons
        ? 0
        : Math.min(1, Math.max(0, (slope - 0.25) * 3.6 + (y - 640) / 360 + 0.06 * strata));
      const shape = Math.max(0.68, Math.min(1.14, 0.88 + 0.34 * normal.getX(i) - 0.24 * normal.getZ(i)));
      const pineTone = pineDark.clone().lerp(pineMid, 0.42 + 0.38 * strata);
      const rockTone = normal.getX(i) > 0.12 ? slabRock : shadowFlank;
      const color = meadow
        .clone()
        .lerp(pineTone, Math.min(1, pines + gully * 0.55))
        .lerp(pineDark, gully * 0.62)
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
    const rows = Array.from({ length: h }, (_, j) => p.getZ(j * w));
    const edge = (_x: number, z: number) => p.getY(Math.round((z - top) / (2 * step)) * w + w - 1);
    scene.add(plains(p.getX(w - 1), rows, edge, campusAt));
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
