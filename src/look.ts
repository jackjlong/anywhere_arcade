import {
  CanvasTexture,
  Color,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  ShaderChunk,
  Vector3,
  type BufferAttribute,
  type Material,
  type Object3D,
} from "three";

/**
 * One look for the whole campus: painterly Boulder, late afternoon.
 *
 * Every shared color, light and distance lives here. Builders may still mix
 * their own tints, but `applyLook` pulls each one toward its palette family
 * before the first frame. See docs/STYLE.md for the rules behind the numbers.
 */
export const palette = {
  sandstone: 0xb28d75,
  brick: 0x8e4232,
  limestone: 0xd8ceb8,
  concrete: 0xbba18a,
  tile: 0xa46351,
  bark: 0x86684f,
  path: 0xc9c0ae,
  asphalt: 0x5e6468,
  grass: 0x68813c,
  dryGrass: 0x8ca46d,
  leaf: 0x4e7037,
  pine: 0x3b5847,
  shade: 0x5c6c93,
  gold: 0xcfb87c,
  /** The darkest value in the world. Frames, doors and iron, never black. */
  ink: 0x2e3138,
  glass: 0x43566c,
  water: 0x3f8a94,
} as const;

export const sky = {
  zenith: 0x3b7ec4,
  middle: 0x7fb4e3,
  /** Shared by the lowest sky and by the haze, so distance ends in the sky. */
  horizon: 0xcbdaec,
  glow: 0xffe2b8,
  cloud: 0xfff5e6,
  cloudShade: 0xb3bfdc,
} as const;

export const light = {
  sun: 0xffeed3,
  sunIntensity: 3,
  /** Open shade is skylight: blue-violet above, warm bounce from below. */
  skyFill: 0xb7c8e6,
  groundFill: 0xcdb89c,
  fillIntensity: 1.3,
  exposure: 1,
  environment: 0.16,
} as const;

/** Low in the west-southwest, the same for the light, the sky and the water. */
export const sunOffset = new Vector3(-120, 70, 53);

export const air = {
  /** Haze per metre. */
  density: 1 / 4200,
  /** Haze separates layers and never erases them. */
  most: 0.86,
} as const;

/** Share of a surface's color replaced by haze at a distance in metres. */
export const hazeAt = (metres: number, density: number = air.density) =>
  air.most * (1 - Math.exp(-metres * density));

/** How far each kind of thing is drawn, in metres. Mountains have no limit. */
export const reach = (mobile: boolean) => ({
  massing: mobile ? 1700 : 3000,
  windows: mobile ? 520 : 900,
  detail: mobile ? 240 : 420,
});

const linear = new Color();
/** A palette color as a linear GLSL constant. */
export function glsl(hex: number) {
  linear.setHex(hex);
  return `vec3(${linear.r.toFixed(4)},${linear.g.toFixed(4)},${linear.b.toFixed(4)})`;
}

const sunward = sunOffset.clone().normalize();
const vec3 = (v: Vector3) => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;

/** The painted sky without clouds, in linear light. The haze and the window
 * reflections call the same function, so all three always agree. */
export const skyGlsl = /* glsl */ `
  vec3 paintedSky(vec3 ray) {
    float up = max(ray.y, 0.);
    float sun = max(0., dot(ray, ${vec3(sunward)}));
    vec3 tone = mix(${glsl(sky.horizon)}, ${glsl(sky.middle)}, smoothstep(0., .24, up));
    tone = mix(tone, ${glsl(sky.zenith)}, smoothstep(.16, .82, up));
    float glow = pow(sun, 5.) * .34 + pow(sun, 28.) * .4;
    return mix(tone, ${glsl(sky.glow)}, min(.82, glow));
  }
  vec3 hazeTone(vec3 ray) {
    return paintedSky(normalize(vec3(ray.x, 0., ray.z)));
  }
`;

