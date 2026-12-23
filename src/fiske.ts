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
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";
import { outwardSash } from "./landmarkMesh.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];

// OSM way 46938901. Cylindrical board-formed concrete drum (center 633.67,
// 564.83, r = 13.72 m), 65-ft faceted silver geodesic dome (r ~ 10.6 m),
// sloped stacked-sandstone entry cheeks, recessed glazed doors under a
// cantilevered concrete canopy, and frosted-glass south ribbon window.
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
// Main concrete lobby body behind the sloped northwest buttress wing.
const mainLobbyRing: Ring = [
  [609.22, 553.61],
  [608.46, 552.24],
  [614.86, 548.71],
  [614.26, 547.38],
  ...ring.slice(5, 10),
  ...ring.slice(17, 32),
];
// Northwest sloped sandstone/concrete cheek wing (outer tip only, keeping the concrete poster wall clear).
const nwCheekRing: Ring = [
  ring[0],
  [605.4, 555.55],
  [606.8, 565.18],
  ring[32],
];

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
    depth: Math.max(0.12, y1 - y0),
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

// Procedural board-formed concrete grain aligned with palette.concrete (#bba18a).
function boardFormed(horizontal: boolean) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#bba18a";
  ctx.fillRect(0, 0, size, size);
  const boards = 18;
  const board = size / boards;
  for (let i = 0; i < boards; i++) {
    const tone = 172 + ((i * 17) % 16) - 8;
    ctx.fillStyle = `rgb(${tone + 14},${tone + 4},${tone - 8})`;
    if (horizontal) ctx.fillRect(0, i * board, size, board - 1.3);
    else ctx.fillRect(i * board, 0, board - 1.3, size);
  }
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const x = 28 + col * 82 + (row % 2) * 18;
      const y = 26 + row * 82;
      ctx.fillStyle = "#6e6357";
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return new MeshStandardMaterial({
    color: 0xe6dfd6,
    map,
    bumpMap: map,
    bumpScale: 0.045,
    roughness: 0.88,
    metalness: 0.02,
  });
}

