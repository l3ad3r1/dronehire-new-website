"""Validate Batch 2 in the city metre frame against the Batch 1 baseline.

Run with Python 3.10+, Shapely 2 and Git history containing 060d95e.
"""
from collections import Counter
import json
import math
from pathlib import Path
import runpy
import subprocess

from shapely import Point, STRtree, box, Polygon

ROOT = Path(__file__).resolve().parents[1]
MS = runpy.run_path(str(ROOT / "scripts/supplement-buildings.py"))
OUT = MS["OUT"]
KEYS = [(i, j) for i in range(-1, 6) for j in range(-1, 6)]
BASELINE = "060d95e"


def protected():
    district, landscape = MS["city_grid"]()
    district["buildings"].extend(json.loads((OUT / "extra-buildings.json").read_bytes()))
    for i, j in KEYS:
        if max(i, j) > 1:
            for *tags, ring in json.loads((OUT / "map" / f"{i}_{j}-roofs.json").read_bytes()):
                world = [(x + 2500*i, z + 2500*j) for x, z in ring]
                district["buildings"].append([*tags, world])
    yield from MS["exclusions"](district, landscape)
    # Darul Shifa launch, then the three clear forecourts in district.js.
    yield Point(10227, 7231).buffer(18)
    yield box(8890, 2967, 9017, 3059)
    yield box(9995, 7165, 10060, 7251)
    yield box(9280, 8443, 9360, 8518)


def rectangles():
    previous, added = [], []
    for i, j in KEYS:
        path = OUT / "map" / f"{i}_{j}-infill.json"
        ref = BASELINE + ":" + path.relative_to(ROOT).as_posix()
        old = Counter(map(tuple, json.loads(subprocess.check_output(["git", "show", ref], cwd=ROOT))))
        for row in json.loads(path.read_bytes()):
            x, z, w, d, height = row
            if not (all(type(v) in (int, float) and math.isfinite(v) for v in row)
                    and all(v % 2 == 0 for v in row[:4]) and 3 <= height <= 85
                    and min(w, d) >= 4 and (min(w, d) >= 8 or max(w, d) >= 12)
                    and -1250 <= x <= 1250-w and -1250 <= z <= 1250-d):
                raise ValueError(f"Invalid {path.name} rectangle {row}")
            # Match the half-metre inset in city-map.js, including at tile seams.
            a, b = x + i*2500, z + j*2500
            roof = box(a+.5, b+.5, a+w-.5, b+d-.5)
            if old[tuple(row)]:
                old[tuple(row)] -= 1
                previous.append(roof)
            else:
                added.append(roof)
        if old.total():
            raise ValueError(f"{path.name} lost or changed {old.total()} baseline records")
        for _, _, _, ring in json.loads((OUT / "map" / f"{i}_{j}-google.json").read_bytes()):
            roof=Polygon([(x+i*2500,z+j*2500) for x,z in ring])
            if not roof.is_valid or roof.area < 11.99:
                raise ValueError(f"Invalid Google outline in {i}_{j}")
            added.append(roof)
    return previous, added


def validate(previous, added, exclusions):
    print(f"Preserved {len(previous)} baseline rectangles; checking {len(added)} additions.", flush=True)
    if not added:
        return
    # Query against every tile so boundary-adjacent water and roads are covered.
    index = STRtree([*exclusions, *previous])
    hits, targets = index.query(added, predicate="intersects")
    if len(hits):
        bounds = added[hits[0]].bounds
        feature = index.geometries[targets[0]].bounds
        raise ValueError(f"{len(set(hits))} additions collide with protected geometry, e.g. {bounds} vs {feature}")
    a, b = STRtree(added).query(added, predicate="intersects")
    if (a != b).any():
        raise ValueError(f"New rectangles overlap at {added[a[a != b][0]].bounds}")
    print("Zero added intersections with protected features, existing roofs or other additions.")


if __name__ == "__main__":
    validate(*rectangles(), protected())
