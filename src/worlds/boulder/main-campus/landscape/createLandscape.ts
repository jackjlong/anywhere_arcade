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
const BROAD_LOW = ["#1b4526", "#234e2e", "#1a3e24", "#2a5630"]
const BROAD_MID = ["#2f6b34", "#3a7a3c", "#347244", "#2c6238", "#3e8044"]
const BROAD_TOP = ["#5a9a4e", "#6aaa58", "#4e8c46", "#78b464"]
const NEEDLE_LOW = ["#163628", "#1c4030", "#143226"]
const NEEDLE_TOP = ["#2c5c40", "#346848", "#3a7050"]

export interface CanopyTier {
  mesh: InstancedMesh
  accepts: (tree: TreeInstance) => boolean
  place: (tree: TreeInstance, matrix: Matrix4, groundY: number) => void
  tint: (tree: TreeInstance) => string
}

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

function sway(x: number, z: number, salt: number): number {
  const n = Math.imul(Math.round(x * 4) | 0, 0x9e3779b1) ^ Math.imul(Math.round(z * 4) | 0, 0x85ebca6b) ^ salt
  return mix(n) - 0.5
}

/**
 * Lawn plus instanced trunks and multi-tier crowns.
 * Batches are allocated for every tree and left empty. src/campus.ts compacts
 * them to the trees within about 190 m of the walker.
 */
export function createMainCampusLandscape(options: LandscapeBuildOptions): Group {
  const group = new Group()
  group.name = "main-campus-landscape"

  const lawnMat = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  })
  const lawn = new Mesh(lawnGeometry(lawnTriangles(options.greens), options.elevationAt), lawnMat)
  lawn.name = "main-campus-lawns"
  lawn.receiveShadow = true
  group.add(lawn)

  const broad = options.trees.filter((tree) => tree.form === "broadleaf")
  const needle = options.trees.filter((tree) => tree.form === "conifer")
  const pos = new Vector3()
  const quat = new Quaternion()
  const scale = new Vector3()

  const trunkGeo = new CylinderGeometry(1, 1.15, 1, 6, 1, false)
  trunkGeo.translate(0, 0.5, 0)
  const leafGeo = new SphereGeometry(1, 7, 5)
  const coneGeo = new ConeGeometry(1, 1, 7)
  coneGeo.translate(0, 0.5, 0)
  const barkMat = new MeshStandardMaterial({ roughness: 0.94, metalness: 0 })
  const leafMat = new MeshStandardMaterial({ roughness: 0.82, metalness: 0 })

  const tiers: CanopyTier[] = []
  const addTier = (
    name: string,
    geometry: SphereGeometry | ConeGeometry | CylinderGeometry,
    material: MeshStandardMaterial,
    capacity: number,
    accepts: (tree: TreeInstance) => boolean,
    place: (tree: TreeInstance, matrix: Matrix4, groundY: number) => void,
    tint: (tree: TreeInstance) => string,
  ) => {
    if (capacity < 1) return
    const mesh = new InstancedMesh(geometry, material, capacity)
    mesh.name = name
    mesh.count = 0
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    group.add(mesh)
    tiers.push({ mesh, accepts, place, tint })
  }

  addTier(
    "main-campus-trunks",
    trunkGeo,
    barkMat,
    Math.max(options.trees.length, 1),
    () => true,
    (tree, matrix, groundY) => {
      const trunkH = tree.form === "conifer" ? tree.height * 0.16 : tree.height * 0.36
      pos.set(tree.x, groundY, tree.z)
      scale.set(tree.trunk, trunkH, tree.trunk)
      matrix.compose(pos, quat, scale)
    },
    (tree) => pick(BARK, tree.x, tree.z, 0x13),
  )

  const broadPlace = (tier: 0 | 1 | 2) => (tree: TreeInstance, matrix: Matrix4, groundY: number) => {
    const trunkH = tree.height * 0.36
    const jx = sway(tree.x, tree.z, 0x51 + tier) * tree.crown * 0.32
    const jz = sway(tree.x, tree.z, 0x77 + tier) * tree.crown * 0.32
    if (tier === 0) {
      pos.set(tree.x + jx * 0.2, groundY + trunkH + tree.height * 0.08, tree.z + jz * 0.2)
      scale.set(tree.crown * 1.08, tree.height * 0.22, tree.crown * 1.0)
    } else if (tier === 1) {
      pos.set(tree.x + jx, groundY + trunkH + tree.height * 0.26, tree.z + jz)
      scale.set(tree.crown * 0.84, tree.height * 0.2, tree.crown * 0.84)
    } else {
      pos.set(tree.x + jx * 0.45, groundY + trunkH + tree.height * 0.46, tree.z + jz * 0.45)
      scale.set(tree.crown * 0.5, tree.height * 0.16, tree.crown * 0.5)
    }
    matrix.compose(pos, quat, scale)
  }

  if (broad.length) {
    addTier("main-campus-broadleaf-low", leafGeo, leafMat, broad.length, (tree) => tree.form === "broadleaf", broadPlace(0), (tree) => pick(BROAD_LOW, tree.x, tree.z, 0x21))
    addTier("main-campus-broadleaf-mid", leafGeo, leafMat, broad.length, (tree) => tree.form === "broadleaf", broadPlace(1), (tree) => pick(BROAD_MID, tree.x, tree.z, 0x2a))
    addTier("main-campus-broadleaf-top", leafGeo, leafMat, broad.length, (tree) => tree.form === "broadleaf", broadPlace(2), (tree) => pick(BROAD_TOP, tree.x, tree.z, 0x33))
  }

  if (needle.length) {
    const needleMat = leafMat.clone()
    addTier(
      "main-campus-conifer-low",
      coneGeo,
      needleMat,
      needle.length,
      (tree) => tree.form === "conifer",
      (tree, matrix, groundY) => {
        const trunkH = tree.height * 0.14
        pos.set(tree.x, groundY + trunkH * 0.35, tree.z)
        scale.set(tree.crown * 1.12, tree.height * 0.62, tree.crown * 1.12)
        matrix.compose(pos, quat, scale)
      },
      (tree) => pick(NEEDLE_LOW, tree.x, tree.z, 0x44),
    )
    addTier(
      "main-campus-conifer-top",
      coneGeo,
      needleMat,
      needle.length,
      (tree) => tree.form === "conifer",
      (tree, matrix, groundY) => {
        const trunkH = tree.height * 0.14
        pos.set(tree.x, groundY + trunkH + tree.height * 0.28, tree.z)
        scale.set(tree.crown * 0.62, tree.height * 0.46, tree.crown * 0.62)
        matrix.compose(pos, quat, scale)
      },
      (tree) => pick(NEEDLE_TOP, tree.x, tree.z, 0x4c),
    )
  }

  group.userData = {
    area: "main-campus-landscape",
    treeCount: options.trees.length,
    mappedTrees: options.trees.filter((tree) => tree.mapped).length,
    trees: options.trees,
    elevationAt: options.elevationAt,
    tiers,
  }
  return group
}
