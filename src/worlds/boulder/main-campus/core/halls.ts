import {
  addBox,
  addCornice,
  addDoors,
  addHip,
  addSouthGable,
  addWalls,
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

type WingCut = { axis: "x" | "z"; side: "le" | "ge"; cut: number; drop: number };

// Remaining Main Campus halls that still fall through to the generic shell.
// Footprints stay on the OSM rings. Heights, bay counts and trim are photo estimates.
// Photographs are references, never textures.
export function halls(f: Facade): boolean {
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
      residence(f, {
        stories: 3,
        eave: 10.85,
        rise: 2.35,
        spacing: 3.05,
        chimneys: [{ x: 519.6, z: 328.4 }],
        porch: true,
        clerestory: true,
        lower: { axis: "z", side: "ge", cut: 346.5, drop: 3.15 },
      });
      break;
    case "Crosman Hall":
      residence(f, {
        stories: 2,
        eave: 8.15,
        rise: 2.2,
        spacing: 3.12,
        chimneys: [{ x: 519.8, z: 268.4 }],
        arched: true,
        porch: true,
        pavilion: true,
        clerestory: true,
        lower: { axis: "z", side: "le", cut: 248.5, drop: 2.55 },
      });
      break;
    case "Brackett Hall":
      residence(f, {
        stories: 2,
        eave: 8.2,
        rise: 2.25,
        spacing: 3.18,
        chimneys: [{ x: 508.4, z: 171.1 }],
        clerestory: true,
        porch: true,
        lower: { axis: "x", side: "le", cut: 486.5, drop: 2.45 },
      });
      break;
    case "Aden Hall":
      residence(f, {
        stories: 2,
        eave: 8.1,
        rise: 2.22,
        spacing: 3.16,
        chimneys: [{ x: 466.2, z: 208.6 }],
        clerestory: true,
        porch: true,
        lower: { axis: "z", side: "ge", cut: 226.4, drop: 2.5 },
      });
      break;
    case "Cockerell Hall":
      residence(f, {
        stories: 3,
        eave: 10.95,
        rise: 2.3,
        spacing: 3.02,
        chimneys: [
          { x: 542.2, z: 198.4 },
          { x: 542.2, z: 214.8 },
        ],
        arched: true,
        porch: true,
        clerestory: true,
        lower: { axis: "z", side: "ge", cut: 223.6, drop: 3.35 },
      });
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
  addDoors(
    f.doors,
    f.ring,
    f.datum,
    f.building.entrances.filter((e) => e.kind !== "service"),
    f.trim,
    f.glass,
    f.building.name === "Carlson Gymnasium"
      ? (x, z) => f.elevationAt(x, z) + (x < 180 && z > -91 && z < -79 ? 2.15 : 0)
      : f.elevationAt,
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

function mainFace(f: Facade, minLen = 8): Edge {
  const door = f.building.entrances.find((e) => e.kind === "main") ?? f.building.entrances[0];
  if (door) {
    const face = faceNear(f.ring, door.x, door.z, minLen);
    if (face) return face;
  }
  return longestEdge(f.ring);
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
      const near = f.building.entrances.some((d) => Math.hypot(p.x - d.x, p.z - d.z) < 2.2);
      for (let floor = 0; floor < spec.stories; floor++) {
        const sill = rhythm.sill + floor * rhythm.floor;
        if (sill + rhythm.h > top - f.datum - 0.35) continue;
        if (sill < ground + 0.2 || (near && sill < ground + 3.45)) continue;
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

function residence(
  f: Facade,
  spec: {
    stories: number;
    eave: number;
    rise: number;
    spacing: number;
    chimneys: { x: number; z: number }[];
    arched?: boolean;
    clerestory?: boolean;
    porch?: boolean;
    pavilion?: boolean;
    lower?: WingCut;
  },
) {
  const wall = f.walls;
  const wingEave = spec.lower ? spec.eave - spec.lower.drop : spec.eave;
  const main = spec.lower ? clipWing(f.ring, spec.lower, false) : f.ring;
  const wing = spec.lower ? clipWing(f.ring, spec.lower, true) : [];
  if (spec.lower && wing.length >= 3 && area(wing) > 16) {
    addWalls(wall, wing, f.y0 - 0.7, f.datum + wingEave);
    addCornice(f.trim, wing, f.datum + wingEave);
    addHip(f.tile, wing, f.datum + wingEave, spec.rise * 0.82, 0.55);
    punch(
      f,
      {
        stories: Math.max(1, spec.stories - 1),
        eave: wingEave,
        rise: spec.rise,
        rhythm: { spacing: spec.spacing, w: 1.08, h: 1.62, sill: 0.92, floor: 3.08 },
      },
      f.datum + wingEave,
      wing,
    );
  } else {
    addWalls(wall, f.ring, f.y0 - 0.7, f.datum + spec.eave);
  }
  if (main.length >= 3) {
    addWalls(wall, main, f.y0 - 0.7, f.datum + spec.eave);
    addCornice(f.trim, main, f.datum + spec.eave);
    addHip(f.tile, main, f.datum + spec.eave, spec.rise, 0.72);
    punch(
      f,
      {
        stories: spec.stories,
        eave: spec.eave,
        rise: spec.rise,
        rhythm: { spacing: spec.spacing, w: 1.08, h: spec.stories > 2 ? 1.62 : 1.78, sill: 0.92, floor: 3.08 },
      },
      f.datum + spec.eave,
      main,
    );
  }
  let roofTop = f.datum + spec.eave;
  if (spec.clerestory && main.length >= 3) {
    addWalls(wall, main, roofTop, roofTop + 1.62);
    addCornice(f.trim, main, roofTop + 1.62);
    addHip(f.tile, main, roofTop + 1.62, spec.rise * 0.7, 0.58);
    punch(
      f,
      {
        stories: 1,
        eave: spec.eave + 1.62,
        rise: spec.rise,
        rhythm: { spacing: spec.spacing, w: 0.7, h: 0.58, sill: spec.eave + 0.46, floor: 3 },
      },
      roofTop + 1.62,
      main,
    );
    roofTop += 1.62;
  }
  for (const chimney of spec.chimneys) stack(f, chimney.x, chimney.z, roofTop, true);
  if (spec.porch) {
    const front = mainFace(f, 6);
    const base = f.elevationAt(front.x, front.z);
    const g = elevation(f, front.x, front.z, base, front.ax, front.az);
    const hasDoor = f.building.entrances.some(
      (e) => e.kind !== "service" && Math.hypot(e.x - front.x, e.z - front.z) < 2.2,
    );
    if (spec.pavilion) {
      g.course(wall, 0, -0.35, 1.7, 7.4, 6.7, 1.7);
      g.course(f.trim, 0, 6.35, 1.85, 7.7, 0.18, 1.85);
      const alongX = Math.abs(front.ax) > Math.abs(front.az);
      roof(
        f,
        front.x + front.az * 0.85,
        front.z - front.ax * 0.85,
        alongX ? 7.8 : 2.1,
        alongX ? 2.1 : 7.8,
        base + 6.4,
        0.85,
      );
      for (const u of [-2.15, 2.15]) {
        g.light(u, 1.15, 1.55, 2.55, 1.7);
        g.light(u, 4.05, 1.55, 1.85, 1.7);
      }
      for (const s of [-1, 1]) g.course(f.trim, s * 1.12, 0.08, 1.88, 0.26, 3.25, 0.22);
      g.course(f.trim, 0, 3.22, 1.9, 2.6, 0.22, 0.26);
      if (!hasDoor) g.course(f.doors, 0, 0.08, 1.8, 2.0, 3.12, 0.12);
      stairs(f, front, 5.4, 0.45, 1.45, 1.7);
      if (spec.arched)
        arch(f, front.x + front.az * 1.7, front.z - front.ax * 1.7, front.ax, front.az, base + 3.42, 1.18, 0.24);
    } else {
      stairs(f, front, 4.6, 0.45, 1.45);
      g.course(f.trim, 0, 3.22, 1.85, 3.55, 0.18, 1.85);
      for (const u of [-1.42, 1.42]) g.course(f.trim, u, -0.35, 1.75, 0.24, 3.57, 0.24);
      if (!hasDoor) {
        for (const s of [-1, 1]) g.course(f.trim, s * 1.18, 0.08, 0.2, 0.26, 3.25, 0.24);
        g.course(f.trim, 0, 3.25, 0.22, 2.65, 0.22, 0.26);
        g.course(f.doors, 0, 0.08, 0.12, 2.1, 3.15, 0.14);
      }
      if (spec.arched) arch(f, front.x, front.z, front.ax, front.az, base + 3.42, 1.18, 0.24);
    }
  }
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

function stairs(f: Facade, face: Edge, width: number, rise: number, run: number, startD = 0) {
  const base = f.elevationAt(face.x, face.z);
  const foot = f.elevationAt(face.x + face.az * (startD + run), face.z - face.ax * (startD + run));
  const yBot = Math.min(0, foot - base) - 0.35;
  const g = elevation(f, face.x, face.z, base, face.ax, face.az);
  const steps = Math.max(3, Math.round(rise / 0.16));
  const stepRun = run / steps;
  for (let i = 0; i < steps; i++) {
    const depth = startD + (i + 1) * stepRun;
    const yTop = rise * (1 - i / steps);
    g.course(f.trim, 0, yBot, depth, width, yTop - yBot, stepRun + 0.04);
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

function skirt(f: Facade, eave: number, rise: number) {
  addHip(f.tile, f.ring, eave, rise, 1.15);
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
    const rise = 2.15,
      landingD = 1.3;
    g.course(f.trim, 0, -0.35, landingD, 10.6, rise + 0.35, landingD + 0.1);
    stairs(f, west, 10.6, rise, 5.4, landingD);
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
  for (const h of [3.62, 7.05, 10.62]) addCornice(f.trim, f.ring, f.datum + h);
  for (const door of f.building.entrances.filter((e) => e.kind === "main")) {
    const face = faceNear(f.ring, door.x, door.z, 8);
    if (!face) continue;
    const g = elevation(f, face.x, face.z, f.datum, face.ax, face.az);
    const u = (door.z - face.z) * Math.sign(face.az || 1);
    for (const s of [-1, 1]) g.course(f.walls, u + s * 2.15, -0.35, 0.65, 2.1, 3.9, 0.85);
    g.course(f.walls, u, 3.55, 0.65, 6.4, 7.8, 0.85);
    g.course(f.trim, u, 3.62, 0.78, 3.65, 0.3, 0.34);
    for (const s of [-1, 1]) g.course(f.trim, u + s * 1.35, 0.08, 0.75, 0.35, 3.55, 0.32);
    arch(f, door.x + face.az * 0.65, door.z - face.ax * 0.65, face.ax, face.az, f.datum + 3.95, 1.42, 0.28);
    stairs(f, { ...face, x: door.x, z: door.z }, 5.2, 0.45, 1.45, 0.65);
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
  const front = mainFace(f, 8);
  const g = elevation(f, front.x, front.z, f.datum, front.ax, front.az);
  g.course(f.trim, 0, 0.08, 0.2, 3.75, 4.35, 0.3);
  arch(f, front.x, front.z, front.ax, front.az, f.datum + 3.62, 1.28, 0.26);
  stairs(f, front, 5.1, 0.48, 1.5);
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

// Tall stacked classroom lights, limestone spandrels, rusticated arched entry,
// chimney and a west corner tower with a flat cap.
function clareSmall(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 12.35,
    rise: 2.65,
    rhythm: { spacing: 3.45, w: 1.16, h: 2.42, sill: 1.18, floor: 3.48 },
    skip: (_, z) => z > -190.2,
  });
  const south = edges(f.ring)
    .filter((e) => e.z > -190.2 && e.len > 20)
    .sort((a, b) => b.len - a.len)[0];
  if (south) {
    const g = elevation(f, south.x, south.z, f.datum, south.ax, south.az);
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue;
      const u = i * 3.42;
      for (const [sill, h] of [
        [1.18, 2.28],
        [4.88, 2.48],
        [8.58, 2.38],
      ] as const) {
        g.light(u, sill, 1.14, h);
        g.course(f.trim, u, sill + h + 0.14, 0.12, 1.55, 0.55, 0.16);
      }
      g.light(u, 0.22, 0.92, 0.72);
    }
    g.course(f.trim, 0, 0.1, 0.22, 4.7, 4.85, 0.34);
    arch(f, south.x, south.z, south.ax, south.az, f.datum + 4.72, 1.62, 0.34);
    stairs(f, south, 5.4, 0.52, 1.6);
    for (const u of [-2.55, 2.55]) g.course(f.trim, u, 8.95, 0.16, 0.72, 0.95, 0.12);
  }
  const tower = square({ x: 37.6, z: -200.4 }, 6.6);
  addWalls(f.walls, tower, f.datum - 0.3, f.datum + 20.45);
  addCornice(f.trim, tower, f.datum + 20.45);
  addWalls(f.trim, tower, f.datum + 20.45, f.datum + 21.15, 0.28);
  addHip(f.tile, tower, f.datum + 21.15, 0.42, 0.28);
  for (const side of [-1, 1]) {
    for (const [y, h] of [
      [4.15, 2.35],
      [7.85, 2.45],
      [11.55, 2.35],
      [16.85, 1.15],
      [18.55, 1.05],
    ] as const) {
      pushBay(f.glass, 37.6 + side * 3.35, f.datum + y, -200.4, 0, side, -side, 0, 1.02, h, 1);
      pushBay(f.glass, 37.6, f.datum + y, -200.4 + side * 3.35, side, 0, 0, -side, 1.02, h, 1);
    }
    addBox(
      f.trim,
      { x: 37.6 + side * 3.28, y: f.datum + 1.85, z: -200.54 },
      { x: 0.22, y: 0, z: 0 },
      { x: 0, y: 16.4, z: 0 },
      { x: 0, y: 0, z: 0.28 },
    );
  }
  stack(f, 92.4, -200.2, f.datum + 12.35, true);
}

function envd(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.05,
    rise: 1.55,
    rhythm: { spacing: 2.88, w: 1.48, h: 1.78, sill: 1.02, floor: 3.22 },
    skip: (x) => x < 126.2,
  });
  const west = edges(f.ring)
    .filter((e) => e.x < 126.2 && e.len > 12)
    .sort((a, b) => b.len - a.len)[0];
  if (!west) return;
  const g = elevation(f, west.x, west.z, f.datum, west.ax, west.az);
  for (const door of f.building.entrances.filter((e) => e.kind === "main")) {
    const u = (door.z - west.z) * Math.sign(west.az || 1);
    for (const s of [-1, 1]) g.course(f.trim, u + s * 1.25, 0.05, 0.22, 0.3, 3.4, 0.24);
    g.course(f.trim, u, 3.25, 0.24, 2.8, 0.32, 0.26);
    g.light(u, 4.55, 1.55, 1.85);
    g.light(u, 7.85, 1.55, 1.75);
    stairs(f, { ...west, x: door.x, z: door.z }, 3.6, 0.45, 1.4);
  }
  for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) % 3 === 0) continue;
    g.light(i * 2.85, 1.05, 1.42, 1.72);
    g.light(i * 2.85, 4.35, 1.42, 1.72);
    g.light(i * 2.85, 7.65, 1.42, 1.62);
  }
  addCornice(f.trim, f.ring, f.datum + 3.55);
  addCornice(f.trim, f.ring, f.datum + 7.15);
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
  g.course(f.trim, 0, 3.62, 0.18, south.len - 1.2, 0.24, 0.2);
  arch(f, south.x, south.z, south.ax, south.az, f.datum + 3.55, 1.62, 0.34);
  stairs(f, south, 4.8, 0.48, 1.5);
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

function eaton(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.85,
    rise: 2.55,
    rhythm: { spacing: 3.18, w: 1.12, h: 1.78, sill: 1.02, floor: 3.35 },
    skip: (x, z) => x < -100 || z > -45 || z < -68,
  });
  skirt(f, f.datum + 4.35, 0.72);
  const camp = square({ x: -102.7, z: -49.14 }, 4.85);
  addWalls(f.walls, camp, f.datum - 0.4, f.datum + 18.55);
  addCornice(f.trim, camp, f.datum + 18.55);
  addWalls(f.trim, camp, f.datum + 18.55, f.datum + 22.85, 0.28);
  for (const face of edges(camp)) {
    const g = elevation(f, face.x, face.z, f.datum, face.ax, face.az);
    g.light(0, 19.15, 1.35, 2.55);
    arch(f, face.x, face.z, face.ax, face.az, f.datum + 21.7, 0.72, 0.16);
  }
  addCornice(f.trim, camp, f.datum + 22.85);
  // Photos show a flat round limestone disc, not a tile pyramid. halls() already
  // claims Eaton, so eatonTower() never runs; draw the cap on this live shaft.
  eatonDisc(f.trim, -102.7, -49.14, f.datum + 22.85);
  for (const door of f.building.entrances.filter((e) => e.kind === "main")) {
    const face = faceNear(f.ring, door.x, door.z, 10);
    if (!face) continue;
    const g = elevation(f, face.x, face.z, f.datum, face.ax, face.az);
    colonnade(f, face, 5, 4.15, 2.25);
    g.course(f.trim, 0, 3.55, 0.24, 9.6, 0.34, 0.42);
    for (const u of [-3.35, -1.12, 1.12, 3.35]) g.light(u, 0.15, 1.45, 3.05);
    const alongX = Math.abs(face.ax) > Math.abs(face.az);
    roof(
      f,
      face.x + face.az * 1.0,
      face.z - face.ax * 1.0,
      alongX ? 12.4 : 2.6,
      alongX ? 2.6 : 12.4,
      f.datum + 4.45,
      0.55,
    );
  }
  const box = bounds(f.ring);
  const east = clipX(f.ring, box.maxX - 16, "ge");
  if (east.length >= 3) addHip(f.tile, east, f.datum + 8.55, 1.85, 0.5);
}

// square(..., 4.85) is a 4.85 m side, so the half-width is 2.425 m and the
// half-diagonal is about 3.43 m. Radius 3.55 m covers the corners and overhangs
// the faces by about 1.13 m without floating off the shaft.
function eatonDisc(trim: Bucket, cx: number, cz: number, yBot: number) {
  const discR = 3.55,
    yTop = yBot + 0.35,
    sides = 24;
  const topCenter = { x: cx, y: yTop, z: cz };
  const botCenter = { x: cx, y: yBot, z: cz };
  for (let i = 0; i < sides; i++) {
    const a0 = (i * Math.PI * 2) / sides;
    const a1 = ((i + 1) * Math.PI * 2) / sides;
    const x0 = cx + Math.cos(a0) * discR,
      z0 = cz + Math.sin(a0) * discR;
    const x1 = cx + Math.cos(a1) * discR,
      z1 = cz + Math.sin(a1) * discR;
    const amid = (a0 + a1) / 2;
    trim.face([{ x: x0, y: yTop, z: z0 }, { x: x1, y: yTop, z: z1 }, topCenter], { x: 0, y: 1, z: 0 });
    trim.face([{ x: x1, y: yBot, z: z1 }, { x: x0, y: yBot, z: z0 }, botCenter], { x: 0, y: -1, z: 0 });
    trim.face(
      [
        { x: x0, y: yBot, z: z0 },
        { x: x1, y: yBot, z: z1 },
        { x: x1, y: yTop, z: z1 },
        { x: x0, y: yTop, z: z0 },
      ],
      { x: Math.cos(amid), y: 0, z: Math.sin(amid) },
    );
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
    g.course(f.trim, 0, -0.35, 1.8, face.len - 0.2, 0.83, 0.18);
    g.course(f.trim, 0, 0.48, 1.77, face.len - 0.3, 0.55, 0.08);
  }
  const front = longestEdge(f.ring);
  stairs(f, front, 3.4, 0.45, 1.35, 1.8);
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
    skip: (_, z) => z < 367.2,
  });
  const south = mainFace(f, 10);
  const g = elevation(f, south.x, south.z, f.datum, south.ax, south.az);
  g.course(f.trim, 0, 0.05, 0.18, 5.2, 3.45, 0.24);
  g.light(0, 0.22, 3.85, 2.95);
  stairs(f, south, 6.4, 0.5, 1.6);
  roof(f, south.x, south.z - 0.8, 8.4, 3.2, f.datum + 3.65, 0.55);
  for (let i = -6; i <= 6; i++) {
    g.light(i * 3.15, 4.45, 1.22, 1.85);
    g.light(i * 3.15, 7.85, 1.22, 1.75);
  }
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
  const front = longestEdge(f.ring);
  const g = elevation(f, front.x, front.z, f.datum, front.ax, front.az);
  g.course(f.trim, 0, 0.08, 0.18, 3.35, 3.65, 0.26);
  arch(f, front.x, front.z, front.ax, front.az, f.datum + 3.52, 1.22, 0.24);
  stairs(f, front, 4.6, 0.48, 1.5);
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
  const front = longestEdge(f.ring);
  const g = elevation(f, front.x, front.z, f.datum, front.ax, front.az);
  g.course(f.trim, 0, 0.05, 0.16, 4.4, 3.35, 0.22);
  g.light(0, 0.18, 3.2, 2.75);
  stairs(f, front, 4.2, 0.45, 1.4);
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

