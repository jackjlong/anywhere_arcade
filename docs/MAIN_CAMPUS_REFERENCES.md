# Main Campus photo-reference brief

Reconstruction notes for CU Boulder Main Campus. Photographs are **references, not textures**. Do not project, bake, or tile these images onto walls, roofs, or signs.

Sources are Wikimedia Commons and official CU pages. Campus materials follow the Tuscan Vernacular palette described by the [Campus Architect](https://www.colorado.edu/fm/campus-architect) and the [Klauder years](https://www.colorado.edu/masterplan/history/klauder-years-1918-1939): Lyons sandstone, Indiana limestone trim, clay barrel tile, black metal. Several later buildings keep that palette while changing massing. Engineering, Fiske, and the Events Center are concrete-first exceptions.

Priority order: Koelbel/Leeds, UMC, Folsom, Engineering, Dal Ward, Champions, Kittredge, Fiske, Wolf Law, Events Center, then other Main Campus halls.

This brief was rechecked on December 24, 2026 against `feat/m1-preview`. Every dedicated builder is now live. `src/campus.ts` calls `koelbel.ts`, `umc.ts`, `folsom.ts`, `engineering.ts`, `dalWard.ts` (Dal Ward and Champions), `kittredge.ts`, `fiske.ts`, `wolfLaw.ts`, `eventsCenter.ts`, `arts.ts`, `north.ts` and `south.ts`. `src/worlds/boulder/main-campus/core/buildings.ts` calls `southern.ts` and `halls.ts`. Live does not mean matched: the [status table](#builder-status) says which buildings were measured from photographs.

---

## How to use these photos

- Match massing, roof silhouette, entry sequence, and adjacent lawns first.
- Treat window counts, stair counts, and small trim as estimates unless a photo shows them clearly.
- Prefer post-2016 athletics photos for Folsom, Dal Ward, and Champions. Prefer 2021+ photos for Rustandy.
- Commons captions can be wrong. Confirm the building in the frame before using a file as a facade.
- Do not copy sponsor boards, team artwork, or poster graphics into the model. Silhouettes of boards and frames are enough.

### Caption traps

| File | Why it is unsafe as a facade |
| --- | --- |
| [University Memorial Center (UMC) (20037580354).jpg](https://commons.wikimedia.org/wiki/File:University_Memorial_Center_(UMC)_(20037580354).jpg) | CU caption is flowers “in front of the UMC.” The building behind the flowers is a Klauder hall with an arched colonnade, chimneys, and a tile roof. |
| [Engineering Center CU Boulder (55029487863).jpg](https://commons.wikimedia.org/wiki/File:Engineering_Center_CU_Boulder_(55029487863).jpg) | The frame is the Engineering Office Tower. Flickr metadata titles it “Brutalist Library Tower Exterior.” Use the visible concrete shaft, sandstone stair bay, and glass lobby, not the Flickr title. |
| [Kittredge Central Hall, CU Boulder (55029646520).jpg](https://commons.wikimedia.org/wiki/File:Kittredge_Central_Hall,_CU_Boulder_(55029646520).jpg) | The frame is Kittredge Central sandstone, tile, terrace stairs, and a glazed skybridge. Flickr metadata titles it “Brick Academic Building With Skybridge.” |
| [Folsom Field, North side.JPG](https://commons.wikimedia.org/wiki/File:Folsom_Field,_North_side.JPG) | The frame is the stadium's south gate, lit by the midday sun, with the same arch as Gate 4. It is not Dal Ward's street face. |
| [Folsom Field Facade 2006.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_Facade_2006.jpg) | The frame is the east side, under the club, not the west. |
| [Cockerell Hall, West side.JPG](https://commons.wikimedia.org/wiki/File:Cockerell_Hall,_West_side.JPG) | Commons description text names Brackett Hall. Confirm the west Cockerell elevation in the frame before using it. |
| [CU Events Center (20231008144937).jpg](https://commons.wikimedia.org/wiki/File:CU_Events_Center_(20231008144937).jpg) and the other 2023 Colohisto files | Search snippets can treat these as exteriors. The frames are volleyball interiors: gold seats, exposed roof steel, center scoreboard. |

---

## 1. Koelbel Building / Leeds and the Rustandy Building

**Place.** Koelbel, 995 Regent Drive, OSM `136249436`. Rustandy, OSM `1000962570`, sits immediately north and ties Leeds to Engineering. Official pages: [Koelbel and Rustandy](https://www.colorado.edu/business/business-at-leeds/2025/koelbel-and-rustandy-buildings), [2007 dedication](https://www.colorado.edu/today/2007/10/14/cu-boulder-leeds-school-business-dedicates-expanded-renovated-koelbel-building-oct-19-gov), [Business Field scenic](https://www.colorado.edu/news/formedia/scenic-photo-opportunities), [Rustandy expansion](https://www.colorado.edu/business/about/business-engineering-expansion), [Coloradan Rustandy photo](https://www.colorado.edu/coloradan/2021/01/26/photo-week-rustandy-building).

**Official facts.** Original Koelbel opened 1970. The 2007 expansion added about 65,000 sq ft to the 100,000 sq ft original; CU describes a four-story expansion and four occupied floors above a lower level. Rustandy opened 2021 as a joint Leeds–Engineering hub.

**Commons and CU photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| South / lawn, 2015 | [Koelbel Building - Leeds School of Business.jpeg](https://commons.wikimedia.org/wiki/File:Koelbel_Building_-_Leeds_School_of_Business.jpeg) | Mixed rose-buff sandstone; red tile hips and gables; octagonal drum with ribbed tile dome; louvered cupola; arched side entry; long east wing with a lower roof and punched windows. |
| Formal south entry, 2025 | [Koelbel Building - 20250626112734.jpg](https://commons.wikimedia.org/wiki/File:Koelbel_Building_-_20250626112734.jpg) | Twin sandstone gables; curved limestone balcony lettered KOELBEL; four round columns; stair with black rails; arched window over the balcony; dome behind the entry; tall divided lights with limestone surrounds. Each gable carries three upper lights. |
| Oblique south, 2025 | [Koelbel Building (55029564399).jpg](https://commons.wikimedia.org/wiki/File:Koelbel_Building_(55029564399).jpg) | Same entry from the side; three window floors on the pavilion; first-floor lights taller than the upper floors; dome and cupola; curved balcony; west wing windows shorter than the pavilion lights. |
| Dome and cupola close | [Koelbel Building (55029643690).jpg](https://commons.wikimedia.org/wiki/File:Koelbel_Building_(55029643690).jpg) | Octagonal drum, ribbed dome, louvered cupola, gabled wings, limestone belt at the upper floor, terrace rail on the annex. |
| West entry, 2013 | [Leeds School of Business, West side.JPG](https://commons.wikimedia.org/wiki/File:Leeds_School_of_Business,_West_side.JPG) | Heavy concrete canopy on square columns; dark glass doors; tile eave; small punched windows; Leeds plaque on the canopy fascia. |
| Annex / lower court | [Leeds School of Business annex.JPG](https://commons.wikimedia.org/wiki/File:Leeds_School_of_Business_annex.JPG) | Arched limestone portal; terrace with metal rail; dome and cupola; mixed sandstone; lower court windows. |
| Koelbel Field / east lawn | [Koelbel Field, Leeds School of Business, September 2014.JPG](https://commons.wikimedia.org/wiki/File:Koelbel_Field,_Leeds_School_of_Business,_September_2014.JPG) | Dome and cupola above the east wing; long low wing toward Engineering; Flatirons beyond. |
| Aerial context | [CU Leeds page image](https://www.colorado.edu/business/sites/default/files/2025-10/Rustandy_Aerials8GA.JPG) | Koelbel’s red roofs and dome; lighter Rustandy block with large glass; Engineering’s concrete towers and tile sheds; Business Field / lawn south of Koelbel. |
| Rustandy west glass, 2021 | [Coloradan photo of the week](https://www.colorado.edu/coloradan/sites/default/files/article-thumbnail/pw-rustandy.jpg) | Tall limestone-framed glass curtain; RUSTANDY lettering; sandstone cheeks; punched side windows; Koelbel tile roof and concrete canopy behind. Commons has no dedicated Rustandy file. |

**What to rebuild**

- Koelbel is a multi-wing sandstone hall, with varied hips, gables, the dome, and the cupola.
- Formal entry is a curved limestone balcony on round columns, stairs, and an arched window, not a flat door in a blank wall.
- West entries sit under a deep concrete canopy.
- Rustandy is a separate, lighter, more glazed connector. Do not clone Koelbel’s dome or tile hip onto it.

**Measured from photographs.** `src/koelbel.ts` is laid out from a camera solve, not by eye. Corners were picked by hand in nine photographs (the seven above, a dusk view from the south and the aerial). A least-squares fit then found where each photographer stood and the position of every corner, with the surveyed south front setting the scale. The picks agree to about 7 pixels. As a check, the fit was not told several surveyed walls and recovered them to within 0.1 to 0.4 m.

Heights below are metres from the limestone course under the third floor. The ground floor is at -8.7.

| Part | Measured |
| --- | --- |
| Main eaves / roof peaks | 4.1 / 8.8 |
| Entry landing to main eaves | 12.8 |
| Side terraces, one storey | top at -4.0 |
| Dome | 18 at the top, centred over the entry |
| Louvred lanterns | 12.3 at the peak |
| 1970 wing eaves, west / east | -0.1 / -0.9 |
| Rustandy tower | about 9.6, uncertain by 1 m |

The inspection build can render from any solved camera with `campusCamera({ x, y, z, yaw, pitch, fov })`. Yaw and pitch are radians and `y` is world height. The tables list the horizontal field of view of the photograph. `campusCamera` takes the vertical one: `2 * atan(tan(horizontal / 2) / aspect)`, in degrees.

| Photograph | x | y | z | yaw | pitch | fov |
| --- | --- | --- | --- | --- | --- | --- |
| Formal south entry, 2025 | 626.19 | -8.70 | 411.58 | -0.110 | 0.212 | 61.9 |
| Oblique south, 2025 | 597.08 | -8.19 | 429.82 | -0.461 | 0.100 | 36.5 |
| Dome and cupola close | 579.91 | -5.93 | 407.80 | -0.801 | 0.097 | 37.8 |
| West lawn, 2015 | 546.00 | -5.26 | 312.92 | -1.933 | 0.136 | 38.4 |
| Arched north-west entry | 578.38 | -7.13 | 332.64 | -2.130 | 0.176 | 44.2 |
| Leeds aerial | 1019.40 | 148.58 | 392.16 | 1.193 | -0.352 | 46.8 |

**Remaining differences.** Rustandy's height and the depth of its west face come from one cropped photograph. The lower court west of the arched entry is not modelled. Planting, benches, signs and the lamp posts in the photographs are not matched one for one. The two window tints and the stone colour were matched to the photographs by average colour, not calibrated.

**Missing elevations.** Commons has no Rustandy street set. Use the CU aerial and the Coloradan west-glass photo. Koelbel north toward Rustandy is only partly visible in the aerial.

---

## 2. University Memorial Center

**Place.** 1669 Euclid Avenue, Broadway and Euclid. Official: [UMC home](https://www.colorado.edu/umc/), [visit](https://www.colorado.edu/umc/visit), [about](https://www.colorado.edu/umc/about), [map](https://www.colorado.edu/umc/map). Dalton Trumbo Fountain Court is the north gathering lawn: [Trumbo Court](https://www.colorado.edu/resources/dalton-trumbo-fountain-court), [scenic page](https://www.colorado.edu/news/formedia/scenic-photo-opportunities). South Terrace is the Euclid outdoor room: [venue sheet](https://www.colorado.edu/eventsplanning/sites/default/files/2024-09/EP%26C%20Venue%20Fact%20Sheet.pdf).

**Commons photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| West elevation, 2011 | [CU Boulder UMC, western side.JPG](https://commons.wikimedia.org/wiki/File:CU_Boulder_UMC,_western_side.JPG) | Sandstone wings; projecting limestone bay with three tall divided lights and a black-rail balcony; tile roofs at several heights; two chimney/dovecote stacks with shield plaques; louvered upper band; basement openings at the drive. |
| Do not use as facade | [University Memorial Center (UMC) (20037580354).jpg](https://commons.wikimedia.org/wiki/File:University_Memorial_Center_(UMC)_(20037580354).jpg) | Flowers in front of a Klauder hall, not the UMC west or south front. |

**Non-Commons lead.** A southwest terrace view sits at [SKYDB 894-922-228](https://www.skydb.net/file/894922228/university-memorial-center-boulder/): round limestone columns, dark glass, metal screens, tile roof, UMC CENTER lettering, a run of arched openings along the terrace, and dovecote stacks. Use it only as a secondary check. It is not a Commons elevation.

**What to rebuild**

- Five-story student-union block with sandstone, limestone trim, and clay tile, not a generic dorm.
- West front is the limestone bay, balcony, and chimney stacks.
- South side faces Euclid and the terrace; north side faces Trumbo Court.
- Keep the OSM footprint. Roof hips, chimneys, and the west bay are photo features on that ring.

**Measured from photographs.** `src/umc.ts` is laid out from a camera solve of the west Commons photo, two southwest terrace photos, a 2012 north entrance photo and the Commons aerial. Plan positions stay on OSM way `46217915`. Heights are world heights, anchored to the surveyed ground at the west podium.

**Survey record.** The footprint is [way 46217915](https://api.openstreetmap.org/api/0.6/way/46217915/full), version 27 of September 13, 2025, retrieved December 16, 2026. Its mapped entrances are nodes 2136688319 and 2136688323 (main), 2703445615, 2703445617, 8260725321 and 8260725322. The fountain is node 2261042701. Bicycle racks are nodes 2144234616, 2142857678, 2703445643 and 2138298842. [USGS 3DEP](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/getSamples) bare-earth samples (raster 72608, 1 m, bilinear, NAVD88) put the ground around the walls at 1648.5 to 1653.2 m and the Norlin lawn origin at 1647.321 m. The game's 15.6 m ground grid uses 1646.90 m for that origin, so do not mix the two sets of heights.

The inspection build can render from any solved camera with `campusCamera({ x, y, z, yaw, pitch, fov })`.

| Photograph | x | y | z | yaw | pitch | fov |
| --- | --- | --- | --- | --- | --- | --- |
| West elevation, 2011 | -139.71 | 8.71 | 212.74 | -1.754 | 0.140 | 53.5 |
| Southwest terrace | -109.25 | 9.66 | 287.01 | -0.465 | 0.095 | 57.1 |
| South terrace arcade | -89.38 | 8.01 | 281.45 | -0.538 | 0.193 | 67.6 |
| North entrance, 2012 | -86.46 | 3.95 | 132.67 | 3.149 | 0.153 | 44.9 |

**Remaining differences.** The west bay limestone is still lighter than the 2011 photograph. North doors read darker than the glass in the 2012 view. The south terrace stairs, lamp posts, plant beds and fountain-court furniture are not matched one for one. Neighboring halls on the west drive still use the shared facade system.

**Missing elevations.** Commons still has no usable UMC south/Euclid or north/Trumbo facade. Historic south-side views sit in the [Carnegie Library Paddock set](https://localhistory.boulderlibrary.org/islandora/object/islandora%3A19241) and are not current reconstruction photos. Official CU pages describe the terrace and fountain court without a clean elevation.

---

## 3. Folsom Field

**Place.** 2095 University Ave. Horseshoe opens north toward Dal Ward. Official: [Folsom Field & Stadium](https://calendar.colorado.edu/folsom_field_stadium), [athletics LEED note](https://www.colorado.edu/today/2017/12/12/3-athletics-facilities-score-leed-platinum-green-building-excellence), [Ralphie statue](https://www.colorado.edu/news/formedia/scenic-photo-opportunities). Commons: [Category:Folsom Field](https://commons.wikimedia.org/wiki/Category:Folsom_Field).

**Commons photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| South exterior | [Folsom Field at University of Colorado Boulder from south.jpeg](https://commons.wikimedia.org/wiki/File:Folsom_Field_at_University_of_Colorado_Boulder_from_south.jpeg) | Curved brick-and-sandstone wall; pale concrete piers; tall narrow windows; arched gates; Daktronics board on black posts reading COLORADO BUFFALOES / FOLSOM FIELD; Champions Center glass and sandstone at the right. |
| Scoreboard close | [Colorado Buffaloes Folsom Field Signage (55029303881).jpg](https://commons.wikimedia.org/wiki/File:Colorado_Buffaloes_Folsom_Field_Signage_(55029303881).jpg) | Curved metal fascia; CU buffalo; FOLSOM FIELD; brick wall, concrete piers, arched gate, iron fence. |
| East facade, 2006 | [Folsom Field Facade 2006.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_Facade_2006.jpg) | Pre-Champions east side under the club: brick panels, stone piers, tile gables, exposed steel under the club, arched limestone entry. Useful for the masonry rhythm; later work changed the north and east ends. |
| South gate | [Folsom Field, North side.JPG](https://commons.wikimedia.org/wiki/File:Folsom_Field,_North_side.JPG) | Brick and sandstone; tall gold panel with two dark slots; FOLSOM FIELD sign; arched tunnel; tile roof at the left; light masts. |
| North end zone interior | [Folsom Field North Endzone.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_North_Endzone.jpg) | Dal Ward brick block with twin gables and video board; Champions Center sandstone with vertical windows and tile roofs on the right; open north end. |
| East stands and club | [Folsom Field vs. Washington State.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_vs._Washington_State.jpg) | Continuous glass club band; UNIVERSITY OF COLORADO lettering; light towers; Champions Center at the northeast. |
| East club and Champions | [Folsom Field Champions Center.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_Champions_Center.jpg) | Same east glass; Champions sandstone, vertical lights, tile gables, small roof tower. |

**What to rebuild**

- Horseshoe open to the north; south scoreboard on posts above the curved street wall.
- Street wall is brick and sandstone with concrete piers, arched gates, and a black fence.
- East side carries the glass club level. North end is Dal Ward plus the later club seats, not a closed bowl.
- Keep sponsor boards and team artwork out of the model; the silhouette of the Daktronics frame is enough.

**Live model.** `src/folsom.ts` was rebuilt from solved photographs. The turf lies 11.4 m below the south plaza. `gradeFolsom` lowers the ground inside the bowl for both the drawn terrain and the walker. The file also builds the smooth horseshoe of rows, the brick street wall with its gates, the south board, the east club, and the two seat blocks at the north end.

**The north seats** come from the 2016 end-zone and west-stand photographs, solved together from painted field lines and surveyed corners. Heights agree to about 0.7 m. Dal Ward has dark chairs between two suites of pale tiers, and its top row meets the foot of the lower windows. The Champions terrace has twelve rows, counted, and climbs to the lowest openings. The older silver bleacher in 2007 photographs is gone. Cream and grey bench colors were sampled from the 2007 stand photograph.

**Remaining differences.** Both video boards are blank. The Dal Ward seats climb less than the real ones, because the building sits about 2 m low against the field (see section 5). The east stand's walkway lies about 4 m below the Champions terrace, where the photograph shows them nearly level. The fence stands 1.7 m outside the walking boundary. The stadium interior is closed to the walker.

**Missing elevations.** A current west street elevation is thin on Commons.
---

## 4. Engineering Center

**Place.** 1111 Engineering Drive. Wings, North and South towers, Office Tower (ECOT, OSM `205668780`), ITLL, Gallogly DLC, and the enclosed connector. Official: [ECOT renewal](https://www.colorado.edu/today/2017/10/12/engineering-tower-renewal-aimed-improved-work-spaces-hvac-upgrades) (opened 1966; 11 floors; upper three mechanical), [Engineering floor plan](https://www.colorado.edu/even/sites/default/files/attached-files/engineering_center_evenmap.pdf), [July 2026 building list](https://www.colorado.edu/space-optimization/media/150), [DLC dedication](https://www.colorado.edu/today/2002/10/06/innovative-new-engineering-facility-be-dedicated-cu-boulder-oct-18). Commons: [Category:Engineering Office Tower](https://commons.wikimedia.org/wiki/Category:Engineering_Office_Tower) (still five files).

**Commons and CU photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| Lawn view of towers | [Engineering 3 (23928917608).jpg](https://commons.wikimedia.org/wiki/File:Engineering_3_(23928917608).jpg) and [CU Today thumbnail](https://www.colorado.edu/today/sites/default/files/article-thumbnail/engineering_3.jpg) | Board-formed concrete towers; sandstone base; steep monopitch tile roofs; punched windows; stepped mountain silhouette. |
| West side, 2013 | [Engineering Center, West side.JPG](https://commons.wikimedia.org/wiki/File:Engineering_Center,_West_side.JPG) | Concrete slabs; sandstone panels; tile sheds; louvered tower crown; deep window reveals; concrete wing with a regular punched grid; colonnade at the right. |
| Tower close, 2025 | [Engineering Center CU Boulder (55029487863).jpg](https://commons.wikimedia.org/wiki/File:Engineering_Center_CU_Boulder_(55029487863).jpg) | Tall concrete shaft; sandstone stair/window bay; narrow vertical crown lights; glass entry at the base; adjacent concrete wing. Ignore the Flickr “library tower” title. |
| From the Events Center, 2010 | [Engineeringcenterjpeg-2.jpg](https://commons.wikimedia.org/wiki/File:Engineeringcenterjpeg-2.jpg) | Cluster of tile sheds around the office tower; concrete masses; mountain backdrop. |
| ECOT plaza, 2006 | [University of Colorado Engineering Center 2006.jpg](https://commons.wikimedia.org/wiki/File:University_of_Colorado_Engineering_Center_2006.jpg) | Concrete shaft; sandstone stair bay; glass lobby under the overhang; tile roofs. |
| Aerial | [Leeds aerial](https://www.colorado.edu/business/sites/default/files/2025-10/Rustandy_Aerials8GA.JPG) | Cluster of tile sheds around the office tower; ITLL/DLC to the east; connector over the walk. |

**What to rebuild**

- This is the 1960s concrete-and-sandstone complex, not a Klauder sandstone hall and not a glass office curtain wall.
- ECOT is the tall shaft. CU counts 11 floors. OSM `levels=2` on the office-tower ring is the podium tag, not the shaft height.
- Roofs are monopitch tile, high toward the towers.
- Keep the ITLL connector above the Regent path.

**Live model.** `src/engineering.ts` was rebuilt from camera solves of five photographs: the CU aerial, the lawn, the Events Center, the west side and the west plaza. The surveyed office tower corners land within about 0.3 m in all five. `src/engineeringCourt.ts` digs out the sunken west court and adds its stairs, walls, railings and seat wall. The court can be walked, and its rings stop the walker at the walls.

**Remaining differences.** The 1965 group stands one metre high so its lower windows clear the smoothed ground. The east court really sits 1.5 to 5 m lower than the survey grid allows. The west plaza also sits higher than the real one. A tree partly covers the west view.

**Missing elevations.** Commons coverage is strongest on the towers and west wings. ITLL, Gallogly DLC, and the enclosed connector still lack a clear street set. Official CU pages describe the DLC observatory dome without a Commons facade.

---

## 5. Dal Ward Athletic Center

**Place.** 2100 Stadium Drive, north end of Folsom. OSM `way/46371963`. Official: [Dal Ward Athletic Center](https://calendar.colorado.edu/dal_ward_athletic_center), [2016 upgrades](https://www.colorado.edu/today/2017/12/12/3-athletics-facilities-score-leed-platinum-green-building-excellence). Commons has no dedicated Dal Ward category; use the Folsom north photos. A 2020 north-side library photo exists at [Carnegie Library](https://islandora.marmot.org/boulder%3A135091) and is not a Commons elevation.

**Photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| From the field | [Folsom Field North Endzone.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_North_Endzone.jpg) | Brick north building; twin gables; center video board; seating bowl in front after the Touchdown Club work. |
| 2008 caption context | [Folsom Field (2334641537)](https://commons.wikimedia.org/wiki/File:Folsom_Field,_University_of_Colorado,_Boulder,_Colorado_(2334641537).jpg) | Commons text places the athletic administration center at the north end. Use newer photos for the facade. |

**What to rebuild**

- Low sandstone athletic block closing the north horseshoe. The gold FOLSOM FIELD panel and arch belong to the stadium's south gate.
- Field side now includes club seats; do not restore the old open north bleachers as the current condition.

**Live model.** `src/dalWard.ts` was rebuilt from the 2016 end-zone photograph for the field side and from Aerial8 for the street side. It has the twin gables, chimneys, video board, both window storeys and the bridge to Champions Center.

**Remaining differences.** Against the painted field the building sits about 2 m low, give or take 0.9 m. Moving it also moves its doors, its bridge and the ground around it. The board is blank and the gable roundels are plain. The windows of the east and west walls are guesses.

**Missing elevations.** No dedicated Commons Dal Ward category. The street side is known only from Aerial8.
---

## 6. Champions Center

**Place.** 2150 Stadium Drive, northeast of Folsom, beside Dal Ward. OSM `way/377378269`. Official: [Champions Center](https://calendar.colorado.edu/champion_center), [five-story opening note](https://www.colorado.edu/today/2015/08/18/sports-medicine-and-performance-center-benefit-world-class-athletes-weekend-warriors), [LEED Platinum](https://www.colorado.edu/today/2017/12/12/3-athletics-facilities-score-leed-platinum-green-building-excellence). Commons: [Category:Champions Center (University of Colorado)](https://commons.wikimedia.org/wiki/Category:Champions_Center_(University_of_Colorado)) (still five files, mostly field and club views).

**Photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| From the field | [Folsom Field Champions Center.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_Champions_Center.jpg) | Multi-story sandstone; tall vertical windows; tile gables; small roof tower; lighter stone base at the bowl. |
| East / club context | [Folsom Field vs. Washington State.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_vs._Washington_State.jpg) | Champions mass behind the east stands; sandstone and tile against the glass club. |
| CU exterior | [entry_view_1.jpg](https://www.colorado.edu/today/sites/default/files/article-thumbnail/entry_view_1.jpg) | Five-story sandstone wings; square tower with limestone crown and narrow lights; arched ground-floor openings; regular punched windows. |
| South street glimpse | [Folsom from south](https://commons.wikimedia.org/wiki/File:Folsom_Field_at_University_of_Colorado_Boulder_from_south.jpeg) | Glass and sandstone Champions corner east of the scoreboard. |
| North end context | [Folsom Field North Endzone.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_North_Endzone.jpg) | Champions sandstone and tile roofs on the right of Dal Ward. |

**What to rebuild**

- Five-story sandstone athletics hall with a taller corner/center tower, limestone crown, tile gables, and arched ground floor.
- Field side faces Folsom; street side faces Stadium Drive / the plaza.

**Live model.** `src/dalWard.ts` also builds Champions. The field side follows the 2016 west-stand photograph and the street side follows Aerial8. The two share the gables and the corner tower, which pins the heights. Floors repeat every 4.45 m.

**Remaining differences.** The stone is more orange than in the photographs. The photograph shows eight evenly spaced balcony openings before the corner. The model squeezes the last four. The street has grass where the aerial shows paving and steps, and the survey ground there is 2 to 3 m lower than the aerial suggests, so the pale base runs further down. The south side, the east base and the far half of the east wing are guesses.

**Missing elevations.** Commons Champions files are mostly field and club views. A full Stadium Drive street elevation is still missing; the CU Today entry photo is the best street-side official view.

---

## 7. Kittredge

**Place.** Southeast Main, Kittredge Loop. West Hall OSM `46938908`; Central OSM `-12097289`; Andrews `46938896`; Buckingham `46938897`; Smith `216535335`; Arnett `-11964909`. Official: [Kittredge West](https://www.colorado.edu/living/housing/undergraduate-housing/explore-housing/kittredge-west-hall), [Kittredge Central](https://www.colorado.edu/living/housing/undergraduate-housing/explore-housing/kittredge-central-hall), [2012–13 projects](https://www.colorado.edu/fm/cone-zone/past-construction-projects). Commons: [Kittredge West Hall](https://commons.wikimedia.org/wiki/Category:Kittredge_West_Hall) (still one file).

**Photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| West wing intersection | [Kittredge West, intersection of two wings (39195833582).jpg](https://commons.wikimedia.org/wiki/File:Kittredge_West,_intersection_of_two_wings_(39195833582).jpg) | Sandstone wings; two-story glass curtain links cantilevered over a recessed ground floor; tile roofs with white fascia; courtyard paving. |
| Central hall | [Kittredge Central Hall, CU Boulder (55029646520).jpg](https://commons.wikimedia.org/wiki/File:Kittredge_Central_Hall,_CU_Boulder_(55029646520).jpg) | Three-to-four-story sandstone; tile roof; glazed skybridge; terrace stairs; punched windows with light panels. Ignore the Flickr “brick academic” title. |
| Buckingham, 2023 | [Buckingham Hall - University of Colorado Boulder Campus - Student Housing.jpg](https://commons.wikimedia.org/wiki/File:Buckingham_Hall_-_University_of_Colorado_Boulder_Campus_-_Student_Housing.jpg) | Long sandstone residence; punched windows; clay tile roofs; Flatirons beyond. |
| Lake context | [Ducks at Kittredge lake.jpg](https://commons.wikimedia.org/wiki/File:Ducks_at_Kittredge_lake.jpg) | Water and planting; use only for setting. |

**What to rebuild**

- Kittredge West (1982, renovated 2013): sandstone wings joined by two-story glass links over a recessed ground floor, tile roofs.
- Kittredge Central: taller sandstone hall, skybridge, terrace stairs.
- Buckingham's roof is clay tile, not metal. Andrews, Smith, and Arnett still need their own elevations.

**Live model.** `src/kittredge.ts` was rebuilt for all six halls. Central's terrace, stair, skybridge and tower are measured. West has open passages under its two glazed links. Heights for the residence halls come from Buckingham, 6.05 m to the gutter and 10.4 m to the upper gutter.

**Remaining differences.** The West view is fitted by eye. Trees and a hall partly block the Buckingham comparison. Faces with no photograph repeat the same rhythm.

**Missing elevations.** Commons has one Kittredge West file, one Central file, and one Buckingham file. Andrews, Smith, Arnett, and the remaining West courtyards still lack dedicated Commons elevations.

---

## 8. Fiske Planetarium

**Place.** 2414 Regent Drive, OSM `46938901`, beside Sommers-Bausch Observatory. Official: [About](https://www.colorado.edu/fiske/about) (1975; 65-foot dome; 200 seats), [home](https://www.colorado.edu/fiske/). Commons: [Category:Fiske Planetarium](https://commons.wikimedia.org/wiki/Category:Fiske_Planetarium) (still three files).

**Photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| Entrance, 2022 | [Fiske Planetarium (2022).jpg](https://commons.wikimedia.org/wiki/File:Fiske_Planetarium_(2022).jpg) | Cylindrical board-formed concrete drum; silver geodesic dome; stacked stone cheek walls; glass doors; low concrete canopy; lawn and walk. |
| Entrance at dusk | [Fiske Planetarium Entrance At Dusk (55029494498).jpg](https://commons.wikimedia.org/wiki/File:Fiske_Planetarium_Entrance_At_Dusk_(55029494498).jpg) | Same drum and dome; concrete walls; stacked stone base; poster cases; recessed glass entry. |
| CU home image | [Fiske 01032023.jpg](https://www.colorado.edu/fiske/sites/default/files/2026-12/Fiske%2001032023.jpg) | Winter view of the dome, drum, stone cheeks, and entry plaza. |

**What to rebuild**

- Low cylindrical concrete drum, not a sandstone academic hall and not a rectangular OSM extrusion.
- Faceted silver dome sized to the 65-foot interior dome.
- Stone is a veneer at the entry cheeks and base, with glass doors under a concrete canopy.

**Live model.** `src/fiske.ts` was rebuilt from the 2022 and dusk entrance photographs, fitted to the outline: drum, shallow silver dome, battered stone cheek, poster wall and the low wing with its ribbon window.

**Remaining differences.** The uphill sides are plain guesses. The drawn door sits about 0.6 m from the mapped entrance.

**Missing elevations.** Commons covers the west entrance well. Rear, east, and observatory-side elevations are missing. A 1974 construction photo is historical only.

---

## 9. Wolf Law Building

**Place.** 2450 Kittredge Loop Drive, OSM `-12098405`. Official: [Wolf Law Building](https://www.colorado.edu/law/about/wolf-law-building), [building PDF](https://lawweb.colorado.edu/law/about/wolf/WolfLawBuilding.pdf) (2006; sandstone; tile; limestone; dovecote chimneys; long narrow windows; entry courtyard). Commons: [Category:University of Colorado Law School](https://commons.wikimedia.org/wiki/Category:University_of_Colorado_Law_School), [Wise Law Library](https://commons.wikimedia.org/wiki/Category:William_A._Wise_Law_Library,_Colorado_Law,_University_of_Colorado).

**Photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| Southwest courtyard | [Wolf Law building at University of Colorado at Boulder from the southwest.JPG](https://commons.wikimedia.org/wiki/File:Wolf_Law_building_at_University_of_Colorado_at_Boulder_from_the_southwest.JPG) | Courtyard wings; sandstone; tile roofs; tall narrow lights; limestone trim; dovecote chimney; low stone wall and lawn. |
| Stepped rear / side | [Colorado Law - Wolf Law Building (52707709011).jpg](https://commons.wikimedia.org/wiki/File:Colorado_Law_-_University_of_Colorado_Boulder_-_Wolf_Law_Building_(52707709011).jpg) | Stacked sandstone masses; tile roofs; punched windows; stone retaining wall. |
| Entry close, 2023 | [Wolf Law Building - CU Boulder Law School](https://commons.wikimedia.org/wiki/File:Wolf_Law_Building_-_CU_Boulder_Law_School_-_University_of_Colorado.jpg) | Sandstone piers; limestone surround; arched niche; WOLF LAW BUILDING lettering; dark doors. |
| Other elevations | [52772578225](https://commons.wikimedia.org/wiki/File:CU_Boulder_-_Colorado_Law_School_-_Wolf_Law_Building_(52772578225).jpg), [52953968873](https://commons.wikimedia.org/wiki/File:University_of_Colorado_Boulder_-_Law_School_-_Wolf_Law_Building_(52953968873).jpg), [54000075844](https://commons.wikimedia.org/wiki/File:Colorado_Law_-_University_of_Colorado_Boulder_Law_School_(54000075844).jpg) | Additional courtyard and library faces, including gables, chimneys, and tall library lights. |

**What to rebuild**

- Courtyard plan with stepped wings, tile roofs, dovecote chimneys, and tall narrow windows.
- Entry is a limestone-framed door in sandstone, not a flat glass storefront.

**Live model.** `src/wolfLaw.ts` was rebuilt from five photographs fitted together with the outline: the library tiers, gabled towers, loggias and stepped offices around the south-west court, and the low garden wall, which stops the walker. The lettering is on the north-east tower.

**Remaining differences.** The curved seat walls and steps in the court are not built. A large spruce stands in the court view. The north front, the curved west end and the length of the garden wall's south arm are guesses.

**Missing elevations.** Courtyard coverage is usable. The east service side and the exact chimney count around the full ring still need a clearer photo.

---

## 10. CU Events Center

**Place.** 950 Regent Drive, OSM `46938886`, north of Kittredge. Official: [CU Events Center](https://calendar.colorado.edu/cu_events_center) (1979; 11,064 basketball seats), [athletics listing](https://cubuffs.com/facilities/cu-events-center/2) (three interior levels; concourse main entrances; southwest Flatiron doors), [conference listing](https://www.colorado.edu/conferenceservices/event-planners/meeting-spaces/unique-campus-meeting-spaces). Commons: [Category:CU Events Center](https://commons.wikimedia.org/wiki/Category:CU_Events_Center).

**Photos**

Commons coverage is interior. The four 2023 Colohisto files are volleyball interiors, not street elevations. The category also holds older game interiors.

| View | URL | Visible architecture |
| --- | --- | --- |
| Interior bowl, 2023 | [CU Events Center (20231008144937).jpg](https://commons.wikimedia.org/wiki/File:CU_Events_Center_(20231008144937).jpg) | Gold seats; exposed dark roof steel; center scoreboard; steep bowl. |
| Interior, 2023 | [20231008144955](https://commons.wikimedia.org/wiki/File:CU_Events_Center_(20231008144955).jpg), [20231008145113](https://commons.wikimedia.org/wiki/File:CU_Events_Center_(20231008145113).jpg), [20231008145144](https://commons.wikimedia.org/wiki/File:CU_Events_Center_(20231008145144).jpg) | Same interior series. |
| Interior, 2020 | [CU Events Center 2020.jpg](https://commons.wikimedia.org/wiki/File:CU_Events_Center_2020.jpg) | Same bowl and roof structure during a game. |
| Older interior | [Coors Event Center.jpg](https://commons.wikimedia.org/wiki/File:Coors_Event_Center.jpg) | Older seating and championship banners; still an interior. |
| Official exterior lead | [Coloradan Spring 2026](https://www.colorado.edu/coloradan/media/9259) | Magazine notes a west-side exterior photo; the PDF is not a substitute for a Commons elevation. |
| Ticket-office lead | [Getty / iStock ticket office, 2011](https://www.gettyimages.se/detail/foto/coors-event-center-university-of-colorado-boulder-royaltyfri-bild/459397747) | Rights-restricted plaza view with the bronze bison. Not a Commons reconstruction photo. |
| Published massing note | [Stadium Journey](https://www.stadiumjourney.com/stadiums/cu-events-center-s529) | Describes an eight-sided concrete arena. Use only as a secondary check until a street photo is available. |

**What to rebuild**

- Large arena mass north of Kittredge, with a public entry on the plaza / Regent side.
- Exterior details still need a clear street photo. The tile skirt is real and visible in Aerial6.

**Live model.** `src/eventsCenter.ts` is a low concrete arena, about 11 m tall, with a skirt of red tile and rows of solar panels. The massing comes from Aerial6, which shows the east side from about two kilometres away, good to about half a metre.

**Remaining differences.** The north, west and south sides repeat the east one as a guess. No street photograph confirms them.

**Missing elevations.** Every street view. Only the east side is known, from Aerial6.
---

## 11. Other Main Campus halls

Use these after the priority landmarks. Historic west halls already have dedicated builders; the photos below are the check set. Live `src/arts.ts` covers the Visual Arts Complex, CU Art Museum, ATLAS, and the Center for Academic Success and Engagement. Live `src/north.ts` covers the Recreation Center and Balch Fieldhouse. Live `southern.ts` covers Baker, Imig Music, and Farrand Hall.

### Norlin Library and the quad

- [Norlin Library, West side.JPG](https://commons.wikimedia.org/wiki/File:Norlin_Library,_West_side.JPG) — six limestone columns, inscribed frieze, twin chimneys, tile roof, west lawn.
- [Norlin Library.jpg](https://commons.wikimedia.org/wiki/File:Norlin_Library.jpg) — same west front from the quad.
- [Category:Norlin Library](https://commons.wikimedia.org/wiki/Category:Norlin_Library)
- CU: [scenic Norlin](https://www.colorado.edu/news/formedia/scenic-photo-opportunities)

### Old Main and Macky

- Old Main is Collegiate Gothic brick with twin towers, not sandstone. [Old Main renovation](https://www.colorado.edu/coloradan/2023/07/10/old-main-renovation), [Category:Old Main](https://commons.wikimedia.org/wiki/Category:Old_Main_(University_of_Colorado_Boulder))
- Macky is Gothic Revival sandstone with twin towers, tracery, and a raised entry. [Macky Auditorium West side.JPG](https://commons.wikimedia.org/wiki/File:Macky_Auditorium_West_side.JPG), [Category:Macky Auditorium](https://commons.wikimedia.org/wiki/Category:Macky_Auditorium), [Macky access](https://www.colorado.edu/macky/faq)

### Farrand Field halls

- [Farrand Hall, West side.JPG](https://commons.wikimedia.org/wiki/File:Farrand_Hall,_West_side.JPG) — courtyard hall; chimneys with arched caps; tile roofs; limestone window trim; terrace wall.
- [Aden hall.JPG](https://commons.wikimedia.org/wiki/File:Aden_hall.JPG) — low sandstone residence; tile hips; tall chimney; punched windows.
- Also on Commons: Brackett, Cockerell, Hallett, Libby, Cheyenne Arapaho, Crosman. [Main Campus category](https://commons.wikimedia.org/wiki/Category:University_of_Colorado_Boulder_-_Main_Campus)
- CU: [Farrand Field scenic](https://www.colorado.edu/news/formedia/scenic-photo-opportunities), [Farrand renovation](https://www.colorado.edu/fm/farrand-renovation)
- Farrand Field is [way 203796978](https://api.openstreetmap.org/api/0.6/way/203796978/full), version 13 of April 25, 2022, retrieved December 16, 2026. The same 1 m USGS samples as the [UMC](#2-university-memorial-center) put its edge between 3.3 m below and 0.4 m above the Norlin lawn. Its bicycle racks are nodes 2138298834, 2138298835 and 2138298836. The 1 m heights at each vertex are in commit `9ee93a5`.
- Live `southern.ts` already carries Baker’s south porch, Imig’s concert wing, and Farrand’s courtyard chimneys. Remaining gaps are smaller trim counts.

### Center for Community

- [Center for Community, CU Boulder (55028412247).jpg](https://commons.wikimedia.org/wiki/File:Center_for_Community,_CU_Boulder_(55028412247).jpg) — sandstone; tile; campanile with open arches; columned porch; round bay; courtyard.
- 2025 Commons files: [Center for Community, University of Colorado Boulder - 20250626111859.jpg](https://commons.wikimedia.org/wiki/File:Center_for_Community,_University_of_Colorado_Boulder_-_20250626111859.jpg)

### Arts, music, and recreation

- Visual Arts Complex: [Category:Visual Arts Complex](https://commons.wikimedia.org/wiki/Category:Visual_Arts_Complex_(University_of_Colorado_Boulder)). South photo [Visual Arts Complex South side.JPG](https://commons.wikimedia.org/wiki/File:Visual_Arts_Complex_South_side.JPG) shows six limestone columns, six glazed bays, a tile pent, paired upper lights, a west loft window, and an east stair tower. Live `arts.ts` follows that south front.
- ATLAS: [ATLAS with chimneys.JPG](https://commons.wikimedia.org/wiki/File:ATLAS_with_chimneys.JPG). Live `arts.ts` carries the red sandstone tower, glass lantern, 18th Street arcade, and chimneys.
- CASE: live `arts.ts` carries slit windows and the Euclid stair portal. Commons coverage is thinner than VAC.
- Imig Music: [CU music gallery](https://www.colorado.edu/music/photo-gallery-expanded-imig-music-building), [FM photo gallery](https://www.colorado.edu/fm/cone-zone/imig-music-building/imig-music-building-photo-gallery)
- Recreation Center, 2025: [Recreation Center, University of Colorado Boulder - 20250626123624.jpg](https://commons.wikimedia.org/wiki/File:Recreation_Center,_University_of_Colorado_Boulder_-_20250626123624.jpg) — sandstone; tile hip; limestone portal lettered STUDENT RECREATION CENTER; five arcade bays; four doors; wide upper light over the portal.
- Balch Fieldhouse: [Balch Fieldhouse (39076250431).jpg](https://commons.wikimedia.org/wiki/File:Balch_Fieldhouse_(39076250431).jpg), [Category:Balch Fieldhouse](https://commons.wikimedia.org/wiki/Category:Balch_Fieldhouse) — random ashlar; tall arched lights; limestone corners; gable front.
- Live `north.ts` already letters both entries and follows those photos. Remaining gaps are smaller trim counts.

### Science and east-central halls

- Duane / Gamow: [Duane Physics Laboratory.JPG](https://commons.wikimedia.org/wiki/File:Duane_Physics_Laboratory.JPG), [Category:George Gamow Tower](https://commons.wikimedia.org/wiki/Category:George_Gamow_Tower)
- Mathematics, Eaton, Clare Small, Cockerell, and related halls are listed on the [Main Campus category](https://commons.wikimedia.org/wiki/Category:University_of_Colorado_Boulder_-_Main_Campus). Clare Small 2025 files: [20250626123815](https://commons.wikimedia.org/wiki/File:Clare_Small_Arts_and_Sciences,_University_of_Colorado_Boulder_-_20250626123815.jpg), [20250626123917](https://commons.wikimedia.org/wiki/File:Clare_Small_Arts_and_Sciences,_University_of_Colorado_Boulder_-_20250626123917.jpg). Computer Science 2025: [CU Boulder Department of Computer Science - 20250807151106.jpg](https://commons.wikimedia.org/wiki/File:CU_Boulder_Department_of_Computer_Science_-_20250807151106.jpg).
- Chemistry and Applied Mathematics remains a construction site on the December plan: [CHAP](https://www.colorado.edu/fm/chemistry-and-applied-mathematics-facility).

### Regent Administrative Center

- [Regent Administrative Center North side.JPG](https://commons.wikimedia.org/wiki/File:Regent_Administrative_Center_North_side.JPG): overhanging upper floor on slim columns, tan precast bands and window surrounds around stone panels, slatted screens, an open centre with two flights, wide front steps between ribbed planters.
- Aerial8 shows the square hip roof with its skylight and the two low hip-roofed wings.
- `halls.ts` follows both. Bay width is 3.6 m and the eave is 10.2 m above the door grade. The north view is `campusCamera({ x: 327.5, y: 1.78, z: 385, yaw: 3.056, pitch: 0.112, fov: 33.2 })` in a 4:3 window. It was fitted by eye, not solved.
- The front steps have 6 risers and the photograph shows about 13, because the survey ground rises about half as far there. The east, west and south faces repeat the north windows without a photograph. Terrace shrubs are not modelled.

### Campus-wide aerials

- [Aerial3 (23928917688).jpg](https://commons.wikimedia.org/wiki/File:Aerial3_(23928917688).jpg)
- [Aerial6 (23928923848).jpg](https://commons.wikimedia.org/wiki/File:Aerial6_(23928923848).jpg), which shows the Events Center from the east
- Aerial8 from the same Commons series, which shows Dal Ward and Champions Center from the north-east
- [Leeds / Engineering aerial](https://www.colorado.edu/business/sites/default/files/2025-10/Rustandy_Aerials8GA.JPG)

**Flatirons, measured from Aerial3.** `src/foothills.ts` holds the rock slabs and meadows as outlines traced in that photograph. The camera was solved from the published summits of Green Mountain, Bear Peak and the First, Second and Third Flatirons: `x 797, y 176, z -1294, yaw 2.687, pitch -0.016`, horizontal field of view 39.8 degrees, with 1 degree of roll that the game camera leaves out. The skyline of the terrain survey, which was not used in the solve, follows the ridges in the picture. As a second check, a render from Chautauqua matches the order, spacing and lean of the slabs in [Boulder Flatirons in Spring](https://commons.wikimedia.org/wiki/File:Boulder_Flatirons_in_Spring.jpg).

**Remaining differences.** The terrain survey is coarse, so Bear Peak is rounder than the real one. Tree cover outside the photograph and the low country north, south and east of campus are guesses. Smaller slabs behind other slabs are missing.

`halls.ts` draws Denison, Carlson, Economics, Curtis, Clare Small, Environmental Design, Armory, Reed, Crosman, Brackett, Aden, Cockerell, Mathematics, Eaton, the Woodruff cottage, Duane D-Wing, Wardenburg, University Club, Information Science, Regent, Continuing Education, CIRES, the Ramirez temporary building, OB1, IBS and University Admin Center / Annex. Regent, Eaton and Clare Small follow photographs, and `labs.ts` carries the JILA towers from photographs of all four sides. Entrance steps now meet their doors and the ground and can be walked. The other halls still use the shared facade parts. Carlson's low side walls beside its steps do not stop the walker.

---

## Missing photo elevations

| Building | Missing view | Current substitute |
| --- | --- | --- |
| UMC | South / Euclid terrace facade on Commons | West Commons photo. SKYDB southwest lead is not Commons. Historic Paddock south views are not current. |
| UMC | North / Trumbo Court facade | Official court page; no Commons elevation. |
| Rustandy | Commons street set | CU aerial and Coloradan west-glass photo. |
| Folsom | Current west street elevation after Champions | 2006 facade is historical. |
| Engineering | ITLL, Gallogly DLC, connector street views | Tower and west-wing Commons photos; CU aerial; DLC official notes. |
| Dal Ward | East and west returns, street level | End-zone photograph and Aerial8. |
| Champions | Stadium Drive at street level; south side | Field photographs and Aerial8. |
| Kittredge | Andrews, Smith, Arnett; remaining West courts | One West photo, one Central photo, one Buckingham photo. |
| Fiske | Rear, east, observatory side | West entrance Commons set. |
| Wolf Law | North front, curved west end | Courtyard and entry Commons set. |
| Events Center | All street exteriors | Aerial6, east side only. |

---

## Builder status

| Building | File | Measured from photographs | Next gap |
| --- | --- | --- | --- |
| Leeds / Rustandy | `src/koelbel.ts` | Yes, nine photographs | Rustandy height, lower north-west court |
| UMC | `src/umc.ts` | Yes, four photographs | South terrace stairs and beds |
| Engineering | `src/engineering.ts`, `src/engineeringCourt.ts` | Yes, five photographs | East court depth |
| Folsom Field | `src/folsom.ts` | Yes | Blank boards, east walkway height |
| Wolf Law | `src/wolfLaw.ts` | Yes, five photographs | Court seat walls, north front |
| Champions Center | `src/dalWard.ts` | Field side and street side | Stone color, balcony spacing, street paving |
| Dal Ward | `src/dalWard.ts` | Field side and street side | Height against the field |
| Kittredge | `src/kittredge.ts` | Central and Buckingham. West by eye | Andrews, Smith, Arnett elevations |
| Fiske | `src/fiske.ts` | Entrance side, two photographs | Uphill sides |
| JILA | `core/labs.ts` | All four sides | Small trim |
| Eaton, Clare Small | `core/halls.ts` | Entrance sides | Other faces |
| Regent | `core/halls.ts` | One photograph, fitted by eye | Other three faces |
| Events Center | `src/eventsCenter.ts` | One distant aerial | Any street photograph |
| Other halls | `core/halls.ts` | No | Photo checks |

---

## Comparison cameras

Render from these to repeat the side-by-side checks. A blank `y` means eye level. `hfov` is horizontal, so convert it for `campusCamera` as described in section 1. These cameras leave out the slight roll of the photographs.

| View | x | y | z | yaw | pitch | hfov | aspect |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Engineering, West side 2013 | 567.6 | | 230.8 | -0.82 | 0.15 | 37.45 | 1.333 |
| Engineering, tower close 2025 | 569.75 | | 171.3 | -1.443 | 0.19 | 44.9 | 1.5 |
| Dal Ward, North Endzone | 338.1 | -10.5 | 6.37 | 0.0594 | -0.0678 | 58.9 | 1.333 |
| Champions, whole west-stand photograph | 276.14 | -4.92 | -34.47 | -1.015 | -0.059 | 55.32 | 1.333 |
| Champions, cropped to the building | 278.98 | -4.65 | -35.12 | -0.7828 | 0.0356 | 27.36 | 1.957 |
| Kittredge Central | 624.81 | -4.27 | 628.26 | -2.626 | 0.164 | 72.42 | 1.5 |
| Kittredge West, by eye | 578.3 | -4.0 | 671.8 | 0.83 | 0.207 | 69 | 1.333 |
| Fiske, 2022 | 584.11 | -4.7 | 578.18 | -1.309 | 0.218 | 68.09 | 1.52 |
| Wolf Law, south-west | 656.62 | -3.2 | 889.34 | -0.899 | 0.052 | 48.11 | 1.333 |
| Wolf Law, court | 677.05 | -3.6 | 873.32 | -0.833 | 0.279 | 69.81 | 1.5 |

---

## Top mismatches against the live walk

Ranked by visual impact on the Main Campus walk.

1. **Champions Center, field side.** Stone too orange, and four balcony openings squeezed before the corner.
2. **Dal Ward.** About 2 m low against the field, which flattens the seats in front of it.
3. **Stadium boards.** Both are blank.
4. **Champions street side.** Grass where there should be paving and steps.
5. **Walk edges.** Paths look wavy up close where they meet the lawn.
6. **Wolf Law court.** Curved seat walls and steps are missing, and a spruce blocks part of the view.
7. **CU Events Center.** Three sides are guesses until a street photograph turns up.
8. **Other halls.** Most still use shared facade parts and have not been checked against photographs.
