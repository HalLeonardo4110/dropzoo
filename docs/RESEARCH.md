# Drop Zoo — research notes, evidence labels and known limits

This file is for teachers and curious students who want to check the science. The tables below are generated from the same data the app uses (`js/species.js`, `js/refs.js`, `js/learning.js`), so they match what students see.

## How to read the evidence labels

Every behavior and number in the Field Guide carries one of three labels:

| Label | Meaning |
|---|---|
| **documented** | Reported in the cited research, and the model is coded to reproduce it (the automated tests check the direction of each result). |
| **simplified** | The behavior is real and cited, but the model uses a simpler rule than the real cell (for example, a probability instead of membrane electrophysiology). |
| **estimate** | An approximate value from general protozoology sources. Check before quoting. Used for numbers only (division times, sizes). |

Totals: 46 behaviors are labeled *documented* and 27 *simplified*, across 25 species.

Each source in `js/refs.js` also has a status. **checked** (39 sources): the citation and the finding used were confirmed against the paper, its abstract, or a reliable index (PubMed Central, the publisher, the NIES protozoa database) while this build was made in December 2026. **secondary** (8 sources): the finding is known from a later paper or review that cites the original. The original was not read directly.

## Are these species really in Wauconda?

All 25 species are widespread freshwater protists. They are typical of the habitats offered in the app: forest-preserve ponds, Bangs Lake shallows, a bog pool like Volo Bog, ditch muck and a classroom hay infusion. No published survey of protists in Wauconda itself was found while building this. "You could find these near Wauconda" is an inference from each species' known habitat, not a local record. A class microscope survey would be a real contribution. Volo Bog is a protected State Natural Area, so the app tells students not to collect there without a permit.

## What the model does and does not do

- **A flat side view.** The tank is a 2-D slice 8 mm wide and 5 mm deep. Real cells swim in 3-D, and Paramecium swims in a corkscrew. The app shows the path, not the spiral.
- **Chemistry on a grid.** Oxygen, food, salt, acid, potassium, peptone, viruses and the others are concentrations on 125 µm squares. Gradients finer than about one Paramecium length are smoothed out.
- **Behavior rules, not physics.** The model does not simulate cilia. Avoiding reactions happen with a probability that rises when conditions get worse (klinokinesis). Light, gravity and electric fields steer cells directly. These rules reproduce the published *direction* of each result, but not the exact rates.
- **Food and viruses are clouds.** Bacteria, algae and chloroviruses are concentration fields, not individuals. Yeast stained with Congo red is the only food drawn as particles.
- **Light has three colors.** Lamps mix red, green and blue. Action spectra (which colors a cell responds to) are approximated with three weights.
- **Time-lapse is statistical.** At 1 min/s and faster, the model adds predator–prey encounters for the skipped time using average encounter rates. Single runs vary, but the averages hold.
- **"Easy view" enlarges tiny cells** (up to 6×) so students can see and click them. The scale bar always shows true size, and the setting can be turned off in ⚙️ Settings.

## Known gaps between the model and the papers

The automated tests (`tests/run.js`) check that each experiment comes out in the right direction. These are the places where the size or speed of the result differs from the paper:

| Experiment | Paper | Model | Notes |
|---|---|---|---|
| Didinium eats every Paramecium (Gause 1934); thickened water prolongs coexistence (Luckinbill 1973) | Coexistence over several days to weeks in thickened medium | About 0.5 days in plain water vs 0.8 days with methyl cellulose | Labeled *simplified*. The tank holds tens of cells, not thousands, so populations crash faster. |
| Halteria grows by eating chloroviruses (DeLong et al. 2023) | About 15× more Halteria and about 100× fewer viruses in 2 days | About 8× more Halteria and about 20× fewer viruses | Same direction. In the control with no virus, Halteria dies out, as in the paper. |
| Stentor habituates to taps (Rajan et al. 2023) | Step-like switch per cell; stronger taps still work after habituation | First tap 80%, 23rd weak tap 13%, strong tap afterward 63% | Responding to a stronger tap is *simplified*. |
| Spirostomum trigger waves (Mathijssen et al. 2019) | Waves spread above a critical density | 27% of cells triggered when sparse vs 47–100% when crowded | Wave speed is not modeled. |
| Hay-infusion succession (Woodruff 1912) | Bacteria, then Colpoda, then Paramecium, then predators and amoebae, over weeks | The order is compressed | The mission asks students to compare the model with Woodruff and critique it. |
| Paramecium thermotaxis (Tawada & Oosawa 1972) | Cells gather at their culture temperature | Reproduced on the thermal gradient bar | Exponential heater spots make flat middles. Use the gradient bar for this experiment. |

## Where each behavior comes from

The bracketed keys refer to the **Sources** list at the end.

### Ciliates

#### *Paramecium caudatum* — “The Slipper”

