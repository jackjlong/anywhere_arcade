import buildingCodes from "../data/processed/boulder/codes.json" with { type: "json" };
import { sites as districts, surfaces, works, extent, width, depth } from "./districts.ts";
import { basinRing } from "./trumbo.ts";
import { historicRings } from "./historic.ts";
import { northRings } from "./north.ts";
import { franklinField, perimeterRoads } from "./perimeter.ts";
import { roads, SPAWN } from "./campus.ts";
import { folsomOutline, folsomNorth, folsomPitch } from "./folsom.ts";
import { lakeOutline, bridgeEnds, paintBridgeAprons } from "./varsitySite.ts";
import { sewallHall, sewallField, sewallCourt } from "./sewall.ts";
import farrand from "../data/processed/boulder/main-campus/core/farrand.json" with { type: "json" };
import { coreBuildings } from "./worlds/boulder/main-campus/core/buildings.ts";
import plazasRaw from "../data/processed/boulder/main-campus/grounds/plazas.geojson?raw";
import greensRaw from "../data/processed/boulder/main-campus/grounds/greens.geojson?raw";
import type { GeoCollection, GreenProps, PlazaProps } from "./worlds/boulder/main-campus/grounds/types.ts";
import type { Place } from "./wayfinding/destination.ts";
import type { createGuide } from "./wayfinding/guide.ts";
import type { Walker } from "./walk.ts";
import { WALK_LIMITS } from "./motion.ts";

export const stops = [
  { id: "quad", title: "Norlin Quad", ...SPAWN, yaw: -Math.PI / 2, pitch: 0.06 },
  { id: "portico", title: "Norlin Library", x: -61, z: -7, yaw: -1.765, pitch: 0.13 },
  { id: "old-main", title: "Old Main", x: -211, z: -14, yaw: 0.055, pitch: 0.21 },
  { id: "macky", title: "Macky Auditorium", x: -163, z: -58, yaw: 0, pitch: 0.21 },
  { id: "umc", title: "University Memorial Center", x: -128, z: 214, yaw: -Math.PI / 2, pitch: 0.16 },
  { id: "baker", title: "Baker Hall", x: 262, z: 267, yaw: 0.075, pitch: 0.11 },
  { id: "varsity", title: "Varsity Lake", x: -280, z: -102.32, yaw: 1.15034, pitch: -0.025 },
  { id: "sewall", title: "Sewall Hall", x: -15, z: -142, yaw: 0, pitch: 0.09 },
  { id: "folsom", title: "Folsom Field", x: 336, z: 56, yaw: 0, pitch: 0.22 },
  { id: "farrand", title: "Farrand Field", x: 316, z: 284, yaw: -1.75, pitch: 0.06 },
  { id: "rec", title: "Recreation Center", x: 116, z: -81, yaw: 0.6, pitch: 0.11 },
  { id: "c4c", title: "Center for Community", x: 496, z: 427.2, yaw: -2.88, pitch: 0.31 },
  { id: "engineering", title: "Engineering Center", x: 583, z: 151, yaw: -1.62, pitch: 0.26 },
  { id: "events", title: "CU Events Center", x: 802, z: 366, yaw: -2.39, pitch: 0.19 },
  { id: "kittredge", title: "Kittredge", x: 498, z: 653, yaw: -Math.PI / 2, pitch: 0.12 },
  { id: "law", title: "Wolf Law", x: 701, z: 790, yaw: Math.PI, pitch: 0.16 },
  { id: "creek", title: "Code Talker Hall", x: 106, z: -439, yaw: 0, pitch: 0.27 },
  { id: "east", title: "Aerospace", x: 2314, z: -83, yaw: -0.025, pitch: 0.15 },
  { id: "seec", title: "SEEC", x: 2366, z: -86, yaw: -1.57, pitch: 0.16 },
  { id: "village", title: "Williams Village", x: 1706, z: 1144, yaw: 0.99, pitch: 0.3 },
  { id: "cinc", title: "CINC", x: 2045, z: -940, yaw: 0, pitch: 0.13 },
  { id: "leeds", title: "Leeds School of Business", x: 632, z: 408, yaw: 0, pitch: 0.18 },
  { id: "fiske", title: "Fiske Planetarium", x: 588, z: 567, yaw: -Math.PI / 2, pitch: 0.14 },
];
export type Stop = (typeof stops)[number];

