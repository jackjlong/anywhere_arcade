import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BoxGeometry,
  Box3,
  Mesh,
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  Frustum,
  Group,
  InstancedMesh,
  InstancedBufferAttribute,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Sphere,
  Vector3,
} from "three";
import {
  cameraVolumes,
  buildingVisibility,
  landmarkVisibility,
  terrainVisibility,
  grassVisibility,
  dynamicVisibility,
  instanceVisibility,
} from "./visibility.ts";
import { lawnBlades } from "./terrain.ts";
import { waterLevel } from "./varsitySite.ts";
import { createUmc, umcScreen } from "./umc.ts";
import { withBlankCanvas } from "./testWorld.ts";

function setup() {
  const view = cameraVolumes();
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 96);
  for (let i = 0; i < 96; i++) {
    mesh.setMatrixAt(i, new Matrix4().makeTranslation(0, 0, i < 48 ? 10 : -10));
    mesh.setColorAt(i, new Color(i < 48 ? 0xff0000 : 0x0000ff));
  }
  return { view, camera, mesh };
}

test("turning swaps tree geometry with its color and retains shadow casters", () => {
  const { view, camera, mesh } = setup();
  const ranges = new InstancedBufferAttribute(
    Float32Array.from({ length: 96 }, (_, i) => (i < 48 ? 190 : 340)),
    1,
  );
  mesh.geometry.setAttribute("treeRange", ranges);
  const batch = dynamicVisibility(mesh);
  batch.refresh();
  const tint = new Color();
  for (let i = 0; i < 10; i++) {
    camera.rotation.y = (i % 2) * Math.PI;
    view.update(camera);
    batch.cull(view);
    assert.equal(mesh.count, 48);
    for (let j = 0; j < mesh.count; j++) {
      mesh.getColorAt(j, tint);
      assert.equal(ranges.getX(j), i % 2 ? 190 : 340);
      assert.equal(tint.getHex(), i % 2 ? 0xff0000 : 0x0000ff);
      assert.equal(mesh.instanceMatrix.array[16 * j + 14], i % 2 ? 10 : -10);
    }
    Reflect.apply(mesh.onBeforeShadow, mesh, []);
    assert.equal(mesh.count, 96);
    Reflect.apply(mesh.onAfterShadow, mesh, []);
    assert.equal(mesh.count, 48);
  }
});

test("a shadow ray can enter the view from outside, including the filter margin", () => {
  const { camera, view } = setup();
  camera.fov = 90;
  camera.updateProjectionMatrix();
  view.update(camera, new Vector3(1, 0, 0));
  const tree = new Sphere(new Vector3(-30, 0, -10), 1);
  assert(!view.sphere(tree));
  assert(view.castsIntoView(tree));
  tree.center.x = 30;
  assert(!view.castsIntoView(tree));
  tree.center.set(-30, 11.8, -10);
  assert(view.castsIntoView(tree));
  tree.center.y = 20;
  assert(!view.castsIntoView(tree));
  // Moving toward the camera, the ray leaves the near plane before it
  // could cross the right edge, even with the padded sphere.
  view.update(camera, new Vector3(-1, 0, 1));
  tree.center.set(30, 0, -10);
  assert(!view.castsIntoView(tree));
});

