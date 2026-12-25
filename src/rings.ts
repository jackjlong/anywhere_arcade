type Point = { x: number; z: number };

/** Is a point inside any of the rings? Each ring has a bounding box in front.
 * The margin in x covers rounding where an edge is crossed. */
export function ringSet(rings: Point[][]) {
  const boxes = rings.map((ring) => {
    const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const { x, z } of ring) {
      box.x0 = Math.min(box.x0, x - 1e-6);
      box.x1 = Math.max(box.x1, x + 1e-6);
      box.z0 = Math.min(box.z0, z);
      box.z1 = Math.max(box.z1, z);
    }
    return { ring, ...box };
  });
  /** Tests the point, and with `pad` also the points that far to its four sides. */
  return (x: number, z: number, pad = 0) =>
    boxes.some(
      ({ ring, x0, x1, z0, z1 }) =>
        x + pad >= x0 &&
        x - pad <= x1 &&
        z + pad >= z0 &&
        z - pad <= z1 &&
        (inside(x, z, ring) ||
          (pad > 0 &&
            (inside(x - pad, z, ring) ||
              inside(x + pad, z, ring) ||
              inside(x, z - pad, ring) ||
              inside(x, z + pad, ring)))),
    );
}

function inside(x: number, z: number, ring: Point[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}

/** Trees on a 10 m grid, to find one closer than 10 m without testing them all. */
export function nearSet(trees: Point[]) {
  const cells = new Map<number, Point[]>();
  const key = (i: number, j: number) => (i + 32768) * 65536 + j + 32768;
  const add = (tree: Point) => {
    const k = key(Math.floor(tree.x / 10), Math.floor(tree.z / 10));
    const cell = cells.get(k);
    if (cell) cell.push(tree);
    else cells.set(k, [tree]);
  };
  trees.forEach(add);
  /** Is a tree nearer than a squared distance of at most 100? */
  const near = (x: number, z: number, squared: number) => {
    const ci = Math.floor(x / 10),
      cj = Math.floor(z / 10);
    for (let i = ci - 1; i <= ci + 1; i++)
      for (let j = cj - 1; j <= cj + 1; j++)
        if (cells.get(key(i, j))?.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < squared)) return true;
    return false;
  };
  return { add, near };
}
