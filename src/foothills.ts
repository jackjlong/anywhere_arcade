import { terrainVisibility, type Volumes } from "./visibility.ts";
import { extent } from "./districts.ts";
import { glsl } from "./look.ts";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  FrontSide,
  ImageLoader,
  type LoadingManager,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Scene,
  ShaderChunk,
  ShapeUtils,
  Vector2,
  Vector3,
} from "three";

const meadow = new Color(0x7a9150);
const pine = new Color(0x2e3d35);
const town = new Color(0x4a6236);
const slabRock = new Color(0xb39c97);
const tanRock = new Color(0xa3907c);
const shadowFlank = new Color(0x574a50);

/**
 * The rock slabs, as outlines in Norlin-origin metres, x, y, z.
 *
 * Measured from the Commons photograph Aerial3 (23928917688). The camera was
 * solved from the published summits of Green Mountain, Bear Peak and the First,
 * Second and Third Flatirons. The First, Third and Fifth land within three
 * pixels of the picture, and the skyline of the terrain below follows it. Each
 * outline was traced in the photograph and laid on the tilted plane, dipping 38
 * to 52 degrees east, that best meets the terrain at its foot.
 * The far sides are not visible there and simply run into the hill.
 */
const slabOutlines = [
  // First
  [[-2033, 572, 2060], [-2007, 537, 1998], [-1972, 494, 1944], [-1949, 464, 1895], [-1919, 430, 1863], [-1885, 394, 1844], [-1850, 365, 1864], [-1820, 343, 1902], [-1869, 402, 1981], [-1911, 448, 2017], [-1975, 517, 2066], [-2019, 560, 2072]],
  // Second
  [[-1955, 520, 2131], [-1904, 466, 2074], [-1862, 424, 2049], [-1836, 397, 2037], [-1800, 368, 2091], [-1757, 331, 2145], [-1801, 374, 2146], [-1816, 391, 2187], [-1859, 435, 2215], [-1919, 491, 2203], [-1932, 500, 2156]],
  // Third
  [[-1918, 564, 2377], [-1885, 494, 2319], [-1862, 457, 2301], [-1837, 443, 2328], [-1801, 408, 2340], [-1750, 366, 2372], [-1696, 335, 2431], [-1720, 371, 2446], [-1773, 428, 2437], [-1789, 436, 2417], [-1830, 484, 2419], [-1876, 528, 2400], [-1907, 556, 2386]],
  // Fourth
  [[-2036, 683, 2849], [-1999, 633, 2821], [-1959, 583, 2801], [-1907, 529, 2795], [-1881, 500, 2787], [-1848, 467, 2785], [-1841, 477, 2815], [-1872, 516, 2832], [-1911, 565, 2852], [-1948, 605, 2859], [-1993, 649, 2862]],
  // Fifth
  [[-1945, 618, 3023], [-1918, 576, 2957], [-1885, 529, 2903], [-1857, 495, 2883], [-1840, 469, 2847], [-1805, 434, 2860], [-1816, 452, 2890], [-1842, 486, 2921], [-1866, 530, 3013], [-1903, 576, 3040], [-1932, 606, 3032]],
  // Smaller slabs on Green Mountain
  [[-2034, 575, 2679], [-2012, 545, 2655], [-1959, 494, 2678], [-1977, 518, 2696], [-2016, 561, 2699]],
  [[-2089, 639, 2767], [-2045, 587, 2726], [-2002, 543, 2710], [-2016, 564, 2739], [-2071, 625, 2780]],
  [[-1684, 447, 2916], [-1649, 399, 2881], [-1596, 357, 2933], [-1617, 381, 2935], [-1658, 424, 2934]],
  [[-1837, 548, 3114], [-1808, 512, 3100], [-1762, 462, 3096], [-1776, 488, 3135], [-1813, 529, 3138]],
  [[-2246, 635, 3965], [-2205, 590, 3960], [-2168, 559, 3987], [-2197, 591, 3992], [-2234, 631, 3990]],
  [[-1925, 620, 3104], [-1890, 578, 3091], [-1860, 548, 3097], [-1884, 580, 3118], [-1916, 616, 3125]],
  [[-2116, 596, 2392], [-2074, 529, 2316], [-2063, 518, 2322], [-2096, 578, 2406]],
  [[-2194, 603, 2561], [-2143, 560, 2573], [-2105, 539, 2602], [-2135, 571, 2606], [-2168, 594, 2592]],
  // The crest south of the Fifth
  [[-2452, 810, 3697], [-2478, 797, 3558], [-2457, 765, 3536], [-2421, 733, 3577], [-2412, 750, 3663], [-2357, 701, 3719], [-2314, 691, 3849], [-2366, 756, 3851], [-2416, 792, 3774]],
  // Bear Peak and the slabs below it
  [[-1849, 859, 5798], [-1808, 785, 5687], [-1756, 716, 5621], [-1689, 674, 5678], [-1656, 695, 5834], [-1736, 797, 5920], [-1803, 858, 5921]],
  [[-1513, 625, 5164], [-1409, 525, 5016], [-1343, 456, 4878], [-1279, 411, 4915], [-1356, 486, 5030], [-1344, 488, 5113], [-1409, 543, 5150]],
  [[-1490, 572, 4511], [-1476, 539, 4442], [-1421, 496, 4427], [-1370, 440, 4369], [-1365, 459, 4438], [-1425, 529, 4519]],
  [[-1522, 624, 4626], [-1512, 590, 4598], [-1458, 546, 4604], [-1423, 521, 4611], [-1429, 558, 4646], [-1480, 609, 4650]],
  [[-1484, 450, 4350], [-1452, 395, 4252], [-1426, 359, 4201], [-1429, 389, 4285], [-1464, 444, 4376]],
  [[-1597, 549, 4418], [-1550, 457, 4315], [-1519, 379, 4195], [-1507, 364, 4194], [-1534, 433, 4305], [-1561, 494, 4388]],
  [[-1574, 454, 3888], [-1484, 383, 3763], [-1465, 368, 3822], [-1525, 416, 3921]],
  [[-1667, 527, 3862], [-1586, 450, 3751], [-1517, 394, 3736], [-1493, 378, 3757], [-1562, 441, 3823], [-1629, 499, 3868]],
  [[-1572, 440, 3624], [-1496, 377, 3499], [-1519, 383, 3690], [-1560, 421, 3706]],
  [[-1824, 602, 3724], [-1785, 538, 3646], [-1764, 491, 3561], [-1742, 458, 3528], [-1760, 504, 3621], [-1776, 539, 3686], [-1815, 604, 3764]],
  [[-1457, 597, 6567], [-1429, 549, 6522], [-1365, 494, 6509], [-1291, 462, 6546], [-1296, 494, 6592], [-1359, 565, 6632], [-1418, 603, 6622]],
  [[-1555, 694, 6162], [-1492, 615, 6077], [-1434, 554, 6052], [-1441, 578, 6125], [-1501, 649, 6180]],
  [[-1481, 598, 5722], [-1442, 552, 5641], [-1378, 493, 5591], [-1407, 539, 5709]],
];
const tanOutlines = [
  // Tan outcrops below and north of the First
  [[-1753, 336, 1786], [-1803, 347, 1725], [-1788, 305, 1658], [-1783, 262, 1570], [-1773, 237, 1533], [-1759, 233, 1547], [-1756, 254, 1600], [-1737, 257, 1640], [-1729, 286, 1718], [-1728, 305, 1761]],
  [[-2057, 306, 1540], [-2006, 281, 1498], [-1940, 248, 1460], [-1891, 223, 1433], [-1890, 219, 1464], [-1959, 252, 1526], [-1992, 272, 1506]],
];