const noise = /* glsl */ `
  float lookHash(vec3 p) {
    return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  }
  float lookNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(
      mix(mix(lookHash(i), lookHash(i + vec3(1,0,0)), f.x), mix(lookHash(i + vec3(0,1,0)), lookHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(lookHash(i + vec3(0,0,1)), lookHash(i + vec3(1,0,1)), f.x), mix(lookHash(i + vec3(0,1,1)), lookHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
`;

let installed = false;
/**
 * Change the shader parts that every built-in material includes. This runs
 * once, before anything compiles, so no builder has to opt in.
 */
export function installLook() {
  if (installed) return;
  installed = true;
  const edit = (chunk: keyof typeof ShaderChunk, from: string, to: string) => {
    if (!ShaderChunk[chunk].includes(from)) throw new Error("Three.js changed the shader part " + chunk);
    ShaderChunk[chunk] = ShaderChunk[chunk].replace(from, to);
  };

  // Wrap grazing sunlight while keeping adjacent sunlit planes distinct and
  // face-away surfaces cleanly separated in sky/ground bounce.
  const facing = "float dotNL = saturate( dot( geometryNormal, directLight.direction ) );";
  const twoTone = /* glsl */ `
    float facing = dot( geometryNormal, directLight.direction );
    float dotNL = .44 * smoothstep( -.02, .24, facing ) + .56 * saturate( facing );
  `;
  edit("lights_physical_pars_fragment", facing, twoTone);
  edit("lights_lambert_pars_fragment", facing, twoTone);

  // Bright colors roll off without changing hue, and dark ones stay soft.
  edit(
    "tonemapping_pars_fragment",
    "vec3 CustomToneMapping( vec3 color ) { return color; }",
    `vec3 CustomToneMapping( vec3 color ) {
      color *= toneMappingExposure;
      float peak = max(color.r, max(color.g, color.b));
      if (peak > .72) {
        float rolled = 1. - .0784 / (peak - .44);
        color = mix(color * rolled / peak, vec3(rolled), 1. - 1. / (.22 * (peak - rolled) + 1.));
      }
      // Lift the deepest tones toward the shade color, never to black.
      float value = dot(color, vec3(.213,.715,.072));
      return color + ${glsl(palette.shade)} * .07 * (1. - smoothstep(0., .12, value));
    }`,
  );

  // Aerial perspective. The ray to the surface also gives its world position.
  ShaderChunk.fog_pars_vertex = `
    #ifdef USE_FOG
      varying vec3 vFogRay;
    #endif
  `;
  ShaderChunk.fog_vertex = `
    #ifdef USE_FOG
      vFogRay = mvPosition.xyz * mat3(viewMatrix);
    #endif
  `;
  ShaderChunk.fog_pars_fragment = `
    #ifdef USE_FOG
      uniform vec3 fogColor;
      uniform float fogDensity;
      varying vec3 vFogRay;
      ${skyGlsl}
      ${noise}
    #endif
  `;
  ShaderChunk.fog_fragment = `
    #ifdef USE_FOG
      float haze = ${air.most.toFixed(3)} * (1. - exp(-fogDensity * length(vFogRay)));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(hazeTone(vFogRay), 1.)).rgb, haze);
    #endif
  `;

  // Stone and tile keep their coursing at any distance, easing gently far
  // away while preserving sandstone buff vs red terracotta roof separation.
  edit(
    "map_fragment",
    "diffuseColor *= sampledDiffuseColor;",
    `
    #if defined( LOOK_FINISH ) && defined( USE_FOG )
      float closeUp = 1. - smoothstep(60., 320., length(vFogRay));
      float far = 1. - closeUp;
      vec3 flatTone = textureLod(map, vMapUv, 12.).rgb;
      float luma = dot(flatTone, vec3(.213, .715, .072));
      float redCast = clamp((flatTone.r - flatTone.g) / max(luma, .05), 0., 2.);
      flatTone *= mix(1.0, 1.07, far * smoothstep(.9, .4, redCast));
      flatTone = mix(flatTone, vec3(flatTone.r * 1.06, flatTone.g * .94, flatTone.b * .92), far * smoothstep(.85, 1.45, redCast) * .35);
      sampledDiffuseColor.rgb = mix(flatTone, sampledDiffuseColor.rgb, mix(.6, 1., closeUp));
      vec3 brushAt = vFogRay + cameraPosition;
      float brush = lookNoise(brushAt * vec3(.21, .34, .21)) * .6 + lookNoise(brushAt * vec3(.8, 1.7, .8)) * .4 - .5;
      sampledDiffuseColor.rgb *= 1. + brush * vec3(.16, .17, .15);
    #endif
    diffuseColor *= sampledDiffuseColor;
    `,
  );
  // Glass is a simple mirror of the painted sky. Neighboring panes tilt a
  // little differently, and a dim interior keeps them reading as openings.
  edit(
    "opaque_fragment",
    "gl_FragColor = vec4( outgoingLight, diffuseColor.a );",
    `
    #if defined( LOOK_GLASS ) && defined( USE_FOG )
    {
      vec3 ray = normalize(vFogRay);
      vec3 paneNormal = inverseTransformDirection(normal, viewMatrix);
      vec3 seat = floor((vFogRay + cameraPosition - paneNormal * .2) * vec3(.58, .37, .58));
      float pane = lookHash(seat);
      vec3 bounce = reflect(ray, paneNormal);
      bounce.y = abs(bounce.y) * .8 + .06 + .16 * pane;
      float edgeOn = pow(1. - min(1., abs(dot(ray, paneNormal))), 3.);
      vec3 mirror = mix(${glsl(palette.glass)} * .42, paintedSky(normalize(bounce)) * .74, min(.86, .14 + .2 * pane + .6 * edgeOn));
      #ifdef USE_MAP
        float sash = smoothstep(.16, .3, dot(sampledDiffuseColor.rgb, vec3(.333)));
        outgoingLight = mix(outgoingLight, mirror, sash);
      #else
        outgoingLight = mirror + reflectedLight.directSpecular * .25;
      #endif
    }
    #endif
    gl_FragColor = vec4( outgoingLight, diffuseColor.a );
    `,
  );
}

