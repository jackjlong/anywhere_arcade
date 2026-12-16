#!/usr/bin/env python3
"""Build CU Boulder main-campus walks and roads from OpenStreetMap.

Clips every mapped walk and road to the OSM "University of Colorado Boulder
(Main Campus)" polygon, projects it into the shared Norlin lawn frame, and
drapes it on a USGS 3DEP elevation grid. Does not invent centerlines.

Output (repo-relative):
  data/processed/boulder/main-campus/grounds/
"""

from __future__ import annotations

import json
import math
import struct
import urllib.request
from collections import defaultdict
from pathlib import Path

LAT0 = 40.00868
LON0 = -105.27086
LATR = math.radians(LAT0)
MLAT = (
    111132.92
    - 559.82 * math.cos(2 * LATR)
    + 1.175 * math.cos(4 * LATR)
    - 0.0023 * math.cos(6 * LATR)
)
MLON = (
    111412.84 * math.cos(LATR)
    - 93.5 * math.cos(3 * LATR)
    + 0.118 * math.cos(5 * LATR)
)

CAMPUS_WAY_ID = "46226108"
MAP_BBOX = (-105.2767, 40.0002, -105.2587, 40.0137)  # W S E N
DEM_PAD = 0.004
USER_AGENT = "anywhere-arcade-grounds/1.0 (educational campus geometry; ODbL)"

ROOT = Path(__file__).resolve().parents[5]
OUT_DIR = ROOT / "data" / "processed" / "boulder" / "main-campus" / "grounds"
OSM_CACHE = Path("/tmp/cu-main-map.osm")
CAMPUS_CACHE = Path("/tmp/main-campus.osm")
DEM_CACHE = Path("/tmp/cu-grounds-dem.tif")

ARTERIAL = {
    "motorway",
    "trunk",
    "primary",
    "motorway_link",
    "trunk_link",
    "primary_link",
}
STREET = {
    "secondary",
    "tertiary",
    "unclassified",
    "residential",
    "living_street",
    "service",
    "secondary_link",
    "tertiary_link",
}
PATH = {"footway", "path", "pedestrian", "steps", "bridleway"}
CYCLE = {"cycleway"}
KEEP = ARTERIAL | STREET | PATH | CYCLE
DROP_HIGHWAY = {
    "proposed",
    "construction",
    "abandoned",
    "razed",
    "disused",
    "planned",
    "corridor",
    "elevator",
    "platform",
    "raceway",
    "bus_guideway",
    "no",
    "escape",
    "bus_stop",
    "rest_area",
    "services",
}

# Rendering widths used only when OSM has no width. Not surveyed.
DEFAULT_WIDTH = {
    "footway": 2.4,
    "path": 1.8,
    "steps": 1.8,
    "pedestrian": 5.0,
    "cycleway": 3.0,
    "service": 5.5,
    "living_street": 6.5,
    "residential": 8.0,
    "unclassified": 9.0,
    "tertiary": 10.0,
    "tertiary_link": 6.0,
    "secondary": 11.0,
    "secondary_link": 6.0,
    "primary": 13.0,
    "primary_link": 5.5,
    "trunk": 14.0,
    "trunk_link": 6.5,
    "motorway": 12.0,
    "motorway_link": 6.0,
    "bridleway": 2.0,
}

SURFACE_MAP = {
    "asphalt": "asphalt",
    "concrete": "concrete",
    "concrete:plates": "concrete",
    "concrete:lanes": "concrete",
    "paving_stones": "paving_stones",
    "sett": "sett",
    "cobblestone": "cobblestone",
    "unhewn_cobblestone": "cobblestone",
    "brick": "brick",
    "gravel": "gravel",
    "fine_gravel": "fine_gravel",
    "pebblestone": "fine_gravel",
    "compacted": "compacted",
    "dirt": "dirt",
    "earth": "dirt",
    "ground": "dirt",
    "grass": "grass",
    "unpaved": "unpaved",
    "paved": "paved",
    "metal": "metal",
    "wood": "wood",
    "grass_paver": "grass",
}

# One-line exterior notes for places a student can find without a label.
# Coordinates are computed from the geometry, not from these strings.
LANDMARK_NOTES = {
    "Norlin Quadrangle": "Broad lawn immediately west of sandstone Norlin Library, with Eaton Humanities and red tile roofs along the sides.",
    "Norlin Quad": "West-campus lawn beside Old Main, Guggenheim Geography, and the University Theatre.",
    "Hawthorne Lawn": "Lawn south of Norlin Library, between Cristol Chemistry, Ketchum, and Ekeley.",
    "Sewall Field": "Open grass north of Norlin, toward Clare Small and Ramaley.",
    "Farrand Field": "Recreation field among sandstone Baker, Cheyenne Arapaho, and Libby halls, with Imig Music beside it.",
    "Engebretson Quad": "Lawn by the engineering center, between sandstone Crosman and Reed halls, with Koelbel to the southeast.",
    "Pleasant Street": "Pedestrian block of Pleasant Street beside Norlin Library and Eaton Humanities.",
    "Central Campus Mall": "Paved walk named Central Campus Mall; Ekeley Sciences is addressed to it.",
    "Euclid Avenue": "Asphalt street south of Norlin, past the UMC and the Center for Academic Success and Engagement.",
    "University Avenue": "Narrow asphalt street on the north side of central campus.",
    "Macky Drive": "Asphalt drive at Macky Auditorium.",
    "Regent Drive": "Multi-lane asphalt road along the engineering center and its parking garage.",
    "Colorado Avenue": "Asphalt avenue past Duane Physics, Muenzinger, and the Gold Biosciences building.",
    "18th Street": "North-south asphalt street on main campus.",
    "19th Street": "North-campus street beside Athens Court and the faculty-staff courts.",
    "Kittredge Loop Drive": "Asphalt loop through the Kittredge halls, by Buckingham, Andrews, and Smith.",
    "Grandview Avenue": "Asphalt street through Athens Court on the north side of campus.",
    "Varsity Bridge": "Paved pedestrian bridge on the west side of campus.",
}

