import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from "three";
import { glassMaterial, palette, settle } from "./look.ts";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";
import { outwardSash } from "./landmarkMesh.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];

// OSM way 46938901. The northeast wall is a circular drum: center
// 633.67, 564.83, radius 13.72 m. The 65-foot theater dome is interior;
// the silver geodesic is the exterior shell in the 2022, dusk, and CU
// winter photos. Rear and observatory-side elevations are still missing.
export const fiskeId = 46938901;
export const fiskeIds = new Set([fiskeId]);

const site = sites.find((item) => item.id === fiskeId)!;
const ring = site.ring as Ring;

function ringOf(source: Ring) {
  return source.map(([x, z]) => ({ x, z }));
}

export const fiskeRing = ringOf(ring);
export const rings = [fiskeRing];

const DRUM = { x: 633.67, z: 564.83, r: 13.72 };
// OSM vertices 10–16 lie on the drum. The lobby is the remaining ring,
// closed by a chord so the theater cylinder is not extruded as facets.
const lobbyRing: Ring = [...ring.slice(0, 10), ...ring.slice(17)];

function footprint(source: Ring) {
  const shape = new Shape();
  for (const [i, [x, z]] of source.entries()) {
    if (i) shape.lineTo(x, -z);
    else shape.moveTo(x, -z);
  }
  return shape;
}

function extrude(source: Ring, y0: number, y1: number) {
  const geometry = new ExtrudeGeometry(footprint(source), {
    bevelEnabled: false,
    depth: y1 - y0,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, y0, 0);
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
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

function mesh(geometry: BufferGeometry, material: MeshStandardMaterial, name: string, shadow = true) {
  const item = new Mesh(geometry, material);
  item.name = name;
  item.castShadow = shadow;
  item.receiveShadow = true;
  return item;
}

// Procedural board-formed grain. Photographs stay references; this canvas
// only supplies form-board joints and tie holes.
function boardFormed(horizontal: boolean) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#b7aa98";
  ctx.fillRect(0, 0, size, size);
  const boards = 18;
  const board = size / boards;
  for (let i = 0; i < boards; i++) {
    const tone = 168 + ((i * 17) % 18) - 8;
    ctx.fillStyle = `rgb(${tone + 14},${tone + 8},${tone})`;
    if (horizontal) ctx.fillRect(0, i * board, size, board - 1.4);
    else ctx.fillRect(i * board, 0, board - 1.4, size);
  }
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const x = 28 + col * 82 + (row % 2) * 18;
      const y = 26 + row * 82;
      ctx.fillStyle = "#6a6258";
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  settle(ctx, palette.concrete, 0.6);
  return new MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.045,
    roughness: 0.9,
    metalness: 0.02,
  });
}