const flag = (material: Material, name: string) => {
  material.defines = { ...material.defines, [name]: "" };
  material.needsUpdate = true;
};

/** Window glass for any builder. Clones keep the finish. */
export function glassMaterial(parameters: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}) {
  const material = new MeshStandardMaterial({ color: palette.glass, roughness: 0.2, ...parameters });
  flag(material, "LOOK_GLASS");
  return material;
}

/** The multiplier that turns a finish painted as `from` into `to`. */
export function tint(to: number, from: number = palette.sandstone) {
  const target = new Color(to),
    base = new Color(from);
  return target.setRGB(target.r / base.r, target.g / base.g, target.b / base.b);
}

/**
 * Center a painted finish on a palette color and set how much its pieces
 * vary. Photographs give the pattern. The palette gives the color.
 */
export function settle(ctx: CanvasRenderingContext2D, hex: number, contrast: number) {
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  // One channel at a time. Alpha is left alone.
  for (let c = 0; c < 3; c++) {
    let mean = 0;
    for (let i = c; i < data.length; i += 4) mean += data[i];
    mean /= data.length / 4;
    const target = (hex >> (16 - 8 * c)) & 255;
    for (let i = c; i < data.length; i += 4) data[i] = target + (data[i] - mean) * contrast;
  }
  ctx.putImageData(image, 0, 0);
}