function projectConcrete(geometry: BufferGeometry, scale = 3.6) {
  const p = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  const uv: number[] = [];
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
    // Shallow pyramid facets produce the signature silver quilted glint.
    const corners = [a, b, c].map((i) => new Vector3().fromBufferAttribute(position, i));
    const peak = corners[0].clone().add(corners[1]).add(corners[2]).setLength(radius * 1.032);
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
  leftH: number,
  rightH: number,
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
  const top = [leftH, rightH, rightH, leftH];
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
    color: 0xd9dde2,
    roughness: 0.3,
    metalness: 0.6,
    side: DoubleSide,
  });
  const frost = new MeshStandardMaterial({ color: 0x7e969e, roughness: 0.24, metalness: 0.12 });
  const frame = new MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.52 });
  const plazaMat = new MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.88 });
  const recessMat = new MeshStandardMaterial({ color: 0x181a1e, roughness: 0.65 });

  const grades = ring.map(([x, z]) => ground(x, z));
  const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
  const foundation = Math.min(...grades) - 1.2;
  const lobbyEave = grade + 4.25;
  const drumTop = grade + 8.65;

  // Main lobby behind the sloped northwest buttress: stacked sandstone base + concrete fascia.
  const veneerTop = grade + 2.25;
  const veneer = extrude(mainLobbyRing, foundation, veneerTop);
  projectFinish(veneer, "sandstone");
  group.add(mesh(veneer, stone, "fiske-sandstone"));
  const lobbyGeom = extrude(mainLobbyRing, veneerTop, lobbyEave);
  projectConcrete(lobbyGeom);
  group.add(mesh(lobbyGeom, lobbyConcrete, "fiske-concrete"));
  const roofGeom = extrude(mainLobbyRing, lobbyEave, lobbyEave + 0.24);
  projectConcrete(roofGeom);
  group.add(mesh(roofGeom, lobbyConcrete, "fiske-roof"));

  // Northwest sloped sandstone/concrete cheek wing (outer tip lower, rising toward main lobby).
  const nwBase = extrude(nwCheekRing, foundation, grade + 0.55);
  projectFinish(nwBase, "sandstone");
  group.add(mesh(nwBase, stone, "fiske-nw-base"));
  const nwUpper = extrude(nwCheekRing, grade + 0.55, lobbyEave + 0.55);
  const nwPos = nwUpper.getAttribute("position");
  for (let i = 0; i < nwPos.count; i++) {
    if (nwPos.getY(i) > grade + 0.6) {
      const t = Math.max(0, Math.min(1, (nwPos.getX(i) - 600.0) / 11.8));
      nwPos.setY(i, grade + 0.85 + t * 4.35);
    }
  }
  nwUpper.computeVertexNormals();
  projectFinish(nwUpper, "sandstone");
  group.add(mesh(nwUpper, stone, "fiske-nw-cheek-wing"));

  // Cylindrical board-formed concrete theater drum (40 radial segments keeps silhouette smooth and lean).
  const drumGeom = new CylinderGeometry(DRUM.r, DRUM.r + 0.08, drumTop - foundation, 40, 1, false);
  projectConcrete(drumGeom, 3.2);
  const drum = mesh(drumGeom, drumConcrete, "fiske-drum");
  drum.position.set(DRUM.x, (drumTop + foundation) / 2, DRUM.z);
  group.add(drum);

  const stoneBase = mesh(
    new CylinderGeometry(DRUM.r + 0.2, DRUM.r + 0.26, 1.15, 40, 1, true),
    stone,
    "fiske-drum-base",
  );
  stoneBase.position.set(DRUM.x, grade + 0.52, DRUM.z);
  group.add(stoneBase);

  const parapet = mesh(
    new CylinderGeometry(DRUM.r + 0.16, DRUM.r + 0.16, 0.44, 40, 1, true),
    drumConcrete,
    "fiske-parapet",
  );
  parapet.position.set(DRUM.x, drumTop + 0.08, DRUM.z);
  group.add(parapet);

  // 65-ft faceted silver geodesic dome (lean detail = 2 -> ~480 tris).
  const dome = mesh(geodesic(10.85, 2), silver, "fiske-dome");
  dome.position.set(DRUM.x, drumTop - 0.04, DRUM.z);
  group.add(dome);

  const collar = mesh(new TorusGeometry(10.75, 0.16, 8, 36), drumConcrete, "fiske-collar");
  collar.rotation.x = Math.PI / 2;
  collar.position.set(DRUM.x, drumTop + 0.02, DRUM.z);
  group.add(collar);

  const entry = site.entrances[0] ?? { x: 613.48, z: 567.25 };
  const edge = nearestEdge(entry.x, entry.z);
  const yaw = edge.yaw;
  const alongX = Math.cos(yaw);
  const alongZ = -Math.sin(yaw);
  const doorY = ground(edge.px, edge.pz);

  // Dark recessed entry alcove under the cantilevered concrete canopy.
  const recess = mesh(new BoxGeometry(5.1, 3.35, 1.65), recessMat, "fiske-recess");
  recess.position.set(edge.px - edge.ox * 0.35, doorY + 1.68, edge.pz - edge.oz * 0.35);
  recess.rotation.y = yaw;
  group.add(recess);

  const canopy = mesh(new BoxGeometry(6.8, 0.92, 2.75), lobbyConcrete, "fiske-canopy");
  canopy.position.set(edge.px + edge.ox * 0.72, doorY + 3.65, edge.pz + edge.oz * 0.72);
  canopy.rotation.y = yaw;
  group.add(canopy);
  const reveal = mesh(new BoxGeometry(6.84, 0.06, 2.78), frame, "fiske-canopy-reveal");
  reveal.position.set(edge.px + edge.ox * 0.72, doorY + 3.88, edge.pz + edge.oz * 0.72);
  reveal.rotation.y = yaw;
  group.add(reveal);

  // Dark framed glazed double doors + sidelights clearly visible inside the recess.
  const doors = new InstancedMesh(new BoxGeometry(1, 1, 1), doorMat, 4);
  doors.name = "fiske-doors";
  const glass = new InstancedMesh(outwardSash(sash.geometry), glassMat, 4);
  glass.name = "fiske-door-glass";
  for (const [i, side] of [-1.82, -0.62, 0.62, 1.82].entries()) {
    const w = Math.abs(side) > 1 ? 0.92 : 1.18;
    doors.setMatrixAt(
      i,
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(w, 2.85, 0.08))
        .setPosition(
          edge.px + alongX * side + edge.ox * 0.35,
          doorY + 1.44,
          edge.pz + alongZ * side + edge.oz * 0.35,
        ),
    );
    glass.setMatrixAt(
      i,
      new Matrix4()
        .makeRotationY(yaw)
        .scale(new Vector3(w - 0.14, 2.58, 1))
        .setPosition(
          edge.px + alongX * side + edge.ox * 0.4,
          doorY + 1.46,
          edge.pz + alongZ * side + edge.oz * 0.4,
        ),
    );
  }
  group.add(doors, glass);

  // Left concrete wing backing the 4 poster cases + sloped sandstone cheek to its left.
  const posterWall = mesh(new BoxGeometry(7.8, 4.95, 1.25), lobbyConcrete, "fiske-poster-wall");
  posterWall.position.set(
    edge.px + alongX * -5.85 - edge.ox * 0.35,
    doorY + 2.48,
    edge.pz + alongZ * -5.85 - edge.oz * 0.35,
  );
  posterWall.rotation.y = yaw;
  group.add(posterWall);

  // Left stacked sandstone cheek sits cleanly outside/left of the 4 poster frames.
  const left = mesh(
    slopedCheek(
      edge.px + alongX * -10.85 + edge.ox * 0.45,
      edge.pz + alongZ * -10.85 + edge.oz * 0.45,
      yaw,
      4.6,
      1.65,
      0.85,
      4.65,
      doorY,
    ),
    stone,
    "fiske-cheek-left",
  );
  group.add(left);

  // Right stacked sandstone cheek sits below the frosted ribbon window.
  const right = mesh(
    slopedCheek(
      edge.px + alongX * 6.85 + edge.ox * 0.52,
      edge.pz + alongZ * 6.85 + edge.oz * 0.52,
      yaw,
      8.6,
      1.55,
      2.28,
      1.85,
      doorY,
    ),
    stone,
    "fiske-cheek-right",
  );
  group.add(right);

  const ribbon = mesh(new BoxGeometry(8.8, 1.08, 0.16), frost, "fiske-ribbon");
  ribbon.position.set(
    edge.px + alongX * 6.85 + edge.ox * 0.32,
    doorY + 3.05,
    edge.pz + alongZ * 6.85 + edge.oz * 0.32,
  );
  ribbon.rotation.y = yaw;
  group.add(ribbon);
  for (const u of [4.2, 6.85, 9.5]) {
    const mullion = mesh(new BoxGeometry(0.14, 1.12, 0.22), lobbyConcrete, "fiske-mullion");
    mullion.position.set(
      edge.px + alongX * u + edge.ox * 0.35,
      doorY + 3.05,
      edge.pz + alongZ * u + edge.oz * 0.35,
    );
    mullion.rotation.y = yaw;
    group.add(mullion);
  }

  // Four illuminated poster-case silhouettes on the concrete wing beside the entry doors.
  for (const u of [-7.65, -6.2, -4.75, -3.3]) {
    const poster = mesh(new BoxGeometry(1.05, 1.48, 0.1), frame, "fiske-poster");
    poster.position.set(
      edge.px + alongX * u + edge.ox * 0.32,
      doorY + 2.02,
      edge.pz + alongZ * u + edge.oz * 0.32,
    );
    poster.rotation.y = yaw;
    group.add(poster);
  }

  for (const [side, dist] of [
    [-1, 5.6],
    [1, 6.1],
  ] as const) {
    const box = mesh(new BoxGeometry(3.25, 0.68, 1.05), stone, "fiske-planter");
    box.position.set(
      edge.px + alongX * side * dist + edge.ox * 2.65,
      doorY + 0.34,
      edge.pz + alongZ * side * dist + edge.oz * 2.65,
    );
    box.rotation.y = yaw;
    group.add(box);
    const cap = mesh(new BoxGeometry(3.38, 0.1, 1.16), limestone, "fiske-planter-cap");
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
