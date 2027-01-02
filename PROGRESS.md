# DroneHirePlatform — Progress

## Post-flight review

- Completed collapsible feedback and separate local best times for solo and guided flights. All 177 tests passed. Chromium confirmed the guided night rescue, replay and a full 135 m solo farm run with emulated touch joystick input. Local only. Next verify the small-screen review on physical mobile hardware before release.

## Guided completion and replay

- Added optional guidance, a simulation timer, spray cutoff at full coverage and replay via preflight. All 172 tests passed including 135 m of spray with flight physics and all three survivor confirmations. Chromium completed the rescue drill and reopened preflight. Verified the farm guide in chase view. Local only. Next check the complete farm route on a touch device before release.

## Interactive field and rescue drills

- Added three marked Agras lanes with unique metre coverage and a Matrice searchlight exercise with three survivors, line-of-sight checks and green confirmations. All 169 tests passed. Chromium verified partial spray coverage, a confirmed FPV sighting and clearing the HUD on Mavic launch. No deployment in progress. Next run full manual completion passes before release.

## Aircraft launch sites

- Agras T25 selects a simulated outskirts farm. Matrice 30T selects a fictional night rescue drill on the Hyderabad map. Manual site choices remain available. Completed local verification with 165 tests and Chromium launches from Madhapur through farm, night, farm and back to Madhapur, including a manual override. No deployment in progress. Next deploy when requested.

## Utility payloads

- Connected a 20 L simulated water tank with automatic shutoff and refill at launch. Added a reusable Matrice searchlight with soft edges. Verified spray, pause, empty cutoff with a reduced test tank, refill and visible deck illumination in Chromium. All 159 tests passed and four aircraft launched in touch emulation. Local only. Next deploy when requested.

## Rotor motion

- Connected the flight dynamics to the external camera models. Added progressive motor speed, blade-tip trails and projected banked shadows for the three redesigned models. All 155 simulator tests passed. Chromium verified forward flight, climbing and braking in Chase and Front for all three, plus a fixed banked Agras view at 2.3 m. Local only. Next deploy when requested.

## Airframe redesign

- Compared real product views of the DJI FPV, T25 and M30T and reshaped the fuselages, camera housings and landing gear. Aligned booms, motors, tapered blades and inspection drag with each airframe. Desktop and touch-emulated launches passed. Refined canopy glare and rear fittings after comparing both angles. Final front and rear renders checked and all 150 simulator tests passed. Local only. Next deploy when requested. Mavic unchanged.

## Production release caa8f36

- Vercel production deployment EL1DZGhodXMmdJCtQwp48tpdofk4 succeeded for dronehire/dronehire. All 149 tests passed. Verified https://dronehire.vercel.app/training in Chromium with all four aircraft listed, Mavic launch, 70 mm FPV lens and downward camera tilt. Release complete.
- Next optional check is physical phone testing of propeller gestures.

## Camera controls and propeller checks

- Added FPV gimbal tilt, horizon and downward presets for Mavic and Matrice, smooth zoom with reduced motion support, and direct propeller rotation with inspection progress.
- All 149 simulator tests passed. Chromium verified mouse rotation and confirmation, plus lens and tilt controls on desktop and emulated touch. Local only. Next check blade dragging on a physical touch device when available.

## Aircraft inspection and lenses

- Added detailed optics, motor hardware and Agras tank plumbing. Mavic 3 Pro and Matrice 30T support three simulated lens settings in FPV via Z or the lens button. Preflight now supports orbit, zoom and reset. All 145 tests passed. Verified four launches and camera changes at 1080 × 700 and on an emulated 390 × 780 touch screen without browser errors. Verified lens cycling and preflight zoom/reset on touch. Local only. Next check gestures on a physical phone when available.

## Production aircraft references