const plazas = JSON.parse(plazasRaw) as GeoCollection<PlazaProps>;
const lawns = JSON.parse(greensRaw) as GeoCollection<GreenProps>;

function wayNumber(osmId: string) {
  return Number(osmId.slice(osmId.indexOf("/") + 1));
}
function lineLength(line: number[][]) {
  let length = 0;
  for (let i = 1; i < line.length; i++)
    length += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  return length;
}
function distToPolyline(x: number, z: number, line: number[][]) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const ax = line[i - 1][0],
      az = line[i - 1][1],
      bx = line[i][0],
      bz = line[i][1];
    const dx = bx - ax,
      dz = bz - az,
      span2 = dx * dx + dz * dz;
    const t = span2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / span2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
  }
  return best;
}
// Keep only the off-campus tail of a district continuation. The surveyed
// clip already owns the Main Campus vertices.
function continuationTails(line: number[][], surveys: number[][][]) {
  const tails: number[][][] = [];
  let current: number[][] = [];
  const far = (x: number, z: number) => surveys.every((survey) => distToPolyline(x, z, survey) > 1.25);
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i];
    if (far(a[0], a[1]) || far(b[0], b[1]) || far((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) {
      if (!current.length) current.push(a);
      current.push(b);
    } else if (current.length) {
      tails.push(current);
      current = [];
    }
  }
  if (current.length) tails.push(current);
  return tails;
}

type Landmark = Place & {
  extra?: number[][][];
  aliases?: string;
};
const pool = northRings[0].map(({ x, z }) => [x, z]);
const bronze = northRings[1].map(({ x, z }) => [x, z]);
const theater = historicRings.slice(1).map((r) => r.map(({ x, z }) => [x, z]));
const sites: Landmark[] = [
  {
    name: "Dalton Trumbo Fountain Court",
    ring: basinRing,
    aliases: "fountain plaza",
    entrances: [{ x: -80.2, z: 154.74 }],
  },
  {
    name: "Mary Rippon Outdoor Theatre",
    ring: theater[0],
    extra: theater.slice(1),
    aliases: "outdoor theater shakespeare",
    entrances: [{ x: -162.57, z: 167 }],
  },
  { name: "Buff Pool", ring: pool, entrances: [{ x: 77, z: -111 }] },
  { name: "Monarch of the Plains", aliases: "buffalo bison bronze", ring: bronze },
  ...coreBuildings.map((building) => ({
    ...building,
    aliases: (
      {
        "Indoor Practice Facility and Parking Garage": "IPF",
        "CU Student Recreation Center": "rec center",
        "Joint Institute for Lab Astrophysics": "JILA",
        "Duane Physics and Astrophysics": "Gamow Tower DUAN",
        "The Center for Academic Success and Engagement": "CASE",
        "Duane D-Wing": "DDW LASP Laboratory for Atmospheric and Space Physics",
        "West District Energy Plant": "power plant POWR",
        "Imig Music": "Warner Imig Music College of Music",
        "Woodbury Arts and Sciences": "Woodbury Hall",
        "Guggenheim Geography": "Guggenheim Hall",
        "Hellems Arts and Sciences": "Hellems Hall",
        "Hale Science": "Hale Science Building",
        "Museum of Natural History - Henderson Building": "CU museum HEND",
        "University Memorial Center": "UMC union",
        "Ramaley Biology": "Ramaley Hall",
        "Cheyenne Arapaho Hall": "Chey Arap Cheyenne-Arapaho",
        "Balch Fieldhouse": "field house",
      } as Record<string, string>
    )[building.name],
  })),
  ...districts
    .filter((b) => b.name)
    .map((b) => ({
      ...b,
      aliases: (
        {
          "Integrated Teaching and Learning Laboratory": "ITLL",
          "Gallogly Discovery Learning Center": "DLC",
          "South Tower": "ECST",
          "North Tower": "ECNT",
          "Engineering Center Office Tower": "ECOT Engineering Center",
          "Koelbel Building/Leeds School of Business": "Leeds Koelbel KOBL",
          "Rustandy Building": "Leeds Engineering",
          "Fiske Planetarium": "planetarium FISK",
          "CU Events Center": "Coors Event Center basketball arena",
          "Wolf Law": "law school",
          "Center for Innovation and Creativity": "CINC",
          "Aerospace Engineering Sciences Building": "AERO",
          "Sustainability, Energy and Environment Community": "SEEC",
          "Sustainability Energy and Environment Laboratories": "SEEL",
          "Jennie Smoly Caruthers Biotec Building": "BIOT biotechnology",
          "Ofelia Miramontes and Leonard Baca Education Building": "Fleming MBE",
          "Code Talker Hall": "Residence One",
          "Onizuka Hall": "Williams Village East",
          "Weber Hall": "Bear Creek A",
          "Space Science Building": "SPSC",
          "Chemistry and Applied Mathematics": "CHAP",
        } as Record<string, string>
      )[b.name],
    })),
  franklinField,
  { ...sewallHall, extra: [sewallCourt] },
  {
    name: "Folsom Field",
    ring: folsomOutline,
    extra: [folsomNorth, folsomPitch],
    aliases: "stadium football folsom",
  },
  { name: "Varsity Lake", ring: lakeOutline, aliases: "varsity bridge pond" },
  { name: "Sewall Field", ring: sewallField },
  farrand,
];