# When a name covers several ways, the landmark sits on this highway.
LANDMARK_HIGHWAY = {"Pleasant Street": "pedestrian"}

GREEN_KIND = {
    "Norlin Quadrangle": "quad",
    "Norlin Quad": "quad",
    "Hawthorne Lawn": "lawn",
    "Sewall Field": "field",
    "Farrand Field": "field",
    "Engebretson Quad": "quad",
}


def xz(lat: float, lon: float) -> tuple[float, float]:
    return ((lon - LON0) * MLON, (LAT0 - lat) * MLAT)


def dist(a, b) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def pip(x: float, z: float, poly: list[tuple[float, float]]) -> bool:
    n = len(poly)
    inside = False
    j = n - 1
    for i in range(n):
        xi, zi = poly[i]
        xj, zj = poly[j]
        if (zi > z) != (zj > z):
            xint = (xj - xi) * (z - zi) / (zj - zi) + xi
            if x < xint:
                inside = not inside
        j = i
    return inside


def dist_to_ring(x: float, z: float, poly: list[tuple[float, float]]) -> float:
    best = 1e18
    n = len(poly)
    for i in range(n):
        ax, az = poly[i]
        bx, bz = poly[(i + 1) % n]
        dx, dz = bx - ax, bz - az
        l2 = dx * dx + dz * dz
        t = 0.0 if l2 == 0 else max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / l2))
        best = min(best, math.hypot(x - (ax + t * dx), z - (az + t * dz)))
    return best


def inside_loose(x: float, z: float, poly: list[tuple[float, float]]) -> bool:
    if pip(x, z, poly):
        return True
    return dist_to_ring(x, z, poly) <= 0.35


def seg_t(a, b, c, d, eps=1e-9):
    rx, rz = b[0] - a[0], b[1] - a[1]
    sx, sz = d[0] - c[0], d[1] - c[1]
    rxs = rx * sz - rz * sx
    qpx, qpz = c[0] - a[0], c[1] - a[1]
    if abs(rxs) < eps:
        return None
    t = (qpx * sz - qpz * sx) / rxs
    u = (qpx * rz - qpz * rx) / rxs
    if -eps <= t <= 1 + eps and -eps <= u <= 1 + eps:
        return max(0.0, min(1.0, t))
    return None


def lerp(a, b, t):
    return (
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
    )


def clip_segment(a, b, poly):
    ts = [0.0, 1.0]
    n = len(poly)
    for i in range(n):
        t = seg_t(a, b, poly[i], poly[(i + 1) % n])
        if t is not None and 1e-8 < t < 1 - 1e-8:
            ts.append(t)
    ts = sorted(ts)
    uniq = [ts[0]]
    for t in ts[1:]:
        if t - uniq[-1] > 1e-7:
            uniq.append(t)
    parts = []
    for t0, t1 in zip(uniq, uniq[1:]):
        if t1 - t0 < 1e-6:
            continue
        tm = (t0 + t1) * 0.5
        mx = a[0] + (b[0] - a[0]) * tm
        mz = a[1] + (b[1] - a[1]) * tm
        if inside_loose(mx, mz, poly):
            parts.append((lerp(a, b, t0), lerp(a, b, t1)))
    return parts


def clip_polyline(pts, poly):
    pieces = []
    cur = []

    def flush():
        nonlocal cur
        if len(cur) >= 2:
            pieces.append(cur)
        cur = []

    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        subs = clip_segment(a, b, poly)
        if not subs:
            flush()
            continue
        for p0, p1 in subs:
            if cur and dist(cur[-1], p0) <= 1e-4:
                cur.append(p1)
            else:
                flush()
                cur = [p0, p1]
        end = subs[-1][1]
        if dist(end, b) > 1e-4:
            flush()
    flush()
    return pieces


def polygon_area(pts) -> float:
    area = 0.0
    n = len(pts)
    for i in range(n):
        x0, z0 = pts[i][0], pts[i][1]
        x1, z1 = pts[(i + 1) % n][0], pts[(i + 1) % n][1]
        area += x0 * z1 - x1 * z0
    return area / 2


def _open_ring(pts):
    ring = [(p[0], p[1]) for p in pts]
    if len(ring) > 1 and dist(ring[0], ring[-1]) < 1e-8:
        ring = ring[:-1]
    return ring


class _ClipNode:
    def __init__(self, x, z, inter=False, entry=False):
        self.x = x
        self.z = z
        self.inter = inter
        self.entry = entry
        self.next = None
        self.neighbor = None
        self.visited = False


def _link_ring(pts):
    nodes = [_ClipNode(p[0], p[1]) for p in pts]
    for i, node in enumerate(nodes):
        node.next = nodes[(i + 1) % len(nodes)]
    return nodes


