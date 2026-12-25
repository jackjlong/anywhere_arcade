import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from "three"
import { instanceVisibility } from "../../../../visibility.ts"
import { canopyFocus } from "./createLandscape.ts"
import type { TreeInstance } from "./types.ts"

const BROAD_FAR = ["#5f7f3e", "#4c713c", "#7b9246", "#6b8a46", "#80903f"]
const PINE_FAR = ["#3f644a", "#4a6d53", "#657562", "#456142"]

function hash(x: number, z: number, salt: number): number {
  let n = (Math.imul(Math.round(x * 4) | 0, 0x9e3779b1) ^ Math.imul(Math.round(z * 4) | 0, 0x85ebca6b) ^ salt) | 0
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

/** 18-tri sculpted two-tier conifer spire. */
function coniferCrownGeometry(): BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  const n = new Vector3()
  const push = (x: number, y: number, z: number) => {
    positions.push(x, y, z)
    n.set(x, y * 0.45 + 0.4, z).normalize()
    normals.push(n.x, n.y, n.z)
  }
  const sides = 6
  for (let i = 0; i < sides; i++) {
    const a = (i * Math.PI * 2) / sides
    const r = 0.94 + 0.14 * Math.sin(i * 2.3 + 0.4)
    const y = -0.94 + 0.08 * Math.cos(i * 1.9)
    push(Math.cos(a) * r, y, Math.sin(a) * r)
  }
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.35) * Math.PI * 2) / sides
    const r = 0.62 + 0.09 * Math.cos(i * 2.1 + 0.7)
    const y = -0.06 + 0.08 * Math.sin(i * 2.7)
    push(Math.cos(a) * r, y, Math.sin(a) * r)
  }
  push(0.05, 1.05, -0.04)
  const apex = sides * 2
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides
    const b0 = i,
      b1 = next
    const m0 = sides + i,
      m1 = sides + next
    indices.push(b0, m0, b1, b1, m0, m1)
    indices.push(m0, apex, m1)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3))
  geometry.setIndex(indices)
  return geometry
}

/** 28-tri asymmetric three-lobe broadleaf crown. */
function broadleafCrownGeometry(): BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  const out = new Vector3()
  const overall = new Vector3()

  function addLobe(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, sides: number, twist: number) {
    const start = positions.length / 3
    const push = (x: number, y: number, z: number) => {
      positions.push(x, y, z)
      out.set(x - cx, y - cy, z - cz).normalize()
      overall.set(x, y + 0.18, z).normalize()
      out.multiplyScalar(0.55).addScaledVector(overall, 0.45).normalize()
      normals.push(out.x, out.y, out.z)
    }
    for (let i = 0; i < sides; i++) {
      const a = twist + (i * Math.PI * 2) / sides
      const wobble = 1 + 0.1 * Math.sin(i * 2.4 + twist)
      push(cx + Math.cos(a) * rx * wobble, cy + 0.08 * Math.cos(i * 1.7), cz + Math.sin(a) * rz * wobble)
    }
    const top = start + sides
    const bot = top + 1
    push(cx + rx * 0.06, cy + ry, cz - rz * 0.05)
    push(cx, cy - ry * 0.72, cz)
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides
      indices.push(start + i, top, start + next)
      indices.push(start + next, bot, start + i)
    }
  }

  addLobe(-0.04, 0.16, 0.04, 0.84, 0.76, 0.8, 6, 0.2)
  addLobe(0.46, -0.18, 0.34, 0.64, 0.56, 0.6, 4, 0.65)
  addLobe(-0.44, -0.06, -0.36, 0.62, 0.58, 0.64, 4, 1.15)

  const geometry = new BufferGeometry()
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3))
  geometry.setIndex(indices)
  return geometry
}

/**
 * Every tree beyond the detailed range, as a sculpted low-poly crown.
 * `compact(x, z)` excludes near trees inside `TREE_RADIUS_M` on the CPU so
 * near trees are never submitted twice to the GPU, keeping only the narrow
 * screen-door crossfade ring at the handoff distance. Crowns fade out again
 * just inside `limit`, so none is left standing past the drawn ground.
 */
