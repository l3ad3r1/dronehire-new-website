# Continuous Hyderabad free flight

The simulator streams a 7 × 7 grid of 2.5 km tiles, covering 17.5 × 17.5 km. Flight stops 350 m inside the outer perimeter. One coordinate frame uses metres east and south of 17.437° N, 78.386° E. Each tile stores local coordinates relative to its centre. Choose a launch site in preflight. In flight, selecting a landmark sets a straight-line bearing to its practice launch point. It does not steer the aircraft or avoid obstacles.

The [map layer](map/0_0.json) and [detail layer](map/0_0-details.json) are adapted databases © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). For all machine-readable files substitute the east and south indices from −1 through 5 in `map/{east}_{south}.json` and `map/{east}_{south}-details.json`. Road ways are split at tile boundaries. Crossing footprints are assigned once by bounding-box centre. The Madhapur supplemental buildings and monument outlines described below are also used.

Each elevation grid uses the Copernicus DEM credited below, with 25 m spacing and decimetres relative to 500 m. Each `map/{east}_{south}.bin` contains modified Copernicus Sentinel data 2026, 250 × 250 RGB samples at 10 m spacing from Sentinel-2 L2A granules S2B_43QHV_20260221_0_L2A and S2B_44QKE_20260221_0_L2A. The second granule fills missing coverage along the southeast edge.

Rebuild the grid with the same inputs and dependencies described below.

```sh
python scripts/build-city-grid.py telangana-latest.osm.pbf Copernicus_DSM_COG_10_N17_00_E078_00_DEM.tif
python scripts/build-map-details.py telangana-latest.osm.pbf
python scripts/build-map-surfaces.py
```

## Madhapur district data

- [madhapur.json](madhapur.json) and [shops.json](shops.json) form an adapted database © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Downloaded December 27, 2026 from the [OpenStreetMap France Telangana extract](https://download.openstreetmap.fr/extracts/asia/india/telangana-latest.osm.pbf). Download the JSON directly for the machine-readable derivative. Coordinates in metres east and south of 17.437° N, 78.386° E. Includes ways crossing the 5 km square, simplified outlines and estimated road widths. Building heights of zero represent missing data.
- [relief.json](relief.json) is a filtered 25 m grid in decimetres relative to 556 m, produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. [Data terms](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) and [source tile](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N17_00_E078_00_DEM/Copernicus_DSM_COG_10_N17_00_E078_00_DEM.tif).
- [surface.bin](surface.bin) contains modified Copernicus Sentinel data 2026. A 500 × 500 grid of RGB samples at 10 m intervals, north to south, from [Sentinel-2 L2A](https://registry.opendata.aws/sentinel-2-l2a-cogs/), granule S2B_43QHV_20260221_0_L2A. The renderer uses these observations as a base for soil colour and vegetation density.

Rebuild from the repository root with Python 3.10+, osmium, numpy, scipy, shapely, pillow and rasterio installed. Download the two input files linked above and run `python scripts/build-district.py telangana-latest.osm.pbf Copernicus_DSM_COG_10_N17_00_E078_00_DEM.tif`. Sentinel samples load automatically at build time. Run `python scripts/build-shops.py telangana-latest.osm.pbf` to refresh named shops, restaurants and amenities. Updated map snapshots may change geometry. Shopfronts and sign designs are illustrative. A sign is assigned to a nearby building wall, and its location may differ from the actual entrance.

The flight scene is an artistic reconstruction. Estimated building heights, facades, bridge structure, traffic, vegetation, lighting, and local elevation adjustments are simulated. For entertainment and practice only. Do not use for navigation or real flight planning.

The bridge follows the mean bearing of the two mapped roadways. The three spans, one median cable plane and 13 stays on each side of each pylon follow the [Indian Roads Congress engineering guide, section 6.5.2, figure 6.35](https://dor.gov.np/qrdc/publication/qrdc-others/force/irc-sp-137-2-23-guidelines-for-design-construction-and-maintenance-of-extradosed-bridges#page=79). The road elevation, anchor placements and tower contours are approximations.

[landscape.json](landscape.json) is an adapted OpenStreetMap database under the same ODbL terms and attribution as madhapur.json. Run `python scripts/build-landscape.py telangana-latest.osm.pbf` with the district dependencies. It includes clipped elevated Metro track alignments, outdoor parking, sports fields and campus boundaries. Deck elevations, supports, paving, parking bays and field markings are illustrative.

## Additional Hyderabad districts

These older 5 km district files remain available as reference extracts. Free flight now uses the continuous grid above. The following machine-readable databases and [monument outlines](monument-map.js) are adapted from the same Telangana extract © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The origin field gives the latitude and longitude at the centre. Coordinates use the same east and south convention as Madhapur.

| District | Roads and footprints | Amenities and tracks | Businesses |
| --- | --- | --- | --- |
| Hussain Sagar | [Map](sagar/madhapur.json) | [Landscape](sagar/landscape.json) | [Shops](sagar/shops.json) |
| Charminar | [Map](charminar/madhapur.json) | [Landscape](charminar/landscape.json) | [Shops](charminar/shops.json) |
| Golconda Fort | [Map](golconda/madhapur.json) | [Landscape](golconda/landscape.json) | [Shops](golconda/shops.json) |

The Copernicus elevation and Sentinel-2 credits above apply to each district's relief.json and surface.bin. The new districts use the same source tiles, with elevations stored in decimetres relative to 500 m. The simulator flattens the lake, estimates missing heights and interprets the historic buildings, island statue and walls with original 3D geometry. The rendered architecture is approximate.

Rebuild from the repository root with the same inputs and dependencies as Madhapur.

```sh
python scripts/build-hyderabad.py telangana-latest.osm.pbf Copernicus_DSM_COG_10_N17_00_E078_00_DEM.tif
python scripts/build-city-details.py telangana-latest.osm.pbf
python scripts/build-monuments.py telangana-latest.osm.pbf
python scripts/build-surfaces.py
```
