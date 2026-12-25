import {
  addBox,
  addCornice,
  addDoors,
  addHip,
  addSouthGable,
  addWalls,
  centroid,
  clipX,
  clipZ,
  elevation,
  pushBay,
  roof,
  square,
  type Bucket,
  type Facade,
  type Pt,
} from "./facade.ts";

type Rhythm = {
  spacing: number;
  w: number;
  h: number;
  sill: number;
  floor: number;
  paired?: boolean;
};

type Spec = {
  stories: number;
  eave: number;
  rise: number;
  wall?: "walls" | "buff" | "rose";
  roof?: "tile" | "slate";
  parapet?: boolean;
  gable?: boolean;
  rhythm: Rhythm;
  skip?: (x: number, z: number) => boolean;
};

type Edge = { x: number; z: number; ax: number; az: number; len: number };

// One flight of front steps. The point is on the wall under the door, and `out`
// points away from the building. `rise` lifts the sill above the ground at the wall.
interface Front {
  hall: string;
  x: number;
  z: number;
  out: [number, number];
  width: number;
  rise: number;
  landing?: number;
  tread?: number;
  cheeks?: boolean;
  look?: "arch" | "portal" | "glass" | "porch" | "pent";
  /** The map has no door here, so this one is drawn as well as the steps. */
  door?: boolean;
}

// Rows without `door` stand on mapped entrances. Clare Small, Crosman, Brackett,
// Aden, Cockerell, Economics, JILA and Carlson follow photographs. A door on CIRES,
// Information Science, University Club, Ramírez and the Admin Center is a guess
// where a mapped walk ends. The other `door` rows are guesses at the middle of
// the longest wall.
export const fronts: Front[] = [
  { hall: "Carlson Gymnasium", x: 178.08, z: -84.97, out: [-1, 0], width: 10.6, rise: 2.15, landing: 1.3, tread: 0.4, cheeks: false },
  { hall: "Department of Economics", x: -305.3, z: 107.8, out: [1, 0], width: 4.4, rise: 0.45, landing: 1.7, look: "portal" },
  { hall: "Department of Economics", x: -305.5, z: 80.7, out: [1, 0], width: 4.4, rise: 1.1, landing: 1.7, look: "portal" },
  { hall: "Museum Collections - Bruce Curtis Building", x: -263, z: 131.9, out: [1, 0], width: 4.2, rise: 0.48, look: "arch" },
  { hall: "Claire Small Arts and Sciences", x: 52.7, z: -191.94, out: [0, 1], width: 4.6, rise: 0.95, landing: 1.6, look: "portal", door: true },
  { hall: "Environmental Design", x: 124.8, z: 163.7, out: [-1, 0], width: 3.6, rise: 0.45 },
  { hall: "Environmental Design", x: 124.9, z: 190.2, out: [-1, 0], width: 3.6, rise: 0.45 },
  { hall: "Environmental Design", x: 125, z: 216, out: [-1, 0], width: 3.6, rise: 0.45 },
  { hall: "Armory Building", x: -260, z: -230.05, out: [0, 1], width: 4.4, rise: 0.48, look: "arch", door: true },
  { hall: "Reed Hall", x: 512.3, z: 312.9, out: [-1, 0], width: 3.2, rise: 0.45 },
  { hall: "Crosman Hall", x: 512.5, z: 279.9, out: [-1, 0], width: 3, rise: 0.62, look: "pent", door: true },
  { hall: "Brackett Hall", x: 487.8, z: 179.2, out: [0, 1], width: 3.4, rise: 0.62, look: "pent" },
  { hall: "Aden Hall", x: 474.2, z: 225.4, out: [1, 0], width: 3.4, rise: 0.75, look: "pent" },
  { hall: "Cockerell Hall", x: 549.1, z: 228.3, out: [1, 0], width: 2.4, rise: 0.3 },
  { hall: "Joint Institute for Lab Astrophysics", x: 184.95, z: 221.73, out: [-1, 0], width: 7, rise: 0.75, landing: 2.2, tread: 0.36 },
  { hall: "Gates Woodruff Women’s Studies Cottage", x: -343.2, z: 62.39, out: [-0.892, 0.452], width: 2.9, rise: 0.48, landing: 1.86, cheeks: false, door: true },
  { hall: "Wardenburg Health Center", x: 179.4, z: 364.78, out: [0, -1], width: 4.6, rise: 0.45, landing: 1.6, look: "glass" },
  { hall: "University Club", x: 38.68, z: 371.81, out: [0.81, 0.587], width: 4, rise: 0.48, look: "arch", door: true },
  { hall: "Department of Information Science", x: 88, z: 201.7, out: [0, 1], width: 4.6, rise: 0.45, look: "glass", door: true },
  { hall: "Continuing Education Building", x: -313.6, z: -243.2, out: [-1, 0], width: 3.6, rise: 0.45, landing: 1.95, look: "porch", door: true },
  { hall: "Cooperative Institute for Research in Environmental Sciences Building", x: -44.4, z: 97.1, out: [1, 0], width: 3.4, rise: 0.45, door: true },
  { hall: "Albert and Vera Ramírez Temporary Building 1", x: 20.05, z: -191, out: [-1, 0], width: 3.6, rise: 0.92, landing: 1.95, look: "porch", door: true },
  { hall: "A&S Office Building 1 (OB1)", x: -233.3, z: -242.3, out: [-1, 0.01], width: 3.6, rise: 0.45, landing: 1.95, look: "porch", door: true },
  { hall: "Institute of Behavioral Science", x: -318.15, z: -296.5, out: [-1, 0], width: 4.6, rise: 0.48, look: "glass", door: true },
  { hall: "University Admin Center", x: 235.7, z: 517.45, out: [-0.6, 0.8], width: 3.6, rise: 0.45, landing: 1.95, look: "porch", door: true },
  { hall: "University Admin Center Annex", x: 196.15, z: 496.5, out: [0.636, -0.772], width: 3.6, rise: 0.3, landing: 1.95, look: "porch", door: true },
];

type WingCut = { axis: "x" | "z"; side: "le" | "ge"; cut: number; drop: number };

// Remaining Main Campus halls that still fall through to the generic shell.
// Footprints stay on the OSM rings. Heights, bay counts and trim are photo estimates.
// Photographs are references, never textures.
export function halls(facade: Facade): boolean {
  const added = fronts.filter((s) => s.door && s.hall === facade.building.name);
  const f: Facade = added.length
    ? {
        ...facade,
        // Same floor rule the mapped doors get, now that there is a door to stand on.
        datum: Math.min(facade.elevationAt(added[0].x, added[0].z), facade.y0 + 2.7),
        building: {
          ...facade.building,
          entrances: [...facade.building.entrances, ...added.map(({ x, z }) => ({ x, z, kind: "main" }))],
        },
      }
    : facade;
  switch (f.building.name) {
    case "Denison Arts and Sciences":
      denison(f);
      break;
    case "Carlson Gymnasium":
      carlson(f);
      break;
    case "Department of Economics":
      economics(f);
      break;
    case "Museum Collections - Bruce Curtis Building":
      curtis(f);
      break;
    case "Claire Small Arts and Sciences":
      clareSmall(f);
      break;
    case "Environmental Design":
      envd(f);
      break;
    case "Armory Building":
      armory(f);
      break;
    case "Reed Hall":
      residence(f, { stories: 3, eave: 10.85, spacing: 3.05, wing: { axis: "z", side: "le", cut: 312.9, drop: 3.6 } });
      break;
    case "Crosman Hall":
      residence(f, { stories: 2, eave: 8.15, spacing: 3.12, wing: { axis: "z", side: "ge", cut: 281.8, drop: 3 } });
      break;
    case "Brackett Hall":
      residence(f, { stories: 2, eave: 8.2, spacing: 3.18, wing: { axis: "x", side: "le", cut: 486, drop: 3 } });
      break;
    case "Aden Hall":
      residence(f, { stories: 2, eave: 8.1, spacing: 3.16, wing: { axis: "z", side: "ge", cut: 227.8, drop: 3 } });
      break;
    case "Cockerell Hall":
      residence(f, { stories: 3, eave: 10.95, spacing: 3.02, wing: { axis: "z", side: "ge", cut: 229.8, drop: 3.6 } });
      break;
    case "Mathematics Building":
      mathematics(f);
      break;
    case "Eaton Humanities":
      eaton(f);
      break;
    case "Gates Woodruff Women’s Studies Cottage":
      cottage(f);
      break;
    case "Duane D-Wing":
      duaneD(f);
      break;
    case "Wardenburg Health Center":
      wardenburg(f);
      break;
    case "University Club":
      universityClub(f);
      break;
    case "Department of Information Science":
      infoScience(f);
      break;
    case "Regent Administrative Building":
      regent(f);
      return true;
    case "Continuing Education Building":
      continuingEd(f);
      break;
    case "Cooperative Institute for Research in Environmental Sciences Building":
      cires(f);
      break;
    case "Albert and Vera Ramírez Temporary Building 1":
      ramirez(f);
      break;
    case "A&S Office Building 1 (OB1)":
      ob1(f);
      break;
    case "Institute of Behavioral Science":
      ibs(f);
      break;
    case "University Admin Center":
      adminCenter(f);
      break;
    case "University Admin Center Annex":
      adminAnnex(f);
      break;
    default:
      return false;
  }
  for (const s of fronts) if (s.hall === f.building.name) frontSteps(f, s);
  addDoors(
    f.doors,
    f.ring,
    f.datum,
    f.building.entrances.filter((e) => e.kind !== "service"),
    f.trim,
    f.glass,
    (x, z) => sillAt(f, x, z),
  );
  return true;
}