def _seg_tu(a, b, c, d, eps=1e-9):
    rx, rz = b[0] - a[0], b[1] - a[1]
    sx, sz = d[0] - c[0], d[1] - c[1]
    denom = rx * sz - rz * sx
    qpx, qpz = c[0] - a[0], c[1] - a[1]
    if abs(denom) < eps:
        return None
    t = (qpx * sz - qpz * sx) / denom
    u = (qpx * rz - qpz * rx) / denom
    if eps < t < 1 - eps and eps < u < 1 - eps:
        return t, u
    return None


def clip_polygon(subject, clip):
    """Intersect a lawn ring with the campus ring. Both may be concave.

    Returns open rings that lie inside the clip. A lawn fully inside is
    returned unchanged. A lawn that contains the clip returns the clip.
    """
    subject = _open_ring(subject)
    clip = _open_ring(clip)
    if len(subject) < 3 or len(clip) < 3:
        return []
    if polygon_area(subject) < 0:
        subject = list(reversed(subject))
    if polygon_area(clip) < 0:
        clip = list(reversed(clip))
    subject_nodes = _link_ring(subject)
    clip_nodes = _link_ring(clip)
    pairs = []
    for i, start in enumerate(subject_nodes):
        end = subject_nodes[(i + 1) % len(subject_nodes)]
        for j, c0 in enumerate(clip_nodes):
            c1 = clip_nodes[(j + 1) % len(clip_nodes)]
            hit = _seg_tu((start.x, start.z), (end.x, end.z), (c0.x, c0.z), (c1.x, c1.z))
            if hit is None:
                continue
            t, u = hit
            x = start.x + (end.x - start.x) * t
            z = start.z + (end.z - start.z) * t
            tm = max(0.0, t - 1e-4)
            px = start.x + (end.x - start.x) * tm
            pz = start.z + (end.z - start.z) * tm
            entry = not pip(px, pz, clip)
            left = _ClipNode(x, z, True, entry)
            right = _ClipNode(x, z, True, not entry)
            left.neighbor = right
            right.neighbor = left
            pairs.append((t, i, left, u, j, right))
    by_subject = defaultdict(list)
    by_clip = defaultdict(list)
    for t, i, left, u, j, right in pairs:
        by_subject[i].append((t, left))
        by_clip[j].append((u, right))

    def insert(orig, grouped):
        for index, items in grouped.items():
            items.sort(key=lambda item: item[0])
            cursor = orig[index]
            for _, node in items:
                node.next = cursor.next
                cursor.next = node
                cursor = node

    insert(subject_nodes, by_subject)
    insert(clip_nodes, by_clip)
    if not pairs:
        def on_clip(point, ring) -> bool:
            return pip(point[0], point[1], ring) or dist_to_ring(point[0], point[1], ring) <= 0.75

        # Vertices that sit on the boundary fail a strict point-in-polygon test.
        if all(on_clip(point, clip) for point in subject):
            return [subject]
        if all(on_clip(point, subject) for point in clip):
            return [clip]
        return []
    rings = []
    for _, _, left, _, _, _ in pairs:
        if not left.entry or left.visited:
            continue
        ring = []
        current = left
        guard = 0
        while guard < 10000:
            guard += 1
            ring.append((current.x, current.z))
            current.visited = True
            if current.neighbor is not None:
                current.neighbor.visited = True
            if current.inter and current is not left:
                nxt = current.neighbor
                if nxt is left:
                    break
                current = nxt.next
            else:
                current = current.next
            if current is left:
                break
        cleaned = []
        for point in ring:
            if not cleaned or dist(cleaned[-1], point) > 1e-6:
                cleaned.append(point)
        if len(cleaned) >= 2 and dist(cleaned[0], cleaned[-1]) < 1e-6:
            cleaned = cleaned[:-1]
        if len(cleaned) >= 3 and abs(polygon_area(cleaned)) > 0.5:
            if polygon_area(cleaned) < 0:
                cleaned = list(reversed(cleaned))
            rings.append(cleaned)
    return rings


def round_pt(p):
    return (round(p[0], 2), round(p[1], 2), round(p[2], 2))


def clean_line(pts):
    rounded = [round_pt(p) for p in pts]
    out = [rounded[0]]
    for p in rounded[1:]:
        if p[0] != out[-1][0] or p[1] != out[-1][1]:
            out.append(p)
    if len(out) < 2:
        return []
    length = sum(dist(out[i], out[i - 1]) for i in range(1, len(out)))
    if length < 0.5:
        return []
    return out


def line_length(pts) -> float:
    return sum(dist(pts[i], pts[i - 1]) for i in range(1, len(pts)))


def parse_width(raw: str | None) -> float | None:
    if not raw:
        return None
    token = raw.split(";")[0].strip().lower().replace(",", ".")
    unit = None
    for suffix in ("meters", "meter", "feet", "foot", "ft", "m"):
        if token.endswith(suffix):
            unit = suffix
            token = token[: -len(suffix)].strip()
            break
    if token.endswith("'"):
        unit = "ft"
        token = token[:-1].strip()
    try:
        value = float(token)
    except ValueError:
        return None
    if unit in ("ft", "feet", "foot"):
        value *= 0.3048
    if value < 0.4 or value > 45:
        return None
    return value


def parse_lanes(raw: str | None) -> float | None:
    if not raw:
        return None
    token = raw.split(";")[0].split(".")[0].strip()
    try:
        value = float(token)
    except ValueError:
        return None
    if value < 1 or value > 12:
        return None
    return value