Where: Slow, leafy water: marsh edges at Lakewood Forest Preserve, roadside ditches, or a jar of pond water with a little hay.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Avoiding reaction | documented | [jennings1906] [naitoh1969] |
| Escape dash (touched at the back) | documented | [naitoh1969] |
| Swims toward the − electrode | documented | [machemer1973] |
| Trichocyst fireworks | documented | [harumoto1991] |
| Food vacuole changes color | simplified | [fok1982] |
| Binary fission | simplified | [elices2023] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~200 µm | documented |
| Swimming speed | ~1 mm/s (5 body lengths per second) | documented |
| Divides | about every 12 h when warm and well fed | estimate |

#### *Paramecium bursaria* — “The Green Partner”

Where: Clear, sunny, plant-filled pond edges. Bog-type water like Volo Bog suits it, but collecting inside a State Natural Area needs a permit: sample a school pond instead.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Reverses at the edge of a shadow | documented | [niess1981] |
| Avoiding reaction | documented | [jennings1906] |
| Swims toward the − electrode | simplified | [machemer1973] |
| Binary fission (algae shared between daughters) | simplified | [niess1981] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~120 µm | documented |
| Algae inside | hundreds of Chlorella cells | documented |
| Best light for gathering | blue works better than red | documented |

#### *Colpoda cucullus* — “The Pioneer”

Where: Soil, moss and dead leaves anywhere in Wauconda, even dry ones. Its cysts blow around in dust. Soak dry leaves or hay in water and Colpoda is usually first to appear.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Forms a resting cyst | documented | [colpodaCysts] |
| Hatches from a cyst | documented | [colpodaCysts] |
| Divides inside a reproductive cyst | simplified | [colpodaCysts] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~50–100 µm | documented |
| Divides | every ~5 h with plenty of bacteria | estimate |
| Cyst triggers | starvation, drying, crowding | documented |

#### *Stentor coeruleus* — “The Blue Trumpet”

Where: Attached to plant stems and dead leaves in clean, still ponds: Lakewood Forest Preserve ponds and the weedy shallows of Bangs Lake. Big enough to see as a blue speck with a hand lens.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Contracts into a ball | documented | [rajan2023] |
| Ignores a tap (habituated) | documented | [rajan2023] |
| Lets go and swims away from light | documented | [kim1984] |
| Regenerates after being cut | simplified | [marshall2021] |

| Number | Value | Evidence |
|---|---|---|
| Length (extended) | ~1 mm or more | documented |
| Most disturbing light | orange-red, ~610 nm | documented |
| New mouth after cutting | ~8 hours | documented |

#### *Stentor roeseli* — “The Decision Maker”

Where: Clear, plant-rich ponds. It sits inside a loose jelly tube on stems and leaves.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Bends away | documented | [dexter2019] |
| Reverses cilia to blow particles away | documented | [dexter2019] |
| Contracts into its tube | documented | [dexter2019] |
| Detaches and swims away | documented | [dexter2019] |

| Number | Value | Evidence |
|---|---|---|
| Length (extended) | ~0.5–1 mm | estimate |
| Contract vs. detach | like a fair coin toss | documented |

#### *Vorticella convallaria* — “Bell on a Spring”

Where: On almost anything that sits in water: duckweed roots, snail shells and sticks in Bangs Lake. Often in clusters.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Stalk snaps into a coil | documented | [upadhyaya2008] |
| Leaves its stalk and swims (telotroch) | documented | [vorticellaTelotroch] |
| Settles and grows a new stalk | documented | [vorticellaTelotroch] |

| Number | Value | Evidence |
|---|---|---|
| Bell width | ~50–60 µm | documented |
| Snap time | a few milliseconds | documented |
| Stalk regrowth starts | 15–20 min after settling | documented |

#### *Didinium nasutum* — “The Gobbler”

Where: Wherever Paramecium is plentiful: leafy ponds at Lakewood Forest Preserve, hay infusions. It often shows up after a Paramecium boom.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Swallows a Paramecium whole | documented | [wessenberg1970] |
| Divides after eating | simplified | [gause1934] |
| Forms a cyst when prey runs out | simplified | [mast1909] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~100–150 µm | documented |
| Swimming speed | ~1 mm/s | estimate |
| Swallowing a Paramecium | 1–2 minutes | estimate |

#### *Lacrymaria olor* — “The Swan”

Where: Among bottom detritus and algae in ponds and ditches. Easy to miss until the neck shoots out.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Neck stretches to full length | documented | [flaum2024] |
| Catches prey with its head | simplified | [flaum2024] |

| Number | Value | Evidence |
|---|---|---|
| Body | ~40–60 µm | documented |
| Neck reach | up to ~30× body length (over 1 mm) | documented |
| Extend-and-return cycle | under 30 s | documented |

#### *Coleps hirtus* — “Armored Barrel”

Where: Very common in ponds and lake shallows. Look for many tumbling barrels gathered around something that died.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Gathers at an injured cell | simplified | [buonanno2014] |
| Attacks with toxicysts | documented | [buonanno2014] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~40–65 µm | documented |
| Armor | calcium carbonate plates | documented |