// Only an outline within 12 m can name a place, so most are ruled out by a box
// a little wider than that.
const reaches = sites.map(({ ring }) => {
  const xs = ring.map((p) => p[0]),
    zs = ring.map((p) => p[1]);
  return {
    x0: Math.min(...xs) - 13,
    x1: Math.max(...xs) + 13,
    z0: Math.min(...zs) - 13,
    z1: Math.max(...zs) + 13,
  };
});

export function placeName(x: number, z: number) {
  // Give priority to a facade within a few strides. The title views
  // use broader areas to retain context when walking out across the lawns.
  let distance2 = 12 * 12;
  let closest = "";
  for (const [s, { ring, name }] of sites.entries()) {
    const { x0, x1, z0, z1 } = reaches[s];
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[j],
        [bx, bz] = ring[i];
      const dx = bx - ax,
        dz = bz - az;
      const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = (x - ax - u * dx) ** 2 + (z - az - u * dz) ** 2;
      if (d < distance2) {
        closest = name;
        distance2 = d;
      }
    }
  }
  if (x > 475 && x < 530 && z > 425 && z < 442) return "Center for Community";
  if (x > -182 && x < -143 && z > 139 && z < 168) return "Mary Rippon Outdoor Theatre";
  // Identify the approaches by the building across the court, even when
  // a rear service wall is closer to the center of the path.
  if (x > -93 && x < -46 && z > 136 && z < 168) return "Dalton Trumbo Fountain Court";
  if (x > -364 && x < -336 && z > -99 && z < -9) return "Hale Science";
  if (x > -178 && x < -151 && z > 205 && z < 235) return "Henderson Museum";
  if (x > 71 && x < 95 && z > -11 && z < 6) return "Ramaley Biology";
  if (x > -94 && x < -65 && z > 98.8 && z < 109) return "Cristol Chemistry";
  if (x > 243 && x < 273 && z > 337 && z < 374) return "Cheyenne Arapaho Hall";
  if (x > 360 && x < 386 && z > 377 && z < 401) return "Willard Hall";
  if (x > 492 && x < 513 && z > 367 && z < 402) return "Hallett Hall";
  if (x > 364 && x < 394 && z > 154 && z < 250) return "Libby Hall";
  if (x > -94 && x < -65 && z > 90 && z <= 98.8) return "Ekeley Sciences Building";
  if (x > 689 && x < 750 && z > 776 && z < 806) return "Wolf Law";
  if (x > 600 && x < 665 && z > 275 && z < 385) return "Koelbel Building/Leeds School of Business";
  if (x > 598 && x < 660 && z > 538 && z < 590) return "Fiske Planetarium";
  if (x > 2280 && x < 2345 && z > -123 && z < -65) return "Aerospace Engineering Sciences";
  if (x > 2362 && x < 2398 && z > -110 && z < -70) return "SEEC";
  if (x > 79 && x < 145 && z > -473 && z < -427) return "Code Talker Hall";
  if (closest) return closest;
  if (x > -228 && x < -203 && z > 18 && z < 46) return "University Theatre";
  if (x > -218 && x < -199 && z > -133 && z < -93) return "McKenna Languages";
  if (x > -227 && x < -204 && z > 153 && z < 175) return "Lucile Berkeley Buchanan Building";
  if ((x > 92 && x < 118 && z > 60 && z < 76) || (x > 43 && x < 67 && z > 35 && z < 60))
    return "Ketchum Arts and Sciences Building";
  if (x > 140 && x < 181 && z > 30 && z < 58) return "Muenzinger Psychology";
  if (x > 429 && x < 454 && z > 37 && z < 116) return "Benson Earth Sciences";
  if (x > 159 && x < 185 && z > 214 && z < 228) return "JILA";
  if (x > 131 && x < 171 && z > -70 && z < -37) return "Porter Biosciences";
  if (x > -306 && x < -272 && z > 62 && z < 101) return "Guggenheim Geography";
  if (x > -141 && x < -109 && z < -23 && z > -56) return "Woodbury Arts and Sciences";
  if (x > -195 && x < -133 && z > 68 && z < 112) return "Hellems Arts and Sciences";
  if (x > 21 && x < 52 && z > 163 && z < 203) return "Visual Arts Complex";
  if (x > 76 && x < 128 && z > 76 && z < 114) return "ATLAS Center";
  if (x > 25 && x < 79 && z > 213 && z < 317) return "CASE";
  if (x > 128 && x < 207 && z > 338 && z < 357) return "Imig Music";
  if (x > 374 && x < 427 && z > 278 && z < 315) return "Farrand Hall";
  if (z < -300 || x > 562 || z > 515) {
    if (x > 790 && x < 960 && z > 342 && z < 519) return "CU Events Center";
    if (z < -880 && x > 1920 && x < 2130) return "CU Boulder · CINC";
    if (x > 1450 && z < 140 && z > -650) return "East Campus";
    if (x > 1500 && x < 2260 && z > 960) return "Williams Village";
    if (x < 680 && z < -300 && z > -630) return "North Boulder Creek";
    if (x > 545 && x < 800 && z > 55 && z < 260) return "Engineering Center";
    if (x > 455 && x < 1030 && z > 555 && z < 927) return "Kittredge";
    return "Boulder";
  }
  if (x >= 470 && z > -84 && z < 38) return "Franklin Field";
  if (x > 82 && x < 168 && z < -74) return "CU Student Recreation Center";
  if (x > 229 && x < 272 && z < 17 && z > -130) return "Balch Fieldhouse";
  if (x > 440 && z > 425) return "Center for Community";
  if (x > 237 && x < 310 && z > 40 && z < 105) return "Duane Physics and Astrophysics";
  if (x > 255 && x < 466 && z > -190 && z < 80) return "Folsom Field";
  if (x < -244 && x > -348 && z > -156 && z < -78) return "Varsity Lake";
  if (x > -76 && x < 21 && z < -169 && z > -236) return "Sewall Hall";
  if (x > -36 && x < 50 && z < -92 && z > -169) return "Sewall Field";
  if (x > -64 && x < 63 && Math.abs(z) < 52) return "Norlin Library";
  if (x > -167 && x <= -64 && Math.abs(z) < 39) return "Norlin Quad";
  if (Math.hypot(x + 212, z + 59) < 48) return "Old Main";
  if (Math.hypot(x + 162, z + 142) < 93) return "Macky Auditorium";
  if (Math.hypot(x + 60, z - 210) < 94) return "University Memorial Center";
  if (Math.hypot(x - 260, z - 210) < 77) return "Baker Hall";
  if (x > 205 && z > 260 && x < 366 && z < 355) return "Farrand Field";
  if (x < z * 0.95 - 412 && z > 165) return "University Hill";
  return "CU Boulder";
}