function bounds(ring: Pt[]) {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const p of ring) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  return { minX, maxX, minZ, maxZ, w: maxX - minX, d: maxZ - minZ };
}

function area(ring: Pt[]) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i],
      q = ring[(i + 1) % ring.length];
    a += p.x * q.z - q.x * p.z;
  }
  return Math.abs(a / 2);
}

function wallOf(f: Facade, wall: Spec["wall"] = "walls"): Bucket {
  return wall === "buff" ? f.buff : wall === "rose" ? f.rose : f.walls;
}

function roofOf(f: Facade, kind: Spec["roof"] = "tile"): Bucket {
  return kind === "slate" ? f.slate : f.tile;
}

function edges(ring: Pt[]): Edge[] {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, ax: (b.x - a.x) / len, az: (b.z - a.z) / len, len };
  });
}

function longestEdge(ring: Pt[]): Edge {
  return edges(ring).sort((a, b) => b.len - a.len)[0];
}

function faceNear(ring: Pt[], x: number, z: number, minLen = 6): Edge | undefined {
  return edges(ring)
    .filter((e) => e.len >= minLen)
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
}

function clipWing(ring: Pt[], cut: WingCut, wing: boolean): Pt[] {
  const side = wing ? cut.side : cut.side === "le" ? "ge" : "le";
  return cut.axis === "x" ? clipX(ring, cut.cut, side) : clipZ(ring, cut.cut, side);
}

function cover(f: Facade, eave: number, rise: number, spec: Pick<Spec, "parapet" | "gable" | "roof"> = {}, ring = f.ring) {
  const tiles = roofOf(f, spec.roof);
  if (spec.parapet) {
    addCornice(f.trim, ring, eave + 0.55);
    return;
  }
  if (spec.gable) {
    addSouthGable(tiles, ring, eave, rise, 0.48);
    return;
  }
  const box = bounds(ring);
  const fill = area(ring) / Math.max(1, box.w * box.d);
  if (fill > 0.84 || ring.length <= 6) {
    addHip(tiles, ring, eave, rise, 0.72);
    return;
  }
  const alongX = box.w >= box.d;
  const slices = Math.max(2, Math.min(5, Math.round((alongX ? box.w : box.d) / 18)));
  for (let i = 0; i < slices; i++) {
    const t0 = i / slices,
      t1 = (i + 1) / slices;
    const piece = alongX
      ? clipX(clipX(ring, box.minX + box.w * t0, "ge"), box.minX + box.w * t1, "le")
      : clipZ(clipZ(ring, box.minZ + box.d * t0, "ge"), box.minZ + box.d * t1, "le");
    if (piece.length >= 3 && area(piece) > 18) addHip(tiles, piece, eave + i * 0.03, rise, 0.58);
  }
}

function punch(f: Facade, spec: Spec, top: number, ring = f.ring) {
  const { rhythm } = spec;
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length];
    const dx = b.x - a.x,
      dz = b.z - a.z,
      len = Math.hypot(dx, dz);
    if (len < 3.6) continue;
    const x = (a.x + b.x) / 2,
      z = (a.z + b.z) / 2;
    if (spec.skip?.(x, z)) continue;
    const g = elevation(f, x, z, f.datum, dx / len, dz / len);
    const margin = len > 8 ? 1.2 : 0.7;
    const span = len - margin * 2;
    if (span < rhythm.w) continue;
    const count = Math.max(1, Math.round(span / rhythm.spacing));
    const step = span / count;
    for (let k = 0; k < count; k++) {
      const u = margin + step * (k + 0.5) - len / 2;
      const p = g.point(u, 0, 0);
      const ground = f.elevationAt(p.x, p.z) - f.datum;
      const over = lintelAt(f, p.x, p.z) - f.datum;
      for (let floor = 0; floor < spec.stories; floor++) {
        const sill = rhythm.sill + floor * rhythm.floor;
        if (sill + rhythm.h > top - f.datum - 0.35) continue;
        if (sill < ground + 0.2 || sill < over) continue;
        if (rhythm.paired) {
          g.light(u - 0.62, sill, rhythm.w, rhythm.h);
          g.light(u + 0.62, sill, rhythm.w, rhythm.h);
          g.course(f.trim, u, sill - 0.12, 0.11, rhythm.w * 2 + 1.45, 0.13, 0.24);
        } else {
          g.light(u, sill, rhythm.w, rhythm.h);
          g.course(f.trim, u, sill - 0.11, 0.1, rhythm.w + 0.28, 0.12, 0.22);
          g.course(f.trim, u, sill + rhythm.h + 0.08, 0.09, rhythm.w + 0.32, 0.14, 0.2);
        }
      }
    }
  }
}

function academic(f: Facade, spec: Spec) {
  const top = f.datum + spec.eave;
  addWalls(wallOf(f, spec.wall), f.ring, f.y0 - 0.7, spec.parapet ? top + 0.7 : top);
  addCornice(f.trim, f.ring, top);
  cover(f, top, spec.rise, spec);
  punch(f, spec, top);
}

function stack(f: Facade, x: number, z: number, eave: number, arched: boolean, wall: Bucket = f.walls) {
  const h = arched ? 4.7 : 3.55;
  addBox(wall, { x: x - 0.68, y: eave - 0.2, z: z - 0.52 }, { x: 1.36, y: 0, z: 0 }, { x: 0, y: h, z: 0 }, { x: 0, y: 0, z: 1.04 });
  if (arched) {
    for (const dx of [-0.4, 0.4])
      addBox(f.doors, { x: x + dx - 0.16, y: eave + h - 1.42, z: z - 0.56 }, { x: 0.32, y: 0, z: 0 }, { x: 0, y: 0.98, z: 0 }, { x: 0, y: 0, z: 0.12 });
    addBox(f.doors, { x: x - 0.18, y: eave + h - 1.42, z: z - 0.56 }, { x: 0.36, y: 0, z: 0 }, { x: 0, y: 0.98, z: 0 }, { x: 0, y: 0, z: 0.12 });
  }
  addBox(f.trim, { x: x - 0.8, y: eave + h - 0.18, z: z - 0.62 }, { x: 1.6, y: 0, z: 0 }, { x: 0, y: 0.18, z: 0 }, { x: 0, y: 0, z: 1.24 });
  roof(f, x, z, 1.38, 1.08, eave + h, 0.42);
}

function quoins(f: Facade, eave: number, wall: Bucket = f.trim) {
  const box = bounds(f.ring);
  for (const x of [box.minX, box.maxX])
    for (const z of [box.minZ, box.maxZ])
      addBox(wall, { x: x - 0.24, y: f.datum - 0.1, z: z - 0.24 }, { x: 0.48, y: 0, z: 0 }, { x: 0, y: eave - 0.2, z: 0 }, { x: 0, y: 0, z: 0.48 });
}

// The dormitories east of the Rec Center share one plan in the photographs: a
// long block, one low wing with tall windows over basement lights, and where
// they meet a tall chimney and a short attic storey with a second chimney. The
// doors sit beside the wing with no porch. Eave heights are counted in storeys.
function residence(f: Facade, spec: { stories: number; eave: number; spacing: number; wing: WingCut }) {
  const { stories, spacing, wing: cut } = spec;
  const main = clipWing(f.ring, cut, false),
    wing = clipWing(f.ring, cut, true);
  const top = f.datum + spec.eave,
    low = top - cut.drop;
  const blocks: [Pt[], number, number][] = [
    [main, top, 2.2],
    [wing, low, 2],
  ];
  for (const [ring, eave, rise] of blocks) {
    addWalls(f.walls, ring, f.y0 - 0.7, eave);
    tileEdge(f, ring, eave);
    addHip(f.tile, ring, eave, rise, 0.72);
  }
  punch(
    f,
    { stories, eave: spec.eave, rise: 0, rhythm: { spacing, w: 1.08, h: stories > 2 ? 1.62 : 1.78, sill: 0.92, floor: 3.08 } },
    top,
    main,
  );
  const tall = low - f.datum - 3.25;
  punch(f, { stories: 1, eave: low - f.datum, rise: 0, rhythm: { spacing: 4.4, w: 1.9, h: 2.3, sill: tall, floor: 3 } }, low, wing);
  punch(f, { stories: 1, eave: low - f.datum, rise: 0, rhythm: { spacing: 4.4, w: 1.5, h: 0.5, sill: 0.3, floor: 3 } }, low, wing);

  // The attic storey starts at the wing and runs back over the main block.
  const box = bounds(main);
  const back = cut.side === "ge" ? -1 : 1;
  const mid = cut.axis === "x" ? (box.minZ + box.maxZ) / 2 : (box.minX + box.maxX) / 2;
  const block = (from: number, to: number, half: number) => {
    const a = cut.cut + back * Math.min(from, to),
      b = cut.cut + back * Math.max(from, to);
    const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
    return cut.axis === "x" ? rect(lo, mid - half, hi, mid + half) : rect(mid - half, lo, mid + half, hi);
  };
  const attic = block(0.3, 9, 2.7),
    atticTop = top + 3.9;
  addWalls(f.walls, attic, top - 0.2, atticTop);
  tileEdge(f, attic, atticTop, 0.4);
  addHip(f.tile, attic, atticTop, 0.9, 0.42);
  for (const e of edges(attic).filter((e) => e.len > 7)) {
    const g = elevation(f, e.x, e.z, atticTop, e.ax, e.az);
    for (const u of [-1.2, 1.2]) g.light(u, -1.25, 0.62, 0.7);
  }
  for (const [from, to, height] of [
    [0.2, 2.1, atticTop + 2.6],
    [8, 9.4, atticTop + 1.5],
  ]) {
    const shaft = block(from, to, 0.85);
    addWalls(f.walls, shaft, top - 0.2, height, 0.9);
    addWalls(f.tile, block(from - 0.12, to + 0.12, 0.97), height, height + 0.14, 1.1);
    for (const e of edges(shaft)) {
      const g = elevation(f, e.x, e.z, height, e.ax, e.az);
      const slots = e.len > 1.6 ? 3 : 2;
      for (let i = 0; i < slots; i++) g.course(f.doors, (i - (slots - 1) / 2) * 0.46, -1.05, 0.03, 0.24, 0.72, 0.05);
    }
  }
}

