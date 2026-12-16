import {
  BufferAttribute,
  InstancedMesh,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  WebGLRenderer,
  BackSide,
  ACESFilmicToneMapping,
  CanvasTexture,
  ClampToEdgeWrapping,
  SRGBColorSpace,
} from "three";
import type { Mesh as MeshType } from "three";
import { buildGroundMeshes, fromCoordinate, materialForSurface } from "./worlds/boulder/main-campus/grounds/index.ts";
import type { GeoCollection, GreenProps, LineProps, PlazaProps, RibbonMesh } from "./worlds/boulder/main-campus/grounds/types.ts";
import roadsRaw from "../data/processed/boulder/main-campus/grounds/roads.geojson?raw";
import plazasRaw from "../data/processed/boulder/main-campus/grounds/plazas.geojson?raw";
import greensRaw from "../data/processed/boulder/main-campus/grounds/greens.geojson?raw";
import { createMainCampusLandscape, LAWN_FRAME, type CanopyTier } from "./worlds/boulder/main-campus/landscape/createLandscape.ts";
import { greens, mappedTrees, placeCampusTrees, treeZones } from "./worlds/boulder/main-campus/landscape/index.ts";
import type { TreeInstance } from "./worlds/boulder/main-campus/landscape/types.ts";
import { coreBuildings, createCoreBuildings } from "./worlds/boulder/main-campus/core/buildings.ts";
import { createUmcFarrand } from "./worlds/boulder/main-campus/umc-farrand/createUmcFarrand.ts";

/** Trees farther than this are dropped from the instanced batches. */
export const TREE_RADIUS_M = 190;

/** Norlin Quadrangle, on the open lawn west of the library. */
export const SPAWN = { x: -100.75, z: -1.12 };

const CORE = { minX: -360, maxX: 360, minZ: -240, maxZ: 420 };

export interface NearTrunk {
  x: number;
  z: number;
  r: number;
}

export interface CampusWorld {
  scene: Scene;
  sun: DirectionalLight;
  elevationAt: (x: number, z: number) => number;
  rings: { x: number; z: number }[][];
  compact: (x: number, z: number) => void;
  nearTrunks: NearTrunk[];
}