- Retained the existing Mavic 3 Pro and updated both controller views with DJI FPV, Agras T25 and Matrice 30T model labels. Added model-specific geometry, fixed-arm fitting for FPV and adjusted speed envelopes. Four launches passed in Chromium and touch emulation. Rechecked 1080 px framing and all three camera views with no browser errors. All 139 tests passed. Local only. Next verify on a physical phone when available.

## Flight fleet

- Added Vector FPV, Kisan AG and Beacon SAR alongside the original Mavic. Connected the picker, interactive folding models, profile-specific handling, scaled shadows and racer camera. Focused dynamics and checklist tests passed.
- Connected P for direct FPV and F for water spray or searchlight. Verified the matching shells in practice and flight, with FPV instruments visible on touch screens. All 137 simulator tests passed. Desktop and emulated touch runs on localhost passed all four launches and camera changes without browser errors. Local only. Next check on a physical phone and deploy when requested.

## Graphics batch 6 follow-up

- Added terrain-aligned drone shadows and projected metro and flyover shadows using graded decks. Reduced preflight and flight rendering costs on low-power devices.
- Fixed a stale animation timestamp that could blank the launch pad. Verified the four distinct controls and visible aircraft on localhost in a 390 x 780 emulated touch viewport. All 129 simulator tests passed. The RTX 3070 replay held 16.7 ms median. Next verify performance on a physical phone when available. Local only.

## Graphics batch 6

- Added weathered glass, plaster and roof finishes, projected actor shadows and feathered tree shade. Building and metro shadow painter tested. Thirteen traffic and road tests passed.
- Integrated atmospheric lighting, terrain shadows, lake glints and reduced mobile rendering cost. Fixed a reserved GLSL name in the actor shadow shader and verified the Madhapur horizon in software WebGL. Desktop glazing now shares animated sky cloud data. All 124 tests pass. Software replay median 283.3 ms (+6.2%), p95 300 ms. Verified eight desktop/mobile viewport captures with no browser errors. Local preview ready. Next check physical GPU and phone performance before deployment.

## Graphics batch 5 follow-up

- Added morning and evening controls and gradual weekday demand changes. Prevented opposing traffic in overlapping median lanes on divided roads. Narrow and wide divided road tests pass.
- Smoothed pose transitions over ten metres at joins. Preserved vehicle arrival phase during demand changes. Adjacent divided signals now coordinate. All eleven queue and continuity tests passed. Completed four-mode comparison and verified both directions on mapped Road No 36. Desktop and mobile previews checked. 115 tests passed. Next review persistent Old City queues and GPU performance before Batch 6.

## Graphics batch 5

- Shared one traffic scene across streamed districts. Linked compatible road ends with vehicle and lane state preserved. Added the preview control. Five link tests and eleven traffic and rendering tests passed.
- Wired peak demand and signal queues into preview and the Hyderabad clock. Verified both directions across district seams, queue release, switching without respawning, and desktop/mobile previews. Tuned peak construction congestion. Measured 150 m completed trips on HITEC City Road (15.33 s off-peak, 26.13 s peak) and Darul Shifa Road (51.07 s and 62.66 s). All 106 tests passed. Software replay median 349.9 ms, p95 383.3 ms. Local preview ready. Next review on a hardware GPU before Batch 6 lighting.

## Graphics batch 4

- Adjusted storefront projections to respect narrow and angled road setbacks. Four shop tests passed.
- Integrated crossing geometry, metro works routing, shelter clearance, storm drains and asphalt repairs. All 87 tests passed. Ten street captures exposed overlapping kerb paint on split roads and a camera offset over the trench. Both fixed and checked again across ten views. Initial software benchmark exceeded the 10% limit. Added a distance cutoff for paint batches, keeping base roads visible. All 90 tests passed. Revised median 333.3 ms (+5.2%), p95 366.6 ms (flat). Local review ready. Next check hardware performance and plan Batch 5 traffic continuity.

## Graphics batch 3