/** Shallow tile edge and soffit. These roofs have no stone cornice. */
function tileEdge(f: Facade, ring: Pt[], y: number, depth = 0.7) {
  for (const e of edges(ring))
    if (e.len > 0.8) elevation(f, e.x, e.z, y, e.ax, e.az).course(f.tile, 0, -0.14, depth, e.len + depth * 1.4, 0.15, depth + 0.1);
}

function arch(f: Facade, x: number, z: number, ax: number, az: number, y: number, r: number, band: number) {
  const g = elevation(f, x, z, 0, ax, az);
  const n = g.point(0, 0, 1);
  const o = g.point(0, 0, 0);
  const outward = { x: n.x - o.x, y: 0, z: n.z - o.z };
  const steps = r > 1.4 ? 12 : 8;
  for (let i = 0; i < steps; i++) {
    const a = (i * Math.PI) / steps,
      b = ((i + 1) * Math.PI) / steps;
    const p = (ang: number, rad: number, d: number) => g.point(Math.cos(ang) * rad, y + Math.sin(ang) * rad, d);
    f.doors.face([g.point(0, y, 0.1), p(a, r, 0.1), p(b, r, 0.1)], outward);
    f.trim.face([p(a, r, 0.2), p(a, r + band, 0.2), p(b, r + band, 0.2), p(b, r, 0.2)], outward);
  }
}

function frontAt(f: Facade, x: number, z: number, reach = 1.4) {
  return fronts.find((s) => s.hall === f.building.name && Math.hypot(s.x - x, s.z - z) < reach);
}

/** Door sill height: the landing where there are steps, otherwise the ground. */
export function sillAt(f: Facade, x: number, z: number) {
  const s = frontAt(f, x, z);
  return s ? flight(s, f.elevationAt).sill : f.elevationAt(x, z);
}

/** Height that windows must clear above a door, or -Infinity away from doors. */
function lintelAt(f: Facade, x: number, z: number) {
  let top = -Infinity;
  for (const d of f.building.entrances) {
    const look = frontAt(f, d.x, d.z)?.look;
    const wide = look === "portal" || look === "glass" ? 3.7 : 2.2;
    const tall = look === "portal" ? 6 : look === "arch" ? 5 : look === "pent" ? 4.3 : 3.45;
    if (Math.hypot(x - d.x, z - d.z) < wide) top = Math.max(top, sillAt(f, d.x, d.z) + tall);
  }
  return top;
}

/** Risers of about 15 cm from the sill down to the ground at the foot. */
function flight(s: Front, ground: Facade["elevationAt"]) {
  const at = (d: number) => ground(s.x + s.out[0] * d, s.z + s.out[1] * d);
  const landing = s.landing ?? 1.2,
    tread = s.tread ?? 0.34;
  const sill = at(0.3) + s.rise;
  let count = Math.max(2, Math.round(s.rise / 0.155));
  for (let i = 0; i < 3; i++)
    count = Math.max(2, Math.min(24, Math.round((sill - at(landing + (count - 1) * tread)) / 0.155)));
  const run = landing + (count - 1) * tread;
  return { sill, foot: at(run), landing, tread, count, run };
}

export function frontSteps(f: Facade, s: Front) {
  const { sill, foot, landing, tread, count, run } = flight(s, f.elevationAt);
  const g = elevation(f, s.x, s.z, sill, -s.out[1], s.out[0]);
  // The lowest ground under the flight keeps every block buried on a slope.
  const half = s.width / 2 + 0.34;
  let low = Infinity;
  for (const u of [-half, half])
    for (const d of [0, run]) {
      const p = g.point(u, 0, d);
      low = Math.min(low, f.elevationAt(p.x, p.z) - sill);
    }
  low -= 0.35;
  const riser = (sill - foot) / count;
  for (let k = 0; k < count; k++) {
    const depth = landing + k * tread;
    g.course(f.trim, 0, low, depth, s.width, -k * riser - low, k ? tread + 0.03 : landing);
  }
  if (s.cheeks !== false && count > 2)
    for (const side of [-1, 1]) {
      const u = side * (s.width / 2 + 0.16);
      g.course(f.walls, u, low, run - 0.05, 0.32, -low, run - 0.05);
      g.course(f.trim, u, 0, run, 0.4, 0.09, run);
    }
  if (count > 2) {
    const u = s.width > 8 ? s.width / 6 : s.width / 2 - 0.1;
    const end = run + 0.12,
      drop = foot - sill;
    for (const side of [-1, 1]) {
      g.course(f.doors, side * u, 0, landing - 0.1, 0.05, 0.92, 0.05);
      g.course(f.doors, side * u, drop - 0.1, end, 0.05, 1.02, 0.05);
      const a = g.point(side * u - 0.025, 0.88, landing - 0.15),
        b = g.point(side * u - 0.025, drop + 0.88, end),
        w = g.point(side * u + 0.025, 0.88, landing - 0.15);
      addBox(f.doors, a, { x: w.x - a.x, y: 0, z: w.z - a.z }, { x: 0, y: 0.05, z: 0 }, { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z });
    }
  }
  if (s.look === "arch") arch(f, s.x, s.z, -s.out[1], s.out[0], sill + 3.38, 1.3, 0.32);
  if (s.look === "portal") portal(f, g, s.hall === "Department of Economics" ? 0.65 : 0);
  if (s.look === "glass") {
    for (const u of [-2.05, 2.05]) {
      g.light(u, 0.12, 0.98, 2.68);
      g.course(f.trim, u + Math.sign(u) * 0.68, -0.05, 0.2, 0.24, 2.92, 0.22);
    }
    g.course(f.trim, 0, 2.87, 0.24, 5.7, 0.38, 0.26);
  }
  if (s.look === "porch") {
    // Guessed gabled hood on two plain posts, standing on the landing.
    for (const u of [-1.55, 1.55]) g.course(f.trim, u, 0, 1.8, 0.18, 3.5, 0.18);
    g.course(f.trim, 0, 3.5, 1.9, 3.7, 0.2, 1.9);
    const p = (u: number, h: number, d: number) => g.point(u, h, d);
    const front = { x: s.out[0], y: 0, z: s.out[1] };
    f.trim.face([p(-1.85, 3.7, 1.88), p(1.85, 3.7, 1.88), p(0, 4.55, 1.88)], front);
    for (const side of [-1, 1]) {
      const over = side * 2.05;
      const up = { x: -s.out[1] * side, y: 1.6, z: s.out[0] * side };
      f.tile.face([p(over, 3.66, 0), p(over, 3.66, 2.1), p(0, 4.68, 2.1), p(0, 4.68, 0)], up);
      f.trim.face([p(over, 3.6, 0), p(over, 3.6, 2.1), p(0, 4.62, 2.1), p(0, 4.62, 0)], { x: -up.x, y: -up.y, z: -up.z });
    }
  }
  if (s.look === "pent") {
    // The low wing's tile roof carries on as a small pent over the door.
    const p = (u: number, h: number, d: number) => g.point(u, h, d);
    const w = s.width / 2 + 0.2;
    const up = { x: s.out[0], y: 1.6, z: s.out[1] };
    f.tile.face([p(-w, 3.62, 1.35), p(w, 3.62, 1.35), p(w, 4.2, 0), p(-w, 4.2, 0)], up);
    f.trim.face([p(-w, 3.5, 1.35), p(w, 3.5, 1.35), p(w, 3.5, 0), p(-w, 3.5, 0)], { x: 0, y: -1, z: 0 });
    g.course(f.trim, 0, 3.5, 1.35, w * 2, 0.12, 0.08);
    for (const side of [-1, 1])
      f.walls.face([p(side * w, 3.5, 0), p(side * w, 3.5, 1.35), p(side * w, 3.62, 1.35), p(side * w, 4.2, 0)], {
        x: -s.out[1] * side,
        y: 0,
        z: s.out[0] * side,
      });
  }
}

