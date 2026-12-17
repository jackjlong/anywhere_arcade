import {
  BoxGeometry,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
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
  batch(
    "umc-hardware",
    hardware,
    new MeshStandardMaterial({ color: 0xc4a36b, metalness: 0.57, roughness: 0.42 }),
  );
  // The contiguous run of opaque quads on way 46217915 spans
  // x −85.07..−23.19 and z 238.61..238.88. Stay inside both returns.
  const screen = new Box3(
    new Vector3(-84.7, foundation + 0.25, 238.45),
    new Vector3(-23.5, level + site.umc.height - 0.25, 239.2),
  );
  return { group, screen };
}
