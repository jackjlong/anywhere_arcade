"""Build additional campus geometry. See docs/DISTRICTS.md for input files."""
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
from PIL import Image
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

folder = Path(sys.argv[1])
out = Path("data/processed/boulder/districts")
base = out.parent / "main-campus"
ways, nodes, doors, relations = {}, {}, {}, {}
sx, sz = 85383.01268494812, 111034.77209016451


def tags(element):
    return {t.get("k"): t.get("v") for t in element.findall("tag")}


for file in sorted(folder.glob("*.osm")):
    root = ET.parse(file)
    for n in root.findall("node"):
        ref = n.get("id")
        nodes[ref] = (round((float(n.get("lon")) + 105.27086) * sx, 2),
                      round((40.00868 - float(n.get("lat"))) * sz, 2))
        if "entrance" in tags(n):
            doors[ref] = tags(n)["entrance"]
    for w in root.findall("way"):
        ways[int(w.get("id"))] = tags(w), [n.get("ref") for n in w.findall("nd")]
    for r in root.findall("relation"):
        if "building" in tags(r):
            relations[int(r.get("id"))] = tags(r), [
                int(m.get("ref")) for m in r.findall("member")
                if m.get("type") == "way" and m.get("role") == "outer"]


def load(name):
    return json.loads((base / "core" / (name + ".json")).read_text())


def save(name, data):
    (out / (name + ".json")).write_text(json.dumps(data, separators=(",", ":")) + "\n")


def points(line):
    return [[round(x, 2), round(z, 2)] for x, z in line.coords]


def coords(ref):
    return [nodes[n] for n in ways[ref][1]]


view = box(-580, -1160, 2790, 1810)
core = load("buildings")["buildings"] + load("neighbors")["buildings"]
existing = STRtree([Polygon(b["ring"]).buffer(0) for b in core] +
                   [Polygon(load("sewall")["outer"]), Polygon(load("folsom")["outline"])])
legacy = load("perimeter")
floors = {b["id"]: b["levels"] for b in legacy["fringe"] + legacy["east"]}
floors.update({1557223791: 6, 734712836: 4, 99613171: 4, 46938886: 4,
               46938901: 2, 1436763895: 4, 46938896: 4, 46938897: 4})
districts = [(ref, Polygon(coords(ref)).buffer(0)) for ref in
             (46226108, 76453704, 203508769, 203508770)]
buildings, streets, parking, fields, water, crossings = [], [], [], [], [], []
members = {w for _, refs in relations.values() for w in refs}


def building(ref, t, ns, poly):
    if ref in (-18555106,206682695) or not view.intersects(poly) or poly.area < 22 or not poly.is_valid:
        return
    if any(existing.geometries[i].intersection(poly).area > poly.area * .35 for i in existing.query(poly)):
        return
    center = poly.representative_point()
    district = next((i for i, shape in districts if shape.contains(center)), 0)
    if not district and -300 < center.x < 680 and -635 < center.y < -300:
        district = -1
    if not district and ref not in floors and poly.area < 140:
        return
    if not district and -360 < center.x < 530 and -250 < center.y < 440:
        return
    name = t.get("name", "") if district or t.get("building") == "university" else ""
    if ref == 205668780:
        name = "Engineering Center Office Tower"
    if ref == 121868888:
        name = "Space Science Building"
    levels = int(t["building:levels"]) if t.get("building:levels", "").isdigit() else 0
    entrances = [dict(x=nodes[n][0], z=nodes[n][1], kind=doors[n]) for n in ns
                 if doors.get(n) in ("main", "yes") and poly.exterior.distance(Point(nodes[n])) < .1]
    # December map fit, rounded metres. CHAP's OSM construction envelope
    # covers staging as well as the structure. Estimate two angled wings.
    if ref == 1436763895:
        poly = Polygon([(693,400),(715,369),(727,381),(754,332),
                        (782,345),(761,381),(741,394),(717,422)])
    if ref == 1557223791:
        # Code Talker's built south face extends farther into the courtyard.
        poly = Polygon([(69,-458),(70,-496),(118,-496),(118,-550),
                        (151,-550),(151,-534),(135,-534),(130,-484),
                        (118,-473),(95,-473),(82,-457)])
    # The four stacked glass connectors between Darley's towers are
    # elevated, so they must not seal the pedestrian gap at grade.
    if 1454459190 <= ref <= 1454459193:
        return
    if ref in (1331891746, 1331891747):
        poly = Polygon([(x+2, z+5) for x,z in poly.exterior.coords])
    buildings.append(dict(id=ref, name=name, district=district,
                          levels=floors.get(ref, levels or (3 if poly.area > 700 else 2)),
                          mappedLevels=levels, entrances=entrances,
                          ring=points(poly.exterior if district or entrances else poly.simplify(.6).exterior)[:-1]))


