"""Extract the mapped Golconda defense lines and Hussain Sagar island from Telangana OSM."""
import json
from pathlib import Path
import sys

import osmium


class Landmarks(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.walls = []
        self.island = []

    def way(self, way):
        if way.id == 211408794:
            self.island = coords(way, 17.4239, 78.4738)
        elif way.tags.get("barrier") == "city_wall":
            points = coords(way, 17.3833, 78.4011)
            if points and max(map(abs, points[0])) < 1750:
                self.walls.append(points)


def coords(way, lat, lon):
    return [[round((n.lon-lon)*106230, 1), round((lat-n.lat)*110680, 1)]
            for n in way.nodes if n.location.valid()]


if __name__ == "__main__":
    extract = Landmarks()
    extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
    assert extract.island and extract.walls
    layer = {"walls": extract.walls, "island": extract.island}
    out = Path(__file__).resolve().parents[1] / "public/flight-lab/monument-map.js"
    out.write_text("// OpenStreetMap contributors, ODbL 1.0. See DATA.md and scripts/build-monuments.py.\n"
                   + "const monumentMap=" + json.dumps(layer, separators=(",", ":")) + ";\n")
