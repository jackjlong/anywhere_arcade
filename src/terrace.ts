import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";

/** Slatted benches and litter bins visible in CU's photos of the west terrace. */
export function terraceFurniture(height: (x: number, z: number) => number) {
  const group = new Group();
  const rings: { x: number; z: number }[][] = [];
  const metal = 0x2c3331;
  const trim = 0x4c4b42;
  const boxes = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial({ roughness: 0.77 }), 380);
  const drums = new InstancedMesh(
    new CylinderGeometry(1, 1, 1, 24),
    new MeshStandardMaterial({ roughness: 0.55, metalness: 0.38 }),
    16,
  );
  const hoops = new InstancedMesh(new TorusGeometry(0.22, 0.022, 8, 32), drums.material, 2);
  group.add(boxes, drums, hoops);
  group.name = "norlin-plaza-furniture";
  boxes.count = drums.count = hoops.count = 0;
  for (const mesh of [boxes, drums, hoops]) mesh.castShadow = mesh.receiveShadow = true;
  const up = new Vector3(0, 1, 0),
    side = new Vector3(0, 0, 1);
  function item(
    mesh: InstancedMesh,
    tint: number,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    angle = 0,
    axis = side,
  ) {
    const matrix = new Matrix4().compose(
      new Vector3(x, y, z),
      new Quaternion().setFromAxisAngle(axis, angle),
      new Vector3(dx, dy, dz),
    );
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, new Color(tint));
  }
  function footprint(x: number, z: number, dx: number, dz: number) {
    rings.push([
      { x: x - dx, z: z - dz },
      { x: x + dx, z: z - dz },
      { x: x + dx, z: z + dz },
      { x: x - dx, z: z + dz },
    ]);
  }
  const x = -39.7;
  for (const z of [-8.15, -4.9, 2.84, 6.09]) {
    const y = height(x, z);
    footprint(x, z, 0.34, 1.08);
    for (let i = 0; i < 6; i++) {
      const tint = 0x49453d;
      item(boxes, tint, x - 0.222 + i * 0.087, y + 0.455, z, 0.075, 0.045, 2.15);
    }
    for (let i = 0; i < 31; i++) {
      item(boxes, metal, x + 0.257, y + 0.74, z - 1.02 + i * 0.068, 0.035, 0.529, 0.038, -0.2);
    }
    for (const h of [0.5, 1.0]) {
      item(boxes, metal, x + 0.26 + (h - 0.75) * 0.2, y + h, z, 0.06, 0.053, 2.16);
    }
    for (const offset of [-0.92, 0.92]) {
      for (const sign of [-1, 1])
        item(boxes, metal, x + sign * 0.18, y + 0.18, z + offset, 0.07, 0.5, 0.065, 0.17 * sign);
      item(boxes, metal, x, y + 0.403, z + offset, 0.57, 0.068, 0.073);
      item(boxes, metal, x + 0.29, y + 0.685, z + offset, 0.053, 0.61, 0.045, -0.2);
      item(boxes, metal, x - 0.19, y + 0.55, z + offset, 0.042, 0.25, 0.048);
      item(boxes, metal, x + 0.01, y + 0.68, z + offset, 0.46, 0.04, 0.06);
    }
  }
  for (const z of [-6.52, 4.46]) {
    const y = height(x, z);
    footprint(x, z, 0.1, 0.11);
    item(hoops, trim, x, y + 0.77, z, 1, 1, 1, Math.PI / 2, up);
    item(drums, metal, x, y + 0.35, z, 0.036, 0.8, 0.036);
  }
  for (const z of [-10.55, 8.49]) {
    const y = height(x, z);
    footprint(x, z, 0.32, 0.32);
    item(drums, metal, x, y + 0.47, z, 0.315, 0.96, 0.315);
    for (const h of [0.09, 0.82, 0.96]) item(drums, trim, x, y + h, z, 0.351, 0.049, 0.351);
    item(drums, 0x101413, x, y + 0.99, z, 0.253, 0.01, 0.253);
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * i) / 12;
      item(boxes, trim, x + 0.32 * Math.sin(a), y + 0.45, z + 0.32 * Math.cos(a), 0.055, 0.75, 0.025, a, up);
    }
  }
  return { group, rings };
}