export function createCampus(renderer: WebGLRenderer): CampusWorld {
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.background = new Color(0xb7c9db);
  scene.environment = outdoorEnvironment(renderer);

  const hemi = new HemisphereLight(0xc5d6ea, 0x8d7358, 0.46);
  scene.add(hemi);

  const mobile = Math.min(window.innerWidth, window.innerHeight) < 760;
  const sun = new DirectionalLight(0xffe2b8, 2.55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 340;
  sun.shadow.camera.left = -158;
  sun.shadow.camera.right = 158;
  sun.shadow.camera.top = 158;
  sun.shadow.camera.bottom = -158;
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.05;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new DirectionalLight(0xc9d7ea, 0.22);
  fill.position.set(90, 50, -40);
  scene.add(fill);

  const elevationAt = buildElevation();
  const rings = coreBuildings.map((building) => building.ring.map(([x, z]) => ({ x, z })));
  const trees = placeCampusTrees(treeZones, mappedTrees)
    .filter((tree) => !rings.some((ring) => inside(tree.x, tree.z, ring)))
    .filter((tree) => !blocksFacade(tree))
    .map(thinMappedFront);

  const landscape = createMainCampusLandscape({ greens, trees, elevationAt });
  const lawn = landscape.getObjectByName("main-campus-lawns") as Mesh;
  const lawnMaterial = lawn.material as MeshStandardMaterial;
  lawnMaterial.map = bakeQuadGround();
  lawnMaterial.needsUpdate = true;
  scene.add(landscape);

  const grounds = mergedGrounds();
  scene.add(baseGround(elevationAt));
  scene.add(grounds);

  const buildings = createCoreBuildings(elevationAt);
  scene.add(buildings);

  const umc = createUmcFarrand();
  const keep = new Set(["umc-walls", "umc-courses", "umc-roof", "umc-windows", "umc-doors"]);
  for (const child of [...umc.children]) {
    if (!keep.has(child.name)) umc.remove(child);
  }
  // UMC heights use a lawn sample of 1647.321 m. Walks use 1646.90 m. Same lawn, Y = 0.
  umc.position.y = 1647.321 - 1646.9;
  umc.traverse((object) => {
    const mesh = object as MeshType;
    if (!mesh.isMesh) return;
    mesh.receiveShadow = true;
    if (mesh.name === "umc-windows") {
      const material = mesh.material as MeshStandardMaterial;
      material.roughness = 0.16;
      material.metalness = 0.16;
      material.envMapIntensity = 0.7;
      mesh.castShadow = false;
    }
  });
  scene.add(umc);

  const nearTrunks: NearTrunk[] = [];
  const color = new Color();
  const matrix = new Matrix4();

  const compact = (x: number, z: number) => {
    const tiers = landscape.userData.tiers as CanopyTier[];
    const all = landscape.userData.trees as TreeInstance[];
    const radius2 = TREE_RADIUS_M * TREE_RADIUS_M;
    const near: TreeInstance[] = [];
    for (const tree of all) {
      const dx = tree.x - x;
      const dz = tree.z - z;
      if (dx * dx + dz * dz <= radius2) near.push(tree);
    }
    nearTrunks.length = 0;
    const shadow2 = 72 * 72;
    for (const tier of tiers) {
      const far = farTier(tier.mesh);
      let nearCount = 0;
      let farCount = 0;
      for (const tree of near) {
        if (!tier.accepts(tree)) continue;
        const groundY = elevationAt(tree.x, tree.z) + 0.03;
        tier.place(tree, matrix, groundY);
        const dx = tree.x - x;
        const dz = tree.z - z;
        const casting = dx * dx + dz * dz <= shadow2;
        const mesh = casting ? tier.mesh : far;
        const index = casting ? nearCount : farCount;
        mesh.setMatrixAt(index, matrix);
        color.setStyle(tier.tint(tree));
        mesh.setColorAt(index, color);
        if (casting) nearCount += 1;
        else farCount += 1;
      }
      tier.mesh.count = nearCount;
      far.count = farCount;
      tier.mesh.instanceMatrix.needsUpdate = true;
      far.instanceMatrix.needsUpdate = true;
      if (tier.mesh.instanceColor) tier.mesh.instanceColor.needsUpdate = true;
      if (far.instanceColor) far.instanceColor.needsUpdate = true;
    }
    for (const tree of near) {
      if (tree.form !== "broadleaf" && tree.form !== "conifer") continue;
      nearTrunks.push({ x: tree.x, z: tree.z, r: Math.max(0.18, tree.trunk) });
    }
  };

  return { scene, sun, elevationAt, rings, compact, nearTrunks };
}

/** Procedural crowns in front of the three facades, and on the lawn sightlines, come out. */
function blocksFacade(tree: TreeInstance): boolean {
  if (tree.mapped) return false;
  if (tree.x > -62 && tree.x < -31.2 && tree.z > -30 && tree.z < 26) return true;
  if (tree.x > -125 && tree.x < -62 && tree.z > -16 && tree.z < 10) return true;
  if (tree.x > -208 && tree.x < -170 && tree.z > -80 && tree.z < -44) return true;
  if (tree.x > -188 && tree.x < -150 && tree.z > -98 && tree.z < -55) return true;
  if (tree.x > -222 && tree.x < -194 && tree.z > -48 && tree.z < -16) return true;
  if (tree.x > -205 && tree.x < -120 && tree.z > -128 && tree.z < -98) return true;
  if (tree.x > -192 && tree.x < -138 && tree.z > -102 && tree.z < -70) return true;
  return false;
}

function thinMappedFront(tree: TreeInstance): TreeInstance {
  const onNorlin = tree.x > -58 && tree.x < -31 && tree.z > -32 && tree.z < 28;
  const onMacky = tree.x > -205 && tree.x < -120 && tree.z > -130 && tree.z < -96;
  if (!tree.mapped || (!onNorlin && !onMacky)) return tree;
  return { ...tree, crown: tree.crown * 0.4, height: tree.height * 0.85 };
}

function bakeQuadGround(): CanvasTexture {
  const size = 2048;
  const spanX = LAWN_FRAME.maxX - LAWN_FRAME.minX;
  const spanZ = LAWN_FRAME.maxZ - LAWN_FRAME.minZ;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("ground bake failed");
  const image = context.createImageData(size, size);
  const pixels = image.data;
  for (let py = 0; py < size; py++) {
    const z = LAWN_FRAME.minZ + (py / size) * spanZ;
    for (let px = 0; px < size; px++) {
      const x = LAWN_FRAME.minX + (px / size) * spanX;
      const band = ((Math.floor(x * 1.35 + z * 0.12) % 3) + 3) % 3;
      const tone = band === 0 ? [78, 118, 52] : band === 1 ? [96, 138, 62] : [112, 150, 70];
      const speckle = ((Math.imul(px, 374761393) ^ Math.imul(py, 668265263)) >>> 0) % 17;
      const i = (py * size + px) * 4;
      pixels[i] = tone[0] + speckle - 8;
      pixels[i + 1] = tone[1] + speckle - 6;
      pixels[i + 2] = tone[2] + Math.floor(speckle * 0.4) - 6;
      pixels[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const roads = JSON.parse(roadsRaw) as GeoCollection<LineProps>;
  const pxPerM = size / spanX;
  const quad = (x: number, z: number) => x > -210 && x < 40 && z > -155 && z < 70;
  const paint = (widthM: number, color: string) => {
    context.strokeStyle = color;
    context.lineWidth = widthM * pxPerM;
    context.lineCap = "round";
    context.lineJoin = "round";
    for (const feature of roads.features) {
      if (feature.properties.class !== "path") continue;
      const line = feature.geometry.coordinates as number[][];
      if (!line.some((position) => quad(position[0], position[1]))) continue;
      context.beginPath();
      line.forEach((position, index) => {
        const sx = ((position[0] - LAWN_FRAME.minX) / spanX) * size;
        const sy = ((position[1] - LAWN_FRAME.minZ) / spanZ) * size;
        if (index === 0) context.moveTo(sx, sy);
        else context.lineTo(sx, sy);
      });
      context.stroke();
    }
  };
  paint(5.4, "rgba(164, 142, 104, 0.72)");
  paint(2.4, "rgba(186, 166, 128, 0.8)");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function farTier(mesh: InstancedMesh): InstancedMesh {
  const existing = mesh.userData.far as InstancedMesh | undefined;
  if (existing) return existing;
  const far = new InstancedMesh(mesh.geometry, mesh.material, mesh.instanceMatrix.count);
  far.name = `${mesh.name}-far`;
  far.castShadow = false;
  far.receiveShadow = true;
  far.frustumCulled = false;
  far.count = 0;
  mesh.parent?.add(far);
  mesh.userData.far = far;
  return far;
}

function outdoorEnvironment(renderer: WebGLRenderer) {
  const sky = new Scene();
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new Color(0x8fb4d4) },
      horizon: { value: new Color(0xf2d2ae) },
      ground: { value: new Color(0x6e7a62) },
    },
    vertexShader: "varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader:
      "varying vec3 vW; uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; void main(){ float h = normalize(vW).y; vec3 c = mix(horizon, top, smoothstep(0.0, 0.45, h)); c = mix(ground, c, smoothstep(-0.4, 0.08, h)); gl_FragColor = vec4(c, 1.0); }",
  });
  sky.add(new Mesh(new SphereGeometry(40, 20, 14), material));
  const pmrem = new PMREMGenerator(renderer);
  const texture = pmrem.fromScene(sky, 0.04).texture;
  pmrem.dispose();
  material.dispose();
  return texture;
}

function buildElevation(): (x: number, z: number) => number {
  const cell = 12;
  const grid = new Map<string, { sum: number; n: number }>();
  const add = (x: number, y: number, z: number) => {
    const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    const slot = grid.get(key);
    if (slot) {
      slot.sum += y;
      slot.n += 1;
    } else grid.set(key, { sum: y, n: 1 });
  };
  const roads = JSON.parse(roadsRaw) as GeoCollection<LineProps>;
  for (const feature of roads.features) {
    for (const position of feature.geometry.coordinates as number[][]) {
      const point = fromCoordinate(position);
      add(point.x, point.y, point.z);
    }
  }
  const greens = JSON.parse(greensRaw) as GeoCollection<GreenProps>;
  for (const feature of greens.features) {
    const ring = (feature.geometry.coordinates as number[][][])[0];
    if (!ring) continue;
    for (const position of ring) {
      const point = fromCoordinate(position);
      add(point.x, point.y, point.z);
    }
  }
  const height = new Map<string, number>();
  for (const [key, slot] of grid) height.set(key, slot.sum / slot.n);
  const cache = new Map<string, number>();
  return (x, z) => {
    const ix = Math.floor(x / cell);
    const iz = Math.floor(z / cell);
    const key = `${ix},${iz}`;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    let sum = 0;
    let n = 0;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const sample = height.get(`${ix + dx},${iz + dz}`);
        if (sample !== undefined) {
          sum += sample;
          n += 1;
        }
      }
    }
    if (!n) {
      for (let radius = 2; radius <= 8 && !n; radius++) {
        for (let dx = -radius; dx <= radius; dx++) {
          for (let dz = -radius; dz <= radius; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
            const sample = height.get(`${ix + dx},${iz + dz}`);
            if (sample !== undefined) {
              sum += sample;
              n += 1;
            }
          }
        }
      }
    }
    const y = n ? sum / n : 0;
    cache.set(key, y);
    return y;
  };
}

