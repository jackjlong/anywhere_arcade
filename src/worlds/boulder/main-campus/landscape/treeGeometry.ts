import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three"
import { sequence } from "./treeTextures.ts"

const up = new Vector3(0, 1, 0)
const radial = (angle: number, radius: number, height: number) =>
  new Vector3(Math.cos(angle) * radius, height, Math.sin(angle) * radius)

/** Assemble all the wood or foliage of one tree into a single indexed mesh. */
class TreePart {
  readonly positions: number[] = []
  readonly normals: number[] = []
  readonly uvs: number[] = []
  readonly colors: number[] = []
  readonly indices: number[] = []

  vertex(point: Vector3, normal: Vector3, u: number, v: number, brightness: number) {
    this.positions.push(point.x, point.y, point.z)
    this.normals.push(normal.x, normal.y, normal.z)
    this.uvs.push(u, v)
    this.colors.push(brightness, brightness, brightness)
  }

  /** Loft a fluted branch along a crooked spine, keeping the bark continuous. */
  limb(points: Vector3[], radii: number[], sides: number) {
    const base = this.positions.length / 3
    let axis = new Vector3(1, 0, 0)
    let distance = 0
    for (let i = 0; i < points.length; i++) {
      const point = points[i]
      if (i) distance += point.distanceTo(points[i - 1])
      const tangent = (points[i + 1] ?? point)
        .clone()
        .sub(points[i - 1] ?? point)
        .normalize()
      const cross = new Vector3().crossVectors(tangent, axis).normalize()
      axis = new Vector3().crossVectors(cross, tangent)
      for (let j = 0; j <= sides; j++) {
        const angle = (j * 2 * Math.PI) / sides
        const normal = axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(cross, Math.sin(angle))
        const r = radii[i] * (1 + Math.sin(angle * 5) * 0.08)
        const shade = 0.65 + 0.35 * Math.min(1, Math.max(0, point.y))
        this.vertex(point.clone().addScaledVector(normal, r), normal, j / sides, distance / 1.85, shade)
        if (!i || !j) continue
        const b = base + i * (sides + 1) + j
        const a = b - sides - 1
        this.indices.push(a - 1, a, b, a - 1, b, b - 1)
      }
    }
  }

  /** Near foliage arches around a raised, off-centre cluster of leaves.
   * The irregular rim keeps a silhouette even when seen along the stem. */
  spray(base: Vector3, growth: Vector3, width: number, twist: number, light: number, curved = false) {
    const side = new Vector3()
      .crossVectors(growth, up)
      .normalize()
      .applyAxisAngle(growth.clone().normalize(), twist)
    const curl = new Vector3().crossVectors(growth, side).normalize()
    const index = this.positions.length / 3
    const lean = Math.sin(index * 3.41 + twist)
    const vertex = (u: number, v: number, lift: number) => {
      const point = base
        .clone()
        .addScaledVector(growth, v)
        .addScaledVector(side, (u - 0.5) * width)
        .addScaledVector(curl, lift * width)
      const normal = new Vector3(point.x, 0, point.z)
        .normalize()
        .addScaledVector(side, (u - 0.5) * 1.3)
        .addScaledVector(up, 0.32 + 0.8 * v + lift)
        .normalize()
      this.vertex(point, normal, u, v, light * (0.63 + 0.6 * v + lift * 0.5))
    }
    if (curved) {
      vertex(0, 0, 0.15 * lean)
      vertex(1, 0, -0.15 * lean)
      vertex(1, 1, 0.13 * lean)
      vertex(0, 1, -0.13 * lean)
      vertex(0.5 + 0.13 * lean, 0.47, 0.27 + 0.06 * lean)
      for (let j = 0; j < 4; j++) this.indices.push(index + j, index + ((j + 1) % 4), index + 4)
    } else {
      vertex(0, 0, 0)
      vertex(1, 0, 0)
      vertex(1, 1, 0)
      vertex(0, 1, 0)
      this.indices.push(index, index + 1, index + 2, index, index + 2, index + 3)
    }
  }

