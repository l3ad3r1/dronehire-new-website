"""Export named, customer-facing businesses from the same Telangana extract."""
import json
from pathlib import Path
import sys
import osmium

OUT = Path(__file__).resolve().parents[1] / "public" / "flight-lab" / "shops.json"
AMENITIES = {"bank", "restaurant", "cafe", "bar", "fast_food", "clinic",
             "pharmacy", "ice_cream", "bakery", "pub", "dentist", "cinema"}


class Shops(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.stores = []

    def add(self, tags, lon, lat):
        x, z = round((lon-78.386)*106230, 1), round((17.437-lat)*110680, 1)
        if max(abs(x), abs(z)) >= 2500:
            return
        name = (tags.get("name:en") or tags.get("name", "")).strip()
        kind = tags.get("shop") or tags.get("amenity")
        if name and (tags.get("shop") or kind in AMENITIES):
            if not any(n == name and abs(x-u)+abs(z-v) < 25 for u, v, n, _ in self.stores):
                self.stores.append([x, z, name, kind])

    def node(self, n):
        if n.tags.get("name") or n.tags.get("name:en"):
            self.add(n.tags, n.lon, n.lat)

    def way(self, w):
        if not (w.tags.get("shop") or w.tags.get("amenity") in AMENITIES):
            return
        if w.is_closed() and w.nodes[0].location.valid():
            pts = [(n.lon, n.lat) for n in w.nodes if n.location.valid()]
            self.add(w.tags, *(sum(axis)/len(pts) for axis in zip(*pts)))


extract = Shops()
extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
OUT.write_text(json.dumps(extract.stores, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(extract.stores), "named businesses")