/** Open grass, traced in the same photograph and dropped on the terrain, x, z. */
const meadows = [
  [[-1270, 1977], [-1329, 1910], [-1185, 1588], [-1189, 1408], [-1385, 1554], [-1370, 1421], [-1519, 1524], [-1536, 1424], [-1469, 1299], [-1589, 1296], [-1735, 1307], [-1697, 1140], [-1573, 1034], [-1460, 1071], [-1273, 1047], [-1115, 1054], [-1082, 1127], [-1092, 1225], [-1063, 1314], [-1032, 1438], [-1064, 1625]],
  [[155, 1333], [-84, 1929], [-178, 1990], [-251, 1992], [-144, 1478], [-174, 1384], [-143, 1209], [-17, 1044], [92, 1029], [229, 1029]],
  [[-361, 3240], [-561, 3415], [-821, 3478], [-826, 3267], [-847, 3068], [-754, 3064], [-562, 3109], [-150, 2054], [-157, 2332]],
  [[-802, 2137], [-865, 2074], [-788, 1864], [-754, 1861], [-617, 1412], [-705, 1405], [-657, 1294], [-582, 1369], [-407, 1287], [-425, 1365]],
  [[-1072, 3107], [-1176, 3166], [-1196, 2926], [-1127, 2965], [-916, 2912]],
];

