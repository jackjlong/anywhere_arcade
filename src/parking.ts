// Sparse, stationary vehicles in the marked Euclid and Regent bays.
// Each row uses the corresponding stall spacing and bearing from perimeter.ts.
type Part = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  tint: number,
  yaw?: number,
  pitch?: number,
  roll?: number,
) => void;
type Corner = { x: number; z: number };

export function parking(
  grade: (x: number, z: number) => number,
  box: Part,
  round: Part,
  footprints: Corner[][],
) {
  const paint = [0x982e20, 0x394754, 0xd4d5cf, 0x657277, 0x273541, 0x1b426c, 0x213f3b, 0xceab6b];
  const rubber = 0x1f1e1e,
    glass = 0x253745;
  let serial = 0;
  function row(x: number, z: number, angle: number, stalls: number[]) {
    for (const i of stalls) {
      const n = serial++;
      const cx = x + Math.cos(angle) * 2.75 * i,
        cz = z + Math.sin(angle) * 2.75 * i;
      const yaw = -angle + (n % 3 === 1 ? Math.PI : 0);
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      const wagon = n % 3 === 0,
        color = paint[(n * 5) % paint.length];
      function point(u: number, v: number) {
        return { x: cx + c * u + s * v, z: cz - s * u + c * v };
      }
      footprints.push([point(-0.94, -2.16), point(0.94, -2.16), point(0.94, 2.16), point(-0.94, 2.16)]);
      const y = grade(cx, cz);
      function part(
        u: number,
        v: number,
        h: number,
        w: number,
        d: number,
        height: number,
        tint: number,
        pitch = 0,
      ) {
        const p = point(u, v);
        box(p.x, y + h, p.z, w, height, d, tint, yaw, pitch);
      }
      part(0, 0, 0.5, 1.79, 4.3, 0.34, rubber);
      part(0, 0, 0.72, 1.82, 4.22, 0.48, color);
      part(0, 0, 0.96, 1.74, 4.12, 0.12, color);
      part(0, 0, 0.375, 1.66, 4.33, 0.1, 0x4c5355);
      const top = wagon ? 1.59 : 1.43;
      const rear = wagon ? -1.92 : -1.26;
      part(0, (0.8 + rear) / 2, (top + 0.94) / 2, 1.64, 0.8 - rear, top - 0.94, glass);
      part(
        0,
        1.034,
        (top + 0.98) / 2,
        1.6,
        0.11,
        Math.hypot(0.62, top - 0.98),
        glass,
        -Math.atan2(0.62, top - 0.98),
      );
      part(
        0,
        rear - (wagon ? 0.05 : 0.19),
        (top + 0.98) / 2,
        1.61,
        0.11,
        Math.hypot(wagon ? 0.11 : 0.49, top - 0.98),
        glass,
        wagon ? 0.15 : 0.84,
      );
      part(0, (0.8 + rear) / 2, top, 1.67, 0.96 - rear, 0.09, color);
      part(0, 2.12, 0.68, 0.89, 0.05, 0.26, rubber);
      part(0, -2.122, 0.67, 0.48, 0.04, 0.17, 0xd3d5ce);
      for (const side of [-1, 1]) {
        part(0.615 * side, 2.123, 0.79, 0.44, 0.046, 0.134, 0xffefce);
        part(0.695 * side, -2.123, 0.775, 0.32, 0.048, 0.165, 0xbb2519);
        for (const v of [rear, -0.24, 0.78]) part(0.82 * side, v, (top + 1) / 2, 0.06, 0.092, top - 1, color);
        for (const v of [-1.34, 1.31]) {
          const p = point(side * 0.818, v),
            ground = grade(p.x, p.z);
          round(p.x, ground + 0.31, p.z, 0.322, 0.22, 0.322, rubber, yaw, 0, Math.PI / 2);
          round(p.x, ground + 0.31, p.z, 0.191, 0.235, 0.191, 0x99a1a5, yaw, 0, Math.PI / 2);
        }
      }
    }
  }
  row(66.7, 332.375, Math.PI / 2, [0, 1, 3, 6, 7]);
  row(82.15, 332.375, Math.PI / 2, [1, 4, 5, 7]);
  row(66.7, 371.375, Math.PI / 2, [0, 3, 4, 7, 8]);
  row(189.99, 427.49, 0.625, [1, 3, 4, 7, 8, 10]);
  row(185.98, 433.04, 0.625, [0, 2, 5, 6, 8]);
  row(174, 440.25, 0.625, [1, 4, 6, 9, 10]);
  // Southern end of Regent lot 319, clear of its cross aisle.
  row(397.575, 448.375, Math.PI / 2, [6, 10, 11]);
  row(410.575, 448.375, Math.PI / 2, [7, 8, 11]);
  row(416.575, 448.375, Math.PI / 2, [6, 7, 9]);
}
