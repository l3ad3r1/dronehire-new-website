# Hyderabad graphics batches

## Batch 1 — local build

Added 23,775 estimated building masses to 49 tiles alongside 274,710 prior building records. Google Open Buildings 2023 supports these estimates. Geometry, provenance and limitations are in [the data notes](public/flight-lab/DATA.md). Added the Darul Shifa roadworks launch (18), pipe and barrier details, vehicle and pedestrian offsets and simulated weekday rush traffic. Browser checks covered the launch and street camera. The 68 tests pass.

## Repeatable review

Capture the same camera angle at 2, 40 and 100 m above local ground at Madhapur (6), Hussain Sagar (8), Charminar (9), Golconda (10), TCS (14), the Secretariat (15) and Darul Shifa (18). Record a 60-second route in the same browser and device before and after each batch. Record median and 95th percentile frame time, draw calls, triangles, transferred bytes and peak resident tile count. Reject regressions over 10% in frame time or a new visible seam. Run node --test public/flight-lab/*.test.cjs after each batch. Deploy separately after review.

| Order | Scope | Acceptance check |
| --- | --- | --- |
| 2 | Identify the largest remaining empty blocks with a 100 m coverage grid. Compare existing roof area to high-confidence satellite cells. Check newer open polygons before replacing inferred shapes. Prioritize the largest unmatched areas, including Madhapur and the Old City. | Publish a ranked gap list and before/after coverage. Zero new intersections with road, metro, water or launch buffers. Preserve grounds, parks and courtyards. |
| 3 | Build low-detail roof and wall meshes for distant blocks, retain detailed near facades and limit rooftop equipment by distance. | Fly across four tile boundaries. No skyline gaps, obvious popping or change to collision height. Compare performance to batch 1. |
| 4 | Add mapped junction crossings, drainage, curb ramps, bus stops and shop setbacks. Audit Darul Shifa barriers at side streets and route walkers around closures. | Inspect ten busy junctions at street level. Check that pedestrians and traffic remain outside work barriers on turns. |
| 5 | Add an explicit peak/off-peak preview and continuous traffic across tile edges. Compare timed trips along HITEC City Road and the Old City corridor against published local data. | Test both periods, queue recovery and edge transitions. Record differences between observed trip times and simulated ones. |
| 6 | Improve lighting, contact shadows, facade roughness and distance haze with device-specific quality settings. | Compare fixed views on desktop and mobile. Keep the drone, controls, lane markings and landmark silhouettes readable. |
