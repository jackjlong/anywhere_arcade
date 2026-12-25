import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  SRGBColorSpace,
  Vector3,
  type Group,
} from "three";
import { projectFinish } from "./worlds/boulder/main-campus/core/norlin.ts";

// Building parts shared by the landmarks that are measured from photographs.

export type Elevation = (x: number, z: number) => number;
export type P2 = [number, number];
export type P3 = [number, number, number];
export type Side = "N" | "S" | "E" | "W";
/** Boxes placed on a facade: `a` runs along the wall and `d` stands out from it. */
export type Wall = (
  m: MeshStandardMaterial,
  a0: number,
  a1: number,
  y0: number,
  y1: number,
  d0: number,
  d1: number,
) => void;

/** Borrow a material from the core campus buildings, which are built first. */
export function campusMaterial(buildings: Group, name: string) {
  const source = buildings.getObjectByName(name);
  if (!(source instanceof Mesh)) throw new Error("Missing campus material source " + name);
  return (source as Mesh<BufferGeometry, MeshStandardMaterial>).material;
}

/** Always a new material: look.ts recolours each one once. */
export const finish = (color: number, roughness: number, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });

export function surface(polygons: P3[][], finish: "sandstone" | "tile") {
  const positions = polygons.flatMap((ring) =>
    ring.slice(2).flatMap((c, i) => {
      const [a, b] = [ring[0], ring[i + 1]];
      // Roof slopes face the sky whichever way round they were listed.
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      return finish === "tile" && up < 0 ? [...a, ...c, ...b] : [...a, ...b, ...c];
    }),
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  projectFinish(geometry, finish);
  return geometry;
}

export function extruded(points: P2[], depth: number, holes: P2[][] = []) {
  const path = <T extends Path>(target: T, ring: P2[]) => {
    ring.forEach(([a, b], i) => (i ? target.lineTo(a, b) : target.moveTo(a, b)));
    target.closePath();
    return target;
  };
  const shape = path(new Shape(), points);
  for (const hole of holes) shape.holes.push(path(new Path(), hole));
  return new ExtrudeGeometry(shape, {
    bevelEnabled: false,
    depth,
  }).toNonIndexed();
}

/** A solid whose north and south faces have the given x,y outline. */
export function crossSection(points: P2[], z0: number, z1: number, holes: P2[][] = []) {
  const geometry = extruded(points, z1 - z0, holes).translate(0, 0, z0);
  projectFinish(geometry, "sandstone");
  return geometry;
}

/** A solid whose east and west faces have the given z,y outline. */
export function lengthSection(points: P2[], x0: number, x1: number, holes: P2[][] = []) {
  const flip = (ring: P2[]) => ring.map(([z, y]): P2 => [-z, y]);
  const geometry = extruded(flip(points), x1 - x0, holes.map(flip))
    .rotateY(Math.PI / 2)
    .translate(x0, 0, 0);
  projectFinish(geometry, "sandstone");
  return geometry;
}

/** Outline of an opening with a round head. */
export const archOutline = (at: number, radius: number, base: number, spring: number, steps = 20): P2[] => [
  [at - radius, base],
  [at + radius, base],
  ...Array.from({ length: steps + 1 }, (_, i): P2 => {
    const angle = (Math.PI * i) / steps;
    return [at + radius * Math.cos(angle), spring + radius * Math.sin(angle)];
  }),
];

export const blockOf = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  crossSection(
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    z0,
    z1,
  );

/** Four equal slopes rising from an eave to a flat cap. */
export function hip(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  eaveY: number,
  slope: number,
  top: number,
  over = 0.35,
) {
  const inset = Math.min((top - eaveY) / slope, (x1 - x0) / 2, (z1 - z0) / 2);
  const low = eaveY - slope * over;
  const high = eaveY + slope * inset;
  const a: P3[] = [
    [x0 - over, low, z0 - over],
    [x1 + over, low, z0 - over],
    [x1 + over, low, z1 + over],
    [x0 - over, low, z1 + over],
  ];
  const b: P3[] = [
    [x0 + inset, high, z0 + inset],
    [x1 - inset, high, z0 + inset],
    [x1 - inset, high, z1 - inset],
    [x0 + inset, high, z1 - inset],
  ];
  return a.map((corner, i) => [corner, b[i], b[(i + 1) % 4], a[(i + 1) % 4]]);
}

export function lettering(
  text: string,
  ink: string,
  ground: string | null,
  width: number,
  spacing: number,
  size = ground ? 62 : 88,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  if (ground) {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, 128);
  }
  ctx.fillStyle = ink;
  ctx.font = `600 ${size}px ${ground ? "Helvetica, Arial, sans-serif" : "Palatino, Times, serif"}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  [...text].forEach((letter, i) => ctx.fillText(letter, width / 2 + (i - (text.length - 1) / 2) * spacing, 68));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({
    map,
    roughness: 0.8,
    transparent: !ground,
    side: DoubleSide,
  });
}

export function masonryKit(
  group: Group,
  {
    glass,
    metal,
    trim: limestone,
    name,
  }: {
    glass: MeshStandardMaterial;
    metal: MeshStandardMaterial;
    trim: MeshStandardMaterial;
    name: string;
  },
) {
  const add = (geometry: BufferGeometry, material: MeshStandardMaterial, name = "") => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const boxes = new Map<MeshStandardMaterial, Matrix4[]>();
  const push = (material: MeshStandardMaterial, matrix: Matrix4) => {
    const batch = boxes.get(material);
    if (batch) batch.push(matrix);
    else boxes.set(material, [matrix]);
  };
  const box = (m: MeshStandardMaterial, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    push(
      m,
      new Matrix4()
        .makeScale(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0))
        .setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
    );
  /** A bar between two points: gutters, rakes, rails and dome ribs. */
  const bar = (m: MeshStandardMaterial, a: P3, b: P3, w: number, h = w) => {
    const from = new Vector3(...a);
    const along = new Vector3(...b).sub(from);
    const length = along.length();
    const dir = along.clone().normalize();
    // Keep the basis right-handed. A mirrored box is lit from the inside.
    const side = dir.clone().cross(new Vector3(0, 1, 0));
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const up = side.clone().cross(dir);
    push(
      m,
      new Matrix4()
        .makeBasis(dir, up, side)
        .scale(new Vector3(length, h, w))
        .setPosition(from.addScaledVector(along, 0.5)),
    );
  };

  // Facade coordinates: `a` runs along the wall and `d` stands out from it.
  const onWall =
    (side: Side, plane: number) =>
    (m: MeshStandardMaterial, a0: number, a1: number, y0: number, y1: number, d0: number, d1: number) => {
      const out = side === "S" || side === "E" ? 1 : -1;
      const p0 = plane + out * d0;
      const p1 = plane + out * d1;
      if (side === "N" || side === "S") box(m, a0, a1, y0, y1, p0, p1);
      else box(m, p0, p1, y0, y1, a0, a1);
    };
  /** Glass set behind a projecting surround, with real mullions. */
  function opening(
    wall: Wall,
    at: number,
    y0: number,
    y1: number,
    width: number,
    {
      trim = 0.26,
      head = trim,
      cols = 2,
      rows = 3,
      frame = limestone,
    }: {
      trim?: number;
      head?: number;
      cols?: number;
      rows?: number;
      frame?: MeshStandardMaterial | null;
    } = {},
  ) {
    const a0 = at - width / 2;
    const a1 = at + width / 2;
    wall(glass, a0, a1, y0, y1, 0.01, 0.05);
    for (const a of [a0, a1]) wall(metal, a - 0.035, a + 0.035, y0, y1, 0.02, 0.1);
    for (const y of [y0, y1]) wall(metal, a0, a1, y - 0.035, y + 0.035, 0.02, 0.1);
    for (let i = 1; i < cols; i++) {
      const a = a0 + (width * i) / cols;
      wall(metal, a - 0.02, a + 0.02, y0, y1, 0.02, 0.085);
    }
    for (let i = 1; i < rows; i++) {
      const y = y0 + ((y1 - y0) * i) / rows;
      wall(metal, a0, a1, y - 0.02, y + 0.02, 0.02, 0.08);
    }
    if (!frame) return;
    wall(frame, a0 - trim, a0, y0, y1, 0, 0.16);
    wall(frame, a1, a1 + trim, y0, y1, 0, 0.16);
    wall(frame, a0 - trim, a1 + trim, y1, y1 + head, 0, 0.17);
    wall(frame, a0 - trim - 0.05, a1 + trim + 0.05, y0 - 0.14, y0, 0, 0.21);
  }
  const course = (m: MeshStandardMaterial, line: P2[], y0: number, y1: number, proud: number) =>
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i];
      box(
        m,
        Math.min(ax, bx) - proud,
        Math.max(ax, bx) + proud,
        y0,
        y1,
        Math.min(az, bz) - proud,
        Math.max(az, bz) + proud,
      );
    });
  const rail = (line: P2[], y: number, height = 0.95) =>
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i];
      for (const h of [0.12, height]) bar(metal, [ax, y + h, az], [bx, y + h, bz], 0.045);
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.24));
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n;
        const z = az + ((bz - az) * k) / n;
        const w = k % 8 ? 0.018 : 0.05;
        box(metal, x - w / 2, x + w / 2, y, y + height, z - w / 2, z + w / 2);
      }
    });

  /** Draw every queued box, one instanced batch per material. */
  const flush = () => {
    const cube = new BoxGeometry(1, 1, 1);
    for (const [material, matrices] of boxes) {
      const mesh = new InstancedMesh(cube, material, matrices.length);
      mesh.name = name;
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  };
  return { add, push, box, bar, onWall, opening, course, rail, flush };
}
