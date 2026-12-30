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

## Repeatable review

Capture the same camera angle at 2, 40 and 100 m above local ground at Madhapur (6), Hussain Sagar (8), Charminar (9), Golconda (10), TCS (14), the Secretariat (15) and Darul Shifa (18). Record a 60-second route in the same browser and device before and after each batch. Record median and 95th percentile frame time, draw calls, triangles, transferred bytes and peak resident tile count. Reject regressions over 10% in frame time or a new visible seam. Run node --test public/flight-lab/*.test.cjs after each batch. Deploy separately after review.

| Order | Scope | Acceptance check |
| --- | --- | --- |
| 2 | Identify the largest remaining empty blocks with a 100 m coverage grid. Compare existing roof area to high-confidence satellite cells. Check newer open polygons before replacing inferred shapes. Prioritize the largest unmatched areas, including Madhapur and the Old City. | Publish a ranked gap list and before/after coverage. Zero new intersections with road, metro, water or launch buffers. Preserve grounds, parks and courtyards. |
| 3 | Build low-detail roof and wall meshes for distant blocks, retain detailed near facades and limit rooftop equipment by distance. | Fly across four tile boundaries. No skyline gaps, obvious popping or change to collision height. Compare performance to batch 1. |
| 4 | Add mapped junction crossings, drainage, curb ramps, bus stops and shop setbacks. Audit Darul Shifa barriers at side streets and route walkers around closures. | Inspect ten busy junctions at street level. Check that pedestrians and traffic remain outside work barriers on turns. |
| 5 | Add an explicit peak/off-peak preview and continuous traffic across tile edges. Compare timed trips along HITEC City Road and the Old City corridor against published local data. | Test both periods, queue recovery and edge transitions. Record differences between observed trip times and simulated ones. |
| 6 | Improve lighting, contact shadows, facade roughness and distance haze with device-specific quality settings. | Compare fixed views on desktop and mobile. Keep the drone, controls, lane markings and landmark silhouettes readable. |
