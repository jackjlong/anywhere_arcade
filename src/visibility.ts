import {
  Box3,
  BufferAttribute,
  DynamicDrawUsage,
  Frustum,
  Matrix4,
  Sphere,
  Vector3,
  type Camera,
  type BufferGeometry,
  type InstancedMesh,
  type PlaneGeometry,
  type Object3D,
} from "three";
import { waterLevel } from "./varsitySite.ts";

/** A rectangle inset just inside a solid south wall. Only use the screen
 * when the eye is within its width and height. Then the cone beyond it
 * widens monotonically, so a test at the nearest face covers the whole box.
 * Windows and doors on this wall are opaque and backed by continuous stone. */
export function wallScreen(wall: Box3) {
  const eye = new Vector3();
  let active = false;
  return {
    update(position: Vector3) {
      eye.copy(position);
      active =
        eye.z > wall.max.z &&
        eye.x > wall.min.x &&
        eye.x < wall.max.x &&
        eye.y > wall.min.y &&
        eye.y < wall.max.y;
    },
    hides(x0: number, y0: number, x1: number, y1: number, z: number) {
      if (!active || z >= wall.min.z) return false;
      const scale = (eye.z - wall.min.z) / (eye.z - z);
      return (
        eye.x + (x0 - eye.x) * scale > wall.min.x &&
        eye.x + (x1 - eye.x) * scale < wall.max.x &&
        eye.y + (y0 - eye.y) * scale > wall.min.y &&
        eye.y + (y1 - eye.y) * scale < wall.max.y
      );
    },
  };
}

/** The horizontal mirror sees the same scene reflected across the water.
 * Use both frusta near the lake. The one-off library probe renders before
 * any culling. Offscreen casters can still shadow visible surfaces. */
export function cameraVolumes(wall?: Box3, westWalls: Box3[] = []) {
  // Rotate west-facing solids to the same (lateral, up, depth) coordinates as the UMC.
  const west = westWalls.map(({ min, max }) =>
    wallScreen(new Box3(new Vector3(min.z, min.y, -max.x), new Vector3(max.z, max.y, -min.x))),
  );
  const eye=new Vector3();
  const lateral = new Vector3();
  function behindLibrary(x: number, y0: number, z0: number, y1: number, z1: number) {
    for (const face of west) if (face.hides(z0, y0, z1, y1, -x)) return true;
    return false;
  }
  const screen = wall && wallScreen(wall);
  const direct = new Frustum(),
    reflection = new Frustum();
  const view = new Matrix4();
  const previous = new Matrix4();
  let initialized = false;
  let shadowRay: Vector3 | undefined;
  const mirror = new Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * waterLevel, 0);
  let lake = false;
  return {
    /** How far solid buildings and ground are drawn. Smaller parts pass a
     * shorter limit to `box`, and the mountains pass none. */
    reach: 720,
    update(camera: Camera, lightDirection?: Vector3) {
      shadowRay = lightDirection;
      camera.updateMatrixWorld();
      screen?.update(camera.position);
      const { x, y, z } = camera.position;
      eye.copy(camera.position);
      lateral.set(z, y, -x);
      for (const face of west) face.update(lateral);
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const changed = initialized && !previous.equals(view);
      previous.copy(view);
      initialized = true;
      direct.setFromProjectionMatrix(view);
      lake = (camera.position.x + 295) ** 2 + (camera.position.z + 115) ** 2 < 90 ** 2;
      if (lake) reflection.setFromProjectionMatrix(view.multiply(mirror));
      return changed;
    },
    castsIntoView(s: Sphere) {
      // Keep all casters for the lake mirror. Else sweep the bounding sphere
      // along the sunlight. Each plane limits when it can enter or leave the
      // view. One extra metre covers PCF sampling and the normal offset.
      if (lake || !shadowRay) return true;
      let enter = 0,
        exit = Infinity;
      for (const plane of direct.planes) {
        const distance = plane.distanceToPoint(s.center) + s.radius + 1;
        const rate = plane.normal.dot(shadowRay);
        if (rate > 0) enter = Math.max(enter, -distance / rate);
        else if (rate < 0) exit = Math.min(exit, -distance / rate);
        else if (distance < 0) return false;
        if (enter > exit) return false;
      }
      return true;
    },
    sphere(s: Sphere, limit?: number) {
      if (limit !== undefined && this.reach < Infinity && s.center.distanceTo(eye) - s.radius > limit) return false;
      if (lake && reflection.intersectsSphere(s)) return true;
      if (!direct.intersectsSphere(s)) return false;
      const { x, y, z } = s.center,
        r = s.radius;
      return (
        !screen?.hides(x - r, y - r, x + r, y + r, z + r) && !behindLibrary(x - r, y - r, z - r, y + r, z + r)
      );
    },
    box(b: Box3, limit?: number) {
      // An unlimited view, such as an aerial still, lifts every limit.
      if (this.reach < Infinity && b.distanceToPoint(eye) > (limit ?? this.reach)) return false;
      return (
        (lake && reflection.intersectsBox(b)) ||
        (direct.intersectsBox(b) &&
          !screen?.hides(b.min.x, b.min.y, b.max.x, b.max.y, b.max.z) &&
          !behindLibrary(b.min.x, b.min.y, b.min.z, b.max.y, b.max.z))
      );
    },
  };
}

