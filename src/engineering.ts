import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import { palette, settle } from "./look.ts";
import sites from "../data/processed/boulder/districts/sites.json" with { type: "json" };
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

type Elevation = (x: number, z: number) => number;
type Ring = number[][];
type Site = (typeof sites)[number];
type WallFinish = "sandstone" | "concrete";
type WindowStyle = "punched" | "wide" | "sparse" | "tower" | "colonnade";

// OSM parts of the 1965 Engineering Center, ITLL, Gallogly DLC and the
// enclosed connector. Rustandy stays with Leeds. The connector is drawn
// above grade so the Regent footpath remains open.
export const engineeringBridge = 706728928;
export const engineeringIds = new Set<number>([
  -2762971, // Administration Wing
  -9826676, // Integrated Teaching and Learning Laboratory
  -9826677, // Gallogly Discovery Learning Center
  205668771, // Aerospace Wing
  205668772, // Chemical Wing
  205668773, // Civil & Environmental Wing
  205668774, // Classroom Wing
  205668775, // Computer Science Department Wing
  205668776, // Electrical Wing
  205668778, // Mechanical Wing
  205668779, // North Tower
  205668780, // Engineering Center Office Tower
  205668781, // South Tower
  205668783, // Stores & Labs
  engineeringBridge,
]);

const parts = sites.filter((site) => engineeringIds.has(site.id));
const byId = new Map(parts.map((site) => [site.id, site]));

function ringOf(ring: Ring) {
  return ring.map(([x, z]) => ({ x, z }));
}

export const engineeringRings = parts
  .filter((site) => site.id !== engineeringBridge)
  .map((site) => ringOf(site.ring));

const TOWER = { x: 656.2, z: 160.0 };
const STORY = 3.42;
const SHAFT_STORY = 3.48;
const ECOT_FLOORS = 11;
const PODIUM_FLOORS = 2;

function siteOf(id: number) {
  const site = byId.get(id);
  if (!site) throw new Error("Missing Engineering Center site " + id);
  return site;
}

function signedArea(ring: Ring) {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    area += x * zz - xx * z;
  }
  return area / 2;
}

function centroid(ring: Ring) {
  return {
    x: ring.reduce((sum, [x]) => sum + x, 0) / ring.length,
    z: ring.reduce((sum, [, z]) => sum + z, 0) / ring.length,
  };
}

function footprint(ring: Ring) {
  const shape = new Shape();
  for (const [i, [x, z]] of ring.entries()) {
    if (i) shape.lineTo(x, -z);
    else shape.moveTo(x, -z);
  }
  return shape;
}

function slopeFrame(ring: Ring) {
  const xs = ring.map(([x]) => x);
  const zs = ring.map(([, z]) => z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const mid = centroid(ring);
  // Classroom sits almost equally west and south of ECOT. Prefer the
  // east-west slope so the west eave stays low, matching west-2013.
  const alongX = Math.abs(TOWER.x - mid.x) + 6 >= Math.abs(TOWER.z - mid.z);
  const highPositive = alongX ? TOWER.x >= mid.x : TOWER.z >= mid.z;
  const span = alongX ? Math.max(1, maxX - minX) : Math.max(1, maxZ - minZ);
  return { alongX, highPositive, span, minX, minZ };
}

function riseAt(ring: Ring, x: number, z: number, rise: number) {
  const { alongX, highPositive, span, minX, minZ } = slopeFrame(ring);
  const t = alongX ? (x - minX) / span : (z - minZ) / span;
  return rise * (highPositive ? t : 1 - t);
}

function solid(geometry: BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  return flat;
}

// Procedural board-formed concrete. Photographs stay references; this canvas
// only supplies vertical form-board grain, pour joints and tie holes.
// The ECOT shaft, North/South towers and Muchow wings read as cool gray
// concrete in the lawn, west-side, candid window and 2025 tower photos.
function boardFormedMaterial() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#b7b4ae";
  ctx.fillRect(0, 0, size, size);
  const boards = 36;
  const boardW = size / boards;
  for (let i = 0; i < boards; i++) {
    const x = i * boardW;
    const tone = 176 + ((i * 17) % 19) - 8;
    ctx.fillStyle = `rgb(${tone},${tone},${tone - 1})`;
    ctx.fillRect(x, 0, boardW - 1.4, size);
    for (let y = 0; y < size; y += 2) {
      const wobble = Math.sin(y * 0.037 + i * 1.7) * 1.4;
      ctx.fillStyle = i % 2 ? "#5a585433" : "#d0ccc444";
      ctx.fillRect(x + 2 + wobble, y, 1.1, 2);
      ctx.fillStyle = "#4a484422";
      ctx.fillRect(x + boardW * 0.48, y, 0.8, 2);
    }
    ctx.fillStyle = "#3a383466";
    ctx.fillRect(x + boardW - 1.6, 0, 1.6, size);
  }
  for (let y = 0; y < size; y += size / 8) {
    ctx.fillStyle = "#45434066";
    ctx.fillRect(0, y, size, 2.4);
  }
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 12; col++) {
      const x = 18 + col * 84 + (row % 2) * 14;
      const y = 26 + row * 98;
      ctx.fillStyle = "#2e2c29";
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c8c4bc";
      ctx.beginPath();
      ctx.arc(x - 0.5, y - 0.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  settle(ctx, palette.concrete, 0.55);
  return new MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.12,
    roughness: 0.93,
    metalness: 0,
  });
}