function projectConcrete(geometry: BufferGeometry, scale = 3.6) {
  const p = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  const uv = [];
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

function geodesic(radius: number, detail: number) {
  const source = new IcosahedronGeometry(radius, detail);
  const position = source.getAttribute("position");
  const index = source.getIndex();
  const kept: number[] = [];
  const tri = (a: number, b: number, c: number) => {
    const ay = position.getY(a);
    const by = position.getY(b);
    const cy = position.getY(c);
    if ((ay + by + cy) / 3 < -0.02) return;
    // Every panel is a shallow pyramid, which gives the shell its quilted glint.
    const corners = [a, b, c].map((i) => new Vector3().fromBufferAttribute(position, i));
    const peak = corners[0].clone().add(corners[1]).add(corners[2]).setLength(radius * 1.035);
    for (let i = 0; i < 3; i++)
      for (const p of [corners[i], corners[(i + 1) % 3], peak]) kept.push(p.x, p.y, p.z);
  };
  if (index) {
    for (let i = 0; i < index.count; i += 3) tri(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  } else {
    for (let i = 0; i < position.count; i += 3) tri(i, i + 1, i + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(kept, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function nearestEdge(x: number, z: number) {
  const area = signedArea(ring);
  let best = { dist: Infinity, ox: -1, oz: 0, px: x, pz: z, yaw: 0 };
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
      best = { dist, ox, oz, px, pz, yaw: Math.atan2(ox, oz) };
    }
  }
  return best;
}

function slopedCheek(
  x: number,
  z: number,
  yaw: number,
  along: number,
  depth: number,
  innerH: number,
  outerH: number,
  y0: number,
) {
  const hx = Math.cos(yaw);
  const hz = -Math.sin(yaw);
  const ox = Math.sin(yaw);
  const oz = Math.cos(yaw);
  const hw = along / 2;
  const hd = depth / 2;
  const corners = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ] as const;
  const top = [outerH, innerH, innerH, outerH];
  const positions: number[] = [];
  const push = (u: number, y: number, d: number) => {
    positions.push(x + hx * u + ox * d, y0 + y, z + hz * u + oz * d);
  };
  const quad = (
    a: readonly [number, number],
    b: readonly [number, number],
    ya: number,
    yb: number,
    yb2: number,
    ya2: number,
  ) => {
    push(a[0], ya, a[1]);
    push(b[0], yb, b[1]);
    push(b[0], yb2, b[1]);
    push(a[0], ya, a[1]);
    push(b[0], yb2, b[1]);
    push(a[0], ya2, a[1]);
  };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(corners[i], corners[j], 0, 0, top[j], top[i]);
  }
  push(corners[0][0], top[0], corners[0][1]);
  push(corners[1][0], top[1], corners[1][1]);
  push(corners[2][0], top[2], corners[2][1]);
  push(corners[0][0], top[0], corners[0][1]);
  push(corners[2][0], top[2], corners[2][1]);
  push(corners[3][0], top[3], corners[3][1]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  projectFinish(geometry, "sandstone");
  return geometry;
}

export function createFiske(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "fiske-planetarium";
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
  const lobbyConcrete = boardFormed(true);
  const drumConcrete = boardFormed(true);
  const silver = new MeshStandardMaterial({
    color: 0xd8dce0,
    roughness: 0.32,
    metalness: 0.62,
    side: DoubleSide,
  });
  const frost = glassMaterial();
  const frame = new MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.55 });
  const plazaMat = new MeshStandardMaterial({ color: 0xc8c2b6, roughness: 0.86 });
  const recessMat = new MeshStandardMaterial({ color: 0x3a3834, roughness: 0.82 });

  const grades = ring.map(([x, z]) => ground(x, z));
  const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
  const foundation = Math.min(...grades) - 1.2;
  const lobbyEave = grade + 4.8;
  const drumTop = grade + 8.55;

  // The photos show stacked sandstone below a deep concrete fascia.
  const veneerTop = grade + 2.3;
  const veneer = extrude(lobbyRing, foundation, veneerTop);
  projectFinish(veneer, "sandstone");
  group.add(mesh(veneer, stone, "fiske-sandstone"));
  const lobbyGeom = extrude(lobbyRing, veneerTop, lobbyEave);
  projectConcrete(lobbyGeom);
  group.add(mesh(lobbyGeom, lobbyConcrete, "fiske-concrete"));
  const roofGeom = extrude(lobbyRing, lobbyEave, lobbyEave + 0.26);
  projectConcrete(roofGeom);
  group.add(mesh(roofGeom, lobbyConcrete, "fiske-roof"));

  const drumGeom = new CylinderGeometry(DRUM.r, DRUM.r + 0.08, drumTop - foundation, 64, 1, false);
  projectConcrete(drumGeom, 3.2);
  const drum = mesh(drumGeom, drumConcrete, "fiske-drum");
  drum.position.set(DRUM.x, (drumTop + foundation) / 2, DRUM.z);
  group.add(drum);

  const stoneBase = mesh(
    new CylinderGeometry(DRUM.r + 0.22, DRUM.r + 0.28, 1.15, 64, 1, true),
    stone,
    "fiske-drum-base",
  );
  stoneBase.position.set(DRUM.x, grade + 0.52, DRUM.z);
  group.add(stoneBase);

  const parapet = mesh(
    new CylinderGeometry(DRUM.r + 0.18, DRUM.r + 0.18, 0.42, 64, 1, true),
    drumConcrete,
    "fiske-parapet",
  );
  parapet.position.set(DRUM.x, drumTop + 0.08, DRUM.z);
  group.add(parapet);

  const dome = mesh(geodesic(11.28, 2), silver, "fiske-dome");
  dome.position.set(DRUM.x, drumTop - 0.08, DRUM.z);
  group.add(dome);

  const collar = mesh(new TorusGeometry(11.05, 0.16, 8, 48), drumConcrete, "fiske-collar");
  collar.rotation.x = Math.PI / 2;
  collar.position.set(DRUM.x, drumTop + 0.02, DRUM.z);
  group.add(collar);

  const entry = site.entrances[0] ?? { x: 613.48, z: 567.25 };
  const edge = nearestEdge(entry.x, entry.z);
  const yaw = edge.yaw;
  const alongX = Math.cos(yaw);
  const alongZ = -Math.sin(yaw);
  const doorY = ground(edge.px, edge.pz);

  const recess = mesh(new BoxGeometry(4.85, 3.62, 1.45), recessMat, "fiske-recess");
  recess.position.set(edge.px - edge.ox * 0.42, doorY + 1.82, edge.pz - edge.oz * 0.42);
  recess.rotation.y = yaw;
  group.add(recess);

  const canopy = mesh(new BoxGeometry(6.9, 0.42, 2.45), lobbyConcrete, "fiske-canopy");
  canopy.position.set(edge.px + edge.ox * 0.72, doorY + 3.78, edge.pz + edge.oz * 0.72);
  canopy.rotation.y = yaw;
  group.add(canopy);

  const doors = new InstancedMesh(new BoxGeometry(1, 1, 1), doorMat, 2);
  doors.name = "fiske-doors";
  const glass = new InstancedMesh(outwardSash(sash.geometry), glassMat, 2);
  glass.name = "fiske-door-glass";
  for (const [i, side] of [-0.74, 0.74].entries()) {
    doors.setMatrixAt(
      i,
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(1.32, 2.78, 0.1))
        .setPosition(
          edge.px + alongX * side + edge.ox * 0.1,
          doorY + 1.4,
          edge.pz + alongZ * side + edge.oz * 0.1,
        ),
    );
    glass.setMatrixAt(
      i,
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(1.16, 2.52, 1))
        .setPosition(
          edge.px + alongX * side + edge.ox * 0.16,
          doorY + 1.42,
          edge.pz + alongZ * side + edge.oz * 0.16,
        ),
    );
  }
  group.add(doors, glass);

  // Left cheek climbs toward the drum; right cheek stays lower under the
  // ribbon windows. Both are stacked sandstone veneer.
  const left = mesh(
    slopedCheek(
      edge.px + alongX * -6.55 + edge.ox * 0.62,
      edge.pz + alongZ * -6.55 + edge.oz * 0.62,
      yaw,
      8.1,
      1.85,
      2.15,
      5.85,
      doorY,
    ),
    stone,
    "fiske-cheek-left",
  );
  group.add(left);
  const right = mesh(
    slopedCheek(
      edge.px + alongX * 6.75 + edge.ox * 0.52,
      edge.pz + alongZ * 6.75 + edge.oz * 0.52,
      yaw,
      8.4,
      1.62,
      2.05,
      2.42,
      doorY,
    ),
    stone,
    "fiske-cheek-right",
  );
  group.add(right);

  const ribbon = mesh(new BoxGeometry(8.8, 1.22, 0.16), frost, "fiske-ribbon");
  ribbon.position.set(
    edge.px + alongX * 6.7 + edge.ox * 0.18,
    doorY + 3.55,
    edge.pz + alongZ * 6.7 + edge.oz * 0.18,
  );
  ribbon.rotation.y = yaw;
  group.add(ribbon);
  for (const u of [4.15, 6.55, 8.95]) {
    const mullion = mesh(new BoxGeometry(0.12, 1.22, 0.2), lobbyConcrete, "fiske-mullion");
    mullion.position.set(
      edge.px + alongX * u + edge.ox * 0.22,
      doorY + 3.55,
      edge.pz + alongZ * u + edge.oz * 0.22,
    );
    mullion.rotation.y = yaw;
    group.add(mullion);
  }

  // Poster-case silhouettes only; the printed show graphics stay out.
  for (const u of [-8.15, -6.55, -4.95, -3.35]) {
    const poster = mesh(new BoxGeometry(1.15, 1.55, 0.08), frame, "fiske-poster");
    poster.position.set(
      edge.px + alongX * u + edge.ox * 0.12,
      doorY + 2.05,
      edge.pz + alongZ * u + edge.oz * 0.12,
    );
    poster.rotation.y = yaw;
    group.add(poster);
  }

  for (const [side, dist] of [
    [-1, 5.6],
    [1, 6.1],
  ] as const) {
    const box = mesh(new BoxGeometry(3.15, 0.68, 1.05), stone, "fiske-planter");
    box.position.set(
      edge.px + alongX * side * dist + edge.ox * 2.65,
      doorY + 0.34,
      edge.pz + alongZ * side * dist + edge.oz * 2.65,
    );
    box.rotation.y = yaw;
    group.add(box);
    const cap = mesh(new BoxGeometry(3.28, 0.1, 1.16), limestone, "fiske-planter-cap");
    cap.position.set(
      edge.px + alongX * side * dist + edge.ox * 2.65,
      doorY + 0.72,
      edge.pz + alongZ * side * dist + edge.oz * 2.65,
    );
    cap.rotation.y = yaw;
    group.add(cap);
  }

  const plaza = mesh(new BoxGeometry(12.4, 0.1, 8.1), plazaMat, "fiske-plaza");
  plaza.position.set(edge.px + edge.ox * 4.05, doorY + 0.03, edge.pz + edge.oz * 4.05);
  plaza.rotation.y = yaw;
  group.add(plaza);

  return group;
}
