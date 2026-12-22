# Additional Boulder districts

The December 22, 2026 extract uses the same local metre frame as Main Campus.
The raw files are unnecessary for play or CI. To regenerate, install Pillow and
Shapely 2 in a separate Python environment. Supply OSM 0.6 map XML extracts
from [OpenStreetMap](https://api.openstreetmap.org/api/0.6/map) under the
following names in a local folder, with each bbox given west, south, east, north.

| File | bbox | SHA-256 |
|---|---|---|
| cinc.osm | -105.2780000,40.0159000,-105.2370000,40.0200000 | 9fed87dee99133ff11977f38e7bb996217d13deb49ca69fad453969f13f9a3a7 |
| east.osm | -105.2650000,39.9970000,-105.2460000,40.0130000 | e3fc02fb87014478ecf40e5d1ffa8570eb195d9ccb9f5142cd89c761828e9816 |
| hill.osm | -105.2780000,39.9970000,-105.2769000,40.0160000 | 2ebb67eca480d71995931cbc867d013357f4157e26dd4155993e5193b7e43876 |
| kitt.osm | -105.2780000,39.9910000,-105.2520000,39.9980000 | e7012f0a6cb817b51ffaa5b13c882f384fd75736a8c347cfdd3da392ccac326e |
| north.osm | -105.2650000,40.0129000,-105.2460000,40.0170000 | d78f7aee4eee0f0bc8e83e4f3786efc723e439446d4bc225ac50f7cbe1738a45 |
| research.osm | -105.2470000,39.9970000,-105.2320000,40.0160000 | e7cab82b7b7522c508b01548984b3fd1e2ac248ed7489fdde7df77ea97c189fd |
| south.osm | -105.2530000,39.9690000,-105.2230000,39.9980000 | a8fec08cf20cb9c7b82a4375b676b2fe3ddd7f9a7c219df127032cd4c42fe7df |
| west.osm | -105.2770000,39.9980000,-105.2640000,40.0160000 | 6bedff6e6843d3c5270b0eed7195775294080340e5cb5f507bc6ed63150990b1 |

Save this [3DEP export](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=-105.278,39.990,-105.237,40.020&bboxSR=4326&imageSR=4326&size=410,300&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image) as campus.tif in that folder.
Run `python3 scripts/districts.py /path/to/folder` at the repository root.
Live downloads can change. The committed JSON fixes the version used for play.

- Sites are closed outer rings with positive way IDs or negative relation IDs.
  A multipolygon may have several parts. The district field uses OSM area way IDs,
  −1 for the approximate north creek neighbourhood, 0 for surrounding context.
  It conveys location only. It cannot establish university ownership.
  Exclusions include small contextual structures, open roofs and duplicates of the core.
  Context is simplified by up to 0.6 m except where it carries entrance nodes.
- Mapped levels are retained separately from modeled floor counts. Heights, materials,
  roof pitches and openings are estimates. Engineering's office tower uses a separate
  central shaft over its low podium. Many structures have no entrance nodes.
- Streets include roads and paths beyond the original walking limits. The original
  clipped lines also remain in the core. Do not sum both lists for a distance estimate.
  Crossings cut through the simulated bank at mapped bridges. The creek width,
  path widths and landscaping are approximations. The ground uses a single surface
  for crossings, including tunnels and grade-separated paths.
- The 24 m grid holds decimetres relative to 1646.9 m at the Norlin origin. Its upper
  left sample is (−576, −1176). Main Campus retains its local grades and 3 m mesh.
  At the seams the mesh spacing switches independently in each axis to 9 m.

## What is represented on December 22, 2026

The walking limits span 3,225 by 2,840 metres including city blocks. The original 119 records, Folsom and Sewall remain. The additional dataset contains 3,097 footprint parts, including an elevated connector, several wings and 2,848 pieces of surrounding context. It replaces the former distant shells. Of the additional parts, 165 have names (159 distinct strings). CU’s [July 1 inventory](https://www.colorado.edu/space-optimization/media/150) lists 279 BUILDING rows across seven Boulder sites. They use different boundaries and counting units. Neither number establishes percentage coverage.

| Area | Change on foot | Evidence and limits |
| --- | --- | --- |
| Historic west | Old Main has two towers and walkable north and south stairs. Macky has a landing, two ramps and tracery. Varsity Bridge has a slimmer pier. | [Old Main](https://www.colorado.edu/coloradan/2023/07/10/old-main-renovation), [Macky access](https://www.colorado.edu/macky/faq) and [CU bridge photos](https://www.colorado.edu/news/formedia/scenic-photo-opportunities). Exact stair counts, work completion and slopes remain uncertain. |
| UMC, arts, housing and stadium | Existing exterior models and paths connect to the new walk. The route to Baker crosses the drive. Farrand stops at the west fence. | [Farrand renovation](https://www.colorado.edu/fm/farrand-renovation) and [December plan](https://www.colorado.edu/fm/media/2305), p. 1. The plan shows steps at the position of OSM shed 206682695, which the model omits. Work boundaries and temporary detours are approximate. |
| Engineering and southeast Main | The office tower rises above its podium. A pedestrian path passes below the enclosed ITLL connector. Closed wings share exterior approaches. Events Center, Fiske, Kittredge and Wolf Law are walkable. | [Engineering plan](https://civil.colorado.edu/~balajir/eng_map.pdf), [Fiske dome](https://www.colorado.edu/fiske/about), [Wolf Law](https://lawweb.colorado.edu/law/about/wolf/WolfLawBuilding.pdf) and [CHAP construction](https://www.colorado.edu/fm/chemistry-and-applied-mathematics-facility). Dome shell, connected passages and construction staging are estimated. |
| Grandview and north of Boulder Creek | City blocks continue west. The path network connects the Rec and stadium to Athens, Newton and Code Talker. | [19th Street link](https://www.colorado.edu/today/2020/12/01/new-bridge-links-main-campus-neighborhoods-north-boulder-creek) and [August opening](https://www.colorado.edu/today/2026/08/14/cu-boulder-celebrates-opening-code-talker-hall). Grandview is partly generic scenery within walking limits. Several homes and service buildings are unnamed. |
| East Campus and research | The creek crossing, labs, playing fields, Aerospace, SEEC and CINC are in the same scene. | [East bridge](https://www.colorado.edu/today/2019/01/10/2-new-campus-pedestrian-bridges-opening-use), [Aerospace fins](https://www.colorado.edu/aerospace/2019/08/19/aerospace-has-new-home-cu-boulder) and [SEEC west door](https://www.colorado.edu/instaar/about-instaar/visit-instaar). Glazing, office wings, smaller research sites and the northern boundary are incomplete. The [30th Street underpass](https://bouldercolorado.gov/projects/30th-and-colorado-underpass) is simplified to a single surface. |
| Williams Village | Darley’s enclosed links leave the ground open. Stearns, Onizuka, Weber, Village Center and neighboring blocks are connected. | [Onizuka Hall](https://www.colorado.edu/today/2025/09/18/williams-village-easts-new-namesake-has-long-legacy-cu-boulder) and December plan p. 3. The Stearns West to C4C trial covers 1,277 m. CU describes [a walk of slightly under a mile](https://www.colorado.edu/living/2020/01/14/buff-bus) with unspecified endpoints. This is only a rough comparison. |
| CU South | Outside this build. No proposed housing or open southern trails. | [Flood mitigation and closure](https://bouldercolorado.gov/projects/south-boulder-creek-flood-mitigation) and [CU access update](https://www.colorado.edu/cubouldersouth/frequently-asked-questions). |

| [Macky from the walk](macky-approach.jpg) | [Engineering passage](engineering-passage.jpg) | [Aerospace south entrance](aerospace.jpg) |
| --- | --- | --- |
| ![Macky](macky-approach.jpg) | ![Engineering](engineering-passage.jpg) | ![Aerospace](aerospace.jpg) |

### Building code search

`data/processed/boulder/codes.json` links 193 public identifiers in the July 2026 list to modeled names. These include direct name matches and reviewed equivalences such as WLAW for Wolf Law and MCKY for Macky Auditorium. The search prioritizes a complete code over initials and partial matches. The desktop WebKit check submits every code in lower case and compares the first result with the table. That checks software behavior. It cannot independently establish the identity or physical accuracy of a model.

| CU site | July BUILDING rows | Linked codes | Unlinked |
| --- | ---: | ---: | ---: |
| Main | 109 | 96 | 13 |
| Grandview | 20 | 4 | 16 |
| North of Boulder Creek | 63 | 46 | 17 |
| East | 67 | 35 | 32 |
| East north | 5 | 1 | 4 |
| Williams Village | 14 | 11 | 3 |
| South | 1 | 0 | 1 |

Unlinked codes include annexes, utilities, leased addresses and small structures. Some may have generic models. The July inventory predates Code Talker’s opening and later construction. The source PDF SHA-256 is `63838815fc8644cdddfdcafc2631917ca1a3a62d1b097a76318dfe20c0dfc860`.

### Footprint checks

To reproduce the comparison, install PyMuPDF and Shapely 2 in an isolated Python environment. Run `python3 scripts/compare-plan.py /path/to/december-map.pdf > offsets.csv`. The CSV has 259 candidate shapes including repeated areas. Empty distances mean there was no match under the rule below.

The reference is the [December 8 Facilities map](https://www.colorado.edu/fm/media/2305), pages 1–4, SHA-256 `a17be7cab5fc7fcb60676f1652de1070a7e871d331e65b0f02763e382bad12c9`. Bilinear interpolation of each geospatial viewport’s four corners places grey building shapes in the same metre frame. For shapes above 100 m², compare the union of model parts with over 10% of their area inside the reference. Overlap is intersection area divided by union area. Centroid separation is horizontal distance. This method misses separately drawn models such as the stadium and can group adjacent buildings. Page overlap, symbols, rounded corner coordinates, compound outlines and differing roof and wall edges limit precision. The figures below are diagnostics, with metre-scale uncertainty.

| Place | Center offset (m) | Overlap | Interpretation |
| --- | ---: | ---: | --- |
| Norlin Library | 0.8 | 0.97 | Existing footprint |
| Old Main | 0.8 | 0.88 | Existing footprint |
| Macky | 1.2 | 0.87 | Existing footprint |
| Farrand | 0.4 | 0.92 | Building only |
| Wolf Law | 1.2 | 0.91 | Mapped outline |
| Aerospace | 0.4 | 0.86 | Mapped outline |
| Stearns West | 1.9 | 0.76 | Adjacent parts |
| Onizuka | 2.7 | 0.76 | Mapped outline |
| SEEC | 8.4 | 0.76 | Unresolved disagreement on the compound outline |
| CHAP | 47.4 → 0.4 | 0.11 → 0.88 | Replaced the staging envelope with an estimated structure |
| Code Talker | 6.1 → 1.0 | 0.62 → 0.86 | Adjusted the south face |
| Darley North | 6.2 → 1.4 | 0.43 → 0.66 | Shifted the towers and separated the raised links |
| Darley South | 5.4 → 0.4 | 0.46 → 0.86 | Same adjustment |

The four adjusted entries were fitted to this plan. Their residuals are in-sample. The [Macky entrance waypoint](https://www.colorado.edu/macky/your-visit/directions) projects onto the modeled landing, 4.0 m from the mapped threshold. These may describe different points. Only 29 additional named parts have mapped entrance tags. A further 18 have a footpath endpoint within 1.5 m of a facade vertex. Those are marked as estimates. Remaining targets use edges or selected approaches, sometimes shared by connected wings. Window patterns, roofs, landscaping and heights are reconstructions. Recognition by students and alignment of individual doors still need field checks.