def road_class(highway: str) -> str:
    if highway in ARTERIAL:
        return "arterial"
    if highway in CYCLE:
        return "cycle"
    if highway in PATH:
        return "path"
    return "street"


def width_for(tags: dict) -> tuple[float, str]:
    parsed = parse_width(tags.get("width"))
    if parsed is not None:
        return parsed, "osm"
    estimated = parse_width(tags.get("est_width"))
    if estimated is not None:
        return estimated, "est_width"
    lanes = parse_lanes(tags.get("lanes"))
    if lanes is not None and tags.get("highway") in STREET | ARTERIAL:
        # Marked lanes plus a little shoulder. A documented default, not a survey.
        return round(lanes * 3.35 + 0.8, 2), "lanes"
    highway = tags.get("highway", "")
    if tags.get("service") == "parking_aisle":
        return 6.0, "default"
    if tags.get("service") == "driveway":
        return 3.5, "default"
    if tags.get("footway") == "crossing":
        return 3.5, "default"
    if tags.get("footway") == "sidewalk":
        return 2.4, "default"
    return DEFAULT_WIDTH.get(highway, 3.0), "default"


def surface_for(tags: dict, highway: str) -> str:
    raw = (tags.get("surface") or "").split(";")[0].strip().lower()
    if raw in SURFACE_MAP:
        return SURFACE_MAP[raw]
    if raw:
        return raw
    if highway in PATH or highway in CYCLE:
        return "concrete"
    return "asphalt"


def fetch(url: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 1000:
        print(f"cache {dest} ({dest.stat().st_size} bytes)")
        return
    print(f"get {url}")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=180) as resp:
        dest.write_bytes(resp.read())
    print(f"wrote {dest} ({dest.stat().st_size} bytes)")


def _tiff_array(data: bytes, tags: dict, tag: int) -> list[int]:
    typ, count, val = tags[tag]
    if count == 1:
        return [val & 0xFFFF if typ == 3 else val]
    nbytes = count * (2 if typ == 3 else 4)
    fmt = "<" + ("H" if typ == 3 else "I") * count
    return list(struct.unpack(fmt, data[val : val + nbytes]))


def read_dem(path: Path) -> "Dem":
    """Read a tiled float32 GeoTIFF from the 3DEP image server.

    The server georeferences the raster in Web Mercator even when the request
    bbox is WGS84. Sampling converts lat/lon to EPSG:3857 and bilinear-filters.
    """
    data = path.read_bytes()
    if data[:2] != b"II" or data[2:4] != b"*\x00":
        raise SystemExit(f"{path} is not a little-endian TIFF")
    ifd = struct.unpack_from("<I", data, 4)[0]
    ntags = struct.unpack_from("<H", data, ifd)[0]
    tags = {}
    for i in range(ntags):
        entry = ifd + 2 + i * 12
        tag, typ, count, val = struct.unpack_from("<HHII", data, entry)
        tags[tag] = (typ, count, val)

    def one(tag: int) -> int:
        typ, count, val = tags[tag]
        if count != 1:
            raise SystemExit(f"tiff tag {tag} count {count}")
        return val & 0xFFFF if typ == 3 else val

    width, height, bps = one(256), one(257), one(258)
    if bps != 32 or one(339) != 3:
        raise SystemExit("expected float32 DEM")
    tile_w, tile_h = one(322), one(323)
    offsets = _tiff_array(data, tags, 324)
    across = math.ceil(width / tile_w)
    down = math.ceil(height / tile_h)
    if len(offsets) != across * down:
        raise SystemExit(f"expected {across * down} tiles, got {len(offsets)}")
    values = [0.0] * (width * height)
    tile_n = tile_w * tile_h
    for tile_index, offset in enumerate(offsets):
        tile = struct.unpack_from("<" + "f" * tile_n, data, offset)
        tx = tile_index % across
        ty = tile_index // across
        for ly in range(tile_h):
            py = ty * tile_h + ly
            if py >= height:
                break
            row = tile[ly * tile_w : ly * tile_w + tile_w]
            for lx, value in enumerate(row):
                px = tx * tile_w + lx
                if px >= width:
                    break
                values[py * width + px] = value
    scale = struct.unpack_from("<3d", data, tags[33550][2])
    tie = struct.unpack_from("<6d", data, tags[33922][2])
    return Dem(width, height, values, tie[3], tie[4], scale[0], scale[1])


