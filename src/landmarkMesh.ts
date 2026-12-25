import { Color, InstancedMesh, Matrix4, Mesh, type BufferGeometry, type Group, type Material } from "three";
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

export type Tinted = { transform: Matrix4; color: number };

/** Draw a queue of scaled, tinted copies of one shape as one instanced mesh. */
export function tintedMesh(geometry: BufferGeometry, material: Material, queue: Tinted[], name = "", cast = true) {
  const mesh = new InstancedMesh(geometry, material, queue.length);
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  const tint = new Color();
  queue.forEach(({ transform, color }, i) => {
    mesh.setMatrixAt(i, transform);
    mesh.setColorAt(i, tint.setHex(color));
  });
  return mesh;
}

/** Queue copies by centre and size. `tilt` turns about Z before `yaw`. */
export function tintedBatch(
  parent: Group,
  geometry: BufferGeometry,
  material: Material,
  name: string,
  cast = true,
) {
  const queue: Tinted[] = [];
  return {
    put(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0, tilt = 0) {
      const transform = new Matrix4().makeRotationY(yaw);
      if (tilt) transform.multiply(new Matrix4().makeRotationZ(tilt));
      transform.multiply(new Matrix4().makeScale(w, h, d)).setPosition(x, y, z);
      queue.push({ transform, color });
    },
    finish() {
      parent.add(tintedMesh(geometry, material, queue, name, cast));
    },
  };
}