#### *Halteria grandinella* — “Jumping Bean”

Where: Plankton of lakes (Bangs Lake open water in summer) and almost any pond. At low power it looks like a dot that teleports.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Jumps | documented | [gilbert1994] |
| Divides after eating viruses | simplified | [delong2023] |

| Number | Value | Evidence |
|---|---|---|
| Diameter | ~25 µm | documented |
| Jumps (undisturbed) | ~8 per minute | documented |
| Jump speed | up to 3.7 mm/s | documented |

#### *Euplotes octocarinatus* — “The Walker”

Where: Walking over algae, sand grains and plant surfaces in ponds; common in older hay infusions.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Walks on its cirri | simplified | [kuhlmann1985] |
| Grows defensive wings | documented | [kuhlmann1985] |
| Jerks backward | simplified | [jennings1906] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~80 µm | documented |
| Wings appear | within hours, no division needed | documented |

#### *Spirostomum ambiguum* — “Lightning Worm”

Where: The mucky bottoms of ponds and ditches full of rotting leaves, where oxygen is low. Visible to the naked eye as a white thread.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Ultrafast contraction | documented | [mathijssen2019] |
| Triggered by a neighbor's contraction | documented | [mathijssen2019] |

| Number | Value | Evidence |
|---|---|---|
| Length | 1–3 mm (model: 1.5 mm) | documented |
| Shortening | ~50–60% in milliseconds | documented |
| Wave speed | ~0.25 m/s | documented |

#### *Blepharisma americanum* — “Pink Slipper”

Where: Decaying plant material in ponds, ditches and old infusions. It prefers dim places.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Backs away from brighter light | documented | [matsuoka1992] |
| Pigment fades in steady dim light | simplified | [gieseZeuthen1949] |
| Harmed by strong light | documented | [gieseZeuthen1949] |
| Becomes a cannibal giant | simplified | [giese1938] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~150 µm | estimate |
| Light response | reverses when light increases | documented |

#### *Loxodes striatus* — “Gravity Glider”

Where: Just above the mud on the bottom of ponds and lakes like Bangs Lake, where oxygen is scarce. In summer it can live in the deep, low-oxygen water of lakes.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Switches between sinking and rising with oxygen | documented | [fenchel1984] [loxodesO2] |
| Settles into the low-oxygen layer | documented | [fenchel1984] |
| Turns away from light | documented | [loxodesO2] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~100–200 µm | estimate |
| Preferred oxygen | below ~5% of air saturation | documented |
| Goes down when oxygen is | ≥ 40% saturation | documented |

#### *Dileptus margaritifer* — “Elephant Trunk”

Where: Among plants and detritus in ponds. It glides along sweeping its long "trunk".

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Strikes with its trunk | documented | [harumoto1991] |
| Eats its prey | simplified | [harumoto1991] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~250–500 µm with trunk | estimate |
| Paramecium without trichocysts | eaten 9–45× faster | documented |

### Flagellates

#### *Euglena gracilis* — “Green Eye”

Where: Green films on puddles and nutrient-rich ponds: runoff ditches and the edges of Lakewood ponds. It can turn water bright green.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Swims toward the light | documented | [hader2017] |
| Reverses at the edge of a light spot | documented | [hader2017] |
| Turns away from too-strong light | documented | [hader2017] |
| Squirms and changes shape (metaboly) | simplified | [hader2017] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~50–100 µm | documented |
| Speed | 60–90 µm/s | documented |
| Best light for steering | blue; red barely works | documented |
| Rhythm | ~24-hour cycle of light response | documented |

#### *Peranema trichophorum* — “The Glider”

Where: Bottom detritus in ponds and ditches that are rich in Euglena and bacteria.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Glides with flagellum held forward | simplified | [peranema1934] |
| Swallows a Euglena | documented | [peranema1934] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~20–70 µm | documented |
| Gliding speed | ~20 µm/s | estimate |

### Green colonies

#### *Volvox aureus* — “Rolling Globe”

Where: Open water of ponds and lakes in late spring and summer: Bangs Lake and Lakewood ponds. You can see tiny green dots rolling in a jar.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Rolls toward the light | documented | [drescher2010] |
| Daughter colonies hatch | simplified | [drescher2009] |

| Number | Value | Evidence |
|---|---|---|
| Diameter | ~0.3–0.5 mm | documented |
| Spin | ~1 radian per second | documented |
| Swimming speed | ~0.1 mm/s | estimate |

### Golden algae

#### *Dinobryon divergens* — “Tree of Vases”

Where: Plankton of clear lakes in spring, like Bangs Lake: a golden-brown, branching colony.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Eats bacteria while lit | documented | [caron1993] |
| Adds a new vase to the colony | simplified | [caron1993] |

| Number | Value | Evidence |
|---|---|---|
| Cell | ~10–15 µm | documented |
| In continuous darkness | cannot survive | documented |