test("a turn restores culled casters, and only populated instance data is uploaded", () => {
  const { camera, view, mesh } = setup();
  mesh.castShadow = true;
  mesh.count = 3;
  const ranges = new InstancedBufferAttribute(new Float32Array(96), 1);
  mesh.geometry.setAttribute("treeRange", ranges);
  [30, -30, 0].forEach((x, i) => {
    mesh.setMatrixAt(i, new Matrix4().makeTranslation(x, 0, -10));
    ranges.setX(i, x + 100);
    mesh.setColorAt(i, new Color(x + 100));
  });
  const batch = dynamicVisibility(mesh);
  batch.refresh();
  const ray = new Vector3(1, 0, 0);
  view.update(camera, ray);
  assert(!view.update(camera, ray));
  batch.cull(view);
  assert.equal(mesh.count, 1);
  Reflect.apply(mesh.onBeforeShadow, mesh, []);
  assert.equal(mesh.count, 2);
  assert.equal(mesh.instanceMatrix.array[28], -30);
  Reflect.apply(mesh.onAfterShadow, mesh, []);
  assert.equal(mesh.count, 1);
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor!, ranges]) {
    assert.deepEqual(attr.updateRanges, [{ start: 0, count: 3 * attr.itemSize }]);
  }

  camera.rotation.y = -Math.PI / 2;
  assert(view.update(camera, ray));
  batch.cull(view);
  assert.equal(mesh.count, 1);
  assert.equal(mesh.instanceMatrix.array[12], 30);
  assert.equal(ranges.getX(0), 130);
  const tint = new Color();
  mesh.getColorAt(0, tint);
  assert.equal(tint.getHex(), 130);
  camera.aspect = 2;
  camera.updateProjectionMatrix();
  assert(view.update(camera, ray));

  // The lake's reflected receivers may see shadows outside the direct view.
  camera.position.set(-295, waterLevel + 4, -115);
  assert(view.update(camera, ray));
  batch.cull(view);
  Reflect.apply(mesh.onBeforeShadow, mesh, []);
  assert.equal(mesh.count, 3);
});

test("lake preserves geometry visible only to the mirror", () => {
  const { view, camera } = setup();
  camera.position.set(-295, waterLevel + 4, -115);
  camera.rotation.x = -Math.PI / 4;
  const crown = new Sphere(new Vector3(-295, waterLevel + 11, -130), 1);
  view.update(camera);
  assert(view.sphere(crown));
  camera.position.x = 0;
  crown.center.x = 0;
  view.update(camera);
  assert(!view.sphere(crown));
});

test("window runs return after a half-turn and include light-only casters", () => {
  const { view, camera, mesh } = setup();
  const cull = instanceVisibility(mesh);
  view.update(camera);
  const light = new Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  cull(view, light);
  assert.equal(mesh.count, 48);
  camera.rotation.y = Math.PI;
  view.update(camera);
  cull(view, light);
  assert.equal(mesh.count, 48);
  assert.equal(mesh.instanceMatrix.array[14], 10);
  mesh.castShadow = true;
  cull(view, light);
  assert.equal(mesh.count, 48);
  Reflect.apply(mesh.onBeforeShadow, mesh, []);
  assert.equal(mesh.count, 96);
  Reflect.apply(mesh.onAfterShadow, mesh, []);
  assert.equal(mesh.count, 48);
});

test("terrain culling restores all indices without shifting the height grid", () => {
  const { view, camera } = setup();
  const grid = new PlaneGeometry(96, 96, 32, 32).rotateX(-Math.PI / 2);
  const expected = Array.from(grid.index!.array).sort((a, b) => a - b);
  const positions = grid.attributes.position.array.slice();
  const cull = terrainVisibility(grid);
  camera.position.y = 5;
  camera.rotation.x = Math.PI / 2;
  view.update(camera);
  cull(view);
  assert.equal(grid.drawRange.count, 0);
  camera.position.y = 90;
  camera.rotation.x = -Math.PI / 2;
  camera.fov = 90;
  camera.updateProjectionMatrix();
  view.update(camera);
  cull(view);
  assert.equal(grid.drawRange.count, expected.length);
  assert.deepEqual(
    Array.from(grid.index!.array).sort((a, b) => a - b),
    expected,
  );
  assert.deepEqual(grid.attributes.position.array, positions);
});

test("the UMC wall hides only objects entirely behind the opaque facade", () => {
  const camera = new PerspectiveCamera(105, 2, 0.1, 600);
  const { min, max } = umcScreen;
  const view = cameraVolumes(umcScreen);
  camera.position.set(-57, 7, 278);
  view.update(camera);
  const behind = new Box3(new Vector3(-74, 2, 142), new Vector3(-43, 15, 178));
  assert(!view.box(behind));
  assert(!view.sphere(new Sphere(new Vector3(-57, 6, 136), 8)));
  // Preserve the terrace, the roof line and a window run straddling a corner.
  assert(view.box(new Box3(new Vector3(-60, 3, 236), new Vector3(-53, 11, 242))));
  assert(view.sphere(new Sphere(new Vector3(-57, 35, 215), 5)));
  assert(view.box(new Box3(new Vector3(-48, 2, 198), new Vector3(12, 14, 211))));
  assert(view.box(new Box3(new Vector3(-110, 2, 198), new Vector3(-60, 14, 211))));
  assert(view.box(new Box3(new Vector3(-60, -30, 198), new Vector3(-53, 5, 211))));
  // Low enough that only the check on the eye itself keeps it in view.
  const low = new Box3(behind.min, new Vector3(-43, 10, 178));
  for (const [x, y, z] of [
    [min.x - 0.3, 7, 274],
    [max.x + 0.3, 7, 263],
    [-57, max.y + 1, 267],
    [-57, 7, min.z],
  ]) {
    camera.position.set(x, y, z);
    view.update(camera);
    assert(view.box(low));
  }
});

