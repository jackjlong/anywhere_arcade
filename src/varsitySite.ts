// Local east/south coordinates derived from © OpenStreetMap contributors,
// ways 46197729 and 46198142. Deck width, profiles and water datum estimated.
export const lakeOutline: number[][] = [
  [-262.89, -115.89],
  [-262.49, -116.95],
  [-258.32, -127.98],
  [-251.41, -137.78],
  [-318.4, -148.31],
  [-325.14, -148.79],
  [-331.12, -148.44],
  [-336.84, -147.14],
  [-339.39, -142.35],
  [-339.39, -137.78],
  [-323.82, -134.14],
  [-320.45, -129.97],
  [-312.27, -126.26],
  [-306.37, -116.99],
  [-303.91, -113.01],
  [-301.37, -105.39],
  [-299.08, -95.36],
  [-291.29, -84.41],
  [-285.99, -81.51],
  [-282.13, -86.68],
  [-284.65, -94.45],
  [-283.98, -102.81],
  [-283.87, -104.05],
  [-281.7, -105.63],
  [-277.32, -108.81],
  [-274.67, -110.7],
  [-269.31, -114.52],
  [-264.6, -115.52],
];
export const bridgeEnds = [lakeOutline[14], lakeOutline[22]];
export const bridgeAngle = Math.atan2(8.96, 20.04);
export const waterLevel = -1.55;
const c = Math.cos(bridgeAngle),
  s = Math.sin(bridgeAngle);
export const bridgePoint = (u: number, v: number) => ({
  x: -293.89 + c * u - s * v,
  z: -108.53 + s * u + c * v,
});
const along = (x: number, z: number) => c * (x + 293.89) + s * (z + 108.53);
const across = (x: number, z: number) => c * (z + 108.53) - s * (x + 293.89);
type Elevation = (x: number, z: number) => number;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function smooth(t: number) {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
}

// Clip the basin in two at the inner parapets to leave a continuous walk.
function basin(side: number) {
  const ring = [];
  for (let i = 0, j = lakeOutline.length - 1; i < lakeOutline.length; j = i++) {
    const [x, z] = lakeOutline[i],
      [a, b] = lakeOutline[j];
    const d0 = side * across(a, b) - 1.42,
      d1 = side * across(x, z) - 1.42;
    if (d0 > 0 !== d1 > 0) {
      const f = d0 / (d0 - d1);
      ring.push({ x: a + (x - a) * f, z: b + (z - b) * f });
    }
    if (d1 > 0) ring.push({ x, z });
  }
  return ring;
}
export const lakeRings = [
  basin(1),
  basin(-1),
  ...[-1, 1].map((side) => [
    bridgePoint(-14, 1.42 * side),
    bridgePoint(14, 1.42 * side),
    bridgePoint(14, 1.93 * side),
    bridgePoint(-14, 1.93 * side),
  ]),
];

export function shoreDistance(x: number, z: number) {
  if (x < -358 || x > -233 || z < -167 || z > -63) return Infinity;
  let inside = false,
    best = Infinity;
  for (let i = 0, j = lakeOutline.length - 1; i < lakeOutline.length; j = i++) {
    const [a, b] = lakeOutline[j],
      [u, v] = lakeOutline[i];
    const dx = u - a,
      dz = v - b;
    if (b > z !== v > z && x < a + (dx * (z - b)) / dz) inside = !inside;
    const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2);
  }
  return (inside ? -1 : 1) * Math.sqrt(best);
}

export function excludesTree(x: number, z: number) {
  return shoreDistance(x, z) < 1.5 || (Math.abs(along(x, z)) < 19 && Math.abs(across(x, z)) < 3.3);
}

export const deck = (u: number) => 0.82 + 0.038 * u;
export function lakeTerrain(base: Elevation): Elevation {
  const sample: Elevation = (x, z) => {
    const y = base(x, z),
      d = shoreDistance(x, z);
    if (d >= 12) return y;
    const u = along(x, z),
      v = Math.abs(across(x, z));
    const bank = waterLevel + 0.24 + Math.max(-0.8, d * 0.235);
    const grade = bank + (y - bank) * smooth((d - 2) / 10);
    // Raise abutments gently. Extend a level patch past each end so
    // the terrain's triangles and the walking surface meet at the sill.
    const edge = Math.max(v - 2.8, Math.abs(u) - 17, 11.6 - Math.abs(u));
    const target = deck(u) - 0.013;
    return grade + (target - grade) * (1 - smooth(edge / 5));
  };
  // On steep banks sample the same 3 m triangles as campusSurface.
  // Otherwise a player or tree can stand above a concave section.
  return (x, z) => {
    const d = shoreDistance(x, z);
    if (d >= 18 || (x % 3 === 0 && z % 3 === 0)) return sample(x, z);
    const a = Math.floor(x / 3) * 3,
      b = Math.floor(z / 3) * 3,
      f = (x - a) / 3,
      g = (z - b) / 3;
    const h =
      f + g < 1
        ? sample(a, b) * (1 - f - g) + sample(a + 3, b) * f + sample(a, b + 3) * g
        : sample(a + 3, b + 3) * (f + g - 1) + sample(a, b + 3) * (1 - f) + sample(a + 3, b) * (1 - g);
    return d < 15 ? h : h + (sample(x, z) - h) * smooth((d - 15) / 3);
  };
}
export function bridgeWalk(base: Elevation): Elevation {
  return (x, z) => {
    const u = along(x, z);
    if (Math.abs(u) <= 14.3 && Math.abs(across(x, z)) < 1.94) return deck(u);
    return base(x, z);
  };
}

export function paintBridgeAprons(ctx: CanvasRenderingContext2D) {
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (const [u, v] of [
      [13, -2],
      [14.5, -2],
      [19, -0.88],
      [19, 0.88],
      [14.5, 2],
      [13, 2],
    ]) {
      const { x, z } = bridgePoint(u * side, v);
      ctx.lineTo(x, z);
    }
    ctx.closePath();
    ctx.fill();
  }
}
