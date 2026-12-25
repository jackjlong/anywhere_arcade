import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  type Scene,
} from "three";

// Small groups of swifts bank above the open lawns. Each group traces a
// different ellipse. The inside wing drops as they turn, with short glides
// between bursts of flapping. All silhouettes share one dynamic buffer.
export function addSwifts(scene: Scene) {
  const groups = [
    { x: -292, z: -124, rx: 33, rz: 12, n: 3 },
    { x: 4, z: -130, rx: 37, rz: 22, n: 4 },
    { x: -119, z: 1, rx: 68, rz: 32, n: 4 },
    { x: -185, z: -57, rx: 45, rz: 31, n: 3 },
    { x: 262, z: 301, rx: 57, rz: 48, n: 4 },
    { x: -57, z: 277, rx: 42, rz: 33, n: 3 },
  ];
  const count = groups.reduce((n, g) => n + g.n, 0);
  const geometry = new BufferGeometry();
  const pos = new Float32BufferAttribute(new Float32Array(3 * 18 * count), 3);
  pos.setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", pos);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ color: 0x26272a, side: DoubleSide }));
  mesh.name = "swifts";
  mesh.frustumCulled = false;
  scene.add(mesh);
  return (seconds: number) => {
    let vertex = 0;
    for (const g of groups) {
      for (let i = 0; i < g.n; i++) {
        const a = seconds * (0.156 + i * 0.002) + i * 0.095 - 0.62;
        const rx = g.rx + i * 1.7,
          rz = g.rz - 1.9 * i;
        const x = g.x + rx * Math.cos(a),
          z = g.z + rz * Math.sin(a);
        const y = 22 + i * 1.6 + Math.sin(a * 3 + i) * 2.8;
        const yaw = Math.atan2(-rx * Math.sin(a), rz * Math.cos(a));
        const dx = Math.sin(yaw),
          dz = Math.cos(yaw);
        const bank = 0.15 + 0.29 * Math.pow(Math.cos(a), 2);
        const lift =
          Math.sin(seconds * 23 + i * 4) * Math.min(1, Math.max(0, Math.sin(seconds * 2.1 + i) * 2)) * 0.115;
        function point(side: number, up: number, forward: number) {
          pos.setXYZ(vertex++, x + dx * forward + dz * side, y + up + side * bank, z + dz * forward - dx * side);
        }
        for (const sign of [-1, 1]) {
          point(0, 0, 0.19);
          point(sign * 0.06, 0, -0.03);
          point(sign * 0.023, 0.012, -0.25);
          point(0, 0.01, 0.13);
          point(sign * 0.19, lift * 0.55 + 0.024, 0.057);
          point(0, 0.01, -0.115);
          point(sign * 0.19, lift * 0.55 + 0.024, 0.057);
          point(sign * 0.38, lift, -0.135);
          point(0, 0.01, -0.115);
        }
      }
    }
    pos.needsUpdate = true;
  };
}