/** Rusticated limestone arch with a fan light, from the Clare Small and Economics photographs. */
function portal(f: Facade, g: ReturnType<typeof elevation>, d: number) {
  const r = 1.48,
    spring = 3.4;
  for (const side of [-1, 1])
    for (let k = 0; k < 8; k++) {
      const wide = k % 2 ? 0.86 : 0.62;
      g.course(f.trim, side * (r + wide / 2), (k * spring) / 8 + 0.02, d + 0.3, wide, spring / 8 - 0.04, 0.32);
    }
  const o = g.point(0, 0, 0),
    n = g.point(0, 0, 1),
    t = g.point(1, 0, 0);
  const dir = (u: number, h: number, out: number) => ({
    x: (t.x - o.x) * u + (n.x - o.x) * out,
    y: h,
    z: (t.z - o.z) * u + (n.z - o.z) * out,
  });
  const at = (a: number, rad: number, depth: number) => g.point(Math.cos(a) * rad, spring + Math.sin(a) * rad, d + depth);
  const stones = 11,
    front = dir(0, 0, 1);
  for (let k = 0; k < stones; k++) {
    const a = (k * Math.PI) / stones + 0.012,
      b = ((k + 1) * Math.PI) / stones - 0.012,
      mid = (a + b) / 2;
    const far = k % 2 ? r + 0.72 : r + 0.95;
    const deep = k === 5 ? 0.4 : 0.3;
    f.trim.face([at(a, r, deep), at(b, r, deep), at(b, far, deep), at(a, far, deep)], front);
    f.trim.face([at(a, far, deep), at(b, far, deep), at(b, far, 0), at(a, far, 0)], dir(Math.cos(mid), Math.sin(mid), 0));
    f.trim.face([at(a, r, deep), at(b, r, deep), at(b, r, -d), at(a, r, -d)], dir(-Math.cos(mid), -Math.sin(mid), 0));
    f.trim.face([at(a, r, deep), at(a, far, deep), at(a, far, 0), at(a, r, 0)], dir(Math.sin(mid), -Math.cos(mid), 0));
    f.trim.face([at(b, r, deep), at(b, far, deep), at(b, far, 0), at(b, r, 0)], dir(-Math.sin(mid), Math.cos(mid), 0));
    f.doors.face([at(a - 0.012, r, 0.13), at(b + 0.012, r, 0.13), g.point(0, spring, d + 0.13)], front);
    if (k) {
      const e = (k * Math.PI) / stones;
      const s = 0.02 / r;
      f.trim.face([at(e - s, r, 0.15), at(e + s, r, 0.15), g.point(0.02, spring + 0.1, d + 0.15), g.point(-0.02, spring + 0.1, d + 0.15)], front);
    }
  }
}

/** Thin stone string course, broken at the doors. addCornice is an eave and stands 87 cm proud. */
function belt(f: Facade, y: number, height = 0.24, depth = 0.13) {
  for (const e of edges(f.ring)) {
    if (e.len < 0.8) continue;
    const g = elevation(f, e.x, e.z, y, e.ax, e.az);
    const gaps = f.building.entrances
      .map((d) => ({ d, u: (d.x - e.x) * e.ax + (d.z - e.z) * e.az, off: Math.abs((d.x - e.x) * e.az - (d.z - e.z) * e.ax) }))
      .filter(({ d, u, off }) => off < 1 && Math.abs(u) < e.len / 2 && y < lintelAt(f, d.x, d.z) - 0.05)
      .sort((a, b) => a.u - b.u);
    let from = -e.len / 2;
    for (const u of [...gaps.map((gap) => gap.u), Infinity]) {
      const to = Math.min(u - 1.4, e.len / 2 + depth);
      if (to > from) g.course(f.trim, (from + to) / 2, 0, depth, to - from, height, depth + 0.05);
      from = u + 1.4;
    }
  }
}

function colonnade(f: Facade, face: Edge, count: number, height: number, spacing: number) {
  const base = f.elevationAt(face.x, face.z);
  const top = f.datum + height - base;
  const g = elevation(f, face.x, face.z, base, face.ax, face.az);
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) / 2) * spacing;
    g.course(f.trim, u, -0.35, 1.85, 0.62, top + 0.35, 0.62);
    g.course(f.trim, u, top - 0.18, 1.9, 0.82, 0.22, 0.72);
  }
  g.course(f.trim, 0, top, 2.05, (count - 1) * spacing + 1.4, 0.28, 2.05);
}

// Collegiate Gothic beige brick, terra-cotta trim, arched lights, buttresses
// and a castellated parapet. CU notes the east face kept a temporary red brick.
function denison(f: Facade) {
  const eave = f.datum + 8.85;
  addWalls(f.buff, f.ring, f.y0 - 0.7, eave + 0.85);
  addCornice(f.trim, f.ring, eave);
  addCornice(f.trim, f.ring, eave + 0.62);
  punch(f, { stories: 2, eave: 8.85, rise: 0, parapet: true, rhythm: { spacing: 2.85, w: 0.92, h: 2.15, sill: 1.12, floor: 3.48 } }, eave);
  const east = edges(f.ring)
    .filter((e) => e.x > -210 && e.len > 8)
    .sort((a, b) => b.len - a.len)[0];
  if (east) {
    const g = elevation(f, east.x, east.z, f.datum, east.ax, east.az);
    g.course(f.rose, 0, 0, 0.04, east.len - 0.4, 8.85, 0.08);
  }
  for (const face of edges(f.ring).filter((e) => e.len > 7.5)) {
    const g = elevation(f, face.x, face.z, f.datum, face.ax, face.az);
    const bays = Math.max(2, Math.round((face.len - 2.2) / 3.05));
    for (let i = 0; i < bays; i++) {
      const u = (i - (bays - 1) / 2) * 3.02;
      g.light(u, 1.18, 0.78, 1.85);
      g.light(u, 4.72, 0.84, 2.38);
      arch(f, face.x + face.ax * u, face.z + face.az * u, face.ax, face.az, f.datum + 7.1, 0.48, 0.16);
      g.course(f.trim, u, 0, 0.14, 0.42, 8.7, 0.32);
    }
    for (let i = -3; i <= 3; i++) g.course(f.trim, i * 1.22, 8.85, 0.18, 0.42, 0.88, 0.28);
  }
  const box = bounds(f.ring);
  for (const x of [box.minX + 0.4, box.maxX - 0.4])
    for (const z of [box.minZ + 0.4, box.maxZ - 0.4])
      addBox(f.trim, { x: x - 0.28, y: f.datum - 0.1, z: z - 0.28 }, { x: 0.56, y: 0, z: 0 }, { x: 0, y: 9.55, z: 0 }, { x: 0, y: 0, z: 0.56 });
  addWalls(f.trim, f.ring, eave + 0.62, eave + 1.38, 0.3);
}

// West stair, three limestone arches, rose ashlar, tile hips, flanking
// wings and tall gym lights on the gable ends.
function carlson(f: Facade) {
  const eave = f.datum + 14.15;
  academic(f, {
    stories: 3,
    eave: 14.15,
    rise: 3.15,
    wall: "rose",
    rhythm: { spacing: 3.85, w: 1.42, h: 2.55, sill: 1.22, floor: 3.55 },
    skip: (x, z) => x < 179.2 && z > -98 && z < -72,
  });
  const west: Edge = { x: 178.08, z: -84.97, ax: 0, az: -1, len: 10.8 };
  {
    const g = elevation(f, west.x, west.z, f.datum, west.ax, west.az);
    const rise = sillAt(f, west.x, west.z) - f.datum;
    for (const u of [-3.3, 0, 3.3]) {
      for (const s of [-1, 1]) g.course(f.trim, u + s * 1.24, rise, 0.24, 0.28, 6.75, 0.32);
      if (u !== 0) g.course(f.doors, u, rise, 0.12, 2.1, 3.05, 0.14);
      g.light(u, rise + 3.55, 1.55, 3.1);
      arch(f, west.x + west.ax * u, west.z + west.az * u, west.ax, west.az, f.datum + rise + 6.75, 1.22, 0.3);
      g.course(f.trim, u, 10.85, 0.16, 0.82, 0.95, 0.18);
    }
    g.course(f.trim, 0, 13.15, 0.22, 10.6, 0.3, 0.36);
    for (const u of [-5.1, 5.1]) g.course(f.trim, u, 0, 0.18, 0.45, 13.6, 0.42);
  }
  for (const side of [-1, 1]) {
    const wing = edges(f.ring)
      .filter((e) => e.x < 186 && e.x > 176 && Math.abs(e.z + 84) > 8 && e.len > 6)
      .sort((a, b) => b.len - a.len)[side < 0 ? 0 : 1];
    if (!wing) continue;
    const w = elevation(f, wing.x, wing.z, f.datum, wing.ax, wing.az);
    w.light(0, 5.45, 1.58, 4.7);
    arch(f, wing.x, wing.z, wing.ax, wing.az, f.datum + 10.15, 0.95, 0.22);
  }
  const box = bounds(f.ring);
  const north = clipZ(f.ring, box.minZ + 16, "le");
  const south = clipZ(f.ring, box.maxZ - 16, "ge");
  if (north.length >= 3) addSouthGable(f.tile, north, eave, 2.55, 0.38);
  if (south.length >= 3) addSouthGable(f.tile, south, eave, 2.55, 0.38);
  for (const face of edges(f.ring).filter((e) => (e.z < box.minZ + 1.2 || e.z > box.maxZ - 1.2) && e.len > 10)) {
    const g = elevation(f, face.x, face.z, f.datum, face.ax, face.az);
    for (const u of [-3.4, 3.4]) {
      g.light(u, 4.85, 1.72, 6.4);
      arch(f, face.x + face.ax * u, face.z + face.az * u, face.ax, face.az, f.datum + 11.25, 0.92, 0.22);
    }
  }
}