export function campusMap(
  plan: HTMLCanvasElement,
  radar: HTMLCanvasElement,
  walker: Walker,
  go: (stop: Stop) => void,
  guide: Pick<ReturnType<typeof createGuide>, "select" | "mark">,
) {
  // Cache the linework once. Both maps sample the same north-up raster.
  const atlas = document.createElement("canvas");
  atlas.width = width;
  atlas.height = depth;
  const base = atlas.getContext("2d")!;
  base.fillStyle = "#426456";
  base.fillRect(0, 0, width, depth);
  base.translate(-extent.left, -extent.top);
  function fillArea(path: number[][], color: string) {
    base.beginPath();
    for (const [x, z] of path) base.lineTo(x, z);
    base.closePath();
    base.fillStyle = color;
    base.fill();
  }
  for (const r of surfaces.fields) fillArea(r, "#568461");
  for (const r of surfaces.water) fillArea(r, "#408eaf");
  for (const r of surfaces.parking) fillArea(r, "#59685f");
  // Surveyed lawns sit above district parking so Main Campus turf keeps
  // the OSM green rings. Athletic pitches stay with the field fill.
  for (const { geometry, properties } of lawns.features) {
    if (properties.kind === "field") continue;
    fillArea((geometry.coordinates as number[][][])[0], "#568461");
  }
  for (const ring of [farrand.ring, sewallField, folsomPitch, franklinField.ring]) fillArea(ring, "#568461");
  base.lineCap = "round";
  base.lineJoin = "round";
  const extended = new Set(perimeterRoads.map((r) => "way/" + r.id));
  // Grounds is the Main Campus survey. District streets keep a way only when
  // they continue past the campus clip, so the same OSM id is not stroked twice.
  const groundsLength = new Map<number, number>();
  const groundsWidth = new Map<number, number>();
  const surveyLines = new Map<number, number[][][]>();
  for (const { geometry, properties } of roads.features) {
    const id = wayNumber(properties.osm_id);
    const line = (geometry.coordinates as number[][]).map(([x, z]) => [x, z]);
    groundsLength.set(id, (groundsLength.get(id) ?? 0) + lineLength(line));
    groundsWidth.set(id, properties.width_m);
    const parts = surveyLines.get(id) ?? [];
    parts.push(line);
    surveyLines.set(id, parts);
  }
  const plazaIds = new Set<number>();
  for (const { properties } of plazas.features) plazaIds.add(wayNumber(properties.osm_id));
  const continuations = new Set<number>();
  for (const street of surfaces.streets) {
    const grounds = groundsLength.get(street.id);
    if (grounds != null && lineLength(street.line) > grounds + 2) continuations.add(street.id);
  }
  const owned = new Set<number>();
  for (const { id } of perimeterRoads) if (id > 0) owned.add(id);
  for (const id of groundsLength.keys()) owned.add(id);
  function strokeLine(line: number[][], widthM: number, color: string) {
    base.beginPath();
    for (const [x, z] of line) base.lineTo(x, z);
    base.strokeStyle = color;
    base.lineWidth = widthM;
    base.stroke();
  }
  const streetInk = "#c5d0b4";
  const pathInk = "#aec1a6";
  function strokeCrossing(line: number[][], widthM: number) {
    base.save();
    base.beginPath();
    for (const [x, z] of line) base.lineTo(x, z);
    base.lineCap = "butt";
    base.lineWidth = widthM;
    base.strokeStyle = pathInk;
    base.setLineDash([0.7, 0.65]);
    base.stroke();
    base.restore();
  }
  // Districts keep off-campus tails. Surveyed grounds then restore Main
  // Campus vertices and OSM widths, matching the walkable terrain paint.
  for (const pass of ["road", "path", "crossing"] as const) {
    for (const { id, line, width, kind } of surfaces.streets) {
      if (kind !== pass || plazaIds.has(id)) continue;
      const widthM = groundsWidth.get(id) ?? width;
      const ink = pass === "road" ? streetInk : pathInk;
      if (continuations.has(id)) {
        for (const tail of continuationTails(line, surveyLines.get(id) ?? [])) {
          if (pass === "crossing") strokeCrossing(tail, Math.max(3, widthM));
          else strokeLine(tail, widthM, ink);
        }
        continue;
      }
      if (owned.has(id)) continue;
      if (pass === "crossing") strokeCrossing(line, Math.max(3, widthM));
      else strokeLine(line, widthM, ink);
    }
  }
  for (const { line, width, kind } of perimeterRoads) {
    if (kind === "crossing") continue;
    strokeLine(line, width, kind === "street" || kind === "broadway" ? streetInk : pathInk);
  }
  for (const pass of ["street", "path"] as const) {
    for (const { geometry, properties } of roads.features) {
      const street = properties.class === "street" || properties.class === "arterial";
      if (street !== (pass === "street")) continue;
      if (
        properties.footway === "crossing" ||
        properties.osm_id === "way/46198142" ||
        extended.has(properties.osm_id)
      )
        continue;
      strokeLine(geometry.coordinates as number[][], properties.width_m, street ? streetInk : pathInk);
    }
  }
  for (const { geometry } of plazas.features)
    fillArea((geometry.coordinates as number[][][])[0], pathInk);
  for (const { geometry, properties } of roads.features) {
    if (properties.tunnel || properties.footway !== "crossing" || extended.has(properties.osm_id)) continue;
    strokeCrossing(geometry.coordinates as number[][], properties.width_m);
  }
  for (const { line, width, kind } of perimeterRoads) {
    if (kind !== "crossing") continue;
    strokeCrossing(line, width);
  }
  // Match the walkable paving that OSM centerlines leave short of a door.
  base.fillStyle = pathInk;
  base.fillRect(-89, 135, 45, 36);
  base.fillRect(-43.1, -14.3, 16.2, 26.6);
  base.fillRect(256.35, 221.28, 4.3, 13.4);
  base.fillRect(247, 221.5, 23, 10.5);
  base.fillRect(489, 437, 26, 12);
  base.fillRect(87.09, -99.15, 26.9, 9.3);
  base.fillRect(-164, 149.65, 2.88, 26.5);
  base.fillRect(-169.5, 146.5, 13.88, 5.6);
  base.fillRect(398.1, 291.45, 28.5, 12.4);
  base.fillRect(152, 338, 21, 7);
  base.fillRect(119.05, 262.35, 14.4, 4.5);
  base.fillRect(89.1, 98.5, 10.4, 4.7);
  base.fillRect(95.7, 101.6, 3.7, 8.1);
  base.fillRect(37.1, 277.1, 10.6, 6.2);
  base.fillRect(43.9, 252.8, 6.4, 5.1);
  base.fillRect(-82.2, 238.6, 4.5, 4.5);
  base.fillRect(-3, -179.3, 6, 10.6);
  base.fillRect(-67, -204.58, 9, 4.15);
  base.fillRect(-180, -120, 35, 9);
  base.fillRect(-165.3, -115, 5.5, 13);
  base.fillRect(-85.1, 238.55, 62.1, 10.7);
  base.fillRect(-64, 247, 4.5, 4.6);
  base.fillRect(-86.2, 252.4, 8.1, 3.8);
  base.fillRect(307.4, 34.55, 60.2, 8.3);
  base.strokeStyle = pathInk;
  base.lineWidth = 3.2;
  for (const [x0, z0, x1, z1] of [
    [271.19, -3.52, 260.95, 2.83],
    [293.32, 18.55, 290.12, 30.52],
    [311.83, 27.41, 310.06, 35.43],
    [363.48, 28.68, 371.28, 31.53],
    [379.63, 21.55, 383.68, 27.41],
    [401.63, -0.13, 404.61, 8.86],
    [446.77, -45.58, 450.49, -45.05],
    [450.52, -109.38, 454.96, -109.23],
  ] as const) {
    base.beginPath();
    base.moveTo(x0, z0);
    base.lineTo(x1, z1);
    base.stroke();
  }
  base.fillRect(602.1, 247.7, 12.2, 15.2);
  base.fillRect(762.2, 141.35, 6.6, 7.15);
  for (const b of districts) fillArea(b.ring, b.district ? "#c69a77" : "#79867a");
  for (const r of works) fillArea(r, "#a76039");
  base.fillStyle = "#c69a77";
  base.strokeStyle = "#573f35";
  base.lineWidth = 0.8;
  for (const building of coreBuildings) {
    base.beginPath();
    for (const [x, z] of building.ring) base.lineTo(x, z);
    base.closePath();
    base.fill();
    base.stroke();
  }
  fillArea(sewallHall.ring, "#c69a77");
  fillArea(sewallCourt, "#61826a");
  fillArea(folsomOutline, "#c69a77");
  fillArea(folsomNorth, "#c69a77");
  for (const outline of theater) fillArea(outline, "#c69a77");
  fillArea(basinRing, "#408eaf");
  fillArea(pool, "#408eaf");
  fillArea(bronze, "#665338");
  fillArea(lakeOutline, "#408eaf");
  base.fillStyle = pathInk;
  paintBridgeAprons(base);
  base.beginPath();
  for (const [x, z] of bridgeEnds) base.lineTo(x, z);
  // Walkable deck is 3.88 m across, wider than the 1.8 m OSM centerline.
  base.lineWidth = 3.88;
  base.strokeStyle = "#f1dbb3";
  base.stroke();
  const zoom = document.querySelector<HTMLButtonElement>("#mapScale")!;
  let scale = 1.06,
    centerX = 73,
    centerZ = 105;
  const field = document.querySelector<HTMLInputElement>("#lookup")!;
  const matches = document.querySelector<HTMLElement>("#matches")!;
  const codes = new Map(Object.entries(buildingCodes).map(([code, name]) => [name, code.toLowerCase()]));
  const landmarks = sites.map((building) => {
    const { name, ring } = building;
    const path = new Path2D();
    for (const outline of [ring, ...(building.extra ?? [])]) {
      path.moveTo(outline[0][0], outline[0][1]);
      for (const [x, z] of outline) path.lineTo(x, z);
      path.closePath();
    }
    const code = codes.get(name) ?? "";
    const initials = name
      .split(/\s+/)
      .map((part) => part[0])
      .join("");
    return {
      path,
      building,
      code,
      initials: initials.toLowerCase(),
      terms: (name + " " + code + " " + initials + " " + (building.aliases ?? "")).toLowerCase(),
    };
  });
  let selected: Landmark | undefined;
  function project(x: number, z: number) {
    return [plan.width / 2 + (x - centerX) * scale, plan.height / 2 + (z - centerZ) * scale] as const;
  }
  function draw(small: boolean) {
    const canvas = small ? radar : plan;
    const ctx = canvas.getContext("2d")!;
    const { x, z } = walker.position;
    const s = small ? 1.65 : scale;
    const [cx, cy] = small ? [canvas.width / 2, canvas.height / 2] : project(x, z);
    const ox = cx - x * s,
      oy = cy - z * s;
    ctx.fillStyle = "#426456";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(atlas, ox + extent.left * s, oy + extent.top * s, width * s, depth * s);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 22px system-ui";
    if (!small) {
      ctx.strokeStyle = "#e9efdd9e";
      ctx.setLineDash([9, 8]);
      ctx.lineWidth = 2;
      const { left, right, top, bottom } = WALK_LIMITS;
      ctx.strokeRect(...project(left, top), (right - left) * scale, (bottom - top) * scale);
      ctx.setLineDash([]);
      ctx.strokeStyle = "#142220";
      ctx.fillStyle = "#fef5dc";
      ctx.lineWidth = scale < 1 ? 6 : 5;
      ctx.font = scale < 1 ? "bold 22px system-ui" : "bold 16px system-ui";
      const labels: [string, number, number][] =
        scale < 1
          ? [
              ["Main Campus", 80, 40],
              ["Norlin Quad", -130, -28],
              ["UMC", -59, 218],
              ["Folsom Field", 355, -72],
              ["Leeds", 632, 329],
              ["Engineering", 650, 153],
              ["Fiske", 629, 564],
              ["Events Center", 875, 444],
              ["Kittredge", 655, 653],
              ["Wolf Law", 721, 838],
            ]
          : [
              ["Norlin Quad", -130, -28],
              ["UMC", -59, 218],
              ["Folsom Field", 355, -72],
              ["Leeds", 632, 329],
              ["Engineering", 650, 153],
              ["Fiske", 629, 564],
              ["Events Center", 875, 444],
              ["Kittredge", 655, 653],
              ["Wolf Law", 721, 838],
            ];
      for (const [label, x, z] of labels) {
        ctx.strokeText(label, ...project(x, z));
        ctx.fillText(label, ...project(x, z));
      }
      const active = landmarks.find((l) => l.building === selected);
      if (active) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(s, s);
        ctx.fillStyle = "#ffcc5b";
        ctx.fill(active.path, "evenodd");
        ctx.lineWidth = 5 / s;
        ctx.strokeStyle = "#fff";
        ctx.stroke(active.path);
        ctx.restore();
      }
    }
    guide.mark(ctx, small, cx, cy, s);
    if (!small) {
      for (const [index, stop] of stops.entries()) {
        const [px, py] = project(stop.x, stop.z);
        ctx.fillStyle = "#ffd36b";
        ctx.strokeStyle = "#392e18";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, scale < 1 ? 10 : 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#172325";
        ctx.font = scale < 1 ? "bold 12px system-ui" : "bold 22px system-ui";
        ctx.fillText(String(index + 1), px, py);
      }
    }
    ctx.fillStyle = "white";
    ctx.font = "bold 22px system-ui";
    ctx.fillText("N", small ? cx : canvas.width - 30, 22);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-walker.yaw);
    if (!small && stops.some((stop) => Math.hypot(x - stop.x, z - stop.z) < 18)) ctx.translate(0, -30);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(12, 13);
    ctx.lineTo(0, 8);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.strokeStyle = "#122126";
    ctx.lineWidth = 3;
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  function hit(e: MouseEvent) {
    const box = plan.getBoundingClientRect();
    const px = ((e.clientX - box.left) * plan.width) / box.width;
    const py = ((e.clientY - box.top) * plan.height) / box.height;
    const stop = stops.find((stop) => {
      const [x, y] = project(stop.x, stop.z);
      return Math.hypot(px - x, py - y) < (scale < 1 ? 11 : 24);
    });
    const building = landmarks.find((l) =>
      plan
        .getContext("2d")!
        .isPointInPath(
          l.path,
          (px - plan.width / 2) / scale + centerX,
          (py - plan.height / 2) / scale + centerZ,
          "evenodd",
        ),
    )?.building;
    return { stop, building };
  }
  function focus(x: number, z: number, all = false) {
    const main = x > -380 && x < 535 && z > -300 && z < 510;
    // Zoomed-out view frames the OSM Main Campus ring so the surveyed
    // walks read at a larger scale than the old multi-campus overview.
    centerX = all ? 268.7 : main ? 73 : x;
    centerZ = all ? 191.5 : main ? 105 : z;
    scale = all ? 0.61 : 1.06;
    zoom.textContent = all ? "Local map" : "Main Campus";
  }
  zoom.onclick = () => {
    const [x, z] = selected?.ring[0] ?? [walker.position.x, walker.position.z];
    focus(x, z, scale > 1);
    draw(false);
  };
  function select(building?: Landmark) {
    selected = building;
    const { x, z } = walker.position;
    if (building) focus(building.ring[0][0], building.ring[0][1]);
    else focus(x, z);
    guide.select(building, placeName(x, z));
    draw(false);
  }
  function search() {
    matches.replaceChildren();
    const query = field.value.trim().toLowerCase();
    matches.hidden = !query;
    // Exact names and campus shorthand win over partial names. In
    // particular, "stadium" should find Folsom before its ticket office.
    function rank({ building, initials, code }: (typeof landmarks)[number]) {
      const name = building.name.toLowerCase();
      if (code === query) return -1;
      if (name === query) return 0;
      if (initials === query || building.aliases?.toLowerCase().split(" ").includes(query)) return 1;
      return name.startsWith(query) ? 2 : 3;
    }
    const found = landmarks.filter((l) => l.terms.includes(query)).sort((a, b) => rank(a) - rank(b));
    select(query ? found[0]?.building : undefined);
    if (!query) return;
    if (!found.length) matches.textContent = "No matching place in this area.";
    for (const item of found) {
      const button = document.createElement("button");
      button.textContent = item.building.name;
      button.onclick = () => select(item.building);
      matches.append(button);
    }
  }
  field.oninput = search;
  plan.onmousemove = (e) => {
    const { stop, building } = hit(e);
    plan.style.cursor = stop || building ? "pointer" : "default";
    plan.title = stop?.title ?? building?.name ?? "";
  };
  plan.onclick = (e) => {
    const { stop, building } = hit(e);
    if (stop) go(stop);
    else select(building);
  };
  return {
    open() {
      field.value = "";
      search();
    },
    radar() {
      draw(true);
    },
  };
}
