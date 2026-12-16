/**
 * Main campus walks, quads, and roads.
 * Geometry is real OSM, in local meters. This module only builds ground meshes.
 */

export {
  ORIGIN_LAT,
  ORIGIN_LON,
  METERS_PER_DEGREE_LAT,
  METERS_PER_DEGREE_LON,
  project,
  fromCoordinate,
} from "./coordinates.ts";
export type { LocalPoint } from "./coordinates.ts";

export { materialForSurface, QUAD_GRASS } from "./materials.ts";
export type { SurfaceMaterial } from "./materials.ts";

export { buildRibbon, lineFeatureMesh, triangulateRing, horizontalArea, lineLength } from "./mesh.ts";

export type {
  RoadClass,
  GreenKind,
  LineProps,
  PlazaProps,
  GreenProps,
  GeoFeature,
  GeoCollection,
  Landmark,
  RibbonMesh,
} from "./types.ts";

import { fromCoordinate } from "./coordinates.ts";
import { materialForSurface } from "./materials.ts";
import { lineFeatureMesh, triangulateRing } from "./mesh.ts";
import type { GeoCollection, GeoFeature, GreenProps, LineProps, PlazaProps, RibbonMesh } from "./types.ts";

export interface GroundBuffers {
  roads: RibbonMesh[];
  plazas: RibbonMesh[];
  greens: RibbonMesh[];
}

/** A few centimeters of draw order so walks read above lawns. GeoJSON elevation is unchanged. */
const DRAW_BIAS_M: Record<string, number> = {
  arterial: 0.012,
  street: 0.012,
  cycle: 0.03,
  path: 0.045,
};

/** Turn processed GeoJSON into ribbon and polygon meshes. No buildings. */
export function buildGroundMeshes(input: {
  roads: GeoCollection<LineProps>;
  plazas?: GeoCollection<PlazaProps>;
  greens?: GeoCollection<GreenProps>;
}): GroundBuffers {
  const roads: RibbonMesh[] = [];
  for (const feature of input.roads.features) {
    const mesh = lineFeatureMesh(feature, DRAW_BIAS_M[feature.properties.class] ?? 0.02);
    if (mesh) roads.push(mesh);
  }
  const plazas: RibbonMesh[] = [];
  for (const feature of input.plazas?.features ?? []) {
    const mesh = polygonMesh(feature as GeoFeature<{ osm_id: string; surface: string; name?: string; class?: "path" }>, "path", 0.03);
    if (mesh) plazas.push(mesh);
  }
  const greens: RibbonMesh[] = [];
  for (const feature of input.greens?.features ?? []) {
    const mesh = polygonMesh(feature, feature.properties.kind, 0);
    if (mesh) greens.push(mesh);
  }
  return { roads, plazas, greens };
}

function polygonMesh(
  feature: GeoFeature<{ osm_id: string; surface: string; name?: string; kind?: string; class?: string }>,
  roadClass: string,
  yBias = 0,
): RibbonMesh | null {
  const rings = feature.geometry.coordinates as number[][][];
  const outer = rings[0].map((position) => {
    const point = fromCoordinate(position);
    point.y += yBias;
    return point;
  });
  const mesh = triangulateRing(outer);
  if (!mesh) return null;
  return {
    osmId: feature.properties.osm_id,
    name: feature.properties.name,
    class: roadClass === "path" ? "path" : "path",
    surface: feature.properties.surface,
    widthM: 0,
    positions: mesh.positions,
    normals: mesh.normals,
    indices: mesh.indices,
  };
}

export interface ThreeLike {
  Group: new () => ThreeGroup;
  BufferGeometry: new () => ThreeGeometry;
  BufferAttribute: new (array: ArrayLike<number>, itemSize: number) => unknown;
  Mesh: new (geometry: unknown, material: unknown) => ThreeObject;
  MeshStandardMaterial: new (params: Record<string, unknown>) => unknown;
}

interface ThreeObject {
  name: string;
  userData: Record<string, unknown>;
}
interface ThreeGroup extends ThreeObject {
  add: (child: ThreeObject) => void;
}
interface ThreeGeometry {
  setAttribute: (name: string, attribute: unknown) => void;
  setIndex: (attribute: unknown) => void;
}

/**
 * Group of standard meshes for a Three.js scene.
 * Pass the three module in; this file does not import it.
 * Grounds only: roads, walks, plazas, named quads.
 */
export function buildGroundGroup(
  THREE: ThreeLike,
  buffers: GroundBuffers,
): ThreeGroup {
  const group = new THREE.Group();
  group.name = "main-campus-grounds";
  const add = (mesh: RibbonMesh, bucket: string) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
    geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    const materialDesc = materialForSurface(mesh.surface, bucket === "greens" ? "lawn" : mesh.class);
    const material = new THREE.MeshStandardMaterial({
      color: materialDesc.color,
      roughness: materialDesc.roughness,
      metalness: materialDesc.metalness,
      polygonOffset: bucket === "greens",
      polygonOffsetFactor: bucket === "greens" ? 1 : 0,
      polygonOffsetUnits: bucket === "greens" ? 1 : 0,
    });
    const object = new THREE.Mesh(geometry, material);
    object.name = mesh.name || mesh.osmId;
    object.userData = { osmId: mesh.osmId, class: mesh.class, surface: mesh.surface, bucket };
    group.add(object);
  };
  for (const mesh of buffers.roads) add(mesh, "roads");
  for (const mesh of buffers.plazas) add(mesh, "plazas");
  for (const mesh of buffers.greens) add(mesh, "greens");
  return group;
}
