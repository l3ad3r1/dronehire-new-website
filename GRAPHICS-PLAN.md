# Hyderabad graphics batches

## Batch 1 — local build

Added 23,775 estimated building masses to 49 tiles alongside 274,710 prior building records. Google Open Buildings 2023 supports these estimates. Geometry, provenance and limitations are in [the data notes](public/flight-lab/DATA.md). Added the Darul Shifa roadworks launch (18), pipe and barrier details, vehicle and pedestrian offsets and simulated weekday rush traffic. Browser checks covered the launch and street camera. The 68 tests pass.

## Batch 2 — local build

The map now has 371,792 building records, up from 298,485. This includes 56,180 additional Google Open Buildings polygons via Overture and 17,127 additional rectangular roof estimates. Rectangles may be parts of larger structures. [Data sources and rebuild instructions](public/flight-lab/DATA.md) describe the estimates and exclusions.

Measured on a 2 m sampling grid, 11,735 of 30,625 blocks improved. The [remaining gap list](BATCH2-GAPS.csv) ranks 100 m blocks with unmatched reference pixels. Coordinates are metres east and south of the city origin. The rank column is the original rank. Unmatched roof pixels may overlap protected areas and are not automatically buildable.

| Area | Baseline reference overlap | Batch 2 | Additional overlap |
| --- | ---: | ---: | ---: |
| Entire grid | 67.70% | 71.99% | 797,560 m² |
| Madhapur tile 0_0 | 80.65% | 82.12% | 6,396 m² |
| Old City tile 4_3 | 58.10% | 64.60% | 19,320 m² |

The 2023 satellite layer is also a generation input, so overlap measures coverage, not independent real-world accuracy. The highest remaining gap at (5200,12100) crosses multiple mapped road buffers. Keep these clear pending better evidence.

### Performance sample

One 60-second camera pass per version over tile 2_5 at 100 m above terrain in headless Chromium, 680 × 400, software WebGL. The test changed the camera route locally. It did not measure the full seven-site review or physical GPU performance. Before and after were recorded before the final polygon tie-ordering rerun.

| Metric | Before | After |
| --- | ---: | ---: |
| Median frame interval | 550 ms | 567 ms |
| 95th percentile interval | 617 ms | 667 ms |
| Peak city draw calls | 142 | 143 |
| Peak city triangles | 1,112,392 | 1,121,444 |
| Peak resident tiles | 2 | 2 |

The 95th percentile increased 8.1%. Software rendering was slow in both runs. Prioritize level of detail in Batch 3 and repeat on GPU hardware before drawing conclusions about playability.

## Batch 3 rendering results

The horizon uses 3,396 simplified building silhouettes and coarse terrain out to 3.6 km. Loaded districts replace these approximations. Ordinary blocks switch to simple roofs and walls beyond 550 m and restore full detail inside 475 m. Collision geometry stays independent.

Ran scripts/benchmark-city.cjs before and after on a fixed 60-second route in software Chromium 151 at 680 × 400. Both runs completed without browser errors.

| Metric | Batch 2 (03c4d1b) | Batch 3 |
|---|---:|---:|
| Samples | 156 | 188 |
| Median frame time | 383.4 ms | 316.6 ms |
| 95th percentile | 450 ms | 400 ms |
| Peak draw calls | 143 | 138 |
| Peak triangles | 1,121,584 | 739,589 |
| Peak resident tiles | 2 | 2 |
| Uncompressed bytes | 2,434,894 | 2,889,521 |

A separate matched 100 m Madhapur view showed clearer distant towers. Four synthetic boundary crossings verified proxy replacement. Check visible transitions and memory on a GPU flight before signing off. Software frame times remain slow.

## Batch 4 street review

Inspected ten street-level approaches across tiles 0_0 and 4_3. Rechecked the Inorbit Mall Road and Salarjung Bridge split markings and the Darul Shifa sidewalk camera after corrections. Crossings and bus shelters are inferred from road geometry. No stop inventory or surveyed paint locations were imported. A 500-frame simulation checked the mapped worksite. All 90 tests passed.

The same 60-second software Chromium 151 replay at 680 × 400 compared b08ab42 to the working renderer. The first pass reached 349.9 ms median and 416.6 ms p95. After culling markings beyond 520 m and restoring them inside 470 m, the replay met the 10% threshold. This is a single route, with no hardware GPU or mobile measurement.

| Metric | Batch 3 | Batch 4 |
|---|---:|---:|
| Median frame time | 316.7 ms | 333.3 ms |
| 95th percentile | 366.7 ms | 366.6 ms |
| Peak draw calls | 138 | 135 |
| Peak triangles | 738,879 | 721,681 |
| Peak resident tiles | 2 | 2 |
| Uncompressed bytes | 2,886,013 | 2,904,678 |

## Batch 5 traffic results

Auto uses Hyderabad weekday 08:00–11:00 and 17:00–21:00 windows. Peak and Off-peak manually override the schedule. Signal phases and demand are simulated. Vehicles share one active area and continue along compatible aligned roads in loaded districts. Unmatched ends and traffic outside the simulation radius still retire vehicles.

Run node scripts/benchmark-traffic.cjs to repeat the flat-terrain, 150 m corridor trials. The 150 s sampling period follows a 30 s warm-up. Completed trips exclude unfinished journeys. The occupancy speeds include stopped vehicles.

| Section | Off-peak mean trip | Peak mean trip | Off-peak / peak occupancy km/h |
|---|---:|---:|---:|
| HITEC City Road | 15.33 s (12 trips) | 26.13 s (17 trips) | 9.33 / 5.69 |
| Darul Shifa Road works | 51.07 s (9 trips) | 62.66 s (14 trips) | 10.34 / 8.72 |

