import {
  BackSide,
  type Camera,
  DoubleSide,
  FrontSide,
  InstancedMesh,
  Mesh,
  MeshDepthMaterial,
  type MeshStandardMaterial,
  RGBADepthPacking,
  Scene,
  type WebGLRenderer,
} from "three";
import type { quadView } from "./reflections.ts";

const shadowFace = { [FrontSide]: BackSide, [BackSide]: FrontSide, [DoubleSide]: DoubleSide };

/** One stand-in for each kind of caster, because `compile` skips the shadow
 * pass. The choices follow getDepthMaterial in three's WebGLShadowMap. Nothing
 * here is drawn or disposed: disposing would delete the programs. */
function shadowCasters(scene: Scene) {
  const casters = new Scene();
  const seen = new Set<string>();
  scene.traverse((object) => {
    if (!(object instanceof Mesh) || !object.castShadow) return;
    const { map, alphaTest, shadowSide, side: face } = object.material as MeshStandardMaterial;
    const side = shadowSide ?? shadowFace[face];
    const custom = object.customDepthMaterial;
    const copies = object instanceof InstancedMesh;
    const tints = copies ? object.instanceColor : null;
    const key = [custom?.uuid, copies, !!tints, side, !!map, alphaTest > 0].join();
    if (seen.has(key)) return;
    seen.add(key);
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side, map, alphaTest });
    if (custom) depth.onBeforeCompile = custom.onBeforeCompile;
    if (copies) {
      const caster = new InstancedMesh(object.geometry, depth, 1);
      caster.instanceColor = tints;
      casters.add(caster);
    } else casters.add(new Mesh(object.geometry, depth));
  });
  return casters;
}

/**
 * Start every shader program at once, before anything is drawn. Three waits
 * for each program at its first draw, so the driver would otherwise build
 * them one after another. Returns whether all of them have finished.
 *
 * The fog, lights, sky and instance colors must exist by now, because they
 * choose the programs. Each material needs one program for the screen and one
 * for the library and lake reflections, which draw to a texture.
 */
export function linkPrograms(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  view: ReturnType<typeof quadView>,
) {
  renderer.setRenderTarget(view.target);
  // The shadow pass has the campus lights but no fog.
  const { fog } = scene;
  scene.fog = null;
  renderer.compile(shadowCasters(scene), camera, scene);
  scene.fog = fog;
  renderer.compile(scene, camera);
  // The lake sees the library glass after its picture is taken.
  view.reflect(true);
  renderer.compile(view.glass, camera, scene);
  renderer.setRenderTarget(null);
  renderer.compile(scene, camera);
  view.reflect(false);
  // Without KHR_parallel_shader_compile this is true at once and the first
  // draw waits instead. A failed link still reports at its first draw.
  const programs = renderer.info.programs as unknown as { isReady(): boolean }[];
  return () => programs.every((program) => program.isReady());
}
