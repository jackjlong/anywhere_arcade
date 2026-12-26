import {
  type Mesh,
  type MeshStandardMaterial,
  PerspectiveCamera,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import type { CampusWorld } from "./campus.ts";

/** The quad seen once from the west-facing windows. All the panes sample
 * this shared, stationary view along the camera's reflected ray. */
export function quadView(renderer: WebGLRenderer, campus: CampusWorld) {
  const glass = campus.scene.getObjectByName("norlin-glass") as Mesh;
  const material = glass.material as MeshStandardMaterial;
  const target = new WebGLRenderTarget(768, 512);
  const probe = new PerspectiveCamera(106, 1.5, 0.3, 14500);
  probe.position.set(-36.7, campus.elevationAt(-37, -1) + 4.2, -1);
  probe.rotation.y = Math.PI / 2;
  const plain = material.onBeforeCompile;
  const mirrored: typeof plain = (shader) => {
    shader.uniforms.quadView = { value: target.texture };
    shader.fragmentShader =
      "uniform sampler2D quadView;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 uv = .5 + vec2(-ray.z/1.5,ray.y)/(2.654*max(.05,-ray.x));
        float edge = max(abs(uv.x-.5),abs(uv.y-.5));
        float strength = (.14+.2*pow(1.-abs(ray.x),2.))*(1.-smoothstep(.42,.5,edge));
        #include <opaque_fragment>
        // Over the painted sky that every window shares.
        gl_FragColor.rgb = mix(gl_FragColor.rgb, texture2D(quadView,uv).rgb, min(1., 1.7 * strength));
      `,
      );
  };
  /** The picture cannot sample itself, so the glass is plain until it is taken. */
  function reflect(on: boolean) {
    material.onBeforeCompile = on ? mirrored : plain;
    material.needsUpdate = true;
  }
  function capture() {
    renderer.setRenderTarget(target);
    renderer.render(campus.scene, probe);
    renderer.setRenderTarget(null);
    reflect(true);
  }
  return { glass, target, reflect, capture };
}