const peaks = [
  // Green Mountain and Bear Peak crests above the campus datum
  { x: -2610.2, z: 2960.2, top: 837, radius: 280 },
  { x: -2087, z: 5372, top: 931, radius: 240 },
];

/**
 * Forest, town trees, grass and haze for all the land around campus.
 *
 * `land` holds, per corner, how wooded it is and how much of that is town. The
 * picture breaks the soft edges between them into clumps of trees. The haze is
 * the campus haze, eased on high ground, because in every photograph the
 * mountains stay crisp and dark behind the town.
 */
function countryMaterial(rock = false) {
  const material = new MeshBasicMaterial({ vertexColors: true, side: rock ? DoubleSide : FrontSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      (rock ? "" : "attribute vec2 land; varying vec2 vLand;\n") +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>" + (rock ? "" : "\nvLand = land;"));
    shader.fragmentShader =
      (rock ? "" : "varying vec2 vLand;\n") +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          rock
            ? `#include <color_fragment>
          vec3 at = vFogRay + cameraPosition;
          // Cracks and water stains run down the dip.
          float along = at.x * .64 + at.y * -.77;
          float stain = lookNoise(vec3(at.z * .075, along * .009, 3.)) * .6 + lookNoise(vec3(at.z * .21, along * .03, 8.)) * .4;
          diffuseColor.rgb *= .8 + .4 * stain;`
            : `vec3 at = vFogRay + cameraPosition;
          float clump = lookNoise(vec3(at.xz * .011, 2.)) * .55 + lookNoise(vec3(at.xz * .045, 5.)) * .45;
          float crown = lookNoise(vec3(at.xz * .09, at.y * .05));
          float wooded = smoothstep(-.07, .07, vLand.x + (clump - .5) * .9 - .5);
          vec3 trees = mix(${glsl(pine.getHex())}, ${glsl(town.getHex())}, vLand.y) * (.66 + .68 * crown);
          vec3 grass = ${glsl(meadow.getHex())} * (.86 + .28 * clump);
          diffuseColor.rgb = mix(grass, trees, wooded) * vColor;`,
        )
        .replace(
          "#include <fog_fragment>",
          ShaderChunk.fog_fragment.replace("float haze =", "float haze = mix(1., .5, smoothstep(60., 260., vFogRay.y + cameraPosition.y)) *"),
        );
  };
  material.customProgramCacheKey = () => "country-" + rock;
  return material;
}

/** Wooded share and town share of the land at a point. */
function landAt(x: number, y: number, z: number): [number, number] {
  const ease = (from: number, to: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  // Metres inside a traced meadow, negative outside.
  let inside = -Infinity;
  if (x > -1850 && x < 350 && z > 900 && z < 3600)
    for (const ring of meadows) {
      let hit = false,
        edge = Infinity;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[i],
          [bx, bz] = ring[j];
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
        edge = Math.min(edge, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
      }
      inside = Math.max(inside, hit ? edge : -edge);
    }
  // Trees thin out over the open plains, a guess from the wider aerials.
  const open = ease(2200, 5200, Math.hypot(x, z)) * (1 - ease(140, 260, y));
  const wooded = (0.98 - 0.62 * open) * (1 - ease(-45, 35, inside));
  return [wooded, 1 - ease(110, 210, y)];
}

/** Direction a slab faces. Newell's method, so nearly flat outlines are steady. */
function facing(ring: Vector3[]) {
  const normal = new Vector3(),
    cross = new Vector3();
  ring.forEach((p, i) => normal.add(cross.crossVectors(p, ring[(i + 1) % ring.length])));
  normal.normalize();
  return normal.y < 0 ? normal.negate() : normal;
}

/** The survey rounds the hill off, so it swells through some slabs. Give the
 * height to hold the ground to at a point under or beside a slab. */
function underSlabs() {
  const planes = [...slabOutlines, ...tanOutlines].map((outline) => {
    const ring = outline.map(([x, y, z]) => new Vector3(x, y, z));
    return { ring, normal: facing(ring) };
  });
  return (x: number, z: number) => {
    let ceiling = Infinity;
    if (x < -2600 || x > -1200 || z < 1350 || z > 6750) return ceiling;
    for (const { ring, normal } of planes) {
      let hit = false,
        edge = Infinity;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i],
          b = ring[j];
        if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
        const dx = b.x - a.x,
          dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
        edge = Math.min(edge, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
      }
      // One survey cell of margin, because its triangles span the edge.
      if (!hit && edge > 45) continue;
      const plane = ring[0].y - (normal.x * (x - ring[0].x) + normal.z * (z - ring[0].z)) / normal.y;
      ceiling = Math.min(ceiling, plane - (hit ? 14 : 5));
    }
    return ceiling;
  };
}

