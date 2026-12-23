import {
  BoxGeometry,
  Box3,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from "three";
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";
import { buildUmcFarrand } from "./worlds/boulder/main-campus/umc-farrand/geometry.ts";
import { site } from "./worlds/boulder/main-campus/umc-farrand/site.ts";

type Elevation = (x: number, z: number) => number;

// The southern doors and lintels project beyond the OSM wall plane.
export const umcThreshold = [
  { x: -63.11, z: 238.7 },
  { x: -59.15, z: 238.7 },
  { x: -59.15, z: 239.34 },
  { x: -63.11, z: 239.34 },
];

/**
 * Draw only the UMC portion of the mapped UMC / Farrand dataset. The full
 * campus already supplies the field, canopy, roads and continuous terrain.
 * Keep each floor level but place individual thresholds on the local grade.
 */
export function createUmc(buildings: Group, elevationAt: Elevation) {
  const group = new Group();
  group.name = "umc-farrand";
  const { meshes, instances } = buildUmcFarrand();
  const { ring, baseY } = site.umc;
  const find = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return source as Mesh<BufferGeometry, MeshStandardMaterial>;
  };
  const sash = find("window-bays");
  const stone = find("sandstone-walls").material;
  const tile = find("terracotta-roofs").material;
  const limestone = find("limestone-trim").material;
  const grades = ring.map((p) => elevationAt(p.x, p.z)).sort((a, b) => a - b);
  // Anchor the first storey to the upper half of the sloping site. Extend the
  // foundation below the lowest corner so no gaps open under the long walls.
  const level = grades[Math.floor(grades.length * 0.72)];
  const foundation = grades[0] - 1.5;

  for (const raw of meshes) {
    if (!raw.name.startsWith("umc-")) continue;
    const geom = new BufferGeometry();
    const course = raw.name === "umc-courses";
    const roof = raw.name === "umc-roof";
    const position = new BufferAttribute(raw.positions, 3);
    for (let i = 0; i < position.count; i++) {
      const offset = position.getY(i) - baseY;
      position.setY(i, raw.name === "umc-walls" && offset < 0 ? foundation : level + offset);
    }
    geom.setAttribute("position", position);
    // The source boxes use an outward local Z, which reflects their winding.
    if (course) {
      const idx = raw.indices;
      for (let i = 0; i < idx.length; i += 3) {
        const b = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = b;
      }
    }
    geom.setIndex(new BufferAttribute(raw.indices, 1));
    geom.computeVertexNormals();
    const material = roof ? tile : course ? limestone : stone;
    projectFinish(geom, roof ? "tile" : "sandstone");
    const mesh = new Mesh(geom, material);
    mesh.name = raw.name;
    // Write depth before distant stone, glass and foliage on the mall.
    if (raw.name === "umc-walls") mesh.renderOrder = -1;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Preserve the generator's spacing and corner exclusions. Its local +Z
  // points outside, while campus sashes face -Z. Build an orthonormal basis
  // per opening so every instance has positive determinant and draws outside.
  const panels: Matrix4[] = [];
  const colors: Color[] = [];
  const surrounds: Matrix4[] = [];
  const doorLeaves: Matrix4[] = [];
  const hardware: Matrix4[] = [];
  const up = new Vector3(0, 1, 0);
  // Reserve headroom for each independently graded lintel. Near the high
  // west corner a second-storey sill would otherwise cut the door opening.
  const thresholds: Vector3[] = [];
  const entries = instances.find((item) => item.name === "umc-doors")!;
  for (let i = 0; i < entries.matrices.length; i += 16) {
    const x = entries.matrices[i + 12];
    const z = entries.matrices[i + 14];
    thresholds.push(new Vector3(x, elevationAt(x, z), z));
  }
  for (const item of instances) {
    if (item.name !== "umc-doors" && item.name !== "umc-windows") continue;
    for (let i = 0; i < item.matrices.length; i += 16) {
      const source = new Matrix4().fromArray(item.matrices, i);
      const axis = new Vector3().setFromMatrixColumn(source, 0).normalize();
      const out = new Vector3().setFromMatrixColumn(source, 2).normalize();
      const center = new Vector3().setFromMatrixPosition(source);
      const basis = new Matrix4().makeBasis(axis, up, out.clone().negate());
      const grade = elevationAt(center.x, center.z);
      function place(list: Matrix4[], u: number, y: number, depth: number, w: number, h: number, d: number) {
        const pos = center.clone().addScaledVector(axis, u).addScaledVector(out, depth);
        pos.y = y;
        list.push(
          basis
            .clone()
            .scale(new Vector3(w, h, d))
            .setPosition(pos),
        );
      }
      function glass(u: number, y: number, depth: number, w: number, h: number) {
        place(panels, u, y, depth, w, h, 1);
        const k = Math.abs(Math.sin(center.x * 3.9 + center.z * 1.71 + y * 0.8));
        colors.push(new Color(k < 0.22 ? 0xebc9a4 : 0xc1d8ed).multiplyScalar(0.66 + k * 0.51));
      }
      if (item.name === "umc-windows") {
        const y = level + center.y - baseY;
        // The upper end of the site can swallow a low basement opening.
        if (y - 1.025 < grade + 0.05) continue;
        if (thresholds.some((p) => y < p.y + 4.08 && Math.hypot(center.x - p.x, center.z - p.z) < 2.11))
          continue;
        // The west projection carries the tall dark lights and limestone
        // base; the generator grid would cut through that bay.
        if (center.x < -108.4 && center.z > 209.4 && center.z < 229.6) continue;
        // Shield plaques sit on the west wing faces under the two stacks.
        if (center.x < -101.6 && center.x > -104.6 && center.y - baseY > 8.4) {
          if (center.z > 203.2 && center.z < 207.4) continue;
          if (center.z > 232.2 && center.z < 236.6) continue;
        }
        // Southwest colonnade glass sits behind the round columns.
        if (center.z > 264.6 && center.x < -84.4 && center.x > -103.6 && center.y - baseY < 8.2)
          continue;
        // Terrace arches frame the ground-floor lights on the Euclid wall.
        if (center.z > 238.4 && center.z < 239.2 && center.y - baseY < 5.2 && center.x > -84.6 && center.x < -24.2)
          continue;
        // Wider divided lights along the terrace, with a continuous
        // limestone head and sill. Keep the upper sash rhythm intact.
        if (center.z > 238.6 && center.z < 239 && center.y - baseY < 5 && center.x > -77 && center.x < -25) {
          place(surrounds, 0, y, 0, 2.15, 2.03, 0.15);
          place(surrounds, 0, y - 1.045, 0.08, 2.29, 0.14, 0.33);
          place(surrounds, 0, y + 1.05, 0.065, 2.29, 0.13, 0.29);
          for (const side of [-1, 1]) glass(side * 0.48, y, 0.084, 0.89, 1.81);
          continue;
        }
        place(surrounds, 0, y, 0, 1.51, 1.87, 0.14);
        place(surrounds, 0, y - 0.96, 0.058, 1.68, 0.13, 0.272);
        glass(0, y - 0.03, 0.081, 1.25, 1.53);
      } else {
        place(doorLeaves, 0, grade + 1.25, 0.106, 1.8, 2.73, 0.166);
        for (const sign of [-1, 1]) {
          place(surrounds, sign * 0.991, grade + 1.3, 0.106, 0.222, 2.91, 0.33);
          glass(sign * 0.436, grade + 1.34, 0.197, 0.686, 1.91);
          place(hardware, sign * 0.127, grade + 1.19, 0.235, 0.049, 0.49, 0.084);
        }
        place(surrounds, 0, grade + 2.738, 0.124, 2.32, 0.264, 0.362);
        place(surrounds, 0, grade + 2.94, 0.092, 2.51, 0.157, 0.52);
      }
    }
  }

  const box = new BoxGeometry();
  function batch(name: string, matrices: Matrix4[], material: MeshStandardMaterial, window = false) {
    const mesh = new InstancedMesh(window ? sash.geometry : box, material, matrices.length);
    mesh.name = name;
    matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      if (window) mesh.setColorAt(i, colors[i]);
    });
    mesh.castShadow = !window;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  batch("umc-windows", panels, sash.material, true);
  batch("umc-doors", doorLeaves, find("doors").material);
  batch("umc-limestone", surrounds, limestone);

  // Photo-matched roofscape and west bay. Footprint, doors and collision stay.
  const roofY = level + site.umc.height;
  const darkGlass = new MeshStandardMaterial({
    color: 0x1b242c,
    roughness: 0.28,
    metalness: 0.18,
  });
  const iron = new MeshStandardMaterial({ color: 0x1a1c1e, metalness: 0.42, roughness: 0.48 });
  const pane = new MeshStandardMaterial({ color: 0x1a232b, roughness: 0.2, metalness: 0.16 });
  const louver = new MeshStandardMaterial({ color: 0x2a3136, roughness: 0.62, metalness: 0.08 });
  const joint = new MeshStandardMaterial({ color: 0xb4ada2, roughness: 0.94, metalness: 0.02 });
  const sconce = new MeshStandardMaterial({ color: 0xd8c7a2, roughness: 0.38, metalness: 0.22 });
  function add(mesh: Mesh, name?: string) {
    if (name) mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  function slab(
    w: number,
    h: number,
    d: number,
    material: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
    name?: string,
  ) {
    const mesh = new Mesh(new BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    return add(mesh, name);
  }
  function hip(cx: number, cz: number, w: number, d: number, rise: number, eave: number, name?: string) {
    const alongX = w >= d;
    const ridge = Math.max(1.1, alongX ? w - d : d - w);
    const hx = w / 2;
    const hz = d / 2;
    const y0 = eave;
    const y1 = eave + rise;
    const c = [
      [cx - hx, y0, cz - hz],
      [cx + hx, y0, cz - hz],
      [cx + hx, y0, cz + hz],
      [cx - hx, y0, cz + hz],
    ];
    const r = alongX
      ? [
          [cx - ridge / 2, y1, cz],
          [cx + ridge / 2, y1, cz],
        ]
      : [
          [cx, y1, cz - ridge / 2],
          [cx, y1, cz + ridge / 2],
        ];
    const faces: number[][] = alongX
      ? [
          [...c[0], ...r[0], ...c[1]],
          [...c[1], ...r[0], ...r[1]],
          [...c[1], ...r[1], ...c[2]],
          [...c[2], ...r[1], ...c[3]],
          [...c[3], ...r[1], ...r[0]],
          [...c[3], ...r[0], ...c[0]],
        ]
      : [
          [...c[0], ...r[0], ...c[1]],
          [...c[1], ...r[0], ...r[1]],
          [...c[1], ...r[1], ...c[2]],
          [...c[2], ...r[1], ...c[3]],
          [...c[3], ...r[1], ...r[0]],
          [...c[3], ...r[0], ...c[0]],
        ];
    const positions = new Float32Array(faces.flat());
    const geom = new BufferGeometry();
    geom.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geom.computeVertexNormals();
    projectFinish(geom, "tile");
    const mesh = add(new Mesh(geom, tile), name);
    slab(alongX ? ridge + 0.35 : 0.42, 0.16, alongX ? 0.42 : ridge + 0.35, tile, cx, y1 + 0.04, cz);
    // A thin limestone lip, not a full plate: the street view should read as tile.
    slab(w + 0.22, 0.1, 0.16, limestone, cx, eave - 0.04, cz - hz);
    slab(w + 0.22, 0.1, 0.16, limestone, cx, eave - 0.04, cz + hz);
    slab(0.16, 0.1, d + 0.22, limestone, cx - hx, eave - 0.04, cz);
    slab(0.16, 0.1, d + 0.22, limestone, cx + hx, eave - 0.04, cz);
    return mesh;
  }
  function gableCap(x: number, z: number, w: number, d: number, rise: number, eave: number) {
    const hx = w / 2;
    const hz = d / 2;
    const y1 = eave + rise;
    const faces = [
      [x - hx, eave, z - hz, x - hx, eave, z + hz, x, y1, z + hz],
      [x - hx, eave, z - hz, x, y1, z + hz, x, y1, z - hz],
      [x + hx, eave, z + hz, x + hx, eave, z - hz, x, y1, z - hz],
      [x + hx, eave, z + hz, x, y1, z - hz, x, y1, z + hz],
      [x - hx, eave, z - hz, x, y1, z - hz, x + hx, eave, z - hz],
      [x + hx, eave, z + hz, x, y1, z + hz, x - hx, eave, z + hz],
    ];
    const geom = new BufferGeometry();
    geom.setAttribute("position", new Float32BufferAttribute(faces.flat(), 3));
    geom.computeVertexNormals();
    projectFinish(geom, "tile");
    add(new Mesh(geom, tile));
  }
  function pentRoof(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    tilt: number,
    name?: string,
    axis: "x" | "z" = "z",
  ) {
    const mesh = new Mesh(new BoxGeometry(w, 0.22, d), tile);
    mesh.position.set(x, y, z);
    if (axis === "z") mesh.rotation.z = tilt;
    else mesh.rotation.x = tilt;
    projectFinish(mesh.geometry, "tile");
    add(mesh, name);
    if (axis === "z") slab(0.18, 0.16, d + 0.12, limestone, x + w / 2 - 0.08, y - 0.28, z);
    else slab(w + 0.12, 0.16, 0.18, limestone, x, y - 0.28, z - d / 2 + 0.08);
  }
  function stack(
    x: number,
    z: number,
    h: number,
    openings: number,
    face: "west" | "south",
    name?: string,
  ) {
    const shaftW = openings >= 4 ? 2.85 : openings >= 3 ? 2.35 : 1.95;
    const shaftD = openings >= 4 ? 1.82 : 1.88;
    slab(shaftW, h, shaftD, stone, x, roofY + h / 2 - 0.08, z, name);
    slab(shaftW + 0.28, 0.18, shaftD + 0.28, limestone, x, roofY + h - 0.28, z);
    gableCap(x, z, shaftW + 0.55, shaftD + 0.48, 0.82, roofY + h - 0.08);
    const ventY = roofY + h - 1.12;
    const span = openings === 1 ? 0 : openings >= 4 ? 0.52 : 0.46;
    const ventW = openings === 1 ? 0.52 : 0.32;
    const ventH = openings === 1 ? 0.92 : 0.78;
    for (let i = 0; i < openings; i++) {
      const o = (i - (openings - 1) / 2) * span;
      if (face === "west") {
        slab(0.1, ventH + 0.16, ventW + 0.14, limestone, x - shaftW / 2 - 0.02, ventY, z + o);
        slab(0.14, ventH, ventW, darkGlass, x - shaftW / 2 - 0.07, ventY, z + o);
      } else {
        slab(ventW + 0.14, ventH + 0.16, 0.1, limestone, x + o, ventY, z + shaftD / 2 + 0.02);
        slab(ventW, ventH, 0.14, darkGlass, x + o, ventY, z + shaftD / 2 + 0.07);
      }
    }
  }
  hip(-56.4, 207.8, 88.4, 60.6, 3.15, roofY + 0.08, "umc-tile-hip");
  hip(-93.9, 252.4, 18.8, 26.8, 2.45, roofY + 0.02);
  hip(-15.4, 226.6, 16.4, 35.4, 2.35, roofY + 0.02);
  hip(-55.2, 174.2, 61.6, 8.2, 1.75, roofY + 0.1);
  hip(-54.2, 241.6, 58.8, 6.4, 1.35, roofY - 3.55);
  pentRoof(-54.1, roofY + 0.42, 237.15, 62.8, 3.55, -0.24, "umc-south-tile", "x");
  stack(-42.6, 232.4, 5.35, 3, "south", "umc-south-stack");

  // West projection from Commons File:CU_Boulder_UMC,_western_side.JPG.
  const westX = -111.88;
  const bayZ = 219.46;
  const westGrade = elevationAt(westX, bayZ);
  const bayW = 17.35;
  const cladX = westX - 0.52;
  const bayFace = cladX - 0.72;
  slab(1.42, 12.35, bayW, limestone, cladX, westGrade + 6.05, bayZ, "umc-west-bay");
  slab(0.55, 12.35, 0.48, limestone, westX - 0.22, westGrade + 6.05, bayZ - bayW / 2);
  slab(0.55, 12.35, 0.48, limestone, westX - 0.22, westGrade + 6.05, bayZ + bayW / 2);
  slab(1.55, 2.95, bayW + 0.55, limestone, westX - 0.58, westGrade + 1.38, bayZ);
  slab(0.32, 0.22, bayW + 0.72, limestone, bayFace - 0.1, westGrade + 2.88, bayZ);
  for (let course = 0; course < 14; course++) {
    const y = westGrade + 3.12 + course * 0.62;
    slab(0.07, 0.055, bayW - 0.12, joint, bayFace - 0.03, y, bayZ);
    const stagger = course % 2 === 0 ? 0 : 0.72;
    for (let j = 0; j < 11; j++) {
      const z = bayZ - 7.4 + stagger + j * 1.48;
      if (z < bayZ - bayW / 2 + 0.4 || z > bayZ + bayW / 2 - 0.4) continue;
      slab(0.06, 0.58, 0.045, joint, bayFace - 0.03, y + 0.31, z);
    }
  }
  for (const z of [212.45, 215.95, 219.46, 222.97, 226.47]) {
    slab(0.18, 1.18, 1.42, limestone, bayFace - 0.07, westGrade + 0.92, z);
    slab(0.1, 0.92, 1.16, pane, bayFace - 0.16, westGrade + 0.92, z);
    for (const bar of [-0.34, 0, 0.34]) {
      slab(0.05, 0.86, 0.045, iron, bayFace - 0.22, westGrade + 0.92, z + bar);
    }
    for (const bar of [-0.26, 0.26]) {
      slab(0.05, 0.045, 1.08, iron, bayFace - 0.22, westGrade + 0.92 + bar, z);
    }
  }
  const lightZ = [214.72, 219.46, 224.2];
  const lightY = level + 7.62;
  const lightH = 8.05;
  const lightW = 2.48;
  for (const z of lightZ) {
    slab(0.26, lightH + 0.48, lightW + 0.48, limestone, bayFace - 0.07, lightY, z);
    slab(0.12, lightH, lightW, pane, bayFace - 0.18, lightY, z);
    for (const u of [-0.41, 0.41]) slab(0.07, lightH - 0.06, 0.07, iron, bayFace - 0.26, lightY, z + u);
    for (const v of [-3.15, -1.89, -0.63, 0.63, 1.89, 3.15]) {
      slab(0.07, 0.065, lightW - 0.06, iron, bayFace - 0.26, lightY + v, z);
    }
    for (const side of [-1, 1]) {
      slab(0.16, 0.28, 0.16, sconce, bayFace - 0.22, lightY - 1.22, z + side * (lightW / 2 + 0.58));
    }
  }
  const balconyY = level + 3.92;
  slab(2.15, 0.26, 12.85, limestone, bayFace - 0.82, balconyY, bayZ);
  slab(0.14, 0.1, 12.55, iron, bayFace - 1.82, balconyY + 1.08, bayZ);
  slab(0.12, 0.08, 12.55, iron, bayFace - 1.82, balconyY + 0.18, bayZ);
  for (let i = 0; i < 36; i++) {
    slab(0.045, 0.96, 0.045, iron, bayFace - 1.82, balconyY + 0.62, bayZ - 6.05 + i * 0.345);
  }
  for (const z of [bayZ - 6.55, bayZ + 6.55]) {
    slab(0.72, 1.42, 0.95, limestone, bayFace - 0.62, balconyY + 0.58, z);
    slab(0.78, 0.16, 1.02, limestone, bayFace - 0.62, balconyY + 1.34, z);
  }
  pentRoof(westX - 1.85, level + 11.82, bayZ, 4.45, 18.55, 0.22, "umc-west-pent");
  pentRoof(-104.45, level + 10.55, 205.15, 3.15, 9.15, 0.18);
  pentRoof(-104.55, level + 10.55, 233.85, 3.15, 9.35, 0.18);
  slab(5.55, 4.35, 8.35, stone, -101.45, roofY + 0.62, 205.05, "umc-west-wing-n");
  slab(5.65, 4.55, 8.55, stone, -101.55, roofY + 0.72, 233.95, "umc-west-wing-s");
  hip(-101.45, 205.05, 6.05, 8.75, 1.35, roofY + 2.72);
  hip(-101.55, 233.95, 6.15, 8.95, 1.4, roofY + 2.92);
  stack(-101.35, 204.45, 6.15, 1, "west", "umc-west-stack-n");
  stack(-101.45, 234.55, 7.35, 4, "west", "umc-west-stack-s");
  stack(-93.4, 249.15, 6.15, 3, "south", "umc-sw-stack");
  const shield = new Shape();
  shield.moveTo(0, 0.98);
  shield.quadraticCurveTo(0.66, 0.78, 0.58, 0.12);
  shield.quadraticCurveTo(0.32, -0.58, 0, -0.98);
  shield.quadraticCurveTo(-0.32, -0.58, -0.58, 0.12);
  shield.quadraticCurveTo(-0.66, 0.78, 0, 0.98);
  const plaque = new ExtrudeGeometry(shield, { depth: 0.18, bevelEnabled: false });
  plaque.rotateY(-Math.PI / 2);
  for (const [x, z] of [
    [-103.22, 205.05],
    [-103.42, 233.95],
  ] as const) {
    const mesh = new Mesh(plaque, limestone);
    mesh.position.set(x, roofY - 2.35, z);
    add(mesh, "umc-west-shield");
  }
  slab(0.22, 2.05, 13.75, stone, bayFace + 0.55, level + 12.82, bayZ);
  for (let i = 0; i < 5; i++) {
    const z = bayZ - 4.85 + i * 2.42;
    slab(0.16, 1.52, 1.82, limestone, bayFace - 0.12, level + 12.82, z);
    slab(0.1, 1.26, 1.56, louver, bayFace - 0.2, level + 12.82, z);
    for (let k = 0; k < 8; k++) {
      slab(0.055, 0.06, 1.46, iron, bayFace - 0.26, level + 12.28 + k * 0.15, z);
    }
  }
  for (let i = 0; i < 3; i++) {
    const z = bayZ - 2.55 + i * 2.55;
    slab(0.14, 0.78, 1.95, limestone, bayFace - 0.1, level + 11.22, z);
    slab(0.08, 0.56, 1.7, pane, bayFace - 0.18, level + 11.22, z);
    slab(0.055, 0.055, 1.62, iron, bayFace - 0.24, level + 11.22, z);
  }

  // Southwest colonnade from the SKYDB south/southwest views: round
  // limestone columns, dark glass, metal screens and a tile roof.
  function column(x: number, z: number, y0: number, h: number) {
    const shaft = new Mesh(new CylinderGeometry(0.38, 0.44, h, 20), limestone);
    shaft.position.set(x, y0 + h / 2, z);
    add(shaft);
    slab(0.88, 0.2, 0.88, limestone, x, y0 + 0.1, z);
    slab(0.78, 0.16, 0.78, limestone, x, y0 + h + 0.08, z);
  }
  function lattice(x: number, y: number, z: number, w: number) {
    slab(w, 1.28, 0.06, iron, x, y, z);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 5; i++) {
        const ring = new Mesh(new TorusGeometry(0.15, 0.028, 6, 14), iron);
        ring.position.set(x - w / 2 + 0.22 + i * ((w - 0.4) / 4), y - 0.28 + row * 0.52, z + 0.04);
        add(ring);
      }
    }
  }
  const swZ = 267.05;
  const swX0 = -101.85;
  const swX1 = -86.15;
  const swBays = 6;
  const swDeck = elevationAt((swX0 + swX1) / 2, swZ);
  for (let i = 0; i <= swBays; i++) {
    const x = swX0 + ((swX1 - swX0) * i) / swBays;
    column(x, swZ, elevationAt(x, swZ), 4.85);
    if (i < swBays) {
      const nx = swX0 + ((swX1 - swX0) * (i + 0.5)) / swBays;
      slab(1.95, 3.45, 0.08, darkGlass, nx, swDeck + 2.78, swZ - 0.62);
      lattice(nx, swDeck + 0.82, swZ - 0.16, 1.78);
    }
  }
  slab(swX1 - swX0 + 1.35, 0.62, 0.58, limestone, (swX0 + swX1) / 2, swDeck + 5.12, swZ);
  const swRoof = new Mesh(new BoxGeometry(swX1 - swX0 + 1.75, 0.22, 4.25), tile);
  swRoof.position.set((swX0 + swX1) / 2, swDeck + 5.58, swZ + 0.68);
  swRoof.rotation.x = -0.22;
  projectFinish(swRoof.geometry, "tile");
  add(swRoof, "umc-sw-roof");
  const fascia = document.createElement("canvas");
  fascia.width = 2048;
  fascia.height = 192;
  const ink = fascia.getContext("2d")!;
  ink.fillStyle = "#d8d0c2";
  ink.fillRect(0, 0, 2048, 192);
  ink.fillStyle = "#4a433a";
  ink.font = "600 92px Palatino, Times, serif";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillText("UNIVERSITY MEMORIAL CENTER", 1024, 102);
  const fasciaMap = new CanvasTexture(fascia);
  fasciaMap.colorSpace = SRGBColorSpace;
  const name = new Mesh(
    new PlaneGeometry(16.4, 0.78),
    new MeshStandardMaterial({ map: fasciaMap, roughness: 0.72, metalness: 0.04 }),
  );
  name.position.set(-94.0, swDeck + 5.12, swZ + 0.32);
  add(name, "umc-sw-lettering");

  // Terrace arches from the SKYDB southwest lead. Keep the mapped doors open.
  function archBay(x: number, z: number) {
    const grade = elevationAt(x, z);
    const pier = 0.32;
    slab(pier, 3.65, 0.46, limestone, x - 1.26, grade + 1.82, z);
    slab(pier, 3.65, 0.46, limestone, x + 1.26, grade + 1.82, z);
    const ring = new Mesh(new TorusGeometry(1.26, 0.18, 8, 20, Math.PI), limestone);
    ring.position.set(x, grade + 3.62, z);
    add(ring);
    slab(2.84, 0.24, 0.46, limestone, x, grade + 3.62, z);
    slab(2.12, 3.22, 0.08, darkGlass, x, grade + 1.88, z - 0.18);
    slab(0.42, 0.42, 0.08, pane, x, grade + 3.55, z - 0.12);
    slab(1.85, 1.05, 0.06, iron, x, grade + 0.72, z + 0.08);
  }
  for (const x of [-76.4, -72.55, -68.7, -54.9, -51.05, -47.2, -43.35, -39.5, -35.65, -31.8, -27.95]) {
    if (Math.abs(x + 79.88) < 2.2 || Math.abs(x + 60.56) < 2.4) continue;
    archBay(x, 239.28);
  }

  // South terrace portal from the 2012 travel view and historic Paddock frames:
  // sandstone cheeks, limestone surround, square light over the mapped door.
  const portalX = -60.56;
  const portalZ = 238.92;
  const portalGrade = elevationAt(portalX, portalZ);
  slab(1.15, 7.85, 0.62, stone, portalX - 2.35, portalGrade + 3.95, portalZ + 0.12, "umc-south-portal");
  slab(1.15, 7.85, 0.62, stone, portalX + 2.35, portalGrade + 3.95, portalZ + 0.12);
  slab(5.85, 1.55, 0.62, stone, portalX, portalGrade + 7.15, portalZ + 0.12);
  slab(0.28, 4.35, 0.28, limestone, portalX - 1.42, portalGrade + 2.22, portalZ + 0.48);
  slab(0.28, 4.35, 0.28, limestone, portalX + 1.42, portalGrade + 2.22, portalZ + 0.48);
  slab(3.12, 0.32, 0.32, limestone, portalX, portalGrade + 4.48, portalZ + 0.5);
  slab(1.22, 1.22, 0.18, limestone, portalX, portalGrade + 5.62, portalZ + 0.42);
  slab(0.88, 0.88, 0.1, pane, portalX, portalGrade + 5.62, portalZ + 0.52);
  gableCap(portalX, portalZ + 0.18, 6.25, 1.05, 1.62, portalGrade + 7.85);

  batch(
    "umc-hardware",
    hardware,
    new MeshStandardMaterial({ color: 0xc4a36b, metalness: 0.57, roughness: 0.42 }),
  );
  // The contiguous run of opaque quads on way 46217915 spans
  // x −85.07..−23.19 and z 238.61..238.88. Stay inside both returns.
  const screen = new Box3(
    new Vector3(-84.7, foundation + 0.25, 238.45),
    new Vector3(-23.5, level + site.umc.height + 5.2, 239.2),
  );
  return { group, screen };
}
