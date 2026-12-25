import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from "three";
import { carvedEntrance } from "./entrance.ts";
import { glassMaterial, palette, settle } from "../../../../look.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// World coordinates from the west door and recess of OSM way 28828232.
// Elevations and bay spacing are estimates from CU's west terrace photographs.
type Elevation = (x: number, z: number) => number;
const axis = -1.03;
const foot = -36.5;
const landing = -33.3;
const rise = 1.28;
const piers = [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5];

export function norlinWalkway(ground: Elevation) {
  function rectangle(x: number, z: number, depth: number, width: number) {
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => ({ x: x + (i * depth) / 2, z: axis + z + (j * width) / 2 }));
  }
  const rings = piers.map((z) => rectangle(-30.95, z, 1.32, 1.32));
  for (const sign of [-1, 1]) {
    rings.push(rectangle(-33.95, sign * 29.4, 5.1, 32.8));
    rings.push(rectangle(-29.1, sign * 16.58, 4.6, 7.16));
    rings.push(rectangle(-31.75, sign * 1.77, 0.88, 0.88));
  }
  const base = ground(foot, axis);
  return {
    rings,
    elevationAt(x: number, z: number) {
      // Use the stair slope as a continuous walking surface, avoiding camera judder.
      if (x < foot || x > -26.9 || Math.abs(z - axis) > 13) return ground(x, z);
      return base + rise * Math.min(1, (x - foot) / (landing - foot));
    },
  };
}

function randomSequence() {
  let state = 1927;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}