type Lab = [number, number, number];
function toLab({ r, g, b }: Color): Lab {
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b);
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.0259 * l + 0.7828 * m - 0.8087 * s,
  ];
}
function fromLab([L, a, b]: Lab, target: Color) {
  const l = (L + 0.3963 * a + 0.2158 * b) ** 3;
  const m = (L - 0.1056 * a - 0.0639 * b) ** 3;
  const s = (L - 0.0895 * a - 1.2915 * b) ** 3;
  const clip = (v: number) => Math.max(0, Math.min(1, v));
  return target.setRGB(
    clip(4.0767 * l - 3.3077 * m + 0.231 * s),
    clip(-1.2684 * l + 2.6098 * m - 0.3413 * s),
    clip(-0.0042 * l - 0.7034 * m + 1.7076 * s),
  );
}
const families = [
  palette.sandstone,
  palette.brick,
  palette.limestone,
  palette.concrete,
  palette.tile,
  palette.bark,
  palette.path,
  palette.asphalt,
  palette.grass,
  palette.dryGrass,
  palette.leaf,
  palette.pine,
  palette.gold,
  palette.ink,
  palette.glass,
].map((hex) => toLab(new Color(hex)));
const limestoneFamily = families[2];
const darkest = toLab(new Color(palette.ink))[0];

/** Pull a builder's own tint toward the nearest palette family in place.
 * Lightness mostly survives, while limestone trim gets a slight lift for
 * legibility across longer sightlines. */
export function harmonize(color: Color) {
  const own = toLab(color);
  let near = families[0],
    best = Infinity;
  for (const family of families) {
    const d = (own[0] - family[0]) ** 2 + 5 * ((own[1] - family[1]) ** 2 + (own[2] - family[2]) ** 2);
    if (d < best) {
      best = d;
      near = family;
    }
  }
  let L = own[0];
  // Ease anything darker than ink up to it instead of clipping.
  if (L < darkest + 0.03) L = darkest + 0.03 * Math.exp((L - darkest - 0.03) / 0.12);
  // Keep limestone trim readable against sunlit sandstone at distance.
  else if (near === limestoneFamily && L > 0.72 && L < 0.91) L += (0.91 - L) * 0.16;
  return fromLab([L, own[1] + (near[1] - own[1]) * 0.18, own[2] + (near[2] - own[2]) * 0.18], color);
}

function harmonizeAttribute(attribute: BufferAttribute) {
  const color = new Color();
  const seen = new Map<number, [number, number, number]>();
  const last = new Color();
  let next: [number, number, number] | undefined;
  for (let i = 0; i < attribute.count; i++) {
    color.fromBufferAttribute(attribute, i);
    // Corners of a face share one color, and getHex is slow.
    if (!next || !color.equals(last)) {
      last.copy(color);
      const key = color.getHex();
      next = seen.get(key);
      if (!next) {
        harmonize(color);
        seen.set(key, (next = [color.r, color.g, color.b]));
      }
    }
    attribute.setXYZ(i, next[0], next[1], next[2]);
  }
  attribute.needsUpdate = true;
}

/**
 * Bring everything a builder produced into the shared look. Repeating
 * textures are finishes and get the distance treatment. One-off textures are
 * signs, whose printed colors stay as drawn.
 */
export function applyLook(...roots: Object3D[]) {
  const materials = new Set<Material>();
  const attributes = new Set<object>();
  for (const root of roots)
    root.traverse((object) => {
      if (!(object instanceof Mesh) || Array.isArray(object.material)) return;
      const material = object.material as Material;
      if (!(material instanceof MeshStandardMaterial || material instanceof MeshLambertMaterial)) return;
      const glass = material.defines && "LOOK_GLASS" in material.defines;
      if (!materials.has(material)) {
        materials.add(material);
        if (material.map) {
          if (!glass && material.map instanceof CanvasTexture && material.map.wrapS === RepeatWrapping) {
            flag(material, "LOOK_FINISH");
            material.bumpScale *= 0.8;
          }
        } else if (!glass) harmonize(material.color);
      }
      // Tints over a texture or over glass are multipliers, not colors.
      if (material.map || glass) return;
      const instanced = object instanceof InstancedMesh ? object.instanceColor : null;
      const painted = material.vertexColors ? object.geometry.getAttribute("color") : null;
      for (const attribute of [instanced, painted]) {
        if (!attribute || attributes.has(attribute)) continue;
        attributes.add(attribute);
        harmonizeAttribute(attribute as BufferAttribute);
      }
    });
}