function baseGround(elevationAt: (x: number, z: number) => number): Mesh {
  const cell = 14;
  const minX = -340;
  const maxX = 340;
  const minZ = -220;
  const maxZ = 400;
  const nx = Math.ceil((maxX - minX) / cell);
  const nz = Math.ceil((maxZ - minZ) / cell);
  const positions: number[] = [];
  const indexOf = (i: number, j: number) => j * (nx + 1) + i;
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = minX + i * cell;
      const z = minZ + j * cell;
      positions.push(x, elevationAt(x, z) - 0.05, z);
    }
  }
  const indices: number[] = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = indexOf(i, j);
      const b = indexOf(i + 1, j);
      const d = indexOf(i, j + 1);
      indices.push(a, d, b, b, d, indexOf(i + 1, j + 1));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new Mesh(
    geometry,
    new MeshStandardMaterial({ color: 0x4c6b38, roughness: 0.96, metalness: 0 }),
  );
  mesh.name = "core-ground";
  mesh.receiveShadow = true;
  return mesh;
}

function hitsCore(coordinates: number[][]): boolean {
  for (const position of coordinates) {
    const x = position[0];
    const z = position[1];
    if (x >= CORE.minX && x <= CORE.maxX && z >= CORE.minZ && z <= CORE.maxZ) return true;
  }
  return false;
}