// Klauder memorial hall: limestone quoins, tall sash, belt courses, arched
// entries, chimneys and a gable roof over the OSM north-south bar.
function economics(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.55,
    rise: 3.05,
    gable: true,
    rhythm: { spacing: 3.22, w: 1.14, h: 2.32, sill: 1.18, floor: 3.28 },
    skip: (x) => x > -307.2,
  });
  quoins(f, 11.55);
  for (const h of [3.62, 7.05, 10.62]) belt(f, f.datum + h);
  for (const door of f.building.entrances.filter((e) => e.kind === "main")) {
    const face = faceNear(f.ring, door.x, door.z, 8);
    if (!face) continue;
    // The projecting bay opens over the door; the limestone arch sits on its face.
    const sill = sillAt(f, door.x, door.z);
    const g = elevation(f, door.x, door.z, sill, face.ax, face.az);
    const top = f.datum + 11.35 - sill;
    for (const s of [-1, 1]) g.course(f.walls, s * 2.35, -1.4, 0.65, 1.7, 6.4, 0.85);
    g.course(f.walls, 0, 4.9, 0.65, 6.4, top - 4.9, 0.85);
    for (const s of [-1, 1]) g.course(f.walls, s * 1.2, 4.3, 0.65, 0.62, 0.62, 0.85);
    addSouthGable(f.tile, square({ x: door.x + 0.4, z: door.z }, 6.6), f.datum + 11.55, 2.15, 0.32);
  }
  stack(f, -314.1, 82.4, f.datum + 11.55, true);
  stack(f, -314.1, 96.2, f.datum + 11.55, true);
  stack(f, -314.1, 110.4, f.datum + 11.55, true);
  const wing = clipZ(f.ring, 108.2, "ge");
  if (wing.length >= 3) addHip(f.tile, wing, f.datum + 8.35, 2.15, 0.5);
}

function curtis(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.75,
    rise: 2.75,
    rhythm: { spacing: 3.05, w: 1.08, h: 2.15, sill: 1.06, floor: 3.4 },
  });
  stack(f, -286.1, 132.2, f.datum + 11.75, true);
  stack(f, -274.4, 132.2, f.datum + 11.75, true);
  quoins(f, 11.75);
  const west = clipX(f.ring, -305.4, "le");
  if (west.length >= 3) {
    addHip(f.tile, west, f.datum + 9.15, 2.05, 0.5);
    const face = longestEdge(west);
    const w = elevation(f, face.x, face.z, f.datum, face.ax, face.az);
    w.light(0, 2.15, 2.4, 4.6);
    arch(f, face.x, face.z, face.ax, face.az, f.datum + 6.75, 1.25, 0.22);
  }
}

// South front from two photographs: seven window bays west and east of a
// rusticated arch, each a limestone strip with a stone panel between floors,
// over a stone plinth with basement lights. The stair tower fills the
// south-west bump of the footprint. The other sides repeat the window rows.
function clareSmall(f: Facade) {
  const door = { x: 52.7, z: -191.94 };
  const base = f.elevationAt(door.x, door.z);
  const eave = 12.35;
  addWalls(f.walls, f.ring, f.y0 - 0.7, base + eave);
  tileEdge(f, f.ring, base + eave);
  addHip(f.tile, rect(34.4, -209, 100, -191.94), base + eave, 2.65, 0.7);
  addHip(f.tile, rect(69.3, -212.2, 100, -196), base + eave, 2.4, 0.7);
  punch(
    { ...f, datum: base - 4.9 },
    {
      stories: 3,
      eave: eave + 4.9,
      rise: 0,
      rhythm: { spacing: 3.45, w: 1.3, h: 2.4, sill: 3.2, floor: 4.9 },
      skip: (x, z) => (z > -193 && x > 39) || (x < 40 && z > -195),
    },
    base + eave,
  );
  const g = elevation(f, door.x, door.z, base, -1, 0);
  // Local u runs west, so the bays east of the door are negative.
  const bays = [5, 8.4, 11.8, ...Array.from({ length: 13 }, (_, i) => -5 - i * 3.4)];
  for (const u of bays) {
    if (door.x - u > 98.6) continue;
    const grade = f.elevationAt(door.x - u, -191.4) - base;
    g.course(f.trim, u, 2.75, 0.1, 1.78, 8.75, 0.12);
    g.light(u, 3.2, 1.35, 2.3);
    g.light(u, 8.1, 1.35, 3.05);
    if (grade > -1.2) {
      g.course(f.trim, u, 0.2, 0.1, 1.72, 1.4, 0.12);
      g.light(u, 0.4, 1.25, 1);
    } else {
      g.course(f.trim, u, -1.9, 0.1, 1.78, 3.2, 0.12);
      g.light(u, -1.7, 1.35, 2.6);
    }
  }
  g.course(f.trim, 7.7, 2.02, 0.12, 10.9, 0.2, 0.14);
  g.course(f.trim, -24.7, 2.02, 0.12, 45, 0.2, 0.14);
  // Square window between two carved shields above the arch.
  g.course(f.trim, 0, 9.05, 0.12, 2.1, 2.2, 0.14);
  g.light(0, 9.4, 1.45, 1.5, 0.02);
  for (const u of [-1.95, 1.95])
    for (const [w, h] of [
      [0.78, 0.8],
      [0.52, 1.2],
    ])
      g.course(f.trim, u, 10.2 - h / 2, 0.2, w, h, 0.22);

  const tower = rect(34, -194.3, 39.5, -188.62),
    top = base + 18.2;
  addWalls(f.walls, tower, f.y0 - 0.7, top);
  tileEdge(f, tower, top, 0.45);
  addHip(f.tile, tower, top, 0.9, 0.45);
  for (const e of edges(tower)) {
    const w = elevation(f, e.x, e.z, base, e.ax, e.az);
    const front = e.az === 0 && e.z > -190;
    w.course(f.trim, 0, 16.05, 0.12, e.len, 0.24, 0.14);
    for (const u of [-1.15, 1.15]) {
      w.course(f.trim, u, 16.4, 0.1, 1.05, 1.3, 0.12);
      w.light(u, 16.6, 0.66, 0.9);
      if (!front && e.x > 35) continue;
      w.course(f.trim, u, 3.1, 0.1, 1.02, 12.3, 0.12);
      for (const [y, h] of [
        [3.4, 2.4],
        [7.5, 1.7],
        [10.6, 1.7],
        [13.4, 1.6],
      ])
        w.light(u, y, 0.68, h);
    }
  }
  stack(f, 38.6, -193, top, false);
  stack(f, 92.4, -200.2, base + eave, true);
}

function envd(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.05,
    rise: 1.55,
    rhythm: { spacing: 2.88, w: 1.48, h: 1.78, sill: 1.02, floor: 3.22 },
  });
  belt(f, f.datum + 3.55);
  belt(f, f.datum + 7.15);
}

// Fieldstone drill hall: flat roof, stepped parapet and a segmental south arch.
function armory(f: Facade) {
  const eave = f.datum + 11.65;
  addWalls(f.walls, f.ring, f.y0 - 0.7, eave + 1.15);
  addCornice(f.trim, f.ring, eave);
  addWalls(f.trim, f.ring, eave + 0.55, eave + 1.15, 0.32);
  punch(f, { stories: 3, eave: 11.65, rise: 0, parapet: true, rhythm: { spacing: 3.15, w: 0.92, h: 2.05, sill: 1.22, floor: 3.28 }, skip: (x, z) => z > -236 && x < -258 }, eave);
  const south = edges(f.ring)
    .filter((e) => e.z > -232 && e.len > 8)
    .sort((a, b) => b.len - a.len)[0] ?? longestEdge(f.ring);
  const g = elevation(f, south.x, south.z, f.datum, south.ax, south.az);
  for (const u of [-south.len / 2 + 0.75, south.len / 2 - 0.75]) g.course(f.trim, u, 0, 0.16, 0.74, 12.55, 0.44);
  const box = bounds(f.ring);
  for (const [dz, h] of [
    [0.2, 1.15],
    [1.4, 1.85],
    [2.6, 2.55],
  ] as const) {
    addBox(
      f.walls,
      { x: (box.minX + box.maxX) / 2 - 2.55, y: eave + 1.15, z: box.maxZ - dz },
      { x: 5.1, y: 0, z: 0 },
      { x: 0, y: h, z: 0 },
      { x: 0, y: 0, z: 0.42 },
    );
  }
}

function mathematics(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 12.25,
    rise: 2.35,
    rhythm: { spacing: 3.35, w: 1.24, h: 1.48, sill: 1.1, floor: 3.38 },
    skip: (x, z) => z > 100 && z < 112 && x > 516 && x < 550,
  });
  const curve = clipX(f.ring, 523.8, "le");
  if (curve.length >= 3) {
    addHip(f.tile, curve, f.datum + 10.55, 1.15, 0.48);
    punch(
      f,
      { stories: 3, eave: 10.55, rise: 1.15, rhythm: { spacing: 3.15, w: 1.05, h: 1.22, sill: 1.15, floor: 3.15 } },
      f.datum + 10.55,
      curve,
    );
  }
  const plaza =
    edges(f.ring)
      .filter((e) => e.z > 103 && e.z < 112 && e.len > 16)
      .sort((a, b) => b.len - a.len)[0] ?? { x: 532.4, z: 104.9, ax: 1, az: 0, len: 34 };
  const g = elevation(f, plaza.x, plaza.z, f.datum, plaza.ax, plaza.az);
  const bays = Math.max(8, Math.round(plaza.len / 3.05));
  colonnade(f, plaza, bays + 1, 3.85, 3.05);
  for (let i = 0; i < bays; i++) {
    const u = (i - (bays - 1) / 2) * 3.05;
    g.light(u, 5.45, 1.18, 1.48);
    g.light(u, 8.95, 1.18, 1.48);
  }
  roof(f, plaza.x, plaza.z - 1.45, plaza.len + 1.3, 4.35, f.datum + 4.65, 0.55);
  const tower = square({ x: 560.4, z: 92.2 }, 5.4);
  addWalls(f.walls, tower, f.datum - 0.3, f.datum + 23.65);
  addCornice(f.trim, tower, f.datum + 23.65);
  addWalls(f.trim, tower, f.datum + 23.65, f.datum + 24.35, 0.26);
  addHip(f.tile, tower, f.datum + 24.35, 0.55, 0.28);
  for (const side of [-1, 1]) {
    for (const y of [18.85, 21.15]) {
      pushBay(f.glass, 560.4 + side * 2.75, f.datum + y, 92.2, 0, side, -side, 0, 0.72, 0.95, 1);
      pushBay(f.glass, 560.4, f.datum + y, 92.2 + side * 2.75, side, 0, 0, -side, 0.72, 0.95, 1);
    }
  }
}