- Integrated mapped skyline silhouettes, detail changes for blocks, trees and lamps, traffic culling and offscreen reflection checks. All 75 tests passed, including four simulated tile crossings.
- Measured a 17% lower median frame time on the fixed software route. Compared matching Madhapur horizon screenshots. See GRAPHICS-PLAN.md.
- Next, fly the four crossings on GPU hardware to inspect transitions and profile memory before Batch 4 junction work.

## Graphics batch 2

- Added 56,180 Google polygons via Overture and 17,127 estimated masses. The final geometry check found zero new overlaps against exclusions and roofs. All 69 tests passed. Ranked remaining gaps in BATCH2-GAPS.csv.
- Local only. Next, Batch 3 distance-based detail and GPU checks. See GRAPHICS-PLAN.md for the single-route software benchmark.

## Graphics batch 1

- Added 23,775 satellite-derived building masses, Old City metro utility works and simulated Hyderabad rush-hour traffic. Verified the Darul Shifa cameras and all 68 tests. Local only.
- Next, rank remaining coverage gaps and capture benchmarks as described in GRAPHICS-PLAN.md.

## Civic landmarks and streets

- Added Telangana Secretariat, Salar Jung Museum and Mecca Masjid as launch sites with mapped walls and modeled arches and domes. Added streetlight heads and road name boards. Two targeted tests passed.
- Verified the cleared Secretariat approach in Chromium and all 65 tests. Added 518 roof outlines, retaining all 23,823 earlier ones. Local only, ready for deployment when requested.

## Building and street detail

- Added TCS Deccan Park to preflight with recessed glazing on its mapped footprint. The radar links to Google Maps and Street View follows the street camera. Checked the launch and link coordinates locally.
- Added balcony returns, sunshades, solar racks, awnings and shop entrance details. Building and shop tests passed.
- Added 20,906 Microsoft roof outlines across the grid. Verified all 63 flight tests. Local only, ready for deployment when requested.

## Hyderabad flight physics

- Added fixed 120 Hz assisted flight with thrust, gravity, angular response, drag and active braking. City contacts check terrain and mapped obstacles in steps of at most 20 cm, preserving the two-metre safety floor.
- All 60 simulator tests passed. In Chromium, verified hover, forward movement and the remote brake. Local only. Next step is deployment when requested.

## Street and metro detail

- Added fine asphalt grain and staggered paving with distance fading. Checked the Madhapur flight and street cameras in Chromium. Metro cars now have detailed cabins, doors, windows and roof equipment with smoother stops and reversals. Five metro checks passed.
- Redesigned cars, autos, trucks, buses, motorcycles and scooters. Added persistent traffic queues, lane alignment, pedestrian gait and outfit variation. Complex junctions can still stall and disconnected ways end routes.
- Verified street and aerial views in Madhapur. All 48 flight tests passed. Local changes ready for deployment when requested.

## Street-level exploration

- Added facade and roof detail, 1,544 supplemental roof outlines in western Hyderabad, and a street-level camera. Press G to enter or return, drag to look and use W/S to move along the road.
- Verified the Madhapur street view, panorama link coordinates and return to the flight position in Chromium. All 44 tests passed. Local only, ready for deployment when requested.

## Simulator website styling

- Matched the flight HUD and preflight dialog to DroneHire typography, dark surfaces, orange accents and square controls. The remote controller is unchanged.
- Verified the preflight and flight views in the local browser and ran 42 flight tests. No active work.

## Madhapur free flight

- Set training and lessons to launch at the verified Madhapur view after the default hillside obscured the scene. Embedded browser check, TypeScript and 42 flight tests passed.
- No active work.

## Hyderabad Flight Lab — completed

- Completed the mission engine for the training pad, Durgam Cheruvu bridge and HITEC City survey.
- Completed the procedural Hyderabad scene with skyline, bridge, lake, roads and obstacle bounds. Eight flight, mission and world tests pass.
- Integrated scenery, landmark labels, mission guidance, weather and simplified collision handling into the training page.
- Verified the local browser preview, production build, TypeScript and eight simulator tests.
- Next: deploy when ready and verify the hosted training page.