for ref, (t, refs) in relations.items():
    lines = [coords(w) for w in refs if w in ways]
    for poly in polygonize(lines):
        building(-ref, t, [n for w in refs if w in ways for n in ways[w][1]], poly)

for ref, (t, ns) in ways.items():
    if len(ns) < 2:
        continue
    path = coords(ref)
    if "building" in t and ref not in members and t["building"] not in ("roof", "no") and len(ns) >= 4:
        building(ref, t, ns, Polygon(path))
    line = LineString(path)
    if not line.intersects(view):
        continue
    if ref == 1574048567:
        water.append(line.buffer(5, quad_segs=3))
    if ns[0] == ns[-1] and len(ns) > 3:
        if t.get("natural") == "water" and not box(-370,-190,-215,-70).contains(line):
            water.append(Polygon(path).buffer(0))
        if t.get("amenity") == "parking" and not box(-360,-240,530,440).contains(line):
            parking.append(points(line.simplify(.4)))
        if t.get("leisure") == "pitch" and not box(-410,-300,565,440).contains(line):
            fields.append(points(line))
    h = t.get("highway")
    if h is None or h in ("construction","proposed","abandoned","corridor","platform") or t.get("indoor") == "yes":
        continue
    foot = h in ("path","cycleway","footway","pedestrian","steps","bridleway")
    width = (3 if h == "cycleway" else 2) if foot else dict(
        primary=15, secondary=12, tertiary=10, service=5, trunk=12, motorway=13).get(h,7)
    if t.get("width","").replace(".","",1).isdigit():
        width = min(24,max(1,float(t["width"])))
    if ref in (896855306, 665208361, 663976513):
        width = 3.8
    if t.get("bridge") or t.get("ford"):
        crossings.append(line.buffer(width/2 + .7))
    if box(-366,-259,535,462).contains(line):
        continue
    kind = "crossing" if t.get("footway") == "crossing" else "path" if foot else "road"
    streets.append(dict(id=ref, kind=kind, width=width, line=points(line.simplify(.18))))

# A path terminating at an untagged facade is evidence for an approach,
# not a surveyed door. Keep only close vertices and mark estimates explicitly.
ends = STRtree([Point(s["line"][j]) for s in streets if s["kind"] == "path" for j in (0,-1)])
for b in buildings:
    if b["entrances"] or not b["name"] or b["id"] == 1436763895:
        continue
    candidates = []
    for x,z in b["ring"]:
        point = Point(x,z)
        dist = point.distance(ends.geometries[ends.nearest(point)])
        if dist <= 1.5:
            candidates.append((dist,x,z))
    if candidates:
        _,x,z = min(candidates)
        b["entrances"].append(dict(x=x, z=z, kind="estimated"))

# Subtract the crossing decks from the collision and painted shoreline together.
decks = unary_union(crossings)
wet = unary_union(water).intersection(view).difference(decks).simplify(.32)
lakes = [points(p.exterior)[:-1] for p in wet.geoms if p.area > 10]
save("sites", buildings)
save("surfaces", dict(streets=streets, parking=parking, fields=fields, water=lakes))

# USGS float GeoTIFF, geographic north-up pixels. Decimetres relative to Norlin.
dem = Image.open(folder / "campus.tif")
assert dem.size == (410,300) and dem.mode == "F"
grid = []
for z in range(-1176, 1825, 24):
    row = []
    for x in range(-576, 2785, 24):
        u = round((.00714 + x/sx)*10000 - .5)
        v = round((.01132 + z/sz)*10000 - .5)
        y = dem.getpixel((u,v))
        assert 1500 < y < 1900
        row.append(round((y-1646.9)*10))
    grid.append(row)
save("heights", grid)
