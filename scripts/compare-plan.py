"""Compare the December 8 CU plan with the model in local metres.

This diagnostic is specific to the dated plan. It cannot distinguish every
cartographic symbol, wing or overlapping page. See docs/DISTRICTS.md.
"""
import csv
import hashlib
import json
import re
import sys
from pathlib import Path

import fitz
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree

PLAN_SHA = "a17be7cab5fc7fcb60676f1652de1070a7e871d331e65b0f02763e382bad12c9"
DATA = Path(__file__).resolve().parents[1] / "data/processed/boulder"


def outlines(document, page):
    viewport = document.xref_get_key(page.xref, "VP")[1]

    def numbers(key):
        match = re.search(r"/" + key + r"\[([^\]]+)\]", viewport)
        return [float(n) for n in match[1].split()]

    left, bottom, right, top = numbers("BBox")
    corners = numbers("GPTS")

    def local(point):
        # Drawing paths measure from the top. The geospatial viewport
        # measures from the bottom, with the southwest corner first.
        u = (point.x - left) / (right - left)
        v = (page.mediabox.height - point.y - bottom) / (top - bottom)
        weights = [(1 - u) * (1 - v), (1 - u) * v, u * v, u * (1 - v)]
        lat = sum(w * x for w, x in zip(weights, corners[::2]))
        lon = sum(w * x for w, x in zip(weights, corners[1::2]))
        return (lon + 105.27086) * 85383.01268, (40.00868 - lat) * 111034.77209

    for shape in page.get_drawings():
        if not shape["fill"] or abs(shape["fill"][0] - 0.69804) > 0.001:
            continue
        ring = [local(item[1]) for item in shape["items"] if item[0] in ("l", "c")]
        if len(ring) < 3:
            continue
        polygon = Polygon(ring).buffer(0)
        if polygon.area > 100 and (page.number != 3 or polygon.centroid.y <= -300):
            yield polygon


def compare(source):
    if hashlib.sha256(source.read_bytes()).hexdigest() != PLAN_SHA:
        raise SystemExit("Expected the December 8, 2026 CU plan. Check the viewport and layer rules before using a different map.")
    sites = json.loads((DATA / "districts/sites.json").read_text())
    for name in ("neighbors", "buildings"):
        sites.extend(json.loads((DATA / f"main-campus/core/{name}.json").read_text())["buildings"])
    polygons = [Polygon(site["ring"]).buffer(0) for site in sites]
    tree = STRtree(polygons)
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["Plan page", "East m", "South m", "Plan m2", "Overlap", "Center offset m", "Model candidates"])
    with fitz.open(source) as document:
        for i in range(4):
            for shape in outlines(document, document[i]):
                hits = [k for k in tree.query(shape)
                        if polygons[k].intersection(shape).area > 0.1 * polygons[k].area]
                match = unary_union([polygons[k] for k in hits])
                overlap = shape.intersection(match).area / shape.union(match).area
                error = round(shape.centroid.distance(match.centroid), 1) if hits else ""
                names = [str(sites[k]["name"] or sites[k]["id"]) for k in hits]
                writer.writerow([i + 1, round(shape.centroid.x), round(shape.centroid.y),
                                 round(shape.area), round(overlap, 2), error, " / ".join(sorted(names))])


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 scripts/compare-plan.py /path/to/december-map.pdf")
    compare(Path(sys.argv[1]))