export type Volumes = ReturnType<typeof cameraVolumes>;

/** Only rigid groups with a fixed world transform belong here. Keep
 * anything touching the directional light volume for its shadow pass. */
export function landmarkVisibility(landmarks: Object3D[], limit?: number) {
  const bounds = landmarks.map((object) => new Box3().setFromObject(object).expandByScalar(1));
  return (view: Volumes, shadow: Frustum) => {
    for (let i = 0; i < landmarks.length; i++) {
      landmarks[i].visible = view.box(bounds[i], limit) || shadow.intersectsBox(bounds[i]);
    }
  };
}

/** Send items `from` up to `to`. A hidden mesh uploads nothing, so also keep
 * whatever is still waiting from an earlier frame. */
function uploadSpan(attribute: BufferAttribute | null | undefined, from: number, to: number) {
  if (!attribute || to <= from) return;
  let start = from * attribute.itemSize,
    end = to * attribute.itemSize;
  for (const waiting of attribute.updateRanges) {
    start = Math.min(start, waiting.start);
    end = Math.max(end, waiting.start + waiting.count);
  }
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(start, end - start);
  attribute.needsUpdate = true;
}

/** Pack the visible subset into the front of the existing GPU buffer.
 * Swapping instead of deleting keeps all transforms available for shadows,
 * a turn in place, or the next mirror pass. Rebuild bounds only on a new
 * population, e.g. when the walker has covered another six metres. */
export function dynamicVisibility(mesh: InstancedMesh, padding = 0, limit?: number) {
  const bounds: Sphere[] = [];
  const transform = new Matrix4();
  const matrix = mesh.instanceMatrix;
  const range = mesh.geometry.getAttribute("treeRange") as BufferAttribute | undefined;
  matrix.setUsage(DynamicDrawUsage);
  mesh.geometry.computeBoundingSphere();
  let total = 0,
    visible = 0,
    casters = 0;
  // The instances changed since the last upload.
  let from = Infinity,
    to = 0;
  mesh.onBeforeShadow = () => {
    mesh.count = casters;
  };
  mesh.onAfterShadow = () => {
    mesh.count = visible;
  };
  function swap(attribute: BufferAttribute, i: number, j: number) {
    const { itemSize, array } = attribute;
    for (let a = i * itemSize, b = j * itemSize, k = 0; k < itemSize; k++, a++, b++) {
      const temp = array[a];
      array[a] = array[b];
      array[b] = temp;
    }
  }
  function partition(first: number, keep: (s: Sphere) => boolean) {
    let last = total - 1;
    while (first <= last) {
      if (keep(bounds[first])) {
        first++;
        continue;
      }
      if (!keep(bounds[last])) {
        last--;
        continue;
      }
      const temp = bounds[first];
      bounds[first] = bounds[last];
      bounds[last] = temp;
      swap(matrix, first, last);
      if (range) swap(range, first, last);
      if (mesh.instanceColor) swap(mesh.instanceColor, first, last);
      from = Math.min(from, first);
      to = Math.max(to, last + 1);
      first++;
      last--;
    }
    return first;
  }
  return {
    refresh() {
      total = visible = casters = mesh.count;
      from = 0;
      to = total;
      for (let i = 0; i < total; i++) {
        mesh.getMatrixAt(i, transform);
        const shape = (bounds[i] ??= new Sphere());
        shape.copy(mesh.geometry.boundingSphere!).applyMatrix4(transform);
        shape.radius += padding;
      }
    },
    cull(view: Volumes) {
      mesh.count = visible = partition(0, (s) => view.sphere(s, limit));
      casters = mesh.castShadow ? partition(visible, view.castsIntoView) : total;
      // Include culled instances so a turn can expose an already sorted
      // suffix without a swap. Capacity includes the entire campus.
      uploadSpan(matrix, from, to);
      uploadSpan(mesh.instanceColor, from, to);
      uploadSpan(range, from, to);
      from = Infinity;
      to = 0;
    },
  };
}

