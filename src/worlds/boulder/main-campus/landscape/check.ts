/**
 * Confirms tree placement stays on the real green polygons and is dense
 * enough to read as a campus canopy. Run with:
 * node --experimental-strip-types src/worlds/boulder/main-campus/landscape/check.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { projectToLocal } from "./coordinates.ts"
import { placeCampusTrees } from "./placeTrees.ts"
import type { GreenCollection, MappedTreeCollection, ZoneCollection } from "./types.ts"

const root = fileURLToPath(new URL("../../../../../", import.meta.url))
const data = root + "data/processed/boulder/main-campus/landscape/"

const zones = JSON.parse(readFileSync(data + "tree-zones.geojson", "utf8")) as ZoneCollection
const mapped = JSON.parse(readFileSync(data + "mapped-trees.geojson", "utf8")) as MappedTreeCollection
const greens = JSON.parse(readFileSync(data + "greens.geojson", "utf8")) as GreenCollection

function openRing(ring: number[][]): number[][] {
  if (ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) {
    return ring.slice(0, -1)
  }
  return ring
}

function inRing(x: number, z: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const zi = ring[i][1]
    const xj = ring[j][0]
    const zj = ring[j][1]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

function inGeom(x: number, z: number, geometry: GreenCollection["features"][number]["geometry"]): boolean {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates
  for (const rings of polygons) {
    const outer = openRing(rings[0])
    if (!inRing(x, z, outer)) continue
    let holed = false
    for (const hole of rings.slice(1)) {
      if (inRing(x, z, openRing(hole))) holed = true
    }
    if (!holed) return true
  }
  return false
}

const origin = projectToLocal(40.00868, -105.27086)
if (Math.abs(origin.x) > 1e-6 || Math.abs(origin.z) > 1e-6) {
  throw new Error(`origin did not project to 0,0: ${origin.x}, ${origin.z}`)
}

const trees = placeCampusTrees(zones, mapped)
const procedural = trees.filter((tree) => !tree.mapped)
const conifer = trees.filter((tree) => tree.form === "conifer").length
let outside = 0
for (const tree of procedural) {
  const onZone = zones.features.some((feature) => inGeom(tree.x, tree.z, feature.geometry))
  if (!onZone) outside++
}
let mappedOffLawn = 0
for (const tree of trees) {
  if (tree.mapped && !greens.features.some((feature) => inGeom(tree.x, tree.z, feature.geometry))) mappedOffLawn++
}

const landmarks = JSON.parse(readFileSync(data + "landmarks.json", "utf8")) as {
  landmarks: Array<{ name: string; x: number; z: number }>
}
const quadNames = ["Norlin Quad", "Norlin Quadrangle", "Sewall Field", "Farrand Field", "Hawthorne Lawn"]
const quadsOnLawn = quadNames.filter((name) => {
  const mark = landmarks.landmarks.find((item) => item.name === name)
  return mark ? inGeom(mark.x, mark.z, greens.features[0].geometry) : false
})
// The shared origin sits inside the OSM Norlin Library footprint, about 27m
// from the wall. The open lawn is the quadrangle immediately west of it.
const originOnLawn = inGeom(0, 0, greens.features[0].geometry)
const minSep = 2.3
let closePairs = 0
const cell = 3
const buckets = new Map<string, typeof procedural>()
for (const tree of procedural) {
  const key = `${Math.floor(tree.x / cell)},${Math.floor(tree.z / cell)}`
  const list = buckets.get(key)
  if (list) list.push(tree)
  else buckets.set(key, [tree])
}
for (const tree of procedural) {
  const cx = Math.floor(tree.x / cell)
  const cz = Math.floor(tree.z / cell)
  for (let ix = cx - 1; ix <= cx + 1; ix++) {
    for (let iz = cz - 1; iz <= cz + 1; iz++) {
      for (const other of buckets.get(`${ix},${iz}`) ?? []) {
        if (other === tree) continue
        if (other.x > tree.x || (other.x === tree.x && other.z >= tree.z)) continue
        const d = Math.hypot(tree.x - other.x, tree.z - other.z)
        if (d < minSep) closePairs++
      }
    }
  }
}

const summary = {
  trees: trees.length,
  mapped: trees.length - procedural.length,
  procedural: procedural.length,
  conifer,
  broadleaf: trees.length - conifer,
  outsideProcedural: outside,
  mappedOffLawn,
  originOnLawn,
  quadsOnLawn,
  closePairs,
}
console.log(JSON.stringify(summary, null, 2))

if (trees.length < 2500) throw new Error("expected thousands of trees")
if (trees.length > 16000) throw new Error("tree count is too high for this spacing")
if (outside > 0) throw new Error("procedural trees landed off the green zones")
if (mappedOffLawn > 0) throw new Error("mapped trees are off the lawn")
if (quadsOnLawn.length !== quadNames.length) {
  throw new Error(`named quads missing from the lawn: ${quadNames.filter((name) => !quadsOnLawn.includes(name)).join(", ")}`)
}
if (closePairs > 0) throw new Error("procedural trees are closer than the spacing allows")
if (summary.mapped !== mapped.features.length) throw new Error("mapped trees were dropped")

mkdirSync("/tmp/osm", { recursive: true })
writeFileSync(
  "/tmp/osm/tree-points.json",
  JSON.stringify(trees.map((tree) => [Math.round(tree.x * 10) / 10, Math.round(tree.z * 10) / 10, tree.form === "conifer" ? 1 : 0, tree.mapped ? 1 : 0])),
)
console.log("ok")
