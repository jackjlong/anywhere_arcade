import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  Vector3,
} from "three";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { outwardSash } from "./landmarkMesh.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];

// OSM way 46938886. The octagonal arena north of Kittredge uses vertical
// board-formed concrete walls, rhythmic sloped perimeter buttresses, dark
// painted concrete recessed entry walls under overhanging concourse soffits
// (Ceal Barry Plaza / Northwest / Southwest), and a low tan roof with solar
// arrays. Exact bay counts on unphotographed east/south walls follow the pattern.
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

function projectVerticalConcrete(geometry: BufferGeometry, scale = 4.2) {
  const p = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  const uv: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const nx = n.getX(i),
      ny = n.getY(i),
      nz = n.getZ(i);
    if (Math.abs(ny) > 0.65) {
      uv.push(x / scale, z / scale);
    } else {
      const horiz = Math.hypot(nx, nz) || 1;
      const u = (-nz * x + nx * z) / horiz;
      uv.push(u / scale, y / scale);
    }
  }
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
}

function extrudeConcrete(source: Ring, y0: number, y1: number) {
  const geometry = new ExtrudeGeometry(footprint(source), {
    bevelEnabled: false,
    depth: Math.max(0.12, y1 - y0),
  });
  geometry.rotateX(-Math.PI / 2).translate(0, y0, 0);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  projectVerticalConcrete(flat);
  return flat;
}

function verticalBoardConcrete(baseHex: number, plankMin: number, plankSpread: number, tieHex: string) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#9c9285";
  ctx.fillRect(0, 0, size, size);
  const boards = 24;
  const boardW = size / boards;
  for (let i = 0; i < boards; i++) {
    const tone = plankMin + ((i * 23 + 7) % plankSpread);
    ctx.fillStyle = `rgb(${tone + 10},${tone + 4},${tone - 4})`;
    ctx.fillRect(i * boardW, 0, boardW - 1.3, size);
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.fillRect((i + 1) * boardW - 1.3, 0, 1.3, size);
  }
  // Subtle horizontal pour lifts and form-tie dots.
  for (let row = 1; row < 4; row++) {
    ctx.fillStyle = "rgba(0,0,0,0.09)";
    ctx.fillRect(0, row * (size / 4), size, 2);
  }
  ctx.fillStyle = tieHex;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      ctx.beginPath();
      ctx.arc(24 + col * 84 + (row % 2) * 20, 32 + row * 128, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return new MeshStandardMaterial({
    color: baseHex,
    map,
    bumpMap: map,
    bumpScale: 0.055,
    roughness: 0.88,
    metalness: 0.02,
  });
}

