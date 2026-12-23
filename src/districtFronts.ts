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
    // CU Events Center, northwest ticket plaza. Aerial shows a polygonal
    // arena with tan walls and a flat roof. Commons has no street elevation,
    // so door-bay counts and canopy depth stay estimates.
    const { at, panel } = wall(831.54, 398.03, -Math.SQRT1_2, Math.SQRT1_2);
    panel(0xb08978, -14.2, 14.2, -0.35, 2.05, 0.22);
    panel(0xc4a07a, -14.2, 14.2, 2.05, 8.55, 0.18);
    panel(0xd8cbb4, -14.2, 14.2, 8.55, 9.05, 0.28);
    panel(0xc4b49a, -14.2, 14.2, 19.4, 20.4, 0.2);
    for (const u of [-13.4, -8.6, 8.6, 13.4]) panel(0xc9a882, u - 0.48, u + 0.48, -0.3, 15.5, 0.42);
    panel(0x2a3338, -7.4, 7.4, 0.08, 4.55, 0.36);
    for (let i = -4; i < 4; i++) panel(0x3d515c, i * 1.82 + 0.08, (i + 1) * 1.82 - 0.08, 0.18, 4.42, 0.4);
    panel(0x1c2428, -1.55, 1.55, 0.12, 3.15, 0.44);
    panel(0x6f675e, -8.1, 8.1, 4.55, 4.72, -0.2, 3.55);
    panel(0xb7aa98, -8.1, 8.1, 4.72, 5.08, 3.55);
    panel(0x8a7d70, -8.1, 8.1, 4.55, 4.72, 3.55);
    for (const u of [-7.6, 7.6]) panel(0xc4a07a, u - 0.22, u + 0.22, 0.05, 4.72, 3.5);
    panel(0xc4a07a, -11.8, -7.4, 0.05, 3.15, 6.2);
    panel(0x2b3840, -11.35, -7.85, 1.15, 2.45, 6.28);
    for (let s = 0; s < 7; s++) {
      const y = 0.02 + s * 0.18,
        d = 3.35 - s * 0.38;
      panel(0xd8cbb4, -5.4, 5.4, y, y + 0.18, d, d - 0.38);
      panel(0xc4b49a, -5.4, 5.4, y + 0.16, y + 0.18, d);
    }
    panel(0xc4a07a, -5.55, -5.25, 0, 1.35, 3.4, 0.7);
    panel(0xc4a07a, 5.25, 5.55, 0, 1.35, 3.4, 0.7);
    // West Ceal Barry Plaza and southwest Flatiron doors share the same
    // sandstone language. Exact bay counts remain unconfirmed.
    const west = wall(828.2, 446.3, -1, 0.01);
    west.panel(0xb08978, -8.8, 8.8, -0.3, 2.0, 0.2);
    west.panel(0xc4a07a, -8.8, 8.8, 2.0, 8.4, 0.16);
    west.panel(0x2a3338, -5.2, 5.2, 0.1, 4.35, 0.34);
    for (let i = -3; i < 3; i++) west.panel(0x3d515c, i * 1.7 + 0.08, (i + 1) * 1.7 - 0.08, 0.2, 4.22, 0.38);
    west.panel(0x6f675e, -5.8, 5.8, 4.35, 4.52, -0.15, 2.8);
    west.panel(0xb7aa98, -5.8, 5.8, 4.52, 4.86, 2.8);
    const sw = wall(837.36, 490.67, 0.698, 0.717);
    sw.panel(0xb08978, -9.4, 9.4, -0.3, 2.0, 0.2);
    sw.panel(0xc4a07a, -9.4, 9.4, 2.0, 8.4, 0.16);
    sw.panel(0x2a3338, -5.6, 5.6, 0.1, 4.35, 0.34);
    for (let i = -3; i < 3; i++) sw.panel(0x3d515c, i * 1.82 + 0.08, (i + 1) * 1.82 - 0.08, 0.2, 4.22, 0.38);
    sw.panel(0x6f675e, -6.2, 6.2, 4.35, 4.52, -0.15, 2.8);
    sw.panel(0xb7aa98, -6.2, 6.2, 4.52, 4.86, 2.8);
    for (const u of [-8.8, 8.8]) sw.panel(0xc9a882, u - 0.42, u + 0.42, -0.25, 12.4, 0.38);
    face(0xc4b49a, at(-14.2, 20.4, 0.28), at(14.2, 20.4, 0.28), at(14.2, 20.4, -0.4), at(-14.2, 20.4, -0.4));
  } else if (id === -12098405) {
    // Wolf Law north approach: sandstone, limestone trim, red tile, tall lights.
    const { panel, at } = wall(723.2, 805.68, -1, 0.006);
    panel(0xc4a07a, -18.1, 18.1, 12.85, 13.25, 0.2);
    panel(0xb85837, -18.1, 18.1, 13.25, 16.55, 0.38, -5.2);
    for (const u of [-18.1, 18.1]) face(0xbc906e, at(u, 13.25, 0.38), at(u, 16.55, -5.2), at(u, 13.25, -5.2));
    panel(0xd8cbb4, -18.1, 18.1, 12.55, 12.88, 0.24);
    for (let i = -5; i <= 5; i++) {
      const u = i * 3.45;
      if (Math.abs(u) < 2.2) continue;
      panel(0xd2a57c, u - 0.58, u + 0.58, -0.55, 13.25, 0.3);
      panel(0xd8cbb4, u - 0.72, u + 0.72, 0.42, 0.62, 0.34);
      for (const [low, high] of [
        [0.7, 3.55],
        [4.15, 7.05],
        [7.55, 10.45],
        [10.9, 12.45],
      ] as const) {
        panel(0xd8cbb4, u - 0.5, u + 0.5, low - 0.12, high + 0.1, 0.33);
        panel(0x2a3a42, u - 0.34, u + 0.34, low, high, 0.36);
      }
    }
    panel(0xc9a882, -2.35, 2.35, -0.2, 4.55, 0.42);
    panel(0xd8cbb4, -2.15, 2.15, 0.05, 4.35, 0.46);
    panel(0x243238, -1.85, 1.85, 0.12, 3.35, 0.5);
    panel(0x1a2428, -0.08, 0.08, 0.12, 3.35, 0.52);
    face(0xc4a07a, at(-2.35, 4.35, 0.5), at(2.35, 4.35, 0.5), at(0, 5.55, 0.5));
    panel(0xd8cbb4, -2.45, 2.45, 4.28, 4.52, 0.52);
    for (const mid of [-11.4, 11.4]) {
      face(0xc9a882, at(mid - 4.3, 13.25, 0.4), at(mid + 4.3, 13.25, 0.4), at(mid, 17.85, 0.4));
      face(0xb85837, at(mid - 4.5, 13.35, 0.22), at(mid, 18.05, 0.22), at(mid + 4.5, 13.35, 0.22));
      panel(0xd8cbb4, mid - 1.55, mid + 1.55, 14.05, 16.35, 0.46);
      for (const u of [mid - 0.85, mid, mid + 0.85]) panel(0x2a3a42, u - 0.28, u + 0.28, 14.25, 16.15, 0.5);
    }
    panel(0xc9a882, -3.4, 3.4, 13.25, 16.9, 0.36);
    face(0xb85837, at(-3.7, 16.7, 0.28), at(0, 19.15, 0.28), at(3.7, 16.7, 0.28));
    panel(0xd8cbb4, -1.15, 1.15, 14.55, 16.35, 0.42);
    panel(0x2a3a42, -0.85, 0.85, 14.75, 16.15, 0.46);
    for (const u of [-0.55, 0.55]) panel(0x3a2c26, u - 0.16, u + 0.16, 17.15, 17.85, 0.4);
    // Southwest courtyard: tall library lights, paired gables, red tile.
    const court = wall(716.66, 835.25, 1, 0.004);
    court.panel(0xc4a07a, -11.2, 11.2, 10.55, 10.9, 0.18);
    court.panel(0xb85837, -11.2, 11.2, 10.9, 13.35, 0.32, -3.6);
    court.panel(0xd8cbb4, -11.2, 11.2, 10.28, 10.58, 0.22);
    for (let i = -4; i <= 4; i++) {
      const u = i * 2.45;
      court.panel(0xd8cbb4, u - 0.62, u + 0.62, 0.35, 9.85, 0.28);
      court.panel(0x2c3d46, u - 0.42, u + 0.42, 0.55, 4.85, 0.32);
      court.panel(0x2c3d46, u - 0.42, u + 0.42, 5.15, 9.55, 0.32);
    }
    for (const mid of [-7.4, 7.4]) {
      face(0xc9a882, court.at(mid - 3.5, 10.9, 0.34), court.at(mid + 3.5, 10.9, 0.34), court.at(mid, 14.55, 0.34));
      court.panel(0xd8cbb4, mid - 1.35, mid + 1.35, 11.35, 13.55, 0.4);
      for (const u of [mid - 0.7, mid + 0.7]) court.panel(0x2c3d46, u - 0.26, u + 0.26, 11.55, 13.35, 0.44);
    }
    const wing = wall(728.06, 844.17, -0.003, 1);
    wing.panel(0xc4a07a, -8.4, 8.4, 10.55, 10.9, 0.18);
    wing.panel(0xb85837, -8.4, 8.4, 10.9, 13.2, 0.3, -3.4);
    for (const u of [-5.6, -2.8, 0, 2.8, 5.6]) {
      wing.panel(0xd8cbb4, u - 0.7, u + 0.7, 0.4, 9.7, 0.26);
      wing.panel(0x2c3d46, u - 0.48, u + 0.48, 0.6, 4.8, 0.3);
      wing.panel(0x2c3d46, u - 0.48, u + 0.48, 5.1, 9.4, 0.3);
    }
    face(0xc9a882, wing.at(-3.3, 10.9, 0.32), wing.at(3.3, 10.9, 0.32), wing.at(0, 14.7, 0.32));
    wing.panel(0xd8cbb4, -1.45, 1.45, 11.4, 13.7, 0.38);
    wing.panel(0x2c3d46, -1.15, 1.15, 11.6, 13.5, 0.42);
  } else if (id === 46938901) {
    // Fiske west entrance: board-formed concrete, sandstone cheeks, recessed glass.
    const { at, panel } = wall(613.48, 567.25, 0.501, 0.865);
    panel(0xb7aa98, -8.6, 8.8, 4.55, 6.35, 0.16);
    panel(0xa89886, -3.15, 3.25, -0.15, 4.55, 0.12);
    panel(0x3a3834, -2.55, 2.65, 0.05, 3.55, -0.55);
    panel(0x1b2428, -1.55, 1.55, 0.08, 2.85, -0.42);
    panel(0x2a383e, -1.42, -0.08, 0.18, 2.72, -0.38);
    panel(0x2a383e, 0.08, 1.42, 0.18, 2.72, -0.38);
    panel(0x9a8d7e, -3.35, 3.45, 3.55, 4.55, 0.55, -0.55);
    panel(0xb7aa98, -3.35, 3.45, 4.55, 4.82, 0.55);
    for (const u of [-2.85, -2.15, -1.45, 1.55, 2.25, 2.95]) panel(0x1a1c1e, u - 0.28, u + 0.28, 1.15, 2.55, 0.18);
    for (let i = 0; i < 8; i++) {
      const low = 0.12 + i * 0.42,
        high = low + 0.38,
        d0 = 2.55 - i * 0.22,
        d1 = d0 - 0.18;
      panel(i % 2 ? 0xb08968 : 0xc4a07a, -8.7, -3.35, low, high, d0, d1);
    }
    panel(0xb7aa98, -8.7, -3.35, 3.55, 5.85, 0.85, 0.18);
    panel(0xc4a07a, 3.45, 8.9, 0.05, 2.15, 0.28);
    for (let i = 0; i < 6; i++)
      panel(i % 2 ? 0xb9866b : 0xa87858, 3.45, 8.9, 0.18 + i * 0.32, 0.46 + i * 0.32, 0.3);
    panel(0xd8cbb4, 3.45, 8.9, 2.15, 2.42, 0.34);
    for (const u of [4.35, 6.15, 7.95]) {
      panel(0x8f9aa0, u - 0.72, u + 0.72, 2.55, 3.85, 0.22);
      panel(0xd5ddd8, u - 0.62, u + 0.62, 2.65, 3.75, 0.26);
    }
    panel(0xb7aa98, 3.45, 8.9, 3.95, 5.55, 0.16);
    panel(0xc4a07a, -7.4, -4.6, -0.05, 0.72, 2.85);
    panel(0xc4a07a, 4.8, 7.8, -0.05, 0.72, 2.55);
    face(0xa89886, at(-8.6, 6.35, 0.16), at(8.8, 6.35, 0.16), at(8.8, 6.35, -1.4), at(-8.6, 6.35, -1.4));
  }
}
