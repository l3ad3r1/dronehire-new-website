"""Estimate missing roof heights from Google Open Buildings Temporal v1 (2023)."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sys
import json
from rasterio.features import rasterize

import numpy as np
import rasterio
from rasterio.windows import Window
from rasterio.warp import transform

SOURCE = "https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/3bcbc_2023_06_30/"
TILES = ["YfYkRm-FZQI", "AiQBORYndr0", "8qaURWYP6Fk", "STyYkWz8XGA", "f00yNfQ-CZo", "0PX-jEEaiBo"]


def download(tile):
    target = cache / (tile + ".npz")
    if target.exists():
        return
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY=3,
                      GDAL_HTTP_MULTIRANGE="YES", GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES"):
        with rasterio.open(SOURCE + "tile_" + tile + ".tif") as src:
            assert src.crs.to_epsg() == 32644
            x, y = src.bounds.left, src.bounds.top
            # Read only the 4 m overview blocks overlapping the simulator.
            left = max(0, int((217900-x)//4))
            top = max(0, int((y-1934100)//4))
            right = min(3125, int((236800-x)//4)+1)
            bottom = min(3125, int((y-1915400)//4)+1)
            w, h = right-left, bottom-top
            a = src.read([2,3], window=Window(left*8,top*8,w*8,h*8), out_shape=(2,h,w))
            np.savez(target, x=x+4*left, y=y-4*top, grid=a)
            print(tile, a.shape, a[0].max(), flush=True)


def estimate():
    # Each source window is on the same UTM 44N grid, 4 metres per pixel.
    grid = np.full((2,4676,4726), -99, dtype=np.float32)
    for tile in TILES:
        with np.load(cache / (tile + ".npz")) as data:
            col, row = int((data["x"]-217900)/4), int((1934100-data["y"])/4)
            a = data["grid"]
            grid[:,row:row+a.shape[1],col:col+a.shape[2]] = a
    out = Path(__file__).resolve().parents[1] / "public" / "flight-lab" / "map"
    total = 0
    for i in range(-1,6):
        for j in range(-1,6):
            tile = f"{i}_{j}"
            buildings = json.loads((out / (tile+".json")).read_text(encoding="utf8"))["buildings"]
            # Project every roof vertex. Only pixels centred inside a footprint count.
            points = np.array([p for *_, ring in buildings for p in ring])
            east, north = transform(4326,32644,78.386+(points[:,0]+i*2500)/106230,
                                   17.437-(points[:,1]+j*2500)/110680)
            pixels = np.column_stack(((np.array(east)-217900)/4,(1934100-np.array(north))/4))
            x,y = np.maximum(0, np.floor(pixels.min(axis=0)).astype(int))
            u,v = np.minimum(grid.shape[:0:-1], np.ceil(pixels.max(axis=0)).astype(int))
            rings = np.split(pixels-[x,y], np.cumsum([len(b[-1]) for b in buildings])[:-1])
            ids = rasterize((({"type":"Polygon","coordinates":[r.tolist()+[r[0].tolist()]]},n+1)
                             for n,r in enumerate(rings)),out_shape=(v-y,u-x),dtype="int32")
            h,confidence = grid[:,y:v,x:u]
            good = (ids>0)&(confidence>=.65)&(h>=2.5)&(h<=100)
            counts = np.bincount(ids[good],minlength=len(buildings)+1)
            sums = np.bincount(ids[good],weights=h[good],minlength=len(buildings)+1)
            # Zero means unknown. Store decimetres in two bytes, leaving mapped records intact.
            heights = np.where(counts>=2,np.rint(10*sums/np.maximum(counts,1)),0)[1:]
            heights[[bool(b[2]) for b in buildings]] = 0
            heights.astype("<u2").tofile(out / (tile+"-heights.bin"))
            total += np.count_nonzero(heights)
    print("Estimated heights:",total)


if __name__ == "__main__":
    cache = Path(sys.argv[1])
    cache.mkdir(parents=True,exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(download, TILES))
    estimate()