/** Retain the shared terrain grid for feet, grass and shading.
 * Only the index list changes, and only when a tile enters or leaves view. */
export function terrainVisibility(geometry: PlaneGeometry, limit?: number) {
  const { widthSegments: w, heightSegments: h } = geometry.parameters;
  const positions = geometry.getAttribute("position");
  const indices = geometry.getIndex()!;
  const tiles: { box: Box3; data: Uint32Array; active: boolean }[] = [];
  const corner = new Vector3();
  const size = 24;
  for (let z = 0; z < h; z += size) {
    for (let x = 0; x < w; x += size) {
      const box = new Box3();
      const width = Math.min(size, w - x),
        height = Math.min(size, h - z);
      const data = new Uint32Array(width * height * 6);
      for (let row = 0; row <= height; row++) {
        for (let col = 0; col <= width; col++) {
          box.expandByPoint(corner.fromBufferAttribute(positions, (z + row) * (w + 1) + x + col));
        }
        if (row === height) break;
        const start = ((z + row) * w + x) * 6;
        data.set(indices.array.subarray(start, start + width * 6), row * width * 6);
      }
      tiles.push({ box, data, active: true });
    }
  }
  return indexVisibility(geometry, tiles, limit);
}

/** Coordinates in each material batch are already in world space. Bound each
 * building once, including its towers, roof overhangs and projecting details.
 * The same draw must also retain off-camera buildings casting shadows. */
export function buildingVisibility(geometry: BufferGeometry, ends: number[], limit?: number) {
  const index = geometry.getIndex()!;
  const positions = geometry.getAttribute("position").array;
  const corner = new Vector3();
  const tiles = ends.map((end, i) => {
    const start = i === 0 ? 0 : ends[i - 1];
    const box = new Box3();
    for (let j = start; j < end; j++) box.expandByPoint(corner.fromArray(positions, 3 * index.array[j]));
    return { box, data: index.array.slice(start, end), active: true };
  });
  return indexVisibility(geometry, tiles, limit);
}

/** The GPU wraps the same 1 m squares around the eye. Retain the entire
 * strip at each wrap seam, where one batch can appear on both sides.
 * The caller supplies a bound on the height of the ground under the patch. */
export function grassVisibility(geometry: BufferGeometry, reach: number) {
  const side = reach * 2;
  const cells = Array.from({ length: side * side }, () => [] as number[]);
  const centers = geometry.getAttribute("center");
  for (let i = 0; i < centers.count; i++) {
    cells[Math.floor(centers.getY(i)) * side + Math.floor(centers.getX(i))].push(i);
  }
  const tiles = cells.map((ids) => ({ box: new Box3(), data: new Uint32Array(ids), active: true }));
  geometry.setIndex(cells.flat());
  const filter = indexVisibility(geometry, tiles);
  const wrap = (n: number, origin: number) => n - side * Math.floor((n - origin + reach) / side);
  return (view: Volumes, eye: Vector3, low: number, high: number) => {
    for (let i = 0; i < tiles.length; i++) {
      const x = wrap(i % side, eye.x),
        z = wrap(Math.floor(i / side), eye.z);
      const splitX = x + 1 >= eye.x + reach - 0.001;
      const splitZ = z + 1 >= eye.z + reach - 0.001;
      // Allow room for the blade tips and their maximum wind movement.
      const box = tiles[i].box;
      box.min.set(splitX ? eye.x - reach : x, low, splitZ ? eye.z - reach : z);
      box.max.set(splitX ? eye.x + reach : x + 1, high, splitZ ? eye.z + reach : z + 1);
      box.expandByScalar(0.12);
    }
    filter(view);
  };
}

function indexVisibility(
  geometry: BufferGeometry,
  tiles: { box: Box3; data: ArrayLike<number>; active: boolean }[],
  limit?: number,
) {
  const indices = geometry.getIndex()!;
  indices.setUsage(DynamicDrawUsage);
  // Where each tile sits in the packed index, or -1 when it is not there.
  const offsets = tiles.map(() => -1);
  return (view: Volumes, shadow?: Frustum) => {
    let changed = false;
    for (const tile of tiles) {
      const active = view.box(tile.box, limit) || !!shadow?.intersectsBox(tile.box);
      if (tile.active !== active) changed = true;
      tile.active = active;
    }
    if (!changed) return;
    let count = 0,
      from = Infinity,
      to = 0;
    for (const [i, { active, data }] of tiles.entries()) {
      const offset = active ? count : -1;
      if (active) count += data.length;
      if (active && offsets[i] !== offset) {
        indices.array.set(data, offset);
        from = Math.min(from, offset);
        to = count;
      }
      offsets[i] = offset;
    }
    geometry.setDrawRange(0, count);
    uploadSpan(indices, from, to);
  };
}

