"""Generate the three additional flight districts from the Telangana PBF and N17 E078 DEM."""
from pathlib import Path
import runpy
import sys

from shapely.geometry import Polygon

district = runpy.run_path(str(Path(__file__).with_name("build-district.py")))
origins = {
    "sagar": (17.4239, 78.4738),
    "charminar": (17.3616, 78.4747),
    "golconda": (17.3833, 78.4011),
}


class Hyderabad(district["Extract"]):
    def way(self, w):
        if not w.nodes:
            return
        n = w.nodes[0]
        # Include a margin to assemble the outer rings of lakes and campuses.
        if n.location.valid() and 17.319 < n.lat < 17.468 and 78.36 < n.lon < 78.52:
            self.ways[w.id] = (dict(w.tags), [[i.lon, i.lat] for i in w.nodes if i.location.valid()])


def build(ways, relations, dem):
    # The original district uses a 556 m datum. Offset the rounded decimetres
    # once on output so every new site shares a 500 m datum.
    def write(name, data):
        if name == "relief.json":
            data = [[v + 560 for v in row] for row in data]
        elif name == "madhapur.json":
            # Precision reduction can fold a tiny corner back over its own edge.
            for building in data["buildings"]:
                polygon = Polygon(building[-1])
                if not polygon.is_valid:
                    repaired = polygon.buffer(0)
                    largest = max(getattr(repaired, "geoms", [repaired]), key=lambda p: p.area)
                    building[-1] = list(largest.exterior.coords)[:-1]
        district["write"](name, data)

    settings = district["build"].__globals__
    for site, (lat, lon) in origins.items():
        out = district["OUT"] / site
        out.mkdir(exist_ok=True)
        settings.update(OUT=out, LAT=lat, LON=lon, write=write)
        local = {i: (t, p) for i, (t, p) in ways.items()
                 if p and abs(p[0][0] - lon) < .041 and abs(p[0][1] - lat) < .041}
        print(site, flush=True)
        district["build"](local, relations)
        district["terrain"](dem)


if __name__ == "__main__":
    extract = Hyderabad()
    extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
    build(extract.ways, extract.relations, sys.argv[2])
