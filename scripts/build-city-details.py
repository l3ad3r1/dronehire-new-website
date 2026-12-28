"""Export business names, Metro tracks and amenities in the new district frames."""
from pathlib import Path
import runpy
import sys

def load(script):
    return runpy.run_path(str(Path(__file__).with_name(script)))


city = load("build-hyderabad.py")
land = load("build-landscape.py")
Shops = load("build-shops.py")["Shops"]
stores = {site: Shops(origin) for site, origin in city["origins"].items()}


class Details(city["Hyderabad"]):
    def node(self, node):
        if node.tags.get("shop") or node.tags.get("amenity"):
            for handler in stores.values():
                handler.node(node)

    def way(self, way):
        if way.tags.get("shop") or way.tags.get("amenity"):
            for handler in stores.values():
                handler.way(way)
        if way.tags.get("railway") or way.tags.get("amenity") or way.tags.get("leisure"):
            super().way(way)


if __name__ == "__main__":
    extract = Details()
    extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
    district = land["district"]
    for site, (lat, lon) in city["origins"].items():
        out = district["OUT"] / site
        out.mkdir(exist_ok=True)
        district["xy"].__globals__.update(OUT=out, LAT=lat, LON=lon)
        district["write"]("shops.json", stores[site].stores)
        print(site, len(stores[site].stores), "shops")
        land["build"](extract.ways.values())
