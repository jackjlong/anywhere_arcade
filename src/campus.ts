import { surfaces, districtWalls, banks, rails, ringOf } from "./districts.ts";
import { campusDaylight } from "./daylight.ts";
import { applyLook, installLook, reach } from "./look.ts";
import { farCanopy } from "./worlds/boulder/main-campus/landscape/farCanopy.ts";
import { createHistoric, historicRings } from "./historic.ts";
import { createArts } from "./arts.ts";
import { franklinField, fringeFootprints, perimeterTrees } from "./perimeter.ts";
import { createNorth, northRings } from "./north.ts";
import { createSouth, southObstacles, southLamps, bakerThreshold } from "./south.ts";
import {
  cameraVolumes,
  type Volumes,
  buildingVisibility,
  landmarkVisibility,
  terrainVisibility,
  dynamicVisibility,
  instanceVisibility,
} from "./visibility.ts";
import type { Camera, Frustum } from "three";
import { publicCourts, fieldThresholds } from "./courts.ts";
import { createVarsity } from "./varsity.ts";
import { createFolsom, folsomRings, gradeFolsom } from "./folsom.ts";
import { createKoelbel, gradeLeeds } from "./koelbel.ts";
import { createEngineering } from "./engineering.ts";
import { courtRails, courtWalk, gradeEngineering } from "./engineeringCourt.ts";
import { createDalWard } from "./dalWard.ts";
import { createEventsCenter } from "./eventsCenter.ts";
import { createFiske } from "./fiske.ts";
import { createKittredge } from "./kittredge.ts";
import { createWolfLaw, gardenWallRings } from "./wolfLaw.ts";
import { mergeStatic } from "./landmarkMesh.ts";
import { createSewall, sewallRings, sewallObstacles, sewallField } from "./sewall.ts";
import farrand from "../data/processed/boulder/main-campus/core/farrand.json" with { type: "json" };
import { createBicycles } from "./bicycles.ts";
import { mackyWalk, mackyRails } from "./worlds/boulder/main-campus/core/quad.ts";
import { regentPlanters, regentWalk } from "./worlds/boulder/main-campus/core/halls.ts";
import { oldMainDetails } from "./oldMain.ts";
import { addFoothills } from "./foothills.ts";
import { terraceFurniture } from "./terrace.ts";
import {
  LoadingManager,
  TextureLoader,
  InstancedMesh,
  Color,
  DirectionalLight,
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
  BufferGeometry,
  Box3,
  Vector3,
  CustomToneMapping,
  SRGBColorSpace,
} from "three";

import { fromCoordinate } from "./worlds/boulder/main-campus/grounds/index.ts";
import type {
  GeoCollection,
  GreenProps,
  LineProps,
  PlazaProps,
} from "./worlds/boulder/main-campus/grounds/types.ts";
import roadsRaw from "../data/processed/boulder/main-campus/grounds/roads.geojson?raw";
import plazasRaw from "../data/processed/boulder/main-campus/grounds/plazas.geojson?raw";
import greensRaw from "../data/processed/boulder/main-campus/grounds/greens.geojson?raw";
import {
  createMainCampusLandscape,
  type CanopyTier,
} from "./worlds/boulder/main-campus/landscape/createLandscape.ts";
import {
  greens,
  mappedTrees,
  placeCampusTrees,
  treeZones,
} from "./worlds/boulder/main-campus/landscape/index.ts";
import type { TreeInstance } from "./worlds/boulder/main-campus/landscape/types.ts";
import {
  coreBuildings,
  createCoreBuildings,
  mackyTurrets,
} from "./worlds/boulder/main-campus/core/buildings.ts";
import { interpolateCells, continuousHeight, campusSurface, groundsMap, lawnBlades } from "./terrain.ts";
import { norlinWalkway } from "./worlds/boulder/main-campus/core/norlin.ts";
import { createUmc, umcThreshold } from "./umc.ts";

