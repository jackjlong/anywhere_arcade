import {
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  ShapeUtils,
  Vector2,
  Vector3,
} from "three"
import type { GreenCollection, TreeInstance } from "./types.ts"

const GRASS = ["#6f9f4c", "#5d9140", "#4e8236", "#7eae58", "#3f722f", "#688f3e"]
const BARK = ["#6b4e37", "#5a4030", "#7a5a42"]
const BROAD = ["#2f6b34", "#3d7c3c", "#4a8a40", "#275e30"]
const NEEDLE = ["#1c4632", "#234e38", "#1a3c2e"]

export interface LandscapeBuildOptions {
  greens: GreenCollection
  trees: TreeInstance[]
  /** Ground height in meters. Lawn and trunks sit 3cm above this. */
  elevationAt?: (x: number, z: number) => number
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

function openRing(ring: number[][]): number[][] {
  if (ring.length > 1) {
    const a = ring[0]
    const b = ring[ring.length - 1]
    if (a[0] === b[0] && a[1] === b[1]) return ring.slice(0, -1)
  }
  return ring
}

function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz)
}

/** Split long edges so a lawn can take a slope and so the color patches stay small. */
function subdivide(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, depth: number, out: number[]): void {
  const ab = dist(ax, az, bx, bz)
  const bc = dist(bx, bz, cx, cz)
  const ca = dist(cx, cz, ax, az)
  const longest = Math.max(ab, bc, ca)
  if (longest <= 14 || depth > 10) {
    out.push(ax, az, bx, bz, cx, cz)
    return
  }
  if (ab >= bc && ab >= ca) {
    const mx = (ax + bx) / 2
    const mz = (az + bz) / 2
    subdivide(ax, az, mx, mz, cx, cz, depth + 1, out)
    subdivide(mx, mz, bx, bz, cx, cz, depth + 1, out)
  } else if (bc >= ca) {
    const mx = (bx + cx) / 2
    const mz = (bz + cz) / 2
    subdivide(ax, az, bx, bz, mx, mz, depth + 1, out)
    subdivide(ax, az, mx, mz, cx, cz, depth + 1, out)
  } else {
    const mx = (cx + ax) / 2
    const mz = (cz + az) / 2
    subdivide(ax, az, bx, bz, mx, mz, depth + 1, out)
    subdivide(mx, mz, bx, bz, cx, cz, depth + 1, out)
  }
}

function lawnTriangles(greens: GreenCollection): number[] {
  const flat: number[] = []
  for (const feature of greens.features) {
    const polygons =
      feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates
    for (const rings of polygons) {
      if (!rings[0] || rings[0].length < 4) continue
      const contour = openRing(rings[0]).map(([x, z]) => new Vector2(x, z))
      const holes = rings.slice(1).map((ring) => openRing(ring).map(([x, z]) => new Vector2(x, z)))
      const faces = ShapeUtils.triangulateShape(contour, holes)
      const verts = contour.concat(holes.flat())
      for (const face of faces) {
        const [ia, ib, ic] = face
        subdivide(verts[ia].x, verts[ia].y, verts[ib].x, verts[ib].y, verts[ic].x, verts[ic].y, 0, flat)
      }
    }
  }
  return flat
}

function lawnGeometry(tris: number[], elevationAt?: (x: number, z: number) => number): BufferGeometry {
  const positions: number[] = []
  const colors: number[] = []
  const color = new Color()
  const yAt = (x: number, z: number) => (elevationAt ? elevationAt(x, z) : 0) + 0.03
  for (let i = 0; i < tris.length; i += 6) {
    const pts: Array<[number, number]> = [
      [tris[i], tris[i + 1]],
      [tris[i + 2], tris[i + 3]],
      [tris[i + 4], tris[i + 5]],
    ]
    // Earcut emits counter-clockwise in the x/z plane, which points the
    // normal down. Walk the triangle backwards so the lawn faces up.
    for (const [x, z] of [pts[0], pts[2], pts[1]]) {
      positions.push(x, yAt(x, z), z)
      color.setStyle(pick(GRASS, x, z, 0x51))
      colors.push(color.r, color.g, color.b)
    }
  }
  const geom = new BufferGeometry()
  geom.setAttribute("position", new Float32BufferAttribute(positions, 3))
  geom.setAttribute("color", new Float32BufferAttribute(colors, 3))
  geom.computeVertexNormals()
  geom.computeBoundingSphere()
  return geom
}

