import { breezeTime } from "./breeze.ts";
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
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
import { coreBuildings } from "./worlds/boulder/main-campus/core/buildings.ts";

/**
 * Old Main, matched to the existing hip, porch and tower. The Gothic caps,
 * louvres and slate crest follow CU Alumni's 2023 Old Main Renovation photo.
 * Heights and bay proportions are visual estimates.
 */
export function oldMainDetails(elevationAt: (x: number, z: number) => number) {
  const group = new Group();
  group.name = "old-main-details";
  const ring = coreBuildings.find((b) => b.role === "old-main")!.ring;
  group.position.y = Math.min(...ring.map(([x, z]) => elevationAt(x, z)));
  const brick = 0x9e4431,
    darkBrick = 0x84372a,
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
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, tilt = 0, yaw = 0) {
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

  // Slate skin offset above the original hip, retaining all surveyed jogs.
  const cx = -212.65214,
    cz = -59.4358;
  const inset = Math.min(...ring.map(([x, z]) => Math.hypot(x - cx, z - cz))) * 0.45;
  const roof = [...ring].reverse().map(([x, z]) => {
    const len = Math.hypot(x - cx, z - cz),
      nx = (x - cx) / len,
      nz = (z - cz) / len;
    return {
      low: [x + nx * 0.81, 11.054, z + nz * 0.81] as Pt,
      high: [x - nx * inset, 14.89, z - nz * inset] as Pt,
    };
  });
  for (let i = 0; i < roof.length; i++) {
    const a = roof[i],
      b = roof[(i + 1) % roof.length];
    face(a.low, b.low, b.high, a.high, slate);
    face(a.high, b.high, [cx, 14.9, cz], [cx, 14.9, cz], slate);
  }

  // Trace the surveyed south walls at the original bay centers. Add the third
  // storey, sandstone hood moulds, muntins and the corbels below the eaves.
  for (const i of [1, 4, 5, 6, 7, 8, 9, 11, 12, 14, 0]) {
    const [x, z] = ring[i],
      [x1, z1] = ring[(i + 1) % ring.length];
    const dx = x1 - x,
      dz = z1 - z,
      len = Math.hypot(dx, dz);
    const yaw = Math.atan2(-dz, dx);
    const wide = Math.abs(dx) < Math.abs(dz) * 0.55 && len > 8;
    const gap = wide ? 3.4 : 2.9;
    const count = Math.max(1, Math.round((len - gap) / (wide ? 4.55 : 3.7)));
    for (let bay = 0; bay < count; bay++) {
      const t = (gap / 2 + ((bay + 0.5) * (len - gap)) / count) / len;
      if (wide) {
        for (const sill of [1.13, 4.68, 7.91])
          gothic(
            x + t * dx - (0.486 * dz) / len,
            sill,
            z + t * dz + (0.486 * dx) / len,
            1.91,
            sill > 7 ? 2.35 : 3.17,
            false,
            yaw,
          );
        continue;
      }
      for (const sill of [1.09, 4.49, 7.82]) {
        gothic(x + t * dx - (0.215 * dz) / len, sill, z + t * dz + (0.215 * dx) / len, 1.23, 2.43, false, yaw);
      }
    }
    for (let j = 0.29; j < len; j += 0.56) {
      box(
        x + (j * dx) / len - (0.11 * dz) / len,
        10.16,
        z + (j * dz) / len + (0.11 * dx) / len,
        0.29,
        0.41,
        0.25,
        brick,
        0,
        yaw,
      );
    }
    box(x + dx / 2 - (0.09 * dz) / len, 0.81, z + dz / 2 + (0.09 * dx) / len, len, 0.18, 0.25, stone, 0, yaw);
  }

  // Raised entrance bay above the retained portico and panelled blue doors.
  const door = -213.15;
  box(door, 9.53, -50.15, 5.5, 7.96, 6.35, darkBrick);
  for (let row = 0; row < 61; row++) {
    for (let col = 0; col < 19; col++) {
      const hue = [0x9f4533, 0xad513c, 0xa44c36, 0x99402d][(row * 13 + col * 7 + row * col) % 4];
      box(door - 2.73 + col * 0.295 + (row % 2) * 0.147, 5.72 + row * 0.128, -46.97, 0.286, 0.118, 0.082, hue);
    }
  }
  for (const s of [-1, 1]) {
    const x = door + 2.69 * s;
    box(x, 9.69, -46.86, 0.46, 8.22, 0.58, brick);
    for (const y of [6.23, 9.23, 12.25, 13.83]) box(x, y, -46.86, 0.56, 0.14, 0.71, stone);
    for (const sill of [6.28, 9.42]) gothic(door + s * 0.906, sill, -46.9, 1.13, 2.67);
    box(door + s * 0.543, 1.72, -48.21, 1.064, 2.68, 0.135, 0x374a5b);
    box(door + s * 1.21, 1.706, -48.22, 0.25, 2.83, 0.38, stone);
    for (const y of [0.89, 2.14]) {
      box(door + s * 0.533, y, -48.128, 0.831, y < 1 ? 0.64 : 1.57, 0.053, 0x253443);
      box(door + s * 0.533, y, -48.09, 0.751, y < 1 ? 0.54 : 1.47, 0.041, y < 1 ? slate : glass);
    }
    box(door + s * 0.121, 1.43, -48.035, 0.054, 0.334, 0.046, 0xc49f63);
    box(door + s * 0.625, 3.53, -48.23, 1.643, 0.29, 0.38, stone, -s * 0.635);
    face([door, 3.06, -48.15], [door + 1.13 * s, 3.06, -48.15], [door, 3.95, -48.15], [door, 3.95, -48.15], frame);
    for (const off of [1.65, 4.95]) {
      box(door + s * off, 4.61, -45.95, 0.871, 0.275, 0.871, stone);
    }
    box(door + s * 9, 14.85, -57, 0.88, 3.06, 1.27, brick);
    box(door + s * 9, 16.39, -57, 1.065, 0.18, 1.448, stone);
  }
  for (let i = -3; i <= 3; i++) {
    box(door + i * 0.735, 13.58, -46.975, 0.424, 0.57, 0.381, brick);
    box(door + i * 0.735, 13.866, -46.975, 0.507, 0.1, 0.42, stone);
  }
  box(door, 5.63, -46.83, 12.79, 0.207, 3.727, slate);
  for (let i = -17; i <= 17; i++) box(door + i * 0.349, 5.4, -45.446, 0.181, 0.185, 0.17, stone);

  // Wrap the existing square tower and pyramid in an octagonal slate mansard.
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    gothic(cx + Math.sin(a) * 3.22, 15.96, cz + Math.cos(a) * 3.22, 1.29, 2.67, true, a);
  }
  function octagon(top: number, bottom: number, y: number, height: number, color: number) {
    const geometry = new CylinderGeometry(top, bottom, height, 8, 1, false, Math.PI / 8);
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 0.82 }));
    mesh.position.set(cx, y, cz);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  octagon(3.13, 5.09, 21.998, 4.82, slate);
  octagon(3.22, 3.22, 24.47, 0.19, stone);
  octagon(5.17, 5.17, 19.57, 0.19, iron);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      sn = Math.sin(a),
      cs = Math.cos(a);
    if (i % 2 === 0) {
      box(cx + sn * 3.91, 21.45, cz + cs * 3.91, 0.829, 1.596, 0.838, slate, 0, a);
      gothic(cx + sn * 4.31, 20.7, cz + cs * 4.31, 0.69, 1.69, true, a);
    }
    for (let j = -3; j <= 3; j++) {
      const leg = j * 0.374;
      box(
        cx + sn * 2.854 + cs * leg,
        24.94,
        cz + cs * 2.854 - sn * leg,
        0.037,
        Math.abs(j) === 3 ? 1.213 : 0.788,
        0.04,
        iron,
      );
    }
    box(cx + sn * 2.854, 25.279, cz + cs * 2.854, 2.374, 0.056, 0.056, iron, 0, a);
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
  const forms = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial({ roughness: 0.75 }), boxes.length);
  boxes.forEach(({ transform, color }, i) => {
    forms.setMatrixAt(i, transform);
    forms.setColorAt(i, new Color(color));
  });
  const panels = new BufferGeometry();
  panels.setAttribute("position", new Float32BufferAttribute(positions, 3));
  panels.setAttribute("color", new Float32BufferAttribute(colors, 3));
  panels.computeVertexNormals();
  const surfaces = new Mesh(panels, new MeshStandardMaterial({ vertexColors: true, side: DoubleSide }));
  forms.castShadow = forms.receiveShadow = surfaces.castShadow = surfaces.receiveShadow = true;
  // Move the stripes and star positions together, with zero displacement
  // on the hoist. The same updated geometry supplies the shadow pass.
  const vertices = panels.getAttribute("position");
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
    vertices.needsUpdate = true;
    for (let i = startOfStars; i < boxes.length; i++) {
      starPose.copy(boxes[i].transform);
      const e = starPose.elements;
      e[14] += wave(e[12], e[13]);
      forms.setMatrixAt(i, starPose);
    }
    forms.instanceMatrix.needsUpdate = true;
  };
  group.add(forms, surfaces);
  return { group, updateFlag };
}