class Dem:
    def __init__(self, width, height, values, origin_x, origin_y, scale_x, scale_y):
        self.width = width
        self.height = height
        self.values = values
        # GeoTIFF model tiepoint: pixel (0, 0) in EPSG:3857 meters.
        self.origin_x = origin_x
        self.origin_y = origin_y
        self.scale_x = scale_x
        self.scale_y = scale_y

    def sample_abs(self, lat: float, lon: float) -> float:
        radius = 6378137.0
        mx = radius * math.radians(lon)
        my = radius * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
        px = (mx - self.origin_x) / self.scale_x
        py = (self.origin_y - my) / self.scale_y
        if not (0 <= px < self.width - 1 and 0 <= py < self.height - 1):
            raise SystemExit(f"DEM sample outside raster lat={lat} lon={lon} px={px:.1f} py={py:.1f}")
        x0 = int(math.floor(px))
        y0 = int(math.floor(py))
        x1 = x0 + 1
        y1 = y0 + 1
        tx = px - x0
        ty = py - y0

        def at(ix: int, iy: int) -> float:
            value = self.values[iy * self.width + ix]
            if value < 100:
                raise SystemExit(f"DEM nodata at pixel {ix},{iy}")
            return value

        v00, v10 = at(x0, y0), at(x1, y0)
        v01, v11 = at(x0, y1), at(x1, y1)
        return (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty


def load_osm(path: Path):
    import xml.etree.ElementTree as ET

    root = ET.parse(path).getroot()
    nodes = {}
    for node in root.findall("node"):
        nodes[node.attrib["id"]] = (float(node.attrib["lat"]), float(node.attrib["lon"]))
    ways = []
    for way in root.findall("way"):
        tags = {t.attrib["k"]: t.attrib["v"] for t in way.findall("tag")}
        refs = [nd.attrib["ref"] for nd in way.findall("nd")]
        ways.append((way.attrib["id"], tags, refs))
    relations = []
    for rel in root.findall("relation"):
        tags = {t.attrib["k"]: t.attrib["v"] for t in rel.findall("tag")}
        members = [(m.attrib["type"], m.attrib["ref"], m.attrib.get("role", "")) for m in rel.findall("member")]
        relations.append((rel.attrib["id"], tags, members))
    return nodes, ways, relations


def chain_rings(node_rings: list[list[str]]) -> list[list[str]]:
    """Join way fragments that share endpoints. Each result is a closed ring."""
    unused = [list(part) for part in node_rings if len(part) >= 2]
    rings = []
    while unused:
        ring = unused.pop(0)
        guard = 0
        progressed = True
        while progressed and unused and guard < 1000:
            guard += 1
            progressed = False
            for i, part in enumerate(unused):
                if part[0] == ring[-1]:
                    ring.extend(part[1:])
                elif part[-1] == ring[-1]:
                    ring.extend(reversed(part[:-1]))
                elif part[-1] == ring[0]:
                    ring = part[:-1] + ring
                elif part[0] == ring[0]:
                    ring = list(reversed(part[1:])) + ring
                else:
                    continue
                unused.pop(i)
                progressed = True
                break
        if ring[0] == ring[-1] and len(ring) >= 4:
            rings.append(ring)
    return rings


def shoelace_centroid(pts):
    area = 0.0
    cx = 0.0
    cz = 0.0
    n = len(pts)
    for i in range(n):
        x0, z0 = pts[i][0], pts[i][1]
        x1, z1 = pts[(i + 1) % n][0], pts[(i + 1) % n][1]
        cross = x0 * z1 - x1 * z0
        area += cross
        cx += (x0 + x1) * cross
        cz += (z0 + z1) * cross
    if abs(area) < 1e-6:
        return (sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n)
    area *= 0.5
    return (cx / (6 * area), cz / (6 * area))


def point_on_line(pts):
    target = line_length(pts) * 0.5
    walked = 0.0
    for i in range(1, len(pts)):
        step = dist(pts[i], pts[i - 1])
        if walked + step >= target:
            t = 0 if step == 0 else (target - walked) / step
            return (
                pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
                pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
            )
        walked += step
    return pts[len(pts) // 2][0], pts[len(pts) // 2][1]


def self_test():
    square = [(0, 0), (10, 0), (10, 10), (0, 10)]
    assert abs(xz(LAT0, LON0)[0]) < 1e-6 and abs(xz(LAT0, LON0)[1]) < 1e-6

    def flat(a, b):
        return clip_segment((a[0], a[1], 0), (b[0], b[1], 0), square)

    through = flat((-5, 5), (15, 5))
    assert len(through) == 1, through
    assert abs(through[0][0][0] - 0) < 1e-6 and abs(through[0][1][0] - 10) < 1e-6
    assert flat((1, 1), (9, 1))[0][0][0] == 1
    assert flat((-5, -5), (-1, -1)) == []
    notch = [(0, 0), (10, 0), (10, 10), (6, 10), (6, 4), (4, 4), (4, 10), (0, 10)]
    split = clip_segment((2, 8, 0), (8, 8, 0), notch)
    assert len(split) == 2, split
    assert abs(split[0][1][0] - 4) < 1e-6
    assert abs(split[1][0][0] - 6) < 1e-6
    poly_line = [(2, 8, 0), (8, 8, 0)]
    pieces = clip_polyline(poly_line, notch)
    assert len(pieces) == 2
    kept = clean_line([(0, 0, 0), (0, 0, 0), (3, 0, 1)])
    assert len(kept) == 2 and kept[1][2] == 1
    assert clean_line([(0, 0, 0), (0.2, 0, 0)]) == []
    assert parse_width("4.5 m") == 4.5
    assert abs(parse_width("10 ft") - 3.048) < 1e-3
    assert width_for({"highway": "footway", "footway": "sidewalk"}) == (2.4, "default")
    assert width_for({"highway": "tertiary", "width": "11"})[1] == "osm"
    assert road_class("primary_link") == "arterial"
    assert road_class("cycleway") == "cycle"
    assert surface_for({"surface": "concrete:plates"}, "footway") == "concrete"
    assert surface_for({}, "footway") == "concrete"
    assert surface_for({}, "tertiary") == "asphalt"
    inside = clip_polygon([(1, 1), (4, 1), (4, 4), (1, 4)], square)
    assert len(inside) == 1 and abs(abs(polygon_area(inside[0])) - 9) < 0.1
    assert clip_polygon([(20, 20), (22, 20), (22, 22)], square) == []
    overlap = clip_polygon(square, [(5, -5), (15, -5), (15, 5), (5, 5)])
    assert len(overlap) == 1 and abs(abs(polygon_area(overlap[0])) - 25) < 0.2
    bar = clip_polygon([(1, 7), (9, 7), (9, 9), (1, 9)], notch)
    assert len(bar) == 2 and abs(sum(abs(polygon_area(r)) for r in bar) - 12) < 0.2
    print("self-test ok")


def main():
    self_test()
    west, south, east, north = MAP_BBOX
    fetch(
        f"https://api.openstreetmap.org/api/0.6/map?bbox={west},{south},{east},{north}",
        OSM_CACHE,
    )
    fetch(
        f"https://api.openstreetmap.org/api/0.6/way/{CAMPUS_WAY_ID}/full",
        CAMPUS_CACHE,
    )
    dem_w, dem_s, dem_e, dem_n = (
        west - DEM_PAD,
        south - DEM_PAD,
        east + DEM_PAD,
        north + DEM_PAD,
    )
    # ~8 m cells across the campus.
    dem_width, dem_height = 220, 200
    fetch(
        "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage"
        f"?bbox={dem_w},{dem_s},{dem_e},{dem_n}&bboxSR=4326&size={dem_width},{dem_height}"
        "&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image",
        DEM_CACHE,
    )
    dem = read_dem(DEM_CACHE)
    if (dem.width, dem.height) != (dem_width, dem_height):
        raise SystemExit(f"DEM size {dem.width}x{dem.height}, expected {dem_width}x{dem_height}")
    origin_abs = dem.sample_abs(LAT0, LON0)
    west_abs = dem.sample_abs(LAT0, LON0 - 0.003)
    east_abs = dem.sample_abs(LAT0, LON0 + 0.003)
    print(f"origin elevation {origin_abs:.2f} m  west {west_abs:.2f}  east {east_abs:.2f}")
    if not (1400 < origin_abs < 1900):
        raise SystemExit(f"DEM origin elevation {origin_abs} is not Boulder")
    if west_abs + 0.4 < east_abs:
        raise SystemExit("DEM slopes down toward the Flatirons; row order is wrong")

    def elevate(lat, lon, x, z):
        return (x, z, dem.sample_abs(lat, lon) - origin_abs)

    def elevate_xz(x, z):
        # Inverse of the local frame. Clip intersections have no OSM node.
        lat = LAT0 - z / MLAT
        lon = LON0 + x / MLON
        return elevate(lat, lon, x, z)

    nodes, ways, relations = load_osm(OSM_CACHE)
    campus_nodes, campus_ways, _ = load_osm(CAMPUS_CACHE)
    campus_way = next(w for w in campus_ways if w[0] == CAMPUS_WAY_ID)
    campus_refs = campus_way[2]
    if campus_refs[0] == campus_refs[-1]:
        campus_refs = campus_refs[:-1]
    poly = [xz(*campus_nodes[ref]) for ref in campus_refs]
    if not pip(0, 0, poly):
        raise SystemExit("Norlin origin is outside the main campus polygon")

    way_by_id = {wid: (tags, refs) for wid, tags, refs in ways}
    features = []
    skipped = defaultdict(int)
    for wid, tags, refs in ways:
        highway = tags.get("highway")
        if highway not in KEEP:
            continue
        if highway in DROP_HIGHWAY or tags.get("indoor") == "yes":
            skipped["dropped"] += 1
            continue
        if tags.get("area") == "yes":
            continue
        coords = []
        missing = False
        for ref in refs:
            if ref not in nodes:
                missing = True
                break
            lat, lon = nodes[ref]
            x, z = xz(lat, lon)
            coords.append((x, z, 0.0))
        if missing or len(coords) < 2:
            skipped["incomplete"] += 1
            continue
        parts = clip_polyline(coords, poly)
        for index, part in enumerate(parts):
            cleaned = clean_line([elevate_xz(p[0], p[1]) for p in part])
            if not cleaned:
                skipped["sliver"] += 1
                continue
            width, width_source = width_for(tags)
            props = {
                "class": road_class(highway),
                "highway": highway,
                "surface": surface_for(tags, highway),
                "width_m": width,
                "width_source": width_source,
                "length_m": round(line_length(cleaned), 2),
                "osm_id": f"way/{wid}",
            }
            if len(parts) > 1:
                props["part"] = index
            if tags.get("name"):
                props["name"] = tags["name"]
            for key in ("service", "footway", "sidewalk", "access", "cycleway"):
                if tags.get(key):
                    props[key] = tags[key]
            if tags.get("oneway") in ("yes", "-1", "no"):
                if tags["oneway"] != "no":
                    props["oneway"] = tags["oneway"]
            if tags.get("bridge") and tags["bridge"] != "no":
                props["bridge"] = True
            if tags.get("tunnel") and tags["tunnel"] != "no":
                props["tunnel"] = True
            if tags.get("layer") and tags["layer"] not in ("0",):
                try:
                    props["layer"] = int(tags["layer"])
                except ValueError:
                    pass
            features.append(
                {
                    "type": "Feature",
                    "properties": props,
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [[p[0], p[1], p[2]] for p in cleaned],
                    },
                }
            )

    plazas = []
    for wid, tags, refs in ways:
        if tags.get("highway") != "pedestrian" or tags.get("area") != "yes":
            continue
        if refs[0] != refs[-1]:
            continue
        ring = []
        ok = True
        for ref in refs:
            if ref not in nodes:
                ok = False
                break
            lat, lon = nodes[ref]
            x, z = xz(lat, lon)
            if not pip(x, z, poly):
                ok = False
                break
            ring.append(elevate(lat, lon, x, z))
        if not ok or len(ring) < 4:
            continue
        cleaned = [round_pt(p) for p in ring]
        dedup = [cleaned[0]]
        for p in cleaned[1:]:
            if p != dedup[-1]:
                dedup.append(p)
        if dedup[0] != dedup[-1]:
            dedup.append(dedup[0])
        props = {
            "class": "path",
            "kind": "plaza",
            "highway": "pedestrian",
            "surface": surface_for(tags, "pedestrian"),
            "osm_id": f"way/{wid}",
        }
        if tags.get("name"):
            props["name"] = tags["name"]
        plazas.append(
            {
                "type": "Feature",
                "properties": props,
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [[[p[0], p[1], p[2]] for p in dedup]],
                },
            }
        )

    greens = []
    MIN_GREEN_M2 = 40

    def lawn_tags(tags: dict) -> bool:
        if tags.get("landuse") in {"grass", "meadow", "village_green", "recreation_ground", "flowerbed"}:
            return True
        if tags.get("leisure") in {"park", "garden", "common"}:
            return True
        return tags.get("natural") == "grassland"

    def green_kind(tags: dict) -> str:
        name = (tags.get("name") or "").lower()
        if "quad" in name:
            return "quad"
        if "field" in name:
            return "field"
        if "lawn" in name:
            return "lawn"
        if tags.get("leisure") == "garden" or tags.get("landuse") == "flowerbed":
            return "garden"
        if tags.get("landuse") == "recreation_ground":
            return "field"
        return "lawn"

    def add_green(tags: dict, osm_id: str, ring_xy):
        pieces = clip_polygon(ring_xy, poly)
        for index, piece in enumerate(pieces):
            if abs(polygon_area(piece)) < MIN_GREEN_M2:
                continue
            elevated = [elevate_xz(p[0], p[1]) for p in piece]
            cleaned = [round_pt(p) for p in elevated]
            dedup = [cleaned[0]]
            for point in cleaned[1:]:
                if point[0] != dedup[-1][0] or point[1] != dedup[-1][1]:
                    dedup.append(point)
            if len(dedup) >= 2 and dedup[0] == dedup[-1]:
                dedup = dedup[:-1]
            if len(dedup) < 3:
                continue
            dedup.append(dedup[0])
            props = {
                "kind": green_kind(tags),
                "surface": "garden" if green_kind(tags) == "garden" else "grass",
                "osm_id": osm_id if len(pieces) == 1 else f"{osm_id}#{index}",
            }
            if tags.get("name"):
                props["name"] = tags["name"]
            greens.append(
                {
                    "type": "Feature",
                    "properties": props,
                    "geometry": {"type": "Polygon", "coordinates": [[[p[0], p[1], p[2]] for p in dedup]]},
                }
            )

    relation_outer_ids = {
        ref
        for _, tags, members in relations
        if lawn_tags(tags)
        for typ, ref, role in members
        if typ == "way" and role == "outer"
    }
    for wid, tags, refs in ways:
        if wid in relation_outer_ids or not lawn_tags(tags) or refs[0] != refs[-1]:
            continue
        ring = []
        missing = False
        for ref in refs:
            if ref not in nodes:
                missing = True
                break
            lat, lon = nodes[ref]
            ring.append(xz(lat, lon))
        if missing or len(ring) < 4:
            continue
        add_green(tags, f"way/{wid}", ring)

    relation_lawns = 0
    for rid, tags, members in relations:
        if not lawn_tags(tags):
            continue
        outers = []
        for typ, ref, role in members:
            if typ != "way" or role != "outer" or ref not in way_by_id:
                continue
            outers.append(way_by_id[ref][1])
        for index, ring_ids in enumerate(chain_rings(outers)):
            ring = []
            missing = False
            for ref in ring_ids:
                if ref not in nodes:
                    missing = True
                    break
                ring.append(xz(*nodes[ref]))
            if missing or len(ring) < 4:
                continue
            osm_id = f"relation/{rid}" if len(chain_rings(outers)) == 1 else f"relation/{rid}#{index}"
            add_green(tags, osm_id, ring)
            relation_lawns += 1
    if not any(feature["properties"].get("name") == "Engebretson Quad" for feature in greens):
        raise SystemExit("Engebretson Quad did not survive clipping")
    print(f"lawn relations kept {relation_lawns}")

    def collection(name, feats):
        return {
            "type": "FeatureCollection",
            "name": name,
            "crs_note": (
                "coordinates are [east_m, south_m, up_m] from the Norlin lawn origin "
                f"({LAT0}, {LON0}). up_m is USGS 3DEP elevation minus {origin_abs:.2f} m "
                "at that origin. Second coordinate is southing, not elevation."
            ),
            "features": feats,
        }

    # Landmarks: a point that lies on the real geometry.
    by_name_lines = defaultdict(list)
    for feature in features:
        name = feature["properties"].get("name")
        if name in LANDMARK_NOTES:
            by_name_lines[name].append(feature)
    landmarks = []
    largest_named = {}
    for feature in greens:
        name = feature["properties"].get("name")
        if name not in LANDMARK_NOTES:
            continue
        ring = feature["geometry"]["coordinates"][0]
        size = abs(polygon_area(ring[:-1]))
        if name not in largest_named or size > largest_named[name][0]:
            largest_named[name] = (size, feature)
    for name, (_, feature) in largest_named.items():
        ring = feature["geometry"]["coordinates"][0]
        cx, cz = shoelace_centroid(ring[:-1])
        landmarks.append(
            {
                "name": name,
                "x": round(cx, 2),
                "z": round(cz, 2),
                "note": LANDMARK_NOTES[name],
            }
        )
    for name, note in LANDMARK_NOTES.items():
        if name in GREEN_KIND:
            continue
        lines = by_name_lines.get(name) or []
        if not lines:
            print(f"landmark skipped, no clipped geometry: {name}")
            continue
        prefer = LANDMARK_HIGHWAY.get(name)
        if prefer:
            preferred = [feature for feature in lines if feature["properties"]["highway"] == prefer]
            if preferred:
                lines = preferred
        longest = max(lines, key=lambda f: f["properties"]["length_m"])
        coords = longest["geometry"]["coordinates"]
        x, z = point_on_line([(c[0], c[1]) for c in coords])
        landmarks.append({"name": name, "x": round(x, 2), "z": round(z, 2), "note": note})

    extent_ring = []
    for ref in campus_way[2]:
        lat, lon = campus_nodes[ref]
        x, z = xz(lat, lon)
        extent_ring.append(elevate(lat, lon, x, z))
    extent_coords = [[round(p[0], 2), round(p[1], 2), round(p[2], 2)] for p in extent_ring]

    lengths = defaultdict(float)
    counts = defaultdict(int)
    for feature in features:
        cls = feature["properties"]["class"]
        counts[cls] += 1
        lengths[cls] += feature["properties"]["length_m"]
    total_km = sum(lengths.values()) / 1000
    print("features", len(features), "plazas", len(plazas), "greens", len(greens))
    print("counts", dict(counts))
    print("km", {k: round(v / 1000, 2) for k, v in lengths.items()}, "total", round(total_km, 2))
    print("skipped", dict(skipped))
    if counts["path"] < 400 or total_km < 25:
        raise SystemExit("walk network is too small to be the campus; refusing to write")

    xs = [c[0] for f in features for c in f["geometry"]["coordinates"]]
    zs = [c[1] for f in features for c in f["geometry"]["coordinates"]]
    ys = [c[2] for f in features for c in f["geometry"]["coordinates"]]

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    def dump(filename, payload):
        path = OUT_DIR / filename
        path.write_text(json.dumps(payload, separators=(",", ":")) + "\n")
        print(f"wrote {path} ({path.stat().st_size} bytes)")

    dump("roads.geojson", collection("cu-boulder-main-campus-roads", features))
    dump("plazas.geojson", collection("cu-boulder-main-campus-plazas", plazas))
    dump("greens.geojson", collection("cu-boulder-main-campus-greens", greens))
    dump(
        "extent.geojson",
        collection(
            "cu-boulder-main-campus-extent",
            [
                {
                    "type": "Feature",
                    "properties": {
                        "name": "University of Colorado Boulder (Main Campus)",
                        "osm_id": f"way/{CAMPUS_WAY_ID}",
                    },
                    "geometry": {"type": "Polygon", "coordinates": [extent_coords]},
                }
            ],
        ),
    )
    dump("landmarks.json", landmarks)
    sources = {
        "retrieved": "2026-12-16",
        "attribution": "© OpenStreetMap contributors",
        "license": "ODbL-1.0",
        "campus": {
            "name": "University of Colorado Boulder (Main Campus)",
            "osm_id": f"way/{CAMPUS_WAY_ID}",
            "map_bbox": {"west": west, "south": south, "east": east, "north": north},
        },
        "projection": {
            "origin_lat": LAT0,
            "origin_lon": LON0,
            "origin_name": "Norlin Library lawn",
            "x": "east meters",
            "y": "up meters",
            "z": "south meters",
            "meters_per_degree_lat": MLAT,
            "meters_per_degree_lon": MLON,
            "coordinate_order": "[east_m, south_m, up_m]",
        },
        "elevation": {
            "source": "USGS 3DEP Elevation ImageServer",
            "origin_absolute_m": round(origin_abs, 2),
            "up_m": "3DEP sample minus origin_absolute_m",
            "grid": {
                "width": dem.width,
                "height": dem.height,
                "crs": "EPSG:3857",
                "origin_x": dem.origin_x,
                "origin_y": dem.origin_y,
                "scale_m": dem.scale_x,
            },
        },
        "counts": {k: counts[k] for k in ("arterial", "street", "path", "cycle") if counts[k]},
        "kilometers": {k: round(lengths[k] / 1000, 3) for k in lengths},
        "greens": {
            "count": len(greens),
            "hectares": round(
                sum(abs(polygon_area(feature["geometry"]["coordinates"][0][:-1])) for feature in greens) / 10000,
                2,
            ),
        },
        "bounds_m": {
            "min_x": min(xs),
            "max_x": max(xs),
            "min_z": min(zs),
            "max_z": max(zs),
            "min_up": min(ys),
            "max_up": max(ys),
        },
        "excluded": [
            "buildings",
            "highways outside the main campus polygon",
            "indoor ways",
            "proposed or abandoned highways",
            "pedestrian areas are in plazas.geojson, not doubled as centerlines",
            "athletic pitches and courts, including Folsom Field turf",
        ],
        "width_note": "width_m is the OSM width tag when present. Otherwise it is lanes*3.35+0.8 or a class default, and width_source says which. Defaults are for a ribbon mesh, not a survey.",
    }
    dump("sources.json", sources)
    print("done")


if __name__ == "__main__":
    main()