function projectConcrete(geometry: BufferGeometry) {
  const p = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  const uv = [];
  const scale = 3.4;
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

function finishGeometry(geometry: BufferGeometry, finish: WallFinish | "tile") {
  const flat = solid(geometry);
  if (finish === "concrete") projectConcrete(flat);
  else projectFinish(flat, finish);
  return flat;
}

function extrudeWalls(ring: Ring, foundation: number, eave: number, finish: WallFinish) {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: eave - foundation,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, foundation, 0);
  return finishGeometry(geometry, finish);
}

// Muchow wings read as concrete wedges: the high wall follows the monopitch.
function slopedWalls(ring: Ring, foundation: number, eave: number, rise: number, finish: WallFinish) {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: eave + rise - foundation,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, foundation, 0);
  const flat = solid(geometry);
  const position = flat.getAttribute("position");
  const midY = (foundation + eave + rise) / 2;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < midY) continue;
    position.setY(i, eave + riseAt(ring, position.getX(i), position.getZ(i), rise));
  }
  flat.computeVertexNormals();
  if (finish === "concrete") projectConcrete(flat);
  else projectFinish(flat, "sandstone");
  return flat;
}

function slab(ring: Ring, y: number, thickness: number, finish: "sandstone" | "tile" | "concrete") {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: thickness,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, y, 0);
  return finishGeometry(geometry, finish);
}

// Monopitch clay tile, high on the office-tower side, matching the
// stepped mountain silhouette of the Muchow roofs.
function shedRoof(ring: Ring, eave: number, rise: number) {
  const geometry = new ExtrudeGeometry(footprint(ring), {
    bevelEnabled: false,
    depth: 0.38,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, eave, 0);
  const flat = solid(geometry);
  const position = flat.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    // Tilt the underside too. A level one leaves tile faces flush with the walls.
    const lift = position.getY(i) < eave + 0.16 ? 0.03 : 0.34;
    position.setY(i, eave + lift + riseAt(ring, position.getX(i), position.getZ(i), rise));
  }
  flat.computeVertexNormals();
  projectFinish(flat, "tile");
  return flat;
}

function concreteShed(ring: Ring, eave: number, rise: number) {
  const geometry = shedRoof(ring, eave, rise);
  projectConcrete(geometry);
  return geometry;
}