### Dinoflagellates

#### *Ceratium hirundinella* — “Horned Dancer”

Where: Summer plankton of lakes like Bangs Lake. In late summer it can tint the water brownish.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Swims up toward daylight | documented | [heaney1980] |
| Moves down at night | simplified | [heaney1980] |

| Number | Value | Evidence |
|---|---|---|
| Length with horns | ~100–400 µm (model 200) | documented |
| Speed | ~0.2 mm/s | estimate |
| Divides | every few days | estimate |

### Amoebae

#### *Amoeba proteus* — “The Shape-shifter”

Where: The bottom of clean ponds among decaying leaves and algae. One of the last to appear in hay infusions.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Changes direction with a new pseudopod | simplified | [delafuente2019] |
| Engulfs prey in a food cup | simplified | [schaeffer1917] |
| Crawls toward the − electrode | documented | [delafuente2019] |
| Crawls to the + electrode after training | documented | [delafuente2019] |

| Number | Value | Evidence |
|---|---|---|
| Size | ~250–750 µm | documented |
| Crawling speed | ~300 µm per minute | documented |
| Field used in research | ~300 mV/mm | documented |

#### *Pelomyxa palustris* — “Mud Giant”

Where: Black, smelly mud on the bottom of still ponds and ditches, where there is no oxygen.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Retreats from oxygen | simplified | [pelomyxa2023] |
| Engulfs mud and detritus | simplified | [pelomyxa2023] |

| Number | Value | Evidence |
|---|---|---|
| Size | up to several mm | documented |
| Oxygen | anaerobic or microaerobic | documented |

### Testate amoebae

#### *Arcella vulgaris* — “Hot-Air Balloon”

Where: Sphagnum moss and bog pools (Volo Bog is the classic local habitat type) plus algae on pond bottoms. Its brown dome shell is easy to spot.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Gets flipped upside down | simplified | [ogden1991] |
| Makes gas bubbles | documented | [ogden1991] |
| Floats up or rights itself | documented | [ogden1991] |

| Number | Value | Evidence |
|---|---|---|
| Shell | ~100–150 µm across | documented |
| Gas in vacuoles | contains oxygen | documented |

#### *Difflugia oblonga* — “Sand-Castle Builder”

Where: Pond and lake bottoms with fine sand and algae, and bog pools.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Builds a daughter shell from stored grains | documented | [verworn1888] |
| Picks up grains | simplified | [verworn1888] |

| Number | Value | Evidence |
|---|---|---|
| Length | ~100–250 µm | estimate |
| Shell | mineral grains glued with organic cement | documented |

### Heliozoans

#### *Actinosphaerium eichhornii* — “Sun Animalcule”

Where: Floating among plants in clean ponds and bog pools: a sparkling ball with spikes.

| Behavior coded in the model | Evidence | Sources |
|---|---|---|
| Prey sticks to the axopods | documented | [patterson1981] |
| Axopods melt away in the cold | documented | [tilney1967] |
| Axopods regrow after warming | documented | [tilney1967] |

| Number | Value | Evidence |
|---|---|---|
| Body | ~200–500 µm | estimate |
| Axopods vanish at | 4 °C | documented |
| Regrowth after warming | 30–45 min | documented |
| Prey enclosed | ~20 min | documented |

## Missions and the experiments they recreate

| Mission | Level | Species | Based on |
|---|---|---|---|
| Back Up, Turn, Try Again | Curious Explorer | *Paramecium caudatum* | [jennings1906] [naitoh1969] |
| Salty or Sour? | Curious Explorer | *Paramecium caudatum* | [jennings1906] |
| Swimming in an Electric Field | Pond Detective | *Paramecium caudatum* | [machemer1973] [naitoh1969] |
| Goldilocks Temperature | Pond Detective | *Paramecium caudatum* | [tawada1972] |
| Green Eye Sees Blue | Pond Detective | *Euglena gracilis* | [hader2017] [kim1984] |
| Can a Single Cell Learn? | Microscopist | *Stentor coeruleus* | [rajan2023] [jennings1906] |
| A Cell That Makes Decisions | Field Researcher | *Stentor roeseli* | [dexter2019] [jennings1906] |
| Lightning in the Tank | Field Researcher | *Spirostomum ambiguum* | [mathijssen2019] |
| Predator vs. Prey | Microscopist | *Didinium nasutum* | [gause1934] [luckinbill1973] |
| The Virus Eaters | Field Researcher | *Halteria grandinella* | [delong2023] |
| Cold Snap | Microscopist | *Actinosphaerium eichhornii* | [tilney1967] |
| The Oxygen Line | Field Researcher | *Loxodes striatus* | [fenchel1984] [loxodesO2] |
| Training an Amoeba | Naturalist | *Amoeba proteus* | [delafuente2019] |
| The Hay Jar Story | Naturalist | *Colpoda cucullus* | [woodruff1912] |

