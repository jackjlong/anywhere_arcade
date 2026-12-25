import { breezeTime } from "./breeze.ts";
import { palette } from "./look.ts";
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";
import { coreBuildings } from "./worlds/boulder/main-campus/core/footprints.ts";

/**
 * Old Main, seen from the south quad and Macky Drive. The Gothic caps,
 * louvres and slate crest follow CU Alumni's 2023 Old Main Renovation photo.
 * Heights and bay proportions are visual estimates.
 */
export function oldMainDetails(elevationAt: (x: number, z: number) => number) {
  const group = new Group();
  group.name = "old-main-details";
  const core = coreBuildings.find((b) => b.role === "old-main")!;
  const ring = core.ring;
  group.position.y = Math.min(...ring.map(([x, z]) => elevationAt(x, z)));
  const brick = palette.brick,
    darkBrick = 0x763226,
    stone = 0xd2b794,
    iron = 0x263238;
  const slate = 0x48535f,
    frame = 0x26323c,
    glass = 0x53809c;
  const boxes: { transform: Matrix4; color: number }[] = [];
  const positions: number[] = [];
  const colors: number[] = [];
  const angles = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const normal = new Vector3(0, 0, 1);
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    tilt = 0,
    yaw = 0,
  ) {
    angles.setFromAxisAngle(up, yaw).multiply(new Quaternion().setFromAxisAngle(normal, tilt));
    const transform = new Matrix4().compose(new Vector3(x, y, z), angles, new Vector3(w, h, d));
    boxes.push({ transform, color });
  }
  type Pt = [number, number, number];
  function face(a: Pt, b: Pt, c: Pt, d: Pt, tint: number) {
    const color = new Color(tint);
    for (const p of [a, b, c, a, c, d]) {
      positions.push(...p);
      colors.push(color.r, color.g, color.b);
    }
  }

  function gothic(x: number, y: number, z: number, width: number, height: number, vent = false, yaw = 0) {
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw);
    const point = (u: number, v: number, t: number): Pt => [x + u * cs + t * sn, y + v, z - u * sn + t * cs];
    const bar = (u: number, v: number, t: number, w: number, h: number, d: number, tint: number, tilt = 0) =>
      box(...point(u, v, t), w, h, d, tint, tilt, yaw);
    const r = width / 2,
      spring = height - r * 0.77;
    bar(0, spring / 2, 0, width, spring, 0.16, frame);
    bar(0, 0, 0.08, width + 0.31, 0.115, 0.34, stone);
    if (!vent) {
      bar(0, spring / 2, 0.082, width - 0.17, spring - 0.09, 0.035, glass);
      bar(0, spring / 2, 0.112, 0.046, spring, 0.045, frame);
      for (const k of [0.25, 0.5, 0.75]) bar(0, spring * k, 0.104, width - 0.09, 0.041, 0.047, frame);
    } else {
      for (let t = 0.14; t < spring; t += 0.23) bar(0, t, 0.105, width - 0.13, 0.108, 0.125, slate);
    }
    // Two curved courses of sandstone over a pointed transom.
    for (const sign of [-1, 1]) {
      let u = r,
        v = 0;
      for (let j = 1; j <= 5; j++) {
        const t = j / 5,
          nextU = r * (1 - t * t),
          nextV = r * (0.95 * t - 0.18 * t * t);
        const du = sign * (nextU - u),
          dv = nextV - v;
        face(
          point(0, spring + v, 0.077),
          point(sign * u, spring + v, 0.077),
          point(sign * nextU, spring + nextV, 0.077),
          point(0, spring + nextV, 0.077),
          vent ? frame : glass,
        );
        bar(
          sign * (u + nextU) * 0.5,
          spring + (v + nextV) * 0.5,
          0.086,
          Math.hypot(du, dv) + 0.065,
          0.183,
          0.28,
          stone,
          Math.atan2(dv, du),
        );
        u = nextU;
        v = nextV;
      }
      bar(sign * (r + 0.022), spring, 0.095, 0.263, 0.119, 0.33, stone);
    }
    bar(0, spring + r * 0.36, 0.098, 0.045, r * 0.73, 0.048, iron);
  }

  // Slate hip following the mapped wall returns.
  const roofX = -212.65214,
    roofZ = -59.4358;
  const inset = Math.min(...ring.map(([x, z]) => Math.hypot(x - roofX, z - roofZ))) * 0.45;
  const roof = [...ring].reverse().map(([x, z]) => {
    const len = Math.hypot(x - roofX, z - roofZ),
      nx = (x - roofX) / len,
      nz = (z - roofZ) / len;
    return {
      low: [x + nx * 0.81, 13.525, z + nz * 0.81] as Pt,
      high: [x - nx * inset, 15.88, z - nz * inset] as Pt,
    };
  });
  for (let i = 0; i < roof.length; i++) {
    const a = roof[i],
      b = roof[(i + 1) % roof.length];
    face(a.low, b.low, b.high, a.high, slate);
    face(a.high, b.high, [roofX, 15.88, roofZ], [roofX, 15.88, roofZ], slate);
  }

  // CU's northeast and southeast views show paired hoods under a corbel
  // course, with elongated chapel windows on the east half of the south wall.
  const bays: [number, number[]][] = [
    [0, [0.16, 0.26, 0.46, 0.56, 0.76, 0.86]],
    [1, [0.16, 0.27, 0.61, 0.72]],
    [4, [0.33, 0.44, 0.71, 0.82]],
    [5, [0.5]],
    [6, [0.37, 0.63]],
    [7, [0.5]],
    [8, [0.36, 0.64]],
    [9, [0.5]],
    [11, [0.29, 0.46]],
    [12, [0.53, 0.7]],
    [14, [0.39, 0.59]],
  ];
  for (const [i, fractions] of bays) {
    const [x, z] = ring[i],
      [x1, z1] = ring[(i + 1) % ring.length];
    const dx = x1 - x,
      dz = z1 - z,
      len = Math.hypot(dx, dz);
    const yaw = Math.atan2(-dz, dx);
    for (const t of fractions) {
      const u = x + t * dx - (0.068 * dz) / len;
      const v = z + t * dz + (0.068 * dx) / len;
      if (i >= 4 && i <= 6) {
        gothic(u, 2.52, v, 1.11, 5.59, false, yaw);
      } else {
        for (const sill of [2.54, 6.14]) gothic(u, sill, v, 1.03, 2.52, false, yaw);
      }
      gothic(u, 9.49, v, 1.03, 2.79, false, yaw);
    }
    for (let j = 0.29; j < len; j += 0.56) {
      box(
        x + (j * dx - 0.11 * dz) / len,
        12.63,
        z + (j * dz + 0.11 * dx) / len,
        0.29,
        0.41,
        0.25,
        brick,
        0,
        yaw,
      );
    }
    box(x + dx / 2 - (0.09 * dz) / len, 1.84, z + dz / 2 + (0.09 * dx) / len, len, 0.18, 0.25, stone, 0, yaw);
  }
  for (const [x, z] of [
    [-227, -54],
    [-227, -65],
    [-220, -65],
    [-200, -52],
    [-198, -55],
    [-201, -64],
  ]) {
    box(x, 15.4, z, 0.7, 3.81, 0.78, brick);
    box(x, 17.25, z, 0.86, 0.19, 0.94, stone);
  }

  // Each mapped entry has its own tower. CU's Sundance venues photo shows
  // the short south cap behind the taller flag tower on the north side.
  const doors = core.entrances;
  const north = doors.find((d) => d.kind === "yes")!;
  const south = doors.find((d) => d.kind === "main")!;
  const northWidth = 5.66;
  const cx = north.x,
    cz = north.z + northWidth / 2;
  const rings: { x: number; z: number }[][] = [];
  const threshold = 1.98;
  const flights = [north, south].map((entry) => {
    const { x, z } = entry;
    const isSouth = entry === south;
    const side = isSouth ? 1 : -1;
    const count = isSouth ? 7 : 11;
    const landing = 1.24;
    const tread = 0.34;
    const length = landing + count * tread;
    const foot = elevationAt(x, z + side * length) - group.position.y;
    const rise = (threshold - foot) / count;
    const half = isSouth ? 1.38 : 1.85;
    const wall = (d: number) => z + side * d;
    const yaw = isSouth ? 0 : Math.PI;
    const width = isSouth ? 3.34 : northWidth;
    const shaftZ = z - (side * width) / 2;
    const top = isSouth ? 18.27 : 19.6;
    const tile = 0x514843;
    const blue = 0x394d62;
    // The buttresses return to the lower wall on both sides of the entry.
    box(x, 7.17, shaftZ, width, 14.5, width + 0.16, brick);
    if (!isSouth) {
      // Capped brick teeth at the transition from the square entry to the drum.
      for (let k = -2; k <= 2; k++) {
        box(x + k * 0.88, 14.35, wall(0.11), 0.44, 0.73, 0.3, brick);
        box(x + k * 0.88, 14.75, wall(0.11), 0.48, 0.09, 0.34, stone);
      }
    }
    for (const s of [-1, 1]) {
      const edge = x + s * (width / 2 - 0.16);
      box(edge, 7.27, wall(0.07), 0.42, 14.53, 0.37, darkBrick);
      for (const y of [1.94, 6.06, 9.54, 14.57]) box(edge, y, wall(0.08), 0.54, 0.13, 0.52, stone);
      for (const y of [6.12, 9.65]) {
        if (isSouth && s === 1) continue;
        gothic(
          x + (isSouth ? 0 : s * 0.89),
          y,
          wall(0.15),
          isSouth ? 1.02 : 0.92,
          y > 9 ? 3.09 : 2.63,
          false,
          yaw,
        );
      }
    }
    // North door has paired pointed blue leaves. South has a single
    // rectangular light over a recessed foot panel.
    if (!isSouth) gothic(x, threshold, wall(0.16), 1.9, 3.44, false, yaw);
    const leaves = isSouth ? 1 : 2;
    for (let j = 0; j < leaves; j++) {
      const u = x + (j - (leaves - 1) / 2) * 0.953;
      box(u, threshold + 1.36, wall(0.283), 0.935, 2.72, 0.102, blue);
      box(u, threshold + 0.42, wall(0.34), 0.74, 0.53, 0.027, frame);
      box(u, threshold + 0.42, wall(0.36), 0.64, 0.44, 0.027, blue);
      box(u, threshold + 1.77, wall(0.35), 0.753, 1.65, 0.056, isSouth ? frame : slate);
      box(u + (j ? -0.36 : 0.36), threshold + 0.94, wall(0.43), 0.054, 0.34, 0.066, 0xc49f63);
    }
    if (isSouth) box(x, threshold + 2.81, wall(0.25), 1.41, 0.18, 0.36, stone);
    box(x, threshold / 2, wall(landing / 2), half * 2, threshold, landing, stone);
    for (let i = 0; i < count; i++) {
      const y = threshold - i * rise;
      const v = wall(landing + (i + 0.5) * tread);
      box(x, y / 2 - 0.14, v, half * 2, y + 0.16, tread, 0xb7987b);
      box(x, y - 0.031, v, half * 2, 0.062, tread, stone);
    }
    for (const s of [-1, 1]) {
      const u = x + s * half;
      const middle = wall(landing + (count * tread) / 2);
      const slope = Math.atan2(rise, tread);
      box(u, threshold + 0.87, wall(landing / 2), 0.067, 0.067, landing, iron);
      box(
        u,
        threshold + 0.87 - (count * rise) / 2,
        middle,
        count * Math.hypot(tread, rise),
        0.067,
        0.067,
        iron,
        -slope,
        (-side * Math.PI) / 2,
      );
      for (const d of [0.16, landing, length - 0.12]) {
        const y = threshold - (Math.max(0, d - landing) * rise) / tread;
        box(u, y + 0.395, wall(d), 0.06, 0.96, 0.06, iron);
      }
      rings.push([
        { x: u - 0.06, z: wall(-0.1) },
        { x: u + 0.06, z: wall(-0.1) },
        { x: u + 0.06, z: wall(length) },
        { x: u - 0.06, z: wall(length) },
      ]);
    }

    // Faceted brick drums, louvres and the flared lower lip of each roof.
    // Keep the faces in the same mesh as the roof and the cast-iron crest.
    const radius = width * 0.56;
    function course(bottom: number, high: number, r0: number, r1: number, tint: number) {
      const pt = (i: number, r: number, y: number): Pt => {
        const a = ((i + 0.5) * Math.PI) / 4;
        return [x + r * Math.sin(a), y, shaftZ + r * Math.cos(a)];
      };
      for (let i = 0; i < 8; i++)
        face(pt(i, r0, bottom), pt(i + 1, r0, bottom), pt(i + 1, r1, high), pt(i, r1, high), tint);
    }
    course(13.9, top, radius, radius, brick);
    course(top - 0.22, top, radius, radius * 1.13, stone);
    const crown = isSouth ? 19.48 : 24.38;
    course(top, top + 0.4, radius * 1.13, radius, tile);
    course(top + 0.4, crown, radius, radius * 0.78, slate);
    course(crown, crown + 0.16, radius * 0.81, radius * 0.81, stone);
    course(crown + 0.16, crown + 0.16, radius * 0.81, 0, slate);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const sn = Math.sin(a),
        cs = Math.cos(a);
      if (!isSouth && i % 2) continue;
      const dist = radius * 0.94;
      gothic(x + sn * dist, 15.22, shaftZ + cs * dist, isSouth ? 0.63 : 0.91, isSouth ? 2.34 : 3.44, true, a);
      if (isSouth) continue;
      box(x + sn * 2.58, 21.46, shaftZ + cs * 2.58, 0.84, 1.54, 0.71, slate, 0, a);
      gothic(x + sn * 2.92, 20.71, shaftZ + cs * 2.92, 0.69, 1.69, true, a);
    }
    return { x, z, side, half, length, landing, rise, tread };
  });

  function walk(base: typeof elevationAt) {
    return (x: number, z: number) => {
      const ground = base(x, z);
      if (Math.abs(x - cx) > 2.2 || z < north.z - 5.3 || z > south.z + 4) return ground;
      for (const f of flights) {
        const run = (z - f.z) * f.side;
        if (Math.abs(x - f.x) > f.half || run < 0 || run > f.length + f.tread / 2) continue;
        // Interpolate between tread centers. Ease the final half-tread
        // into the local grass or pavement, including the cross slope.
        const step = Math.max(0, (run - f.landing) / f.tread - 0.5);
        const height = group.position.y + threshold - step * f.rise;
        const weight = Math.min(1, 0.5 + (f.length - run) / f.tread);
        return ground + weight * Math.max(0, height - ground);
      }
      return ground;
    };
  }

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const sn = Math.sin(a),
      cs = Math.cos(a);
    const r = 2.28;
    for (let j = -3; j <= 3; j++) {
      const leg = j * 0.31;
      box(
        cx + sn * r + cs * leg,
        24.94,
        cz + cs * r - sn * leg,
        0.037,
        Math.abs(j) === 3 ? 1.213 : 0.788,
        0.04,
        iron,
      );
    }
    box(cx + sn * r, 25.279, cz + cs * r, 1.92, 0.056, 0.056, iron, 0, a);
  }
  box(cx, 27.663, cz, 0.084, 6.5, 0.084, stone);
  box(cx, 30.954, cz, 0.166, 0.163, 0.166, 0xc1923a);
  const startOfCloth = positions.length / 3;
  // Pleated cloth, with the canton subdivided separately from the stripes.
  function cloth(t: number, v: number): Pt {
    return [cx + t * 2.84, 30.7 - v * 1.52 - 0.46 * t * t, cz + 0.243 * Math.sin(t * 9 - v)];
  }
  for (let j = 0; j < 13; j++)
    for (let i = 0; i < 25; i++) {
      face(
        cloth(i / 25, j / 13),
        cloth((i + 1) / 25, j / 13),
        cloth((i + 1) / 25, (j + 1) / 13),
        cloth(i / 25, (j + 1) / 13),
        i < 10 && j < 7 ? 0x203b67 : j % 2 ? 0xf3efdf : 0xaf2a34,
      );
    }
  const startOfStars = boxes.length;
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 6 - (j % 2); i++) {
      box(
        ...cloth((i + 0.5 + (j % 2) / 2) / 15, ((j + 0.5) * 7) / 117),
        0.042,
        0.042,
        0.056,
        0xf9f5e9,
        Math.PI / 4,
      );
    }
  const forms = new InstancedMesh(
    new BoxGeometry(),
    new MeshStandardMaterial({ roughness: 0.75 }),
    boxes.length,
  );
  boxes.forEach(({ transform, color }, i) => {
    forms.setMatrixAt(i, transform);
    forms.setColorAt(i, new Color(color));
  });
  const panels = new BufferGeometry();
  const vertices = new Float32BufferAttribute(positions, 3);
  panels.setAttribute("position", vertices);
  panels.setAttribute("color", new Float32BufferAttribute(colors, 3));
  panels.computeVertexNormals();
  const surfaces = new Mesh(panels, new MeshStandardMaterial({ vertexColors: true, side: DoubleSide }));
  forms.castShadow = forms.receiveShadow = surfaces.castShadow = surfaces.receiveShadow = true;
  // Move the stripes and star positions together, with zero displacement
  // on the hoist. The same updated geometry supplies the shadow pass.
  const starPose = new Matrix4();
  function wave(x: number, y: number) {
    const t = (x - cx) / 2.84;
    const v = (30.7 - y - 0.46 * t * t) / 1.52;
    const phase = 9 * t - v;
    return (
      0.243 * t * (Math.sin(phase - 4.9 * breezeTime.value) - Math.sin(phase)) +
      0.08 * t * Math.sin(4 * t - breezeTime.value * 2.2)
    );
  }
  let last = 0;
  const updateFlag = () => {
    if (breezeTime.value === last) return;
    last = breezeTime.value;
    for (let i = startOfCloth; i < vertices.count; i++) {
      vertices.setZ(i, positions[i * 3 + 2] + wave(vertices.getX(i), vertices.getY(i)));
    }
    // All architecture is static. A culled frame can leave ranges pending,
    // so replace the previous identical range before submitting the flag.
    vertices.clearUpdateRanges();
    vertices.addUpdateRange(startOfCloth * 3, (vertices.count - startOfCloth) * 3);
    vertices.needsUpdate = true;
    for (let i = startOfStars; i < boxes.length; i++) {
      starPose.copy(boxes[i].transform);
      const e = starPose.elements;
      e[14] += wave(e[12], e[13]);
      forms.setMatrixAt(i, starPose);
    }
    forms.instanceMatrix.clearUpdateRanges();
    forms.instanceMatrix.addUpdateRange(startOfStars * 16, (boxes.length - startOfStars) * 16);
    forms.instanceMatrix.needsUpdate = true;
  };
  group.add(forms, surfaces);
  return { group, updateFlag, walk, rings };
}
