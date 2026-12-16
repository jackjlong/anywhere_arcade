import * as THREE from "three";
import { buildUmcFarrand, type MaterialName } from "./geometry.ts";

/** Representative albedos for the mapped materials, not calibrated swatches. */
const COLOR: Record<MaterialName, number> = {
  sandstone: 0xc6b09a,
  "sandstone-course": 0xa88b72,
  "roof-tile": 0x8e3b32,
  glass: 0xb7d4de,
  door: 0x24383d,
  grass: 0x3e6b34,
  "grass-stripe": 0x4d7d3f,
  asphalt: 0x3e4246,
  concrete: 0xc8c2b8,
  trunk: 0x6a4a32,
  canopy: 0x2f5a32,
  metal: 0x2c3134,
};

const ROUGHNESS: Record<MaterialName, number> = {
  sandstone: 0.92,
  "sandstone-course": 0.88,
  "roof-tile": 0.78,
  glass: 0.08,
  door: 0.35,
  grass: 0.95,
  "grass-stripe": 0.95,
  asphalt: 0.96,
  concrete: 0.9,
  trunk: 0.9,
  canopy: 0.85,
  metal: 0.45,
};

/**
 * Draws the University Memorial Center and Farrand Field in the shared frame.
 * Footprints, roads, trees, and racks come from OpenStreetMap. The window grid
 * is laid on those walls; it does not change the plan.
 */
export function createUmcFarrand(): THREE.Group {
  const built = buildUmcFarrand();
  const root = new THREE.Group();
  root.name = "umc-farrand";

  for (const mesh of built.meshes) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
    geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    const material = new THREE.MeshStandardMaterial({
      color: COLOR[mesh.material],
      roughness: ROUGHNESS[mesh.material],
      metalness: mesh.material === "metal" ? 0.4 : 0,
    });
    const object = new THREE.Mesh(geometry, material);
    object.name = mesh.name;
    object.castShadow = mesh.material === "sandstone" || mesh.material === "sandstone-course" || mesh.material === "roof-tile";
    object.receiveShadow = true;
    root.add(object);
  }

  for (const item of built.instances) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(item.positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(item.normals, 3));
    geometry.setIndex(new THREE.BufferAttribute(item.indices, 1));
    const material = new THREE.MeshStandardMaterial({
      color: COLOR[item.material],
      roughness: ROUGHNESS[item.material],
      metalness: item.material === "glass" || item.material === "metal" ? 0.25 : 0,
      transparent: item.material === "glass",
      opacity: item.material === "glass" ? 0.62 : 1,
    });
    const count = item.matrices.length / 16;
    const object = new THREE.InstancedMesh(geometry, material, count);
    object.name = item.name;
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      matrix.fromArray(item.matrices, i * 16);
      object.setMatrixAt(i, matrix);
    }
    object.castShadow = item.material === "trunk" || item.material === "canopy";
    object.receiveShadow = true;
    root.add(object);
  }

  root.userData.stats = built.stats;
  return root;
}
