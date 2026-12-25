import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";
import { settle } from "./look.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import data from "../data/processed/boulder/main-campus/core/folsom.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type Point = [number, number];
export const folsomOutline = data.outline as Point[];
export const folsomNorth = data.north as Point[];
export const folsomPitch = data.pitch as Point[];

// The surveyed horseshoe opens onto two vehicle ramps at Dal Ward. Short
// grilles there enclose the private pitch. Keep a single outer collision
// boundary so the player can't wedge against overlapping rings.
const east = folsomOutline.findIndex(([x]) => x === 367.8);
const west = folsomOutline.findIndex(([x]) => x === 305.51);
const struts = [-13, -5.8, 5.8, 13].map((s) => ({ x: 336 + s, z: 35.36 - 0.009 * s * s }));
export const folsomRings = [
  [
    ...folsomOutline.slice(0, east + 1),
    ...folsomNorth.slice(0, 11).reverse(),
    ...folsomOutline.slice(west),
  ].map(([x, z]) => ({ x, z })),
  ...struts.map(({ x, z }) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => ({ x: x + 0.32 * a, z: z + 0.335 * b })),
  ),
];

/**
 * The bowl is dug into the hillside. Two field photographs and the ramps at Dal
 * Ward put the turf about 11.4 m below the south plaza. Heights in this file
 * are measured from that plaza, taken beside the south board.
 */
const turf = -11.4;
type Elevation = (x: number, z: number) => number;
const plaza = (ground: Elevation) => ground(336, 35);

/** Every row is parallel to the sidelines, then turns about one centre. The
 * 2002 aerial fits this within 1.5 m from the first row to the street wall. */
const bend = { x: 336.3, z: -45 };
const pit = { reach: 62, north: -146, depth: turf - 0.3 };

/** The survey smooths the hillside across the bowl, 12 m above the real field.
 * Lower the ground under the stands to just below the turf. The edge of the pit
 * lies inside the stands, so no street or neighbour moves. */
export function gradeFolsom(base: Elevation): Elevation {
  const floor = plaza(base) + pit.depth;
  const inside = (x: number, z: number) =>
    z >= pit.north && Math.hypot(x - bend.x, Math.max(0, z - bend.z)) <= pit.reach;
  const dug: Elevation = (x, z) => (inside(x, z) ? Math.min(base(x, z), floor) : base(x, z));
  return (x, z) => {
    if (Math.abs(x - bend.x) > pit.reach + 5 || z < pit.north - 5 || z > bend.z + pit.reach + 5) return base(x, z);
    // Follow the same 3 m triangles as campusSurface, so the drawn ground and
    // the walking height agree on the steep edge as well.
    const a = Math.floor(x / 3) * 3,
      b = Math.floor(z / 3) * 3,
      f = (x - a) / 3,
      g = (z - b) / 3;
    if (!inside(a, b) && !inside(a + 3, b) && !inside(a, b + 3) && !inside(a + 3, b + 3)) return base(x, z);
    return f + g < 1
      ? dug(a, b) * (1 - f - g) + dug(a + 3, b) * f + dug(a, b + 3) * g
      : dug(a + 3, b + 3) * (f + g - 1) + dug(a, b + 3) * (1 - f) + dug(a + 3, b) * (1 - g);
  };
}

// Outline of the CU buffalo, drawn by code on the street board and at midfield.
// Source: the path data of logo-main.svg, the logo file on the University's own
// website. It is a copy of official artwork, not a tracing from a photograph.
const LOGO_BUFFALO_D =
  "M58.3349 17.321L58.3005 16.9774C57.9912 14.0905 55.2281 10.8463 54.7676 10.4751L54.6851 10.4064C54.149 9.94584 52.7193 8.7155 49.8806 7.82195C48.5265 7.38892 46.8494 7.31332 46.0864 7.33394C46.0796 7.33394 46.0727 7.32706 46.0589 7.32019C45.9352 7.15523 45.6603 6.79093 45.5091 6.54349C44.7736 5.32002 43.5433 4.06218 41.8386 2.81121L41.7974 2.77684L41.7287 2.72186C41.1788 2.30258 39.5154 1.03099 36.1268 0.357391C31.5422 -0.549904 28.5798 0.474239 26.9851 1.03099L26.5246 1.1822C21.617 2.7356 19.2869 5.7393 18.7508 6.50912C18.5652 6.69471 17.2317 8.96982 16.6062 9.5953C15.0666 9.78776 11.025 10.8325 9.07982 13.142C7.97319 13.1008 6.21359 13.1282 6.19297 13.1282C5.47126 13.1832 4.85265 13.6369 4.61895 14.2967C4.57084 14.4205 4.51585 14.6335 4.51585 14.881C4.51585 15.2934 4.66019 15.8433 5.23756 16.3931C5.59498 16.7368 6.1861 17.1148 6.80471 17.4448C6.55039 18.3796 6.40605 19.6305 6.40605 20.7784C6.40605 21.287 6.44042 21.7613 6.4954 22.1874C6.21359 22.3249 5.94553 22.4693 5.76682 22.5861C5.33379 22.8817 4.4265 23.6652 3.79414 24.7444C3.38861 25.4317 3.20302 25.961 3.14804 27.2875C3.14116 27.5144 3.1068 28.2017 2.95558 28.4698C2.76312 28.7997 2.13764 29.7001 1.79397 30.1813L1.42968 30.7036C1.18223 31.0817 1.02414 31.5903 0.831687 32.2777L0.756079 32.532C0.694218 32.7176 0.467394 33.2399 0.384913 33.3843C0.103102 33.8173 0 34.3122 0 34.8208C0 35.3295 0.109975 35.8931 0.233697 36.4017C0.563622 37.7214 1.88332 39.8247 2.99682 41.5087L3.14804 41.7355L3.11367 41.6805C3.40923 42.2167 3.82163 42.5535 4.34402 42.6841C5.11384 42.8696 5.68434 42.4916 5.9524 42.306L6.08987 42.2167C6.99717 41.6599 7.48518 40.9038 7.77387 40.4502C7.77387 40.4502 7.81511 40.3952 7.84947 40.3402C7.96632 40.2577 8.1519 40.1134 8.1519 40.1134C8.71553 39.7079 9.06607 39.4467 9.30664 39.1511C10.2277 38.0376 10.6745 36.3536 10.7363 35.5563L10.7982 34.8964C10.9631 33.2193 11.0113 32.5114 11.0181 32.1333C11.0181 32.0715 11.0181 31.9477 11.0319 31.8171C11.0319 31.6865 11.1075 31.4047 11.19 31.171C11.6849 31.2948 12.3241 31.5353 12.5234 31.6522C13.1352 32.0096 14.8398 32.8482 17.4311 32.8344C20.2767 32.8207 21.8232 32.4357 22.2356 32.3189C22.8267 32.1471 24.3939 31.5491 24.3939 31.5491C24.6963 31.4185 25.1224 31.2192 25.5142 30.9167C26.9989 30.8686 28.1193 30.8686 28.9509 30.8961C28.4492 31.4391 27.968 32.1402 27.6725 33.02C27.3632 33.9273 27.157 35.1783 27.0676 36.7248C27.0264 37.4053 26.9989 37.9208 26.9989 38.3125C26.9989 39.1992 27.1295 39.5017 27.5281 39.8591L28.0986 40.3815L31.3292 39.8247L31.2604 39.8384H31.7209L32.8276 39.7835C33.5149 39.6941 34.5184 39.4398 35.2676 38.9861C36.0787 38.4981 36.8073 37.5977 36.9791 37.3846C37.1716 37.1922 37.9483 36.6079 38.2301 36.4155C38.2645 36.4017 38.5669 36.2574 38.5669 36.2574L39.5154 35.7556C39.5154 35.7556 41.2269 34.5115 41.873 33.8104C42.0792 33.5905 42.361 33.2537 42.6497 32.91C42.8078 33.1025 42.9728 33.2881 43.1446 33.4736L43.2683 33.6111C43.9832 34.4291 44.8973 34.4909 45.461 34.2985L45.5916 34.2572L45.7153 34.1885C46.1827 33.9342 47.2618 33.3293 47.6811 33.0475C47.7704 33.0062 48.011 32.9581 48.121 32.9513C48.7946 32.9513 49.4338 32.5526 49.7775 32.2158C49.75 32.2433 49.8531 32.1471 49.8531 32.1471C51.8189 30.3325 55.3518 26.9507 56.8571 24.7031C57.5582 23.6584 58.0119 22.7923 58.2456 21.4795C58.5892 19.548 58.5549 19.0669 58.3624 17.3279L58.3349 17.321ZM23.6034 30.1606C23.3697 30.2844 22.4899 30.5937 21.7888 30.793C21.1908 30.9648 19.7062 31.2329 17.4173 31.2466C15.4996 31.2535 14.0906 30.738 13.3139 30.2844C12.9152 30.0507 11.733 29.6039 11.0044 29.5214C10.7363 29.4939 10.2002 29.8376 9.93213 30.1538C9.66406 30.4699 9.45786 31.3429 9.43724 32.0165C9.41662 32.6901 9.21041 34.8758 9.16917 35.4188C9.12106 35.9618 8.76364 37.3228 8.09004 38.1407C7.89759 38.3744 7.01091 38.9586 6.74285 39.1855C6.47478 39.4123 6.15173 40.3196 5.26506 40.8626C4.85265 41.1169 4.72893 41.3162 4.50211 40.9107C4.40588 40.732 2.12389 37.4602 1.76647 36.0099C1.64963 35.5494 1.44342 34.6353 1.71149 34.2297C1.87645 33.9754 2.17201 33.2881 2.26136 33.0131C2.35072 32.7382 2.57754 31.8309 2.75625 31.5628C2.93496 31.2879 4.01409 29.7963 4.3234 29.2465C4.63957 28.7035 4.70144 27.9749 4.72893 27.3425C4.77017 26.2634 4.89389 25.9953 5.16196 25.5348C5.64997 24.6963 6.3923 24.0639 6.66037 23.8852C6.92843 23.7065 7.62265 23.3766 7.93883 23.2872C8.15878 23.2253 8.24126 22.6961 8.18627 22.538C7.78761 21.4107 8.0488 18.139 8.54369 17.2729C8.68803 17.0255 8.73615 16.5581 8.45434 16.455C7.65014 16.1663 6.7291 15.6233 6.33044 15.2521C5.88367 14.826 6.19297 14.7091 6.30982 14.7023C6.42667 14.6954 9.07982 14.7023 9.2654 14.7023C9.47848 14.716 9.85652 14.661 9.97337 14.5029C11.7605 12.0354 16.4619 10.915 17.8297 10.695L16.3382 20.7853L18.902 23.8646H23.2254L22.6549 27.7274L24.2701 29.8376C23.9883 29.9957 23.6928 30.1057 23.6034 30.1538V30.1606ZM56.6647 21.1977C56.4791 22.2631 56.1079 22.9435 55.5237 23.8165C53.7435 26.4696 48.7327 30.9992 48.6296 31.1023C48.5265 31.2054 48.2584 31.3704 48.0591 31.3704C47.8598 31.3704 47.1518 31.4735 46.815 31.714C46.4782 31.9546 44.9317 32.8 44.9317 32.8C44.9317 32.8 44.698 32.8688 44.4299 32.5595C44.1619 32.257 43.3852 31.4735 43.2202 30.8961C43.1584 30.683 42.7185 30.1469 42.2786 30.793C42.0242 31.1779 41.1719 32.2227 40.6977 32.7313C40.2234 33.2399 38.8143 34.2985 38.5806 34.4634C38.3469 34.6353 37.5702 34.9446 37.3709 35.0751C37.1716 35.2126 35.9894 36.0649 35.7557 36.3674C35.522 36.6698 34.9446 37.3228 34.4428 37.6252C33.9411 37.9345 33.1644 38.1338 32.6282 38.2026C32.0921 38.2713 31.281 38.2026 30.9786 38.2713C30.6762 38.34 28.5935 38.6768 28.5935 38.6768C28.5935 38.6768 28.5798 35.3913 29.164 33.508C29.6245 32.0371 30.4906 31.2192 31.4116 30.7724H35.9687L39.0824 27.7618L40.7801 16.2625H42.038L42.5329 12.9427H37.096L35.0477 26.7858H27.0126L27.4457 23.8646H30.8137L34.0442 20.8128L34.7109 16.2832H30.6212L30.0851 19.8986H28.0299L29.054 12.9908H23.5965L23.1085 16.2763H24.3595L23.8234 19.8986H20.7234L22.2356 9.70527H31.6316L31.1436 13.0045H35.2058L35.8106 8.91483L33.5287 5.77366H21.5345C22.6549 4.74952 24.4351 3.50543 27.0126 2.69436C28.3461 2.27508 31.1436 0.982874 35.8244 1.91079C39.0893 2.55689 40.4983 3.78037 40.8695 4.0553C41.2407 4.32337 43.1927 5.72555 44.1619 7.35456C44.3956 7.75322 44.8698 8.37183 45.0004 8.50929C45.1379 8.64676 45.7084 8.95607 45.9765 8.91483C46.2102 8.88046 48.066 8.90108 49.4063 9.32036C52.1969 10.207 53.441 11.4305 53.7778 11.7054C54.1146 11.9804 56.486 14.8466 56.7403 17.1492C56.9396 19.0188 57.0083 19.2937 56.6715 21.1977H56.6647Z";
