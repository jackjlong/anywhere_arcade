import {
  BoxGeometry,
  BufferGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector3,
} from "three";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";
import { outwardSash } from "./landmarkMesh.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];

// OSM way 46938886. The arena is the polygonal mass north of Kittredge.
// Commons coverage is interior. Exterior notes stay limited to official
// CU / athletics copy, the campus aerial of the tan arena roof with solar
// arrays, and the 2026 Ceal Barry Plaza wall. Roof is a low arena cap,
// not a Klauder tile hall. Street elevations, canopy profile, and exact
// door-bay counts remain unconfirmed.
export const eventsCenterId = 46938886;
export const eventsCenterIds = new Set([eventsCenterId]);

const site = sites.find((item) => item.id === eventsCenterId)!;
const ring = site.ring as Ring;

function ringOf(source: Ring) {
  return source.map(([x, z]) => ({ x, z }));
}

export const eventsCenterRing = ringOf(ring);
export const rings = [eventsCenterRing];

function footprint(source: Ring) {
  const shape = new Shape();
  for (const [i, [x, z]] of source.entries()) {
    if (i) shape.lineTo(x, -z);
    else shape.moveTo(x, -z);
  }
  return shape;
}

function extrude(source: Ring, y0: number, y1: number, finish: "sandstone" | "tile") {
  const geometry = new ExtrudeGeometry(footprint(source), {
    bevelEnabled: false,
    depth: y1 - y0,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, y0, 0);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  projectFinish(flat, finish);
  return flat;
}

function signedArea(source: Ring) {
  let area = 0;
  for (let i = 0; i < source.length; i++) {
    const [x, z] = source[i];
    const [xx, zz] = source[(i + 1) % source.length];
    area += x * zz - xx * z;
  }
  return area / 2;
}

function outward(area: number, dx: number, dz: number, length: number) {
  const out = area < 0 ? -1 : 1;
  return { ox: (out * dz) / length, oz: (-out * dx) / length };
}

function mesh(geometry: BufferGeometry, material: MeshStandardMaterial, name: string) {
  const item = new Mesh(geometry, material);
  item.name = name;
  item.castShadow = item.receiveShadow = true;
  return item;
}

function nearestEdge(x: number, z: number) {
  const area = signedArea(ring);
  let best = { dist: Infinity, ox: 0, oz: 1, px: x, pz: z, yaw: 0, length: 0 };
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax;
    const dz = bz - az;
    const length = Math.hypot(dx, dz) || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (length * length)));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const dist = Math.hypot(x - px, z - pz);
    if (dist < best.dist) {
      const { ox, oz } = outward(area, dx, dz, length);
      best = { dist, ox, oz, px, pz, yaw: Math.atan2(ox, oz), length };
    }
  }
  return best;
}