function addWindows(
  ring: Ring,
  grade: number,
  stories: number,
  story: number,
  glass: Matrix4[],
  reveals: Matrix4[],
  style: WindowStyle = "punched",
  keep?: (face: { ox: number; oz: number; x: number; z: number; xx: number; zz: number }) => boolean,
) {
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  const bayW =
    style === "wide" ? 1.85 : style === "sparse" ? 0.92 : style === "tower" ? 1.12 : style === "colonnade" ? 1.42 : 1.08;
  const bayH =
    style === "wide" ? 2.15 : style === "sparse" ? 1.28 : style === "tower" ? 1.58 : style === "colonnade" ? 2.28 : 1.52;
  const spacing =
    style === "wide" ? 3.15 : style === "sparse" ? 4.4 : style === "tower" ? 3.35 : style === "colonnade" ? 2.85 : 2.55;
  const revealPad = style === "punched" || style === "colonnade" ? 0.48 : 0.3;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const dx = xx - x;
    const dz = zz - z;
    const length = Math.hypot(dx, dz);
    if (length < 3.4) continue;
    const ux = dx / length;
    const uz = dz / length;
    const ox = outward * uz;
    const oz = outward * -ux;
    if (keep && !keep({ ox, oz, x, z, xx, zz })) continue;
    const yaw = Math.atan2(ox, oz);
    const bays = Math.max(1, Math.floor((length - 1.8) / spacing));
    for (let bay = 0; bay < bays; bay++) {
      if (style === "sparse" && bay % 2 === 1) continue;
      const u = ((bay + 0.5) / bays) * length;
      const px = x + ux * u + ox * 0.1;
      const pz = z + uz * u + oz * 0.1;
      for (let floor = 0; floor < stories; floor++) {
        if (style === "sparse" && floor === 0) continue;
        const tall = (floor === 0 && style === "punched") || style === "colonnade";
        const h = tall ? (style === "colonnade" ? 2.42 : 1.82) : bayH;
        const y = grade + (tall ? 1.78 : 1.58) + floor * story;
        const basis = new Matrix4().makeRotationY(yaw);
        glass.push(basis.clone().scale(new Vector3(bayW, h, 0.07)).setPosition(px, y, pz));
        reveals.push(
          basis
            .clone()
            .scale(new Vector3(bayW + revealPad, h + revealPad * 0.85, 0.12))
            .setPosition(px - ox * 0.08, y, pz - oz * 0.08),
        );
      }
    }
  }
}

function addDoors(site: Site, ground: Elevation, doors: Matrix4[], reveals: Matrix4[]) {
  const ring = site.ring;
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  for (const entrance of site.entrances) {
    let best = { dist: Infinity, ox: 0, oz: 1, x: entrance.x, z: entrance.z };
    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [xx, zz] = ring[(i + 1) % ring.length];
      const dx = xx - x;
      const dz = zz - z;
      const length = Math.hypot(dx, dz);
      if (length < 0.4) continue;
      const u = Math.max(0, Math.min(1, ((entrance.x - x) * dx + (entrance.z - z) * dz) / length ** 2));
      const px = x + dx * u;
      const pz = z + dz * u;
      const dist = Math.hypot(entrance.x - px, entrance.z - pz);
      if (dist < best.dist) {
        best = {
          dist,
          ox: (outward * dz) / length,
          oz: (outward * -dx) / length,
          x: px,
          z: pz,
        };
      }
    }
    const y = ground(best.x, best.z);
    const yaw = Math.atan2(best.ox, best.oz);
    const basis = new Matrix4().makeRotationY(yaw);
    doors.push(
      basis
        .clone()
        .scale(new Vector3(2.15, 2.85, 0.12))
        .setPosition(best.x + best.ox * 0.17, y + 1.42, best.z + best.oz * 0.17),
    );
    reveals.push(
      basis
        .clone()
        .scale(new Vector3(2.55, 3.2, 0.28))
        .setPosition(best.x + best.ox * 0.05, y + 1.55, best.z + best.oz * 0.05),
    );
  }
}

function mesh(
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  name: string,
  shadow = true,
) {
  const item = new Mesh(geometry, material);
  item.name = name;
  item.castShadow = shadow;
  item.receiveShadow = true;
  return item;
}

function concreteBox(w: number, h: number, d: number) {
  return finishGeometry(new BoxGeometry(w, h, d), "concrete");
}

function stoneBox(w: number, h: number, d: number) {
  return finishGeometry(new BoxGeometry(w, h, d), "sandstone");
}

function monopitchCrown(w: number, d: number, h: number, rise: number) {
  const geometry = new BoxGeometry(w, h, d);
  const flat = solid(geometry);
  const position = flat.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 0) continue;
    const t = (position.getX(i) + w / 2) / w;
    position.setY(i, position.getY(i) + rise * t);
  }
  flat.computeVertexNormals();
  projectConcrete(flat);
  return flat;
}