function raster(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

function texture(ctx: CanvasRenderingContext2D) {
  const map = new CanvasTexture(ctx.canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

// Build soft mineral patches once, at several scales, for both rubble and dressed stone.
function mineralField(width: number, height: number, random: () => number) {
  const noise = raster(width, height);
  const source = raster(128, 128);
  const field = source.createImageData(128, 128);
  for (let i = 0; i < field.data.length; i += 4) {
    field.data[i] = field.data[i + 1] = field.data[i + 2] = random() * 255;
    field.data[i + 3] = 255;
  }
  source.putImageData(field, 0, 0);
  for (const n of [12, 37, 76, 128]) {
    noise.globalAlpha = n === 12 ? 1 : 0.37;
    noise.drawImage(source.canvas, 0, 0, n, n, 0, 0, width, height);
  }
  return noise.getImageData(0, 0, width, height).data;
}

type Finish = "sandstone" | "panels" | "tile";

// Lyons sandstone is split along its bedding and laid in thin, broken courses.
// Buff, tan, and rose strips in 3:1+ aspect ratios match the UMC west front and
// Recreation Center, with scattered cream and brown accents and dark ledge shadows.
const ledgeStones: [number, string][] = [
  [0.2, "#b98f6c"],
  [0.17, "#a87a63"],
  [0.18, "#c5a07a"],
  [0.1, "#8f6450"],
  [0.13, "#b48471"],
  [0.12, "#dcc09b"],
  [0.05, "#d5cbb9"],
  [0.05, "#a27a4c"],
];

function ledgestone(ctx: CanvasRenderingContext2D, size: number, random: () => number) {
  ctx.fillStyle = "#5d4239";
  ctx.fillRect(0, 0, size, size);
  const pick = () => {
    let r = random();
    for (const [share, color] of ledgeStones) if ((r -= share) < 0) return color;
    return ledgeStones[0][1];
  };
  const stone = (x: number, y: number, w: number, h: number) => {
    const color = pick();
    const slant = (random() - 0.5) * h * 0.7;
    const sag = random() * 1.6;
    // Draw a piece that crosses the seam on both sides so the texture tiles.
    for (const x0 of x + w > size ? [x, x - size] : [x]) {
      ctx.beginPath();
      ctx.moveTo(x0 + Math.max(0, slant), y + random() * 1.4);
      ctx.lineTo(x0 + w - 1.6, y + sag);
      ctx.lineTo(x0 + w - 1.6 - Math.max(0, -slant), y + h - 1.8);
      ctx.lineTo(x0 + 0.6, y + h - 1.4 - sag);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      const shade = ctx.createLinearGradient(0, y, 0, y + h);
      shade.addColorStop(0, "#fff3dc4d");
      shade.addColorStop(0.3, "#ffeedd00");
      shade.addColorStop(0.72, "#2a120a14");
      shade.addColorStop(1, "#24100aa8");
      ctx.fillStyle = shade;
      ctx.fill();
    }
  };
  for (let y = 0; y < size;) {
    const h = size - y < 34 ? size - y : 13 + Math.floor(random() ** 1.5 * 17);
    const first = Math.floor(random() * size);
    for (let done = 0; done < size;) {
      const rest = size - done;
      const w = rest < 170 ? rest : Math.min(rest - 60, 68 + Math.floor(random() ** 1.7 * 260));
      const x = (first + done) % size;
      // Many positions hold two thin slabs instead of one full-height block.
      if (h > 16 && random() < 0.5) {
        const split = Math.round(h * (0.36 + random() * 0.3));
        stone(x, y, w, split);
        const cut = w > 160 && random() < 0.5 ? Math.round(w * (0.34 + random() * 0.32)) : 0;
        if (cut) stone(x, y + split, cut, h - split);
        stone((x + cut) % size, y + split, w - cut, h - split);
      } else stone(x, y, w, h);
      done += w;
    }
    y += h;
  }
}

function finishMap(finish: Finish) {
  let state = 1927;
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const size = 1024;
  const ctx = raster(size, size);
  const tile = finish === "tile";
  const panels = finish === "panels";
  const tones = tile
    ? ["#ba5132", "#a1442e", "#cd623c", "#b95338", "#c05b3e", "#a7482e", "#df8a58"]
    : ["#d7a686", "#e0b48d", "#e0af89", "#e3b992", "#ccaa94", "#dda57d"];
  ctx.fillStyle = tile ? "#67372b" : "#e6c6ab";
  ctx.fillRect(0, 0, size, size);
  function panelWidth(remaining: number) {
    // Leave room for a full block at the end of the row.
    return remaining < 370 ? remaining : Math.min(remaining - 160, 180 + Math.floor(random() * 130));
  }
  if (finish === "sandstone") ledgestone(ctx, size, random);
  else
    for (let y = 0; y < size;) {
      const h = tile ? 64 : 128;
      // Stagger the panel joints and end each course exactly where its wrapped block starts.
      const first = tile ? 0 : -Math.floor(random() * 180);
      const end = size + first;
      for (let x = first; x < end;) {
        const w = tile ? 32 : panelWidth(end - x);
        const color = tones[Math.floor(random() * tones.length)];
        const gap = tile ? 0 : 1.4;
        // Wrap cut blocks across the seam.
        for (const start of x < 0 ? [x, x + size] : [x]) {
          ctx.fillStyle = color;
          ctx.fillRect(start, y, w - gap, h - gap);
          const shade = tile
            ? ctx.createLinearGradient(start, y, start + w, y)
            : ctx.createLinearGradient(start, y, start, y + h);
          if (tile) {
            shade.addColorStop(0, "#260500a0");
            shade.addColorStop(0.34, "#ffdc9c55");
            shade.addColorStop(0.68, "#56160055");
            shade.addColorStop(1, "#230b0399");
          } else {
            shade.addColorStop(0, "#fff5d611");
            shade.addColorStop(0.34, "#ffead300");
            shade.addColorStop(1, "#482f2211");
          }
          ctx.fillStyle = shade;
          ctx.fillRect(start, y, w - gap, h - gap);
          if (tile) {
            ctx.fillStyle = "#2e0a0866";
            ctx.fillRect(start, y, w, 6);
          }
        }
        x += w;
      }
      y += h;
    }
  // Fracture and sediment patterns soften the ashlar courses at eye level.
  if (!tile) {
    const flecks = panels ? 2400 : 5200;
    for (let i = 0; i < flecks; i++) {
      ctx.fillStyle = random() < 0.58 ? "#220a0314" : "#fff3db24";
      ctx.fillRect(random() * size, random() * size, 2 + random() * 47, 1 + random() * 4);
    }
  }
  const data = ctx.getImageData(0, 0, size, size);
  // Layers of low-contrast aggregate at different physical scales soften
  // the machine-straight edges of the irregular sandstone courses.
  const clouds = mineralField(size, size, random);
  const original = data.data.slice();
  // The next numbers of random(), written out because a call per draw is slow here.
  let s = state;
  for (let i = 0; i < data.data.length; i += 4) {
    const mineral = clouds[i] - 128;
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    const grain = ((s >>> 0) / 4294967296 - 0.5) * (panels ? 19 : 26) + mineral * (panels ? 0.15 : 0.22);
    let displacement = 0;
    if (!tile && !panels) {
      s = (Math.imul(1664525, s) + 1013904223) | 0;
      displacement = Math.round(mineral * 0.03 + ((s >>> 0) / 4294967296 - 0.5) * 0.6);
    }
    const j = (i + displacement * size * 4 + original.length) % original.length;
    for (let c = 0; c < 3; c++) data.data[i + c] = original[j + c] + grain;
  }
  ctx.putImageData(data, 0, 0);
  if (finish === "sandstone") settle(ctx, palette.sandstone, 1.05);
  else if (tile) settle(ctx, palette.tile, 0.85);
  else settle(ctx, 0xcfb79a, 0.9);
  return texture(ctx);
}

// Project stone in meters, including along the returns. Roof tiles follow the fall line.
export function projectFinish(geometry: BufferGeometry, finish: Finish) {
  const p = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  const uv = [];
  const scale = finish === "tile" ? 6.4 : finish === "panels" ? 5.6 : 5.1;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const across = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
    const horizontal = Math.abs(n.getY(i)) > 0.65;
    uv.push((across ? z : x) / scale, (horizontal ? (across ? x : z) : y) / scale);
  }
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
}

export function norlinFinishes() {
  const make = (finish: Finish) => {
    const map = finishMap(finish);
    return new MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: finish === "panels" ? 0.04 : 0.095,
      roughness: finish === "tile" ? 0.78 : 0.94,
    });
  };
  return { sandstone: make("sandstone"), tile: make("tile"), panels: make("panels") };
}