export function regentWalk(base: Facade["elevationAt"]) {
  const { x: mid, half, foot, tread, count, back } = regentSteps;
  const low = base(mid, foot),
    high = base(mid, back);
  return (x: number, z: number) => {
    const y = base(x, z);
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
  const front = longestEdge(f.ring);
  gablePorch(f, front);
  stairs(f, front, 3.8, 0.45, 1.45);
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
  stairs(f, front, 4.4, 0.45, 1.45);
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
  const front = longestEdge(f.ring);
  stairs(f, front, 4.2, 0.52, 1.6);
  gablePorch(f, front);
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
  const front = longestEdge(f.ring);
  gablePorch(f, front);
  stairs(f, front, 3.4, 0.45, 1.4);
}

function ibs(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 11.15,
    rise: 1.75,
    wall: "buff",
    rhythm: { spacing: 3.18, w: 1.38, h: 1.9, sill: 0.98, floor: 3.28 },
  });
  const front = longestEdge(f.ring);
  const g = elevation(f, front.x, front.z, f.datum, front.ax, front.az);
  g.course(f.trim, 0, 0.05, 0.16, 5.6, 3.45, 0.22);
  g.light(0, 0.18, 3.8, 2.85);
  stairs(f, front, 5.2, 0.48, 1.5);
}

function adminCenter(f: Facade) {
  academic(f, {
    stories: 3,
    eave: 10.95,
    rise: 2.4,
    rhythm: { spacing: 3.15, w: 1.2, h: 1.9, sill: 0.98, floor: 3.28 },
  });
  const front = longestEdge(f.ring);
  gablePorch(f, front);
  stairs(f, front, 4.2, 0.45, 1.45);
  stack(f, 233.1, 504.2, f.datum + 10.95, false);
}

function adminAnnex(f: Facade) {
  academic(f, {
    stories: 2,
    eave: 7.75,
    rise: 1.8,
    rhythm: { spacing: 2.98, w: 1.12, h: 1.7, sill: 0.92, floor: 3.14 },
  });
  gablePorch(f, longestEdge(f.ring));
}

function gablePorch(f: Facade, front: Edge) {
  const base = f.elevationAt(front.x, front.z);
  const top = f.datum + 3.05 - base;
  const g = elevation(f, front.x, front.z, base, front.ax, front.az);
  g.course(f.trim, 0, top, 1.85, 3.6, 0.16, 1.85);
  for (const u of [-1.45, 1.45]) g.course(f.trim, u, -0.35, 1.75, 0.2, top + 0.35, 0.2);
}
