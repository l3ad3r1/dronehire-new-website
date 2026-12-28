"""Extract elevated metro tracks and ground-level amenities from the district PBF."""
from pathlib import Path
import runpy
import sys

from shapely.geometry import LineString, Polygon
from shapely.ops import linemerge

district = runpy.run_path(str(Path(__file__).with_name("build-district.py")))


def build(ways):
    tracks, areas = [], []
    for tags, coords in ways:
        if len(coords) < 2:
            continue
        if tags.get("railway") == "subway" and tags.get("bridge") == "yes":
            clipped = LineString(list(map(district["xy"], coords))).intersection(district["bounds"])
            for part in getattr(clipped, "geoms", [clipped]):
                if part.length > 1:
                    tracks.append([[round(x, 1), round(z, 1)] for x, z in part.coords])
            continue
        if coords[0] != coords[-1] or len(coords) < 4 or "building" in tags:
            continue
        kind = tags.get("amenity")
        if tags.get("leisure") == "pitch":
            kind = tags.get("sport", "pitch")
        elif kind == "parking":
            if tags.get("parking", "surface") != "surface" or tags.get("location") == "underground":
                continue
        elif kind not in ("hospital", "college", "university", "school", "fuel"):
            continue
        area = Polygon(list(map(district["xy"], coords)))
        if not area.is_valid or area.area < 20 or not area.intersects(district["bounds"]):
            continue
        frame = list(area.minimum_rotated_rectangle.exterior.coords)[:4]
        areas.append([kind, list(area.exterior.coords)[:-1], [[round(x, 2), round(z, 2)] for x, z in frame]])
    merged = linemerge(tracks)
    tracks = [list(line.coords) for line in getattr(merged, "geoms", [merged])]
    district["write"]("landscape.json", dict(tracks=tracks, areas=areas))
    print(len(tracks), "metro ways,", len(areas), "amenity and sports areas")


if __name__ == "__main__":
    extract = district["Extract"]()
    extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
    build(extract.ways.values())
