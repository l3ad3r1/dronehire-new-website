"""Build the offline district. See public/flight-lab/DATA.md for input sources."""
import json
import math
from pathlib import Path
import sys

import numpy as np
import osmium
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, percentile_filter
from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge

OUT = Path(__file__).resolve().parents[1] / "public" / "flight-lab"
LAT, LON = 17.437, 78.386
SIZE = 2500
bounds = box(-SIZE, -SIZE, SIZE, SIZE)


def write(name, data):
    (OUT / name).write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")


class Extract(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.ways = {}
        self.relations = []

    def way(self, w):
        if not w.nodes:
            return
        n = w.nodes[0]
        if n.location.valid() and 17.395 < n.lat < 17.475 and 78.348 < n.lon < 78.43:
            self.ways[w.id] = (dict(w.tags), [[i.lon, i.lat] for i in w.nodes if i.location.valid()])

    def relation(self, r):
        if r.tags.get("type") == "multipolygon" and any(m.ref in self.ways for m in r.members):
            self.relations.append((dict(r.tags), [m.ref for m in r.members if m.role == "outer"]))


def number(s):
    try:
        return float(str(s).split()[0])
    except (ValueError, IndexError):
        return 0


def xy(p):
    return [round((p[0] - LON) * 106230, 1), round((LAT - p[1]) * 110680, 1)]


def build(ways, relations):
    roads, buildings, land = [], [], []
    for tags, ids in relations:
        lines = [ways[i][1] for i in ids if i in ways and len(ways[i][1]) > 1]
        if not lines:
            continue
        geom = linemerge(lines)
        for part in getattr(geom, "geoms", [geom]):
            if part.is_closed:
                ways[-len(ways)] = (tags, list(part.coords))
    for tags, points in ways.values():
        kind = tags.get("highway")
        use = tags.get("natural") or tags.get("leisure") or tags.get("landuse")
        if not (kind or use or "building" in tags) or len(points) < 2:
            continue
        line = LineString(list(map(xy, points)))
        if not line.intersects(bounds):
            continue
        name = tags.get("name:en") or tags.get("name", "")
        pts = list(line.simplify(.35).coords)
        if kind and kind not in ("proposed", "construction") and tags.get("area") != "yes":
            one = {"yes": 1, "1": 1, "-1": -1}.get(tags.get("oneway"), 0)
            width = number(tags.get("width")) or number(tags.get("lanes")) * 3.35
            if not width:
                width = {"primary": 10, "trunk": 11, "secondary": 8, "tertiary": 7,
                         "residential": 5.5, "service": 4, "unclassified": 5, "living_street": 4,
                         "road": 5, "track": 3, "motorway": 12}.get(kind.split("_")[0], 1.8)
            bridge = tags.get("bridge") not in (None, "no")
            if tags.get("tunnel") != "yes":
                roads.append([kind, round(min(width, 18), 1), one, int(bridge), name, pts])
        elif line.is_closed and len(pts) > 3:
            area = Polygon(pts).area
            if tags.get("building") and area > 10:
                height = number(tags.get("height")) or 3.4 * number(tags.get("building:levels"))
                buildings.append([tags["building"], name, round(height, 1), pts[:-1]])
            elif use and area > 20:
                land.append([use, name, pts[:-1]])
    write("madhapur.json", dict(origin=[LAT, LON], extent=SIZE, roads=roads, buildings=buildings, land=land))
    print(len(roads), "roads,", len(buildings), "buildings,", len(land), "land polygons")


def terrain(path):
    # GLO-30 is a surface model. Suppress roofs and isolated spikes before resampling.
    grid = np.asarray(Image.open(path))
    assert grid.shape == (3600, 3600)
    axis = np.linspace(-SIZE, SIZE, 201)
    x = (LON + axis / 106230 - 78) * 3600
    z = (18 - LAT + axis / 110680) * 3600
    left, top = math.floor(x.min()) - 8, math.floor(z.min()) - 8
    window = grid[top:math.ceil(z.max())+8, left:math.ceil(x.max())+8]
    smooth = gaussian_filter(percentile_filter(window, 28, size=3), .85)
    elevations = map_coordinates(smooth, np.meshgrid(z-top, x-left, indexing="ij"), order=1)
    write("relief.json", np.round((elevations - 556) * 10).astype(int).tolist())


if __name__ == "__main__":
    extract = Extract()
    extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
    build(extract.ways, extract.relations)
    terrain(sys.argv[2])

def surface():
    import rasterio
    from rasterio.warp import transform
    from rasterio.windows import Window
    url = ("https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/"
           "43/Q/HV/2026/2/S2B_43QHV_20260221_0_L2A/TCI.tif")
    axis = np.arange(-SIZE+5, SIZE, 10)
    lon, lat = np.meshgrid(LON + axis/106230, LAT - axis/110680)
    with rasterio.open(url) as src:
        east, north = transform("EPSG:4326", src.crs, lon.ravel(), lat.ravel())
        x, y = ~src.transform * (np.array(east), np.array(north))
        left, top = int(x.min()) - 2, int(y.min()) - 2
        bands = src.read(window=Window(left, top, 510, 510))
        samples = [map_coordinates(b, [y-top-.5, x-left-.5], order=1) for b in bands]
        np.stack(samples, axis=1).tofile(OUT / "surface.bin")


if __name__ == "__main__":
    surface()
