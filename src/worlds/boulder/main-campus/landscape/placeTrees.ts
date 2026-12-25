import type { MappedTreeCollection, TreeInstance, ZoneCollection } from "./types.ts"

const DEFAULT_SEED = 20261216

interface RingPoly {
  outer: Edges
  holes: Edges[]
  spacing: number
  conifer: number
  minX: number
  minZ: number
  maxX: number
  maxZ: number
}

function mix(n: number): number {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function hash(a: number, b: number, c: number, seed: number): number {
  const n =
    Math.imul(a | 0, 0x9e3779b1) ^
    Math.imul(b | 0, 0x85ebca6b) ^
    Math.imul(c | 0, 0xc2b2ae35) ^
    Math.imul(seed | 0, 0x27d4eb2f)
  return mix(n)
}

function ringOpen(ring: number[][]): number[][] {
  if (ring.length > 1) {
    const a = ring[0]
    const b = ring[ring.length - 1]
    if (a[0] === b[0] && a[1] === b[1]) return ring.slice(0, -1)
  }
  return ring
}

/** Ring edges sorted into z bands, so a test only visits edges that can cross. */
interface Edges {
  z0: number
  z1: number
  scale: number
  bands: Float64Array[]
}

function edgesOf(ring: number[][]): Edges {
  const [, z0, , z1] = bbox(ring)
  const count = Math.max(1, ring.length >> 2)
  const scale = z1 > z0 ? count / (z1 - z0) : 0
  const band = (z: number) => Math.min(count - 1, Math.floor((z - z0) * scale))
  const lists: number[][] = Array.from({ length: count }, () => [])
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i]
    const [xj, zj] = ring[j]
    if (zi === zj) continue
    for (let b = band(Math.min(zi, zj)); b <= band(Math.max(zi, zj)); b++) lists[b].push(xi, zi, xj, zj)
  }
  return { z0, z1, scale, bands: lists.map((list) => new Float64Array(list)) }
}

function pointInRing(x: number, z: number, ring: Edges): boolean {
  if (z < ring.z0 || z >= ring.z1) return false
  let inside = false
  const edges = ring.bands[Math.min(ring.bands.length - 1, Math.floor((z - ring.z0) * ring.scale))]
  for (let k = 0; k < edges.length; k += 4) {
    const zi = edges[k + 1]
    const zj = edges[k + 3]
    if (zi > z !== zj > z) {
      const xi = edges[k]
      const xj = edges[k + 2]
      const xInt = ((xj - xi) * (z - zi)) / (zj - zi) + xi
      if (x < xInt) inside = !inside
    }
  }
  return inside
}

function pointInPoly(x: number, z: number, poly: RingPoly): boolean {
  if (x < poly.minX || x > poly.maxX || z < poly.minZ || z > poly.maxZ) return false
  if (!pointInRing(x, z, poly.outer)) return false
  for (const hole of poly.holes) {
    if (pointInRing(x, z, hole)) return false
  }
  return true
}

function bbox(ring: number[][]): [number, number, number, number] {
  let minX = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxZ = -Infinity
  for (const [x, z] of ring) {
    if (x < minX) minX = x
    if (z < minZ) minZ = z
    if (x > maxX) maxX = x
    if (z > maxZ) maxZ = z
  }
  return [minX, minZ, maxX, maxZ]
}

function explode(zones: ZoneCollection): RingPoly[] {
  const polys: RingPoly[] = []
  for (const feature of zones.features) {
    const spacing = feature.properties.spacing
    const conifer = feature.properties.conifer ?? 0.12
    const polygons =
      feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates
    for (const rings of polygons) {
      if (!rings.length) continue
      const outer = ringOpen(rings[0])
      const holes = rings.slice(1).map(ringOpen)
      const [minX, minZ, maxX, maxZ] = bbox(outer)
      polys.push({ outer: edgesOf(outer), holes: holes.map(edgesOf), spacing, conifer, minX, minZ, maxX, maxZ })
    }
  }
  return polys
}

function formFor(leaf: string | null | undefined, roll: number, conifer: number): "broadleaf" | "conifer" {
  if (leaf === "needleleaved") return "conifer"
  if (leaf === "broadleaved") return "broadleaf"
  return roll < conifer ? "conifer" : "broadleaf"
}

