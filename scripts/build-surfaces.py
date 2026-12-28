"""Sample Sentinel-2 true colour on the same 10 m grid as build-district.py."""
from pathlib import Path

import numpy as np
import rasterio
from rasterio.warp import transform
from rasterio.windows import Window
from scipy.ndimage import map_coordinates

OUT = Path(__file__).resolve().parents[1] / "public" / "flight-lab"
SCENE = ("https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/"
         "43/Q/HV/2026/2/S2B_43QHV_20260221_0_L2A/TCI.tif")
SITES = {
    "sagar": (17.4239, 78.4738),
    "charminar": (17.3616, 78.4747),
    "golconda": (17.3833, 78.4011),
}


def sample(src, latitude, longitude):
    axis = np.arange(-2495, 2500, 10)
    lon, lat = np.meshgrid(longitude + axis / 106230, latitude - axis / 110680)
    east, north = transform("EPSG:4326", src.crs, lon.ravel(), lat.ravel())
    x, y = ~src.transform * (np.asarray(east), np.asarray(north))
    left, top = int(x.min()) - 2, int(y.min()) - 2
    width, height = int(x.max()) - left + 3, int(y.max()) - top + 3
    if left < 0 or top < 0 or left + width > src.width or top + height > src.height:
        raise ValueError("District falls outside the satellite scene")
    bands = src.read([1, 2, 3], window=Window(left, top, width, height))
    # Raster coordinates measure from pixel corners; scipy uses sample centres.
    coords = [y - top - .5, x - left - .5]
    rgb = np.stack([map_coordinates(b, coords, order=1) for b in bands], axis=1)
    if rgb.dtype != np.uint8 or np.any(~rgb.any(axis=1)):
        raise ValueError("Expected complete 8-bit true colour coverage")
    return rgb.reshape(500, 500, 3)


if __name__ == "__main__":
    with rasterio.open(SCENE) as source:
        for name, center in SITES.items():
            image = sample(source, *center)
            directory = OUT / name
            directory.mkdir(exist_ok=True)
            image.tofile(directory / "surface.bin")
            print(name, image.shape, image.mean(axis=(0, 1)), flush=True)