test("the UMC screen is covered by drawn walls from every place that switches it on", (t) => {
  // Three.js warns about each box masonryKit already split into faces.
  t.mock.method(console, "warn", () => {});
  const { min, max } = umcScreen;
  const core = new Group();
  for (const name of ["sandstone-walls", "terracotta-roofs", "limestone-trim"]) {
    const source = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    source.name = name;
    core.add(source);
  }
  const { group, screen } = withBlankCanvas(() => createUmc(core, () => 0));
  assert.equal(screen, umcScreen);
  group.updateMatrixWorld(true);
  const ray = new Raycaster();
  for (const z of [241, 340])
    for (const eyeX of [min.x + 0.1, max.x - 0.1])
      for (const eyeY of [1.7, 14.9])
        for (let i = 0; i <= 6; i++)
          for (let j = 0; j <= 3; j++) {
            const eye = new Vector3(eyeX, eyeY, z);
            const at = new Vector3(min.x + ((max.x - min.x) * i) / 6, min.y + ((max.y - min.y) * j) / 3, min.z);
            ray.set(eye, at.clone().sub(eye).normalize());
            const hit = ray.intersectObject(group).some((h) => h.point.z > max.z);
            assert(hit, "see-through at " + JSON.stringify({ eye, at }));
          }
});

test("rigid landmarks behind walls still cast local shadows and return on exit", () => {
  const { camera } = setup();
  const stone = new Mesh(new BoxGeometry(4, 5, 4), new MeshBasicMaterial());
  stone.position.z = -36;
  const view = cameraVolumes(new Box3(new Vector3(-6, -6, -5), new Vector3(6, 6, -4)));
  const cull = landmarkVisibility([stone]);
  const shadow = new Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  const away = new Frustum().setFromProjectionMatrix(new Matrix4().makeTranslation(500, 0, 0));
  view.update(camera);
  cull(view, away);
  assert(!stone.visible);
  cull(view, shadow);
  assert(stone.visible);
  cull(view, away);
  camera.position.z = -6;
  view.update(camera);
  cull(view, away);
  assert(stone.visible);
});

test("stone batches restore original indices and retain buildings seen only by the sun", () => {
  const { view, camera } = setup();
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute([-1, 0, 8, 1, 0, 8, 0, 1, 8, -1, 0, -8, 1, 0, -8, 0, 1, -8], 3),
  );
  g.setIndex([0, 1, 2, 3, 4, 5]);
  const cull = buildingVisibility(g, [3, 6]);
  const light = new Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  const active = () => Array.from(g.index!.array.slice(0, g.drawRange.count));
  view.update(camera);
  cull(view);
  assert.deepEqual(active(), [3, 4, 5]);
  camera.rotation.y = Math.PI;
  view.update(camera);
  cull(view);
  assert.deepEqual(active(), [0, 1, 2]);
  cull(view, light);
  assert.deepEqual(active(), [0, 1, 2, 3, 4, 5]);
});

