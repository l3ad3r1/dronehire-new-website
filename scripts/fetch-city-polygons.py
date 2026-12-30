"""Extract Google Open Buildings polygons from the Overture Maps Foundation
2026-12-16.0 buildings release. Google Open Buildings and Overture use ODbL 1.0
for these records (https://opendatacommons.org/licenses/odbl/1-0/).
Catalogue: https://stac.overturemaps.org/2026-12-16.0/buildings/building/collection.json
Exclusions use the project's OpenStreetMap and Microsoft layers (see DATA.md).

From the repository root with the checked-in city and supplemental layers:
    python -m pip install duckdb==1.5.6 numpy==2.2.6 shapely==2.1.2
    python scripts/fetch-city-polygons.py CACHE_DIRECTORY

On first run DuckDB installs httpfs and uses range requests against partition
00298, which covers the full simulator. Delete dh-batch2-raw.parquet to refetch.
Output dh-batch2-candidates.json contains [kind, name, height, ring] rows, with
x east and z south in city metres. Height 0 means unknown. Resolve earlier
inferred rectangles and estimate heights separately before placing buildings.
"""
import json
from pathlib import Path
import runpy
import sys

import duckdb
import numpy as np
import shapely as sh

ASSET = ("https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/"
         "2026-12-16.0/theme=buildings/type=building/"
         "part-00298-f69a266e-418f-530e-8e77-4e3865bcc2c4-c000.zstd.parquet")


def subset(path):
    if path.exists():
        return
    staging = path.with_suffix(".part")
    with duckdb.connect() as db:
        db.execute("INSTALL httpfs; LOAD httpfs")
        db.execute("SET threads=6; SET memory_limit='2GB'")
        db.execute("""
            COPY (
                SELECT geometry, height, sources[1].dataset AS src, num_floors,
                       sources[1].confidence AS confidence, sources[1].license AS license
                FROM read_parquet(?)
                WHERE bbox.xmin >= 78.35071 AND bbox.xmax <= 78.51543
                  AND bbox.ymin >= 17.31277 AND bbox.ymax <= 17.47087
            ) TO ? (FORMAT parquet, COMPRESSION zstd)
        """, [staging.as_posix(), ASSET])
    staging.replace(path)


def exclusion_index():
    source = runpy.run_path(str(Path(__file__).with_name("supplement-buildings.py")))
    out = source["OUT"]
    city, land = source["city_grid"]()
    city["buildings"].extend(json.loads((out / "extra-buildings.json").read_text()))
    for i in range(-1, 6):
        for j in range(-1, 6):
            if max(i, j) <= 1:
                continue
            tile = out / "map" / f"{i}_{j}-roofs.json"
            for *tags, ring in json.loads(tile.read_text()):
                points = [(x + i*2500, z + j*2500) for x, z in ring]
                city["buildings"].append([*tags, points])
    source["LAUNCH_SITES"].append((10227, 7231))  # Darul Shifa
    return sh.STRtree(list(source["exclusions"](city, land)))


def extract(cache):
    cache.mkdir(exist_ok=True, parents=True)
    path = cache / "dh-batch2-raw.parquet"
    subset(path)
    blocked = exclusion_index()
    rows = duckdb.execute("""
        SELECT geometry FROM read_parquet(?, file_row_number=true)
        WHERE src = 'Google Open Buildings' AND confidence >= 0.70 AND license = 'ODbL-1.0'
        ORDER BY confidence DESC, file_row_number
    """, [path.as_posix()]).fetchall()
    rings = sh.from_wkb([row[0] for row in rows])
    rings = sh.transform(rings, lambda p: np.round((p-[78.386,17.437])*[106230,-110680], 1))
    rings = sh.simplify(rings, 0.2)
    rings = rings[(sh.get_type_id(rings) == 3) & (sh.get_num_interior_rings(rings) == 0)
                  & sh.is_valid(rings) & (sh.area(rings) >= 12)
                  & sh.within(rings, sh.box(-3750, -3750, 13750, 13750))]
    keep = np.ones(len(rings), dtype=bool)
    keep[blocked.query(rings, predicate="intersects")[0]] = False
    rings = rings[keep]
    index = sh.STRtree(rings)
    selected = set()
    result = []
    for i, polygon in enumerate(rings):
        if selected.isdisjoint(index.query(polygon, predicate="dwithin", distance=0.4)):
            selected.add(i)
            result.append(["yes", "", 0, list(polygon.exterior.coords)[:-1]])
    target = cache / "dh-batch2-candidates.json"
    target.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    print(f"{len(result)} eligible footprints in {target}")


if __name__ == "__main__":
    extract(Path(sys.argv[1]))