export function farCanopy(
  trees: TreeInstance[],
  elevationAt: (x: number, z: number) => number,
  range: (tree: TreeInstance) => number,
  limit: number,
) {
  const group = new Group()
  group.name = "far-canopy"
  const maxRange = Math.min(limit, 1100)
  const edge = (maxRange - 7).toFixed(1)
  // Neighbors share a Morton-ordered 64 m cell so 16-tree runs stay compact.
  const morton = (x: number, z: number) => {
    let gx = Math.max(0, Math.floor((x + 4096) / 64))
    let gz = Math.max(0, Math.floor((z + 4096) / 64))
    let code = 0
    for (let bit = 0; bit < 10; bit++) {
      code |= ((gx & 1) << (bit * 2)) | ((gz & 1) << (bit * 2 + 1))
      gx >>= 1
      gz >>= 1
    }
    return code
  }
  const sorted = [...trees].sort((a, b) => morton(a.x, a.z) - morton(b.x, b.z) || a.x - b.x)
  const kinds = [...new Set(trees.map(range))].flatMap((leaves) => [
    { leaves, pine: false },
    { leaves, pine: true },
  ])

  const batches: Array<{
    mesh: InstancedMesh
    members: TreeInstance[]
    leaves: number
    matrices: Float32Array
    colors: Float32Array
    filter: ReturnType<typeof instanceVisibility>
  }> = []

  for (const { leaves, pine } of kinds) {
    const members = sorted.filter(
      (tree) => range(tree) === leaves && tree.form === (pine ? "conifer" : "broadleaf"),
    )
    if (!members.length) continue
    const crown = pine ? coniferCrownGeometry() : broadleafCrownGeometry()
    const material = new MeshLambertMaterial()
    material.onBeforeCompile = (shader) => {
      shader.uniforms.canopyFocus = canopyFocus
      shader.vertexShader =
        "uniform vec3 canopyFocus; varying float arrival;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float away = distance(instanceMatrix[3].xz, canopyFocus.xz);
          arrival = 1. - smoothstep(7., 25., ${leaves.toFixed(1)} - away);
          arrival *= 1. - smoothstep(${edge} - 60., ${edge}, away);`,
        )
      shader.fragmentShader =
        "varying float arrival;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          if (arrival < 1. && 1. - arrival > fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))))) discard;`,
        )
    }
    material.customProgramCacheKey = () => "far-canopy-" + leaves + "-" + edge
    const mesh = new InstancedMesh(crown, material, members.length)
    mesh.name = pine ? "far-conifers" : "far-broadleaf"
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.frustumCulled = false

    const matrices = new Float32Array(members.length * 16)
    const colors = new Float32Array(members.length * 3)
    const matrix = new Matrix4(),
      turn = new Quaternion(),
      up = new Vector3(0, 1, 0),
      at = new Vector3(),
      scale = new Vector3(),
      color = new Color()
    const swatches = pine ? PINE_FAR : BROAD_FAR

    members.forEach((tree, i) => {
      const half = tree.height * (pine ? 0.47 : 0.36)
      at.set(tree.x, elevationAt(tree.x, tree.z) + tree.height - half, tree.z)
      scale.set(tree.crown * (pine ? 1.45 : 0.96), half, tree.crown * (pine ? 1.45 : 0.96))
      turn.setFromAxisAngle(up, hash(tree.x, tree.z, 17) * Math.PI * 2)
      matrix.compose(at, turn, scale)
      matrix.toArray(matrices, i * 16)
      mesh.setMatrixAt(i, matrix)

      const hex = swatches[Math.floor(hash(tree.x, tree.z, 53) * swatches.length)]
      const value = 0.88 + 0.22 * hash(tree.x, tree.z, 91)
      color.set(hex).multiplyScalar(value)
      colors[i * 3] = color.r
      colors[i * 3 + 1] = color.g
      colors[i * 3 + 2] = color.b
      mesh.setColorAt(i, color)
    })

    group.add(mesh)
    const filter = instanceVisibility(mesh, 16, maxRange)
    batches.push({ mesh, members, leaves, matrices, colors, filter })
  }

  let lastX = NaN,
    lastZ = NaN
  const compact = (x: number, z: number) => {
    if ((x - lastX) ** 2 + (z - lastZ) ** 2 < 1) return
    lastX = x
    lastZ = z
    for (const { mesh, members, leaves, matrices, colors, filter } of batches) {
      // The crossfade starts 25 m inside the range. Allow seven more, because
      // the walker covers six between updates.
      const minR2 = Math.max(0, leaves - 32) ** 2
      const dstMatrix = mesh.instanceMatrix.array as Float32Array
      const dstColor = mesh.instanceColor!.array as Float32Array
      let count = 0
      for (let i = 0; i < members.length; i++) {
        const tree = members[i]
        const dx = tree.x - x
        const dz = tree.z - z
        const d2 = dx * dx + dz * dz
        if (d2 < minR2 || d2 > maxRange * maxRange) continue
        dstMatrix.set(matrices.subarray(i * 16, i * 16 + 16), count * 16)
        dstColor.set(colors.subarray(i * 3, i * 3 + 3), count * 3)
        count++
      }
      mesh.count = count
      filter.refresh()
    }
  }

  return { group, filters: batches.map((b) => b.filter), compact }
}