## Sources

- **[bruce1956]** Bruce, V. G. & Pittendrigh, C. S. (1956). Temperature independence in a unicellular "clock". PNAS 42:676–682. <https://pubmed.ncbi.nlm.nih.gov/?term=Temperature+independence+in+a+unicellular+clock>  
  *Used for:* Euglena's response to light rises and falls on a ~24-hour rhythm that keeps running in constant conditions and barely changes with temperature.
- **[buonanno2014]** Buonanno, F. et al. (2014). Chemical offense by means of toxicysts in the freshwater ciliate, Coleps hirtus. Journal of Eukaryotic Microbiology 61. <https://doi.org/10.1111/jeu.12106>  
  *Used for:* Coleps fires toxicysts clustered around its mouth; the discharge is toxic to other ciliates and essential for its predation.
- **[caron1993]** Caron, D. A., Sanders, R. W., Lim, E. L. et al. (1993). Light-dependent phagotrophy in the freshwater mixotrophic chrysophyte Dinobryon cylindricum. Microbial Ecology 25:93–111. <https://pubmed.ncbi.nlm.nih.gov/24189708/>  
  *Used for:* Dinobryon needs light to live, eats bacteria only in the light, grows poorly without bacteria, and dies in continuous darkness even with bacteria.
- **[colpodaCysts]** Colpoda encystment studies in the Journal of Protozoology Research (2005–2019), reviewed in Frontiers in Microbiology 13:785502 (2022). <https://www.frontiersin.org/articles/10.3389/fmicb.2022.785502/full> *(secondary)*  
  *Used for:* Colpoda forms tough resting cysts when starved, dried or crowded, and reproductive cysts when well fed; cysts survive drying and temperature extremes.
- **[delafuente2019]** De la Fuente, I. M. et al. (2019). Evidence of conditioned behavior in amoebae. Nature Communications 10:3690. <https://pmc.ncbi.nlm.nih.gov/articles/PMC6695432/>  
  *Used for:* Amoeba proteus crawls toward the cathode in a ~300 mV/mm field; after 30 min with a food peptide at the anode, 53% were "induced"; 82% of those then crawled to the anode in the field alone, for 44 ± 22 min on average. Cells move about 300 µm/min.
- **[delong2023]** DeLong, J. P., Van Etten, J. L., Al-Ameeli, Z., Agarkova, I. V. & Dunigan, D. D. (2023). The consumption of viruses returns energy to food chains. PNAS 120:e2215000120. <https://pmc.ncbi.nlm.nih.gov/articles/PMC9910503/>  
  *Used for:* Halteria grew ~15-fold in 2 days on chloroviruses alone while virus numbers fell up to 100-fold; without viruses it did not grow.
- **[dexter2019]** Dexter, J. P., Prabakaran, S. & Gunawardena, J. (2019). A complex hierarchy of avoidance behaviors in a single-cell eukaryote. Current Biology 29. <https://pmc.ncbi.nlm.nih.gov/articles/PMC7017933/>  
  *Used for:* Stentor roeseli escalates from bending away, to ciliary reversal, to contraction or detaching; the contract-vs-detach choice behaves like a fair coin toss.
- **[drescher2009]** Drescher, K., Leptos, K. C., Tuval, I., Ishikawa, T., Pedley, T. J. & Goldstein, R. E. (2009). Dancing Volvox: hydrodynamic bound states of swimming algae. Physical Review Letters 102:168101. <https://pmc.ncbi.nlm.nih.gov/articles/PMC4833199/>  
  *Used for:* Volvox colonies are bottom-heavy (daughter colonies sit at the back), swim upward and spin about 1 radian per second.
- **[drescher2010]** Drescher, K., Goldstein, R. E. & Tuval, I. (2010). Fidelity of adaptive phototaxis. PNAS 107:11171–11176. <https://pmc.ncbi.nlm.nih.gov/articles/PMC2895142/>  
  *Used for:* Volvox steers toward light because each surface cell briefly slows its flagella when lit while the colony spins; spin rate is tuned to the response.
- **[elices2023]** Elices, I. … & Brette, R. (2023). An electrophysiological and kinematic model of Paramecium, the "swimming neuron". PLoS Computational Biology 19:e1010899. <https://pmc.ncbi.nlm.nih.gov/articles/PMC9946239/>  
  *Used for:* Paramecium swims in spirals at about 1 mm/s; the avoiding reaction is an action potential.
- **[fenchel1984]** Fenchel, T. & Finlay, B. J. (1984). Geotaxis in the ciliated protozoon Loxodes. Journal of Experimental Biology 110:17–33. <https://typeset.io/pdf/geotaxis-in-the-ciliated-protozoon-loxodes-1smjx5y9gh.pdf>  
  *Used for:* Loxodes senses gravity with its Müller bodies; oxygen changes its gravity response so cells collect in a low-oxygen layer.