// Sandstone infill fields on selected podium and stair-adjacent walls,
// matching the 2025 ECOT close-up and the west-side photograph.
function addSandstoneInfill(
  ring: Ring,
  grade: number,
  height: number,
  group: Group,
  stone: MeshStandardMaterial,
  id: number,
) {
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const dx = xx - x;
    const dz = zz - z;
    const length = Math.hypot(dx, dz);
    if (length < 7.2) continue;
    const ux = dx / length;
    const uz = dz / length;
    const ox = outward * uz;
    const oz = outward * -ux;
    const yaw = Math.atan2(ox, oz);
    const panels = Math.max(1, Math.floor(length / 6.4));
    for (let panel = 0; panel < panels; panel++) {
      const u = ((panel + 0.5) / panels) * length;
      const px = x + ux * u + ox * 0.08;
      const pz = z + uz * u + oz * 0.08;
      const infill = mesh(stoneBox(2.35, height, 0.16), stone, "eng-" + id + "-sandstone-infill");
      infill.position.set(px, grade + 3.35 + height / 2, pz);
      infill.rotation.y = yaw;
      group.add(infill);
    }
  }
}

// North and South towers: board-formed concrete with vertical sandstone
// window strips, matching the aerial and lawn photographs.
function addTowerSandstoneBays(
  ring: Ring,
  grade: number,
  stories: number,
  group: Group,
  stone: MeshStandardMaterial,
  glassMat: MeshStandardMaterial,
  revealMat: MeshStandardMaterial,
  id: number,
) {
  const outward = signedArea(ring) >= 0 ? 1 : -1;
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i];
    const [xx, zz] = ring[(i + 1) % ring.length];
    const dx = xx - x;
    const dz = zz - z;
    const length = Math.hypot(dx, dz);
    if (length < 12) continue;
    const ux = dx / length;
    const uz = dz / length;
    const ox = outward * uz;
    const oz = outward * -ux;
    const yaw = Math.atan2(ox, oz);
    const bays = Math.max(3, Math.round(length / 5.6));
    for (let bay = 0; bay < bays; bay++) {
      const u = ((bay + 0.5) / bays) * length;
      const px = x + ux * u + ox * 0.12;
      const pz = z + uz * u + oz * 0.12;
      const panelH = stories * STORY - 1.1;
      const panel = mesh(stoneBox(1.85, panelH, 0.2), stone, "eng-" + id + "-sandstone-bay");
      panel.position.set(px, grade + 1.15 + panelH / 2, pz);
      panel.rotation.y = yaw;
      group.add(panel);
      for (let floor = 0; floor < stories; floor++) {
        const y = grade + 1.72 + floor * STORY;
        const pane = mesh(new BoxGeometry(0.92, 1.55, 0.08), glassMat, "eng-" + id + "-tower-light", false);
        pane.position.set(px + ox * 0.1, y, pz + oz * 0.1);
        pane.rotation.y = yaw;
        group.add(pane);
        const frame = mesh(new BoxGeometry(1.18, 1.82, 0.16), revealMat, "eng-" + id + "-tower-reveal", false);
        frame.position.set(px + ox * 0.05, y, pz + oz * 0.05);
        frame.rotation.y = yaw;
        group.add(frame);
      }
    }
  }
}