/** Full population radius. Selected distant crowns frame the longer sightlines. */
export const TREE_RADIUS_M = 190;
/** How far windows and small building parts are drawn, in metres. */
const DETAIL_RADIUS_M = 720;

/** Norlin Quadrangle, on the open lawn west of the library. */
export const SPAWN = { x: -100.75, z: -1.12 };

export const roads = JSON.parse(roadsRaw) as GeoCollection<LineProps>;

export interface NearTrunk {
  x: number;
  z: number;
  r: number;
}

export interface CampusWorld {
  scene: Scene;
  sun: DirectionalLight;
  daylight: ReturnType<typeof campusDaylight>;
  elevationAt: (x: number, z: number) => number;
  rings: { x: number; z: number }[][];
  cameraRings: { x: number; z: number }[][];
  cull: (camera: Camera, clear?: boolean) => Volumes;
  compact: (x: number, z: number) => void;
  updateFlag: () => void;
  nearTrunks: NearTrunk[];
  trunks: NearTrunk[];
  walks: number[][][];
}

export function createCampus(renderer: WebGLRenderer, manager = new LoadingManager()): CampusWorld {
  renderer.outputColorSpace = SRGBColorSpace;
  // The curve in look.ts keeps each surface on its palette hue. Filmic
  // curves mute the reds and crush the shade.
  renderer.toneMapping = CustomToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  // Before any material compiles, because the ground shader uses its noise.
  installLook();
  const scene = new Scene();
  const hillsInView = addFoothills(scene, manager, (x, z) => elevationAt(x, z));
  const loader = new TextureLoader(manager);
  const sky = loader.load("./textures/sky.webp");
  sky.colorSpace = SRGBColorSpace;
  scene.environment = outdoorEnvironment(renderer);
  scene.environmentIntensity = 0.46;

  const mobile = Math.min(window.innerWidth, window.innerHeight) < 760;
  // Ground and buildings run out into the haze. Phones stop sooner.
  const massing = reach(mobile).massing;
  const sun = new DirectionalLight(0xffdfb5, 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1536 : 3072, mobile ? 1536 : 3072);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 340;
  sun.shadow.camera.left = -94;
  sun.shadow.camera.right = 94;
  sun.shadow.camera.top = 94;
  sun.shadow.camera.bottom = -94;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00014;
  sun.shadow.normalBias = 0.035;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  scene.add(sun);
  scene.add(sun.target);

  const daylight = campusDaylight(scene, renderer, sky, sun);

  const lake = createVarsity(gradeLeeds(gradeEngineering(gradeFolsom(buildElevation()))));
  const elevationAt = lake.terrain;
  scene.add(lake.group);
  const terrace = norlinWalkway(elevationAt);
  const fields = [sewallField, farrand.ring, franklinField.ring];
  const ground = groundsMap(roads, JSON.parse(plazasRaw) as GeoCollection<PlazaProps>, mobile, fields);
  const rings = coreBuildings.map((building) => building.ring.map(([x, z]) => ({ x, z })));
  rings.push(
    ...sewallRings,
    ...sewallObstacles,
    ...folsomRings,
    ...northRings,
    ...historicRings,
    ...fieldThresholds,
    bakerThreshold,
    umcThreshold,
  );
  // Freestanding globes flanking the north portal of Benson Earth Sciences.
  for (const x of [436.2, 445.4]) {
    rings.push(
      [
        [-0.6, -0.6],
        [0.6, -0.6],
        [0.6, 0.6],
        [-0.6, 0.6],
      ].map(([dx, dz]) => ({ x: x + dx, z: 60.8 + dz })),
    );
  }
  const pitches = fields.map((path) => path.map(([x, z]) => ({ x, z })));
  const bikes = createBicycles(elevationAt);
  scene.add(bikes.group);
  rings.push(...bikes.rings);
  const trees = placeCampusTrees(treeZones, mappedTrees)
    .filter((tree) => !rings.some((ring) => inside(tree.x, tree.z, ring)))
    .filter(({ x, z }) => !lake.excludesTree(x, z) && !pitches.some((ring) => inside(x, z, ring)))
    .filter((tree) => !blocksFacade(tree))
    .filter(
      (tree) =>
        tree.mapped ||
        !bikes.rings.some(
          ([a, , b]) => (tree.x - (a.x + b.x) / 2) ** 2 + (tree.z - (a.z + b.z) / 2) ** 2 < 3.6,
        ),
    )
    .filter(({ x, z }) => !ground.onPaving(x, z))
    .map((tree) => ({ ...tree, crown: tree.crown * (tree.form === "broadleaf" ? 1.38 : 1.1) }));
  // Streets on the Hill and the north fringe lie beyond the tree survey.
  // Stagger the planting, preserving sidewalks and a buffer at walls.
  let seed = 59177;
  const scatter = () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296;
  for (let i = 0; i < 1700; i++) {
    const x = -418 + scatter() * 974,
      z = -309 + scatter() * 838;
    const hill = z > 158 && x < Math.min(40, z * 0.95 - 412);
    const fringe = z < -216 || (z > 430 && x < 410) || (x > 535 && z > 45);
    if (!hill && !fringe) continue;
    if (fringeFootprints.some((ring) => inside(x, z, ring))) continue;
    if (x < -366 && Math.abs(z + 140) < 7) continue;
    if (x > 520 && (Math.abs(z - 322) < 8 || (z > 51 && z < 69))) continue;
    if (ground.onPaving(x, z) || trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 90)) continue;
    if (
      rings.some(
        (r) =>
          inside(x, z, r) ||
          inside(x - 3, z, r) ||
          inside(x + 3, z, r) ||
          inside(x, z - 3, r) ||
          inside(x, z + 3, r),
      )
    )
      continue;
    const pine = scatter() < 0.22;
    const height = 9 + scatter() * 9;
    const tree: TreeInstance = {
      x,
      z,
      height,
      crown: height * (pine ? 0.21 : 0.37),
      trunk: 0.17 + height * 0.009,
      mapped: false,
      form: pine ? "conifer" : "broadleaf",
    };
    if (!blocksFacade(tree)) trees.push(tree);
  }
  // Street trees on the east verge of Franklin Field, clear of the turf.
  for (let i = 0; i < 14; i++) {
    const x = 557 + scatter() * 10,
      z = -139 + i * 13 + scatter() * 3;
    if (ground.onPaving(x, z) || trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 64)) continue;
    trees.push({
      x,
      z,
      height: 10 + scatter() * 7,
      crown: 3.3 + scatter() * 2.7,
      trunk: 0.17,
      mapped: false,
      form: "broadleaf",
    });
  }
  // Continue the two lines east of Folsom into the atmospheric haze.
  // Leave the mapped roadway clear.
  for (let i = 0; i < 10; i++)
    for (const side of [-1, 1]) {
      const x = 591 + i * 14 + scatter() * 2,
        z = 51.2 + side * (12 + scatter() * 4);
      trees.push({
        x,
        z,
        height: 10 + scatter() * 6,
        crown: 3.3 + scatter() * 2,
        trunk: 0.18,
        mapped: false,
        form: "broadleaf",
      });
    }
  // A staggered riparian band below Stadium Drive and the bluff.
  for (let i = 0; i < 64; i++) {
    const x = 49 + i * 7.4,
      z = -288 - scatter() * 33;
    if (ground.onPaving(x, z) || fringeFootprints.some((r) => inside(x, z, r))) continue;
    trees.push({
      x,
      z,
      height: 16 + scatter() * 6,
      crown: 4.6 + scatter() * 2,
      trunk: 0.24,
      mapped: false,
      form: i % 6 ? "broadleaf" : "conifer",
    });
  }
  trees.push(...perimeterTrees);
  const entranceTrees = new Set<TreeInstance>();
  // Specimen trees frame the west terrace and the edges of the UMC court.
  for (const [x, z, height, crown, pine] of [
    [482, 428, 10, 3.6, 0],
    [521, 427, 12, 4.4, 0],
    [250.7, 225.4, 5.9, 1.72, 0],
    [266.3, 225.4, 5.9, 1.72, 0],
    [-40, -16.8, 15, 5.5, 0],
    [-39.8, 14.6, 12, 4.6, 0],
    [-37.3, 21, 14, 3.1, 1],
    [-76, -21, 19, 8, 0],
    [-84, 17, 18, 8.3, 0],
    [-91, -15, 17, 7.4, 0],
    [-100, 13, 18, 7, 0],
    [-52, 23, 15, 5.1, 1],
    [-113, -12, 17, 6.9, 0],
    [-187, -108, 15, 3.2, 1],
    [-137, -107, 12.4, 3.1, 1],
  ]) {
    if (z > 235 && ground.onPaving(x, z)) continue;
    const specimen: TreeInstance = {
      x,
      z,
      height,
      crown,
      trunk: crown * 0.058,
      mapped: false,
      form: pine ? "conifer" : "broadleaf",
    };
    trees.push(specimen);
    // The three west portico trees stay detailed across the lawn. The
    // shadow camera still clips anything outside the local light volume.
    if (x >= -40 && Math.abs(z) < 24) entranceTrees.add(specimen);
  }

  trees.push(...ground.extraTrees.filter((tree) => !blocksFacade(tree)));
  rings.push(...districtWalls);
  // The same continuous surface carries both lawns and paths here.
  const landscape = createMainCampusLandscape({ greens, trees, elevationAt, includeLawn: false });
  scene.add(landscape);
  const furniture = terraceFurniture(elevationAt);
  scene.add(furniture.group);
  rings.push(...furniture.rings);
  const courts = publicCourts(mackyWalk(elevationAt));
  scene.add(courts.group);
  const field = campusSurface(
    elevationAt,
    ground.finish(trees, [...rings, ...courts.rings]),
    loader,
    ground.outer,
  );
  const grass = lawnBlades(field, mobile, ground.outer);
  scene.add(field, grass.mesh);
  rings.push(...terrace.rings, ...mackyTurrets);
  const oldMain = oldMainDetails(elevationAt);

  const buildings = createCoreBuildings(elevationAt);
  lake.finish(buildings);
  const landmarks = [
    createArts(elevationAt, buildings),
    createHistoric(elevationAt, buildings),
    createNorth(elevationAt, buildings),
    createSouth(elevationAt, buildings),
    createSewall(elevationAt, buildings),
    createFolsom(elevationAt, buildings),
    createKoelbel(elevationAt, buildings).group,
    createEngineering(elevationAt, buildings).group,
    createDalWard(elevationAt, buildings).group,
    createEventsCenter(elevationAt, buildings),
    createFiske(elevationAt, buildings),
    createKittredge(elevationAt, buildings),
    createWolfLaw(elevationAt, buildings),
  ];
  landmarks.forEach(mergeStatic);
  scene.add(...landmarks);
  scene.add(buildings, oldMain.group);

  const umc = createUmc(buildings, elevationAt);
  mergeStatic(umc.group);
  scene.add(umc.group);
  // Before the visibility filters copy any instance colors.
  applyLook(buildings, umc.group, oldMain.group, bikes.group, courts.group, furniture.group, lake.group, field, ...landmarks);
  const cullLandmarks = landmarkVisibility([
    ...landmarks,
    umc.group,
    furniture.group,
    buildings.getObjectByName("norlin-west-terrace")!,
  ]);

  const nearTrunks: NearTrunk[] = [];

  const tiers = landscape.userData.tiers as CanopyTier[];
  const treesInView = tiers.flatMap(({ mesh }) => [
    dynamicVisibility(mesh, 0.6),
    dynamicVisibility(farTier(mesh), 0.6),
  ]);
  const terrainInView = terrainVisibility(field.geometry);
  const masonry = [...buildings.children, ...field.children].flatMap((child) => {
    if (!(child instanceof Mesh)) return [];
    const ends = child.geometry.userData.buildingEnds;
    if (!ends?.length) return [];
    const filter = buildingVisibility(child.geometry, ends);
    return [
      (view: Volumes, light: Frustum) => {
        filter(view, child.castShadow ? light : undefined);
        child.visible = child.geometry.drawRange.count !== 0;
      },
    ];
  });
  const instanceBatches = buildings.children
    .filter(
      (child): child is InstancedMesh => child instanceof InstancedMesh && child.name.startsWith("window-"),
    )
    .map((mesh) => instanceVisibility(mesh, 24, DETAIL_RADIUS_M));
  // Rigid detail batches can span multiple blocks, including parts
  // behind the camera. Local transforms are fixed after construction.
  for (const group of [...landmarks, bikes.group, courts.group]) {
    group.traverse((child) => {
      if (child instanceof InstancedMesh && child.count > 16)
        instanceBatches.push(instanceVisibility(child, 16, DETAIL_RADIUS_M));
    });
  }
  const terraceGroup = buildings.getObjectByName("norlin-west-terrace")!;
  const { y, z } = terraceGroup.position;
  // Solid sections inset into the reading room and both connected wings.
  // Keep inside the actual masonry, below each roof and above the base.
  const view = cameraVolumes(umc.screen, [
    new Box3(new Vector3(-26.5, y - 2.9, z - 23), new Vector3(-26.2, y + 17.6, z + 23)),
    new Box3(new Vector3(-26.4, y - 2.9, z - 51.4), new Vector3(-26.2, y + 12.25, z + 49.3)),
  ]);
  terraceGroup.getObjectByName("norlin-sandstone")!.renderOrder = -2;
  const sunlight = new Vector3();
  // True while the camera, trees and light stay where the last pass saw them.
  let settled = false;
  function cull(camera: Camera, clear = false) {
    const limit = clear ? Infinity : massing;
    if (limit !== view.reach) settled = false;
    view.reach = limit;
    // Turning or resizing while standing still can reveal new shadows
    // before the next scheduled refresh. The initial probe keeps all casters.
    sunlight.subVectors(sun.target.position, sun.position);
    if (view.update(camera, sunlight)) {
      sun.shadow.needsUpdate = true;
      settled = false;
    }
    if (settled) return view;
    settled = true;
    cullLandmarks(view, sun.shadow.getFrustum());
    for (const batch of treesInView) batch.cull(view);
    grass.update(view, camera.position);
    terrainInView(view);
    hillsInView(view);
    for (const cullStone of masonry) cullStone(view, sun.shadow.getFrustum());
    for (const cullInstances of instanceBatches) cullInstances(view, sun.shadow.getFrustum());
    return view;
  }
  // Hold the west stand and scattered tall specimens through the outer haze.
  const range = new Map<TreeInstance, number>();
  for (const tree of trees) {
    const west = tree.x < -220 && tree.x > -348 && Math.abs(tree.z) < 32;
    const specimen = tree.height > 14 && Math.floor(tree.x * 31 + tree.z * 17) % 4 === 0;
    range.set(tree, west || specimen ? 340 : TREE_RADIUS_M);
  }
  // Simple crowns take over where the detailed trees fade out.
  const horizonTrees = farCanopy(trees, elevationAt, (tree) => range.get(tree)!, massing);
  scene.add(horizonTrees.group);
  instanceBatches.push(...horizonTrees.filters);
  // Trees never move, so keep the place and tint of each one near the walker.
  // x, z and range for each tree, flat so the scan of all of them is quick.
  const spots = new Float64Array(trees.flatMap((tree) => [tree.x, tree.z, range.get(tree)!]));
  type Pose = { matrix: Matrix4; tint: Color } | null;
  const poses: (Pose[] | undefined)[] = trees.map(() => undefined);
  const poseOf = (tree: TreeInstance): Pose[] =>
    tiers.map(({ accepts, place, tint }) => {
      if (!accepts(tree)) return null;
      const matrix = new Matrix4();
      place(tree, matrix, elevationAt(tree.x, tree.z) + 0.03);
      return { matrix, tint: new Color(tint(tree)) };
    });
  const compact = (x: number, z: number) => {
    settled = false;
    horizonTrees.compact(x, z);
    const near: number[] = [];
    for (let i = 0; i < trees.length; i++) {
      const dx = spots[i * 3] - x;
      const dz = spots[i * 3 + 1] - z;
      if (dx * dx + dz * dz <= spots[i * 3 + 2] ** 2) {
        near.push(i);
        poses[i] ??= poseOf(trees[i]);
      } else poses[i] = undefined;
    }
    nearTrunks.length = 0;
    const shadow2 = 72 * 72;
    for (const [t, tier] of tiers.entries()) {
      const far = farTier(tier.mesh);
      let nearCount = 0;
      let farCount = 0;
      for (const i of near) {
        const pose = poses[i]![t];
        if (!pose) continue;
        const tree = trees[i];
        const dx = tree.x - x;
        const dz = tree.z - z;
        const casting = dx * dx + dz * dz <= shadow2 || entranceTrees.has(tree);
        const mesh = casting ? tier.mesh : far;
        const index = casting ? nearCount : farCount;
        mesh.setMatrixAt(index, pose.matrix);
        mesh.geometry.getAttribute("treeRange").setX(index, spots[i * 3 + 2]);
        mesh.setColorAt(index, pose.tint);
        if (casting) nearCount += 1;
        else farCount += 1;
      }
      tier.mesh.count = nearCount;
      far.count = farCount;
    }
    for (const batch of treesInView) batch.refresh();
    for (const i of near) {
      const tree = trees[i];
      if ((tree.x - x) ** 2 + (tree.z - z) ** 2 > 32 * 32) continue;
      if (tree.form !== "broadleaf" && tree.form !== "conifer") continue;
      nearTrunks.push({ x: tree.x, z: tree.z, r: Math.max(0.18, tree.trunk) });
    }
  };

  separateBindings(scene);

  return {
    scene,
    sun,
    daylight,
    elevationAt: courtWalk(oldMain.walk(mackyWalk(regentWalk(lake.walk(terrace.elevationAt))))),
    // The camera can swing over the low stair rails and bridge parapets.
    cameraRings: [...rings, ...courts.tall, ...southLamps],
    rings: [
      ...rings,
      ...banks,
      ...rails.map(ringOf),
      ...lake.rings,
      ...oldMain.rings,
      ...mackyRails,
      ...regentPlanters,
      ...courtRails,
      ...gardenWallRings,
      ...courts.rings,
      ...southObstacles,
    ],
    compact,
    cull,
    nearTrunks,
    trunks: trees
      .filter((t) => t.form === "broadleaf" || t.form === "conifer")
      .map(({ x, z, trunk }) => ({ x, z, r: Math.max(0.18, trunk) })),
    walks: [
      ...roads.features
        .filter((f) => !f.properties.tunnel && ["path", "cycle"].includes(f.properties.class))
        .map((f) => f.geometry.coordinates as number[][]),
      ...surfaces.streets.filter((s) => s.kind !== "road").map((s) => s.line),
    ],
    updateFlag: oldMain.updateFlag,
  };
}

