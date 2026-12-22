// Distinctive entrances estimated from CU views. Widths follow the mapped
// wall segments. Heights and glazing divisions are visual approximations.
type Point = [number, number, number];
type Face = (color: number, a: Point, b: Point, c: Point, d?: Point) => void;

export function entranceFront(id: number, ground: (x: number, z: number) => number, face: Face) {
  // Local u runs along the facade. Depth is positive towards the visitor.
  function wall(x: number, z: number, dx: number, dz: number) {
    const floor = ground(x, z);
    const at = (u: number, y: number, d: number): Point => [
      x + dx * u - dz * d,
      floor + y,
      z + dz * u + dx * d,
    ];
    const panel = (
      color: number,
      a: number,
      b: number,
      low: number,
      high: number,
      depth: number,
      top = depth,
    ) => face(color, at(a, low, depth), at(b, low, depth), at(b, high, top), at(a, high, top));
    function canopy(w: number, y: number, d: number) {
      panel(0x584c46, -w, w, y, y, -0.15, d);
      panel(0xbdb29f, -w, w, y, y + 0.32, d);
    }
    return { at, panel, canopy };
  }
  if (id === 734712836) {
    // Aerospace, south elevation. A glass slot breaks the projecting fins.
    const { at, panel, canopy } = wall(2315.63, -122.42, 1, -0.006);
    canopy(4, 3.65, 3.3);
    panel(0x675e56, -54, 24, 18, 18.1, -0.5, 2.45);
    panel(0xa59884, -54, 24, 18.1, 18.48, 2.45);
    for (let i = -13; i <= 5; i++) {
      const u = 4 * i;
      if (!i) continue;
      panel(0xd9d0bd, u - 0.56, u + 0.56, 4, 18, 1.02);
      for (const a of [u - 0.56, u + 0.56])
        face(0x968b7e, at(a, 4, 0), at(a, 4, 1.02), at(a, 18, 1.02), at(a, 18, 0));
    }
    for (let i = -2; i < 2; i++) panel(0x243843, i * 1.29, (i + 1) * 1.29, 4, 18, 0.7);
  } else if (id === 99613171) {
    // SEEC, west atrium with two strips of skylights and paired gables.
    const { at, panel, canopy } = wall(2397.76, -88.21, 0.164, 0.986);
    panel(0xa58270, -14, 14, 4.1, 10.5, 3.3, 0.2);
    canopy(14, 3.86, 3.35);
    for (let i = -14; i < 14; i++) {
      for (const low of [4.78, 7.82]) {
        const depth = (h: number) => 3.36 - ((h - 4.1) * 3.1) / 6.4;
        panel(0x213143, i + 0.05, i + 0.95, low, low + 1.96, depth(low), depth(low + 1.96));
      }
    }
    for (const mid of [-7, 7]) {
      face(0xc28c70, at(mid - 7, 10.48, 0.26), at(mid + 7, 10.48, 0.26), at(mid, 15.1, 0.26));
      for (const s of [-1, 1]) {
        const edge = mid + s * 7;
        face(0x81665a, at(edge, 10.47, 0.38), at(edge, 10.47, -7), at(mid, 15.22, -7), at(mid, 15.22, 0.38));
        panel(0x5b3630, mid + s * 0.25, mid + s * 1.94, 10.7, 12.65, 0.36);
      }
    }
    for (const u of [-12, -6, -2, 2, 6, 12]) panel(0xe9d8c4, u - 0.17, u + 0.17, -0.24, 3.93, 0.34);
  } else if (id === 46938886) {
    const { panel, canopy } = wall(831.54, 398.03, -Math.SQRT1_2, Math.SQRT1_2);
    canopy(12, 4.8, 3.4);
    for (let i = -7; i < 7; i++) panel(0x394d58, i * 1.6 + 0.08, (i + 1) * 1.6 - 0.08, 0.06, 4.76, 0.34);
    for (const u of [-12, -6, 6, 12]) panel(0xb39879, u - 0.52, u + 0.52, -0.4, 15.82, 0.45);
  } else if (id === -12098405) {
    // Wolf Law's stone piers, red tiled roof and narrow vertical windows.
    const { panel, at } = wall(723.2, 805.68, -1, 0.006);
    panel(0xc69776, -18.1, 18.1, 13.2, 14.4, 0.17);
    panel(0xb85837, -18.1, 18.1, 14.4, 17.35, 0.34, -5);
    for (const u of [-18.1, 18.1]) face(0xbc906e, at(u, 14.4, 0.34), at(u, 17.35, -5), at(u, 14.4, -5));
    for (let i = -5; i <= 5; i++) {
      const u = i * 3.45;
      panel(0xd2a57c, u - 0.62, u + 0.62, -0.7, 14.4, 0.28);
    }
    face(0xc69776, at(-6.2, 14.4, 0.38), at(6.2, 14.4, 0.38), at(0, 18.6, 0.38));
    for (const u of [-1.32, 0, 1.32]) panel(0x26353a, u - 0.48, u + 0.48, 14.8, 16.1, 0.48);
  }
}