// Two photographs, of the south front and from the east. A tile pent runs above
// two storeys of windows, with a low third storey set back behind it. The south
// entry is a flat limestone frame. At the east end a sandstone drum stands
// against a plain gable, and the disc-capped tower rises beside the entry. The
// north and west sides are not photographed and repeat the window rows.
function eaton(f: Facade) {
  const y = f.datum,
    pent = 8,
    eave = 11.3,
    ridge = 15.4;
  const main = clipX(f.ring, -67.3, "le"),
    east = clipX(f.ring, -67.3, "ge");
  addWalls(f.walls, main, f.y0 - 0.7, y + pent);
  tileEdge(f, main, y + pent, 0.55);
  addHip(f.tile, main, y + pent, 1.1, 0.6);
  punch(
    f,
    {
      stories: 2,
      eave: pent,
      rise: 0,
      rhythm: { spacing: 2.95, w: 1.1, h: 1.8, sill: 1.5, floor: 3.45 },
      skip: (x, z) => x > -67.5 || (z > -44 && x > -84),
    },
    y + pent,
    main,
  );

  // Set-back storey and roof. The part over the entry stands forward and higher.
  const mid = -58,
    north = -69.6;
  for (const [x0, x1, south, up] of [
    [-103.4, -83.9, -46.3, 0],
    [-83.9, -62.8, -45, 0.35],
  ]) {
    const top = y + eave + up,
      peak = y + ridge + up;
    const block = rect(x0, north, x1, south);
    addWalls(f.walls, block, y + pent, top);
    tileEdge(f, block, top, 0.5);
    const lip = 0.6,
      hip = up ? x0 : x0 + 9;
    const p = (x: number, h: number, z: number) => ({ x, y: h, z });
    const left = up ? x0 : x0 - lip;
    f.tile.face([p(left, top, south + lip), p(x1, top, south + lip), p(x1, peak, mid), p(hip, peak, mid)], { x: 0, y: 1, z: 1 });
    f.tile.face([p(left, top, north - lip), p(x1, top, north - lip), p(x1, peak, mid), p(hip, peak, mid)], { x: 0, y: 1, z: -1 });
    const side = [p(left, top, south + lip), p(left, top, north - lip), p(hip, peak, mid)];
    if (up) f.walls.face(side, { x: -1, y: 0, z: 0 });
    else f.tile.face(side, { x: -1, y: 1, z: 0 });
    if (up) f.walls.face([p(x1, top, south), p(x1, top, north), p(x1, peak - 0.2, mid)], { x: 1, y: 0, z: 0 });
    for (const [z, ax] of [
      [south, -1],
      [north, 1],
    ]) {
      const g = elevation(f, (x0 + x1) / 2, z, y, ax, 0);
      const count = up ? 5 : 7;
      // The tower covers the east end of the forward part.
      const shift = up ? -2 * ax : 0;
      for (let k = 0; k < count; k++) {
        const u = (k - (count - 1) / 2) * 2.75 + shift;
        g.course(f.trim, u, 9.12 + up, 0.09, 1.2, 1.25, 0.12);
        g.light(u, 9.25 + up, 0.82, 0.98);
      }
    }
  }
  const gable = elevation(f, -62.8, mid, y, 0, 1);
  for (const u of [-1.1, 0, 1.1]) gable.course(f.doors, u, 13.1, 0.06, 0.7, 1, 0.1);

  // East drum, with a smaller glazed drum and a tile half cone behind its parapet.
  addWalls(f.walls, east, f.y0 - 0.7, y + 9.2);
  for (const h of [1.1, 8.95]) for (const e of edges(east))
    if (e.x > -62 && e.len > 0.8) elevation(f, e.x, e.z, y + h, e.ax, e.az).course(f.trim, 0, 0, 0.12, e.len + 0.1, 0.26, 0.2);
  const lid = centroid(east);
  east.forEach((a, n) => {
    const b = east[(n + 1) % east.length];
    f.slate.face([{ ...a, y: y + 9.1 }, { ...b, y: y + 9.1 }, { ...lid, y: y + 9.1 }], { x: 0, y: 1, z: 0 });
  });
  for (const e of edges(east))
    if (e.x > -58 && e.len > 2.2) elevation(f, e.x, e.z, y, e.ax, e.az).light(0, 5.6, 0.7, 1.5);
  const arc = (r: number, n: number, h: number) => {
    const a = -Math.PI / 2 + (n * Math.PI) / 12;
    return { x: -62.8 + Math.cos(a) * r, y: y + h, z: -61.5 + Math.sin(a) * r };
  };
  for (let n = 0; n < 12; n++) {
    const a = arc(6.1, n, 0),
      b = arc(6.1, n + 1, 0);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const out = { x: (a.x + b.x) / 2 + 62.8, y: 0, z: (a.z + b.z) / 2 + 61.5 };
    f.walls.face([arc(6.1, n, 9), arc(6.1, n + 1, 9), arc(6.1, n + 1, 11.2), arc(6.1, n, 11.2)], out);
    const g = elevation(f, (a.x + b.x) / 2, (a.z + b.z) / 2, y, (a.x - b.x) / -len, (a.z - b.z) / -len);
    g.light(0, 9.75, 1.05, 0.95);
    f.tile.face([arc(6.8, n, 11.15), arc(6.8, n + 1, 11.15), arc(0.05, n + 1, 13), arc(0.05, n, 13)], { x: out.x, y: 12, z: out.z });
    f.tile.face([arc(6.8, n, 11.12), arc(6.8, n + 1, 11.12), arc(6, n + 1, 11.12), arc(6, n, 11.12)], { x: 0, y: -1, z: 0 });
  }

  // Limestone entry frame. Two round columns flank the middle door.
  const g = elevation(f, -75.7, -43.2, y, -1, 0);
  for (const u of [-4.35, 4.35]) g.course(f.trim, u, -0.5, 0.1, 6, 5.8, 0.2);
  g.course(f.trim, 0, 3.3, 0.1, 2.72, 2, 0.2);
  g.course(f.trim, 0, 4.72, 0.34, 15, 0.6, 0.44);
  for (const u of [-7.1, -4.55, 4.55, 7.1]) g.course(f.trim, u, -0.5, 0.26, 0.5, 5.25, 0.36);
  for (const u of [-5.82, -3.2, 3.2, 5.82]) {
    g.course(f.doors, u, 0, 0.14, 1.95, 3.35, 0.1);
    for (const s of [-0.46, 0.46]) g.light(u + s, 0.35, 0.62, 2.1, 0.06);
  }
  for (const u of [-1.85, 1.85])
    for (let n = 0; n < 10; n++) {
      const p = (m: number, h: number) => g.point(u + Math.cos((m * Math.PI) / 5) * 0.36, h, 0.5 + Math.sin((m * Math.PI) / 5) * 0.36);
      const c = g.point(u, 0, 0.5),
        a = p(n + 0.5, 0);
      f.trim.face([p(n, -0.5), p(n + 1, -0.5), p(n + 1, 4.75), p(n, 4.75)], { x: a.x - c.x, y: 0, z: a.z - c.z });
    }
  g.course(f.trim, 0, 4.72, 0.95, 4.7, 0.6, 1);
  for (const u of [-5.5, -2.8, 2.8, 5.5]) g.light(u, 5.75, 1, 1.6);
  g.course(f.trim, 0, 5.4, 0.1, 1.9, 2.2, 0.12);
  g.light(0, 5.6, 1.45, 1.8, 0.02);

  // The map traces the tower's round cap as a small bay beside the entry.
  const cx = -65.4,
    cz = -47.7,
    half = 2.6;
  const slot = y + 17.6,
    cap = y + 20.9;
  const shaft = square({ x: cx, z: cz }, half * 2);
  addWalls(f.walls, shaft, f.y0 - 0.7, slot);
  addWalls(f.walls, square({ x: cx, z: cz }, half * 2 - 0.02), slot - 0.02, slot, half);
  for (const e of edges(shaft)) {
    const w = elevation(f, e.x, e.z, slot, e.ax, e.az);
    for (const u of [-1, 1]) w.course(f.walls, u * 1.8, 0, 0, 1.6, cap - slot, 0.9);
    w.course(f.doors, 0, -1, 0.02, 0.85, 1.02, 0.1);
    w.course(f.trim, 0, -1.2, 0.12, 1.1, 0.22, 0.2);
  }
  const south = elevation(f, cx, cz + half, y, -1, 0);
  for (const h of [4.2, 7]) south.light(0.4, h, 0.62, 0.62);
  eatonDisc(f.trim, cx, cz, cap);
  addBox(f.trim, { x: cx - 3.9, y: cap - 0.28, z: cz - 0.16 }, { x: 7.8, y: 0, z: 0 }, { x: 0, y: 0.95, z: 0 }, { x: 0, y: 0, z: 0.32 });
}