/** Procedural crowns in front of the three facades, and on the lawn sightlines, come out. */
function blocksFacade(tree: TreeInstance): boolean {
  // The limestone bay and balcony on the UMC west front.
  if (tree.x > -145 && tree.x < -98 && tree.z > 195 && tree.z < 235) return true;
  // Its south-west colonnade and terrace stand behind low shrubs in every photograph.
  if (tree.x > -114 && tree.x < -58 && tree.z > 240 && tree.z < 294) return true;
  // South arcade from the terrace photographs.
  if (tree.x > -78 && tree.x < -18 && tree.z > 242 && tree.z < 278) return true;
  if (!tree.mapped && tree.x > -104 && tree.x < -84 && tree.z > 160 && tree.z < 178) return true;
  // The open lawn and steps on Regent's axis, from the north photograph.
  if (tree.x > 312 && tree.x < 342 && tree.z > 376 && tree.z < 454) return true;
  // Leeds south steps. The photographed spruces stand to either side.
  if (Math.abs(tree.x - 631.86) < 4.6 && tree.z > 376 && tree.z < 404) return true;
  // The west lawn of Leeds is open in the aerial and in both west photographs.
  if (!tree.mapped && tree.x > 535 && tree.x < 612 && tree.z > 228 && tree.z < 352) return true;
  // Rustandy's east court.
  if (!tree.mapped && tree.x > 645 && tree.x < 676 && tree.z > 258 && tree.z < 290) return true;
  if (tree.x > 86 && tree.x < 120 && tree.z > -99 && tree.z < -74) return true;
  // One tree lands on Carlson's front steps.
  if (Math.hypot(tree.x - 174.7, tree.z + 82.6) < 1.5) return true;
  if (tree.x > 483 && tree.x < 521 && tree.z > 419 && tree.z < 446) return true;
  if (!tree.mapped && tree.x > 455 && tree.x < 535 && tree.z > 417 && tree.z < 448) return true;
  if (tree.x > 244 && tree.x < 268 && tree.z > 38 && tree.z < 56) return true;
  if (tree.x > -36.6 && tree.x < -26.8 && Math.abs(tree.z) < 46) return true;
  if (tree.z < -166 && tree.z > -232 && tree.x > -75 && tree.x < 19) return true;
  if (tree.x > 304 && tree.x < 370 && tree.z > 24 && tree.z < 42) return true;
  if (tree.x > 318 && tree.x < 356 && tree.z > 30 && tree.z < 86) return true;
  if (tree.x > -312 && tree.x < -298 && tree.z > -104 && tree.z < -86) return true;
  if (tree.x > -291 && tree.x < -278 && tree.z > -156 && tree.z < -137) return true;
  // Keep a window between groves from the lawn to Farrand Hall.
  if (tree.x > 350 && tree.x < 399 && tree.z > 274 && tree.z < 306 && !tree.mapped) return true;
  // Keep the central approach to the dorm, theater seats and exhibition
  // entrances usable. Leave the taller plantings at the sides of each court.
  const { x, z } = tree;
  if (x > 393 && x < 427 && z > 293 && z < 303) return true;
  if (x > 145 && x < 188 && z > 338 && z < 355) return true;
  if (x > 194 && x < 219 && z > 290 && z < 337) return true;
  if (x > -181 && x < -144 && z > 137 && z < 174) return true;
  if (x > -294 && x < -282 && z > 66 && z < 97) return true;
  if (x > 25 && x < 49 && z > 162 && z < 194) return true;
  if (x > 34 && x < 50 && z > 278 && z < 309) return true;
  // Open a central sightline through the mature trees around the entrances.
  // Retain the court edges and the rows outside the pedestrian approaches.
  if (x > -363 && x < -338 && ((z > -49 && z < -9) || (z > -99 && z < -65))) return true;
  if (x > -174 && x < -151 && z > 205 && z < 234) return true;
  if (x > 71 && x < 95 && z > -11 && z < 6) return true;
  if (x > -91 && x < -74 && z > 90 && z < 108) return true;
  if (x > 181 && x < 191 && z > 418 && z < 430) return true;
  if (x > -91 && x < -43 && z > 136 && z < 169) return true;
  if (x > 247 && x < 270 && z > 340 && z < 374) return true;
  if (x > 360 && x < 386 && z > 377 && z < 401) return true;
  if (x > 492 && x < 513 && z > 367 && z < 402) return true;
  if (x > 372 && x < 394 && z > 156 && z < 188) return true;
  if (x > 365 && x < 388 && z > 215 && z < 255) return true;
  // Clear the approach axes while retaining trees along the walk edges.
  if (x > 433 && x < 448 && z > 52 && z < 65) return true;
  if (x > -219 && x < -194 && Math.abs(z + 101.44) < 3.1) return true;
  if (x > -228 && x < -196 && Math.abs(z - 164.88) < 3.1) return true;
  if (x > 91 && x < 117 && Math.abs(z - 69.03) < 3.1) return true;
  if (x > 435 && x < 447 && z > 91 && z < 116) return true;
  if (x > 160 && x < 170 && z > 30 && z < 55) return true;
  if (x > 222 && x < 230 && z > 32 && z < 47) return true;
  if (x > 139 && x < 150 && z > -62 && z < -40) return true;
  if (x > 172 && x < 185 && Math.abs(z - 221.73) < 3) return true;
  if (x > -222 && x < -209 && z > 25 && z < 46) return true;
  if (x > -238 && x < -207 && z > -128 && z < -118) return true;
  if (x > 48 && x < 62 && z > 44 && z < 61) return true;
  if (x > -229 && x < -204 && z > 154 && z < 165 && !tree.mapped) return true;
  if (tree.mapped) return false;
  if (x < -359 && Math.abs(z + 140) < 9) return true;
  if (x > 520 && Math.abs(z - 322) < 8) return true;
  if (x > 522 && z > 51 && z < 69) return true;
  if (x > 152 && x < 178 && z > 351 && z < 364) return true;
  if (x > 23 && x < 57 && z > 158 && z < 197) return true;
  if (x > 81 && x < 109 && z > 82 && z < 115) return true;
  if (x > 48 && x < 61 && z > 109 && z < 126) return true;
  if (x > 33 && x < 58 && z > 217 && z < 252) return true;
  if (x > 42 && x < 70 && z > 285 && z < 319) return true;

  if (x > -175 && x < -151 && z > 71 && z < 110) return true;
  if (x > -135 && x < -116 && z > -52 && z < -28) return true;
  if (tree.x > -350 && tree.x < -247 && tree.z > -167 && tree.z < -78 && Math.round(tree.z * 100) % 3)
    return true;
  // Preserve the surveyed row along Baker but keep the open field clear.
  if (tree.x > 215 && tree.x < 315 && tree.z > 217 && tree.z < 350) return true;
  if (tree.x > -84 && tree.x < -20 && tree.z > 238 && tree.z < 296) return true;
  if (tree.x > -226 && tree.x < -197 && tree.z > -19 && tree.z < 0) return true;
  if (tree.x > -125 && tree.x < -31 && tree.z > -31 && tree.z < 28) return true;
  if (tree.x > -199 && tree.x <= -125 && Math.abs(tree.z) < 13) return true;
  if (tree.x > -229 && tree.x < -194 && tree.z > -53 && tree.z < -38) return true;
  if (tree.x > -208 && tree.x < -170 && tree.z > -80 && tree.z < -44) return true;
  if (tree.x > -188 && tree.x < -150 && tree.z > -98 && tree.z < -55) return true;
  if (tree.x > -222 && tree.x < -194 && tree.z > -48 && tree.z < -16) return true;
  if (tree.x > -205 && tree.x < -120 && tree.z > -128 && tree.z < -98) return true;
  if (tree.x > -192 && tree.x < -138 && tree.z > -102 && tree.z < -70) return true;
  return false;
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

/** three keeps attribute bindings per geometry, so instanced meshes sharing one
 * rebind everything at each draw. Give each its own object over the same buffers. */
function separateBindings(scene: Scene) {
  const taken = new Set<BufferGeometry>();
  scene.traverse((child) => {
    if (!(child instanceof InstancedMesh)) return;
    const shared = child.geometry as BufferGeometry;
    if (!taken.has(shared)) {
      taken.add(shared);
      return;
    }
    const own = new BufferGeometry();
    own.setIndex(shared.index);
    for (const [name, attribute] of Object.entries(shared.attributes)) own.setAttribute(name, attribute);
    own.groups = shared.groups;
    own.boundingBox = shared.boundingBox;
    own.boundingSphere = shared.boundingSphere;
    child.geometry = own;
  });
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
    vertexShader:
      "varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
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
  return continuousHeight(interpolateCells(height, cell), cell);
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