function paintInstances(mesh: InstancedMesh, trees: TreeInstance[], palette: string[], salt: number, place: (tree: TreeInstance, matrix: Matrix4) => void) {
  const matrix = new Matrix4()
  const color = new Color()
  trees.forEach((tree, index) => {
    place(tree, matrix)
    mesh.setMatrixAt(index, matrix)
    color.setStyle(pick(palette, tree.x, tree.z, salt))
    mesh.setColorAt(index, color)
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
}

/**
 * Lawn mesh plus instanced trunks and crowns.
 * Broadleaf crowns are spheres. Conifers are cones. That is the same massing
 * a full-campus view uses when there are thousands of trees.
 */
export function createMainCampusLandscape(options: LandscapeBuildOptions): Group {
  const group = new Group()
  group.name = "main-campus-landscape"

  const lawnMat = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
    side: DoubleSide,
  })
  const lawn = new Mesh(lawnGeometry(lawnTriangles(options.greens), options.elevationAt), lawnMat)
  lawn.name = "main-campus-lawns"
  lawn.receiveShadow = true
  group.add(lawn)

  const broad = options.trees.filter((tree) => tree.form === "broadleaf")
  const needle = options.trees.filter((tree) => tree.form === "conifer")
  const yAt = (tree: TreeInstance) => (options.elevationAt ? options.elevationAt(tree.x, tree.z) : 0) + 0.03

  const trunkGeo = new CylinderGeometry(1, 1.12, 1, 6, 1, false)
  trunkGeo.translate(0, 0.5, 0)
  const leafGeo = new SphereGeometry(1, 8, 6)
  const coneGeo = new ConeGeometry(1, 1, 7)
  coneGeo.translate(0, 0.5, 0)

  const barkMat = new MeshStandardMaterial({ roughness: 0.9, metalness: 0 })
  const leafMat = new MeshStandardMaterial({ roughness: 0.72, metalness: 0 })
  const trunks = new InstancedMesh(trunkGeo, barkMat, options.trees.length)
  trunks.name = "main-campus-trunks"
  trunks.castShadow = true
  trunks.receiveShadow = true
  const pos = new Vector3()
  const quat = new Quaternion()
  const scale = new Vector3()
  paintInstances(trunks, options.trees, BARK, 0x13, (tree, matrix) => {
    const trunkH = tree.form === "conifer" ? tree.height * 0.22 : tree.height * 0.4
    pos.set(tree.x, yAt(tree), tree.z)
    scale.set(tree.trunk, trunkH, tree.trunk)
    matrix.compose(pos, quat, scale)
  })
  group.add(trunks)

  if (broad.length) {
    const crowns = new InstancedMesh(leafGeo, leafMat, broad.length)
    crowns.name = "main-campus-broadleaf"
    crowns.castShadow = true
    crowns.receiveShadow = true
    paintInstances(crowns, broad, BROAD, 0x2a, (tree, matrix) => {
      const trunkH = tree.height * 0.4
      const vertical = Math.max(tree.crown * 0.85, tree.height * 0.34)
      pos.set(tree.x, yAt(tree) + trunkH + vertical * 0.35, tree.z)
      scale.set(tree.crown, vertical, tree.crown)
      matrix.compose(pos, quat, scale)
    })
    group.add(crowns)
  }

  if (needle.length) {
    const crowns = new InstancedMesh(coneGeo, leafMat.clone(), needle.length)
    crowns.name = "main-campus-conifer"
    crowns.castShadow = true
    crowns.receiveShadow = true
    paintInstances(crowns, needle, NEEDLE, 0x44, (tree, matrix) => {
      const trunkH = tree.height * 0.18
      const coneH = tree.height * 0.86
      pos.set(tree.x, yAt(tree) + trunkH, tree.z)
      scale.set(tree.crown, coneH, tree.crown)
      matrix.compose(pos, quat, scale)
    })
    group.add(crowns)
  }

  group.userData = {
    area: "main-campus-landscape",
    treeCount: options.trees.length,
    mappedTrees: options.trees.filter((tree) => tree.mapped).length,
  }
  return group
}
