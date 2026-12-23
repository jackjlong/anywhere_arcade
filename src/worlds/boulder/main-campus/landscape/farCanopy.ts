import {
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from "three"
import { palette } from "../../../../look.ts"
import { instanceVisibility } from "../../../../visibility.ts"
import { canopyFocus } from "./createLandscape.ts"
import type { TreeInstance } from "./types.ts"

/**
 * Every tree beyond the detailed range, as one soft brush mark. A crown
 * appears with the same screen pattern its detailed tree uses to leave, so
 * the canopy never thins at the handover.
 */
export function farCanopy(
  trees: TreeInstance[],
  elevationAt: (x: number, z: number) => number,
  range: (tree: TreeInstance) => number,
  limit: number,
) {
  const group = new Group()
  group.name = "far-canopy"
  // Neighbors share a run, so one bounding box can cull a whole grove.
  const cell = (v: number) => Math.floor(v / 90)
  const sorted = [...trees].sort(
    (a, b) => cell(a.x) - cell(b.x) || cell(a.z) - cell(b.z) || a.x - b.x,
  )
  // Culling repacks matrices and colors only, so trees that hand over at the
  // same distance share a mesh instead of carrying the distance per instance.
  const kinds = [...new Set(trees.map(range))].flatMap((leaves) => [
    { leaves, pine: false },
    { leaves, pine: true },
  ])
  const meshes = kinds.flatMap(({ leaves, pine }) => {
    const members = sorted.filter((tree) => range(tree) === leaves && tree.form === (pine ? "conifer" : "broadleaf"))
    if (!members.length) return []
    // The solid's own vertices serve as smooth outward normals.
    const crown = new IcosahedronGeometry(1, pine ? 0 : 1)
    const position = crown.getAttribute("position")
    const point = new Vector3()
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i)
      crown.getAttribute("normal").setXYZ(i, point.x, point.y, point.z)
      if (pine) {
        // Pull the upper half in to a spire.
        const taper = 0.62 - 0.5 * point.y
        position.setXYZ(i, point.x * taper, point.y, point.z * taper)
      } else {
        const bump = 1 + 0.13 * Math.sin(point.x * 5.1 + point.z * 3.7) * Math.cos(point.y * 4.3)
        position.setXYZ(i, point.x * bump, point.y * bump, point.z * bump)
      }
    }
    const material = new MeshLambertMaterial()
    material.onBeforeCompile = (shader) => {
      shader.uniforms.canopyFocus = canopyFocus
      shader.vertexShader =
        "uniform vec3 canopyFocus; varying float arrival;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          arrival = 1. - smoothstep(7., 25., ${leaves.toFixed(1)} - distance(instanceMatrix[3].xz, canopyFocus.xz));
          if (arrival <= 0.) transformed = vec3(0.);`,
        )
      shader.fragmentShader =
        "varying float arrival;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          if (arrival < 1. && 1. - arrival > fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))))) discard;`,
        )
    }
    material.customProgramCacheKey = () => "far-canopy-" + leaves
    const mesh = new InstancedMesh(crown, material, members.length)
    mesh.name = pine ? "far-conifers" : "far-broadleaf"
    mesh.castShadow = false
    mesh.receiveShadow = false
    const matrix = new Matrix4(),
      turn = new Quaternion(),
      up = new Vector3(0, 1, 0),
      at = new Vector3(),
      scale = new Vector3(),
      color = new Color()
    members.forEach((tree, i) => {
      const half = tree.height * (pine ? 0.47 : 0.36)
      at.set(tree.x, elevationAt(tree.x, tree.z) + tree.height - half, tree.z)
      scale.set(tree.crown * (pine ? 1.5 : 0.96), half, tree.crown * (pine ? 1.5 : 0.96))
      turn.setFromAxisAngle(up, (tree.x * 7.3 + tree.z * 3.1) % 6.28)
      mesh.setMatrixAt(i, matrix.compose(at, turn, scale))
      const value = 0.86 + 0.28 * Math.abs(Math.sin(tree.x * 12.99 + tree.z * 78.23))
      mesh.setColorAt(i, color.setHex(pine ? palette.pine : palette.leaf).multiplyScalar(value))
    })
    group.add(mesh)
    return [mesh]
  })
  return { group, filters: meshes.map((mesh) => instanceVisibility(mesh, 32, limit)) }
}