function mergedGrounds(): Group {
  const roads = JSON.parse(roadsRaw) as GeoCollection<LineProps>;
  const plazas = JSON.parse(plazasRaw) as GeoCollection<PlazaProps>;
  const clippedRoads: GeoCollection<LineProps> = {
    ...roads,
    features: roads.features.filter((feature) => hitsCore(feature.geometry.coordinates as number[][])),
  };
  const clippedPlazas: GeoCollection<PlazaProps> = {
    ...plazas,
    features: plazas.features.filter((feature) => hitsCore((feature.geometry.coordinates as number[][][])[0] ?? [])),
  };
  const buffers = buildGroundMeshes({ roads: clippedRoads, plazas: clippedPlazas });
  const group = new Group();
  group.name = "main-campus-grounds";
  const buckets = new Map<string, { mesh: RibbonMesh[]; material: ReturnType<typeof materialForSurface> }>();
  const take = (mesh: RibbonMesh, roadClass: string) => {
    const material = materialForSurface(mesh.surface, roadClass);
    const bucket = buckets.get(material.id);
    if (bucket) bucket.mesh.push(mesh);
    else buckets.set(material.id, { mesh: [mesh], material });
  };
  for (const mesh of buffers.roads) take(mesh, mesh.class);
  for (const mesh of buffers.plazas) take(mesh, "path");
  for (const bucket of buckets.values()) {
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    for (const mesh of bucket.mesh) {
      const offset = positions.length / 3;
      for (let i = 0; i < mesh.positions.length; i++) positions.push(mesh.positions[i]);
      for (let i = 0; i < mesh.normals.length; i++) normals.push(mesh.normals[i]);
      for (let i = 0; i < mesh.indices.length; i++) indices.push(mesh.indices[i] + offset);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
    geometry.setIndex(new BufferAttribute(new Uint32Array(indices), 1));
    const material = new MeshStandardMaterial({
      color: bucket.material.color,
      roughness: bucket.material.roughness,
      metalness: bucket.material.metalness,
    });
    const mesh = new Mesh(geometry, material);
    mesh.name = bucket.material.id;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function inside(x: number, z: number, ring: { x: number; z: number }[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}