[TomTom Hyderabad 2025](https://www.tomtom.com/traffic-index/city/hyderabad/) reports 16.1 km/h citywide at rush hour, equivalent to 33.5 s per 150 m at constant speed. The completed HITEC trips were quicker and the works section slower. The city average cannot validate specific segments. Both occupancy speeds are lower and prolonged queues need further field comparison.

The 60 s software Chromium 151 route against 394a428 went from 383.4 to 349.9 ms median, 450.1 to 383.3 ms p95, 135 to 135 peak calls, 722,267 to 702,819 peak triangles, two tiles in both runs, 2,900,341 to 2,920,070 uncompressed bytes. No browser errors. Other CPU work overlapped the baseline, so do not infer a hardware speedup. The suite passed 106 tests including bidirectional tile transfers and queue release.

## Batch 5 follow-up

Auto transitions gradually during the first and last 30 minutes of each weekday window. The manual morning and evening modes model different demand and speeds. Nearby signals on divided crossings now coordinate. Conflicting median lanes are excluded from vehicle placement. The flat-height audit counted 5,549 directed boundary links across 58,324 roads, up from 5,546 after five additions and two removals. A mapped Road No 36 test follows the same vehicles across the border in both directions.

The extended scripts/benchmark-traffic.cjs uses the same 150 m sections. Each cell gives mean simulated seconds for completed vehicles with the count in parentheses.

| Section | Off-peak | Generic peak | Morning | Evening |
|---|---:|---:|---:|---:|
| HITEC City Road | 15.32 (38) | 26.25 (21) | 29.74 (12) | 33.31 (27) |
| Darul Shifa Road works | 55.34 (2) | 62.81 (6) | 64.26 (3) | 68.92 (6) |

The HITEC generic peak occupancy speed including stops rose from 5.69 to 20.37 km/h. Darul Shifa still has long queues and small completed samples. These timings test the model, not real trip predictions. Desktop and mobile previews were checked and 115 tests passed.

## Batch 6 daylight and materials

The sky and desktop glazing share one drifting cloud texture. Terrain shadows use a fixed afternoon direction with projected building footprints, approximate metro decks and canopy shade. Vehicles and people use moving contact and projected shadows. Smaller touch screens and devices reporting up to four CPU threads or 4 GB memory use simpler skies and shadows, a lower pixel budget and smaller lake reflection targets.

Compared the Madhapur horizon at 100 m with 05a0eaa. Inspected 2 m street, 40 m and 100 m Madhapur views and a Durgam Cheruvu view in desktop and emulated touch layouts. Both final captures completed without browser errors. All 124 tests passed.

The 60 s 680 × 400 Chromium 151 software replay against 05a0eaa measured 266.7 to 283.3 ms median (+6.2%), 300 ms p95 in both runs, 135 peak draws, two resident tiles, 701,293 to 701,265 peak triangles and 2,923,425 to 2,937,814 uncompressed bytes. Runs were at different times. Physical GPU and mobile performance remain unverified.

## Batch 6 accelerated review

The 60-second Chromium 151 replay on an RTX 3070 Laptop GPU (D3D11) compared 05a0eaa with the Batch 6 working tree before the final preflight timing fix. Median frame time was 16.7 ms in both runs and p95 went from 16.8 to 16.7 ms. Both reached the 60 Hz refresh limit, so GPU headroom remains unknown. Peak draws stayed at 135 and resident tiles at two. Peak triangles rose from 702,135 to 702,159 and uncompressed bytes from 2,923,425 to 2,940,961.

Metro and flyover shadows now follow graded decks. The drone projects a soft silhouette onto clear terrain below 24 m. Desktop and emulated touch captures showed the low hover shadow. A separate local touch check confirmed the preflight timing fix restored all four markers. All 129 tests passed. No physical phone was connected.

## Repeatable review

Capture the same camera angle at 2, 40 and 100 m above local ground at Madhapur (6), Hussain Sagar (8), Charminar (9), Golconda (10), TCS (14), the Secretariat (15) and Darul Shifa (18). Record a 60-second route in the same browser and device before and after each batch. Record median and 95th percentile frame time, draw calls, triangles, transferred bytes and peak resident tile count. Reject regressions over 10% in frame time or a new visible seam. Run node --test public/flight-lab/*.test.cjs after each batch. Deploy separately after review.

| Order | Scope | Acceptance check |
| --- | --- | --- |
| 2 | Identify the largest remaining empty blocks with a 100 m coverage grid. Compare existing roof area to high-confidence satellite cells. Check newer open polygons before replacing inferred shapes. Prioritize the largest unmatched areas, including Madhapur and the Old City. | Publish a ranked gap list and before/after coverage. Zero new intersections with road, metro, water or launch buffers. Preserve grounds, parks and courtyards. |
| 3 | Build low-detail roof and wall meshes for distant blocks, retain detailed near facades and limit rooftop equipment by distance. | Fly across four tile boundaries. No skyline gaps, obvious popping or change to collision height. Compare performance to batch 1. |
| 4 | Add mapped junction crossings, drainage, curb ramps, bus stops and shop setbacks. Audit Darul Shifa barriers at side streets and route walkers around closures. | Inspect ten busy junctions at street level. Check that pedestrians and traffic remain outside work barriers on turns. |
| 5 | Add an explicit peak/off-peak preview and continuous traffic across tile edges. Compare timed trips along HITEC City Road and the Old City corridor against published local data. | Test both periods, queue recovery and edge transitions. Record differences between observed trip times and simulated ones. |
| 6 | Improve lighting, contact shadows, facade roughness and distance haze with device-specific quality settings. | Compare fixed views on desktop and mobile. Keep the drone, controls, lane markings and landmark silhouettes readable. |