export function createEventsCenter(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "cu-events-center";
  const find = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return source as Mesh<BufferGeometry, MeshStandardMaterial>;
  };
  const stone = find("sandstone-walls").material;
  const limestone = find("limestone-trim").material;
  const sash = find("window-bays");
  const doorMat = find("doors").material;
  const glassMat = sash.material;
  const roofMat = new MeshStandardMaterial({ color: 0xc4b49a, roughness: 0.9, metalness: 0.04 });
  const solarMat = new MeshStandardMaterial({ color: 0x2a333c, roughness: 0.38, metalness: 0.28 });
  const concrete = new MeshStandardMaterial({ color: 0xb7aa98, roughness: 0.86 });
  const baseMat = stone.clone();
  baseMat.color.setHex(0xc4a090);

  const grades = ring.map(([x, z]) => ground(x, z));
  const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
  const foundation = Math.min(...grades) - 1.6;
  // OSM tags four levels. Arena bowl height is estimated from that tag
  // and the three published interior levels, not from a street photo.
  const eave = grade + 20.4;

  group.add(mesh(extrude(ring, foundation, grade + 2.15, "sandstone"), baseMat, "events-base"));
  group.add(mesh(extrude(ring, grade + 2.05, eave, "sandstone"), stone, "events-walls"));
  group.add(mesh(extrude(ring, eave, eave + 0.38, "sandstone"), roofMat, "events-roof"));
  group.add(mesh(extrude(ring, eave + 0.32, eave + 1.05, "sandstone"), stone, "events-parapet"));

  // Aerial shows dark solar arrays on the tan arena roof. Counts and
  // spacing are silhouettes from that view, not a measured layout.
  const solar: Matrix4[] = [];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 8; col++) {
      const x = 848 + col * 8.4;
      const z = 412 + row * 12.2;
      solar.push(new Matrix4().makeScale(6.6, 0.12, 9.4).setPosition(x, eave + 0.48, z));
    }
  }
  const panels = new InstancedMesh(new BoxGeometry(1, 1, 1), solarMat, solar.length);
  panels.name = "events-solar";
  solar.forEach((matrix, i) => panels.setMatrixAt(i, matrix));
  group.add(panels);

  const area = signedArea(ring);
  const panes: Matrix4[] = [];
  const frames: Matrix4[] = [];
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const dx = xx - x;
    const dz = zz - z;
    const length = Math.hypot(dx, dz);
    if (length < 8) continue;
    const ux = dx / length;
    const uz = dz / length;
    const { ox, oz } = outward(area, dx, dz, length);
    const yaw = Math.atan2(ox, oz);
    const bays = Math.max(1, Math.floor((length - 4) / 7.4));
    for (let bay = 0; bay < bays; bay++) {
      const u = ((bay + 0.5) / bays) * length;
      const px = x + ux * u + ox * 0.12;
      const pz = z + uz * u + oz * 0.12;
      if (site.entrances.some((entrance) => Math.hypot(entrance.x - px, entrance.z - pz) < 8)) continue;
      panes.push(
        new Matrix4().makeRotationY(yaw).scale(new Vector3(1.15, 2.35, 1)).setPosition(px, grade + 8.6, pz),
      );
      frames.push(
        new Matrix4()
          .makeRotationY(yaw)
          .scale(new Vector3(1.42, 2.62, 0.14))
          .setPosition(px - ox * 0.02, grade + 8.6, pz - oz * 0.02),
      );
    }
  }

  const windows = new InstancedMesh(outwardSash(sash.geometry), glassMat, Math.max(1, panes.length));
  windows.name = "events-windows";
  panes.forEach((matrix, i) => windows.setMatrixAt(i, matrix));
  windows.count = panes.length;
  group.add(windows);
  const trim = new InstancedMesh(new BoxGeometry(1, 1, 1), limestone, Math.max(1, frames.length));
  trim.name = "events-trim";
  frames.forEach((matrix, i) => trim.setMatrixAt(i, matrix));
  trim.count = frames.length;
  group.add(trim);

  function publicEntry(x: number, z: number, width: number, stair: boolean, name: string) {
    const edge = nearestEdge(x, z);
    const y = ground(edge.px, edge.pz);
    const yaw = edge.yaw;
    const alongX = Math.cos(yaw);
    const alongZ = -Math.sin(yaw);
    const lobby = mesh(new BoxGeometry(width, 4.7, 0.28), glassMat, name + "-glass");
    lobby.position.set(edge.px + edge.ox * 0.16, y + 2.45, edge.pz + edge.oz * 0.16);
    lobby.rotation.y = yaw;
    group.add(lobby);
    const canopy = mesh(new BoxGeometry(width + 1.6, 0.32, 3.4), concrete, name + "-canopy");
    canopy.position.set(edge.px + edge.ox * 1.55, y + 4.85, edge.pz + edge.oz * 1.55);
    canopy.rotation.y = yaw;
    group.add(canopy);
    const leaves = Math.max(2, Math.round(width / 1.7));
    const doors = new InstancedMesh(new BoxGeometry(1, 1, 1), doorMat, leaves);
    doors.name = name + "-doors";
    for (let i = 0; i < leaves; i++) {
      const u = (i - (leaves - 1) / 2) * 1.55;
      doors.setMatrixAt(
        i,
        new Matrix4()
          .makeRotationY(yaw)
          .scale(new Vector3(1.35, 2.85, 0.1))
          .setPosition(
            edge.px + alongX * u + edge.ox * 0.22,
            y + 1.45,
            edge.pz + alongZ * u + edge.oz * 0.22,
          ),
      );
    }
    group.add(doors);
    for (const side of [-1, 1]) {
      const pier = mesh(new BoxGeometry(0.72, 5.4, 0.72), stone, name + "-pier");
      pier.position.set(
        edge.px + alongX * side * (width / 2 + 0.55) + edge.ox * 0.2,
        y + 2.7,
        edge.pz + alongZ * side * (width / 2 + 0.55) + edge.oz * 0.2,
      );
      pier.rotation.y = yaw;
      group.add(pier);
    }
    if (stair) {
      for (let s = 0; s < 8; s++) {
        const step = mesh(new BoxGeometry(width - 1.2, 0.16, 0.42), limestone, name + "-step");
        step.position.set(
          edge.px + edge.ox * (3.55 - s * 0.38),
          y + 0.08 + s * 0.16,
          edge.pz + edge.oz * (3.55 - s * 0.38),
        );
        step.rotation.y = yaw;
        group.add(step);
      }
    }
  }

  // OSM main entrance is the northwest ticket plaza. Athletics copy
  // places ticket sales and will-call there. West plaza is now Ceal
  // Barry Plaza; the southwest doors face the Flatirons.
  const main = site.entrances[0] ?? { x: 831.54, z: 398.03 };
  publicEntry(main.x, main.z, 12.4, true, "events-northwest");
  publicEntry(828.2, 446.3, 8.6, false, "events-west");
  publicEntry(837.4, 490.7, 8.2, false, "events-southwest");

  const ticket = nearestEdge(main.x, main.z);
  const ticketY = ground(ticket.px, ticket.pz);
  const booth = mesh(new BoxGeometry(4.6, 3.15, 3.2), stone, "events-ticket");
  booth.position.set(ticket.px + ticket.ox * 6.4 - Math.cos(ticket.yaw) * 9.2, ticketY + 1.58, ticket.pz + ticket.oz * 6.4 + Math.sin(ticket.yaw) * 9.2);
  booth.rotation.y = ticket.yaw;
  group.add(booth);
  const boothGlass = mesh(new BoxGeometry(3.4, 1.35, 0.08), glassMat, "events-ticket-glass");
  boothGlass.position.set(
    ticket.px + ticket.ox * 8.05 - Math.cos(ticket.yaw) * 9.2,
    ticketY + 1.85,
    ticket.pz + ticket.oz * 8.05 + Math.sin(ticket.yaw) * 9.2,
  );
  boothGlass.rotation.y = ticket.yaw;
  group.add(boothGlass);

  return group;
}
