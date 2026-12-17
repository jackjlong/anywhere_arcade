import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";
import { project } from "./worlds/boulder/main-campus/grounds/coordinates.ts";

// Selected amenity=bicycle_parking nodes © OpenStreetMap contributors, ODbL
// https://www.openstreetmap.org/copyright . Columns: node id, latitude, longitude,
// approximate row bearing in the campus x,z plane, parallel to the nearest walk.
// Only positions are mapped. Rack style, capacity and parked bikes are illustrative.
const sites = [
  [2136688352, 40.0090346, -105.2716378, 0],
  [339489630, 40.0084537, -105.2715442, -0.5],
  [2153573615, 40.0093681, -105.2708921, 0],
  [2153573613, 40.0093656, -105.2708094, 0],
  [2261042997, 40.008138, -105.2706716, 1.61],
  [2138298863, 40.0082059, -105.270065, -0.02],
  [2153573594, 40.0088814, -105.2698045, -1.56],
  [2153573592, 40.0088147, -105.2698034, -1.56],
  [2153573582, 40.0083664, -105.2737761, 0.05],
  [2703445597, 40.0078466, -105.2719312, 0.01],
  [2703445599, 40.0078457, -105.2717155, 0.04],
  [2138298856, 40.0073378, -105.2721266, 1.53],
  [2138298850, 40.0072644, -105.2721238, -0.15],
  [2144234616, 40.0065613, -105.2723649, 1.57],
  [2144234612, 40.0064918, -105.2723683, 1.57],
  [2144234611, 40.0062545, -105.2694252, -1.57],
  [2144234647, 40.0081552, -105.2685842, 0],
  [2137932934, 40.007649, -105.2685284, -1.56],
  [2137932927, 40.007585, -105.2685266, -1.56],
  [8260762868, 40.0065895, -105.2672599, 0],
  [8260762869, 40.0065946, -105.267223, 0],
] as const;

