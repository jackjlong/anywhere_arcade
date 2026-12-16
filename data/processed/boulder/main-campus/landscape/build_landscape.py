#!/usr/bin/env python3
"""Build main-campus lawns and tree zones from OpenStreetMap.

Runtime placement of individual trees lives in
src/worlds/boulder/main-campus/landscape/placeTrees.ts.
This script writes the real green-space polygons those trees are planted on.

Source: OpenStreetMap map API extract, © OpenStreetMap contributors, ODbL.
Retrieved 2026-12-16. Not a live gameplay dependency.

Requires shapely. Not a game runtime dependency.
"""

from __future__ import annotations

import json
import math
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon, box, mapping
from shapely.ops import linemerge, orient, polygonize, split, unary_union
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parents[5]
OUT = Path(__file__).resolve().parent
OSM_URL = (
    "https://api.openstreetmap.org/api/0.6/map"
    "?bbox=-105.2785,40.0032,-105.2585,40.0130"
)
OSM_CACHE = Path("/tmp/osm/campus-landscape.osm")

# Shared world origin: Norlin Library lawn.
LAT0 = 40.00868
LON0 = -105.27086
LAT0_RAD = math.radians(LAT0)
A = 6378137.0
F = 1 / 298.257223563
E2 = F * (2 - F)
RN = A / math.sqrt(1 - E2 * math.sin(LAT0_RAD) ** 2)
RM = A * (1 - E2) / (1 - E2 * math.sin(LAT0_RAD) ** 2) ** 1.5

# Academic core, in local meters. South cap keeps Farrand / Willard
# and stops short of Baseline. North and west follow the streets.
SOUTH_Z = 470.0
NORTH_Z = -280.0
WEST_X = -620.0
EAST_X = 820.0

OPEN_LAWN_NAMES = {
    "Norlin Quad",
    "Norlin Quadrangle",
    "Sewall Field",
    "Farrand Field",
    "Hawthorne Lawn",
}

# Athletics belong to the Folsom / east campus area, not these quads.
ATHLETICS_NAMES = {
    "CU Student Recreation Center",
    "Dal Ward Athletic Center",
    "Balch Fieldhouse",
    "Folsom Field",
    "Franklin Field",
    "Indoor Practice Facility and Parking Garage",
    "Champions Center",
    "Stadium Ticket Building",
    "Outdoor Workout Center",
}


def project(lat: float, lon: float) -> tuple[float, float]:
    x = math.radians(lon - LON0) * RN * math.cos(LAT0_RAD)
    z = -math.radians(lat - LAT0) * RM
    return (x, z)


