import { InstancedMesh, Matrix4, Mesh, type BufferGeometry, type Group, type Material } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** The shared sash faces into the building because core bays use an inward
 * axis. Standalone landmarks place panes with yaw along the outward normal,
 * so turn the sash around and stand it just proud of its solid surround. */
export function outwardSash(sash: BufferGeometry, proud = 0.1) {
  return sash.clone().rotateY(Math.PI).translate(0, 0, proud);
}

/** Bake a landmark's fixed parts into one mesh per material. Trim, rails and
 * steps are authored as separate boxes, which otherwise cost a draw each. */
export function mergeStatic(group: Group) {
  group.updateMatrixWorld(true);
  const toGroup = new Matrix4().copy(group.matrixWorld).invert();
  const batches = new Map<string, { source: Mesh; parts: BufferGeometry[]; meshes: Mesh[] }>();
  group.traverse((child) => {
    if (!(child instanceof Mesh) || child instanceof InstancedMesh) return;
    if (child.children.length || Array.isArray(child.material) || child.renderOrder) return;
    const matrix = new Matrix4().multiplyMatrices(toGroup, child.matrixWorld);
    // A mirrored part would need its winding reversed. Leave it alone.
    if (matrix.determinant() < 0) return;
    const geometry: BufferGeometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geometry.applyMatrix4(matrix);
    geometry.clearGroups();
    const layout = Object.keys(geometry.attributes).sort().join();
    const key = [(child.material as Material).uuid, child.castShadow, child.receiveShadow, layout].join("|");
    const batch = batches.get(key) ?? { source: child as Mesh, parts: [] as BufferGeometry[], meshes: [] as Mesh[] };
    batch.parts.push(geometry);
    batch.meshes.push(child);
    batches.set(key, batch);
  });
  for (const { source, parts, meshes } of batches.values()) {
    if (meshes.length < 2) continue;
    const mesh = new Mesh(mergeGeometries(parts), source.material);
    mesh.name = source.name || group.name + "-parts";
    mesh.castShadow = source.castShadow;
    mesh.receiveShadow = source.receiveShadow;
    for (const part of meshes) part.removeFromParent();
    group.add(mesh);
  }
  return group;
}