const LOGO_SILHOUETTE_D = LOGO_BUFFALO_D.slice(0, LOGO_BUFFALO_D.indexOf("M23.6034"));
const LOGO_REG_OUTER_D =
  "M42.4366 35.1646C41.6256 35.1646 40.9382 35.8176 40.9382 36.6974C40.9382 37.5772 41.6599 38.2301 42.4366 38.2301C43.3096 38.2301 43.9488 37.5153 43.9488 36.6974C43.9488 35.8244 43.2821 35.1577 42.4366 35.1577V35.1646ZM42.4366 38.0927C41.6874 38.0927 41.0688 37.4878 41.0688 36.6974C41.0688 35.9069 41.6874 35.3021 42.4366 35.3021C43.2271 35.3021 43.8113 35.9275 43.8113 36.7042C43.8113 37.4809 43.234 38.0995 42.4435 38.0995L42.4366 38.0927Z";
const LOGO_REG_INNER_D =
  "M42.7803 36.6767C43.1171 36.5874 43.1721 36.3537 43.1721 36.2162C43.1721 36.0375 43.0758 35.8382 42.8696 35.7694C42.7528 35.7282 42.6222 35.7213 42.4229 35.7213H41.8043V37.6596H42.1411V36.7867C42.6222 36.7867 42.6428 36.8279 42.7047 37.2335C42.7459 37.474 42.7528 37.5428 42.8078 37.6527H43.1927C43.1102 37.4809 43.0896 37.3434 43.0484 37.0754C43.014 36.8623 42.959 36.7455 42.7803 36.6698V36.6767ZM42.4229 36.5118H42.1411V35.9894H42.3541C42.5603 35.9894 42.6222 35.9894 42.6909 36.0169C42.794 36.065 42.8284 36.1681 42.8284 36.2437C42.8284 36.5118 42.5603 36.5118 42.4229 36.5118Z";
const LOGO_HORN_D =
  "M48.121 21.4246C48.3959 20.9984 48.664 19.61 48.664 19.61C48.8083 18.9295 49.317 17.4861 50.4373 15.5409C50.5198 15.3966 50.5061 15.3484 50.4648 15.3347C50.403 15.3209 50.2861 15.3759 50.238 15.4034C50.2242 15.4034 50.2174 15.4103 50.2174 15.4103C49.0558 16.0152 45.7084 17.8435 45.6397 20.7991C45.6397 20.7991 45.7015 22.1669 47.0693 22.105C47.0693 22.105 47.6742 22.105 48.121 21.4246Z";

// Street-facing Daktronics cladding: corrugated metal, COLORADO BUFFALOES, the
// buffalo and the two dark outward screens. Bands, letters and screens are
// placed from the south photograph.
function display() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 640;
  const g = canvas.getContext("2d")!;
  const gold = "#cfb87c",
    black = "#121214";
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const type = (text: string, x: number, y: number, width: number, size: number, color: string) => {
    g.save();
    g.translate(x, y);
    g.font = "italic 900 " + size + "px Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.scale(width / g.measureText(text).width, 1);
    g.fillText(text, 0, 0);
    g.restore();
  };
  rect(0, 0, 2048, 640, "#9a9894");
  for (let x = 0; x < 2048; x += 11) {
    rect(x, 0, 5, 640, "#b7b5b1");
    rect(x + 5, 0, 2, 640, "#7d7b78");
  }
  rect(720, 0, 608, 640, "#c9c7c2");
  for (let x = 720; x < 1328; x += 11) {
    rect(x, 0, 5, 640, "#d5d3ce");
    rect(x + 5, 0, 2, 640, "#b0aea9");
  }
  rect(0, 0, 2048, 130, "#d8d6d1");
  rect(0, 126, 2048, 6, "#8b8986");
  for (const x of [702, 1328]) rect(x, 130, 18, 438, black);
  rect(0, 568, 2048, 72, "#141416");
  type("COLORADO BUFFALOES", 1026, 72, 800, 104, "#f4f1ea");
  type("COLORADO BUFFALOES", 1024, 68, 800, 104, black);
  type("FOLSOM FIELD", 1024, 606, 268, 52, gold);
  g.save();
  g.translate(1024, 356);
  const sx = 8;
  // Compensate for the 38.4x13.6 panel vs 2048x640 canvas ratio so the mark stays 1:1 in 3D.
  const sy = (sx * (640 / 13.6)) / (2048 / 38.4);
  g.scale(sx, sy);
  g.translate(-29.25, -21.36);
  g.shadowColor = "rgba(0, 0, 0, 0.34)";
  g.shadowBlur = 10;
  g.shadowOffsetY = 5;
  g.fillStyle = black;
  g.fill(new Path2D(LOGO_SILHOUETTE_D));
  g.shadowColor = "transparent";
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  g.fillStyle = gold;
  g.fill(new Path2D(LOGO_BUFFALO_D));
  g.fillStyle = "#ffffff";
  g.fill(new Path2D(LOGO_HORN_D));
  g.fillStyle = black;
  g.fill(new Path2D(LOGO_REG_OUTER_D));
  g.fill(new Path2D(LOGO_REG_INNER_D));
  g.restore();
  for (const x of [323, 1725]) {
    rect(x - 238, 265, 476, 246, "#070709");
    rect(x - 230, 273, 460, 230, "#0c0c10");
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const panel = new PlaneGeometry(38.4, 13.6, 32, 1);
  const p = panel.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setZ(i, -0.009 * p.getX(i) ** 2);
  panel.computeVertexNormals();
  return new Mesh(panel, new MeshStandardMaterial({ map, roughness: 0.58, metalness: 0.22 }));
}

// Original running-bond brick, drawn on canvas. Photographs stay references.
function brickFinish() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#6a5648";
  g.fillRect(0, 0, 256, 256);
  const brickW = 28,
    brickH = 12,
    mortar = 2;
  for (let row = 0, y = 0; y < 256; row++, y += brickH + mortar) {
    const shift = row % 2 ? brickW / 2 : 0;
    for (let x = -brickW; x < 256 + brickW; x += brickW + mortar) {
      const tone = 78 + ((row * 19 + x * 11) % 28);
      const warm = (row * 7 + x * 3) % 5;
      g.fillStyle = `rgb(${tone + 52 + warm * 4},${tone + 14 + warm},${tone - 6})`;
      g.fillRect(x + shift, y, brickW, brickH);
    }
  }
  // The street photograph shows a browner brick than the campus red.
  settle(g, 0x764a3d, 0.95);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, roughness: 0.9, metalness: 0.02 });
}