// Tapered concrete perimeter buttress unit geometry: [0..1] in Y, centered on X,
// extending outward along +Z (depth ~1.25 at base tapering to ~0.48 at top).
function buttressGeometry() {
  const hw = 0.34;
  const zBack = -0.15;
  const zBase = 1.25;
  const zTop = 0.44;
  const pos: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  // Front sloped face
  quad([-hw, 0, zBase], [hw, 0, zBase], [hw, 1, zTop], [-hw, 1, zTop]);
  // Back face
  quad([hw, 0, zBack], [-hw, 0, zBack], [-hw, 1, zBack], [hw, 1, zBack]);
  // Left cheek
  quad([-hw, 0, zBack], [-hw, 0, zBase], [-hw, 1, zTop], [-hw, 1, zBack]);
  // Right cheek
  quad([hw, 0, zBase], [hw, 0, zBack], [hw, 1, zBack], [hw, 1, zTop]);
  // Top cap
  quad([-hw, 1, zTop], [hw, 1, zTop], [hw, 1, zBack], [-hw, 1, zBack]);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  projectVerticalConcrete(g, 2.5);
  return g;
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
  const sash = find("window-bays");
  const doorMat = find("doors").material;
  const glassMat = sash.material;

  // Vertical board-formed concrete drum, buttresses, and dark charcoal entry walls.
  const drumConcrete = verticalBoardConcrete(0xe6dfd6, 174, 20, "#6e655a");
  const pierConcrete = verticalBoardConcrete(0xd9d0c4, 152, 18, "#5d554c");
  const darkEntryMat = verticalBoardConcrete(0x3a3e46, 118, 12, "#1c1e22");
  darkEntryMat.color.setHex(0x464a52);
  const soffitMat = new MeshStandardMaterial({ color: 0x9c9285, roughness: 0.9, metalness: 0.02 });
  const trimConcrete = new MeshStandardMaterial({ color: 0xbba18a, roughness: 0.86, metalness: 0.02 });
  const roofMat = new MeshStandardMaterial({ color: 0xc4b49a, roughness: 0.9, metalness: 0.04 });
  const solarMat = new MeshStandardMaterial({ color: 0x26303a, roughness: 0.36, metalness: 0.3 });

  const grades = ring.map(([x, z]) => ground(x, z));
  const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
  const foundation = Math.min(...grades) - 1.6;
  const eave = grade + 20.4;

  // Base plinth, main 8-sided vertical board-formed concrete drum, tan arena roof & parapet.
  group.add(mesh(extrudeConcrete(ring, foundation, grade + 2.25), pierConcrete, "events-base"));
  group.add(mesh(extrudeConcrete(ring, grade + 2.15, eave), drumConcrete, "events-walls"));
  group.add(mesh(extrudeConcrete(ring, eave, eave + 0.36), roofMat, "events-roof"));
  group.add(mesh(extrudeConcrete(ring, eave + 0.3, eave + 1.08), pierConcrete, "events-parapet"));

  // Dark solar array silhouettes on the low tan arena roof.
  const solar: Matrix4[] = [];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 8; col++) {
      const x = 848 + col * 8.4;
      const z = 412 + row * 12.2;
      solar.push(new Matrix4().makeScale(6.6, 0.14, 9.4).setPosition(x, eave + 0.46, z));
    }
  }
  const panels = new InstancedMesh(new BoxGeometry(1, 1, 1), solarMat, solar.length);
  panels.name = "events-solar";
  solar.forEach((matrix, i) => panels.setMatrixAt(i, matrix));
  group.add(panels);

  // Rhythmic sloped/stepped concrete buttresses and recessed window bays around the 8-sided drum.
  const area = signedArea(ring);
  const panes: Matrix4[] = [];
  const frames: Matrix4[] = [];
  const ribs: Matrix4[] = [];
  const entries = [
    site.entrances[0] ?? { x: 831.54, z: 398.03 },
    { x: 828.2, z: 446.3 },
    { x: 837.4, z: 490.7 },
  ];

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

    // Perimeter sloped concrete ribs along major faces (skipping inside entry doorways).
    const ribCount = Math.max(2, Math.round((length - 3) / 6.2));
    for (let r = 0; r <= ribCount; r++) {
      const u = 1.6 + (r / ribCount) * (length - 3.2);
      const rx = x + ux * u;
      const rz = z + uz * u;
      const localY = ground(rx, rz) - 0.8;
      if (entries.some((e) => Math.hypot(e.x - rx, e.z - rz) < 6.4)) continue;
      const ribH = eave + 0.9 - localY;
      ribs.push(new Matrix4().makeRotationY(yaw).scale(new Vector3(1, ribH, 1)).setPosition(rx, localY, rz));
    }

    // Upper concourse strip windows recessed between buttresses.
    const bays = Math.max(1, Math.floor((length - 4) / 7.4));
    for (let bay = 0; bay < bays; bay++) {
      const u = ((bay + 0.5) / bays) * length;
      const px = x + ux * u + ox * 0.12;
      const pz = z + uz * u + oz * 0.12;
      if (entries.some((entrance) => Math.hypot(entrance.x - px, entrance.z - pz) < 7.8)) continue;
      panes.push(
        new Matrix4().makeRotationY(yaw).scale(new Vector3(1.55, 2.15, 1)).setPosition(px, grade + 9.2, pz),
      );
      frames.push(
        new Matrix4()
          .makeRotationY(yaw)
          .scale(new Vector3(1.82, 2.38, 0.14))
          .setPosition(px - ox * 0.02, grade + 9.2, pz - oz * 0.02),
      );
    }
  }

  const buttresses = new InstancedMesh(buttressGeometry(), pierConcrete, Math.max(1, ribs.length));
  buttresses.name = "events-buttresses";
  ribs.forEach((matrix, i) => buttresses.setMatrixAt(i, matrix));
  buttresses.count = ribs.length;
  buttresses.castShadow = buttresses.receiveShadow = true;
  group.add(buttresses);

  const windows = new InstancedMesh(outwardSash(sash.geometry), glassMat, Math.max(1, panes.length));
  windows.name = "events-windows";
  panes.forEach((matrix, i) => windows.setMatrixAt(i, matrix));
  windows.count = panes.length;
  group.add(windows);

  const trim = new InstancedMesh(new BoxGeometry(1, 1, 1), trimConcrete, Math.max(1, frames.length));
  trim.name = "events-trim";
  frames.forEach((matrix, i) => trim.setMatrixAt(i, matrix));
  trim.count = frames.length;
  group.add(trim);

  // Public entries: dark charcoal vertical board-formed concrete walls (`0x2e3138`)
  // recessed under deep overhanging concourse soffits, flanked by concrete piers.
  function publicEntry(x: number, z: number, width: number, stair: boolean, name: string) {
    const edge = nearestEdge(x, z);
    const y = ground(edge.px, edge.pz);
    const yaw = edge.yaw;
    const alongX = Math.cos(yaw);
    const alongZ = -Math.sin(yaw);

    // Dark painted board-formed concrete entry backdrop wall under the concourse soffit.
    const darkWall = mesh(new BoxGeometry(width + 3.2, 5.2, 0.36), darkEntryMat, name + "-dark-wall");
    darkWall.position.set(edge.px + edge.ox * 0.06, y + 2.55, edge.pz + edge.oz * 0.06);
    darkWall.rotation.y = yaw;
    group.add(darkWall);

    // Glazed entry doors & transom set proud of the dark entry wall.
    const lobby = mesh(new BoxGeometry(width - 1.2, 3.65, 0.24), glassMat, name + "-glass");
    lobby.position.set(edge.px + edge.ox * 0.22, y + 1.9, edge.pz + edge.oz * 0.22);
    lobby.rotation.y = yaw;
    group.add(lobby);

    // Deep overhanging concourse soffit canopy and fascia above the dark entry wall.
    const soffit = mesh(new BoxGeometry(width + 4.4, 0.48, 4.1), soffitMat, name + "-soffit");
    soffit.position.set(edge.px + edge.ox * 1.9, y + 5.1, edge.pz + edge.oz * 1.9);
    soffit.rotation.y = yaw;
    group.add(soffit);
    const fascia = mesh(new BoxGeometry(width + 4.6, 0.68, 0.42), pierConcrete, name + "-fascia");
    fascia.position.set(edge.px + edge.ox * 3.85, y + 5.45, edge.pz + edge.oz * 3.85);
    fascia.rotation.y = yaw;
    group.add(fascia);

    const leaves = Math.max(2, Math.round((width - 1.4) / 1.7));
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
            edge.px + alongX * u + edge.ox * 0.3,
            y + 1.45,
            edge.pz + alongZ * u + edge.oz * 0.3,
          ),
      );
    }
    group.add(doors);

    for (const side of [-1, 1]) {
      const pier = mesh(new BoxGeometry(0.92, 6.2, 1.45), pierConcrete, name + "-pier");
      pier.position.set(
        edge.px + alongX * side * (width / 2 + 1.25) + edge.ox * 0.72,
        y + 3.05,
        edge.pz + alongZ * side * (width / 2 + 1.25) + edge.oz * 0.72,
      );
      pier.rotation.y = yaw;
      group.add(pier);
    }

    if (stair) {
      for (let s = 0; s < 8; s++) {
        const step = mesh(new BoxGeometry(width - 0.8, 0.16, 0.44), trimConcrete, name + "-step");
        step.position.set(
          edge.px + edge.ox * (4.1 - s * 0.38),
          y + 0.08 + s * 0.16,
          edge.pz + edge.oz * (4.1 - s * 0.38),
        );
        step.rotation.y = yaw;
        group.add(step);
      }
      // Flanking concrete plaza cheek walls on the grand northwest stair.
      for (const side of [-1, 1]) {
        const cheek = mesh(new BoxGeometry(0.55, 1.55, 3.4), pierConcrete, name + "-cheek");
        cheek.position.set(
          edge.px + alongX * side * (width / 2 + 0.15) + edge.ox * 2.6,
          y + 0.76,
          edge.pz + alongZ * side * (width / 2 + 0.15) + edge.oz * 2.6,
        );
        cheek.rotation.y = yaw;
        group.add(cheek);
      }
    }
  }

  // Northwest ticket plaza, Ceal Barry Plaza (west), and Flatirons / Regent southwest entry.
  const main = site.entrances[0] ?? { x: 831.54, z: 398.03 };
  publicEntry(main.x, main.z, 12.4, true, "events-northwest");
  publicEntry(828.2, 446.3, 9.2, false, "events-west");
  publicEntry(837.4, 490.7, 8.8, false, "events-southwest");

  // Ticket booth / Ceal Barry Plaza dark-concrete monument silhouette at the NW plaza.
  const ticket = nearestEdge(main.x, main.z);
  const ticketY = ground(ticket.px, ticket.pz);
  const booth = mesh(new BoxGeometry(4.8, 3.15, 3.2), pierConcrete, "events-ticket");
  booth.position.set(
    ticket.px + ticket.ox * 6.4 - Math.cos(ticket.yaw) * 9.2,
    ticketY + 1.58,
    ticket.pz + ticket.oz * 6.4 + Math.sin(ticket.yaw) * 9.2,
  );
  booth.rotation.y = ticket.yaw;
  group.add(booth);
  const boothFace = mesh(new BoxGeometry(4.4, 2.55, 0.12), darkEntryMat, "events-ticket-dark");
  boothFace.position.set(
    ticket.px + ticket.ox * 8.02 - Math.cos(ticket.yaw) * 9.2,
    ticketY + 1.55,
    ticket.pz + ticket.oz * 8.02 + Math.sin(ticket.yaw) * 9.2,
  );
  boothFace.rotation.y = ticket.yaw;
  group.add(boothFace);
  const boothGlass = mesh(new BoxGeometry(3.4, 1.35, 0.08), glassMat, "events-ticket-glass");
  boothGlass.position.set(
    ticket.px + ticket.ox * 8.1 - Math.cos(ticket.yaw) * 9.2,
    ticketY + 1.85,
    ticket.pz + ticket.oz * 8.1 + Math.sin(ticket.yaw) * 9.2,
  );
  boothGlass.rotation.y = ticket.yaw;
  group.add(boothGlass);

  return group;
}
