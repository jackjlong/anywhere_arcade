import {
  BufferGeometry,
  MeshLambertMaterial,
  DoubleSide,
  Group,
  InstancedMesh,
  InstancedBufferAttribute,
  Matrix4,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Quaternion,
  RGBADepthPacking,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from "three"
import { breezeTime, breezeVertex } from "../../../../breeze.ts"
import type { TreeInstance } from "./types.ts"
import { treeGeometry } from "./treeGeometry.ts"
import { barkTexture, foliageTexture } from "./treeTextures.ts"

// Each frame the follow camera supplies the point between the shoulders
// and feet. Clear vegetation and passersby that would hide the student, leaving
// the light-space shadow material intact.
export const canopyFocus = { value: new Vector3() }
export function clearView(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.canopyFocus = canopyFocus
  shader.fragmentShader = "uniform vec3 canopyFocus;\n" + shader.fragmentShader.replace(
    "#include <clipping_planes_fragment>",
    `
    #include <clipping_planes_fragment>
    if (vViewPosition.z < 10.) {
      vec3 axis = (viewMatrix * vec4(canopyFocus, 1.)).xyz;
      float t = clamp(dot(-vViewPosition, axis) / max(.01,dot(axis,axis)), 0., 1.);
      float gap = length(vViewPosition + t * axis);
      float coverage = smoothstep(.89,1.49,gap);
      float noise = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
      if (coverage <= noise) discard;
    }
    `,
  )
}

// Leave a seven-metre safety margin for the six-metre population updates.
// Both halves of each tree use its root and the same screen-door pattern.
function treeView(shader: WebGLProgramParametersWithUniforms) {
  clearView(shader)
  shader.vertexShader = "uniform vec3 canopyFocus; attribute float treeRange; varying float treeCoverage;\n" +
    shader.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      float remainingRange = treeRange - distance(instanceMatrix[3].xz, canopyFocus.xz);
      treeCoverage = smoothstep(7., 25., remainingRange);`)
  shader.fragmentShader = "varying float treeCoverage;\n" + shader.fragmentShader.replace(
    "#include <clipping_planes_fragment>", `
      #include <clipping_planes_fragment>
      if (treeCoverage < 1. && treeCoverage <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))))) discard;`,
  )
}

const BARK = ["#806754", "#75655a", "#8a7667", "#6c594d"]
const BROAD = ["#5f7f3e", "#7b9246", "#567b43", "#6b8a46", "#80903f", "#4c713c"]
const quadTrees = { west: -205, east: -35, halfWidth: 33 }
const QUAD = ["#6d8a44", "#5e7f42", "#587b45", "#718c42", "#628042", "#527540"]
const NEEDLE = ["#3f644a", "#4a6d53", "#657562", "#456142"]

export interface CanopyTier {
  mesh: InstancedMesh
  accepts: (tree: TreeInstance) => boolean
  place: (tree: TreeInstance, matrix: Matrix4, groundY: number) => void
  tint: (tree: TreeInstance) => string
}

export interface LandscapeBuildOptions {
  trees: TreeInstance[]
}

function mix(n: number): number {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function pick(palette: string[], x: number, z: number, salt: number): string {
  const n = Math.imul(Math.round(x * 2) | 0, 0x9e3779b1) ^ Math.imul(Math.round(z * 2) | 0, 0x85ebca6b) ^ salt
  const h = mix(n)
  return palette[Math.floor(h * palette.length)]
}

function sway(x: number, z: number, salt: number): number {
  const n = Math.imul(Math.round(x * 4) | 0, 0x9e3779b1) ^ Math.imul(Math.round(z * 4) | 0, 0x85ebca6b) ^ salt
  return mix(n) - 0.5
}

/** Use identical motion for the foliage and its cutout shadow. Each
 * instance has orthogonal axes, so two projections undo yaw and scale. */
function bendFoliage(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.breezeTime = breezeTime
  shader.vertexShader = breezeVertex + shader.vertexShader.replace(
    "#include <begin_vertex>",
    `
    #include <begin_vertex>
    #ifdef USE_INSTANCING
      #ifdef USE_MAP
        // Only broadleaf maps have a second spray. Apply the same atlas
        // coordinates to the visible leaf and its alpha-tested shadow.
        float split = mapTransform[0][0];
        vec2 root = instanceMatrix[3].xz;
        if (split < 1. && root.x >= ${quadTrees.west}. && root.x <= ${quadTrees.east}. && abs(root.y) <= ${quadTrees.halfWidth}.) {
          vMapUv.x = split + uv.x * (1. - split);
        }
      #endif
      if (uv.y > 0. && breezeTime > 0.) {
        vec2 locationXZ = (instanceMatrix * vec4(position, 1.)).xz;
        vec2 gust = campusBreeze(locationXZ);
        vec2 axisX = instanceMatrix[0].xz;
        vec2 axisZ = instanceMatrix[2].xz;
        float flex = uv.y * (.042 + .077 * smoothstep(1., 10., position.y));
        transformed.x += flex * dot(gust, axisX) / dot(axisX, axisX);
        transformed.z += flex * dot(gust, axisZ) / dot(axisZ, axisZ);
        transformed.y -= flex * .21 * dot(gust, gust);
      }
    #endif
    `,
  )
}

/**
 * Instanced trunks and branching crowns.
 * Batches are allocated for every tree and left empty. src/campus.ts compacts
 * them to the trees within about 190 m of the walker.
 */
export function createMainCampusLandscape(options: LandscapeBuildOptions): Group {
  const group = new Group()
  group.name = "main-campus-landscape"
  const pos = new Vector3()
  const quat = new Quaternion()
  const scale = new Vector3()
  const up = new Vector3(0, 1, 0)
  const bark = barkTexture()
  const barkMaterial = new MeshStandardMaterial({
    vertexColors: true, roughness: 0.96, map: bark, bumpMap: bark, bumpScale: 0.018,
  })

  barkMaterial.onBeforeCompile = treeView
  const tiers: CanopyTier[] = []
  for (const form of ["broadleaf", "conifer"] as const) {
    const pine = form === "conifer"
    const foliage = new MeshLambertMaterial({
      map: foliageTexture(pine), side: DoubleSide, vertexColors: true,
      alphaTest: pine ? 0.4 : 0.48,
    })
    const leafDepth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
    leafDepth.onBeforeCompile = bendFoliage
    // Both sides use the same outward-facing crown normals. A small diffuse
    // bounce keeps the shaded undersides readable without a second light pass.
    foliage.onBeforeCompile = (shader) => {
      bendFoliage(shader)
      treeView(shader)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal *= faceDirection;",
      ).replace(
        "#include <opaque_fragment>",
        "outgoingLight += diffuseColor.rgb * 0.14;\n#include <opaque_fragment>",
      ).replace(
        "#include <map_fragment>",
        // Paint leaves as masses. Keep the cutout, soften each leaf's value.
        `
        vec4 leaf = texture2D(map, vMapUv);
        float value = dot(leaf.rgb, vec3(.333));
        diffuseColor *= vec4(vec3(mix(.86, value * 1.8, .6)), leaf.a);
        `,
      )
    }
    const variants = pine ? 1 : 2
    for (let variant = 0; variant < variants; variant++) {
      const accepts = (tree: TreeInstance) => tree.form === form &&
        (pine || (sway(tree.x, tree.z, 19) >= 0 ? 1 : 0) === variant)
      const capacity = options.trees.filter(accepts).length
      if (!capacity) continue

      const place = (tree: TreeInstance, matrix: Matrix4, groundY: number) => {
        const width = tree.crown / (pine ? 1.75 : 2.25)
        pos.set(tree.x, groundY, tree.z)
        scale.set(width, tree.height / 10, width * (1 + sway(tree.x, tree.z, 31) * 0.34))
        quat.setFromAxisAngle(up, sway(tree.x, tree.z, 73) * Math.PI * 2)
        matrix.compose(pos, quat, scale)
      }

      const near = treeGeometry(pine, true, variant + 4)
      const far = treeGeometry(pine, false, variant + 4)
      for (const part of ["wood", "leaves"] as const) {
        const material = part === "wood" ? barkMaterial : foliage
        const palette = part === "wood" ? BARK : pine ? NEEDLE : BROAD
        const tint = ({ x, z }: TreeInstance) => {
          const quad = palette === BROAD && x >= quadTrees.west && x <= quadTrees.east && Math.abs(z) <= quadTrees.halfWidth
          return pick(quad ? QUAD : palette, x, z, part === "wood" ? 19 : 53)
        }
        const batch = (geometry: BufferGeometry, distant: boolean) => {
          geometry.setAttribute("treeRange", new InstancedBufferAttribute(new Float32Array(capacity), 1))
          const mesh = new InstancedMesh(geometry, material, capacity)
          // The shader depends on having tints, so an empty batch needs them too.
          mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
          mesh.name = `main-campus-${form}-${part}-${variant}${distant ? "-far" : ""}`
          mesh.count = 0
          mesh.castShadow = !distant
          if (part === "leaves" && !distant) mesh.customDepthMaterial = leafDepth
          mesh.receiveShadow = true
          mesh.frustumCulled = false
          group.add(mesh)
          return mesh
        }
        const mesh = batch(near[part], false)
        mesh.userData.far = batch(far[part], true)
        tiers.push({ mesh, accepts, place, tint })
      }
    }
  }

  group.userData = { tiers }
  return group
}
