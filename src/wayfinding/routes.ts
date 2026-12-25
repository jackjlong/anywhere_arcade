import { BODY_RADIUS, WALK_LIMITS } from "../motion.ts";

type Point = { x: number; z: number };
type Grounds = { rings: Point[][]; trunks: (Point & { r: number })[]; walks: number[][][] };
type Step = Point & { cost: number; score: number; previous?: Step };

// Keep only the frontier sorted. A better arrival at a discovered cell
// supersedes the previous entry without searching the heap.
function frontier() {
  const heap: Step[] = [];
  function add(step: Step) {
    let i = heap.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent].score <= step.score) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = step;
  }
  function next() {
    const first = heap[0];
    const last = heap.pop();
    if (last && heap.length) {
      let i = 0;
      while (2 * i + 1 < heap.length) {
        let child = 2 * i + 1;
        if (child + 1 < heap.length && heap[child + 1].score < heap[child].score) child++;
        if (last.score <= heap[child].score) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = last;
    }
    return first;
  }
  return { add, next };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const { left, right, top, bottom } = WALK_LIMITS;
const width = right - left + 1;
const index = (x: number, z: number) => (z - top) * width + x - left;
const path = 1,
  open = 2,
  narrow = 3,
  blocked = 4;

// One byte per square metre, built only on the first Walk here. Rasterize
// the same closed edges used for walking, including water and bridge rails.
// A legal start outside a ring cannot cross the marked border into its core.
export function walkingGrid(ground: Grounds) {
  const cells = new Uint8Array(width * (bottom - top + 1)).fill(open);
  // Only close calls need exact geometry, e.g. the diagonal bridge
  // between two rails. Keep these tests local to small groups of cells.
  const nearby = new Map<number, ((x: number, z: number) => boolean)[]>();
  const tile = (x: number, z: number) => index(x >> 3, z >> 3);
  function trace(a: Point, b: Point, radius: number, paving = false) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const length2 = dx * dx + dz * dz || 1;
    const margin = radius + BODY_RADIUS + 0.9;
    const minX = Math.max(left, Math.ceil(Math.min(a.x, b.x) - margin));
    const maxX = Math.min(right, Math.floor(Math.max(a.x, b.x) + margin));
    const minZ = Math.max(top, Math.ceil(Math.min(a.z, b.z) - margin));
    const maxZ = Math.min(bottom, Math.floor(Math.max(a.z, b.z) + margin));
    function distance2(x: number, z: number) {
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / length2));
      return (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2;
    }
    if (!paving) {
      const close = (x: number, z: number) => distance2(x, z) <= (radius + BODY_RADIUS + 0.33) ** 2;
      for (let z = minZ >> 3; z <= maxZ >> 3; z++)
        for (let x = minX >> 3; x <= maxX >> 3; x++) {
          const key = index(x, z);
          const bucket = nearby.get(key);
          if (bucket) bucket.push(close);
          else nearby.set(key, [close]);
        }
    }
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        const d2 = distance2(x, z);
        const i = index(x, z);
        if (paving) {
          if (d2 <= radius * radius) cells[i] = path;
        } else if (d2 <= margin * margin) {
          // A diagonal neighbour is sqrt(2) m away. At its midpoint,
          // a 0.95 m end clearance leaves over 0.6 m to a corner.
          if (d2 < (radius + BODY_RADIUS + 0.53) ** 2) cells[i] = blocked;
          else if (cells[i] !== blocked) cells[i] = narrow;
        }
      }
    }
  }
  for (const line of ground.walks) {
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        [u, v] = line[i];
      trace({ x, z }, { x: u, z: v }, 1.3, true);
    }
  }
  for (const ring of ground.rings) {
    for (let i = 0; i < ring.length; i++) trace(ring[i], ring[(i + 1) % ring.length], 0);
  }
  for (const tree of ground.trunks) trace(tree, tree, tree.r);

  // Round each sample to its cell. The extra 0.9 m margin covers the
  // half-diagonal plus half the sampling stride on a shortcut.
  function clear(a: Point, b: Point) {
    const steps = Math.max(1, Math.ceil(distance(a, b) * 3));
    for (let i = 0; i <= steps; i++) {
      const px = a.x + ((b.x - a.x) * i) / steps;
      const pz = a.z + ((b.z - a.z) * i) / steps;
      const x = Math.round(px),
        z = Math.round(pz);
      if (cells[index(x, z)] < narrow) continue;
      const bucket = nearby.get(tile(x, z));
      if (bucket) for (const close of bucket) if (close(px, pz)) return false;
    }
    return true;
  }

  function turns(from: Point, last: Step) {
    const points: Point[] = [];
    for (let node: Step | undefined = last; node; node = node.previous) points.push({ x: node.x, z: node.z });
    const result: Point[] = [];
    let anchor = from;
    // Leave true bends, but avoid steering the player in single metre
    // zigzags. Check shortcuts locally so we still follow curved walks.
    for (let i = points.length - 1; i >= 0; ) {
      let j = Math.max(0, i - 23);
      while (j < i && !clear(anchor, points[j])) j++;
      anchor = points[j];
      result.push(anchor);
      i = j - 1;
    }
    return result;
  }

  function route(from: Point, goal: Point): Point[] | undefined {
    // Doors are on collision rings. Finish within the arrival radius,
    // keeping the pin itself fixed on the facade.
    const length = distance(from, goal);
    if (length <= 4) return [];
    function approach(point: Point, d: number) {
      return {
        x: goal.x + (3 * (point.x - goal.x)) / d,
        z: goal.z + (3 * (point.z - goal.z)) / d,
      };
    }
    const direct = approach(from, length);
    if (clear(from, direct)) return [direct];
    const queue = frontier();
    const costs = new Map<number, number>();
    function visit(x: number, z: number, cost: number, previous?: Step) {
      if (x < left || x > right || z < top || z > bottom) return;
      const i = index(x, z);
      const cell = cells[i];
      if (cell === blocked) return;
      const total = (previous?.cost ?? 0) + cost * (cell === path ? 1 : cell === open ? 1.25 : 1.8);
      if ((costs.get(i) ?? Infinity) <= total) return;
      costs.set(i, total);
      // Weighted A* favours forward progress over exhaustively proving
      // the shortest walk on long trips between districts.
      const score = total + 1.55 * Math.hypot(goal.x - x, goal.z - z);
      queue.add({ x, z, cost: total, score, previous });
    }
    for (let x = Math.floor(from.x) - 1; x <= Math.ceil(from.x) + 1; x++)
      for (let z = Math.floor(from.z) - 1; z <= Math.ceil(from.z) + 1; z++) {
        const d = Math.hypot(x - from.x, z - from.z);
        // A player stepping away from a wall can be 1.5 m from the
        // first usable cell. Reject seeds across the wall by checking
        // the midpoint with the same buffer used for route shortcuts.
        if (d <= 1.35) visit(x, z, d);
        else if (d <= 1.8) {
          const mid = { x: (from.x + x) / 2, z: (from.z + z) / 2 };
          if (clear(mid, { x, z })) visit(x, z, d);
        }
      }
    // Bound work for enclosed pins and disconnected areas.
    while (costs.size < 175000) {
      const step = queue.next();
      if (!step) break;
      const { x, z, cost } = step;
      if (cost !== costs.get(index(x, z))) continue;
      // Close expanded cells once. Reopening them with a weighted
      // heuristic can revisit an entire stadium wall many times.
      costs.set(index(x, z), -1);
      const range = distance(step, goal);
      if (range <= 3.6) return turns(from, step);
      // Narrow gates such as Baker Hall's bollards can fall between
      // grid columns. Check the continuous final approach directly.
      if (range < 17) {
        const end = approach(step, range);
        if (clear(step, end)) return [...turns(from, step), end];
      }
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) if (dx || dz) visit(x + dx, z + dz, dx && dz ? Math.SQRT2 : 1, step);
    }
    return undefined;
  }
  return { route, clear };
}