function slabs(ground: Ground) {
  let seed = 811;
  const random = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;
  const positions: number[] = [];
  const colors: number[] = [];
  const a = new Vector3(),
    b = new Vector3();
  const triangle = (points: Vector3[], tone: Color, shades: number[]) => {
    points.forEach((p, i) => {
      positions.push(p.x, p.y, p.z);
      colors.push(tone.r * shades[i], tone.g * shades[i], tone.b * shades[i]);
    });
  };
  for (const [outlines, tone] of [
    [slabOutlines, slabRock],
    [tanOutlines, tanRock],
  ] as const)
    for (const outline of outlines) {
      const corners = outline.map(([x, y, z]) => new Vector3(x, y, z));
      const normal = facing(corners);
      // Break the traced edges by a few metres, in the plane of the slab.
      const ring = corners.flatMap((p, i) => {
        const q = corners[(i + 1) % corners.length];
        const out = new Vector3().subVectors(q, p);
        const jag = Math.min(9, out.length() * 0.14);
        out.normalize().cross(normal);
        return [0, 0.3, 0.68].map((t) =>
          p.clone().lerp(q, t).addScaledVector(out, t ? (random() - 0.5) * 2 * jag : 0),
        );
      });
      const top = Math.max(...ring.map((p) => p.y)),
        foot = Math.min(...ring.map((p) => p.y));
      const light = (p: Vector3) => 0.84 + 0.22 * ((p.y - foot) / (top - foot));
      for (const face of ShapeUtils.triangulateShape(ring.map((p) => new Vector2(p.x, -p.z)), []))
        triangle(face.map((i) => ring[i]), tone, face.map((i) => light(ring[i])));
      // The broken edges drop straight back into the hill.
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        const root = (v: Vector3, out: Vector3) => {
          out.copy(v).addScaledVector(normal, -26);
          out.y = Math.min(out.y, ground(out.x, out.z) - 12);
          return out.clone();
        };
        const low = root(p, a),
          next = root(q, b);
        triangle([p, low, q], shadowFlank, [1, 0.8, 1]);
        triangle([q, low, next], shadowFlank, [1, 0.8, 0.8]);
      });
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  const mesh = new Mesh(geometry, countryMaterial(true));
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
    land: number[] = [],
    indices: number[] = [];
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
      land.push(...landAt(x, y, z));
      colors.push(1, 1, 1);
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
  geometry.setAttribute("land", new Float32BufferAttribute(land, 2));
  geometry.setIndex(indices);
  const mesh = new Mesh(geometry, countryMaterial());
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
    const ceiling = underSlabs();
    for (let i = 0; i < p.count; i++) p.setY(i, Math.min(heightAt(i), ceiling(p.getX(i), p.getZ(i))));
    surface.computeVertexNormals();
    const normal = surface.getAttribute("normal");
    const colors = [],
      land = [];
    for (let i = 0; i < p.count; i++) {
      const steep = 1 - normal.getY(i);
      // Relief light from the north-east, the side every photograph shows.
      const shape = Math.max(0.55, Math.min(1.3, 0.96 + 0.62 * normal.getX(i) - 0.42 * normal.getZ(i) - 0.35 * steep));
      const [wooded, inTown] = landAt(p.getX(i), p.getY(i), p.getZ(i));
      land.push(wooded, inTown);
      colors.push(shape, shape, shape);
    }
    surface.setAttribute("land", new Float32BufferAttribute(land, 2));
    surface.setAttribute("color", new Float32BufferAttribute(colors, 3));
    const hills = new Mesh(surface, countryMaterial());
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