// Thin round limestone cap. A 3.6 m radius just covers the corners of the shaft.
function eatonDisc(trim: Bucket, cx: number, cz: number, y: number) {
  const r = 3.6,
    sides = 28;
  const at = (n: number, h: number) => {
    const a = (n * Math.PI * 2) / sides;
    return { x: cx + Math.cos(a) * r, y: y + h, z: cz + Math.sin(a) * r };
  };
  for (let n = 0; n < sides; n++) {
    const a = at(n + 0.5, 0);
    trim.face([at(n, 0.35), at(n + 1, 0.35), { x: cx, y: y + 0.35, z: cz }], { x: 0, y: 1, z: 0 });
    trim.face([at(n, 0), at(n + 1, 0), { x: cx, y, z: cz }], { x: 0, y: -1, z: 0 });
    trim.face([at(n, 0), at(n + 1, 0), at(n + 1, 0.35), at(n, 0.35)], { x: a.x - cx, y: 0, z: a.z - cz });
  }
}

function cottage(f: Facade) {
  const eave = f.datum + 7.15;
  addWalls(f.rose, f.ring, f.y0 - 0.7, eave);
  addCornice(f.trim, f.ring, eave);
  addSouthGable(f.slate, f.ring, eave, 3.15, 0.48);
  const box = bounds(f.ring);
  addSouthGable(f.slate, clipX(f.ring, (box.minX + box.maxX) / 2, "le"), eave, 2.85, 0.42);
  punch(
    f,
    { stories: 2, eave: 7.15, rise: 3.15, rhythm: { spacing: 2.55, w: 0.88, h: 1.85, sill: 0.95, floor: 3.05 } },
    eave,
  );
  for (const face of edges(f.ring).filter((e) => e.len > 5.4)) {
    const g = elevation(f, face.x, face.z, f.datum, face.ax, face.az);
    const posts = Math.max(2, Math.round(face.len / 2.45));
    g.course(f.trim, 0, 3.12, 1.8, face.len - 0.4, 0.16, 1.8);
    g.course(f.slate, 0, 3.22, 1.9, face.len - 0.2, 0.12, 1.95);
    for (let i = 0; i < posts; i++) {
      const u = (i - (posts - 1) / 2) * ((face.len - 1.1) / Math.max(1, posts - 1));
      g.course(f.trim, u, 0.42, 1.72, 0.18, 2.7, 0.18);
    }
    // The floor and rail stop where the front steps come up.
    const step = fronts.find((s) => s.hall === f.building.name)!;
    const at = (step.x - face.x) * face.ax + (step.z - face.z) * face.az;
    const off = Math.abs((step.x - face.x) * face.az - (step.z - face.z) * face.ax);
    const end = face.len / 2 - 0.1;
    const runs = off < 0.6 && Math.abs(at) < end ? [[-end, at - 1.5], [at + 1.5, end]] : [[-end, end]];
    for (const [a, b] of runs) {
      g.course(f.trim, (a + b) / 2, -0.35, 1.8, b - a, 0.83, 1.8);
      g.course(f.trim, (a + b) / 2, 1.02, 1.77, b - a, 0.08, 0.08);
      const pales = Math.floor((b - a) / 0.32);
      for (let i = 0; i <= pales; i++) g.course(f.trim, a + 0.1 + (i * (b - a - 0.2)) / pales, 0.48, 1.76, 0.05, 0.56, 0.05);
    }
  }
  stack(f, -339.4, 54.8, eave, false, f.rose);
  stack(f, -335.6, 61.2, eave, false, f.rose);
  addBox(
    f.rose,
    { x: -338.2, y: eave - 0.1, z: 56.8 },
    { x: 1.1, y: 0, z: 0 },
    { x: 0, y: 3.85, z: 0 },
    { x: 0, y: 0, z: 0.8 },
  );
}

function duaneD(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.45,
    rise: 2.15,
    rhythm: { spacing: 3.22, w: 1.32, h: 1.95, sill: 1.0, floor: 3.35 },
    skip: (_, z) => z > 86,
  });
  const north = edges(f.ring)
    .filter((e) => e.z > 86 && e.len > 10)
    .sort((a, b) => b.len - a.len)[0];
  if (!north) return;
  colonnade(f, north, 9, 3.45, 3.05);
  const g = elevation(f, north.x, north.z, f.datum, north.ax, north.az);
  for (let i = -4; i <= 4; i++) {
    g.light(i * 3.05, 0.35, 2.15, 2.65);
    g.light(i * 3.05, 4.65, 1.28, 1.95);
    g.light(i * 3.05, 8.05, 1.28, 1.85);
  }
  const alongX = Math.abs(north.ax) > Math.abs(north.az);
  roof(
    f,
    north.x + north.az * 1.1,
    north.z - north.ax * 1.1,
    alongX ? north.len + 1.1 : 3.2,
    alongX ? 3.2 : north.len + 1.1,
    f.datum + 4.15,
    1.35,
  );
}

function wardenburg(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.15,
    rise: 2.25,
    rhythm: { spacing: 3.18, w: 1.28, h: 1.92, sill: 0.98, floor: 3.32 },
  });
  quoins(f, 11.15);
  stack(f, 162.4, 390.8, f.datum + 11.15, true);
}

function universityClub(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.05,
    rise: 2.85,
    wall: "rose",
    rhythm: { spacing: 3.08, w: 1.16, h: 2.08, sill: 1.04, floor: 3.3 },
  });
  stack(f, 12.4, 362.2, f.datum + 11.05, true, f.rose);
  stack(f, 24.8, 370.6, f.datum + 11.05, true, f.rose);
  quoins(f, 11.05);
}

function infoScience(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 10.75,
    rise: 2.05,
    rhythm: { spacing: 3.12, w: 1.22, h: 1.88, sill: 0.96, floor: 3.28 },
  });
  quoins(f, 10.75);
}

function rect(x0: number, z0: number, x1: number, z1: number): Pt[] {
  return [
    { x: x0, z: z0 },
    { x: x1, z: z0 },
    { x: x1, z: z1 },
    { x: x0, z: z1 },
  ];
}

// Regent's front steps sit on the mapped line between the lawn walk and the
// plaza walk. The rise follows the survey grid, which is about half the real one.
const regentSteps = { x: 326.5, half: 7.2, foot: 426, tread: 0.38, count: 6, back: 437.4, planter: 5.2 };

// Raises the walker on Regent's steps and on every flight in `fronts`. The name
// stays because the campus scene and the checks import it.
export function regentWalk(base: Facade["elevationAt"]) {
  const { x: mid, half, foot, tread, count, back } = regentSteps;
  const low = base(mid, foot),
    high = base(mid, back);
  const flights = fronts.map((s) => ({ s, ...flight(s, base) }));
  return (x: number, z: number) => {
    const y = base(x, z);
    for (const { s, sill, foot: end, landing, tread: step, run } of flights) {
      const dx = x - s.x,
        dz = z - s.z;
      const d = dx * s.out[0] + dz * s.out[1];
      if (d < -0.5 || d > run + step || Math.abs(dz * s.out[0] - dx * s.out[1]) > s.width / 2) continue;
      return Math.max(y, sill - (sill - end) * Math.max(0, (d - landing) / (run + step - landing)));
    }
    if (Math.abs(x - mid) > half || z < foot || z > back) return y;
    return Math.max(y, low + (high - low) * Math.min(1, (z - foot) / (tread * count)));
  };
}

export const regentPlanters = [-1, 1].map((side) => {
  const a = regentSteps.x + side * regentSteps.half,
    b = a + side * regentSteps.planter;
  return rect(Math.min(a, b), regentSteps.foot, Math.max(a, b), regentSteps.back - 1);
});