## Last completed
All audit bugs from Dronehire.md fixed across two rounds (commits `17525d4` and `0fcb2c4`):
- Payment copy unified to milestone model across STATS bar, Process step 3, FAQ #3
- Corporate & Events pricing tier added (4th card, ₹25,000+)
- Nav + footer "Fly with us" → "Pilot network"
- Service CTAs wired to `/book` (not WhatsApp)
- Hero pills converted to buttons dispatching `CustomEvent("dh:filter")`
- Services.tsx is now a client component with filter tabs that respond to that event
- WhyUs heading and body rewritten to "nightmares we prevent" angle
- WhatsApp float button z-index fixed (z-[99])
- AltitudeHud ceiling state: turns red at 400ft with DGCA tooltip
- Pricing grid updated to `md:grid-cols-2 lg:grid-cols-4`
- PlatformSection H3 casing lowercased
- Legal pages added: /privacy, /terms, /refund, /pilot-agreement

## Deployment
- Platform: Vercel (auto-deploys from `l3ad3r1/dronehire-new-website` master)
- Live: https://dronehire.vercel.app
- `next.config.ts`: minimal SSR config, no static export
- Last verified production commit `caa8f36`

## Google Sheets pilot database (done in code)
- `apps-script/Code.gs`: doGet(?type=pilots) returns active pilots; doPost routes
  quote/booking/pilot writes; pilot signups auto-append to Pilots tab; setup() seeds 3 pilots.
- `src/lib/pilots.ts`: fetchPilots() (GET sheet) + FALLBACK_PILOTS seed + haversineKm.
- `src/app/book/page.tsx`: pilots now fetched from sheet (fallback to seed), markers plotted
  dynamically, ranked by real distance from pinned location; Accept & Book POSTs to Bookings tab.
- `SETUP-SHEETS.md`: deploy steps + sheet schema.

## Google Sheets — DEPLOYED
- Apps Script web app redeployed; APPS_SCRIPT_URL updated in src/lib/config.ts to the
  new /exec URL (commit on master). GET ?type=pilots returns JSON (200).
- Remaining: run setup() in the Apps Script editor to seed the Pilots tab (currently []).

## Git author / Vercel deploys
- Global git author was agent@hermes-internal.com (invalid) → Vercel blocked deploys.
- Fixed with repo-local config: user.email=renjacob10000@gmail.com, user.name=l3ad3r1.
- Commit from this config onward deploys normally; the 5 blocked deployments are
  superseded once a valid commit lands.

## Booking + Quote forms (DONE)
- Booking: customer name + WhatsApp number captured (required, validated), written to Bookings tab.
- Quote (homepage Hero): name + WhatsApp number captured (required, validated), written to Quotes tab.
- Both forms restrict shoot dates to tomorrow onward.
- Booking ranks pilots by real distance; "Accept & Book" stamps pilot busyUntil.
- Removed duplicate airspace legend from booking panel (kept the map one).

## Quotes CRM pipeline (DONE)
- Quotes tab columns: createdAt, shootType, location, date, name, phone, stage, assignedTo.
- New quotes default stage = "Warm enquiry"; stage is a dropdown
  (Warm enquiry / Rate negotiation / Job accepted / Job rejected). assignedTo is free text.

## Apps Script notes
- Current /exec URL is in src/lib/config.ts. To update the script, ALWAYS use
  Deploy > Manage deployments > Edit (pencil) > New version — this keeps the URL stable.
  Using "New deployment" mints a new URL and forces a config.ts change.
- Pilot signups land as status "pending" (approve by setting "active" in the sheet).
- Geocoding uses areas + ", India" (Maps service authorized).

## Next steps
- None outstanding. Optional: stricter Indian phone validation (leading 6-9, +91 prefix).
