"""Supplement the local map using Microsoft India tile 123301331. See extra-buildings.md."""
import gzip
import json
from pathlib import Path
import sys

from shapely import STRtree
from shapely.geometry import LineString, Polygon, box


OUT = Path(__file__).resolve().parents[1] / "public" / "flight-lab"
OPEN_SPACE = {
    "water", "wetland", "marina", "park", "playground", "pitch", "garden",
    "grass", "grassland", "meadow", "heath", "wood", "scrub", "forest", "track",
    "swimming_pool", "railway", "golf_course", "sport", "tree_row", "construction",
}


# Camera launch sites in city.js. Keep their landing areas clear.
LAUNCH_SITES = [(585,830),(598,546),(135,728),(351,372),(-970,-75),
                (-420,-530),(257,-495),(692,-430),(-510,-1390),(-1032,-193),(13,232)]


def western_grid():
    # Merge all nine tiles before filtering to protect features across seams.
    district = dict(origin=[17.437, 78.386], extent=3750, roads=[], buildings=[], land=[])
    landscape = dict(tracks=[], areas=[])
    for i in range(-1, 2):
        for j in range(-1, 2):
            key = f"{i}_{j}"
            tile = json.loads((OUT / "map" / f"{key}.json").read_text(encoding="utf-8"))
            detail = json.loads((OUT / "map" / f"{key}-details.json").read_text(encoding="utf-8"))

            def world(points):
                return [(x + i*2500, z + j*2500) for x, z in points]

            for layer in ("buildings", "roads", "land"):
                district[layer].extend([*tags, world(points)] for *tags, points in tile[layer])
            landscape["tracks"].extend(world(track) for track in detail["tracks"])
            landscape["areas"].extend([kind, world(points)] for kind, points, *_ in detail["areas"])
    return district, landscape


def exclusions(district, landscape):
    for track in landscape["tracks"]:
        if len(track) > 1:
            yield LineString(track).buffer(8, quad_segs=2)
    for kind, points, *_ in landscape["areas"]:
        if kind in {'school', 'hospital', 'college', 'university'}:
            continue
        if len(points) >= 3:
            yield Polygon(points).buffer(2, quad_segs=2)
    from shapely.geometry import Point
    for x, z in LAUNCH_SITES:
        yield Point(x, z).buffer(15, quad_segs=4)

    for *_, points in district["buildings"]:
        yield Polygon(points).buffer(1.5, quad_segs=2)
    for _, width, *_, points in district["roads"]:
        yield LineString(points).buffer(width / 2 + 1.6, quad_segs=4)
    for kind, _, points in district["land"]:
        if kind in OPEN_SPACE:
            yield Polygon(points).buffer(5 if kind == "water" else 1, quad_segs=2)


def candidates(filename, district):
    lat, lon = district["origin"]
    extent = district["extent"]
    bounds = box(-extent, -extent, extent, extent)
    with gzip.open(filename) as tile:
        for row in tile:
            feature = json.loads(row)
            geometry, props = feature["geometry"], feature["properties"]
            if geometry["type"] != "Polygon" or len(geometry["coordinates"]) != 1:
                continue
            ring = geometry["coordinates"][0]
            if abs(ring[0][0] - lon) * 106230 >= extent or abs(ring[0][1] - lat) * 110680 >= extent:
                continue
            if props["confidence"] is not None and props["confidence"] < .7:
                continue
            polygon = Polygon([(round((a - lon) * 106230, 1), round((lat - b) * 110680, 1))
                               for a, b in ring]).simplify(.35)
            if not polygon.is_valid or polygon.area < 12 or not bounds.contains(polygon):
                continue
            height = props.get("height") or 0
            yield polygon, round(height, 1) if 2 < height < 200 else 0


def supplement(filename):
    district, landscape = western_grid()
    blocked = STRtree(list(exclusions(district, landscape)))
    available = [(p, h) for p, h in candidates(filename, district)
                 if not blocked.query(p, predicate="intersects").size]
    # Prefer larger detections where neighbouring roof outlines overlap.
    available.sort(key=lambda item: item[0].area, reverse=True)
    tree = STRtree([p for p, _ in available])
    selected = set()
    buildings = []
    for i, (polygon, height) in enumerate(available):
        if selected.isdisjoint(tree.query(polygon.buffer(.4), predicate="intersects")):
            selected.add(i)
            buildings.append(["yes", "", height, list(polygon.exterior.coords)[:-1]])
    if not buildings:
        raise ValueError("Check the source tile and district coordinates")
    (OUT / "extra-buildings.json").write_text(json.dumps(buildings, separators=(",", ":")))
    print(f"Added {len(buildings)} footprints, {sum(bool(b[2]) for b in buildings)} with height estimates")


if __name__ == "__main__":
    supplement(sys.argv[1])
