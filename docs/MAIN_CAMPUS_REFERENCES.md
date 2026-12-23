# Main Campus photo-reference brief

Reconstruction notes for CU Boulder Main Campus. Photographs are **references, not textures**. Do not project, bake, or tile these images onto walls, roofs, or signs.

Sources are Wikimedia Commons and official CU pages. Campus materials follow the Tuscan Vernacular palette described by the [Campus Architect](https://www.colorado.edu/fm/campus-architect) and the [Klauder years](https://www.colorado.edu/masterplan/history/klauder-years-1918-1939): Lyons sandstone, Indiana limestone trim, clay barrel tile, black metal. Several later buildings keep that palette while changing massing. Engineering, Fiske, and the Events Center are concrete-first exceptions.

Priority order: Koelbel/Leeds, UMC, Folsom, Engineering, Dal Ward, Champions, Kittredge, Fiske, Wolf Law, Events Center, then other Main Campus halls.

This brief was rechecked against the live walk on `feat/main-campus-1to1` and against Commons category pages. Live dedicated builders: `src/koelbel.ts`, `src/umc.ts`, `src/folsom.ts`, `src/arts.ts`, `src/north.ts`, and `src/worlds/boulder/main-campus/core/southern.ts`. `src/campus.ts` calls those files. East-district masses still come from `eastSkyline` in `src/perimeter.ts`, with entrance paint from `src/districtFronts.ts`. Core halls still come from `src/worlds/boulder/main-campus/core/buildings.ts`. Unused dedicated builders: `src/engineering.ts`, `src/dalWard.ts`, `src/kittredge.ts`, `src/fiske.ts`, `src/wolfLaw.ts`, `src/eventsCenter.ts`, and `src/worlds/boulder/main-campus/core/halls.ts`. None of those unused files is imported by `campus.ts` or `buildings.ts`.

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

The inspection build can render from any solved camera with `campusCamera({ x, y, z, yaw, pitch, fov })`. Yaw and pitch are radians, `fov` is horizontal degrees and `y` is world height.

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
| West facade, 2006 | [Folsom Field Facade 2006.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_Facade_2006.jpg) | Pre-Champions west/club elevation: brick panels, stone piers, tile gables, exposed steel under the club, arched limestone entry. Useful for the masonry rhythm; later work changed the north and east ends. |
| North street face / Dal Ward | [Folsom Field, North side.JPG](https://commons.wikimedia.org/wiki/File:Folsom_Field,_North_side.JPG) | Brick and sandstone; tall gold panel with two dark slots; FOLSOM FIELD sign; arched tunnel; tile roof at the left; light masts. |
| North end zone interior | [Folsom Field North Endzone.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_North_Endzone.jpg) | Dal Ward brick block with twin gables and video board; Champions Center sandstone with vertical windows and tile roofs on the right; open north end. |
| East stands and club | [Folsom Field vs. Washington State.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_vs._Washington_State.jpg) | Continuous glass club band; UNIVERSITY OF COLORADO lettering; light towers; Champions Center at the northeast. |
| East club and Champions | [Folsom Field Champions Center.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_Champions_Center.jpg) | Same east glass; Champions sandstone, vertical lights, tile gables, small roof tower. |

**What to rebuild**

- Horseshoe open to the north; south scoreboard on posts above the curved street wall.
- Street wall is brick and sandstone with concrete piers, arched gates, and a black fence.
- East side carries the glass club level. North end is Dal Ward plus the later club seats, not a closed bowl.
- Keep sponsor boards and team artwork out of the model; the silhouette of the Daktronics frame is enough.

**Live-model mismatch.** `src/folsom.ts` builds the horseshoe, brick street cladding, concrete piers, arched gates, south board, east glass club, west club steel, and tile club roofs. The south photo supports that masonry rhythm. Gate numbers, pier spacing, and the current scoreboard graphic remain estimates. The 2006 west facade photo is historical for the club underside. Prefer post-2016 photos for the current north and east ends.

**Missing elevations.** A current west street elevation after the Champions work is thin on Commons. The 2006 facade is historical only.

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

**Live-model mismatch.** `eastSkyline` paints Muchow wings as concrete over a sandstone base, sheds the roofs toward ECOT, raises an 11-story concrete shaft, and adds simplified stair bays plus a small DLC dome. That is closer than a generic sandstone box. Photos still show board-formed texture, deep reveals, the west colonnade, a glass lobby under the shaft, and a louvered crown. The live shaft remains a flat concrete prism with a dark crown band. OSM tags the office-tower ring as two levels; CU counts 11 floors.

**Unused builder.** `src/engineering.ts` is closer: board-formed concrete, sandstone bases, monopitch tile, an 11-story ECOT shaft, stair bays, lobby colonnade, DLC dome, and the raised connector. It is not imported by `src/campus.ts`. Remaining unused-builder gaps: ITLL/DLC street photos are thin, and the DLC roof dome still needs a clear Commons elevation.

**Missing elevations.** Commons coverage is strongest on the towers and west wings. ITLL, Gallogly DLC, and the enclosed connector still lack a clear street set. Official CU pages describe the DLC observatory dome without a Commons facade.

---

## 5. Dal Ward Athletic Center

**Place.** 2100 Stadium Drive, north end of Folsom. OSM `way/46371963`. Official: [Dal Ward Athletic Center](https://calendar.colorado.edu/dal_ward_athletic_center), [2016 upgrades](https://www.colorado.edu/today/2017/12/12/3-athletics-facilities-score-leed-platinum-green-building-excellence). Commons has no dedicated Dal Ward category; use the Folsom north photos. A 2020 north-side library photo exists at [Carnegie Library](https://islandora.marmot.org/boulder%3A135091) and is not a Commons elevation.

**Photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| North street face | [Folsom Field, North side.JPG](https://commons.wikimedia.org/wiki/File:Folsom_Field,_North_side.JPG) | Brick field with sandstone base; gold vertical panel with two dark slots; FOLSOM FIELD sign; arched tunnel; small tile roof at the west; banners and fence. |
| From the field | [Folsom Field North Endzone.jpg](https://commons.wikimedia.org/wiki/File:Folsom_Field_North_Endzone.jpg) | Brick north building; twin gables; center video board; seating bowl in front after the Touchdown Club work. |
| 2008 caption context | [Folsom Field (2334641537)](https://commons.wikimedia.org/wiki/File:Folsom_Field,_University_of_Colorado,_Boulder,_Colorado_(2334641537).jpg) | Commons text places the athletic administration center at the north end. Use newer photos for the facade. |

**What to rebuild**

- Low athletic block closing the north horseshoe, brick and sandstone, with the street arch and the gold FOLSOM FIELD panel.
- Field side now includes club seats; do not restore the old open north bleachers as the current condition.

**Live-model mismatch.** Dal Ward is in `neighbors.json` and therefore in `coreBuildings`. `buildings.ts` does not skip it and no district claims it, so it falls through to `standardHall`: generic sandstone, tile hip, regular windows. Photos show brick, the gold panel, the arched tunnel, and the field-side club.

**Unused builders.** `src/dalWard.ts` builds brick Dal Ward walls, a sandstone base, the gold panel, FOLSOM FIELD sign, arched tunnel, twin field gables, video-board silhouette, and club seats. `halls.ts` does not carry a Dal Ward stand-in. `src/dalWard.ts` is not wired into the live scene.

**Missing elevations.** No dedicated Commons Dal Ward category. East and west street returns are only partly visible in the Folsom north photos.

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

**Live-model mismatch.** Champions uses `standardHall` with a 31 m eave plus `championsTower`, an 8.48 m square shaft from about 29 m to 42 m with a tile pyramid. Photos show a broader sandstone tower with a limestone cap, vertical window stacks, and arched openings, not a generic hall with a pasted turret.

**Unused builder.** `src/dalWard.ts` also builds Champions: sandstone mass, limestone arcade, arched street openings, vertical tower lights, and a limestone crown. It is unused by `src/campus.ts`.

**Missing elevations.** Commons Champions files are mostly field and club views. A full Stadium Drive street elevation is still missing; the CU Today entry photo is the best street-side official view.

---

## 7. Kittredge

**Place.** Southeast Main, Kittredge Loop. West Hall OSM `46938908`; Central OSM `-12097289`; Andrews `46938896`; Buckingham `46938897`; Smith `216535335`; Arnett `-11964909`. Official: [Kittredge West](https://www.colorado.edu/living/housing/undergraduate-housing/explore-housing/kittredge-west-hall), [Kittredge Central](https://www.colorado.edu/living/housing/undergraduate-housing/explore-housing/kittredge-central-hall), [2012–13 projects](https://www.colorado.edu/fm/cone-zone/past-construction-projects). Commons: [Kittredge West Hall](https://commons.wikimedia.org/wiki/Category:Kittredge_West_Hall) (still one file).

**Photos**

| View | URL | Visible architecture |
| --- | --- | --- |
| West wing intersection | [Kittredge West, intersection of two wings (39195833582).jpg](https://commons.wikimedia.org/wiki/File:Kittredge_West,_intersection_of_two_wings_(39195833582).jpg) | Sandstone wings; two-story glass curtain links cantilevered over a recessed ground floor; tile roofs with white fascia; courtyard paving. |
| Central hall | [Kittredge Central Hall, CU Boulder (55029646520).jpg](https://commons.wikimedia.org/wiki/File:Kittredge_Central_Hall,_CU_Boulder_(55029646520).jpg) | Three-to-four-story sandstone; tile roof; glazed skybridge; terrace stairs; punched windows with light panels. Ignore the Flickr “brick academic” title. |
| Buckingham, 2023 | [Buckingham Hall - University of Colorado Boulder Campus - Student Housing.jpg](https://commons.wikimedia.org/wiki/File:Buckingham_Hall_-_University_of_Colorado_Boulder_Campus_-_Student_Housing.jpg) | Long sandstone residence; punched windows; standing-seam metal roofs, not clay tile; Flatirons beyond. |
| Lake context | [Ducks at Kittredge lake.jpg](https://commons.wikimedia.org/wiki/File:Ducks_at_Kittredge_lake.jpg) | Water and planting; use only for setting. |

**What to rebuild**

- Kittredge West (1982, renovated 2013): sandstone wings joined by two-story glass links over a recessed ground floor, tile roofs.
- Kittredge Central: taller sandstone hall, skybridge, terrace stairs.
- Buckingham’s Commons photo shows metal roofs. Andrews, Smith, and Arnett still need their own elevations before assigning tile or metal.

**Live-model mismatch.** `eastSkyline` paints Kittredge sandstone, puts two-story glass on selected West link walls from about 3.28 m above grade to the eave, and adds a Central skybridge prism plus a small tower. The West photo shows cantilevered glass boxes over a recessed ground floor, not a glass face on a full-height wall. The Central photo shows terrace stairs that the live prism does not carry. Buckingham’s metal roof is still drawn as tile (`0x994d38`).

**Unused builder.** `src/kittredge.ts` is unused. It builds West glass links over a recessed ground floor, Central’s glazed skybridge, and terrace stairs. It still assigns barrel-tile roofs to Andrews, Arnett, Buckingham, and Smith, so wiring it unchanged would keep the Buckingham metal-roof mismatch. The live walk never draws that file.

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

**Live-model mismatch.** `eastSkyline` still extrudes the OSM ring, then overlays a 28-sided drum and a faceted silver crown. `districtFronts.ts` paints a west entrance of board-formed concrete, stacked cheeks, and recessed glass. The crown idea matches the dome. The drum still sits on a polygonal district extrusion, and the side walls stay generic district stone rather than the concrete cylinder in the photos.

**Unused builder.** `src/fiske.ts` builds a concrete lobby, cylindrical drum, geodesic dome, stacked stone cheeks, and recessed entry. It is not imported by `src/campus.ts`.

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

**Live-model mismatch.** `eastSkyline` tints Wolf Law sandstone, pitches tile, uses tall lights, and places six chimney prisms. `districtFronts.ts` paints a north approach with piers, gables, and tall lights, plus a southwest courtyard face. The mass is still one district extrusion. Photos show a courtyard, varied wing heights, dovecote caps, and lettered entry that facade paint cannot carry.

**Unused builder.** `src/wolfLaw.ts` builds stepped wings, courtyard roofs, tall library lights, chimneys, and WOLF LAW BUILDING lettering. It is not imported by `src/campus.ts`. East service-side chimney count remains an estimate even in that file.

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
- Exterior concrete, roof, and canopy still need a clear street photo. Do not invent a Klauder tile roof from the interior bowl.

**Live-model mismatch.** `eastSkyline` treats id `46938886` as a generic arena. `districtFronts.ts` paints northwest and southwest concrete entries with glass lobbies, piers, and stairs. That paint is a placeholder until a Commons or official street elevation confirms the drum, roof, and canopy.

**Unused builder.** `src/eventsCenter.ts` extrudes the OSM ring as sandstone with a low arena cap, solar-array silhouettes, and three public entries. It is unused. Commons still has no street photo, and the unused mesh’s sandstone walls would also miss the published concrete massing if wired unchanged.

**Missing elevations.** Commons still supplies no usable exterior elevation. Northwest ticket plaza, east Regent face, and south Kittredge face are all missing.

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

### Campus-wide aerials

- [Aerial3 (23928917688).jpg](https://commons.wikimedia.org/wiki/File:Aerial3_(23928917688).jpg)
- [Aerial6 (23928923848).jpg](https://commons.wikimedia.org/wiki/File:Aerial6_(23928923848).jpg)
- [Leeds / Engineering aerial](https://www.colorado.edu/business/sites/default/files/2025-10/Rustandy_Aerials8GA.JPG)

`halls.ts` holds unused academic and residence stand-ins for Denison, Carlson, Economics, Curtis, Clare Small, Environmental Design, Armory, Reed, Crosman, Brackett, Aden, Cockerell, Mathematics, Eaton, the Woodruff cottage, Duane D-Wing, Wardenburg, University Club, Information Science, Regent, Continuing Education, CIRES, the Ramirez temporary building, OB1, IBS, and University Admin Center / Annex. `buildings.ts` never calls `halls()`, so those halls still fall through to `standardHall`.

---

## Missing photo elevations

| Building | Missing view | Current substitute |
| --- | --- | --- |
| UMC | South / Euclid terrace facade on Commons | West Commons photo. SKYDB southwest lead is not Commons. Historic Paddock south views are not current. |
| UMC | North / Trumbo Court facade | Official court page; no Commons elevation. |
| Rustandy | Commons street set | CU aerial and Coloradan west-glass photo. |
| Folsom | Current west street elevation after Champions | 2006 facade is historical. |
| Engineering | ITLL, Gallogly DLC, connector street views | Tower and west-wing Commons photos; CU aerial; DLC official notes. |
| Dal Ward | Dedicated Commons category; east/west returns | Folsom north street and end-zone photos. |
| Champions | Full Stadium Drive street elevation | Field photos plus CU Today entry view. |
| Kittredge | Andrews, Smith, Arnett; remaining West courts | One West photo, one Central photo, one Buckingham photo. |
| Fiske | Rear, east, observatory side | West entrance Commons set. |
| Wolf Law | East service side; full chimney ring | Courtyard and entry Commons set. |
| Events Center | All street exteriors | Commons interiors only. |

---

## Unused dedicated builders

| File | Live status | What the unused mesh already attempts | Remaining photo gap if wired unchanged |
| --- | --- | --- | --- |
| `src/engineering.ts` | Unused. Live Engineering is `eastSkyline`. | Board-formed wings, sandstone bases, monopitch tile, 11-story concrete ECOT, lobby colonnade, connector. | ITLL/DLC street confirmation. |
| `src/dalWard.ts` | Unused. Live Dal Ward and Champions are `standardHall`. | Brick Dal Ward, gold panel, tunnel, club seats; sandstone Champions, arcade, limestone tower crown. | Stadium Drive Champions elevation; Dal Ward side returns. |
| `src/kittredge.ts` | Unused. Live Kittredge is `eastSkyline`. | Sandstone wings, West glass links over a recessed ground floor, Central tower, glazed skybridge, terrace stairs. | Andrews, Smith, Arnett elevations; Buckingham still tile in this file. |
| `src/fiske.ts` | Unused. Live Fiske is `eastSkyline` plus `districtFronts`. | Concrete lobby, cylindrical drum, geodesic dome, stacked stone cheeks. | Rear and observatory-side elevations. |
| `src/wolfLaw.ts` | Unused. Live Wolf Law is `eastSkyline` plus `districtFronts`. | Courtyard wings, tall library lights, chimneys, lettered entry. | East service side; full chimney ring. |
| `src/eventsCenter.ts` | Unused. Live Events Center is `eastSkyline` plus `districtFronts`. | OSM arena mass, sandstone walls, low cap, solar silhouettes, three public entries. | All street exteriors; published notes describe concrete. |
| `src/worlds/boulder/main-campus/core/halls.ts` | Unused. `buildings.ts` never calls `halls()`. | Academic and residence stand-ins. | Most of those halls still need photo checks after the priority landmarks. |

Wired live builders: `src/koelbel.ts`, `src/umc.ts`, `src/folsom.ts`, `src/arts.ts`, `src/north.ts`, `src/worlds/boulder/main-campus/core/southern.ts`.

---

## Top mismatches against the live walk

Ranked by visual impact on the Main Campus walk.

1. **Dal Ward.** Photos show brick, a gold FOLSOM FIELD panel, and an arched tunnel. The live mesh is a generic sandstone hall. Unused `src/dalWard.ts` is closer and still unwired.
2. **Champions Center.** Photos show a five-story sandstone hall with a limestone-capped tower and arched base. The live mesh is a generic hall plus a small 8.48 m turret. Unused `src/dalWard.ts` also builds Champions.
3. **Engineering Center / ECOT.** Live `eastSkyline` now uses concrete, sandstone bases, monopitch sheds, and an 11-story shaft. Photos still show board-formed texture, deep reveals, the west colonnade, and a glass lobby. Unused `src/engineering.ts` is closer and still unwired.
4. **Fiske Planetarium.** Photos show a cylindrical concrete drum and a silver geodesic dome. The live mesh still extrudes the OSM ring, then overlays a drum and painted west entry. Unused `src/fiske.ts` is closer.
5. **Kittredge West and Central.** Live `eastSkyline` now has West glass faces and a Central skybridge prism. Photos show cantilevered two-story glass links over a recessed ground floor, terrace stairs, and Buckingham metal roofs. Unused `src/kittredge.ts` is closer for West and Central, and still tiles Buckingham.
6. **CU Events Center.** The live arena is a district placeholder with painted concrete entries. Commons does not currently supply a usable exterior elevation. Unused `src/eventsCenter.ts` cannot close that photo gap and currently uses sandstone.
7. **Wolf Law.** Live district paint and chimney prisms are not the courtyard, stepped wings, dovecotes, and lettered entry in the photos. Unused `src/wolfLaw.ts` is closer.
8. **Folsom Field.** The dedicated stadium now carries brick cladding, piers, gates, and club levels. Gate rhythm, the current west street elevation, and the board graphic remain estimates.
9. **UMC.** The dedicated union is closer than the district halls, including the west bay and southwest colonnade. South and north elevations still lack a reliable Commons facade photo.
10. **Koelbel / Rustandy.** Rebuilt from measured photographs. Remaining gaps are the lower court by the arched entry, Rustandy's exact height, and planting.

Unused source files `src/engineering.ts`, `src/dalWard.ts`, `src/kittredge.ts`, `src/fiske.ts`, `src/wolfLaw.ts`, `src/eventsCenter.ts`, and `src/worlds/boulder/main-campus/core/halls.ts` do not change the live mismatches until they are wired into `src/campus.ts` or `src/worlds/boulder/main-campus/core/buildings.ts`.
