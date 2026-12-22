import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  MathUtils,
  Matrix3,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Vector3,
  WebGLCubeRenderTarget,
  type Material,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from "three";

// Keep the bright part of the western sky aligned with the shadow camera.
export const sunOffset = new Vector3(-120, 70, 53);

// Cover the west lawn, its paths and the portico. Feather the light over
// the surrounding walks so the sun doesn't change when the camera orbits.
export function norlinLight(x: number, z: number) {
  const end = MathUtils.smoothstep(Math.abs(x + 116), 91, 132);
  const side = MathUtils.smoothstep(Math.abs(z + 1), 32, 72);
  return (1 - end) * (1 - side);
}

type Blend = { value: number };

// Use the same single sky cube as Three's equirectangular background.
// Draw at the far plane after opaque geometry, shading only exposed sky.
function addSky(scene: Scene, renderer: WebGLRenderer, panorama: Texture, blend: Blend) {
  // Each ray hits just one face. No depth attachment is needed for the conversion.
  const cube = new WebGLCubeRenderTarget(panorama.image.height, { depthBuffer: false });
  cube.fromEquirectangularTexture(renderer, panorama);
  panorama.dispose();
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      clouds: { value: cube.texture },
      rotation: { value: new Matrix3().setFromMatrix4(new Matrix4().makeRotationY(-2.04)) },
      afternoon: blend,
      sunDirection: { value: sunOffset.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 direction;
      void main() {
        direction = position;
        vec3 ray = mat3(viewMatrix) * direction;
        gl_Position = (projectionMatrix * vec4(ray, 1.)).xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform samplerCube clouds;
      uniform mat3 rotation;
      uniform vec3 sunDirection;
      uniform float afternoon;
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        vec3 cloud = textureCube(clouds, rotation * direction).rgb * .94;
        float height = max(ray.y, 0.);
        vec3 blue = mix(vec3(.102,.325,.583), vec3(.042,.15,.382), smoothstep(.16,.8,height));
        vec3 sky = mix(vec3(1.,.777,.55), blue, 1. - exp(-height * 10.5));
        sky = mix(sky, vec3(1.,.937,.819), .16 * smoothstep(.34,.87,cloud.r));
        // Broad aureole above the Front Range, aligned with the directional light.
        float sun = max(0., dot(ray, sunDirection));
        float glow = pow(sun, 24.);
        sky = mix(sky, vec3(1.,.80,.46), .5 * glow) + vec3(.49,.38,.22) * glow * glow * glow;
        gl_FragColor = vec4(mix(cloud, sky, afternoon), 1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const box = new BoxGeometry();
  box.deleteAttribute("normal");
  box.deleteAttribute("uv");
  const sky = new Mesh(box, material);
  sky.name = "Campus sky";
  sky.frustumCulled = false;
  sky.renderOrder = 1000;
  scene.add(sky);
}

// Grade the display image in each existing material. Keep linear reflection
// passes untouched, and preserve shader variants for foliage, paths and glass.
function gradeScene(scene: Scene, blend: Blend) {
  const seen = new Set<Material>();
  function grade(material: Material) {
    if (!material.toneMapped || seen.has(material)) return;
    seen.add(material);
    const key = material.customProgramCacheKey();
    const prepare = material.onBeforeCompile;
    material.customProgramCacheKey = () => key + ":daylight";
    material.onBeforeCompile = function (shader, renderer) {
      prepare.call(this, shader, renderer);
      shader.uniforms.afternoon = blend;
      shader.fragmentShader = "uniform float afternoon;\n" + shader.fragmentShader.replace(
        "#include <tonemapping_fragment>",
        /* glsl */ `
          #include <tonemapping_fragment>
          #ifdef TONE_MAPPING
            vec3 rgb = gl_FragColor.rgb;
            float light = dot(rgb, vec3(.213,.715,.072));
            vec3 shadow = vec3(.012,.021,.04) * (1. - smoothstep(.0,.29,light));
            vec3 sunlit = rgb * (1. - rgb) * vec3(.155,.082,-.035);
            gl_FragColor.rgb += afternoon * (shadow + sunlit);
          #endif
        `,
      );
    };
  }
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    if (Array.isArray(object.material)) object.material.forEach(grade);
    else grade(object.material);
  });
}

export function campusDaylight(scene: Scene, renderer: WebGLRenderer, panorama: Texture, sun: DirectionalLight) {
  const fog = new FogExp2(0xc0d3ea, 0.00335);
  scene.fog = fog;
  const hemi = new HemisphereLight(0xc7dfff, 0xb99572, 0.54);
  const fill = new DirectionalLight(0xc9d7ea, 0.22);
  fill.position.set(90, 50, -40);
  scene.add(hemi, fill);
  const blend = { value: 0 };
  const exposure = renderer.toneMappingExposure;
  const intensity = sun.intensity;
  const transitions = [
    [sun.color, 0xffdcaa],
    [hemi.color, 0xb6d9ff],
    [hemi.groundColor, 0xf0c69d],
    [fill.color, 0x9acaff],
    [fog.color, 0xe8dacd],
  ] as const;
  const colors = transitions.map(([target, hex]) => ({ target, from: target.clone(), to: new Color(hex) }));
  return {
    prepareSky: () => addSky(scene, renderer, panorama, blend),
    update(x: number, z: number) {
      const t = norlinLight(x, z);
      if (blend.value === t) return;
      blend.value = t;
      for (const { target, from, to } of colors) target.lerpColors(from, to, t);
      sun.intensity = intensity + 0.29 * t;
      hemi.intensity = 0.54 + 0.38 * t;
      fill.intensity = 0.22 + 0.26 * t;
      fog.density = 0.00335 + 0.00056 * t;
      renderer.toneMappingExposure = exposure + 0.08 * t;
    },
    // The library reflection installs its glass shader during the first draw.
    installGrade: () => gradeScene(scene, blend),
  };
}
