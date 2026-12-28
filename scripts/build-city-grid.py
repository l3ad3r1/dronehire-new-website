"""Generate streaming tiles from the Telangana OSM and N17 E078 DEM inputs in DATA.md."""
import json
from pathlib import Path
import runpy
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, percentile_filter
from shapely.geometry import LineString, Polygon, box

district = runpy.run_path(str(Path(__file__).with_name("build-district.py")))
OUT = district["OUT"] / "map"
LAT, LON = district["LAT"], district["LON"]
SPAN, HALF = 2500, 1250
INDICES = range(-1, 6)
LOW, HIGH = min(INDICES) * SPAN - HALF, max(INDICES) * SPAN + HALF


class Grid(district["Extract"]):
    def way(self, w):
        if not w.nodes:
            return
        n = w.nodes[0]
        # A margin around the grid keeps outer rings of large land features intact.
        if n.location.valid() and 17.29 < n.lat < 17.495 and 78.33 < n.lon < 78.54:
            self.ways[w.id] = (dict(w.tags), [[i.lon, i.lat] for i in w.nodes if i.location.valid()])


def heights(path):
    # Filter once across the entire area so adjacent tiles share identical samples.
    grid = np.asarray(Image.open(path))
    assert grid.shape == (3600, 3600)
    axis = np.arange(LOW, HIGH + 1, 25)
    x = (LON + axis / 106230 - 78) * 3600
    z = (18 - LAT + axis / 110680) * 3600
    left, top = int(x.min()) - 8, int(z.min()) - 8
    window = grid[top:int(z.max())+9, left:int(x.max())+9]
    smooth = gaussian_filter(percentile_filter(window, 28, size=3), .85)
    relief = map_coordinates(smooth, np.meshgrid(z-top, x-left, indexing="ij"), order=1)
    return np.round((relief - 500) * 10).astype(int)


def index(value):
    return int((value + HALF) // SPAN)


def local(points, i, j):
    return [[round(x - i * SPAN, 1), round(z - j * SPAN, 1)] for x, z in points]


def ring(points):
    polygon = Polygon(points)
    if not polygon.is_valid:
        repaired = polygon.buffer(0)
        polygon = max(getattr(repaired, "geoms", [repaired]), key=lambda p: p.area)
    return polygon


def generate(data, relief):
    tiles, bounds = {}, {}
    for i in INDICES:
        for j in INDICES:
            x, z = i * SPAN, j * SPAN
            bounds[i, j] = box(x-HALF, z-HALF, x+HALF, z+HALF)
            col, row = (x-HALF-LOW)//25, (z-HALF-LOW)//25
            tiles[i, j] = dict(origin=[LAT-z/110680, LON+x/106230], extent=HALF,
                               roads=[], buildings=[], land=[],
                               relief=relief[row:row+101, col:col+101].tolist())

    # Own each roof once, even if it overhangs a tile boundary.
    for *tags, points in data["buildings"]:
        polygon = ring(points)
        if polygon.is_empty:
            continue
        x, z, u, v = polygon.bounds
        i, j = index((x+u)/2), index((z+v)/2)
        if (i,j) in tiles:
            tiles[i,j]["buildings"].append([*tags, local(list(polygon.exterior.coords)[:-1], i, j)])

    for feature in ("land", "roads"):
        for *tags, points in data[feature]:
            shape = ring(points) if feature == "land" else LineString(points)
            if shape.is_empty:
                continue
            x, z, u, v = shape.bounds
            for i in range(max(index(x), min(INDICES)), min(index(u), max(INDICES))+1):
                for j in range(max(index(z), min(INDICES)), min(index(v), max(INDICES))+1):
                    cell = bounds[i,j]
                    if feature == "land":
                        # Whole rings let adjacent tiles sample the same lake shoreline.
                        if cell.intersects(shape):
                            coords = list(shape.exterior.coords)[:-1]
                            tiles[i,j]["land"].append([*tags, local(coords, i, j)])
                    else:
                        road = shape if cell.covers(shape) else shape.intersection(cell)
                        for part in getattr(road, "geoms", [road]):
                            if part.length <= .01:
                                continue
                            coords = local(part.coords, i, j)
                            if any(p != coords[0] for p in coords):
                                tiles[i,j]["roads"].append([*tags, coords])

    OUT.mkdir(exist_ok=True)
    for (i, j), tile in tiles.items():
        path = OUT / f"{i}_{j}.json"
        path.write_text(json.dumps(tile, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
        print(path.name, *(len(tile[k]) for k in ("roads", "buildings", "land")))


if __name__ == "__main__":
    extract = Grid()
    extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
    # Reuse the district importer for road widths, bridge tags and relation assembly.
    district["build"].__globals__.update(bounds=box(LOW, LOW, HIGH, HIGH),
                                         write=lambda _, data: generate(data, heights(sys.argv[2])))
    district["build"](extract.ways, extract.relations)