// Stair / window bays flanking ECOT: concrete cheeks, stacked square
// lights, and a sandstone infill field beside the window strip.
function addStairBay(
  x: number,
  z: number,
  face: number,
  officeGrade: number,
  group: Group,
  concrete: MeshStandardMaterial,
  stone: MeshStandardMaterial,
  glassMat: MeshStandardMaterial,
  revealMat: MeshStandardMaterial,
) {
  const stairH = 31.4;
  const stair = mesh(concreteBox(5.8, stairH, 6.1), concrete, "ecot-stair");
  stair.position.set(x, officeGrade + stairH / 2, z);
  group.add(stair);
  const infill = mesh(stoneBox(0.24, stairH - 2.4, 3.55), stone, "ecot-stair-sandstone");
  infill.position.set(x + face * 2.98, officeGrade + stairH / 2 - 0.15, z + 1.35);
  group.add(infill);
  const cheek = mesh(concreteBox(0.38, stairH - 1.2, 1.15), concrete, "ecot-stair-cheek");
  cheek.position.set(x + face * 3.02, officeGrade + stairH / 2, z - 2.05);
  group.add(cheek);
  const cheekB = mesh(concreteBox(0.38, stairH - 1.2, 1.15), concrete, "ecot-stair-cheek");
  cheekB.position.set(x + face * 3.02, officeGrade + stairH / 2, z + 2.55);
  group.add(cheekB);
  const stairCap = mesh(
    concreteShed(
      [
        [x - 3.1, z - 3.25],
        [x + 3.1, z - 3.25],
        [x + 3.1, z + 3.25],
        [x - 3.1, z + 3.25],
      ],
      officeGrade + stairH,
      1.8,
    ),
    concrete,
    "ecot-stair-roof",
  );
  group.add(stairCap);
  for (let floor = 0; floor < 9; floor++) {
    const pane = mesh(new BoxGeometry(1.18, 1.18, 0.1), glassMat, "ecot-stair-light", false);
    pane.position.set(x + face * 3.12, officeGrade + 2.25 + floor * 3.15, z - 1.15);
    group.add(pane);
    const frame = mesh(new BoxGeometry(1.46, 1.46, 0.16), revealMat, "ecot-stair-reveal", false);
    frame.position.set(x + face * 3.06, officeGrade + 2.25 + floor * 3.15, z - 1.15);
    group.add(frame);
  }
}