test("the library hides an eastern object only when its entire projection is behind stone", () => {
  const wall = new Box3(new Vector3(-26.4, -2, -51), new Vector3(-26.2, 12, 48));
  const view = cameraVolumes(undefined, [wall]);
  const camera = new PerspectiveCamera(95, 1.6, 0.1, 1500);
  camera.position.set(-104, 4, -1);
  camera.rotation.y = -Math.PI / 2;
  const lab = new Box3(new Vector3(65, 1, -21), new Vector3(96, 16, 20));
  view.update(camera);
  assert(!view.box(lab));
  assert(!view.sphere(new Sphere(new Vector3(70, 7, 1), 5)));
  assert(view.box(new Box3(new Vector3(-28, 2, 2), new Vector3(-25, 8, 4))));
  assert(view.box(new Box3(new Vector3(10, 0, 39), new Vector3(24, 9, 81))));
  assert(view.box(new Box3(new Vector3(70, 1, -1), new Vector3(81, 30, 4))));
  for (const [x, y, z] of [
    [-25, 5, -1],
    [-95, 14, -1],
    [-80, 4, 52],
  ]) {
    camera.position.set(x, y, z);
    view.update(camera);
    assert(view.box(lab));
  }
});

test("instance batches cull in world coordinates and restore tint and light-only runs after a turn", () => {
  const { mesh, camera, view } = setup();
  mesh.position.z = 18;
  const filter = instanceVisibility(mesh, 16);
  const light = new Frustum().setFromProjectionMatrix(camera.projectionMatrix);
  view.update(camera);
  filter(view, light);
  assert(!mesh.visible);
  camera.rotation.y = Math.PI;
  view.update(camera);
  filter(view, light);
  assert(mesh.visible);
  assert.equal(mesh.count, 96);
  const tint = new Color();
  mesh.getColorAt(48, tint);
  assert.equal(tint.getHex(), 0x0000ff);
  mesh.getColorAt(0, tint);
  assert.equal(tint.getHex(), 0xff0000);
});

test("wrapped grass retains every blade in view across grid seams, slopes and turns", () => {
  const geometry = new BufferGeometry();
  const centers = [];
  for (let i = 0; i < 196; i++)
    for (const t of [0.001, 0.5, 0.999]) {
      for (let j = 0; j < 3; j++) centers.push((i % 14) + t, Math.floor(i / 14) + 1 - t);
    }
  geometry.setAttribute("center", new Float32BufferAttribute(centers, 2));
  const cull = grassVisibility(geometry, 7);
  const view = cameraVolumes();
  const camera = new PerspectiveCamera(62, 1.6, 0.1, 600);
  const wrap = (v: number, c: number) => v - 14 * Math.floor((v - c + 7) / 14);
  let saved = false;
  for (const origin of [-100.75, -70.002, -1, 0, 0.001, 287.707, 490.9999]) {
    for (const angle of [0, 0.9, Math.PI, -1.88]) {
      camera.position.set(origin, 2.1, origin / 2);
      camera.rotation.set(-0.32, angle, 0, "YXZ");
      view.update(camera);
      cull(view, camera.position, -0.5, 0.5);
      const selected = new Set(geometry.index!.array.slice(0, geometry.drawRange.count));
      if (selected.size < centers.length / 4) saved = true;
      for (let i = 0; i < centers.length / 2; i += 3) {
        const pos = new Vector3(
          wrap(centers[i * 2], origin),
          Math.sin(i) * 0.5,
          wrap(centers[i * 2 + 1], origin / 2),
        );
        if (view.sphere(new Sphere(pos, 0.08)))
          assert(selected.has(i) && selected.has(i + 1) && selected.has(i + 2));
      }
    }
  }
  assert(saved);
});

test("mobile turf retains three tapered blades per root with packed, unclipped colors", () => {
  const plane = new Mesh(new PlaneGeometry(6, 6, 2, 2), new MeshStandardMaterial());
  const { geometry } = lawnBlades(plane, true).mesh;
  const color = geometry.getAttribute("color");
  const center = geometry.getAttribute("center");
  const position = geometry.getAttribute("position");
  assert.equal(position.count, 9000 * 9);
  assert.equal(color.count, position.count);
  assert(color.normalized && color.array instanceof Uint8Array);
  assert.equal(color.array.byteLength, position.count * 3);
  for (let i = 0; i < position.count; i += 3) {
    const root = i - (i % 9);
    assert.equal(center.getX(i), center.getX(root));
    assert.equal(center.getY(i), center.getY(root));
    assert(position.getY(i) < 0 && position.getY(i + 2) > 0);
    const green = color.getY(i + 2) * 0.5;
    assert(green > color.getY(i) * 0.5 && green >= 0.23 && green <= 0.46);
  }
});
