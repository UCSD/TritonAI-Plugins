# UCSD Maps, Walking/ADA Routes, Busyness, and Parking Notes

These tools call public APIs used by UCSD campus websites directly (separate authenticated campus
gateway MCPs are not used).

## Places and maps

- Resolve building names with `ucsd.search_map_buildings` and named places with
  `ucsd.search_map_pois`, using returned longitude/latitude rather than guessing. If a name is
  ambiguous, select the relevant result or ask the user (or reference the official public map at
  `https://campusmap.ucsd.edu/`).
- Discover exact category values with `ucsd.list_map_poi_classes` before filtering POI search or
  `ucsd.nearby_map_pois`. Nearby results are a bounded service-ordered sample, not guaranteed
  nearest-first.
- `ucsd.map_distance` returns direct geodesic (straight-line) distance in explicitly selected
  meters or feet—never present it as walking distance.
- `ucsd.map_walking_route` returns the service's modeled route, feet, walking minutes, and
  directions for `mode: "walking"` or `mode: "ada"`. Request `mode: "ada"` whenever the user asks
  for accessible/ADA routing; never infer an accessible route from distance alone. Preserve solver
  warnings, stop relocations, and network build date (this does not detect live closures or confirm
  field accessibility).

## Busyness and parking

- `ucsd.get_campus_busyness` (optional `location` filter such as `Geisel`) returns floor detail,
  percentages, estimated people, capacity, and open/unavailable flags. Its source measurement time
  is unknown: describe it as retrieved at the returned timestamp, never as proven real-time. Closed
  locations may retain estimates; unavailable locations have no usable occupancy reading. Do not
  infer parking occupancy from this feed.
- Anonymous live parking availability is not verified. Use the Transportation site linked by
  `ucsd.list_services` for dated surveys, permit guidance, and published parking information,
  labeling surveys clearly as historical.
