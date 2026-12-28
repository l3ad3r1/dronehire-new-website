"""Match tagged Telugu and Urdu names to exported Hyderabad shop points."""
import json
from pathlib import Path
import re
import runpy
import sys

details = runpy.run_path(str(Path(__file__).with_name("build-map-details.py")))
out = details["out"]
signs = {}


class SignNames(details["Features"]):
    def add(self, tags, lon, lat):
        local = {}
        for code, pattern in (("te", r"[\u0c00-\u0c7f]"), ("ur", r"[\u0600-\u06ff]")):
            value = tags.get("name:" + code, "").strip()
            if re.search(pattern, value):
                local[code] = value
        if not local:
            return
        x, z = details["district"]["xy"]((lon, lat))
        i, j = int((x+1250)//2500), int((z+1250)//2500)
        key = f"{i}_{j}"
        if key not in exported:
            return
        name = (tags.get("name:en") or tags.get("name", "")).strip()
        for index, (u, v, label, kind) in enumerate(exported[key]):
            if label == name and abs(x-i*2500-u)+abs(z-j*2500-v) < .3:
                lines = {code: value for code, value in local.items() if value != name}
                if lines:
                    signs.setdefault(key, {})[index] = lines
                break


if __name__ == "__main__":
    exported = {p.name.split("-details")[0]: json.loads(p.read_text(encoding="utf-8"))["shops"]
                for p in out.glob("*-details.json")}
    extract = SignNames()
    extract.apply_file(sys.argv[1], locations=True, idx="sparse_mem_array")
    if not signs:
        raise ValueError("No local names found. Check the tile exports and PBF.")
    (out / "local-signs.json").write_text(json.dumps(signs, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("Tagged shops", sum(map(len, signs.values())))
    for code in ["te", "ur"]:
        print(code, sum(code in name for tile in signs.values() for name in tile.values()))