function clubLegend() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#1b1b1e";
  g.font = "700 118px Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("UNIVERSITY OF COLORADO", 1024, 128);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, transparent: true, roughness: 0.58, metalness: 0.12 });
}

/** The whole field is one painted sheet, so no line can fight the grass. */
const sheet = { left: 305.1, right: 367.5, north: -149, south: -17 };
function fieldPaint() {
  const scale = 24;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((sheet.right - sheet.left) * scale);
  canvas.height = Math.round((sheet.south - sheet.north) * scale);
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  g.translate(-sheet.left, -sheet.north);
  const [[left, top], , [right, bottom]] = folsomPitch;
  const mid = (left + right) / 2;
  const yard = 0.9144;
  const halfway = (top + bottom) / 2;
  const north = halfway - 50 * yard,
    south = halfway + 50 * yard;
  const white = "#eef0e4",
    gold = "#b5a65f",
    dark = "#22301f";
  // Green carpet surrounds the grass on every side.
  g.fillStyle = "#3b7c5c";
  g.fillRect(sheet.left, sheet.north, sheet.right - sheet.left, sheet.south - sheet.north);
  g.fillStyle = "#4b7439";
  g.fillRect(left - 2, top - 1.6, right - left + 4, bottom - top + 3.4);
  // Mowing follows the five-yard lines, as in the 2007 stand photograph.
  g.fillStyle = "#53803f";
  for (let i = 0; i < 24; i += 2) g.fillRect(left, north + (i - 2) * 5 * yard, right - left, 5 * yard);
  g.fillStyle = white;
  // The sideline and end line are painted wide. Goal lines are 8 inches.
  for (const x of [left - 0.9, right]) g.fillRect(x, top - 0.9, 0.9, bottom - top + 1.8);
  for (const z of [top - 0.9, bottom]) g.fillRect(left, z, right - left, 0.9);
  for (let i = 0; i <= 20; i++) {
    const w = i % 20 ? 0.12 : 0.22;
    g.fillRect(left, north + i * 5 * yard - w / 2, right - left, w);
  }
  for (let i = 1; i < 100; i++) {
    if (i % 5 === 0) continue;
    const z = north + i * yard - 0.05;
    for (const x of [left + 0.1, right - 0.7, mid - 6.1 - 0.6, mid + 6.1]) g.fillRect(x, z, 0.6, 0.1);
  }
  const label = (text: string, x: number, z: number, turn: number, width: number, height: number, font: string, outline = false) => {
    g.save();
    g.translate(x, z);
    g.rotate(turn);
    g.font = font.replace("SIZE", "100px");
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    const box = g.measureText(text);
    const tall = box.actualBoundingBoxAscent;
    g.scale(width / box.width, height / tall);
    g.translate(0, tall / 2);
    if (outline) {
      g.lineJoin = "miter";
      g.strokeStyle = dark;
      g.lineWidth = 11;
      g.strokeText(text, 0, 0);
      g.strokeStyle = white;
      g.lineWidth = 5;
      g.strokeText(text, 0, 0);
    }
    g.fillStyle = outline ? gold : white;
    g.fillText(text, 0, 0);
    g.restore();
  };
  // Numbers stand between seven and nine yards in and read from their own sideline.
  for (let i = 1; i < 10; i++) {
    const n = String(10 * Math.min(i, 10 - i));
    const z = north + i * 10 * yard;
    for (const side of [-1, 1]) {
      const x = side < 0 ? left + 8 * yard : right - 8 * yard;
      const turn = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      for (const k of [0, 1]) label(n[k], x, z - side * (k ? 0.95 : -0.95), turn, 1.15, 1.83, "700 SIZE Georgia, serif");
      if (i === 5) continue;
      const to = i < 5 ? -1 : 1;
      g.beginPath();
      g.moveTo(x - 0.24, z + to * 1.75);
      g.lineTo(x + 0.24, z + to * 1.75);
      g.lineTo(x, z + to * 2.6);
      g.fill();
    }
  }
  // End zone letters measure 40 m by 7 m and read from inside the field.
  label("BUFFALOES", mid, south + 4.9 * yard, Math.PI, 39.6, 7, "900 SIZE Arial, sans-serif", true);
  label("BUFFALOES", mid, north - 4.9 * yard, 0, 39.6, 7, "900 SIZE Arial, sans-serif", true);
  // Midfield buffalo: 13.1 m long and 9.4 m tall in the 2008 and 2016 photographs.
  // It stands on the west sideline's view, head to the south.
  g.save();
  g.translate(mid, halfway);
  g.rotate(Math.PI / 2);
  g.scale(13.1 / 58.5, 13.1 / 58.5);
  g.translate(-29.25, -21.36);
  g.fillStyle = dark;
  g.fill(new Path2D(LOGO_SILHOUETTE_D));
  g.fillStyle = gold;
  g.fill(new Path2D(LOGO_BUFFALO_D));
  g.fillStyle = white;
  g.fill(new Path2D(LOGO_HORN_D));
  g.restore();
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 16;
  const plane = new PlaneGeometry(sheet.right - sheet.left, sheet.south - sheet.north).rotateX(-Math.PI / 2);
  plane.translate((sheet.left + sheet.right) / 2, turf, (sheet.north + sheet.south) / 2);
  const mesh = new Mesh(plane, new MeshStandardMaterial({ map, roughness: 0.94 }));
  mesh.receiveShadow = true;
  return mesh;
}

/** Black bank behind the south end zone, lettered to be read from the field. */
function apron() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 320;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#26272b";
  g.fillRect(0, 0, 2048, 320);
  g.font = "900 150px Arial, sans-serif";
  g.textAlign = "center";
  g.fillStyle = "#d3c39a";
  g.strokeStyle = "#0e0e10";
  g.lineWidth = 8;
  [..."COLORADO"].forEach((letter, i) => {
    const x = 1024 + (i - 3.5) * 158;
    g.strokeText(letter, x, 236);
    g.fillText(letter, x, 236);
  });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  // The field edge comes to a shallow point at (335.9, -20.3) in the survey.
  const point: number[] = [],
    uv: number[] = [];
  const count = 36,
    outer = 36;
  const ring = (i: number) => {
    const a = (i / count - 0.5) * 2 * 1.36;
    const u = Math.sin(a),
      v = Math.cos(a);
    // Ray from the turning centre to the two straight edges of the field.
    const inner = Math.min(outer - 0.4, 24.7 / (v + 0.262 * Math.abs(u)));
    return { a, u, v, inner };
  };
  const push = (r: ReturnType<typeof ring>, s: number) => {
    // The inner edge lies on the carpet and the outer edge meets the first row.
    const rise = s === outer ? 2.5 : 0;
    point.push(bend.x + r.u * s, turf + 0.02 + rise, bend.z + r.v * s);
    uv.push(0.5 - r.a / 2.9, (s - 24) / (outer - 24));
  };
  for (let i = 0; i < count; i++) {
    const p = ring(i),
      q = ring(i + 1);
    for (const [r, s] of [
      [p, p.inner],
      [p, outer],
      [q, q.inner],
      [q, q.inner],
      [p, outer],
      [q, outer],
    ] as const)
      push(r, s);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(point, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ map, roughness: 0.9 }));
  mesh.receiveShadow = true;
  return mesh;
}

/** One place along the bowl. `u` and `v` point away from the field. */
type Station = { x: number; z: number; u: number; v: number };
const straight = (side: number, z: number): Station => ({ x: bend.x, z, u: side, v: 0 });
const turn = (a: number): Station => ({ x: bend.x, z: bend.z, u: Math.sin(a), v: Math.cos(a) });

// Street wall, as a distance from the turning centre. The survey ring also
// follows the board that overhangs it, so skip those points.
const street = folsomOutline
  .slice(0, 29)
  .filter(([x, z]) => !(x > 320.5 && x < 352.72 && z > 31))
  .map(([x, z]) => [Math.atan2(x - bend.x, z - bend.z), Math.hypot(x - bend.x, z - bend.z)]);
function rim(a: number) {
  let i = 0;
  while (i < street.length - 2 && street[i + 1][0] < a) i++;
  const [a0, r0] = street[i],
    [a1, r1] = street[i + 1];
  return r0 + (r1 - r0) * Math.max(0, Math.min(1, (a - a0) / (a1 - a0)));
}
const curb = (a: number): Point => [bend.x + rim(a) * Math.sin(a), bend.z + rim(a) * Math.cos(a)];

