import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from "three"

/** Local seeds keep the canopy stable when changing camera position or LOD. */
export function sequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function paint(draw: (ctx: CanvasRenderingContext2D) => void, cutout = false, width = 512) {
  if (typeof document === "undefined") return null
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Cannot draw the campus trees")
  draw(ctx)
  if (cutout) {
    // Extend the neutral tint through transparent pixels. Otherwise mipmaps
    // mix black into each leaf edge and distant foliage turns almost black.
    const { data } = ctx.getImageData(0, 0, width, 512)
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) data[i] = data[i + 1] = data[i + 2] = 201
    }
    const sprig = new DataTexture(new Uint8Array(data.buffer), width, 512)
    // The original spray occupies the first 512 columns of either map.
    sprig.repeat.x = 512 / width
    sprig.flipY = true
    sprig.colorSpace = SRGBColorSpace
    sprig.generateMipmaps = true
    sprig.magFilter = LinearFilter
    sprig.minFilter = LinearMipmapLinearFilter
    sprig.needsUpdate = true
    return sprig
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function barkTexture() {
  const rand = sequence(983)
  const texture = paint((ctx) => {
    ctx.fillStyle = "#ccc3b9"
    ctx.fillRect(0, 0, 512, 512)
    // Split furrows with a lighter lip, wrapping across both seams.
    for (let i = 0; i < 4600; i++) {
      const x = rand() * 512
      const y = rand() * 512
      const width = 0.6 + 5.8 * rand() ** 4
      const length = width * (3 + 22 * rand())
      const drift = (rand() - 0.5) * length * 0.19
      for (const sx of [x, x - 512, x + 512]) {
        if (sx < -25 || sx > 537) continue
        for (const sy of [y, y - 512]) {
          if (sy + length < 0) continue
          const fissure = new Path2D()
          fissure.moveTo(sx, sy)
          fissure.lineTo(sx + drift + width, sy + length * 0.46)
          fissure.lineTo(sx + drift, sy + length)
          fissure.lineTo(sx + drift - width * 0.4, sy + length * 0.55)
          fissure.closePath()
          ctx.fillStyle = "rgba(51, 47, 49, .55)"
          ctx.fill(fissure)
          ctx.translate(width, 0)
          ctx.fillStyle = "rgba(255, 252, 235, .41)"
          ctx.fill(fissure)
          ctx.translate(-width, 0)
        }
      }
    }
  })
  if (texture) {
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.anisotropy = 4
  }
  return texture
}

/** A complete spray from stem to individual leaf tips. Transparent spaces
 * between the twigs also pass light in the directional shadow map. */
export function foliageTexture(pine: boolean) {
  const rand = sequence(pine ? 493 : 284)
  return paint((ctx) => {
    function stem(x: number, y: number, tx: number, ty: number, width: number) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(tx, ty)
      ctx.strokeStyle = pine ? "#68503e" : "#7c6039"
      ctx.lineWidth = width
      ctx.stroke()
    }
    function leaf(x: number, y: number, angle: number, size: number, value: number) {
      const c = Math.floor(Math.min(248, value))
      ctx.fillStyle = `rgb(${c},${c + 4},${c * 0.84})`
      ctx.beginPath()
      ctx.ellipse(x, y, size, size * (pine ? 0.18 : 0.61), angle, 0, 2 * Math.PI)
      ctx.fill()
    }
    stem(256, 509, 261, 65, pine ? 8 : 2.5)
    // Build from the inside out so the new growth sits over the shadier core.
    const twigs = pine ? 48 : 29
    for (let j = 0; j < twigs; j++) {
      const t = j / twigs
      const y = 462 - t * 370
      const width = pine ? 205 - t * 167 : 200 * (0.58 + 0.42 * Math.sin(t * 3.3))
      const dx = (j % 2 ? 1 : -1) * width * (0.55 + 0.45 * rand())
      const dy = -(0.5 + rand()) * Math.min(y - 35, pine ? 65 : 124)
      stem(258, y, 258 + dx, y + dy, pine ? 4 : 2)
      const value = 138 + 28 * t + 44 * rand()
      const shoots = pine ? 15 : 9
      for (let k = 0; k < shoots; k++) {
        const u = (k + 1) / shoots
        const x0 = 258 + dx * u
        const y0 = y + dy * u
        const angle = Math.atan2(dy, dx) + (k % 2 ? -1 : 1) * (0.45 + rand())
        const length = (pine ? 38 : 60) * (0.4 + 0.6 * rand()) * (1 - u * 0.5)
        const tx = length * Math.cos(angle)
        const ty = length * Math.sin(angle)
        stem(x0, y0, x0 + tx, y0 + ty, 1.5)
        for (let n = 0; n < 10; n++) {
          const a = angle + (n % 2 ? 1 : -1) * (0.24 + rand() * 1.15)
          const s = (pine ? 6 : 4) + rand() * (pine ? 8 : 7)
          leaf(
            x0 + (tx * n) / 10 + Math.cos(a) * s,
            y0 + (ty * n) / 10 + Math.sin(a) * s,
            a,
            s,
            value + 25 * u + rand() * 118 - 45,
          )
        }
      }
    }
    if (!pine) {
      ctx.clearRect(512, 0, 256, 512)
      ctx.translate(512, 0)
      ctx.scale(0.5, 1)
      quadSpray(ctx)
    }
  }, true, pine ? 512 : 768)
}

/** A branching silhouette for the mature trees lining Norlin Quad. Keep
 * distinct fans and sky gaps even where adjacent sprays overlap. */
function quadSpray(ctx: CanvasRenderingContext2D) {
  const rand = sequence(157)
  function twig(x: number, y: number, tx: number, ty: number, width: number) {
    ctx.strokeStyle = "#805f40"
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(tx, ty)
    ctx.stroke()
  }
  twig(256, 511, 248, 57, 4)
  for (let j = 0; j < 15; j++) {
    const t = j / 15
    const x = 256 - 8 * t
    const y = 478 - 410 * t
    const dx = (j % 2 ? 1 : -1) * (94 + 107 * Math.sin(Math.PI * t)) * (0.81 + 0.19 * rand())
    const dy = -Math.min(y - 53, 43 + 98 * rand())
    twig(x, y, x + dx, y + dy, 2.4)
    for (let k = 0; k < 9; k++) {
      const u = 0.22 + 0.78 * (k + 1) / 9
      const sx = x + dx * u, sy = y + dy * u
      const angle = Math.atan2(dy, dx) + (k % 2 ? 1 : -1) * (0.6 + rand() * 0.77)
      const span = 28 + 37 * rand()
      const bx = Math.cos(angle) * span, by = Math.sin(angle) * span
      twig(sx, sy, sx + bx, sy + by, 1.4)
      const light = 101 + 29 * t + 46 * u + 74 * rand()
      for (let i = 0; i < 12; i++) {
        const a = angle + (i % 2 ? 1 : -1) * (0.38 + rand())
        const r = 4.2 + 5.4 * rand()
        const px = sx + bx * i / 12 + Math.cos(a) * r
        const py = sy + by * i / 12 + Math.sin(a) * r
        if (px < 14 || px > 498 || py < 14) continue
        const v = Math.min(248, light + 100 * rand() - 34)
        ctx.fillStyle = `rgb(${v},${v * 1.01},${v * 0.95})`
        ctx.beginPath()
        ctx.ellipse(px, py, r, r * 0.47, a, 0, 2 * Math.PI)
        ctx.fill()
      }
    }
  }
}