  geometry() {
    const geometry = new BufferGeometry()
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute("normal", new Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute("uv", new Float32BufferAttribute(this.uvs, 2))
    geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    return geometry
  }
}

/** Ten-metre templates. The same seeded limb centres anchor near and far
 * sprays, with extra twigs, root flares and side shoots only at walking range. */
export function treeGeometry(pine: boolean, detail: boolean, seed: number) {
  const wood = new TreePart()
  const leaves = new TreePart()
  const rand = sequence(seed)
  const shoots = sequence(seed + 37)
  const bend = pine ? 0.055 : 0.32
  const leader = (y: number) => radial(y * 0.95 + seed, bend * y * 0.12, y)
  const spine = detail ? [-0.48, 0.16, 0.56, 1.7, 3, 4, 5.5, 7, 8.3, 9.6] : [-0.48, 3, 7, 9.6]
  const trunk = spine.map(leader)
  const radii = spine.map((y) => (y < 0 ? 0.29 : y < 0.2 ? 0.21 : 0.175 - y * 0.017))
  wood.limb(trunk, radii, detail ? 10 : 5)
  if (detail) {
    for (let j = 0; j < 6; j++) {
      const a = 1.05 * j
      wood.limb(
        [leader(0.53), radial(a, 0.174, 0.08), radial(a, 0.32 + shoots() * 0.22, -0.08)],
        [0.086, 0.074, 0.012],
        4,
      )
    }
  }
  const limbs = pine ? 58 : 17
  for (let i = 0; i < limbs; i++) {
    const t = i / limbs
    const a = i * 2.4 + rand() * 0.45
    const y = (pine ? 1.45 + 8.1 * t : 2.76 + 5.3 * t) + rand() * 0.18
    // Attach limbs to the actual trunk segment, even at low detail.
    const above = spine.findIndex((h) => h >= y)
    const below = above - 1
    const start = trunk[below].clone().lerp(trunk[above], (y - spine[below]) / (spine[above] - spine[below]))
    const light = 0.78 + t * 0.33 + rand() * 0.2
    if (pine) {
      const reach = (2.1 - t * 1.59) * (0.74 + rand() * 0.32)
      const growth = radial(a, reach, -0.43 + t * 0.88 + Math.sin(i * 0.8) * 0.19)
      if (detail) {
        wood.limb([start, start.clone().addScaledVector(growth, 0.84)], [0.05 * (1 - t * 0.74), 0.012], 3)
        for (const sign of [-1, 1]) {
          leaves.spray(
            start.clone().addScaledVector(growth, 0.25),
            radial(a + sign * 0.42, reach * 0.74, growth.y - 0.43),
            reach * 0.86,
            sign * 1.08,
            light,
          )
        }
      }
      // Tilt distant sprays toward vertical. A horizontal spray viewed across
      // the quad would disappear edge-on and expose a bare ladder of branches.
      const twist = Math.sin(a) * 0.64 + (detail ? 0 : (i % 2 ? 1 : -1) * 1.06)
      leaves.spray(start, growth, reach * (detail ? 1.16 : 1.52), twist, light, detail)
      continue
    }

    const reach = (1.35 + 0.32 * Math.sin(t * 4.3) - t ** 4) * (0.76 + rand() * 0.43)
    const joint = start.clone().add(radial(a - 0.38 + 0.7 * rand(), reach * 0.49, 0.31 + 0.32 * rand()))
    const fork = start.clone().add(radial(a, reach, 0.82 + rand() * 0.46))
    const radius = 0.081 - t * 0.055
    if (!detail) {
      if (i < 6) wood.limb([start, fork], [radius, 0.026], 3)
      leaves.spray(joint, radial(a - 0.34, reach * 0.64 + 1.16, 1.95), 3.12, 0.62 * Math.sin(i), light)
      leaves.spray(joint, radial(a + 0.46, reach * 0.83 + 1.22, 0.5), 2.88, 1.29, light)
      continue
    }
    wood.limb([start, joint, fork], [radius, radius * 0.74, radius * 0.42], i < 6 ? 5 : 3)
    for (const sign of [-1, 1]) {
      const angle = a + sign * (0.55 + shoots() * 0.56)
      const tip = fork.clone().add(radial(angle, 0.58, 0.37 + sign * 0.21))
      wood.limb([fork, tip], [radius * 0.48, 0.008], 3)
      for (let j = 0; j < 3; j++) {
        const heading = angle + (j - 1) * 1.23 + shoots() * 0.41
        const growth = radial(heading, 0.69 + shoots() * 0.61, (j - 0.9) * 0.88 + 0.35 * shoots())
        leaves.spray(tip, growth, 1.38 + shoots() * 0.64, shoots() * 3.14, light * (0.86 + shoots() * 0.32), true)
      }
      leaves.spray(joint, radial(a + sign * 0.5, 0.95, 1.62), 1.88, sign * 0.42, light, true)
    }
  }
  return { wood: wood.geometry(), leaves: leaves.geometry() }
}