// The walker owns movement. Advance only when the turn is reached or a
// short, unobstructed cut is available. Replan if the player takes a detour.
export function followRoute(grid: ReturnType<typeof walkingGrid>, goal: Point) {
  let origin: Point | undefined;
  let points: Point[] | undefined;
  let remaining = 0;
  let checked: Point | undefined;
  function update(from: Point) {
    const next = points?.[0];
    // Avoid rescanning a long, open stretch every animation frame.
    let replan = !origin;
    if (origin && next && checked && distance(checked, from) >= 1.5) {
      checked = { x: from.x, z: from.z };
      replan =
        distance(origin, from) + distance(from, next) > distance(origin, next) + 3 || !grid.clear(from, next);
    }
    if (replan || (origin && !next && distance(origin, from) > 12)) {
      origin = checked = { x: from.x, z: from.z };
      const route = grid.route(from, goal);
      points = route;
      remaining = route?.reduce((sum, p, i) => sum + distance(p, route[i + 1] ?? goal), 0) ?? 0;
    }
    if (points) {
      while (points.length > 1) {
        const d = distance(from, points[0]);
        if (d > 0.55 && !(d <= 4 && grid.clear(from, points[1]))) break;
        origin = points.shift()!;
        remaining -= distance(origin, points[0]);
      }
    }
    const turn = points?.[0] ?? goal;
    return { next: turn, distance: distance(from, turn) + remaining, direct: !points };
  }
  return {
    update,
    get points() {
      return points ?? [];
    },
  };
}
