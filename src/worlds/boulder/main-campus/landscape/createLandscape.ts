import {
  BufferGeometry,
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

const BARK = ["#6b4e37", "#5a4030", "#7a5a42"]
const BROAD_CLUMPS = [
  ["#1a4024", "#214a28"],
  ["#5c9238", "#6aa444"],
  ["#86b250", "#98c25c"],
  ["#2c6a56", "#387864"],
  ["#3e7c36", "#4c8c42"],
]
const NEEDLE_LOW = ["#163628", "#1c4030"]
const NEEDLE_MID = ["#4e7a40", "#5c8a48"]
const NEEDLE_TOP = ["#2a5840", "#346448"]

/** World rectangle the lawn texture covers. UVs and the bake use the same frame. */
export const LAWN_FRAME = { minX: -510, maxX: 600, minZ: -220, maxZ: 490 }

const CLUMPS = [
  { ox: -0.58, oz: -0.1, oy: 0.07, rx: 0.46, ry: 0.11 },
  { ox: 0.52, oz: 0.18, oy: 0.09, rx: 0.42, ry: 0.1 },
  { ox: 0.06, oz: -0.55, oy: 0.15, rx: 0.4, ry: 0.1 },
  { ox: -0.26, oz: 0.46, oy: 0.2, rx: 0.36, ry: 0.09 },
  { ox: 0.1, oz: 0.02, oy: 0.3, rx: 0.28, ry: 0.08 },
]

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
  const uvs: number[] = []
  const spanX = LAWN_FRAME.maxX - LAWN_FRAME.minX
  const spanZ = LAWN_FRAME.maxZ - LAWN_FRAME.minZ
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
      uvs.push((x - LAWN_FRAME.minX) / spanX, (z - LAWN_FRAME.minZ) / spanZ)
    }
  }
  const geom = new BufferGeometry()
  geom.setAttribute("position", new Float32BufferAttribute(positions, 3))
  geom.setAttribute("uv", new Float32BufferAttribute(uvs, 2))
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
    color: 0xffffff,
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

  const broadPlace = (tier: number) => (tree: TreeInstance, matrix: Matrix4, groundY: number) => {
    const clump = CLUMPS[tier]
    const trunkH = tree.height * 0.34
    const jx = sway(tree.x, tree.z, 0x51 + tier) * tree.crown * 0.12
    const jz = sway(tree.x, tree.z, 0x77 + tier) * tree.crown * 0.12
    pos.set(tree.x + clump.ox * tree.crown + jx, groundY + trunkH + clump.oy * tree.height, tree.z + clump.oz * tree.crown + jz)
    scale.set(tree.crown * clump.rx, tree.height * clump.ry, tree.crown * clump.rx * 0.9)
    matrix.compose(pos, quat, scale)
  }

  if (broad.length) {
    CLUMPS.forEach((clump, tier) => {
      addTier(
        `main-campus-broadleaf-${tier}`,
        leafGeo,
        leafMat,
        broad.length,
        (tree) => tree.form === "broadleaf",
        broadPlace(tier),
        (tree) => pick(BROAD_CLUMPS[tier], tree.x, tree.z, 0x21 + tier * 17),
      )
      void clump
    })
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
        scale.set(tree.crown * 0.72, tree.height * 0.42, tree.crown * 0.72)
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
        scale.set(tree.crown * 0.4, tree.height * 0.32, tree.crown * 0.4)
        matrix.compose(pos, quat, scale)
      },
      (tree) => pick(NEEDLE_TOP, tree.x, tree.z, 0x4c),
    )
    addTier(
      "main-campus-conifer-mid",
      coneGeo,
      needleMat,
      needle.length,
      (tree) => tree.form === "conifer",
      (tree, matrix, groundY) => {
        const jx = sway(tree.x, tree.z, 0x61) * tree.crown * 0.2
        pos.set(tree.x + jx, groundY + tree.height * 0.34, tree.z)
        scale.set(tree.crown * 0.34, tree.height * 0.22, tree.crown * 0.34)
        matrix.compose(pos, quat, scale)
      },
      (tree) => pick(NEEDLE_MID, tree.x, tree.z, 0x58),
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