def download_osm() -> Path:
    if OSM_CACHE.exists() and OSM_CACHE.stat().st_size > 1_000_000:
        return OSM_CACHE
    OSM_CACHE.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(OSM_URL, headers={"User-Agent": "anywhere-arcade-campus-landscape/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        OSM_CACHE.write_bytes(resp.read())
    return OSM_CACHE


def load_osm(path: Path):
    root = ET.parse(path).getroot()
    nodes: dict[str, tuple[float, float]] = {}
    for node in root.findall("node"):
        nodes[node.get("id")] = project(float(node.get("lat")), float(node.get("lon")))
    return root, nodes


def tags_of(el) -> dict[str, str]:
    return {t.get("k"): t.get("v") for t in el.findall("tag")}


def way_pts(way, nodes) -> list[tuple[float, float]]:
    pts = []
    for nd in way.findall("nd"):
        pt = nodes.get(nd.get("ref"))
        if pt is not None:
            pts.append(pt)
    return pts


def close_ring(pts: list[tuple[float, float]]) -> list[tuple[float, float]] | None:
    if len(pts) < 4:
        return None
    if pts[0] != pts[-1]:
        if math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 1.0:
            pts = pts[:-1] + [pts[0]]
        else:
            return None
    return pts


def as_poly(pts):
    ring = close_ring(pts)
    if ring is None:
        return None
    poly = Polygon(ring)
    if not poly.is_valid:
        poly = make_valid(poly)
    if poly.is_empty:
        return None
    return poly


def pieces(geom):
    if geom is None or geom.is_empty:
        return []
    geom = make_valid(geom)
    if geom.is_empty:
        return []
    out = []
    geoms = list(geom.geoms) if geom.geom_type in {"MultiPolygon", "GeometryCollection"} else [geom]
    for g in geoms:
        if g.geom_type == "Polygon" and g.area > 1:
            out.append(g)
        elif g.geom_type == "MultiPolygon":
            out.extend(p for p in g.geoms if p.area > 1)
    return out


def explode_lines(geom):
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == "LineString":
        return [geom]
    if geom.geom_type == "MultiLineString":
        return list(geom.geoms)
    if geom.geom_type == "GeometryCollection":
        lines = []
        for g in geom.geoms:
            lines.extend(explode_lines(g))
        return lines
    return []


def merge_lines(lines: list[LineString]) -> LineString | None:
    if not lines:
        return None
    merged = linemerge(unary_union(lines))
    parts = explode_lines(merged)
    if not parts:
        return None
    # Bridge gaps up to 25m so a split centerline still cuts the clip.
    parts = sorted(parts, key=lambda g: g.length, reverse=True)
    coords = list(parts[0].coords)
    unused = parts[1:]
    changed = True
    while changed and unused:
        changed = False
        end = coords[-1]
        start = coords[0]
        best_i = None
        best_d = 25.0
        best_flip = False
        best_at_end = True
        for i, part in enumerate(unused):
            a, b = part.coords[0], part.coords[-1]
            for target, at_end in ((end, True), (start, False)):
                for pt, flip in ((a, False), (b, True)):
                    d = math.hypot(pt[0] - target[0], pt[1] - target[1])
                    if d < best_d:
                        best_d = d
                        best_i = i
                        best_flip = flip
                        best_at_end = at_end
        if best_i is None:
            break
        part = unused.pop(best_i)
        pc = list(part.coords)
        if best_flip:
            pc = pc[::-1]
        if best_at_end:
            if best_d > 0.05:
                coords.extend(pc)
            else:
                coords.extend(pc[1:])
        else:
            pc = pc[::-1]
            if best_d > 0.05:
                coords = pc + coords
            else:
                coords = pc + coords[1:]
        changed = True
    line = LineString(coords)
    return line if line.length > 20 else None


def extend_ends(line: LineString, extra: float) -> LineString:
    coords = list(line.coords)
    x0, y0 = coords[0]
    x1, y1 = coords[1]
    dx, dy = x0 - x1, y0 - y1
    length = math.hypot(dx, dy) or 1.0
    start = (x0 + dx / length * extra, y0 + dy / length * extra)
    x0, y0 = coords[-1]
    x1, y1 = coords[-2]
    dx, dy = x0 - x1, y0 - y1
    length = math.hypot(dx, dy) or 1.0
    end = (x0 + dx / length * extra, y0 + dy / length * extra)
    return LineString([start, *coords, end])


def split_keep(region, line: LineString, keep: Point):
    cutter = extend_ends(line, 4000)
    parts = split(region, cutter)
    geoms = [g for g in parts.geoms if g.geom_type in {"Polygon", "MultiPolygon"} and not g.is_empty]
    holding = [g for g in geoms if g.contains(keep)]
    if not holding:
        holding = sorted(geoms, key=lambda g: g.distance(keep))[:1]
    kept = unary_union(holding)
    return make_valid(kept)


def clean(geom, min_area=8.0):
    kept = [p for p in pieces(geom) if p.area >= min_area]
    if not kept:
        return Polygon()
    return make_valid(unary_union(kept))


def round_geom(geom):
    def rec(coords):
        if isinstance(coords[0], (float, int)):
            return [round(float(coords[0]), 2), round(float(coords[1]), 2)]
        return [rec(c) for c in coords]

    geom = make_valid(geom)
    data = mapping(geom)
    data["coordinates"] = rec(data["coordinates"])
    return data


def feature(geom, props: dict) -> dict | None:
    geom = clean(orient(make_valid(geom), sign=1.0), min_area=props.get("minArea", 8.0))
    if geom.is_empty:
        return None
    props = {k: v for k, v in props.items() if k != "minArea"}
    props["areaM2"] = round(geom.area, 1)
    return {"type": "Feature", "properties": props, "geometry": round_geom(geom)}


def collect(root, nodes):
    roads: dict[str, list[LineString]] = {
        "primary": [],
        "secondary": [],
        "tertiary": [],
        "unclassified": [],
        "residential": [],
        "service": [],
    }
    named_lines: dict[str, list[LineString]] = {}
    buildings = []
    parking = []
    water = []
    pitches = []
    plazas = []
    blocked_land = []
    woods = []
    gardens = []
    lawns = []
    athletics = []
    trees = []
    tree_rows = []

    for node in root.findall("node"):
        t = tags_of(node)
        if t.get("natural") == "tree":
            trees.append(
                {
                    "id": f"node/{node.get('id')}",
                    "at": nodes[node.get("id")],
                    "leaf": t.get("leaf_type"),
                    "cycle": t.get("leaf_cycle"),
                }
            )

    for way in root.findall("way"):
        t = tags_of(way)
        pts = way_pts(way, nodes)
        if len(pts) < 2:
            continue
        name = t.get("name")
        hw = t.get("highway")
        if hw in roads:
            roads[hw].append(LineString(pts))
        if name and hw:
            named_lines.setdefault(name, []).append(LineString(pts))
        if t.get("waterway") in {"river", "stream", "canal"}:
            water.append(LineString(pts).buffer(8.0))

        poly = as_poly(pts) if len(pts) >= 4 else None
        if poly is None:
            if t.get("natural") == "tree_row":
                tree_rows.append(LineString(pts))
            continue

        kind = None
        if t.get("building"):
            buildings.append(poly)
            kind = "building"
        if t.get("amenity") == "parking" or t.get("landuse") in {"parking", "garages"}:
            parking.append(poly)
        if t.get("natural") == "water" or t.get("landuse") == "basin":
            water.append(poly)
        if t.get("leisure") in {"pitch", "track", "stadium", "swimming_pool"}:
            pitches.append(poly)
        if t.get("highway") == "pedestrian" or t.get("landuse") == "pedestrian":
            plazas.append(poly)
        if t.get("landuse") in {"industrial", "construction", "commercial", "retail", "railway"}:
            blocked_land.append(poly)
        if name in ATHLETICS_NAMES or (t.get("leisure") == "sports_centre" and name in ATHLETICS_NAMES):
            athletics.append(poly.buffer(18.0))
        if t.get("leisure") == "pitch" and name in {"Folsom Field", "Franklin Field"}:
            athletics.append(poly.buffer(12.0))

        if kind == "building":
            continue
        entry = {"name": name, "osm": f"way/{way.get('id')}", "geom": poly, "tags": t}
        if t.get("natural") == "wood":
            woods.append(entry)
        elif t.get("leisure") == "garden" or t.get("landuse") == "flowerbed":
            gardens.append(entry)
        elif t.get("leisure") == "park" or t.get("landuse") in {"grass", "meadow", "recreation_ground", "village_green"}:
            lawns.append(entry)
        elif t.get("natural") in {"grassland", "scrub"}:
            lawns.append(entry)

    return {
        "roads": roads,
        "named_lines": named_lines,
        "buildings": buildings,
        "parking": parking,
        "water": water,
        "pitches": pitches,
        "plazas": plazas,
        "blocked_land": blocked_land,
        "woods": woods,
        "gardens": gardens,
        "lawns": lawns,
        "athletics": athletics,
        "trees": trees,
        "tree_rows": tree_rows,
    }


def relation_polys(root, nodes):
    ways = {w.get("id"): w for w in root.findall("way")}
    found = []
    for rel in root.findall("relation"):
        t = tags_of(rel)
        if t.get("type") != "multipolygon":
            continue
        interesting = (
            t.get("landuse") in {"grass", "meadow", "forest"}
            or t.get("leisure") in {"park", "garden"}
            or t.get("natural") == "wood"
        )
        if not interesting:
            continue
        outers = []
        for mem in rel.findall("member"):
            if mem.get("type") != "way" or mem.get("role") == "inner":
                continue
            way = ways.get(mem.get("ref"))
            if way is None:
                continue
            pts = way_pts(way, nodes)
            if len(pts) >= 2:
                outers.append(LineString(pts))
        if not outers:
            continue
        for poly in polygonize(outers):
            if poly.area > 20:
                found.append({"name": t.get("name"), "osm": f"relation/{rel.get('id')}", "geom": poly, "tags": t})
    return found


def buffer_roads(roads) -> list:
    widths = {
        "primary": 12.0,
        "secondary": 8.0,
        "tertiary": 6.5,
        "unclassified": 5.0,
        "residential": 5.0,
        "service": 3.0,
    }
    out = []
    for kind, lines in roads.items():
        if not lines:
            continue
        width = widths[kind]
        merged = unary_union(lines)
        out.append(merged.buffer(width, cap_style="flat", join_style="mitre"))
    return out


def main():
    path = download_osm()
    root, nodes = load_osm(path)
    data = collect(root, nodes)
    for extra in relation_polys(root, nodes):
        if extra["tags"].get("natural") == "wood" or extra["tags"].get("landuse") == "forest":
            data["woods"].append(extra)
        elif extra["tags"].get("leisure") == "garden":
            data["gardens"].append(extra)
        else:
            data["lawns"].append(extra)

    origin = Point(0, 0)
    region = box(WEST_X, NORTH_Z, EAST_X, SOUTH_Z)
    broadway = merge_lines(data["named_lines"].get("Broadway", []))
    university = merge_lines(data["named_lines"].get("University Avenue", []))
    folsom = merge_lines(data["named_lines"].get("Folsom Street", []))
    if broadway is None or university is None or folsom is None:
        raise SystemExit("missing a boundary street")

    # University is the north edge only where the avenue exists; continue it
    # due east and west so the creek corridor stays with the other area.
    u_coords = list(university.coords)
    if u_coords[0][0] > u_coords[-1][0]:
        u_coords = u_coords[::-1]
    university_barrier = LineString([(-3000, u_coords[0][1]), *u_coords, (3000, u_coords[-1][1])])

    clip = split_keep(region, broadway, origin)
    clip = split_keep(clip, university_barrier, origin)
    clip = split_keep(clip, folsom, origin)
    clip = clean(clip.intersection(box(WEST_X, NORTH_Z, EAST_X, SOUTH_Z)), min_area=100)
    if not clip.contains(origin):
        raise SystemExit("clip lost the Norlin lawn origin")

    athletics = unary_union(data["athletics"]) if data["athletics"] else Polygon()
    # Football pitches east of Sewall, even when unnamed.
    for pitch in data["pitches"]:
        c = pitch.centroid
        if c.x > 90 and c.y < 80:
            athletics = unary_union([athletics, pitch.buffer(8)])
    athletics = make_valid(athletics) if not athletics.is_empty else athletics

    blockers = data["buildings"] + data["parking"] + data["water"] + data["pitches"] + data["plazas"] + data["blocked_land"]
    blockers.extend(buffer_roads(data["roads"]))
    if not athletics.is_empty:
        blockers.append(athletics)
    # Building pads keep a small setback so a later wall mesh is not under grass.
    building_pad = unary_union(data["buildings"]).buffer(1.2) if data["buildings"] else Polygon()
    blockers.append(building_pad)

    blocked = unary_union(blockers)
    lawn = clean(clip.difference(blocked), min_area=12)

    def clipped_named(entries, kind: str):
        out = []
        for entry in entries:
            geom = clean(entry["geom"].intersection(lawn), min_area=20)
            if geom.is_empty:
                continue
            out.append({**entry, "geom": geom, "kind": kind})
        return out

    named_lawns = clipped_named(data["lawns"], "lawn")
    named_gardens = clipped_named(data["gardens"], "garden")
    named_woods = clipped_named(data["woods"], "grove")

    open_geoms = []
    for entry in named_lawns:
        if entry["name"] in OPEN_LAWN_NAMES or entry["geom"].area >= 7000:
            open_geoms.append(entry["geom"])
    open_union = unary_union(open_geoms) if open_geoms else Polygon()
    open_interior = open_union.buffer(-15.0).intersection(open_union) if not open_union.is_empty else Polygon()
    open_interior = clean(open_interior, min_area=30)

    zones = []
    remaining = lawn

    def take(geom, props):
        nonlocal remaining
        if geom is None or geom.is_empty:
            return
        piece = clean(geom.intersection(remaining), min_area=18)
        if piece.is_empty:
            return
        zones.append((piece, props))
        remaining = clean(remaining.difference(piece), min_area=8)

    take(open_interior, {"kind": "quad-interior", "spacing": 12.0, "conifer": 0.06, "name": "Open quad interior"})
    garden_union = unary_union([e["geom"] for e in named_gardens]) if named_gardens else Polygon()
    take(garden_union, {"kind": "garden", "spacing": 5.0, "conifer": 0.04, "name": "Campus gardens"})
    wood_union = unary_union([e["geom"] for e in named_woods]) if named_woods else Polygon()
    take(wood_union, {"kind": "grove", "spacing": 4.4, "conifer": 0.36, "name": "Campus grove"})
    take(open_union, {"kind": "quad-edge", "spacing": 5.4, "conifer": 0.1, "name": "Open quad edge"})
    take(remaining, {"kind": "lawn", "spacing": 5.6, "conifer": 0.13, "name": "Main campus lawn"})

    # Tree rows become a narrow planting strip, still on the lawn only.
    row_strips = []
    for row in data["tree_rows"]:
        strip = clean(row.buffer(2.2).intersection(lawn), min_area=8)
        if not strip.is_empty:
            row_strips.append(strip)
    if row_strips:
        take(unary_union(row_strips), {"kind": "row", "spacing": 7.0, "conifer": 0.08, "name": "Mapped tree row"})

    green_features = []
    # One lawn mesh, plus named parts recorded as landmarks rather than overlapping meshes.
    lawn_feature = feature(
        lawn,
        {
            "name": "Main campus lawns",
            "kind": "lawn",
            "source": "OpenStreetMap",
            "note": "Academic-core ground after buildings, roads, parking, water, plazas, and athletic pitches were removed.",
        },
    )
    if lawn_feature:
        green_features.append(lawn_feature)

    landmarks = []
    for entry in named_lawns + named_gardens + named_woods:
        if not entry["name"]:
            continue
        c = entry["geom"].representative_point()
        landmarks.append(
            {
                "name": entry["name"],
                "x": round(c.x, 2),
                "z": round(c.y, 2),
                "kind": entry["kind"],
                "osm": entry["osm"],
                "areaM2": round(entry["geom"].area, 1),
                "note": note_for(entry["name"], entry["kind"]),
            }
        )

    zone_features = []
    for geom, props in zones:
        feat = feature(geom, {**props, "source": "OpenStreetMap", "minArea": 18})
        if feat:
            zone_features.append(feat)

    mapped = []
    lawn_prep = lawn
    for tree in data["trees"]:
        pt = Point(tree["at"])
        if lawn_prep.contains(pt):
            mapped.append(
                {
                    "type": "Feature",
                    "properties": {
                        "osm": tree["id"],
                        "leaf": tree["leaf"],
                        "cycle": tree["cycle"],
                        "mapped": True,
                    },
                    "geometry": {"type": "Point", "coordinates": [round(tree["at"][0], 2), round(tree["at"][1], 2)]},
                }
            )

    bounds = lawn.bounds  # minx, minz, maxx, maxz
    meta = {
        "origin": {"lat": LAT0, "lon": LON0, "name": "Norlin Library lawn"},
        "axes": "x east meters, z south meters, y up",
        "projection": {
            "type": "local tangent plane",
            "ellipsoid": "WGS84",
            "rn": RN,
            "rm": RM,
        },
        "retrieved": "2026-12-16",
        "source": "OpenStreetMap",
        "license": "ODbL-1.0",
        "attribution": "© OpenStreetMap contributors",
        "query": OSM_URL,
        "extentMeters": {
            "minX": round(bounds[0], 2),
            "minZ": round(bounds[1], 2),
            "maxX": round(bounds[2], 2),
            "maxZ": round(bounds[3], 2),
        },
        "lawnAreaM2": round(lawn.area, 1),
        "zoneAreaM2": round(sum(g.area for g, _ in zones), 1),
        "mappedTrees": len(mapped),
        "namedPlaces": [item["name"] for item in landmarks],
    }

    write_fc(OUT / "greens.geojson", green_features)
    write_fc(OUT / "tree-zones.geojson", zone_features)
    write_fc(OUT / "mapped-trees.geojson", mapped)
    extent = feature(clip, {"name": "Main campus landscape extent", "kind": "extent", "minArea": 100})
    write_fc(OUT / "extent.geojson", [extent] if extent else [])
    (OUT / "landmarks.json").write_text(json.dumps({"meta": meta, "landmarks": landmarks}, indent=2) + "\n")

    print(json.dumps(meta, indent=2))
    print("zones:")
    for feat in zone_features:
        p = feat["properties"]
        print(f"  {p['kind']:16} {p['areaM2']:10.1f} m2  spacing {p['spacing']}")
    print("landmarks:")
    for item in landmarks:
        print(f"  {item['name']:28} x={item['x']:8.1f} z={item['z']:8.1f} {item['areaM2']:8.0f} m2")


def note_for(name: str, kind: str) -> str:
    notes = {
        "Norlin Quad": "Open lawn west of Norlin Library, between the library and Old Main, with walks cutting the grass.",
        "Norlin Quadrangle": "Lawn directly in front of Norlin Library on the west side of the building.",
        "Sewall Field": "Open grass north of Norlin Library, in front of Sewall Hall.",
        "Farrand Field": "Large open recreation lawn on the southeast side of central campus, by Farrand Hall.",
        "Hawthorne Lawn": "Small lawn against the south side of Norlin Library.",
        "Engebretson Quad": "Named grass quad on the east edge of central campus, just west of Folsom Street.",
        "Varsity Lake": "Campus shore around Varsity Lake, west of Macky and east of Broadway.",
    }
    if name in notes:
        return notes[name]
    if kind == "grove":
        return "Mapped campus trees. The ground under them is lawn, not a building."
    if kind == "garden":
        return "Planted campus garden bed, separate from the open quads."
    return "Mapped campus lawn inside the Broadway, University Avenue, and Folsom edges."


def write_fc(path: Path, features: list):
    payload = {"type": "FeatureCollection", "features": [f for f in features if f]}
    text = json.dumps(payload) + "\n"
    path.write_text(text)
    # Same GeoJSON under .json so the TypeScript module can import it.
    # Node and Vite only treat a .json extension as JSON.
    if path.suffix == ".geojson":
        path.with_suffix(".json").write_text(text)
    print(f"wrote {path.name} features={len(payload['features'])}")


if __name__ == "__main__":
    main()