export function createEngineering(ground: Elevation, buildings: Group) {
  const group = new Group();
  group.name = "engineering-center";
  const find = (name: string) => {
    const source = buildings.getObjectByName(name);
    if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
    return source as Mesh<BufferGeometry, MeshStandardMaterial>;
  };
  const stone = find("sandstone-walls").material;
  const tile = find("terracotta-roofs").material.clone();
  tile.side = DoubleSide;
  const limestone = find("limestone-trim").material;
  const glassMat = find("window-bays").material;
  const doorMat = find("doors").material;
  const concrete = boardFormedMaterial();
  const shaftMat = concrete.clone();
  shaftMat.bumpScale = 0.16;
  const revealMat = new MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.82 });
  const louverMat = new MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.62, metalness: 0.18 });
  const soffitMat = new MeshStandardMaterial({ color: 0x8a8680, roughness: 0.88 });
  const membrane = new MeshStandardMaterial({ color: 0xb7b1a6, roughness: 0.9 });
  const domeMat = new MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.42, metalness: 0.08 });
  const jointMat = new MeshStandardMaterial({ color: 0x6a6762, roughness: 0.9 });

  const glass: Matrix4[] = [];
  const reveals: Matrix4[] = [];
  const doors: Matrix4[] = [];

  const skipRoof = new Set([205668779, 205668780, 205668781, engineeringBridge]);
  const later = new Set([-9826676, -9826677]);
  const towers = new Set([205668779, 205668781]);
  // Aerials show pale membrane on the later labs, admin links and stores.
  // Tile sits only on the Muchow pavilions, not on every OSM ring.
  const flatRoof = new Set([-2762971, -9826676, -9826677, 205668783]);
  const tilePavilions = new Map<number, { ring: Ring; rise: number }[]>([
    [205668774, [{ ring: siteOf(205668774).ring, rise: 4.8 }]],
    [205668778, [{ ring: siteOf(205668778).ring, rise: 4.4 }]],
    [205668771, [{ ring: siteOf(205668771).ring, rise: 5.1 }]],
    [205668772, [{ ring: siteOf(205668772).ring, rise: 5.4 }]],
    [205668776, [{ ring: siteOf(205668776).ring, rise: 4.6 }]],
    [205668775, [{ ring: siteOf(205668775).ring, rise: 3.8 }]],
    [
      205668773,
      [
        {
          ring: [
            [683.5, 171.3],
            [720.2, 171.5],
            [720.2, 208.1],
            [683.5, 208.1],
          ],
          rise: 4.8,
        },
      ],
    ],
  ]);

  for (const site of parts) {
    if (site.id === engineeringBridge) continue;
    const grades = site.ring.map(([x, z]) => ground(x, z));
    const grade = grades.reduce((sum, y) => sum + y, 0) / grades.length;
    const foundation = Math.min(...grades) - 1.35;
    const tower = towers.has(site.id);
    const office = site.id === 205668780;
    const laterWing = later.has(site.id);
    const stories = office ? PODIUM_FLOORS : tower ? site.levels : Math.max(2, site.levels);
    const eave = grade + stories * STORY + 0.28;
    const xs = site.ring.map(([x]) => x);
    const zs = site.ring.map(([, z]) => z);
    const baseTop = grade + 3.15;
    const paleRoof = laterWing || flatRoof.has(site.id);

    const base = mesh(
      extrudeWalls(site.ring, foundation, baseTop, "sandstone"),
      stone,
      "eng-" + site.id + "-sandstone-base",
    );
    group.add(base);
    const walls = mesh(
      extrudeWalls(site.ring, baseTop - 0.08, tower ? eave + 1.15 : eave, "concrete"),
      concrete,
      "eng-" + site.id + "-walls",
    );
    group.add(walls);

    if (!skipRoof.has(site.id)) {
      const pavilions = paleRoof ? [] : (tilePavilions.get(site.id) ?? []);
      // A pavilion over the whole ring has no flat roof. Its parapet would
      // show as a pale stripe across the sloped walls.
      if (!pavilions.some((pavilion) => pavilion.ring === site.ring)) {
        const roof = mesh(slab(site.ring, eave, 0.34, "concrete"), membrane, "eng-" + site.id + "-roof");
        group.add(roof);
        const parapet = mesh(
          extrudeWalls(site.ring, eave + 0.28, eave + 0.72, "concrete"),
          concrete,
          "eng-" + site.id + "-parapet",
        );
        group.add(parapet);
      }
      for (const [i, pavilion] of pavilions.entries()) {
          const gable = mesh(
            slopedWalls(pavilion.ring, eave - 0.04, eave, pavilion.rise, "concrete"),
            concrete,
            "eng-" + site.id + "-pavilion-walls-" + i,
          );
          group.add(gable);
          const shed = mesh(shedRoof(pavilion.ring, eave, pavilion.rise), tile, "eng-" + site.id + "-pavilion-" + i);
          group.add(shed);
        }
    }

    if (tower) {
      addTowerSandstoneBays(site.ring, grade, stories, group, stone, glassMat, revealMat, site.id);
    } else if (site.id === 205668774 || site.id === 205668775) {
      // west-2013 shows a punched grid on the classroom and CS west and south faces.
      addWindows(
        site.ring,
        grade,
        stories,
        STORY,
        glass,
        reveals,
        "punched",
        (face) => face.ox < -0.4 || face.oz > 0.4,
      );
    } else if (laterWing) {
      addWindows(site.ring, grade, stories, STORY, glass, reveals, "sparse", (face) => face.ox > 0.35);
    } else if (!office) {
      // The lawn photo shows blank concrete above one row of tall narrow lights.
      addWindows(site.ring, grade, 1, STORY, glass, reveals, "colonnade");
    }
    addDoors(site, ground, doors, reveals);

    if (tower) {
      const mid = centroid(site.ring);
      const towerRise = 2.15;
      // Lawn, plaza and events photos show clay tile on the North and South towers.
      const cap = mesh(shedRoof(site.ring, eave + 1.05, towerRise), tile, "eng-" + site.id + "-cap");
      group.add(cap);
      for (const [dx, dz, yaw] of [
        [0, -(Math.max(...zs) - Math.min(...zs)) / 2 - 0.08, 0],
        [0, (Math.max(...zs) - Math.min(...zs)) / 2 + 0.08, Math.PI],
      ] as const) {
        const band = mesh(
          new BoxGeometry(Math.max(...xs) - Math.min(...xs) - 2.2, 1.15, 0.12),
          louverMat,
          "eng-" + site.id + "-louver",
          false,
        );
        band.position.set(mid.x + dx, eave + 0.42, mid.z + dz);
        band.rotation.y = yaw;
        group.add(band);
      }
    }
  }

  // Office tower: two-storey podium from the OSM ring, then the mapped
  // eight occupied floors plus the mechanical crown CU counts as eleven.
  // OSM levels=2 is the podium tag, not the shaft height.
  const office = siteOf(205668780);
  const officeGrades = office.ring.map(([x, z]) => ground(x, z));
  const officeGrade = officeGrades.reduce((sum, y) => sum + y, 0) / officeGrades.length;
  const podiumEave = officeGrade + PODIUM_FLOORS * STORY + 0.28;
  const podiumRoof = mesh(slab(office.ring, podiumEave, 0.32, "concrete"), concrete, "ecot-podium-roof");
  group.add(podiumRoof);

  const shaftW = 16.8;
  const shaftD = 13.4;
  const shaftH = ECOT_FLOORS * SHAFT_STORY;
  // Board-formed concrete shaft. OSM levels=2 is the podium; CU counts 11 floors.
  const shaft = mesh(concreteBox(shaftW, shaftH, shaftD), shaftMat, "ecot-shaft");
  shaft.position.set(TOWER.x, officeGrade + shaftH / 2, TOWER.z);
  group.add(shaft);

  for (let floor = 1; floor < ECOT_FLOORS; floor++) {
    const joint = mesh(
      new BoxGeometry(shaftW + 0.06, 0.07, shaftD + 0.06),
      jointMat,
      "ecot-pour-joint",
      false,
    );
    joint.position.set(TOWER.x, officeGrade + floor * SHAFT_STORY, TOWER.z);
    group.add(joint);
  }

  const crownH = 4.35;
  const crownRise = 2.85;
  const crown = mesh(monopitchCrown(shaftW + 0.55, shaftD + 0.55, crownH, crownRise), shaftMat, "ecot-crown");
  crown.position.set(TOWER.x, officeGrade + shaftH + crownH / 2, TOWER.z);
  group.add(crown);
  const mast = mesh(new CylinderGeometry(0.08, 0.12, 7.4, 8), limestone, "ecot-mast");
  mast.position.set(TOWER.x + 2.4, officeGrade + shaftH + crownH + crownRise + 2.4, TOWER.z);
  group.add(mast);

  // Shaft stays blank board-formed concrete. Crown carries the
  // narrow vertical lights and the dark mechanical slots from the photos.
  for (const [dx, dz, yaw] of [
    [0, -shaftD / 2 - 0.08, 0],
    [0, shaftD / 2 + 0.08, Math.PI],
    [-shaftW / 2 - 0.08, 0, -Math.PI / 2],
    [shaftW / 2 + 0.08, 0, Math.PI / 2],
  ] as const) {
    const band = mesh(
      new BoxGeometry((dx === 0 ? shaftW : shaftD) - 1.4, 1.55, 0.12),
      louverMat,
      "ecot-crown-band",
      false,
    );
    band.position.set(TOWER.x + dx, officeGrade + shaftH - 1.15, TOWER.z + dz);
    band.rotation.y = yaw;
    group.add(band);
  }
  for (const face of [
    { x: TOWER.x, z: TOWER.z - shaftD / 2 - 0.42, yaw: 0, along: shaftW },
    { x: TOWER.x, z: TOWER.z + shaftD / 2 + 0.42, yaw: Math.PI, along: shaftW },
    { x: TOWER.x + shaftW / 2 + 0.42, z: TOWER.z, yaw: Math.PI / 2, along: shaftD },
    { x: TOWER.x - shaftW / 2 - 0.42, z: TOWER.z, yaw: -Math.PI / 2, along: shaftD },
  ]) {
    const count = face.along > 15 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const slot = mesh(new BoxGeometry(0.28, 2.35, 0.08), glassMat, "ecot-crown-light", false);
      const offset = (i - (count - 1) / 2) * 1.18;
      slot.position.set(
        face.yaw === 0 || face.yaw === Math.PI ? face.x + offset : face.x,
        officeGrade + shaftH + 1.72,
        face.yaw === 0 || face.yaw === Math.PI ? face.z : face.z + offset,
      );
      slot.rotation.y = face.yaw;
      group.add(slot);
    }
  }
  for (const [dx, dz] of [
    [-2.4, -shaftD / 2 - 0.08],
    [2.4, -shaftD / 2 - 0.08],
  ] as const) {
    const opening = mesh(new BoxGeometry(3.4, 1.85, 0.1), louverMat, "ecot-mech-opening", false);
    opening.position.set(TOWER.x + dx, officeGrade + shaftH - 3.35, TOWER.z + dz);
    group.add(opening);
  }

  addStairBay(638.6, 168.4, -1, officeGrade, group, concrete, stone, glassMat, revealMat);
  addStairBay(649.6, 139.4, 1, officeGrade, group, concrete, stone, glassMat, revealMat);

  // West lobby: concrete colonnade and glass entry under the shaft.
  const lobbyY = ground(632.85, 164.82);
  for (let i = 0; i < 6; i++) {
    const column = mesh(concreteBox(0.62, 4.4, 0.62), concrete, "ecot-lobby-column");
    column.position.set(630.4, lobbyY + 2.2, 156.4 + i * 3.15);
    group.add(column);
  }
  const canopy = mesh(concreteBox(3.4, 0.28, 18.6), concrete, "ecot-lobby-canopy");
  canopy.position.set(630.2, lobbyY + 4.5, 164.3);
  group.add(canopy);
  const lobbyGlass = mesh(new BoxGeometry(0.12, 3.35, 12.4), glassMat, "ecot-lobby-glass", false);
  lobbyGlass.position.set(632.55, lobbyY + 1.85, 164.4);
  group.add(lobbyGlass);
  const lobbyStone = mesh(stoneBox(0.28, 3.6, 4.4), stone, "ecot-lobby-sandstone");
  lobbyStone.position.set(633.05, lobbyY + 1.9, 171.6);
  group.add(lobbyStone);
  const lobbyStoneB = mesh(stoneBox(0.28, 3.6, 4.4), stone, "ecot-lobby-sandstone");
  lobbyStoneB.position.set(633.05, lobbyY + 1.9, 157.1);
  group.add(lobbyStoneB);

  // Gallogly Discovery Learning Center observatory, east roof toward Regent.
  const dlc = siteOf(-9826677);
  const dlcGrades = dlc.ring.map(([x, z]) => ground(x, z));
  const dlcGrade = dlcGrades.reduce((sum, y) => sum + y, 0) / dlcGrades.length;
  const dlcEave = dlcGrade + 4 * STORY + 0.28;
  const domeDrum = mesh(new CylinderGeometry(2.15, 2.25, 1.35, 18), limestone, "dlc-dome-drum");
  domeDrum.position.set(786.2, dlcEave + 0.78, 124.8);
  group.add(domeDrum);
  const dome = mesh(
    new SphereGeometry(2.25, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    domeMat,
    "dlc-dome",
  );
  dome.position.set(786.2, dlcEave + 1.42, 124.8);
  group.add(dome);

  // Enclosed ITLL–DLC connector. Underside stays above the east-west walk.
  const bridge = siteOf(engineeringBridge);
  const bridgeGrades = bridge.ring.map(([x, z]) => ground(x, z));
  const clearance = Math.max(...bridgeGrades) + 5.15;
  const bridgeTop = clearance + 3.85;
  const bridgeWalls = mesh(extrudeWalls(bridge.ring, clearance, bridgeTop, "concrete"), concrete, "itll-connector-walls");
  group.add(bridgeWalls);
  const soffit = mesh(slab(bridge.ring, clearance - 0.22, 0.22, "concrete"), soffitMat, "itll-connector-soffit");
  group.add(soffit);
  const bridgeRoof = mesh(slab(bridge.ring, bridgeTop, 0.28, "concrete"), concrete, "itll-connector-roof");
  group.add(bridgeRoof);
  addWindows(bridge.ring, clearance + 0.35, 1, 3.2, glass, reveals, "wide");

  if (glass.length) {
    const windows = new InstancedMesh(new BoxGeometry(1, 1, 1), glassMat, glass.length);
    windows.name = "engineering-windows";
    glass.forEach((matrix, i) => windows.setMatrixAt(i, matrix));
    windows.castShadow = false;
    group.add(windows);
  }

  if (reveals.length) {
    const surrounds = new InstancedMesh(new BoxGeometry(1, 1, 1), revealMat, reveals.length);
    surrounds.name = "engineering-trim";
    reveals.forEach((matrix, i) => surrounds.setMatrixAt(i, matrix));
    group.add(surrounds);
  }

  if (doors.length) {
    const leaves = new InstancedMesh(new BoxGeometry(1, 1, 1), doorMat, doors.length);
    leaves.name = "engineering-doors";
    doors.forEach((matrix, i) => leaves.setMatrixAt(i, matrix));
    group.add(leaves);
  }

  return { group, rings: engineeringRings };
}