/** Static instances are usually built in spatial order, e.g. along a facade.
 * Cache short runs of transforms
 * and submit only those intersecting the view, water or light volume. */
export function instanceVisibility(mesh: InstancedMesh, span = 24, limit?: number) {
  mesh.updateWorldMatrix(true, false);
  let visible = mesh.count,
    total = mesh.count;
  // Light-only runs follow camera-visible ones in the same GPU buffer. The
  // shadow pass sees both sets. The color pass draws just the prefix.
  mesh.onBeforeShadow = () => {
    mesh.count = total;
  };
  mesh.onAfterShadow = () => {
    mesh.count = visible;
  };
  const allMatrices = mesh.instanceMatrix.array.slice();
  const allColors = mesh.instanceColor?.array.slice();
  let source = allMatrices;
  let colors = allColors;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.instanceColor?.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  // `offset` is where a run sits in the packed buffer, or -1 when it is not there.
  const runs: { box: Box3; start: number; end: number; active: number; offset: number }[] = [];
  const matrix = new Matrix4(),
    current = new Box3();
  mesh.geometry.computeBoundingBox();
  function bound(i: number) {
    matrix.fromArray(allMatrices, i * 16).premultiply(mesh.matrixWorld);
    return current.copy(mesh.geometry.boundingBox!).applyMatrix4(matrix);
  }
  function buildRuns(initialActive: number, boxOf: (i: number) => Box3) {
    runs.length = 0;
    for (let start = 0; start < mesh.count; start += span) {
      const box = new Box3();
      const end = Math.min(start + span, mesh.count);
      for (let i = start; i < end; i++) {
        box.union(boxOf(i));
      }
      runs.push({ box, start, end, active: initialActive, offset: -1 });
    }
  }
  buildRuns(1, bound);
  let bounds: Float64Array | undefined;
  /** Keep only these of the instances the mesh was built with, in rising order.
   * Their transforms are fixed, so each one's bounds are worked out once. */
  function select(picks: number[]) {
    const count = picks.length;
    if (!bounds) {
      bounds = new Float64Array((allMatrices.length / 16) * 6);
      for (let i = 0; i < bounds.length; i += 6) {
        const { min, max } = bound(i / 6);
        min.toArray(bounds, i);
        max.toArray(bounds, i + 3);
      }
      source = allMatrices.slice();
      colors = allColors?.slice();
    }
    for (let i = 0; i < count; ) {
      const start = i;
      do i++;
      while (picks[i] === picks[i - 1] + 1);
      const from = picks[start],
        to = picks[i - 1] + 1;
      source.set(allMatrices.subarray(from * 16, to * 16), start * 16);
      colors?.set(allColors!.subarray(from * 3, to * 3), start * 3);
    }
    mesh.instanceMatrix.array.set(source.subarray(0, count * 16));
    if (colors) mesh.instanceColor!.array.set(colors.subarray(0, count * 3));
    mesh.count = visible = total = count;
    mesh.visible = count > 0;
    const known = bounds;
    buildRuns(-1, (i) => {
      current.min.fromArray(known, picks[i] * 6);
      current.max.fromArray(known, picks[i] * 6 + 3);
      return current;
    });
  }
  const filter = (view: Volumes, shadow: Frustum) => {
    let changed = false;
    for (const run of runs) {
      const active = view.box(run.box, limit) ? 1 : mesh.castShadow && shadow.intersectsBox(run.box) ? 2 : 0;
      if (active !== run.active) changed = true;
      run.active = active;
      if (!active) run.offset = -1;
    }
    if (!changed) return;
    let count = 0,
      from = Infinity,
      to = 0;
    for (let pass = 1; pass <= 2; pass++) {
      for (const run of runs) {
        if (run.active !== pass) continue;
        const { start, end } = run;
        if (run.offset !== count) {
          mesh.instanceMatrix.array.set(source.subarray(start * 16, end * 16), count * 16);
          if (colors) mesh.instanceColor!.array.set(colors.subarray(start * 3, end * 3), count * 3);
          run.offset = count;
          from = Math.min(from, count);
          to = count + end - start;
        }
        count += end - start;
      }
      if (pass === 1) visible = count;
    }
    mesh.count = visible;
    total = count;
    mesh.visible = total > 0;
    uploadSpan(mesh.instanceMatrix, from, to);
    uploadSpan(mesh.instanceColor, from, to);
  };
  return Object.assign(filter, { select });
}