export function createBicycles(elevationAt: (x: number, z: number) => number) {
  const group = new Group();
  group.name = "campus-bicycle-parking";
  const rings: { x: number; z: number }[][] = [];
  const steel = 0x757e7d,
    dark = 0x262729,
    silver = 0xbabbb6;
  const paint = [0x35615a, 0xa3432b, 0x334765, 0xd3a548, 0x2d3038, 0xa4aaa9, 0x6f2635];
  const bars = new InstancedMesh(
    new CylinderGeometry(1, 1, 1, 6),
    new MeshStandardMaterial({ metalness: 0.36, roughness: 0.48 }),
    sites.length * 64,
  );
  const tires = new InstancedMesh(
    new TorusGeometry(1, 0.066, 5, 24),
    new MeshStandardMaterial({ color: 0x212225, roughness: 0.91 }),
    sites.length * 4,
  );
  for (const mesh of [bars, tires]) {
    mesh.count = 0;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const spokes: number[] = [];
  const up = new Vector3(0, 1, 0);
  function tube(a: Vector3, b: Vector3, r: number, color: number) {
    const axis = b.clone().sub(a);
    const size = new Vector3(r, axis.length(), r);
    const rotation = new Quaternion().setFromUnitVectors(up, axis.normalize());
    bars.setMatrixAt(bars.count, new Matrix4().compose(a.clone().lerp(b, 0.5), rotation, size));
    bars.setColorAt(bars.count++, new Color(color));
  }
  for (const [id, lat, lon, angle] of sites) {
    const { x, z } = project(lat, lon);
    const c = Math.cos(angle),
      s = Math.sin(angle);
    function plan(u: number, v: number) {
      return { x: x + s * u + c * v, z: z - c * u + s * v };
    }
    function ground(u: number, v: number) {
      const p = plan(u, v);
      return elevationAt(p.x, p.z);
    }
    rings.push([plan(-0.92, -0.8), plan(0.92, -0.8), plan(0.92, 0.8), plan(-0.92, 0.8)]);
    for (const side of [-1, 1]) {
      const lane = side * 0.4;
      const base = ground(0, lane);
      function rack(u: number, h: number) {
        const p = plan(u, lane);
        return new Vector3(p.x, base + h, p.z);
      }
      // Rounded shoulders and footings on an inverted U.
      for (const end of [-1, 1]) {
        const u = end * 0.4;
        const bottom = ground(u, lane) - base;
        tube(rack(u, bottom - 0.06), rack(u, 0.73), 0.032, steel);
        tube(rack(u, bottom - 0.02), rack(u, bottom + 0.025), 0.08, steel);
        tube(rack(u, 0.71), rack(end * 0.3, 0.81), 0.032, steel);
      }
      tube(rack(-0.32, 0.8), rack(0.32, 0.8), 0.032, steel);
      if (side === 1 && id % 3 === 0) continue;
      const seed = id + (side + 1) * 2;
      const color = paint[seed % paint.length];
      const direction = (id % 2 ? 1 : -1) * side;
      const wheel = 0.305 + (seed % 3) * 0.011;
      const front = ground(0.54 * direction, lane - side * 0.12);
      const rear = ground(-0.54 * direction, lane - side * 0.12);
      // Fit the frame to both wheel contacts and lean the top tube into its rack.
      function bike(u: number, h: number, v = 0) {
        const p = plan(u * direction, lane - side * (0.16 - 0.12 * h) + v);
        return new Vector3(p.x, (front + rear) / 2 + (u * (front - rear)) / 1.08 + h, p.z);
      }
      const axle = wheel * 1.066;
      const tilt = new Quaternion()
        .setFromAxisAngle(up, Math.PI / 2 - angle)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), side * 0.12));
      for (const u of [-0.54, 0.54]) {
        const center = bike(u, axle);
        tires.setMatrixAt(tires.count++, new Matrix4().compose(center, tilt, new Vector3().setScalar(wheel)));
        tube(bike(u, axle, -0.055), bike(u, axle, 0.055), 0.031, silver);
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * i) / 8;
          const radius = new Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(wheel).applyQuaternion(tilt);
          spokes.push(...center.clone().sub(radius).toArray(), ...center.clone().add(radius).toArray());
        }
      }
      const saddle = 0.91 + (seed % 4) * 0.035;
      const crank = bike(-0.1, 0.295),
        seat = bike(-0.21, saddle - 0.18),
        head = bike(0.36, 0.81),
        back = bike(-0.54, axle);
      tube(back, seat, 0.014, color);
      tube(back, crank, 0.014, color);
      tube(crank, seat, 0.022, color);
      tube(crank, head, 0.025, color);
      tube(seed % 4 === 0 ? bike(-0.15, 0.5) : seat, head, 0.021, color);
      tube(bike(0.54, axle), head, 0.022, dark);
      tube(seat, bike(-0.25, saddle), 0.015, silver);
      tube(bike(-0.36, saddle), bike(-0.12, saddle), 0.055, dark);
      tube(bike(-0.25, saddle - 0.08), bike(-0.31, saddle - 0.08), 0.029, 0xb7271d);
      const h = 0.97 + (seed % 3) * 0.04;
      tube(head, bike(0.34, h), 0.017, silver);
      tube(bike(0.34, h, -0.29), bike(0.34, h, 0.29), 0.014, steel);
      for (const hand of [-1, 1]) {
        tube(bike(0.34, h, hand * 0.19), bike(0.29, h + 0.02, hand * 0.31), 0.022, dark);
        tube(crank, bike(-0.1 + hand * 0.11, 0.295 + hand * 0.08, hand * 0.1), 0.016, steel);
      }
      tube(bike(-0.1, 0.295, -0.04), bike(-0.1, 0.295, 0.04), 0.077, dark);
    }
  }
  const wire = new BufferGeometry();
  wire.setAttribute("position", new Float32BufferAttribute(spokes, 3));
  group.add(
    new LineSegments(
      wire,
      new LineBasicMaterial({ color: 0x9e9d92, transparent: true, opacity: 0.42, depthWrite: false }),
    ),
  );
  return { group, rings };
}
