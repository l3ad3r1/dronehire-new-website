"""Build tile-local named businesses, amenities and Metro lines from the Telangana PBF."""
from pathlib import Path
import json
import runpy
import sys

from shapely.geometry import box


def load(script):
    return runpy.run_path(str(Path(__file__).with_name(script)))


land = load("build-landscape.py")
district = land["district"]
shops = load("build-shops.py")
out = district["OUT"] / "map"
tiles = {(i, j): {"shops": []} for i in range(-1, 6) for j in range(-1, 6)}


class Features(shops["Shops"]):
    def __init__(self):
        super().__init__()
        self.ways = []

    def add(self, tags, lon, lat):
        x, z = district["xy"]((lon, lat))
        tile = (int((x+1250)//2500), int((z+1250)//2500))
        if tile not in tiles:
            return
        self.origin = (17.437 - tile[1]*2500/110680, 78.386 + tile[0]*2500/106230)
        self.stores = tiles[tile]["shops"]
        super().add(tags, lon, lat)

    def way(self, w):
        if not w.nodes or not w.nodes[0].location.valid():
            return
        a = w.nodes[0]
        if not (17.29 < a.lat < 17.495 and 78.33 < a.lon < 78.54):
            return
        super().way(w)
        if w.tags.get("railway") == "subway" or w.tags.get("amenity") or w.tags.get("leisure") == "pitch":
            self.ways.append((dict(w.tags), [(n.lon, n.lat) for n in w.nodes if n.location.valid()]))


def build(ways):
    # Reuse the district importer. Clip each track precisely at the local edge;
    # keep whole area boundaries on both sides for consistent markings.
    district["bounds"] = box(-1250, -1250, 1250, 1250)
    for (i, j), data in tiles.items():
        lat, lon = 17.437 - j*2500/110680, 78.386 + i*2500/106230
        district["xy"].__globals__.update(LAT=lat, LON=lon)
        district["write"] = lambda name, layer: data.update(layer)
        land["build"](ways)
        (out / f"{i}_{j}-details.json").write_text(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    out.mkdir(exist_ok=True)
    extract = Features()
    extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
    build(extract.ways)
    print("Named businesses", sum(len(data["shops"]) for data in tiles.values()))