function sizeFor(form: "broadleaf" | "conifer", roll: number, roll2: number): Pick<TreeInstance, "height" | "crown" | "trunk"> {
  const height = form === "conifer" ? 7 + roll * 8 : 5.2 + roll * 8.4
  const crown =
    form === "conifer"
      ? Math.min(2.5, Math.max(1.25, height * 0.17))
      : Math.min(3.3, Math.max(1.55, height * (0.16 + roll2 * 0.07)))
  const trunk = Math.min(0.26, Math.max(0.1, 0.075 + height * 0.011))
  return { height, crown, trunk }
}

class Near {
  private readonly cell = 3
  private readonly buckets = new Map<number, TreeInstance[]>()

  add(tree: TreeInstance) {
    const key = this.key(Math.floor(tree.x / this.cell), Math.floor(tree.z / this.cell))
    const list = this.buckets.get(key)
    if (list) list.push(tree)
    else this.buckets.set(key, [tree])
  }

  blocked(x: number, z: number, radius: number): boolean {
    const reach = Math.ceil(radius / this.cell)
    const cx = Math.floor(x / this.cell)
    const cz = Math.floor(z / this.cell)
    const r2 = radius * radius
    for (let ix = cx - reach; ix <= cx + reach; ix++) {
      for (let iz = cz - reach; iz <= cz + reach; iz++) {
        const list = this.buckets.get(this.key(ix, iz))
        if (!list) continue
        for (const tree of list) {
          const dx = tree.x - x
          const dz = tree.z - z
          if (dx * dx + dz * dz < r2) return true
        }
      }
    }
    return false
  }

  private key(ix: number, iz: number): number {
    return (ix + 32768) * 65536 + iz + 32768
  }
}

/**
 * Plant campus trees on real green-space polygons.
 * Surveyed OpenStreetMap trunks stay put. The rest is a staggered jittered
 * grid so the quads, groves, and ordinary lawns read as a full campus canopy
 * without a hand-placed model for every trunk.
 */
export function placeCampusTrees(
  zones: ZoneCollection,
  mapped: MappedTreeCollection,
  seed = DEFAULT_SEED,
): TreeInstance[] {
  const polys = explode(zones)
  const trees: TreeInstance[] = []
  const near = new Near()

  for (const feature of mapped.features) {
    const [x, z] = feature.geometry.coordinates
    const leaf = feature.properties.leaf
    const roll = hash(Math.round(x * 10), Math.round(z * 10), 1, seed)
    const roll2 = hash(Math.round(x * 10), Math.round(z * 10), 2, seed)
    const form = formFor(leaf, roll, 0.12)
    const tree: TreeInstance = { x, z, form, mapped: true, ...sizeFor(form, roll, roll2) }
    trees.push(tree)
    near.add(tree)
  }

  for (const poly of polys) {
    const spacing = poly.spacing
    const minDist = Math.max(2.45, spacing * 0.52)
    const i0 = Math.floor(poly.minX / spacing) - 1
    const i1 = Math.ceil(poly.maxX / spacing) + 1
    const j0 = Math.floor(poly.minZ / spacing) - 1
    const j1 = Math.ceil(poly.maxZ / spacing) + 1
    for (let j = j0; j <= j1; j++) {
      const stagger = (j & 1) * spacing * 0.5
      for (let i = i0; i <= i1; i++) {
        const jx = (hash(i, j, 3, seed) - 0.5) * spacing * 0.7
        const jz = (hash(i, j, 4, seed) - 0.5) * spacing * 0.7
        const x = i * spacing + stagger + jx
        const z = j * spacing + jz
        if (!pointInPoly(x, z, poly)) continue
        if (near.blocked(x, z, minDist)) continue
        const roll = hash(i, j, 5, seed)
        const roll2 = hash(i, j, 6, seed)
        const form = formFor(null, roll, poly.conifer)
        const tree: TreeInstance = { x, z, form, mapped: false, ...sizeFor(form, hash(i, j, 7, seed), roll2) }
        trees.push(tree)
        near.add(tree)
        if (trees.length > 20000) {
          throw new Error("campus tree placement exceeded 20000, spacing is too tight")
        }
      }
    }
  }

  return trees
}
