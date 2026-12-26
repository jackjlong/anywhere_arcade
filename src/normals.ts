import { BufferAttribute, type BufferGeometry } from "three";

/** BufferGeometry.computeVertexNormals for an indexed mesh of plain floats.
 * The same sums in the same order on the raw arrays, so every bit matches. */
export function vertexNormals(geometry: BufferGeometry) {
  const p = geometry.getAttribute("position").array;
  const index = geometry.index!.array;
  const n = new Float32Array(p.length);
  for (let i = 0; i < index.length; i += 3) {
    const a = 3 * index[i],
      b = 3 * index[i + 1],
      c = 3 * index[i + 2];
    const cx = p[c] - p[b],
      cy = p[c + 1] - p[b + 1],
      cz = p[c + 2] - p[b + 2];
    const ax = p[a] - p[b],
      ay = p[a + 1] - p[b + 1],
      az = p[a + 2] - p[b + 2];
    const x = cy * az - cz * ay,
      y = cz * ax - cx * az,
      z = cx * ay - cy * ax;
    n[a] += x;
    n[a + 1] += y;
    n[a + 2] += z;
    n[b] += x;
    n[b + 1] += y;
    n[b + 2] += z;
    n[c] += x;
    n[c + 1] += y;
    n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) {
    const k = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1);
    n[i] *= k;
    n[i + 1] *= k;
    n[i + 2] *= k;
  }
  geometry.setAttribute("normal", new BufferAttribute(n, 3));
}
