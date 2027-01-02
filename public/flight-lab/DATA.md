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

## Civic landmarks

The Secretariat, Salar Jung Museum and Mecca Masjid use mapped building polygons in tiles 4_1 and 4_3. Domes, arcades, colours, and forecourt clearances are approximate. Visual references include the [Secretariat](https://www.dishadaily.com/telangana/hyderabad/fake-ias-in-telangana-secretariat-412330), [museum](https://commons.wikimedia.org/wiki/File:Salarjung_Musium.JPG) and the [Hyderabad architectural guide](https://cdn.libraries.mit.edu/img/libs/rotch/HyderabadGuide_2009.pdf#page=63). Road name boards show OpenStreetMap names at simulated lamp positions.

## TCS Deccan Park

The Madhapur tile supplies the OpenStreetMap footprint, including the cut into its circular plan. The red cladding follows the [Archnet project description](https://next.archnet.org/sites/6619). Recessed glazing and panel spacing are modeled approximations. The radar opens the current position in Google Maps and the Street View link requests a nearby panorama. Google imagery is not bundled.

## Building heights and shopfronts

The simulator uses recorded heights first. For buildings with a recorded storey count alone it estimates 3.95 m per office storey or 3.25 m otherwise. The sparse `map/{east}_{south}-profiles.json` records and [local business names](map/local-signs.json) are adapted from the Telangana OpenStreetMap extract under the same ODbL terms above. The profiles follow the order of the original building footprints. Local names follow the shop order in the corresponding detail file.

The `map/{east}_{south}-heights.bin` layer contains modified [Google Open Buildings 2.5D Temporal v1](https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1) data from 2023, using Copernicus Sentinel-2 imagery, under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The adaptation averages predicted roof heights from the 4 m grid within each footprint when at least two pixel centres have building confidence of 0.65 or higher and predicted height of 2.5 to 100 m. Each footprint has one little-endian unsigned 16-bit value in decimetres. Zero means no estimate. Satellite heights are approximate and can lag newer construction. Where no source is available, simulated heights depend on the footprint, area and use.

Wall materials, colours and roof shapes use mapped tags where supported. Windows, balconies, store interiors and sign graphics are illustrative. Business names come from the map and may be out of date. The nearest suitable street-facing wall can differ from the actual entrance.

Rebuild after the base tiles and detail files. The height script takes a local cache directory for the six source raster windows.

```sh
python scripts/build-building-profiles.py telangana-latest.osm.pbf
python scripts/build-local-signs.py telangana-latest.osm.pbf
python scripts/build-height-grid.py /path/to/raster-cache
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

## Estimated infill and Old City works

The 49 files named `map/{east}_{south}-infill.json` contain 40,902 rectangular masses derived from [Google Open Buildings Temporal v1](https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1) (2023, Copernicus Sentinel-2, [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)). Reuse the six cached 4 m windows from build-height-grid.py with `python scripts/build-city-infill.py CACHE_DIRECTORY`. Each record stores tile-local west, north, width, depth and median height in metres. The initial 23,775 rectangles require every cell to score at least 0.8. The second pass admits boundary cells down to 0.65 when average confidence is at least 0.8. Narrow strips require every cell to score at least 0.8 and predicted height no greater than 15 m. All rectangles require contiguous cells, predicted height 3–85 m and limited height variation. Existing building, transit, road, launch, water and open-space exclusion polygons take precedence. Multiple masses can represent a single roof. They are estimates and have no assigned business identity.

Darul Shifa Road features a simulated roadside utility diversion based on [HMRL corridor widening](https://hmrl.co.in/old-city-metro-rail-corridor-expansion-works-accelerated-hmrl-additional-md-mr-b-ajith-reddy-conducts-field-inspection/) and [the December 2026 inspection](https://hmrl.co.in/hmrl-jmd-shri-manoj-inspects-old-city-metro-corridor-works/). Equipment positions are illustrative. Traffic uses local weekday peak assumptions, informed by the [TomTom Hyderabad index](https://www.tomtom.com/traffic-index/city/hyderabad/). Each tile samples Indian local time when loaded. No live telemetry is used.

## Additional polygon layer

The 49 files named `map/{east}_{south}-google.json` contain 56,180 adapted Google Open Buildings outlines via [Overture Maps Foundation, December 2026 release](https://stac.overturemaps.org/2026-12-16.0/buildings/building/collection.json), distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Each row stores building kind, an empty name, estimated height in metres and a tile-local ring. A zero height triggers the simulator's fallback. Satellite estimates at an interior point are available for 10,866 polygons. Imagery dates vary, and a polygon is not proof of a current individual building.

After generating the grid and rectangular layer, use the same cache folder for these commands. The polygon filter uses the mapped and Microsoft layers before the final merge checks the rectangular layer and forecourts. The coverage comparison needs Git history at 060d95e.

```sh
python scripts/fetch-city-polygons.py CACHE_DIRECTORY
python scripts/merge-city-polygons.py CACHE_DIRECTORY/dh-batch2-candidates.json CACHE_DIRECTORY
python scripts/check-city-infill.py
python scripts/measure-city-gaps.py CACHE_DIRECTORY gaps.csv
```

## Free flight aircraft

The simulator uses original procedural meshes with close-up framing adjusted for inspection. Real-world rotor footprints inform ground shadows. The simulator keeps assisted braking and a common Mode 2 controller across the fleet. Controller shells, cine speeds, utility cruise speeds and the optional searchlight are training representations.

- [DJI Mavic 3 Pro](https://www.dji.com/mavic-3-pro/specs) uses the existing three-camera model and a 21 m/s sport target.
- [DJI FPV](https://www.dji.com/dji-fpv/specs) uses fixed arms and whole three-blade propellers. Shift uses the 39 m/s horizontal manual-mode limit with the simulator's assisted controls.
- [DJI Agras T25](https://ag.dji.com/t25/specs) uses two atomizers and a 20 L tank. The simulator uses a 10 m/s operating limit based on the [T25 manual](https://dl.djicdn.com/downloads/t50_t25/20250109/T50_T25_User_Manual_v1.0_EN.pdf#page=33).
- [DJI Matrice 30T](https://enterprise.dji.com/matrice-30/specs) uses a multi-lens gimbal, dual battery packs and a 23 m/s horizontal limit.

### Camera practice

In free flight press Z to enter FPV on either camera-equipped inspection model. Press Z again or tap the lens button to cycle framing. The [Mavic 3 Pro](https://www.dji.com/mavic-3-pro/specs) uses 24, 70 and 166 mm equivalent settings. The [Matrice 30T](https://enterprise.dji.com/matrice-30/specs) uses the 24 mm wide view and 113 and 405 mm zoom endpoints. The renderer applies the focal length ratio to the simulator's wide view and reduces drag sensitivity proportionally. It does not simulate sensor optics or thermal imaging.

In Mavic and Matrice FPV, use the tilt slider to frame a shot. Press H for the horizon or B to look straight down. Switching focal lengths eases the zoom unless reduced motion is enabled.

During the propeller check, drag around the selected hub to turn the blades through 180 degrees or use **Turn blades**. Inspect the model before confirming. Drag outside the dashed circle to orbit the view.

### Utility practice

Press F or use the payload button. The Agras starts with 20 L of simulated water. The 6 L/min training preset drains only during spraying. When empty, return to the launch pad and relaunch to refill. The Matrice light follows camera pitch and heading. Its illumination is simulated without shadow casting.
