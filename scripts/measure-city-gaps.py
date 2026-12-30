"""Rank 100 m Hyderabad coverage gaps against the cached Google 2023 roof layer.

Run with CACHE_DIRECTORY REPORT.csv [--before 060d95e]. Each 2 m sample
counts once per map state, even if multiple mapped buildings overlap it.
"""
import argparse
import csv
import json
from pathlib import Path
import runpy
import subprocess

import numpy as np
from rasterio import Affine
from rasterio.features import rasterize
from rasterio.warp import reproject, Resampling

ROOT = Path(__file__).resolve().parents[1]
LAB = Path("public/flight-lab")
SIDE = 175
SIZE = SIDE * 50
WEST = -3750
PIXELS = Affine(2, 0, WEST, 0, 2, WEST)


def reference(cache):
    grid = np.zeros((4676, 4726), dtype="uint8")
    sources = runpy.run_path(str(ROOT / "scripts/build-height-grid.py"))["TILES"]
    for tile in sources:
        with np.load(cache / (tile + ".npz")) as data:
            col = int((data["x"] - 217900) / 4)
            row = int((1934100 - data["y"]) / 4)
            h, c = data["grid"]
            grid[row:row+h.shape[0], col:col+h.shape[1]] = (c >= .8) & (h >= 3) & (h <= 85)
    result = np.zeros((SIZE, SIZE), dtype="uint8")
    coordinates = Affine(1/106230, 0, 78.386, 0, -1/110680, 17.437)
    reproject(grid, result, src_crs=32644, src_transform=Affine(4, 0, 217900, 0, -4, 1934100),
              dst_crs=4326, dst_transform=coordinates * PIXELS,
              resampling=Resampling.nearest, ERROR_THRESHOLD=0)
    return result


def measure(revision=None):
    if revision:
        entries = subprocess.check_output(
            ["git", "ls-tree", "-r", "--name-only", revision, "--", (LAB / "map").as_posix()],
            cwd=ROOT, text=True)
        google = {Path(path).stem for path in entries.splitlines() if path.endswith("-google.json")}
    else:
        google = {path.stem for path in (ROOT / LAB / "map").glob("*-google.json")}

    def read(file):
        name = LAB / file
        if revision:
            return json.loads(subprocess.check_output(
                ["git", "show", f"{revision}:{name.as_posix()}"], cwd=ROOT))
        return json.loads((ROOT / name).read_bytes())

    mask = np.zeros((SIZE, SIZE), dtype="uint8")
    records = 0

    def add(rings, dx, dz):
        nonlocal records
        # Draw onto the global grid so tile-edge roofs contribute to both tiles.
        shapes = [{"type": "Polygon", "coordinates": [p + [p[0]]]} for p in rings]
        if shapes:
            rasterize(shapes, out=mask, transform=Affine.translation(-dx, -dz)*PIXELS)
        records += len(shapes)

    add((b[-1] for b in read("extra-buildings.json")), 0, 0)
    for i in range(-1, 6):
        for j in range(-1, 6):
            name = f"map/{i}_{j}"
            rings = [b[-1] for b in read(name+".json")["buildings"]]
            if max(i, j) > 1:
                rings.extend(b[-1] for b in read(name+"-roofs.json"))
            if f"{i}_{j}-google" in google:
                rings.extend(b[-1] for b in read(name+"-google.json"))
            for x, z, w, d, _ in read(name+"-infill.json"):
                a, b, c, e = x+.5, z+.5, x+w-.5, z+d-.5
                rings.append([[a,b],[a,e],[c,e],[c,b]])
            add(rings, i*2500, j*2500)
    print(revision or "working tree", records, "building records", flush=True)
    return mask


def areas(mask):
    return mask.reshape(SIDE, 50, SIDE, 50).sum(axis=(1, 3), dtype="int32") * 4


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--before", default="060d95e")
    parser.add_argument("--baseline-only", action="store_true")
    args = parser.parse_args()
    ref = reference(args.cache)
    baseline = measure(args.before)
    current = baseline if args.baseline_only else measure()
    expected = areas(ref)
    before = expected - areas(baseline & ref)
    after = expected - areas(current & ref)
    old, new = areas(baseline), areas(current)
    print("Reference m2", expected.sum(), "Modelled m2", old.sum(), new.sum(),
          "Unmatched m2", before.sum(), after.sum())
    with args.csv.open("w", newline="", encoding="utf-8") as report:
        writer = csv.writer(report)
        writer.writerow(["rank", "tile", "centre_x", "centre_z", "reference_m2", "model_before_m2",
                         "model_after_m2", "gap_before_m2", "gap_after_m2", "gain_m2"])
        for rank, idx in enumerate(np.argsort(-before.ravel(), kind="stable"), 1):
            z, x = divmod(int(idx), SIDE)
            key = (z, x)
            writer.writerow([rank, f"{x//25-1}_{z//25-1}", WEST+50+x*100, WEST+50+z*100,
                             expected[key], old[key], new[key], before[key], after[key],
                             before[key]-after[key]])


if __name__ == "__main__":
    main()