- **[finlay2002]** Finlay, B. J. (2002). Global dispersal of free-living microbial eukaryote species. Science 296:1061–1063. <https://www.nies.go.jp/chiiki1/protoz/refere/id6999/6798.htm>  
  *Used for:* Most free-living protist species have huge populations and spread worldwide, which is why the same species turn up in Illinois ponds and European lakes (some researchers dispute how universal this is).
- **[flaum2024]** Flaum, E. & Prakash, M. (2024). Curved crease origami and topological singularities enable hyperextensibility of L. olor. Science (7 June 2024). <https://sciencenews.org/article/protist-neck-origami-unfold-lacrymaria>  
  *Used for:* Lacrymaria olor unfolds a pleated "neck" to roughly 30× its body length and pulls it back, in cycles under 30 seconds.
- **[fok1982]** Fok, A. K., Lee, Y. & Allen, R. D. (1982). The correlation of digestive vacuole pH and size with the digestive cycle in Paramecium caudatum. Journal of Protozoology 29:409–414. <https://www.nies.go.jp/chiiki1/protoz/refere/id3999/3989.htm>  
  *Used for:* Food vacuoles acidify from about pH 7 to pH 3 within 5 minutes; indicator-stained yeast changes color.
- **[gause1934]** Gause, G. F. (1934). The Struggle for Existence. Williams & Wilkins. <https://archive.org/search?query=gause+struggle+for+existence> *(secondary)*  
  *Used for:* Classic Paramecium–Didinium experiments: the predator usually eats every prey, then starves.
- **[giese1938]** Giese, A. C. (1938). Cannibalism and gigantism in Blepharisma. Transactions of the American Microscopical Society 57:245–255. <https://doi.org/10.2307/3222693> *(secondary)*  
  *Used for:* Some Blepharisma become giant cannibals that eat smaller cells, including their own species.
- **[gieseZeuthen1949]** Giese, A. C. & Zeuthen, E. (1949). Photooxidations in pigmented Blepharisma. Journal of General Physiology. <https://pmc.ncbi.nlm.nih.gov/articles/PMC2147171/>  
  *Used for:* Strong light kills pink Blepharisma during a burst of oxygen use; cells bleached first in dim light survive.
- **[gilbert1994]** Gilbert, J. J. (1994). Jumping behavior in the oligotrich ciliates Strobilidium velox and Halteria grandinella, and its significance as a defense against rotifer predators. Microbial Ecology 27:189–200. <https://link.springer.com/article/10.1007/BF00165817>  
  *Used for:* Undisturbed Halteria jump about 8 times a minute at up to 3.7 mm/s, and jump after meeting predators; jumping is metabolically expensive.
- **[hader2017]** Häder, D.-P. & Iseki, M. (2017). Photomovement in Euglena. In Euglena: Biochemistry, Cell and Molecular Biology, Springer, 207–235. <https://rd.springer.com/chapter/10.1007/978-3-319-54910-1_11>  
  *Used for:* Euglena swims toward weak light and away from strong light, swims up in darkness (negative gravitaxis), and its photoreceptor is a blue-light adenylyl cyclase; speeds 60–90 µm/s.
- **[harumoto1991]** Harumoto, T. & Miyake, A. (1991). Defensive function of trichocysts in Paramecium. Journal of Experimental Zoology 260 (some indexes list 1990). <https://www.nies.go.jp/chiiki1/protoz/refere/id7999/7328.htm>  
  *Used for:* Trichocyst discharge protects Paramecium from the predator Dileptus; trichocyst-less mutants were eaten 9–45× faster (Harumoto 1994). Didinium is not deterred.
- **[heaney1980]** Heaney, S. I. & Talling, J. F. (1980). Dynamic aspects of dinoflagellate distribution patterns in a small productive lake. Journal of Ecology 68:75–94. <https://core.ac.uk/download/11020629.pdf>  
  *Used for:* Ceratium hirundinella migrates up and down each day, positioning itself in a favorable light layer.
- **[ildnrVolo]** Illinois Department of Natural Resources. Volo Bog State Natural Area; Illinois peatland habitat guide. <https://dnr.illinois.gov/parks/park.volobog.html>  
  *Used for:* Volo Bog, a few miles from Wauconda, is Illinois's only open-water quaking bog: acidic, sphagnum-rich water.
- **[jennings1906]** Jennings, H. S. (1906). Behavior of the Lower Organisms. Columbia University Press. <https://archive.org/details/behavioroflowero00jenn>  
  *Used for:* The avoiding reaction: back up, turn, try a new direction ("trial and error").
