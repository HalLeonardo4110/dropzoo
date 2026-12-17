/* Drop Zoo — research bibliography.
 * Every coded behavior points at one or more of these entries.
 * "checked" = the citation and the finding used here were confirmed against the
 * paper, its abstract, or a reliable index (PMC, publisher, NIES protozoa DB)
 * while this build was made (December 2026). "secondary" = the finding comes
 * from a later paper or review that cites the original.
 */
(function (G) {
  'use strict';
  var DZ = G.DZ = G.DZ || {};

  DZ.REFS = {
    jennings1906: {
      cite: 'Jennings, H. S. (1906). Behavior of the Lower Organisms. Columbia University Press.',
      url: 'https://archive.org/details/behavioroflowero00jenn',
      supports: 'The avoiding reaction: back up, turn, try a new direction ("trial and error").',
      status: 'checked'
    },
    naitoh1969: {
      cite: 'Naitoh, Y. & Eckert, R. (1969). Ionic mechanisms controlling behavioral responses of Paramecium to mechanical stimulation. Science 164:963–965.',
      url: 'https://doi.org/10.1126/science.164.3882.963',
      supports: 'Touching the front opens Ca2+ channels and reverses the cilia; touching the back speeds the cell forward.',
      status: 'checked'
    },
    elices2023: {
      cite: 'Elices, I. … & Brette, R. (2023). An electrophysiological and kinematic model of Paramecium, the "swimming neuron". PLoS Computational Biology 19:e1010899.',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9946239/',
      supports: 'Paramecium swims in spirals at about 1 mm/s; the avoiding reaction is an action potential.',
      status: 'checked'
    },
    tawada1972: {
      cite: 'Tawada, K. & Oosawa, F. (1972). Responses of Paramecium to temperature change. Journal of Protozoology 19:53–57.',
      url: 'https://doi.org/10.1111/j.1550-7408.1972.tb03412.x',
      supports: 'Paramecium gathers near the temperature it was raised at, by reversing more often when things get worse.',
      status: 'secondary'
    },
    machemer1973: {
      cite: 'Machemer, H. & Eckert, R. (1973). Electrophysiological control of reversed ciliary beating in Paramecium. Journal of General Physiology 61:572–587.',
      url: 'https://rupress.org/jgp/article/61/5/572/31196',
      supports: 'Galvanotaxis: in a DC field the cell turns its depolarized front end toward the cathode (−).',
      status: 'checked'
    },
    fok1982: {
      cite: 'Fok, A. K., Lee, Y. & Allen, R. D. (1982). The correlation of digestive vacuole pH and size with the digestive cycle in Paramecium caudatum. Journal of Protozoology 29:409–414.',
      url: 'https://www.nies.go.jp/chiiki1/protoz/refere/id3999/3989.htm',
      supports: 'Food vacuoles acidify from about pH 7 to pH 3 within 5 minutes; indicator-stained yeast changes color.',
      status: 'checked'
    },
    harumoto1991: {
      cite: 'Harumoto, T. & Miyake, A. (1991). Defensive function of trichocysts in Paramecium. Journal of Experimental Zoology 260 (some indexes list 1990).',
      url: 'https://www.nies.go.jp/chiiki1/protoz/refere/id7999/7328.htm',
      supports: 'Trichocyst discharge protects Paramecium from the predator Dileptus; trichocyst-less mutants were eaten 9–45× faster (Harumoto 1994). Didinium is not deterred.',
      status: 'checked'
    },
    gause1934: {
      cite: 'Gause, G. F. (1934). The Struggle for Existence. Williams & Wilkins.',
      url: 'https://archive.org/search?query=gause+struggle+for+existence',
      supports: 'Classic Paramecium–Didinium experiments: the predator usually eats every prey, then starves.',
      status: 'secondary'
    },
    luckinbill1973: {
      cite: 'Luckinbill, L. S. (1973). Coexistence in laboratory populations of Paramecium aurelia and its predator Didinium nasutum. Ecology 54:1320–1327.',
      url: 'https://doi.org/10.2307/1934194',
      supports: 'Thickening the water with methyl cellulose reduced predator–prey contacts and made the two coexist longer, with oscillating populations.',
      status: 'checked'
    },
    wessenberg1970: {
      cite: 'Wessenberg, H. & Antipa, G. (1970). Capture and ingestion of Paramecium by Didinium nasutum. Journal of Protozoology 17:250–270.',
      url: 'https://www.nies.go.jp/chiiki1/protoz/refere/id1999/1170.htm',
      supports: 'Didinium captures prey on accidental contact with its snout, firing toxicysts, then swallows the Paramecium whole.',
      status: 'checked'
    },
    mast1909: {
      cite: 'Mast, S. O. (1909). The reactions of Didinium nasutum with special reference to the feeding habits and the function of trichocysts. Biological Bulletin 16.',
      url: 'https://www.journals.uchicago.edu/toc/bbl/1909/16/3',
      supports: 'Starved Didinium keep dividing and shrink; encystment triggers were debated (food vs. water chemistry).',
      status: 'secondary'
    },
    dexter2019: {
      cite: 'Dexter, J. P., Prabakaran, S. & Gunawardena, J. (2019). A complex hierarchy of avoidance behaviors in a single-cell eukaryote. Current Biology 29.',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7017933/',
      supports: 'Stentor roeseli escalates from bending away, to ciliary reversal, to contraction or detaching; the contract-vs-detach choice behaves like a fair coin toss.',
      status: 'checked'
    },
    rajan2023: {
      cite: 'Rajan, D., Makushok, T. … & Marshall, W. F. (2023). Single-cell analysis of habituation in Stentor coeruleus. Current Biology 33(2):241–251.',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9876600/',
      supports: 'Each Stentor habituates by a single step-like switch in contraction probability; the population curve looks gradual only because cells differ. Rates depend on stimulus force and spacing.',
      status: 'checked'
    },
    kim1984: {
      cite: 'Kim, Prusti, Song & Häder (1984), negative phototaxis and step-up photophobic responses in Stentor coeruleus (NIES protozoa reference DB #409); Song, P.-S., reviews of the stentorin photoreceptor.',
      url: 'https://www.nies.go.jp/chiiki1/protoz/refere/id999/409.htm',
      supports: 'Stentor swims away from light; its action spectrum peaks near 610–620 nm (orange-red), matching the pigment stentorin.',
      status: 'checked'
    },
    marshall2021: {
      cite: 'Marshall, W. F. (2021). Regeneration in Stentor coeruleus. Frontiers in Cell and Developmental Biology 9:753625.',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8511388/',
      supports: 'Cut fragments regenerate if they keep part of the macronucleus; a new oral apparatus forms in about 8 hours (Tartar 1961).',
      status: 'checked'
    },
    upadhyaya2008: {
      cite: 'Upadhyaya, A., Baraban, M., Wong, J., Matsudaira, P., van Oudenaarden, A. & Mahadevan, L. (2008). Power-limited contraction dynamics of Vorticella convallaria: an ultrafast biological spring. Biophysical Journal 94:265–272.',
      url: 'https://softmath.seas.harvard.edu/publication/power-limited-contraction-dynamics-of-vorticella-convallaria-an-ultrafast-biological-spring/',
      supports: 'The stalk coils in a few milliseconds; the cell body travels thousands of its own lengths per second.',
      status: 'checked'
    },
    vorticellaTelotroch: {
      cite: 'Bettighofer, W. Observations on Vorticella (protisten.de), and telotroch studies indexed in the NIES protozoa reference DB.',
      url: 'https://www.protisten.de/protists-def/observation-description-vorticella-binary-fission/',
      supports: 'When conditions become unsuitable a Vorticella grows a back ring of cilia, leaves its stalk as a swimming "telotroch", settles elsewhere and regrows a stalk starting 15–20 min after attaching.',
      status: 'secondary'
    },
    mathijssen2019: {
      cite: 'Mathijssen, A. J. T. M., Culver, J., Bhamla, M. S. & Prakash, M. (2019). Collective intercellular communication through ultra-fast hydrodynamic trigger waves. Nature 571.',
      url: 'https://doi.org/10.1038/s41586-019-1387-9',
      supports: 'Spirostomum shortens by ~50–60% in milliseconds; the flow it makes can trigger neighbors, so contraction waves race through dense groups at ~0.25 m/s but die out below a critical density.',
      status: 'checked'
    },
    delong2023: {
      cite: 'DeLong, J. P., Van Etten, J. L., Al-Ameeli, Z., Agarkova, I. V. & Dunigan, D. D. (2023). The consumption of viruses returns energy to food chains. PNAS 120:e2215000120.',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9910503/',
      supports: 'Halteria grew ~15-fold in 2 days on chloroviruses alone while virus numbers fell up to 100-fold; without viruses it did not grow.',
      status: 'checked'
    },
    gilbert1994: {
      cite: 'Gilbert, J. J. (1994). Jumping behavior in the oligotrich ciliates Strobilidium velox and Halteria grandinella, and its significance as a defense against rotifer predators. Microbial Ecology 27:189–200.',
      url: 'https://link.springer.com/article/10.1007/BF00165817',
      supports: 'Undisturbed Halteria jump about 8 times a minute at up to 3.7 mm/s, and jump after meeting predators; jumping is metabolically expensive.',
      status: 'checked'
    },
    flaum2024: {
      cite: 'Flaum, E. & Prakash, M. (2024). Curved crease origami and topological singularities enable hyperextensibility of L. olor. Science (7 June 2024).',
      url: 'https://sciencenews.org/article/protist-neck-origami-unfold-lacrymaria',
      supports: 'Lacrymaria olor unfolds a pleated "neck" to roughly 30× its body length and pulls it back, in cycles under 30 seconds.',
      status: 'checked'
    },
    woodruff1912: {
      cite: 'Woodruff, L. L. (1912). Observations on the origin and sequence of the protozoan fauna of hay infusions. Journal of Experimental Zoology 12:205–264.',
      url: 'https://lensonleeuwenhoek.net/content/observations-origin-and-sequence-protozoan-fauna-hay-infusions',
      supports: 'In hay infusions the dominant forms appear in order: monads, Colpoda, hypotrichs, Paramecium, Vorticella, Amoeba.',
      status: 'checked'
    },
    colpodaCysts: {
      cite: 'Colpoda encystment studies in the Journal of Protozoology Research (2005–2019), reviewed in Frontiers in Microbiology 13:785502 (2022).',
      url: 'https://www.frontiersin.org/articles/10.3389/fmicb.2022.785502/full',
      supports: 'Colpoda forms tough resting cysts when starved, dried or crowded, and reproductive cysts when well fed; cysts survive drying and temperature extremes.',
      status: 'secondary'
    },
    buonanno2014: {
      cite: 'Buonanno, F. et al. (2014). Chemical offense by means of toxicysts in the freshwater ciliate, Coleps hirtus. Journal of Eukaryotic Microbiology 61.',
      url: 'https://doi.org/10.1111/jeu.12106',
      supports: 'Coleps fires toxicysts clustered around its mouth; the discharge is toxic to other ciliates and essential for its predation.',
      status: 'checked'
    },
    kuhlmann1985: {
      cite: 'Kuhlmann, H.-W. & Heckmann, K. (1985). Interspecific morphogens regulating prey–predator relationships in protozoa. Science 227:1347–1349.',
      url: 'https://doi.org/10.1126/science.227.4692.1347',
      supports: 'Water from predators (Lembadion) makes Euplotes octocarinatus grow side "wings" within hours, without dividing, which blocks engulfment.',
      status: 'checked'
    },
    gieseZeuthen1949: {
      cite: 'Giese, A. C. & Zeuthen, E. (1949). Photooxidations in pigmented Blepharisma. Journal of General Physiology.',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2147171/',
      supports: 'Strong light kills pink Blepharisma during a burst of oxygen use; cells bleached first in dim light survive.',
      status: 'checked'
    },
    matsuoka1992: {
      cite: 'Matsuoka, T. et al. (1992). Action spectra for step-up photophobic response in Blepharisma.',
      url: 'https://www.nies.go.jp/chiiki1/protoz/refere/id999/906.htm',
      supports: 'Blepharisma reverses when light suddenly increases (step-up photophobic response) and gathers in dark areas; the pink pigment is the sensor.',
      status: 'checked'
    },
    giese1938: {
      cite: 'Giese, A. C. (1938). Cannibalism and gigantism in Blepharisma. Transactions of the American Microscopical Society 57:245–255.',
      url: 'https://doi.org/10.2307/3222693',
      supports: 'Some Blepharisma become giant cannibals that eat smaller cells, including their own species.',
      status: 'secondary'
    },
    fenchel1984: {
      cite: 'Fenchel, T. & Finlay, B. J. (1984). Geotaxis in the ciliated protozoon Loxodes. Journal of Experimental Biology 110:17–33.',
      url: 'https://typeset.io/pdf/geotaxis-in-the-ciliated-protozoon-loxodes-1smjx5y9gh.pdf',
      supports: 'Loxodes senses gravity with its Müller bodies; oxygen changes its gravity response so cells collect in a low-oxygen layer.',
      status: 'checked'
    },
    loxodesO2: {
      cite: 'Graviresponses of gliding and swimming Loxodes using step transition to weightlessness (1998); Fenchel, T. & Finlay, B. J. (1986). Photobehavior of the ciliated protozoon Loxodes.',
      url: 'https://link.springer.com/article/10.1007/BF00213074',
      supports: 'At ≥40% air saturation Loxodes shows positive gravitaxis (goes down); it prefers below ~5% saturation and avoids light.',
      status: 'secondary'
    },
    bruce1956: {
      cite: 'Bruce, V. G. & Pittendrigh, C. S. (1956). Temperature independence in a unicellular "clock". PNAS 42:676–682.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/?term=Temperature+independence+in+a+unicellular+clock',
      supports: 'Euglena\'s response to light rises and falls on a ~24-hour rhythm that keeps running in constant conditions and barely changes with temperature.',
      status: 'checked'
    },
    hader2017: {
      cite: 'Häder, D.-P. & Iseki, M. (2017). Photomovement in Euglena. In Euglena: Biochemistry, Cell and Molecular Biology, Springer, 207–235.',
      url: 'https://rd.springer.com/chapter/10.1007/978-3-319-54910-1_11',
      supports: 'Euglena swims toward weak light and away from strong light, swims up in darkness (negative gravitaxis), and its photoreceptor is a blue-light adenylyl cyclase; speeds 60–90 µm/s.',
      status: 'checked'
    },
    drescher2010: {
      cite: 'Drescher, K., Goldstein, R. E. & Tuval, I. (2010). Fidelity of adaptive phototaxis. PNAS 107:11171–11176.',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2895142/',
      supports: 'Volvox steers toward light because each surface cell briefly slows its flagella when lit while the colony spins; spin rate is tuned to the response.',
      status: 'checked'
    },
    drescher2009: {
      cite: 'Drescher, K., Leptos, K. C., Tuval, I., Ishikawa, T., Pedley, T. J. & Goldstein, R. E. (2009). Dancing Volvox: hydrodynamic bound states of swimming algae. Physical Review Letters 102:168101.',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4833199/',
      supports: 'Volvox colonies are bottom-heavy (daughter colonies sit at the back), swim upward and spin about 1 radian per second.',
      status: 'checked'
    },
    peranema1934: {
      cite: 'Archiv für Protistenkunde 81:308–317 (1934), on ingestion in Peranema, citing Brown (1930); Leander, B. S. et al., Euglenida (Tree of Life web project).',
      url: 'https://www.zobodat.at/pdf/Archiv-fuer-Protistenkunde_81_1934_0308-0317.pdf',
      supports: 'Colorless Peranema glides with its flagellum held forward and swallows Euglena and other flagellates using a rod-stiffened feeding apparatus.',
      status: 'secondary'
    },
    caron1993: {
      cite: 'Caron, D. A., Sanders, R. W., Lim, E. L. et al. (1993). Light-dependent phagotrophy in the freshwater mixotrophic chrysophyte Dinobryon cylindricum. Microbial Ecology 25:93–111.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/24189708/',
      supports: 'Dinobryon needs light to live, eats bacteria only in the light, grows poorly without bacteria, and dies in continuous darkness even with bacteria.',
      status: 'checked'
    },
    heaney1980: {
      cite: 'Heaney, S. I. & Talling, J. F. (1980). Dynamic aspects of dinoflagellate distribution patterns in a small productive lake. Journal of Ecology 68:75–94.',
      url: 'https://core.ac.uk/download/11020629.pdf',
      supports: 'Ceratium hirundinella migrates up and down each day, positioning itself in a favorable light layer.',
      status: 'checked'
    },
    delafuente2019: {
      cite: 'De la Fuente, I. M. et al. (2019). Evidence of conditioned behavior in amoebae. Nature Communications 10:3690.',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6695432/',
      supports: 'Amoeba proteus crawls toward the cathode in a ~300 mV/mm field; after 30 min with a food peptide at the anode, 53% were "induced"; 82% of those then crawled to the anode in the field alone, for 44 ± 22 min on average. Cells move about 300 µm/min.',
      status: 'checked'
    },
    schaeffer1917: {
      cite: 'Schaeffer, A. A. (1917), Biological Bulletin, on reactions of amoebae to light; Mast, S. O. (1911). Light and the Behavior of Organisms.',
      url: 'https://penbay.org/usfc/amoebas_1917_light.pdf',
      supports: 'Amoeba and Pelomyxa react negatively to intense light.',
      status: 'checked'
    },
    pelomyxa2023: {
      cite: 'Hydrogenotrophic methanogenesis is the key process in the obligately syntrophic consortium of the anaerobic ameba Pelomyxa schiedti (2023). The ISME Journal (PMC10579272).',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10579272/',
      supports: 'Pelomyxa are giant anaerobic/microaerobic mud amoebae without classic mitochondria that depend on symbiotic prokaryotes.',
      status: 'checked'
    },
    ogden1991: {
      cite: 'Ogden, C. G. (1991), Journal of Protozoology note on natural gas vacuoles in Arcella discoides; Cicak, A., McLaughlin, J. J. A. & Wittenberg, J. B. (1963). Oxygen in the gas vacuole of the rhizopod protozoan Arcella. Nature 199:983–985.',
      url: 'https://link.springer.com/article/10.1038/199983a0',
      supports: 'Arcella can make gas vacuoles that lift it off the bottom (floating upside down) and help it turn over; the gas contains oxygen.',
      status: 'checked'
    },
    verworn1888: {
      cite: 'Verworn, M. (1888). Biologische Protisten-Studien; Ogden, C. G. (1988) Shell structure and particle selection in Difflugia, Journal of Micropalaeontology 7:233.',
      url: 'https://jm.copernicus.org/articles/7/233/1988/jm-7-233-1988.pdf',
      supports: 'Difflugia swallows mineral grains, stores them, and before dividing builds the daughter\'s shell from them; the grains it is offered change the shell.',
      status: 'checked'
    },
    tilney1967: {
      cite: 'Tilney, L. G. & Porter, K. R. (1967). Studies on the microtubules in Heliozoa II. The effect of low temperature on these structures in the formation and maintenance of the axopodia. Journal of Cell Biology 34:327–343.',
      url: 'https://doi.org/10.1083/jcb.34.1.327',
      supports: 'At 4 °C the axopods of Actinosphaerium retract as their microtubules fall apart; after rewarming they regrow to full length in 30–45 min.',
      status: 'checked'
    },
    patterson1981: {
      cite: 'Patterson, D. J. & Hausmann, K. (1981). Feeding by Actinophrys sol (NIES protozoa reference DB #791).',
      url: 'https://www.nies.go.jp/chiiki1/protoz/refere/id999/791.htm',
      supports: 'Prey that touches the sticky axopods is held and enclosed in a food vacuole within about 20 minutes.',
      status: 'checked'
    },
    niess1981: {
      cite: 'Niess, D., Reisser, W. & Wiessner, W. (1981). The role of endosymbiotic algae in photoaccumulation of green Paramecium bursaria. Planta; Cronkite, D. L. & van den Brink, S. (1981), J. Exp. Zool.; Iwatsuki, K. & Naitoh, Y. (1982), J. Exp. Biol.',
      url: 'https://ouci.dntb.gov.ua/works/45kwAWk9',
      supports: 'Green P. bursaria reverses when it swims out of light (step-down response), so it gathers in light; algae-free cells do not; blue light works better than red.',
      status: 'checked'
    },
    finlay2002: {
      cite: 'Finlay, B. J. (2002). Global dispersal of free-living microbial eukaryote species. Science 296:1061–1063.',
      url: 'https://www.nies.go.jp/chiiki1/protoz/refere/id6999/6798.htm',
      supports: 'Most free-living protist species have huge populations and spread worldwide, which is why the same species turn up in Illinois ponds and European lakes (some researchers dispute how universal this is).',
      status: 'checked'
    },
    ildnrVolo: {
      cite: 'Illinois Department of Natural Resources. Volo Bog State Natural Area; Illinois peatland habitat guide.',
      url: 'https://dnr.illinois.gov/parks/park.volobog.html',
      supports: 'Volo Bog, a few miles from Wauconda, is Illinois\'s only open-water quaking bog: acidic, sphagnum-rich water.',
      status: 'checked'
    }
  };

  // Honest labels shown in the field guide next to every number or behavior.
  DZ.EVIDENCE = {
    documented: 'Documented in the cited research and coded to match it.',
    simplified: 'Documented, but the simulation uses a simpler rule than the real cell.',
    estimate: 'An approximate value from general protozoology sources; check before quoting.'
  };
})(typeof window !== 'undefined' ? window : globalThis);