export function createFolsom(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "folsom-field";
  const level = plaza(ground);
  group.position.y = level;
  const grade = (x: number, z: number) => ground(x, z) - level;
  const walls: BufferGeometry[] = [];
  const roofs: BufferGeometry[] = [];
  const cladding: BufferGeometry[] = [];
  const matrices: Matrix4[] = [],
    colors: Color[] = [];
  const limestone = 0xc5af93,
    pale = 0xd8d0bd,
    black = 0x232125,
    steel = 0x4f4b48,
    frame = 0x8d8176,
    glass = 0x384752,
    concrete = 0xc2bcb0,
    iron = 0x1b1b1e,
    panel = 0xb9b7b3,
    silver = 0xb9b8b4,
    plank = 0xb8b09d,
    chair = 0x34343a,
    gold = 0xb59b55,
    rose = 0xa87b6c;
  function box(x: number, y: number, z: number, w: number, h: number, d: number, tint: number, a = 0) {
    matrices.push(
      new Matrix4()
        .makeRotationY(a)
        .scale(new Vector3(w, h, d))
        .setPosition(x, y, z),
    );
    colors.push(new Color(tint));
  }
  type Bay = (s: number, y: number, offset: number, w: number, h: number, d: number, tint: number) => void;
  /** A vertical face from one plan point to the next, seen with `a` on the left. */
  const face = ([ax, az]: Point, [bx, bz]: Point) => {
    const span = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(az - bz, bx - ax);
    const c = Math.cos(yaw),
      n = Math.sin(yaw);
    const X = (ax + bx) / 2,
      Z = (az + bz) / 2;
    const bay: Bay = (s, y, offset, w, h, d, tint) => box(X + c * s + n * offset, y, Z - n * s + c * offset, w, h, d, tint, yaw);
    const place = (geometry: BufferGeometry, s = 0, y = 0, offset = 0) =>
      geometry.rotateY(yaw).translate(X + c * s + n * offset, y, Z - n * s + c * offset);
    const mass = (s: number, y0: number, y1: number, offset: number, w: number, d: number, to = walls) =>
      to.push(place(new BoxGeometry(w, y1 - y0, d), s, (y0 + y1) / 2, offset).toNonIndexed());
    return { span, yaw, X, Z, bay, place, mass };
  };

  // Painted parts that are not boxes share one mesh with vertex colors.
  const point: number[] = [],
    paint: number[] = [];
  const mix = new Color();
  const corner = (p: Station, s: number, y: number) => point.push(p.x + p.u * s, y, p.z + p.v * s);
  const tinted = (count: number, tint: number) => {
    mix.set(tint);
    for (let i = 0; i < count; i++) paint.push(mix.r, mix.g, mix.b);
  };
  type Profile = readonly [s: number, y: number];
  /** Sweep one edge of the section along the bowl. An edge that climbs or
   * runs away from the field faces the field or the sky. */
  const skin = (path: Station[], [s0, y0]: Profile, [s1, y1]: Profile, tint: number) => {
    for (let i = 0; i + 1 < path.length; i++) {
      const p = path[i],
        q = path[i + 1];
      corner(p, s0, y0), corner(p, s1, y1), corner(q, s0, y0);
      corner(q, s0, y0), corner(p, s1, y1), corner(q, s1, y1);
      tinted(6, tint);
    }
  };
  /** Close the cut end of a stand down to a level base, drawn from both sides. */
  const cheek = (p: Station, outline: Profile[], base: number, tint: number) => {
    for (let i = 0; i + 1 < outline.length; i++) {
      const [s0, y0] = outline[i],
        [s1, y1] = outline[i + 1];
      for (const [a, b] of [
        [0, 1],
        [1, 0],
      ]) {
        const s = [s0, s1],
          y = [y0, y1];
        corner(p, s[a], base), corner(p, s[b], base), corner(p, s[b], y[b]);
        corner(p, s[a], base), corner(p, s[b], y[b]), corner(p, s[a], y[a]);
        tinted(6, tint);
      }
    }
  };
  const solid = (geometry: BufferGeometry, tint: number) => {
    const p = (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position");
    for (let i = 0; i < p.count; i++) point.push(p.getX(i), p.getY(i), p.getZ(i));
    tinted(p.count, tint);
  };
  const archShape = (w: number, h: number) => {
    const shape = new Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, h - w / 2);
    shape.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    return shape;
  };
  const extrude = (shape: Shape, depth: number) =>
    new ExtrudeGeometry(shape, { bevelEnabled: false, depth, curveSegments: 7 });
  /** Dark opening with a stone surround standing proud of the wall. */
  const arch = (at: ReturnType<typeof face>, s: number, y: number, offset: number, w: number, h: number, stone: number) => {
    solid(at.place(extrude(archShape(w, h), 0.06), s, y, offset), 0x17181b);
    const surround = archShape(w + 0.8, h + 0.4);
    const hole = new Path();
    hole.setFromPoints(archShape(w, h).getPoints(7));
    surround.holes.push(hole);
    solid(at.place(extrude(surround, 0.18), s, y, offset), stone);
  };

  // ---- Field ------------------------------------------------------------
  group.add(fieldPaint(), apron());
  const [[left, top], , [right, bottom]] = folsomPitch;
  const mid = (left + right) / 2;
  // White goalposts on a padded gooseneck, 3.05 m bar and 5.64 m between uprights.
  for (const [z, away] of [
    [top, -1],
    [bottom, 1],
  ]) {
    box(mid, turf + 1, z + away * 1.7, 0.5, 2, 0.5, 0x1d1d20);
    box(mid, turf + 2.5, z + away * 1.7, 0.16, 1.2, 0.16, 0xf2f1ec);
    box(mid, turf + 3.05, z + away * 0.85, 0.16, 0.16, 1.86, 0xf2f1ec);
    box(mid, turf + 3.05, z, 5.74, 0.13, 0.13, 0xf2f1ec);
    for (const side of [-2.82, 2.82]) box(mid + side, turf + 8.3, z, 0.1, 10.6, 0.1, 0xf2f1ec);
  }
  // The carpet runs on to the black wall where the first straight rows stop.
  for (const x of [302.6, 370])
    solid(new PlaneGeometry(5.2, 30).rotateX(-Math.PI / 2).translate(x, turf - 0.01, -38), 0x3b7c5c);
  // Paved landings meet the surveyed ramps on both sides of Dal Ward.
  for (const [x0, x1] of [
    [304.9, 313.2],
    [313.2, 359.6],
    [359.6, 367.9],
  ]) {
    let y = -Infinity;
    for (let x = x0; x <= x1; x += 1) for (const z of [-149.5, -147]) y = Math.max(y, grade(x, z));
    box((x0 + x1) / 2, (y + 0.06 + turf - 1) / 2, -146, x1 - x0, y + 0.06 - turf + 1, 5.4, 0x77787a);
  }

  // ---- Seating ----------------------------------------------------------
  type Section = { path: Station[]; tint: number; first: number };
  const rad = Math.PI / 180;
  /** Split a run into wedges with a concrete stair between neighbours. */
  const cut = (from: number, to: number, step: number, at: (t: number) => Station) => {
    const count = Math.max(1, Math.ceil(Math.abs(to - from) / step - 1e-6));
    return [...Array(count + 1).keys()].map((i) => at(from + ((to - from) * i) / count));
  };
  const walk = 0.8; // Walkway between the tiers, close to the plaza outside.
  const lower = { rows: 36, start: 31.2, tread: 0.8, foot: turf + 1.3 };
  /** The lower rows start shallow and steepen toward the walkway. */
  const lowerY = (i: number) => {
    const t = i / lower.rows;
    return lower.foot + (walk - lower.foot) * (0.72 * t + 0.28 * t * t);
  };
  const lowerS = (i: number) => lower.start + i * lower.tread;
  // Section joints come from the 2002 aerial. The benches alternate between
  // bare aluminium and tan planks. Aisles fall on the joints.
  const lowerRun: Section[] = [];
  const joints = [-167, -151, -135, -119, -102.6, -86.8, -70.6, -54.2];
  const aisle = 0.6;
  joints.forEach((z, i) => {
    const tint = i % 2 ? plank : silver;
    const first = z < -160 ? 9 : 0;
    const end = i + 1 < joints.length ? joints[i + 1] : -45;
    if (i) lowerRun.push({ path: [straight(-1, z - aisle), straight(-1, z + aisle)], tint: concrete, first });
    const path = [straight(-1, i ? z + aisle : z), straight(-1, end - (end === -45 ? 0 : aisle))];
    lowerRun.push({ path, tint, first });
  });
  lowerRun.push({ path: cut(-90 * rad, -83 * rad, 4.5 * rad, turn), tint: plank, first: 0 });
  const wedge = 0.75 * rad;
  for (let k = -3; k < 3; k++) {
    const a = k * 27 * rad;
    lowerRun.push({ path: [turn(a - (k === -3 ? 2 * rad : wedge)), turn(a + wedge)], tint: concrete, first: 6 });
    lowerRun.push({ path: cut(a + wedge, a + 27 * rad - wedge, 4.3 * rad, turn), tint: k % 2 ? silver : plank, first: 6 });
  }
  lowerRun.push({ path: [turn(81 * rad - wedge), turn(83 * rad)], tint: concrete, first: 6 });
  lowerRun.push({ path: cut(83 * rad, 90 * rad, 4.5 * rad, turn), tint: silver, first: 0 });
  const eastJoints = [-54.2, -70.6, -86.8, -102.6, -119, -140];
  eastJoints.forEach((z, i) => {
    const start = i ? eastJoints[i - 1] - aisle : -45;
    const last = i === eastJoints.length - 1;
    lowerRun.push({ path: [straight(1, start), straight(1, last ? z : z + aisle)], tint: i % 2 ? plank : silver, first: 0 });
    if (!last) lowerRun.push({ path: [straight(1, z + aisle), straight(1, z - aisle)], tint: concrete, first: 0 });
  });
  const shade = (tint: number, k: number) => new Color(tint).multiplyScalar(k).getHex();
  for (const { path, tint, first } of lowerRun) {
    // Black field wall in front of the first row.
    skin(path, [lowerS(first), turf - 0.4], [lowerS(first), lowerY(first)], black);
    for (let i = first; i < lower.rows; i++) {
      skin(path, [lowerS(i), lowerY(i)], [lowerS(i + 1), lowerY(i)], tint);
      skin(path, [lowerS(i + 1), lowerY(i)], [lowerS(i + 1), lowerY(i + 1)], shade(tint, 0.72));
    }
    const back = lowerS(lower.rows);
    skin(path, [back, walk], [back + 2.6, walk], concrete);
    // A low painted wall guards the walkway from the last row.
    skin(path, [back + 0.02, walk], [back + 0.02, walk + 0.95], gold);
    skin(path, [back + 0.02, walk + 0.95], [back + 0.16, walk + 0.95], gold);
    skin(path, [back + 0.16, walk + 0.95], [back + 0.16, walk], gold);
  }
  const steps = (from: number, to: number, s: (i: number) => number, y: (i: number) => number): Profile[] => {
    const out: Profile[] = [];
    for (let i = from; i < to; i++) out.push([s(i), y(i)], [s(i + 1), y(i)]);
    return out;
  };
  cheek(straight(-1, -167), [...steps(9, 36, lowerS, lowerY), [62.4, walk]], turf - 1, concrete);
  cheek(straight(-1, -151 - aisle), steps(0, 9, lowerS, lowerY), turf - 1, concrete);
  cheek(straight(1, -140), [...steps(0, 36, lowerS, lowerY), [62.4, walk]], turf - 1, concrete);
  for (const a of [-83, 83]) cheek(turn(a * rad), steps(0, 6, lowerS, lowerY), turf - 0.4, black);

  const upper = { start: 62.4, tread: 0.8, foot: 2.8, rise: 0.44 };
  const upperY = (i: number) => upper.foot + i * upper.rise;
  const upperS = (i: number) => upper.start + i * upper.tread;
  const westEnd = -79 * rad,
    corner59 = 59 * rad;
  const southRows = 16,
    eastRows = 27;
  type Tier = { path: Station[]; tint: number; rows: number };
  const upperRun: Tier[] = [];
  const share = (corner59 - westEnd) / 10;
  for (let k = 0; k < 10; k++) {
    const a = westEnd + k * share;
    const from = k ? a + wedge * 0.8 : a,
      to = k < 9 ? a + share - wedge * 0.8 : a + share;
    if (k) upperRun.push({ path: [turn(a - wedge * 0.8), turn(from)], tint: concrete, rows: southRows });
    upperRun.push({ path: cut(from, to, 4.4 * rad, turn), tint: k === 4 || k === 7 ? 0xa9a8a5 : silver, rows: southRows });
  }
  // Sections 214 to 220 under the east club, north end at z = -130.5.
  const eastEnd = -130.5;
  // Section joints and seat colors are read from the 2007 stand photograph.
  upperRun.push({ path: cut(corner59, 70.6 * rad, 4.4 * rad, turn), tint: plank, rows: eastRows });
  upperRun.push({ path: [turn(70.6 * rad), turn(71.5 * rad)], tint: concrete, rows: eastRows });
  upperRun.push({ path: cut(71.5 * rad, 90 * rad, 4.4 * rad, turn), tint: silver, rows: eastRows });
  for (let k = 0; k < 5; k++) {
    const z = -45.6 - k * 15.9;
    const next = k < 4 ? z - 15.9 + aisle : eastEnd;
    upperRun.push({ path: [straight(1, z + aisle), straight(1, z - aisle)], tint: concrete, rows: eastRows });
    upperRun.push({ path: [straight(1, z - aisle), straight(1, next)], tint: k % 2 ? silver : plank, rows: eastRows });
  }
  for (const { path, tint, rows } of upperRun) {
    skin(path, [upper.start, walk], [upper.start, upper.foot], gold);
    for (let i = 0; i < rows; i++) {
      skin(path, [upperS(i), upperY(i)], [upperS(i + 1), upperY(i)], tint);
      if (i + 1 < rows) skin(path, [upperS(i + 1), upperY(i)], [upperS(i + 1), upperY(i + 1)], shade(tint, 0.72));
    }
  }
  // Vomitories open on to the walkway through the front of the upper tier.
  const doors = [-66, -50, -34, -18, 0, 18, 34, 50, 66].map((a) => turn(a * rad));
  for (const p of [...doors, ...[-50.6, -68, -85.8, -103, -120].map((z) => straight(1, z))]) {
    const yaw = Math.atan2(p.u, p.v);
    box(p.x + p.u * 63.4, 2.35, p.z + p.v * 63.4, 2.6, 3.1, 2.4, black, yaw);
  }
  // Concrete runs from the last south row to the back of the street wall.
  const deckY = upperY(southRows - 1);
  for (const { path } of upperRun.slice(0, 19))
    for (let i = 0; i + 1 < path.length; i++) {
      const [p, q] = [path[i], path[i + 1]];
      const sp = rim(Math.atan2(p.u, p.v)),
        sq = rim(Math.atan2(q.u, q.v)),
        s = upperS(southRows);
      corner(p, s, deckY), corner(p, sp, deckY), corner(q, s, deckY);
      corner(q, s, deckY), corner(p, sp, deckY), corner(q, sq, deckY);
      tinted(6, concrete);
    }
  cheek(turn(westEnd), [...steps(0, southRows, upperS, upperY), [rim(westEnd), deckY]], -1.5, 0xb7a58f);

  // Seats in front of Dal Ward, from the 2016 end-zone photograph: dark chairs in the
  // middle, a suite of pale tiers with black fronts on each side and stairs between.
  // The top row meets the foot of Dal Ward's lower windows.
  const north = { x0: 313.3, x1: 359.4, z0: -149, z1: -168.3, y0: -9.4, y1: -5.98 };
  const ledge = 0xd2cfc6,
    fascia = 0x26262a;
  const block = (x0: number, x1: number, z0: number, z1: number, top: number, tint: number) =>
    box((x0 + x1) / 2, (top + turf - 1) / 2, (z0 + z1) / 2, x1 - x0, top - turf + 1, z0 - z1, tint);
  const terraces = 5;
  for (let i = 0; i < terraces; i++) {
    const deep = (north.z0 - north.z1) / terraces;
    const z = north.z0 - i * deep;
    const y = north.y0 + ((north.y1 - north.y0) * i) / (terraces - 1);
    for (const [x0, x1] of [
      [north.x0, 323],
      [350.7, north.x1],
    ]) {
      block(x0, x1, z, z - deep, y, ledge);
      if (!i) continue;
      box((x0 + x1) / 2, y, z, x1 - x0, 0.6, 0.12, fascia);
      box((x0 + x1) / 2, y + 0.33, z, x1 - x0, 0.07, 0.4, ledge);
    }
    for (const x of [north.x0, north.x1]) block(x - 0.15, x + 0.15, z, z - deep, y + 0.3, black);
  }
  const chairs = { rows: 18, z1: -166.9 };
  for (let i = 0; i < chairs.rows; i++) {
    const deep = (north.z0 - chairs.z1) / chairs.rows;
    const z = north.z0 - i * deep;
    const y = north.y0 + ((north.y1 - north.y0) * i) / (chairs.rows - 1);
    block(324.5, 349.3, z, z - deep, y, i % 2 ? 0x5a5c61 : 0x4c4e53);
    for (const [x0, x1] of [
      [323, 324.5],
      [336.1, 337.3],
      [349.3, 350.7],
    ])
      block(x0, x1, z + 0.02, z - deep, y + 0.03, concrete);
  }
  // Walk behind the chairs, up to the recessed middle of the building, and its rail.
  block(322.9, 350.7, chairs.z1, -170.5, north.y1, concrete);
  for (const y of [0.5, 0.95]) box(336.9, north.y1 + y, chairs.z1 - 0.1, 24.8, 0.06, 0.06, black);
  for (let i = 0; i <= 12; i++) box(324.5 + i * 2.066, north.y1 + 0.48, chairs.z1 - 0.1, 0.06, 0.95, 0.06, black);
  block(north.x0, north.x1, north.z0 + 0.35, north.z0 + 0.05, north.y0 + 0.15, black);

  // The terrace below Champions Center faces south-west and rises to its lowest
  // openings. The plan is solved from the 2016 west-stand photograph. Heights come from
  // that picture and the end-zone one solved together, to about 0.7 m. The twelve rows
  // are counted.
  const spot = ([x, z]: Point, y: number) => point.push(x, y, z);
  const quad = (a: Point, b: Point, ya: number, c: Point, d: Point, yc: number, tint: number) => {
    spot(a, ya), spot(b, ya), spot(c, yc);
    spot(a, ya), spot(c, yc), spot(d, yc);
    tinted(6, tint);
  };
  const between = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const tiers = { low: [[368.2, -148.3], [378.5, -139.4]], high: [[372.8, -163.5], [398.5, -139.4]], y0: -4.4, deck: 4.93, rows: 12 } as {
    low: Point[];
    high: Point[];
    y0: number;
    deck: number;
    rows: number;
  };
  const edge = (t: number, s: number) => between(between(tiers.low[0], tiers.high[0], t), between(tiers.low[1], tiers.high[1], t), s);
  const rise = (tiers.deck - tiers.y0) / tiers.rows;
  // Stairs at both ends, and two inside that stop above the second row.
  const stairs = [0, 0.035, 0.31, 0.35, 0.65, 0.69, 0.97, 1];
  for (let i = 0; i <= tiers.rows; i++) {
    const y = tiers.y0 + rise * i;
    const [t, u] = [i / tiers.rows, (i + 1) / tiers.rows];
    for (let k = 0; k < 7; k++) {
      const [a, b] = [stairs[k], stairs[k + 1]];
      if (k % 2 === 0 && (k === 0 || k === 6 || i > 1)) {
        quad(edge(t, a), edge(t, b), y - rise, edge(t, b), edge(t, a), y, 0x9d978c);
        if (i < tiers.rows) quad(edge(t, a), edge(t, b), y, edge(u, b), edge(u, a), y, concrete);
        continue;
      }
      // A black front with a pale counter runs before every row.
      const v = t + 0.2 / tiers.rows;
      quad(edge(t, a), edge(t, b), y - rise, edge(t, b), edge(t, a), y + 0.21, fascia);
      quad(edge(t, a), edge(t, b), y + 0.21, edge(t, b), edge(t, a), y + 0.3, ledge);
      quad(edge(t, a), edge(t, b), y + 0.3, edge(v, b), edge(v, a), y + 0.3, ledge);
      quad(edge(v, b), edge(v, a), y, edge(v, a), edge(v, b), y + 0.3, fascia);
      if (i < tiers.rows) quad(edge(t, a), edge(t, b), y, edge(u, b), edge(u, a), y, chair);
    }
  }
  // Level walk between the last row and the building.
  const bendAt: Point = [375.25, -171.16];
  const walkway = new Shape(
    (
      [bendAt, tiers.high[0], tiers.high[1], [409.31, -147.94], [406.61, -159.7], [394.98, -171.94], [379.78, -179.61]] as Point[]
    ).map(([x, z]) => new Vector2(x, -z)),
  );
  solid(extrude(walkway, 0.3).rotateX(-Math.PI / 2).translate(0, tiers.deck - 0.3, 0), concrete);
  // Small landing between the first row and the end of the east stand.
  const landing = tiers.y0 - 0.02;
  const bare = 0xcdc4b4;
  spot([367.8, -148.1], landing), spot([366.4, -139.4], landing), spot([379, -139.4], landing);
  tinted(3, concrete);
  quad([366.4, -139.4], [379, -139.4], turf - 1, [379, -139.4], [366.4, -139.4], landing, bare);
  // Pale concrete wall along the ramp, climbing with the rows and level to the building.
  const parapet = tiers.deck + 0.17;
  const terrace = face(bendAt, [367.8, -148.1]);
  const crest = 8 - terrace.span / 2;
  const climb = new Shape();
  climb.moveTo(-terrace.span / 2, turf - 1);
  climb.lineTo(terrace.span / 2, turf - 1);
  climb.lineTo(terrace.span / 2, tiers.y0 + 0.3);
  climb.lineTo(crest, parapet);
  climb.lineTo(-terrace.span / 2, parapet);
  solid(terrace.place(extrude(climb, 0.5), 0, 0, -0.4), bare);
  // Slots in it: two tall by the top, then four small ones along the foot.
  for (const [s, y0, y1] of [
    [-6, -0.5, 1.8],
    [-1.7, -0.5, 1.8],
    [-1.2, -5.1, -4.55],
    [3.7, -5.1, -4.55],
    [8.6, -6.15, -4.7],
    [13.2, -6.15, -4.7],
  ]) {
    terrace.bay(crest + s, (y0 + y1) / 2, 0.1, 1.1, y1 - y0 + 0.24, 0.06, ledge);
    terrace.bay(crest + s, (y0 + y1) / 2, 0.12, 0.86, y1 - y0, 0.06, fascia);
  }
  const inner = face([379.78, -179.61], bendAt);
  solid(inner.place(new BoxGeometry(inner.span + 0.2, parapet - turf + 1, 0.4), 0, (parapet + turf - 1) / 2, -0.2), bare);
  const low = face([367.8, -148.1], [366.4, -139.8]);
  solid(low.place(new BoxGeometry(low.span + 0.3, tiers.y0 + 0.3 - turf + 1, 0.5), 0, (tiers.y0 + 0.3 + turf - 1) / 2, -0.1), bare);
  // Sloping wall between the terrace and the end of the east stand.
  const divide = face(tiers.low[1], tiers.high[1]);
  const flank = new Shape();
  flank.moveTo(-divide.span / 2, turf - 1);
  flank.lineTo(divide.span / 2, turf - 1);
  flank.lineTo(divide.span / 2, tiers.deck + 0.6);
  flank.lineTo(-divide.span / 2, tiers.y0 + 0.6);
  solid(divide.place(extrude(flank, 0.35)), bare);
  // The stand's own walkway carries on below it as far as the building.
  const lane = face(tiers.high[1], [409.31, -147.94]);
  solid(lane.place(new BoxGeometry(lane.span, tiers.deck - walk + 1, 0.3), 0, (tiers.deck + walk - 1) / 2, 0), bare);
  for (const y of [0.5, 1]) lane.bay(0, tiers.deck + y, 0, lane.span, 0.06, 0.06, black);
  for (let i = 0; i <= 7; i++) lane.bay((i / 7 - 0.5) * lane.span, tiers.deck + 0.5, 0, 0.06, 1, 0.06, black);
  const lanePlan = new Shape(([tiers.high[1], [409.4, -139.4], [409.31, -147.94]] as Point[]).map(([x, z]) => new Vector2(x, -z)));
  solid(extrude(lanePlan, 0.3).rotateX(-Math.PI / 2).translate(0, walk - 0.3, 0), concrete);

  // ---- South street wall ------------------------------------------------
  // Two storeys: sandstone below, brick bays between concrete piers above.
  // A sandstone pavilion returns every 0.2285 rad (17.7 m) with four bays
  // between, counted on the south photograph. The west third is out of frame
  // and repeats the same rhythm.
  const seam = 4.2,
    wallTop = 10.9;
  const slot = (at: ReturnType<typeof face>, s: number, y: number, offset: number, w: number, h: number, bars: number) => {
    at.bay(s, y, offset, w + 0.12, h + 0.12, 0.06, 0x24262a);
    at.bay(s, y, offset + 0.03, w, h, 0.06, 0x5b6468);
    for (let k = 1; k < bars; k++) at.bay(s, y + (k / bars - 0.5) * h, offset + 0.06, w, 0.06, 0.06, 0x24262a);
    at.bay(s, y - h / 2 - 0.12, offset + 0.04, w + 0.24, 0.12, 0.14, pale);
  };
  const footing = (at: ReturnType<typeof face>) => Math.min(grade(at.X, at.Z), 0.2) - 1.5;
  const lowerStorey = (at: ReturnType<typeof face>) => at.mass(0, footing(at), seam, -0.2, at.span + 0.08, 0.6);
  const plaques: BufferGeometry[] = [];
  const gateNames = [2, 3, 4, 5, 6];
  const labels = document.createElement("canvas");
  labels.width = 256;
  labels.height = 128 * gateNames.length;
  const ctx = labels.getContext("2d")!;
  ctx.fillStyle = "#161519";
  ctx.fillRect(0, 0, labels.width, labels.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 60px Arial, sans-serif";
  ctx.fillStyle = "#f4f1ea";
  const pitchA = 0.2285,
    half = 0.031;
  const centre = (k: number) => -0.005 + k * pitchA;
  const [first, last] = [street[0][0], corner59 + 0.02];
  const spans: { a0: number; a1: number; pavilion?: number; pier?: boolean }[] = [];
  for (let k = -6; k <= 5; k++) {
    const from = centre(k) - half,
      to = centre(k) + half;
    if (from > first && to < last) spans.push({ a0: from, a1: to, pavilion: k });
    const step = (pitchA - 2 * half) / 4;
    for (let j = 0; j < 4; j++) {
      const a0 = Math.max(to + j * step, first),
        a1 = Math.min(to + (j + 1) * step, last);
      if (a1 - a0 > step * 0.35) spans.push({ a0, a1, pier: j > 0 });
    }
  }
  for (const { a0, a1, pavilion, pier } of spans) {
    const at = face(curb(a0), curb(a1));
    const foot = Math.min(grade(at.X, at.Z), 0.6);
    if (pavilion === undefined) {
      lowerStorey(at);
      const bricks = new BoxGeometry(at.span + 0.04, 9.25 - seam, 0.4);
      const uv = bricks.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * at.span) / 2.2, (uv.getY(i) * (9.25 - seam)) / 2.2);
      cladding.push(at.place(bricks, 0, (seam + 9.25) / 2, -0.2));
      at.bay(0, (9.25 + wallTop) / 2, -0.12, at.span + 0.06, wallTop - 9.25, 0.62, 0xcabf9f);
      at.bay(0, seam, 0.06, at.span + 0.06, 0.14, 0.2, limestone);
      if (pier) at.bay(-at.span / 2, (seam + 9.3) / 2, 0.04, 0.55, 9.3 - seam, 0.3, 0xc9bfa4);
      slot(at, 0, 6.5, 0.02, 1.05, 2.75, 5);
      slot(at, 0, foot + 2.45, 0.12, 1.1, 1.7, 3);
      continue;
    }
    at.mass(0, footing(at), wallTop + 0.25, 0.05, at.span + 0.1, 1.1);
    slot(at, 0, 6.5, 0.62, 1.05, 2.75, 5);
    const gate = gateNames[(pavilion + 4) / 2];
    if (pavilion % 2 === 0 && gate) {
      arch(at, 0, foot - 0.05, 0.6, 2.3, 3.3, limestone);
      for (const s of [-0.75, 0, 0.75]) at.bay(s, foot + 1.3, 0.7, 0.05, 2.6, 0.05, steel);
      const n = gateNames.indexOf(gate);
      ctx.fillText("GATE " + gate, 128, 128 * n + 66);
      const plaque = new PlaneGeometry(1.3, 0.65);
      const uv = plaque.getAttribute("uv");
      for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (n + 1 - uv.getY(j)) / gateNames.length);
      plaques.push(at.place(plaque, 0, foot + 4.15, 0.86));
      at.bay(0, foot + 4.15, 0.78, 1.42, 0.77, 0.12, black);
    } else {
      // Glazed doors under a dark canopy.
      at.bay(0, foot + 1.35, 0.6, at.span - 1.1, 2.7, 0.1, 0x24262a);
      for (const s of [-0.9, 0.9]) at.bay(s, foot + 1.25, 0.64, 1.5, 2.3, 0.08, glass);
      at.bay(0, foot + 2.95, 1.1, at.span - 0.3, 0.32, 1.4, black);
    }
  }
  // Black ring beam from the board to both ends of the wall, on hung posts
  // that carry the street lights. The south photograph shows its east half.
  const beam = cut(first + 0.02, last - 0.02, 4.2 * rad, (a) => ({ ...turn(a), x: a }) as Station).map((p) => p.x);
  for (let i = 0; i + 1 < beam.length; i++) {
    const out = (a: number): Point => [bend.x + (rim(a) + 0.75) * Math.sin(a), bend.z + (rim(a) + 0.75) * Math.cos(a)];
    const at = face(out(beam[i]), out(beam[i + 1]));
    if (Math.abs(at.X - 336) < 19) continue;
    at.bay(0, 12.65, 0, at.span + 0.12, 1.3, 0.9, 0x26262a);
  }
  spans.forEach(({ a0, pier, pavilion }, i) => {
    if (!pier || pavilion !== undefined || i % 5 === 3) return;
    const at = face(curb(a0 - 0.01), curb(a0 + 0.01));
    if (Math.abs(at.X - 336) < 19) return;
    at.bay(0, 9, 0.75, 0.2, 6.2, 0.2, 0x26262a);
    for (const y of [6.4, 8.3]) at.bay(0, y, 0.45, 0.28, 0.3, 0.55, 0x26262a);
    if (i % 5 !== 1) return;
    at.bay(0, 14.4, 0.75, 0.2, 2.4, 0.2, 0x26262a);
    at.bay(0, 15.6, 1.3, 0.3, 0.16, 1.2, 0x26262a);
  });
  // The iron fence stands on the player's boundary under the board and just
  // outside the wall on either side.
  for (let i = 0; i < 28; i++) {
    const [p, q] = [folsomOutline[i], folsomOutline[i + 1]];
    const at = face(p, q);
    if (at.Z < 12 || at.span < 1) continue;
    const under = Math.abs(at.X - 336.8) < 16;
    const offset = under ? 0 : 1.72;
    const foot = grade(at.X, at.Z);
    for (let j = 0; j < at.span; j += 0.3) at.bay(j - at.span / 2, foot + 1.12, offset, 0.044, 2.18, 0.044, iron);
    for (const y of [0.18, 1.12, 2.12]) at.bay(0, foot + y, offset, at.span + 0.05, 0.05, 0.05, iron);
  }

  // ---- South board ------------------------------------------------------
  const board = display();
  board.position.set(336, 19.44, 36.18);
  board.castShadow = board.receiveShadow = true;
  group.add(board);
  const bow = (s: number): Point => [336 + s, 36.18 - 0.009 * s * s];
  for (let i = 0; i < 16; i++) {
    const at = face(bow(-19.2 + i * 2.4), bow(-16.8 + i * 2.4));
    // Keep the body well behind the lettered face, or the two flicker from afar.
    at.bay(0, 19.4, -1.65, at.span + 0.04, 13.5, 1.7, 0x4a4a4d);
    if (i % 15 === 0) at.bay(((i ? 1 : -1) * at.span) / 2, 19.4, -0.55, 0.12, 13.5, 1, 0x4a4a4d);
    at.bay(0, 26.16, -1.2, at.span + 0.05, 0.3, 2.7, 0xcfcbc4);
    at.bay(0, 12.5, -1.15, at.span + 0.05, 0.36, 2.6, 0x1b1b1e);
    if (i > 0 && i < 15) at.bay(0, 19.6, -2.54, at.span + 0.05, 11.2, 0.12, 0x101114);
  }
  for (const { x, z } of struts) {
    box(x, 6, z, 0.86, 12.8, 0.9, 0x1d1d20);
    box(x, 0.24, z, 1.1, 0.6, 1.1, concrete);
    box(x, 11.9, z - 1.6, 0.4, 0.8, 4.4, 0x26262a);
  }

  // ---- East club --------------------------------------------------------
  const run = [...cut(corner59 + 1.4 * rad, Math.PI / 2, 4.4 * rad, turn), straight(1, eastEnd)];
  const back = upperS(eastRows),
    head = upperY(eastRows - 1);
  const suiteRun = [turn(85.8 * rad), straight(1, -45), straight(1, -94.5)];
  // Heights are solved from two photographs taken in the west stand.
  skin(run, [back, head], [back, 15.2], 0x222226);
  skin(run, [back, 15.2], [back, 16], panel);
  skin(run, [back, 16], [back + 0.7, 16], panel);
  for (let i = 0; i < 7; i++) {
    const s = back + 0.7 + i * 0.75,
      y = 16 + i * 0.42;
    skin(run, [s, y], [s + 0.75, y], chair);
    skin(run, [s + 0.75, y], [s + 0.75, y + 0.42], 0x27272b);
  }
  const lounge = back + 5.95,
    front = 86;
  skin(run, [lounge, 18.94], [lounge, 21.7], glass);
  skin(run, [lounge, 21.7], [front, 21.4], 0x9c958b);
  skin(run, [front, 21.4], [front, 23.7], panel);
  skin(run, [front, 23.7], [front, 26.1], glass);
  skin(run, [front, 26.1], [front, 29.2], panel);
  skin(run, [front, 29.2], [101, 29.2], 0x8e8c89);
  skin(suiteRun, [front - 0.05, 28.3], [front - 0.05, 30.8], glass);
  skin(suiteRun, [front - 0.05, 30.8], [front - 0.05, 34], panel);
  skin(suiteRun, [front - 0.05, 34], [100, 34], 0x8e8c89);
  for (const p of [suiteRun[0], suiteRun[suiteRun.length - 1]])
    cheek(p, [[front - 0.05, 34], [100, 34]], 28.3, panel);
  // The projecting club ends in a tall metal-clad wall at both ends.
  for (const p of [run[0], run[run.length - 1]]) {
    cheek(p, [[front, 29.2], [101, 29.2]], 21.4, panel);
    cheek(p, [...steps(0, eastRows, upperS, upperY), [back, 16], [lounge, 18.94], [lounge, 21.6], [101, 21.6]], -5, 0xb9a288);
  }
  const mullion = (path: Station[], s: number, y: number, h: number) => {
    for (let i = 0; i + 1 < path.length; i++) {
      const [p, q] = [path[i], path[i + 1]];
      const at = face([q.x + q.u * s, q.z + q.v * s], [p.x + p.u * s, p.z + p.v * s]);
      const count = Math.max(1, Math.round(at.span / 1.64));
      for (let j = 0; j < count; j++) at.bay(((j + 0.5) / count - 0.5) * at.span, y, 0.03, 0.09, h, 0.12, 0xb9bcbc);
      at.bay(0, y + h * 0.02, 0.03, at.span, 0.07, 0.08, 0xb9bcbc);
    }
  };
  mullion(run, front, 24.9, 2.4);
  mullion(suiteRun, front - 0.05, 29.55, 2.5);
  // Mechanical screen behind the suites, between the central gables.
  box(430, 35.2, -65, 8, 2.4, 25, 0xa9a49b);
  const clubName = new Mesh(new PlaneGeometry(24, 1.55), clubLegend());
  clubName.position.set(bend.x + front - 0.14, 32.4, -66);
  clubName.rotation.y = -Math.PI / 2;
  clubName.receiveShadow = true;
  group.add(clubName);
  // Two banks of lights stand on the club roof.
  for (const bank of [
    [straight(1, -120.4), straight(1, -99)],
    [turn(77 * rad), turn(64.5 * rad)],
  ]) {
    const [p, q] = bank;
    const at = face([q.x + q.u * 90, q.z + q.v * 90], [p.x + p.u * 90, p.z + p.v * 90]);
    for (const s of [-0.4, 0, 0.4]) at.bay(s * at.span, 31.8, 0, 0.36, 5.2, 0.36, frame);
    at.bay(0, 34.2, 0, at.span, 0.24, 0.5, frame);
    for (const y of [34.9, 35.7])
      for (let i = 0; i < 20; i++) at.bay(((i + 0.5) / 20 - 0.5) * at.span, y, 0.2, 0.62, 0.6, 0.4, 0xe9e6da);
  }

  // Street side of the club. The 2006 and 2007 photographs, once filed as the
  // west facade, show this front from Folsom Street: the gables line up with
  // the ones behind the club, and the afternoon sun is behind the building.
  const gable = (at: ReturnType<typeof face>, s: number, w: number, d: number, eave: number, rise: number, offset: number) => {
    const slope = Math.atan2(rise, w / 2);
    for (const side of [-1, 1]) {
      const slab = new BoxGeometry(w / 2 / Math.cos(slope) + 0.45, 0.34, d + 0.7).rotateZ(-side * slope);
      slab.translate((side * (w / 2 + 0.2)) / 2, 0, 0);
      roofs.push(at.place(slab, s, eave + rise / 2 + 0.12, offset - d / 2).toNonIndexed());
    }
    const shape = new Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(0, rise);
    walls.push(at.place(extrude(shape, d), s, eave, offset - d));
  };
  const deepBase = -7;
  const facade: Point[] = [
    [438.2, -6.4],
    [442, -16.6],
    [443.7, -23],
    [445.1, -31],
    [446.2, -40.5],
    [447.4, -50],
  ];
  const northFront: Point[] = [
    [449.8, -79.8],
    [450.2, -87.4],
    [450.4, -95],
    [450.5, -103],
    [450.5, -111],
    [450.4, -119],
  ];
  const storey = (p: Point, q: Point, tall: boolean, cross: boolean) => {
    const at = face(p, q);
    const eave = tall ? 31.3 : 26;
    const ground0 = Math.min(grade(p[0] + 1, p[1]), grade(q[0] + 1, q[1]));
    // Limestone plinth, open steel above it, then rose stone panels.
    at.bay(0, (ground0 + 2.8 + deepBase) / 2, -0.3, at.span + 0.05, ground0 + 2.8 - deepBase, 0.6, pale);
    at.bay(0, 7, -5.5, at.span + 0.6, 18, 0.4, 0x4b4139);
    at.bay(0, 15.3, -3, at.span + 0.4, 0.4, 6, 0x8f887e);
    at.bay(0, 11.4, -0.3, at.span, 0.45, 0.4, frame);
    for (const s of [-0.5, 0]) at.bay(s * at.span, 7, -0.3, 0.5, 17, 0.5, frame);
    if (cross)
      for (const side of [-1, 1]) {
        const brace = new BoxGeometry(at.span / 2 + 0.6, 0.3, 0.3).rotateZ(side * Math.atan2(3.6, at.span / 2));
        solid(at.place(brace, at.span / 4, 13.4, -0.3), frame);
      }
    at.bay(0, (15.5 + eave) / 2, -0.35, at.span + 0.05, eave - 15.5, 0.7, rose);
    for (const y of tall ? [15.7, 20.9, 25.8, 31] : [15.7, 20.9, 25.8]) at.bay(0, y, 0.04, at.span + 0.1, 0.5, 0.24, pale);
    for (const s of [-0.5, 0]) at.bay(s * at.span, (15.5 + eave) / 2, 0.03, 0.55, eave - 15.5, 0.2, pale);
    for (const s of [-0.25, 0.25]) {
      for (const pair of [-0.85, 0.85]) {
        slot(at, s * at.span + pair, 18.4, 0.02, 1.25, 2.9, 3);
        if (!tall) continue;
        slot(at, s * at.span + pair, 23.2, 0.02, 1.1, 1.7, 2);
        slot(at, s * at.span + pair, 28.3, 0.02, 1.1, 1.7, 2);
      }
    }
    // Tile falls from the club roof to the street eave.
    const deep = 8.6;
    const rise = 2.7;
    const slab = new BoxGeometry(at.span + 0.5, 0.36, Math.hypot(deep, rise)).rotateX(Math.atan2(rise, deep));
    roofs.push(at.place(slab, 0, eave + rise / 2 + 0.1, 0.5 - deep / 2).toNonIndexed());
    at.mass(0, eave - 1, eave + 2.6, -8, at.span + 0.4, 0.5);
  };
  for (let i = 0; i + 1 < facade.length; i++) storey(facade[i], facade[i + 1], i > 2, i === 2);
  for (let i = 0; i + 1 < northFront.length; i++) storey(northFront[i], northFront[i + 1], i < 2, i === 3);
  // Twin stone towers flank the central bay, 20.8 m apart.
  const heart = face([449.2, -50], [450.4, -79.8]);
  for (const s of [-10.4, 10.4]) {
    heart.mass(s, deepBase, 38.2, -5, 9.2, 10);
    gable(heart, s, 9.2, 10, 38.2, 3.5, 0);
    for (const k of [-0.6, 0.6]) solid(heart.place(extrude(archShape(0.8, 1.9), 0.05), s + k, 30.4, 0), 0x2a2f36);
    heart.bay(s, 40, 0.02, 0.45, 1.5, 0.08, 0x2a2f36);
  }
  heart.bay(0, 23.4, -0.9, 11.8, 15.8, 1.4, rose);
  for (const y of [20.9, 25.8, 31]) heart.bay(0, y, -0.14, 11.6, 0.5, 0.24, pale);
  for (const s of [-2.7, 2.7]) heart.bay(s, 23.4, -0.16, 0.55, 15.6, 0.2, pale);
  for (const y of [18.6, 23.4, 28.2]) slot(heart, 0, y, -0.18, 2, 2.6, 3);
  const cap = new BoxGeometry(12, 0.36, 9).rotateX(0.3);
  roofs.push(heart.place(cap, 0, 32.7, -3.9).toNonIndexed());
  // Bowed balconies over the limestone portal.
  for (const [y, w] of [
    [16.4, 10],
    [27, 5],
  ]) {
    heart.bay(0, y, 0.9, w, 0.5, 1.9, pale);
    heart.bay(0, y + 1.25, 1.8, w, 0.08, 0.08, iron);
    for (let s = -w / 2; s <= w / 2 + 0.01; s += w / 16) heart.bay(s, y + 0.75, 1.8, 0.05, 1, 0.05, iron);
  }
  heart.bay(0, (15.4 + deepBase) / 2, 0.55, 16.6, 15.4 - deepBase, 1.5, pale);
  heart.bay(0, 15.3, 0.75, 17.4, 0.5, 2.1, 0xe2dbc9);
  heart.mass(0, -3.5, 9.4, 1.28, 8.6, 0.16);
  arch(heart, 0, -2.2, 1.38, 2.6, 9.6, pale);
  for (const s of [-6.4, 6.4]) for (const y of [0.6, 6]) heart.bay(s, y, 1.32, 1, 2.6, 0.08, glass);

  // End towers. The south one stands on the survey's turned rectangle, two
  // metres behind its south edge to agree with the stand photographs.
  const northTower = face([449.9, -119.2], [449.9, -131.6]);
  northTower.mass(0, deepBase - 2, 32.8, -7.5, 12.4, 15);
  gable(northTower, 0, 12.4, 15, 32.8, 3.6, 0);
  for (const y of [8, 18]) northTower.bay(0, y, 0.02, 0.9, 2.4, 0.08, glass);
  const southTower = face([417.4, 7.65], [425.8, 12.1]);
  southTower.mass(0, deepBase, 36.8, -7.4, southTower.span, 11);
  gable(southTower, 0, southTower.span, 11, 36.8, 2.2, -1.9);
  slot(southTower, 0, 26, -1.88, 1.9, 5.4, 4);
  arch(southTower, 0, grade(421, 10) - 0.05, -1.9, 3, 5, limestone);
  const wing = face([426.2, 9.3], [433, 12.5]);
  wing.mass(0, deepBase, 24.5, -9.2, wing.span, 18.4);
  const lean = new BoxGeometry(wing.span + 1.4, 0.36, 19).rotateZ(-0.34);
  roofs.push(wing.place(lean, 0, 26, -9.2).toNonIndexed());
  for (const y of [6, 14]) slot(wing, 0, y, 0.02, 1.2, 3.4, 4);
  const link = face([433.4, 4], [438.2, -6.4]);
  link.mass(0, deepBase, 26, -2, link.span + 3, 4);
  // Sandstone end wall climbing beside section 214, seen from the plaza.
  const ramp = face([405.2, -6.6], [420.9, 0.9]);
  const shape = new Shape();
  shape.moveTo(-ramp.span / 2, deepBase);
  shape.lineTo(ramp.span / 2, deepBase);
  shape.lineTo(ramp.span / 2, 17.2);
  shape.lineTo(-ramp.span / 2, wallTop);
  walls.push(ramp.place(extrude(shape, 0.8), 0, 0, -0.5));
  slot(ramp, 0, 8.4, 0.32, 1.5, 4.8, 5);
  slot(ramp, 0, 2.3, 0.32, 1.5, 1.8, 3);
  // Low stone walls follow the rest of the surveyed edge. No photograph shows
  // the service court north of the east stand, so this part is a guess.
  for (const [from, to] of [
    [29, 45],
    [65, 90],
  ])
    for (let i = from; i < to; i++) {
      const at = face(folsomOutline[i], folsomOutline[i + 1]);
      if (at.span < 0.8) continue;
      const foot = grade(at.X, at.Z);
      at.mass(0, foot - 2, foot + 3, 0, at.span + 0.3, 0.5);
    }

  // ---- West press box ---------------------------------------------------
  // Five glazed floors under one tile slope, from the 2013 to 2016 stand views.
  const press = { x: 273, n: -118, s: -58, eave: 21 };
  const deskZ = (press.n + press.s) / 2,
    deskL = press.s - press.n;
  box(269.6, (press.eave + walk - 1) / 2, deskZ, 5.4, press.eave - walk + 1, deskL - 0.8, 0x2f3a42);
  for (let i = 0; i <= 5; i++) {
    const y = walk + 0.4 + (i * (press.eave - walk - 0.4)) / 5;
    box(272.4, y, deskZ, 1.6, 0.42, deskL, 0xa79d8c);
  }
  for (let i = 0; i <= 9; i++) box(272.9, (press.eave + walk) / 2, press.n + (i * deskL) / 9, 0.6, press.eave - walk, 0.4, 0xa79d8c);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 27; j++)
      if (j % 3) box(272.36, walk + 2.4 + i * 3.96, press.n + (j * deskL) / 27, 0.1, 3.5, 0.09, 0x767a7a);
  for (const z of [press.n, press.s])
    walls.push(new BoxGeometry(8.6, press.eave + 1.6 - walk + 2, 1.1).translate(269.2, (press.eave + 1.6 + walk - 2) / 2, z).toNonIndexed());
  roofs.push(new BoxGeometry(9.4, 0.4, deskL + 1.6).rotateZ(-0.36).translate(269.6, press.eave + 1.9, deskZ).toNonIndexed());

  // Retaining wall and low hall edge behind the north-west rows.
  for (let i = 149; i < 153; i++) {
    const at = face(folsomOutline[i], folsomOutline[i + 1]);
    if (at.span > 1) at.mass(0, grade(at.X, at.Z) - 3, walk + 1, 0, at.span + 0.2, 0.5);
  }
  // Barred service gates close the two ramps.
  for (const [p, q] of [
    [folsomOutline[west], folsomNorth[0]],
    [folsomNorth[10], folsomOutline[east]],
  ]) {
    const at = face(p, q);
    const foot = grade(at.X, at.Z);
    for (let i = 0; i < at.span; i += 0.24) at.bay(i - at.span / 2, foot + 1.3, 0, 0.052, 2.9, 0.055, steel);
    for (const y of [0.2, 1.4, 2.7]) at.bay(0, foot + y, 0, at.span, 0.12, 0.1, black);
  }
  // Two tall masts light the field from behind the west stand.
  for (const [x, z] of [
    [261.6, -36.4],
    [265.4, -136],
  ]) {
    box(x, 21, z, 0.7, 46, 0.7, 0x8f9391);
    for (let row = 0; row < 5; row++) {
      box(x + 0.3, 38.4 + row * 1.5, z, 0.3, 0.14, 5, 0x8f9391);
      for (let i = 0; i < 6; i++) box(x + 0.55, 38.9 + row * 1.5, z + (i - 2.5) * 0.8, 0.4, 0.62, 0.6, 0xe4e4dc);
    }
  }

  const seats = new BufferGeometry();
  seats.setAttribute("position", new Float32BufferAttribute(point, 3));
  seats.setAttribute("color", new Float32BufferAttribute(paint, 3));
  seats.computeVertexNormals();
  const stand = new Mesh(seats, new MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
  stand.name = "folsom-stands";
  stand.castShadow = stand.receiveShadow = true;
  group.add(stand);

  const signMap = new CanvasTexture(labels);
  signMap.colorSpace = SRGBColorSpace;
  signMap.anisotropy = 4;
  const signs = new Mesh(mergeGeometries(plaques), new MeshStandardMaterial({ map: signMap, roughness: 0.72 }));
  signs.receiveShadow = true;
  group.add(signs);

  for (const finish of ["sandstone", "tile"] as const) {
    const geometry = mergeGeometries(finish === "tile" ? roofs : walls);
    projectFinish(geometry, finish);
    const source = buildings.getObjectByName(finish === "tile" ? "terracotta-roofs" : "sandstone-walls") as Mesh;
    const mesh = new Mesh(geometry, source.material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const brickMesh = new Mesh(mergeGeometries(cladding), brickFinish());
  brickMesh.castShadow = brickMesh.receiveShadow = true;
  group.add(brickMesh);
  const details = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial({ roughness: 0.69 }), matrices.length);
  matrices.forEach((m, i) => {
    details.setMatrixAt(i, m);
    details.setColorAt(i, colors[i]);
  });
  details.castShadow = details.receiveShadow = true;
  group.add(details);
  return group;
}
