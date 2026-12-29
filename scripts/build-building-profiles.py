"""Match OSM building tags to the exact outlines in build-city-grid.py tiles."""
from collections import Counter, defaultdict
import json
from pathlib import Path
import re
import runpy
import sys

from shapely.geometry import LineString
from shapely.ops import linemerge

grid = runpy.run_path(str(Path(__file__).with_name("build-city-grid.py")))
OUT = grid["OUT"]
xy = grid["district"]["xy"]


def metres(value):
    # OSM heights default to metres. Never substitute levels in this field.
    match = re.fullmatch(r"""(\d+(?:\.\d+)?)\s*(m|metres?|meters?|ft|feet|'|cm)?""",
                         value.strip().lower())
    if not match:
        return None
    number, unit = match.groups()
    factor = .3048 if unit in ("ft", "feet", "'") else .01 if unit == "cm" else 1
    return round(float(number) * factor, 2) or None


def profile(tags):
    if not tags.get("building"):
        return None
    levels = re.fullmatch(r"(\d+)(?:\.0+)?(?:\s+each)?", tags.get("building:levels", "").strip(), re.I)
    style = tags.get("building:use")
    if tags.get("shop") and tags["shop"] != "no":
        style = "retail"
    elif tags.get("office") and tags["office"] != "no":
        style = "office"
    elif not style:
        style = tags.get("amenity") or tags.get("tourism")
    attributes = {
        "height": metres(tags.get("height", "")),
        "levels": int(levels[1]) if levels else None,
        "material": tags.get("building:material") or tags.get("material"),
        "color": tags.get("building:colour") or tags.get("building:color") or tags.get("colour"),
        "roofColor": tags.get("roof:colour") or tags.get("roof:color"),
        "roofShape": tags.get("roof:shape"),
        "style": style,
    }
    return {key: value for key, value in attributes.items() if value}


def sources(extract):
    for tags, coords in extract.ways.values():
        fields = profile(tags)
        if fields and len(coords) >= 4 and coords[0] == coords[-1]:
            yield fields, coords
    for tags, ids in extract.relations:
        fields = profile(tags)
        if not fields:
            continue
        lines = [extract.ways[i][1] for i in ids if i in extract.ways and len(extract.ways[i][1]) > 1]
        if lines:
            geometry = linemerge(lines)
            for ring in getattr(geometry, "geoms", [geometry]):
                if ring.is_closed:
                    yield fields, ring.coords


def key(points):
    return tuple(map(tuple, points))


def build(extract):
    # Replay the grid's projection, simplification, ring repair and centre assignment.
    # A missing match must never fall through to a neighbouring address.
    outlines = defaultdict(dict)
    for fields, coords in sources(extract):
        simplified = list(LineString(list(map(xy, coords))).simplify(.35).coords)
        if len(simplified) < 4:
            continue
        polygon = grid["ring"](simplified)
        if polygon.is_empty:
            continue
        x, z, u, v = polygon.bounds
        i, j = grid["index"]((x+u)/2), grid["index"]((z+v)/2)
        points = grid["local"](list(polygon.exterior.coords)[:-1], i, j)
        outlines[i, j][key(points)] = fields

    counts = Counter()
    for i in grid["INDICES"]:
        for j in grid["INDICES"]:
            name = f"{i}_{j}"
            buildings = json.loads((OUT / f"{name}.json").read_text(encoding="utf8"))["buildings"]
            profiles = {}
            for index, (_, _, previous, points) in enumerate(buildings):
                fields = outlines[i, j].get(key(points), {})
                if previous and not (fields.get("height") or fields.get("levels")):
                    raise ValueError(f"Unmatched height in {name} building {index}. Check map version.")
                if fields:
                    profiles[index] = fields
                    counts.update(fields.keys())
                    counts["total"] += 1
                    if "levels" in fields and "height" not in fields:
                        counts["levelsOnly"] += 1
                    if "color" in fields or "material" in fields:
                        counts["wall"] += 1
            (OUT / f"{name}-profiles.json").write_text(
                json.dumps(profiles, separators=(",", ":")), encoding="utf8")
    print(counts)


if __name__ == "__main__":
    extract = grid["Grid"]()
    extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
    build(extract)