// West elevation, based on CU's full-width norlin_quad353_0 and close-up
// norlin_whoknows photographs. Local Z is measured from the door, Y from the plaza.
export function westTerrace(ground: Elevation, finishes: ReturnType<typeof norlinFinishes>) {
  const group = new Group();
  group.name = "norlin-west-terrace";
  group.position.set(0, ground(foot, axis), axis);
  const random = randomSequence();
  const surfaces: Record<Finish, BufferGeometry[]> = { sandstone: [], panels: [], tile: [] };
  type Instance = { matrix: Matrix4; color: number };
  const fittings: Instance[] = [];
  const glazing: Instance[] = [];
  const slabs: Instance[] = [];
  const masonry: Instance[] = [];
  const ornaments: Instance[] = [];
  const flowers: Instance[] = [];
  const limestone = 0xdacbb2,
    bronze = 0x363432,
    shadow = 0x201e1e,
    cap = 0xc3ab91,
    joint = 0xe4bf99;

  function box(
    finish: Finish | number,
    x: number,
    y: number,
    z: number,
    depth: number,
    height: number,
    width: number,
    tilt = 0,
    glass = false,
  ) {
    const center = [x + depth / 2, y + height / 2, z] as const;
    if (typeof finish === "number") {
      const matrix = new Matrix4().makeScale(depth, height, width);
      if (glass) {
        // Tiny deviations in the installed pane normals break up the static
        // reflection without another render pass or a per-frame shader.
        const deviation = 0.0035 * Math.sin(y * 31.17 + z * 14.48);
        matrix.premultiply(new Matrix4().makeRotationY(deviation));
      }
      matrix.setPosition(...center);
      const stone =
        finish === limestone || finish === cap || finish === joint || finish === 0xceba9f || (x < landing && y < rise);
      (glass ? glazing : stone ? masonry : fittings).push({ matrix, color: finish });
    } else {
      const geom = new BoxGeometry(depth, height, width);
      if (tilt) geom.rotateZ(tilt);
      surfaces[finish].push(geom.translate(...center));
    }
  }

  // Pair of roof planes over a rectangular block, with stone triangular end walls.
  function roof(x: number, z: number, y: number, depth: number, width: number, lift: number, cross = false) {
    const run = (cross ? width : depth) / 2;
    const span = cross ? depth : width;
    const pitch = Math.atan2(lift, run);
    const slope = Math.hypot(run, lift);
    for (const side of [-1, 1]) {
      const plane = new BoxGeometry(slope + 0.24, 0.16, span + 0.38);
      plane.rotateZ(-side * pitch).translate((side * run) / 2, lift / 2, 0);
      if (cross) plane.rotateY(Math.PI / 2);
      surfaces.tile.push(plane.translate(x + depth / 2, y, z));

      const face = new BufferGeometry();
      const end = (side * span) / 2;
      face.setAttribute(
        "position",
        new Float32BufferAttribute([-run * side, 0, end, run * side, 0, end, 0, lift, end], 3),
      );
      face.setIndex([0, 1, 2]);
      face.computeVertexNormals();
      if (cross) face.rotateY(Math.PI / 2);
      surfaces.sandstone.push(face.translate(x + depth / 2, y, z));
    }
    box(0x795846, x - 0.13, y - 0.15, z, depth + 0.26, 0.16, width + 0.26);
  }

  const porticoFace = -27.055;
  function windowBay(x: number, y: number, z: number, width: number, height: number, cols: number, rows: number) {
    // Deep limestone jambs project beyond the weathered bronze glazing bars.
    box(shadow, x - 0.041, y, z, 0.055, height, width);
    for (const side of [-1, 1]) {
      box(0xceba9f, x - 0.116, y, z + side * (width / 2 + 0.062), 0.15, height, 0.126);
    }
    box(limestone, x - 0.138, y + height, z, 0.18, 0.235, width + 0.26);
    box(cap, x - 0.175, y - 0.115, z, 0.19, 0.116, width + 0.29);
    // Suggest sunlit blinds behind the west reading room grids.
    // Keep the upper panes darker under the portico and the wings cooler.
    const portico = x === porticoFace;
    const palette =
      portico || y > 13 ? [0x78664d, 0x827962, 0x958462, 0x716e5e] : [0x435259, 0x4b5960, 0x536265, 0x596265];
    const tint = new Color(palette[Math.floor(random() * palette.length)]);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const light = portico ? (r < rows / 2 ? 1.18 : 0.36) : 0.56 + (0.55 * r) / rows;
        const color = tint.clone().multiplyScalar(light + 0.25 * random());
        box(
          color.getHex(),
          x - 0.054,
          y + (height * r) / rows + 0.015,
          z + width * ((c + 0.5) / cols - 0.5),
          0.014,
          height / rows - 0.032,
          width / cols - 0.03,
          0,
          true,
        );
      }
    }
    for (let c = 0; c <= cols; c++) box(bronze, x - 0.087, y, z + width * (c / cols - 0.5), 0.04, height, 0.035);
    for (let r = 0; r <= rows; r++) box(bronze, x - 0.084, y + (r * height) / rows, z, 0.05, 0.034, width);
  }

  // Reading room, clerestory and matching tiled ventilation stacks.
  box("sandstone", -26.97, -3, 0, 20, 20.8, 46.4);
  roof(-26.97, 0, 17.8, 20, 46.4, 4.65);
  for (const z of [-16, -10, -5, 0, 5, 10, 16]) windowBay(-26.97, 13.95, z, 1.45, 2.36, 2, 5);

  for (const side of [-1, 1]) {
    const stack = 14.6 * side;
    box("sandstone", -24.15, 18.45, stack, 2.65, 5.45, 1.19);
    box(0x896d56, -24.24, 23.71, stack, 2.83, 0.19, 1.33);
    box(shadow, -24.18, 22.79, stack, 0.05, 0.72, 0.59);
    for (const edge of [-1, 1])
      for (const x of [-23.78, -22.72]) box(shadow, x, 22.79, stack + edge * 0.6, 0.7, 0.72, 0.04);
    roof(-24.15, stack, 23.92, 2.65, 1.19, 0.34, true);

    // End pavilions, then the lower two-story side wings with a recessed attic.
    const edge = side < 0 ? 20.22 : 18.15;
    const wing = edge + 4.89;
    const face = side < 0 ? -31.64 : -31.56;
    box("sandstone", face, -3, side * wing, 16, 16.1, 9.78);
    roof(face, side * wing, 13.1, 16, 9.78, 2.08, true);
    for (const offset of [-2.42, 2.42]) {
      const z = (wing + offset) * side;
      windowBay(face, 2.04, z, 1.58, 2.92, 2, 6);
      windowBay(face, 6.57, z, 1.37, 2.15, 2, 5);
    }
    for (const offset of [-2.42, 0, 2.42]) windowBay(face, 11.51, (wing + offset) * side, 0.95, 1.18, 2, 3);
    windowBay(-26.97, 11.51, (edge - 0.85) * side, 0.93, 1.18, 2, 3);

    // Projecting returns at the two surveyed ends of the library.
    const end = side < 0 ? -51.59 : 49.52;
    const returnCenter = end - side * 3.05;
    box("sandstone", -26.54, -3, returnCenter, 9.84, 15.36, 6.1);
    roof(-26.54, returnCenter, 12.36, 9.84, 6.1, 1.88);
    for (const offset of [-1.37, 1.37]) {
      for (const y of [1.95, 5.23, 8.5]) windowBay(-26.54, y, returnCenter + offset, 1.25, 2.12, 2, 4);
    }
    const center = (edge + 17.7) * side;
    box("sandstone", face + 0.03, -3, center, 16, 12.35, 15.84);
    box("sandstone", face + 3.55, 9.32, center, 12.45, 3.25, 15.84);
    box("tile", face - 0.31, 10.05, center, 4.25, 0.18, 16, 0.39);
    roof(face + 3.55, center, 12.57, 12.45, 15.84, 1.78);
    for (const offset of [-5.2, 0, 5.2]) {
      windowBay(face + 0.03, 2.04, center + offset, 1.59, 2.92, 2, 6);
      windowBay(face + 0.03, 6.57, center + offset, 1.37, 2.15, 2, 5);
    }
    for (let i = -2; i <= 2; i++) windowBay(face + 3.55, 11.23, center + i * 2.7, 0.86, 0.89, 2, 2);

    // Raised terrace parapets and the two returns alongside the stair.
    box("sandstone", foot, -2.2, side * 29.4, 5.1, 3.94, 32.8);
    box(cap, foot - 0.075, 1.74, side * 29.4, 5.25, 0.14, 32.94);
  }

  // The six side bays sit just outside the pier axes in the west elevation.
  // The center window sits directly on the carved limestone door surround.
  box("panels", porticoFace, rise, 0, 0.1, 11.05, 28.1);
  for (const z of [-13, -8.35, -3, 0, 3, 8.35, 13]) {
    windowBay(porticoFace, 6.16, z, 1.44, 5.57, 4, 10);
    if (z !== 0) windowBay(porticoFace, 2.17, z, 1.39, 2.13, 2, 4);
  }
  for (const side of [-1, 1]) {
    box(limestone, -27.34, rise, side * 1.226, 0.32, 4.83, 0.56);
    box(bronze, -27.16, rise, side * 0.468, 0.11, 2.52, 0.93);
    box(0x425457, -27.177, 1.61, side * 0.47, 0.02, 1.96, 0.66, 0, true);
    box(0x967553, -27.26, 2.05, side * 0.12, 0.09, 0.37, 0.038);
    box(0x72634d, -27.186, 1.31, side * 0.468, 0.024, 0.21, 0.87);
    for (const y of [2.04, 2.54, 3.04]) box(bronze, -27.19, y, side * 0.47, 0.035, 0.077, 0.74);
  }
  box(shadow, -27.136, 3.8, 0, 0.122, 1.24, 1.91);
  group.add(carvedEntrance());
  box(0x353633, -28.49, rise + 0.007, 0, 1.32, 0.012, 1.95);
  box(0xb5b0a4, -27.23, rise + 0.018, 0, 0.08, 0.011, 1.89);
  for (const sign of [-1, 1]) {
    box(0x735947, -27.118, 1.305, sign * 7.75, 0.07, 0.11, 12.45);
    box(0x8d8b82, -27.24, 2.59, sign * 1.709, 0.19, 0.195, 0.14);
    box(0x473d37, -27.249, 2.61, sign * 1.709, 0.02, 0.092, 0.089);
    box(0x5f5043, -27.194, 2.23, sign * 0.083, 0.039, 0.112, 0.094);
    box(0x8b7565, -27.379, 5.003, sign * 0.949, 0.23, 0.053, 0.024);
    box(0xb39f81, -27.35, rise, sign * 0.969, 0.143, 3.72, 0.044);
  }
  box(0x986f40, -27.176, 3.74, 0, 0.062, 0.082, 1.89);
  box(limestone, -27.353, 5.02, 0, 0.34, 1.08, 3.02);
  box(cap, -27.393, 6.09, 0, 0.38, 0.09, 3.14);

  box(0xb58b72, landing, -0.92, 0, -26.95 - landing, rise + 0.92, 26);
  // Bake narrow contact shadows and paving joints into the terrace flags.
  const flags = raster(2048, 512);
  const pattern = randomSequence();
  flags.scale(2048 / 26, 512 / 6.4);
  flags.translate(13, 0);
  flags.fillStyle = "#755849";
  flags.fillRect(-13, 0, 26, 6.4);
  for (let row = 0; row < 8; row++) {
    for (let col = -9; col <= 9; col++) {
      const light = 53 + pattern() * 8;
      flags.fillStyle = `hsl(20,28%,${light}%)`;
      flags.fillRect((col + (row % 2) / 2) * 1.6, row * 0.8, 1.59, 0.79);
    }
  }
  const shade = flags.createLinearGradient(0, 0, 0, 6.4);
  shade.addColorStop(0, "#26171300");
  shade.addColorStop(0.85, "#26171333");
  shade.addColorStop(1, "#261713ce");
  flags.fillStyle = shade;
  flags.fillRect(-13, 0, 26, 6.4);
  function contact(z: number, v: number, r: number) {
    const shadow = flags.createRadialGradient(z, v, 0, z, v, r);
    shadow.addColorStop(0, "#180e09ff");
    shadow.addColorStop(0.43, "#180e099c");
    shadow.addColorStop(1, "#180e0900");
    flags.fillStyle = shadow;
    flags.fillRect(z - r, v - r, 2 * r, 2 * r);
  }
  for (const z of piers) contact(z, 2.35, 1.65);
  for (const z of [-1.77, 1.77]) contact(z, 1.55, 0.79);
  const floor = new Mesh(
    new PlaneGeometry(26, 6.4),
    new MeshStandardMaterial({ map: texture(flags), roughness: 0.96 }),
  );
  floor.material.map!.flipY = false;
  floor.rotation.order = "YXZ";
  floor.rotation.y = -Math.PI / 2;
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(landing + 3.2, rise + 0.006, 0);
  floor.receiveShadow = true;
  group.add(floor);
  const treads = 8;
  const run = (landing - foot) / treads;
  for (let i = 0; i < treads; i++) {
    const x = foot + i * run;
    const top = ((i + 1) * rise) / treads;
    box(0xab8069, x + 0.025, -0.33, 0, run - 0.025, top + 0.31, 26);
    for (let j = 0; j < 13; j++) {
      const color = new Color(0xc69b7e).multiplyScalar(0.91 + 0.15 * random()).getHex();
      box(color, x, top - 0.066, (j - 6) * 2, run, 0.066, 1.994);
    }
  }
  // The piers carry six courses of different rose, buff and russet slabs.
  for (const z of piers) {
    for (let i = 0; i < 6; i++) {
      const color = [0xd39e7e, 0xd8ab8b, 0xc6947b, 0xcda48d, 0xd79d75, 0xc49b87][Math.floor(random() * 6)];
      const matrix = new Matrix4().makeScale(1.314, 1.755, 1.314);
      matrix.setPosition(-30.95, rise + 1.755 * (i + 0.5), z);
      slabs.push({ matrix, color });
      box(joint, -31.611, rise + 1.755 * i, z, 1.322, 0.012, 1.322);
    }
    box(cap, -31.66, 11.81, z, 1.42, 0.115, 1.42);
    box(limestone, -31.73, 11.925, z, 1.56, 0.145, 1.56);
    box(cap, -31.795, 12.07, z, 1.69, 0.12, 1.69);
  }
  // Beaded cornice, recessed soffit panels and stone joints.
  box(limestone, -31.82, 12.19, 0, 5.01, 1.07, 28.15);
  for (let i = -5; i <= 5; i++) {
    box(cap, -31.815, 12.178, i * 2.5, 4.78, 0.031, 0.056);
    box(0xb8a487, -31.825, 12.19, i * 2.5, 0.01, 1.032, 0.013);
  }
  for (const x of [-31.24, -27.53]) box(cap, x, 12.149, 0, 0.106, 0.055, 28.05);
  box(0xab9279, -31.883, 13.171, 0, 0.166, 0.067, 28.22);
  box(0xc3ae92, -31.887, 12.186, 0, 0.104, 0.063, 28.23);
  for (const z of [-14.48, 14.48]) {
    box(0x78503d, -27.071, 2.05, z, 0.11, 15.72, 0.103);
    for (let i = 0; i < 7; i++) box(0x654633, -27.09, 2.32 + i * 2.51, z, 0.119, 0.055, 0.167);
  }
  for (let i = -28; i <= 28; i++) box(cap, -31.98, 13.21, i * 0.5, 0.26, 0.16, 0.32);
  box(limestone, -32.18, 13.36, 0, 5.32, 0.24, 28.94);
  box(0xa89980, -32.19, 13.6, 0, 5.4, 0.091, 29.04);
  box(cap, -31.82, 13.25, 0, 5.01, 0.115, 28.15);

  // Bronze wall lanterns and the two terracotta flower pots on the landing.
  const ornament = (x: number, y: number, z: number, d: number, h: number, color: number) => {
    ornaments.push({ matrix: new Matrix4().makeScale(d, h, d).setPosition(x, y, z), color });
  };
  for (const z of [-10.6, -5.35, 5.35, 10.6]) {
    box(bronze, -27.52, 3.82, z, 0.51, 0.06, 0.1);
    ornament(-27.44, 3.535, z, 0.165, 0.19, bronze);
    ornament(-27.44, 4.06, z, 0.309, 0.94, 0xffe5b2);
    ornament(-27.44, 4.54, z, 0.339, 0.079, bronze);
    ornament(-27.44, 4.605, z, 0.255, 0.087, bronze);
    ornament(-27.44, 4.688, z, 0.178, 0.086, bronze);
    ornament(-27.44, 4.74, z, 0.11, 0.23, bronze);
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      const m = new Matrix4().makeRotationZ(0.123);
      m.scale(new Vector3(0.034, 0.972, 0.034));
      m.setPosition(-0.247, 0, 0);
      m.premultiply(new Matrix4().makeRotationY(angle));
      m.premultiply(new Matrix4().makeTranslation(-27.44, 4.057, z));
      fittings.push({ matrix: m, color: bronze });
    }
  }
  for (const z of [-1.77, 1.77]) {
    ornament(-31.75, rise + 0.395, z, 0.473, 0.79, 0xa24e2b);
    ornament(-31.75, rise + 0.784, z, 0.508, 0.105, 0xb66136);
    for (let i = 0; i < 110; i++) {
      const a = random() * Math.PI * 2,
        r = Math.sqrt(random()) * 0.48;
      const flower = r < 0.41 && random() < 0.42;
      const y = rise + 1.11 - r * r * 1.79 + random() * 0.14 + (flower ? 0.16 : 0);
      const s = flower ? 0.077 : 0.135;
      // Let the outer foliage trail down the sides of each pot. Reuse the
      // same clusters and leave the front clear enough to see the terracotta.
      const trail = Math.max(0, (r - 0.41) / 0.07) * Math.abs(Math.cos(a));
      const matrix = new Matrix4()
        .makeScale(s, s + 0.16 * trail, s)
        .setPosition(-31.75 + Math.sin(a) * r, y - 0.43 * trail, z + Math.cos(a) * (r + 0.12 * trail));
      flowers.push({
        matrix,
        color: flower ? (random() < 0.7 ? 0xe33420 : 0xffc335) : random() < 0.4 ? 0x839725 : 0x536a20,
      });
    }
  }

  function batch(
    name: string,
    items: Instance[],
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    cast = true,
  ) {
    const mesh = new InstancedMesh(geometry, material, items.length);
    mesh.name = name;
    items.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new Color(color));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const solid = new MeshStandardMaterial({ roughness: 0.82, color: 0xf9ece3 });
  // Pale sandstone slabs have fine mottling, sediment veins and worn edges.
  const stone = raster(384, 512);
  stone.fillStyle = "#f8f6f3";
  stone.fillRect(0, 0, 384, 512);
  for (let i = 0; i < 8500; i++) {
    stone.fillStyle = random() < 0.5 ? "#49241014" : "#ffffff7a";
    stone.fillRect(random() * 384, random() * 512, random() ** 4 * 46 + 1, random() * 2 + 0.4);
  }
  const edge = stone.createLinearGradient(0, 0, 0, 512);
  edge.addColorStop(0, "#ffffff");
  edge.addColorStop(0.01, "#ffffff00");
  edge.addColorStop(0.96, "#39211300");
  edge.addColorStop(1, "#39211330");
  stone.fillStyle = edge;
  stone.fillRect(0, 0, 384, 512);
  const patches = mineralField(384, 512, random);
  const slabData = stone.getImageData(0, 0, 384, 512);
  for (let i = 0; i < slabData.data.length; i += 4) {
    // Narrow iron bands follow the edges of the mineral patches.
    const patch = patches[i] - 128;
    const vein = Math.max(0, 1 - Math.abs(patch + 28) / 5);
    const sediment = 0.27 * patch - 12 * vein + (random() - 0.5) * 29 - 5;
    for (let c = i; c < i + 3; c++) slabData.data[c] += sediment;
  }
  stone.putImageData(slabData, 0, 0);
  const grain = texture(stone);
  batch(
    "norlin-piers",
    slabs,
    new BoxGeometry(),
    new MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 0.012, roughness: 0.91 }),
  );
  batch(
    "norlin-stone-coping",
    masonry,
    new BoxGeometry(),
    new MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 0.015, roughness: 0.93 }),
  );
  batch("norlin-millwork", fittings, new BoxGeometry(), solid);
  batch(
    "norlin-glass",
    glazing,
    // Opaque backing and projecting frames hide the sides. Preserve the
    // west face of the unit box, including its per-pane reflection angle.
    new PlaneGeometry().rotateY(-Math.PI / 2).translate(-0.5, 0, 0),
    glassMaterial(),
    false,
  );
  batch("norlin-ornaments", ornaments, new CylinderGeometry(1, 0.63, 1, 12), solid);
  batch("norlin-flowers", flowers, new DodecahedronGeometry(), solid, false);
  for (const finish of Object.keys(surfaces) as Finish[]) {
    for (const surface of surfaces[finish]) surface.deleteAttribute("uv");
    const geometry = mergeGeometries(surfaces[finish]);
    projectFinish(geometry, finish);
    // Darken the deep soffit and base of the panel wall, which a single
    // directional shadow map cannot distinguish from open-sky ambient light.
    if (finish === "panels") {
      const tint = [];
      const p = geometry.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const light = p.getY(i) > 7 ? 0.69 : 0.99;
        tint.push(light, light, light);
      }
      geometry.setAttribute("color", new Float32BufferAttribute(tint, 3));
      finishes.panels.vertexColors = true;
    }
    const mesh = new Mesh(geometry, finishes[finish]);
    mesh.name = "norlin-" + finish;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Wording and line breaks from the University Libraries George Norlin archive.
  function inscription(lines: string[], x: number, y: number, width: number, height: number) {
    const ctx = raster(lines.length === 1 ? 2048 : 1024, lines.length === 1 ? 64 : 384);
    const row = ctx.canvas.height / lines.length;
    ctx.font = row * 0.69 + "px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const spacing = (ctx.canvas.width - 20) / Math.max(...lines.map((line) => line.length));
    lines.forEach((line, i) => {
      for (let j = 0; j < line.length; j++) {
        const u = ctx.canvas.width / 2 + (j - (line.length - 1) / 2) * spacing;
        ctx.save();
        ctx.translate(u, 0);
        ctx.scale(Math.min(1, spacing / Math.max(1, ctx.measureText(line[j]).width)), 1);
        ctx.fillStyle = "#fce7c8";
        ctx.fillText(line[j], 0, row * (i + 0.53));
        ctx.fillStyle = "#493d36";
        ctx.fillText(line[j], 0, row * (i + 0.5));
        ctx.restore();
      }
    });
    const mesh = new Mesh(
      new PlaneGeometry(width, height),
      new MeshStandardMaterial({ map: texture(ctx), transparent: true, depthWrite: false }),
    );
    mesh.position.set(x, y, 0);
    mesh.rotation.y = -Math.PI / 2;
    mesh.receiveShadow = true;
    mesh.name = "norlin-inscription";
    group.add(mesh);
  }
  inscription(["WHO KNOWS ONLY HIS OWN GENERATION REMAINS ALWAYS A CHILD"], -31.831, 12.78, 16.66, 0.57);

  return group;
}