- **[kim1984]** Kim, Prusti, Song & Häder (1984), negative phototaxis and step-up photophobic responses in Stentor coeruleus (NIES protozoa reference DB #409); Song, P.-S., reviews of the stentorin photoreceptor. <https://www.nies.go.jp/chiiki1/protoz/refere/id999/409.htm>  
  *Used for:* Stentor swims away from light; its action spectrum peaks near 610–620 nm (orange-red), matching the pigment stentorin.
- **[kuhlmann1985]** Kuhlmann, H.-W. & Heckmann, K. (1985). Interspecific morphogens regulating prey–predator relationships in protozoa. Science 227:1347–1349. <https://doi.org/10.1126/science.227.4692.1347>  
  *Used for:* Water from predators (Lembadion) makes Euplotes octocarinatus grow side "wings" within hours, without dividing, which blocks engulfment.
- **[loxodesO2]** Graviresponses of gliding and swimming Loxodes using step transition to weightlessness (1998); Fenchel, T. & Finlay, B. J. (1986). Photobehavior of the ciliated protozoon Loxodes. <https://link.springer.com/article/10.1007/BF00213074> *(secondary)*  
  *Used for:* At ≥40% air saturation Loxodes shows positive gravitaxis (goes down); it prefers below ~5% saturation and avoids light.
- **[luckinbill1973]** Luckinbill, L. S. (1973). Coexistence in laboratory populations of Paramecium aurelia and its predator Didinium nasutum. Ecology 54:1320–1327. <https://doi.org/10.2307/1934194>  
  *Used for:* Thickening the water with methyl cellulose reduced predator–prey contacts and made the two coexist longer, with oscillating populations.
- **[machemer1973]** Machemer, H. & Eckert, R. (1973). Electrophysiological control of reversed ciliary beating in Paramecium. Journal of General Physiology 61:572–587. <https://rupress.org/jgp/article/61/5/572/31196>  
  *Used for:* Galvanotaxis: in a DC field the cell turns its depolarized front end toward the cathode (−).
- **[marshall2021]** Marshall, W. F. (2021). Regeneration in Stentor coeruleus. Frontiers in Cell and Developmental Biology 9:753625. <https://pmc.ncbi.nlm.nih.gov/articles/PMC8511388/>  
  *Used for:* Cut fragments regenerate if they keep part of the macronucleus; a new oral apparatus forms in about 8 hours (Tartar 1961).
- **[mast1909]** Mast, S. O. (1909). The reactions of Didinium nasutum with special reference to the feeding habits and the function of trichocysts. Biological Bulletin 16. <https://www.journals.uchicago.edu/toc/bbl/1909/16/3> *(secondary)*  
  *Used for:* Starved Didinium keep dividing and shrink; encystment triggers were debated (food vs. water chemistry).
- **[mathijssen2019]** Mathijssen, A. J. T. M., Culver, J., Bhamla, M. S. & Prakash, M. (2019). Collective intercellular communication through ultra-fast hydrodynamic trigger waves. Nature 571. <https://doi.org/10.1038/s41586-019-1387-9>  
  *Used for:* Spirostomum shortens by ~50–60% in milliseconds; the flow it makes can trigger neighbors, so contraction waves race through dense groups at ~0.25 m/s but die out below a critical density.
- **[matsuoka1992]** Matsuoka, T. et al. (1992). Action spectra for step-up photophobic response in Blepharisma. <https://www.nies.go.jp/chiiki1/protoz/refere/id999/906.htm>  
  *Used for:* Blepharisma reverses when light suddenly increases (step-up photophobic response) and gathers in dark areas; the pink pigment is the sensor.
- **[naitoh1969]** Naitoh, Y. & Eckert, R. (1969). Ionic mechanisms controlling behavioral responses of Paramecium to mechanical stimulation. Science 164:963–965. <https://doi.org/10.1126/science.164.3882.963>  
  *Used for:* Touching the front opens Ca2+ channels and reverses the cilia; touching the back speeds the cell forward.
- **[niess1981]** Niess, D., Reisser, W. & Wiessner, W. (1981). The role of endosymbiotic algae in photoaccumulation of green Paramecium bursaria. Planta; Cronkite, D. L. & van den Brink, S. (1981), J. Exp. Zool.; Iwatsuki, K. & Naitoh, Y. (1982), J. Exp. Biol. <https://ouci.dntb.gov.ua/works/45kwAWk9>  
  *Used for:* Green P. bursaria reverses when it swims out of light (step-down response), so it gathers in light; algae-free cells do not; blue light works better than red.
- **[ogden1991]** Ogden, C. G. (1991), Journal of Protozoology note on natural gas vacuoles in Arcella discoides; Cicak, A., McLaughlin, J. J. A. & Wittenberg, J. B. (1963). Oxygen in the gas vacuole of the rhizopod protozoan Arcella. Nature 199:983–985. <https://link.springer.com/article/10.1038/199983a0>  
  *Used for:* Arcella can make gas vacuoles that lift it off the bottom (floating upside down) and help it turn over; the gas contains oxygen.
- **[patterson1981]** Patterson, D. J. & Hausmann, K. (1981). Feeding by Actinophrys sol (NIES protozoa reference DB #791). <https://www.nies.go.jp/chiiki1/protoz/refere/id999/791.htm>  
  *Used for:* Prey that touches the sticky axopods is held and enclosed in a food vacuole within about 20 minutes.
- **[pelomyxa2023]** Hydrogenotrophic methanogenesis is the key process in the obligately syntrophic consortium of the anaerobic ameba Pelomyxa schiedti (2023). The ISME Journal (PMC10579272). <https://pmc.ncbi.nlm.nih.gov/articles/PMC10579272/>  
  *Used for:* Pelomyxa are giant anaerobic/microaerobic mud amoebae without classic mitochondria that depend on symbiotic prokaryotes.
- **[peranema1934]** Archiv für Protistenkunde 81:308–317 (1934), on ingestion in Peranema, citing Brown (1930); Leander, B. S. et al., Euglenida (Tree of Life web project). <https://www.zobodat.at/pdf/Archiv-fuer-Protistenkunde_81_1934_0308-0317.pdf> *(secondary)*  
  *Used for:* Colorless Peranema glides with its flagellum held forward and swallows Euglena and other flagellates using a rod-stiffened feeding apparatus.
- **[rajan2023]** Rajan, D., Makushok, T. … & Marshall, W. F. (2023). Single-cell analysis of habituation in Stentor coeruleus. Current Biology 33(2):241–251. <https://pmc.ncbi.nlm.nih.gov/articles/PMC9876600/>  
  *Used for:* Each Stentor habituates by a single step-like switch in contraction probability; the population curve looks gradual only because cells differ. Rates depend on stimulus force and spacing.
- **[schaeffer1917]** Schaeffer, A. A. (1917), Biological Bulletin, on reactions of amoebae to light; Mast, S. O. (1911). Light and the Behavior of Organisms. <https://penbay.org/usfc/amoebas_1917_light.pdf>  
  *Used for:* Amoeba and Pelomyxa react negatively to intense light.
- **[tawada1972]** Tawada, K. & Oosawa, F. (1972). Responses of Paramecium to temperature change. Journal of Protozoology 19:53–57. <https://doi.org/10.1111/j.1550-7408.1972.tb03412.x> *(secondary)*  
  *Used for:* Paramecium gathers near the temperature it was raised at, by reversing more often when things get worse.
- **[tilney1967]** Tilney, L. G. & Porter, K. R. (1967). Studies on the microtubules in Heliozoa II. The effect of low temperature on these structures in the formation and maintenance of the axopodia. Journal of Cell Biology 34:327–343. <https://doi.org/10.1083/jcb.34.1.327>  
  *Used for:* At 4 °C the axopods of Actinosphaerium retract as their microtubules fall apart; after rewarming they regrow to full length in 30–45 min.
- **[upadhyaya2008]** Upadhyaya, A., Baraban, M., Wong, J., Matsudaira, P., van Oudenaarden, A. & Mahadevan, L. (2008). Power-limited contraction dynamics of Vorticella convallaria: an ultrafast biological spring. Biophysical Journal 94:265–272. <https://softmath.seas.harvard.edu/publication/power-limited-contraction-dynamics-of-vorticella-convallaria-an-ultrafast-biological-spring/>  
  *Used for:* The stalk coils in a few milliseconds; the cell body travels thousands of its own lengths per second.
- **[verworn1888]** Verworn, M. (1888). Biologische Protisten-Studien; Ogden, C. G. (1988) Shell structure and particle selection in Difflugia, Journal of Micropalaeontology 7:233. <https://jm.copernicus.org/articles/7/233/1988/jm-7-233-1988.pdf>  
  *Used for:* Difflugia swallows mineral grains, stores them, and before dividing builds the daughter's shell from them; the grains it is offered change the shell.
- **[vorticellaTelotroch]** Bettighofer, W. Observations on Vorticella (protisten.de), and telotroch studies indexed in the NIES protozoa reference DB. <https://www.protisten.de/protists-def/observation-description-vorticella-binary-fission/> *(secondary)*  
  *Used for:* When conditions become unsuitable a Vorticella grows a back ring of cilia, leaves its stalk as a swimming "telotroch", settles elsewhere and regrows a stalk starting 15–20 min after attaching.
- **[wessenberg1970]** Wessenberg, H. & Antipa, G. (1970). Capture and ingestion of Paramecium by Didinium nasutum. Journal of Protozoology 17:250–270. <https://www.nies.go.jp/chiiki1/protoz/refere/id1999/1170.htm>  
  *Used for:* Didinium captures prey on accidental contact with its snout, firing toxicysts, then swallows the Paramecium whole.
- **[woodruff1912]** Woodruff, L. L. (1912). Observations on the origin and sequence of the protozoan fauna of hay infusions. Journal of Experimental Zoology 12:205–264. <https://lensonleeuwenhoek.net/content/observations-origin-and-sequence-protozoan-fauna-hay-infusions>  
  *Used for:* In hay infusions the dominant forms appear in order: monads, Colpoda, hypotrichs, Paramecium, Vorticella, Amoeba.
