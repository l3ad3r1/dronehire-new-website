"""Generate 250 × 250 Sentinel RGB tiles from the original 500 × 500 sampler."""
from pathlib import Path
import runpy

import rasterio

surfaces = runpy.run_path(str(Path(__file__).with_name("build-surfaces.py")))
out = surfaces["OUT"] / "map"
east = surfaces["SCENE"].replace("43/Q/HV", "44/Q/KE").replace("43QHV", "44QKE")


if __name__ == "__main__":
    out.mkdir(exist_ok=True)
    with rasterio.open(surfaces["SCENE"]) as west, rasterio.open(east) as southeast:
        for j in range(-1, 6, 2):
            for i in range(-1, 6, 2):
                # Sample four adjacent tiles at once, centred on their shared corner.
                lat = 17.437 - (j + .5) * 2500 / 110680
                lon = 78.386 + (i + .5) * 2500 / 106230
                # 43QHV has no-data pixels at the southeast edge. Use the same overpass in 44QKE.
                src = southeast if j == 5 and i >= 3 else west
                image = surfaces["sample"](src, lat, lon)
                for row in range(min(2, 6-j)):
                    for col in range(min(2, 6-i)):
                        tile = image[row*250:(row+1)*250, col*250:(col+1)*250]
                        tile.tofile(out / f"{i+col}_{j+row}.bin")
                print("Sampled block", i, j, flush=True)