// The aerial shows one square hip-roofed block with a skylight, and a low
// hip-roofed wing on each side behind a flat link. The north photograph gives
// the heights: 11 bays of 3.6 m, columns under an overhanging upper floor,
// slatted screens, and an open centre with two flights up to the main doors.
// No photograph shows the other three sides. They repeat the upper windows.
function regent(f: Facade) {
  const mid = 327.69,
    front = 454.54,
    back = 493.9,
    half = 19.86;
  const base = f.elevationAt(mid, front - 2);
  const block = rect(mid - half, front, mid + half, back);
  const under = f.y0 - 0.7;
  const beam = base + 5.4,
    sill = base + 6.6,
    eave = base + 10.2;
  const g = elevation(f, mid, front, base, 1, 0);
  const fill = (bucket: Bucket, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number) =>
    g.course(bucket, (u0 + u1) / 2, y0, d1, u1 - u0, y1 - y0, d1 - d0);

  addWalls(f.precast, block, beam, sill);
  addWalls(f.walls, block, sill, base + 9.2);
  addWalls(f.precast, block, base + 9.2, eave);
  addHip(f.tile, block, eave, 3.3, 1.9);
  fill(f.trim, -7, 7, 13.3, 13.95, -23.7, -15.7);
  // Soffits close the underside of the eave and of the overhanging floor.
  fill(f.doors, -half - 1.3, half + 1.3, 10.12, 10.2, front - back - 1.3, 1.3);
  fill(f.precast, -half, half, 5.28, 5.42, -9.2, -0.02);

  const bay = (half * 2) / 11;
  const sides: [number, number, number, number, number][] = [
    [mid, front, 1, 0, 10],
    [mid + half, (front + back) / 2, 0, 1, 10],
    [mid, back, -1, 0, 10],
    [mid - half, (front + back) / 2, 0, -1, 10],
  ];
  for (const [i, [x, z, ax, az, count]] of sides.entries()) {
    const face = elevation(f, x, z, base, ax, az);
    for (let k = 0; k < count; k++) {
      const u = (k - (count - 1) / 2) * bay;
      face.light(u, 6.72, 1.05, 2.3);
      for (const s of [-1, 1]) face.course(f.precast, u + s * 0.69, 6.6, 0.15, 0.33, 2.6, 0.17);
      face.course(f.precast, u, 6.6, 0.15, 1.05, 0.12, 0.17);
      face.course(f.precast, u, 9.02, 0.15, 1.05, 0.18, 0.17);
      const at = face.point(u, 0, 0);
      if (i && f.mains.every((door) => Math.hypot(door.x - at.x, door.z - at.z) > 2.6)) face.light(u, 2.75, 1.05, 2.1);
    }
  }

  // Lower storeys stop 2.6 m behind the columns along the front.
  const recess = 2.6,
    opening = bay * 1.5;
  const lower = rect(mid - half, front + recess, mid + half, back);
  for (const e of edges(lower).slice(1))
    elevation(f, e.x, e.z, base, e.ax, e.az).course(f.walls, 0, under - base, 0, e.len, beam - under, 0.55);
  for (let i = 0; i < 12; i++) {
    const u = -half + 0.25 + (i * (half * 2 - 0.5)) / 11;
    fill(f.precast, u - 0.2, u + 0.2, -1.6, 5.4, -0.42, -0.02);
  }
  for (const side of [-1, 1]) {
    const [u0, u1] = side < 0 ? [-half, -opening] : [opening, half];
    fill(f.walls, u0, u1, -1.6, 2, -recess - 0.4, -recess);
    fill(f.precast, u0, u1, 2, 2.5, -recess - 0.4, -recess + 0.12);
    fill(f.doors, u0, u1, 2.5, 5.4, -recess - 0.4, -recess - 0.3);
    for (let u = u0 + 0.22; u < u1; u += 0.44) fill(f.precast, u - 0.05, u + 0.05, 2.5, 5.4, -recess - 0.14, -recess);
    for (let k = 0; k < 4; k++) g.light(side * (opening + (k + 0.5) * bay), 0.45, 1.1, 1.25, -recess);
    fill(f.walls, side < 0 ? -opening - 0.4 : opening, side < 0 ? -opening : opening + 0.4, -1.6, 5.4, -9.2, -recess);
    // One flight on each side of the centre rises to the landing.
    const steps = 14;
    for (let k = 0; k < steps; k++) {
      const d = -recess - (k * 3.6) / steps;
      const u = side * 3.75;
      fill(f.trim, u - 1.2, u + 1.2, -0.4, ((k + 1) * 2.4) / steps, d - 3.6 / steps, d);
    }
  }
  fill(f.trim, -half, half, -1.6, 0.16, -recess, 0);
  // The ground climbs toward the doors, so the inner floor sits one step up.
  const floor = Math.max(0.16, f.elevationAt(mid, front + recess + 3.9) - base + 0.08);
  fill(f.trim, -opening, opening, -1.6, floor, -9.2, -recess);
  fill(f.trim, -opening, opening, 2.15, 2.4, -9.2, -recess - 3.6);
  fill(f.doors, -2.5, 2.5, floor, 2.15, -recess - 3.9, -recess - 3.8);
  fill(f.doors, -2.5, 2.5, 3.38, 3.46, -recess - 3.7, -recess - 3.62);
  for (let u = -2.5; u < 2.55; u += 0.25) fill(f.doors, u - 0.02, u + 0.02, 2.4, 3.4, -recess - 3.69, -recess - 3.63);
  fill(f.walls, -opening, opening, -1.6, 5.4, -9.6, -9.2);
  for (let k = 0; k < 4; k++) g.light((k - 1.5) * 2.6, 2.5, 2.35, 2.6, -9.2);

  const wings = [rect(284.22, 454.35, 300.66, 493.68), rect(353.2, 454.42, 370.2, 493.43)];
  for (const wing of wings) {
    addWalls(f.walls, wing, under, base + 2.9);
    addWalls(f.precast, wing, base + 2.9, base + 3.35);
    addHip(f.tile, wing, base + 3.35, 2.3, 1.3);
    for (const e of edges(wing)) {
      const face = elevation(f, e.x, e.z, base, e.ax, e.az);
      const count = Math.floor((e.len - 2) / bay);
      for (let k = 0; k < count; k++)
        for (const s of [-0.5, 0.5]) face.light((k - (count - 1) / 2) * bay + s, 0.75, 0.72, 1.75);
    }
  }
  for (const link of [rect(300.6, 459.02, 307.9, 488.9), rect(347.5, 458.95, 353.26, 488.4)]) {
    addWalls(f.walls, link, under, base + 2.7);
    addWalls(f.trim, link, base + 2.7, base + 2.95, 30);
  }

  // Front steps, plaza edge and the ribbed concrete planters beside them.
  const { x: stepX, half: wide, foot, tread, count, back: plaza } = regentSteps;
  const low = f.elevationAt(stepX, foot),
    high = f.elevationAt(stepX, plaza);
  const s = elevation(f, stepX, foot, low, 1, 0);
  const rise = high - low;
  for (let k = 0; k < count; k++) {
    const far = k === count - 1 ? foot - plaza : -tread * (k + 1) - 0.02;
    s.course(f.trim, 0, -0.5, -tread * k, wide * 2, 0.5 + (rise * (k + 1)) / count, -tread * k - far);
  }
  for (const side of [-1, 1]) {
    const u = side * (wide + regentSteps.planter / 2);
    const deep = plaza - 1 - foot;
    s.course(f.trim, u, -0.6, 0, regentSteps.planter, 2.9, deep);
    for (let k = 0; k < 13; k++) s.course(f.trim, u + (k - 6) * 0.4, -0.6, 0.06, 0.18, 2.72, 0.08);
    const rail = side * 3.4;
    for (const d of [0.3, -tread * count - 0.3]) s.course(f.doors, rail, d > 0 ? 0 : rise, d, 0.05, 0.95, 0.05);
    addBox(
      f.doors,
      { x: stepX + rail - 0.03, y: low + 0.93, z: foot - 0.3 },
      { x: 0.06, y: 0, z: 0 },
      { x: 0, y: 0.06, z: 0 },
      { x: 0, y: rise, z: tread * count + 0.6 },
    );
  }

  // The mapped north door is inside the open centre, so only the south one is a door in a wall.
  const south = f.building.entrances.filter((e) => e.kind === "main" && e.z > 480);
  addDoors(f.doors, f.ring, f.datum, south, f.trim, f.glass, f.elevationAt);
}

function continuingEd(f: Facade) {
  academic(f, {
    stories: 2,
    eave: 8.45,
    rise: 2.45,
    wall: "buff",
    rhythm: { spacing: 3.08, w: 1.18, h: 1.82, sill: 0.98, floor: 3.22 },
  });
  stack(f, -298.4, -243.2, f.datum + 8.45, false, f.buff);
}

function cires(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 10.85,
    rise: 2.15,
    rhythm: { spacing: 3.08, w: 1.18, h: 1.85, sill: 0.96, floor: 3.25 },
  });
  const front = longestEdge(f.ring);
  const g = elevation(f, front.x, front.z, f.datum, front.ax, front.az);
  for (const u of [-4.2, 0, 4.2]) {
    g.course(f.trim, u, 0, 0.16, 0.58, 10.5, 0.44);
    g.light(u, 7.65, 1.12, 1.82);
    arch(f, front.x + front.ax * u, front.z + front.az * u, front.ax, front.az, f.datum + 9.47, 0.6, 0.16);
  }
}

function ramirez(f: Facade) {
  academic(f, {
    stories: 2,
    eave: 7.85,
    rise: 2.55,
    wall: "rose",
    roof: "slate",
    rhythm: { spacing: 2.85, w: 1.05, h: 1.72, sill: 1.15, floor: 3.15 },
  });
  stack(f, 24.2, -204.6, f.datum + 7.85, false, f.rose);
  stack(f, 29.8, -192.4, f.datum + 7.85, false, f.rose);
}

function ob1(f: Facade) {
  academic(f, {
    stories: 2,
    eave: 7.9,
    rise: 1.9,
    rhythm: { spacing: 3.05, w: 1.16, h: 1.76, sill: 0.94, floor: 3.18 },
  });
}

function ibs(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.15,
    rise: 1.75,
    wall: "buff",
    rhythm: { spacing: 3.18, w: 1.38, h: 1.9, sill: 0.98, floor: 3.28 },
  });
}

function adminCenter(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 10.95,
    rise: 2.4,
    rhythm: { spacing: 3.15, w: 1.2, h: 1.9, sill: 0.98, floor: 3.28 },
  });
  stack(f, 233.1, 504.2, f.datum + 10.95, false);
}

function adminAnnex(f: Facade) {
  academic(f, {
    stories: 2,
    eave: 7.75,
    rise: 1.8,
    rhythm: { spacing: 2.98, w: 1.12, h: 1.7, sill: 0.92, floor: 3.14 },
  });
}
