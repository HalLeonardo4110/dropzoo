/* Drop Zoo — the 25 species.
 * Units: lengths in micrometers (µm), speeds in µm/s, time in seconds unless
 * named "hours". Behavior parameters (b) drive the simulation; life
 * parameters (life) drive feeding, growth and division. Text tiers unlock
 * with the student's level. Every spot-able behavior lists its sources (refs.js).
 */
(function (G) {
  'use strict';
  var DZ = G.DZ = G.DZ || {};

  DZ.LEVELS = [
    { id: 'explorer', name: 'Curious Explorer', xp: 0, icon: '🔎' },
    { id: 'detective', name: 'Pond Detective', xp: 150, icon: '🕵️' },
    { id: 'microscopist', name: 'Microscopist', xp: 400, icon: '🔬' },
    { id: 'researcher', name: 'Field Researcher', xp: 800, icon: '📓' },
    { id: 'naturalist', name: 'Naturalist', xp: 1500, icon: '🌿' }
  ];

  var PREY_CILIATES = ['paramecium_caudatum', 'paramecium_bursaria', 'colpoda_cucullus', 'halteria_grandinella'];

  DZ.SPECIES = [
    {
      id: 'paramecium_caudatum', name: 'Paramecium caudatum', nick: 'The Slipper', group: 'Ciliate',
      len: 200, wid: 55, color: '#d8c49a', draw: 'paramecium',
      habitats: { lakewood: 3, ditch: 3, hay: 4, bangs: 1 },
      where: 'Slow, leafy water: marsh edges at Lakewood Forest Preserve, roadside ditches, or a jar of pond water with a little hay.',
      b: { mode: 'swim', speed: 1000, rot: 0.15, steer: 2.5, spont: 0.05, arTh: 0.05, arRev: 0.35,
        tPref: 24, tMin: 2, tMax: 38, tW: 0.05, o2Lo: 15, o2Hi: 100, o2W: 0.4, grav: 0.25, galv: 1.0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 },
        chem: { acid: 1.2, salt: -1.6, kcl: -1.2, bact: 0.5 }, mech: 'paramecium', acclimate: true },
      life: { dbl: 12, metab: 0.03, eat: { bact: 1 } },
      spots: [
        { id: 'avoid', label: 'Avoiding reaction', refs: ['jennings1906', 'naitoh1969'], ev: 'documented' },
        { id: 'escape', label: 'Escape dash (touched at the back)', refs: ['naitoh1969'], ev: 'documented' },
        { id: 'galvano', label: 'Swims toward the − electrode', refs: ['machemer1973'], ev: 'documented' },
        { id: 'trichocyst', label: 'Trichocyst fireworks', refs: ['harumoto1991'], ev: 'documented' },
        { id: 'vacuole', label: 'Food vacuole changes color', refs: ['fok1982'], ev: 'simplified' },
        { id: 'divide', label: 'Binary fission', refs: ['elices2023'], ev: 'simplified' }
      ],
      numbers: [['Length', '~200 µm', 'documented'], ['Swimming speed', '~1 mm/s (5 body lengths per second)', 'documented'], ['Divides', 'about every 12 h when warm and well fed', 'estimate']],
      tiers: {
        explorer: 'Paramecium is shaped like the sole of a slipper and covered in thousands of tiny hairs called cilia that row like oars. It spins as it swims, so its path is a corkscrew. It eats bacteria — millions of them.',
        detective: 'Find the oral groove, a funnel on one side that sweeps bacteria into the cell, where they are sealed into food vacuoles. Two star-shaped contractile vacuoles pump out extra water so the cell does not burst. When it bumps into something it backs up, turns and tries again: the avoiding reaction.',
        microscopist: 'About 0.2 mm long and swimming about 1 mm per second. The avoiding reaction is an electrical event: calcium rushes in through channels in the cilia and flips the direction they beat. Touch the front and it reverses; touch the back and it dashes forward.',
        researcher: 'H. S. Jennings (1906) called the avoiding reaction "trial and error". Naitoh & Eckert (1969) showed why: pushing on the front lets calcium in (reverse!) and pushing on the back lets potassium out (speed up!). Paramecium cannot steer straight to food. It collects in good places by reversing more often whenever conditions get worse — that is also how it finds the temperature it was raised at (Tawada & Oosawa 1972).',
        naturalist: 'A key bacteria-eater in ponds and in wastewater plants, and food for Didinium, Dileptus and amoebae. Its trichocysts (tiny harpoons under the surface) protect it from Dileptus but not from Didinium. Open question: how much of Paramecium behavior is "deciding" and how much is simple reaction?'
      },
      quiz: { q: 'A Paramecium is touched at its BACK end. What does it do?', choices: ['Backs up and turns', 'Speeds forward', 'Curls into a ball', 'Nothing at all'], a: 1, why: 'Naitoh & Eckert (1969): the back membrane lets potassium out, which makes the cilia beat faster forward.' }
    },
    {
      id: 'paramecium_bursaria', name: 'Paramecium bursaria', nick: 'The Green Partner', group: 'Ciliate',
      len: 120, wid: 62, color: '#8fbf6a', draw: 'bursaria',
      habitats: { volo: 3, lakewood: 3, bangs: 2 },
      where: 'Clear, sunny, plant-filled pond edges. Bog-type water like Volo Bog suits it, but collecting inside a State Natural Area needs a permit: sample a school pond instead.',
      b: { mode: 'swim', speed: 600, rot: 0.18, steer: 2.2, spont: 0.05, arTh: 0.05, arRev: 0.3,
        tPref: 24, tMin: 3, tMax: 36, tW: 0.05, o2Lo: 15, o2Hi: 100, o2W: 0.3, grav: 0.2, galv: 1.0,
        light: { r: 0.45, g: 0.5, b: 1, q: 1.3, taxis: 0 },
        chem: { acid: 0.6, salt: -1.5, kcl: -1.2, bact: 0.4 }, mech: 'paramecium' },
      life: { dbl: 24, metab: 0.025, eat: { bact: 0.5, photo: 0.7 } },
      spots: [
        { id: 'shadow', label: 'Reverses at the edge of a shadow', refs: ['niess1981'], ev: 'documented' },
        { id: 'avoid', label: 'Avoiding reaction', refs: ['jennings1906'], ev: 'documented' },
        { id: 'galvano', label: 'Swims toward the − electrode', refs: ['machemer1973'], ev: 'simplified' },
        { id: 'divide', label: 'Binary fission (algae shared between daughters)', refs: ['niess1981'], ev: 'simplified' }
      ],
      numbers: [['Length', '~120 µm', 'documented'], ['Algae inside', 'hundreds of Chlorella cells', 'documented'], ['Best light for gathering', 'blue works better than red', 'documented']],
      tiers: {
        explorer: 'This Paramecium is green because hundreds of tiny algae called Chlorella live inside it. The algae make sugar from sunlight and share it. The Paramecium gives them a safe home that moves to the light.',
        detective: 'Each green dot inside is a whole living alga. Shine a spotlight into the tank and watch green Paramecium collect in the bright spot.',
        microscopist: 'About 120 µm long and plumper than P. caudatum. When it swims out of light into shade it does an avoiding reaction (a "step-down" response), so it ends up trapped in the light. Blue light triggers this better than red.',
        researcher: 'Niess, Reisser & Wiessner (1981) found green P. bursaria gather in light but algae-free cells never do: the partners change the host\'s behavior. Cronkite & van den Brink (1981) saw cells reverse right as they left a light spot.',
        naturalist: 'A living example of endosymbiosis, the same kind of partnership that gave plant cells their chloroplasts long ago. Algae-free cells can be re-infected with Chlorella, so scientists use it to study how partnerships begin.'
      },
      quiz: { q: 'Why do green P. bursaria end up crowded in a spot of light?', choices: ['They swim straight toward the lamp', 'They reverse whenever they swim out into shade', 'Light makes them divide faster', 'The lamp\'s heat attracts them'], a: 1, why: 'The step-down photophobic response traps them in light (Niess et al. 1981; Cronkite & van den Brink 1981).' }
    },
    {
      id: 'colpoda_cucullus', name: 'Colpoda cucullus', nick: 'The Pioneer', group: 'Ciliate',
      len: 70, wid: 45, color: '#c9b386', draw: 'colpoda',
      habitats: { hay: 5, ditch: 2, lakewood: 1 },
      where: 'Soil, moss and dead leaves anywhere in Wauconda, even dry ones. Its cysts blow around in dust. Soak dry leaves or hay in water and Colpoda is usually first to appear.',
      b: { mode: 'swim', speed: 300, rot: 0.3, steer: 2, spont: 0.08, arTh: 0.06, arRev: 0.25,
        tPref: 22, tMin: 1, tMax: 37, tW: 0.04, o2Lo: 10, o2Hi: 100, o2W: 0.3, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { bact: 0.8, salt: -1, acid: 0.3 }, mech: 'avoid' },
      life: { dbl: 5, metab: 0.06, eat: { bact: 1 }, cyst: { starve: 0.22, crowd: 14, repro: true } },
      spots: [
        { id: 'encyst', label: 'Forms a resting cyst', refs: ['colpodaCysts'], ev: 'documented' },
        { id: 'excyst', label: 'Hatches from a cyst', refs: ['colpodaCysts'], ev: 'documented' },
        { id: 'reprocyst', label: 'Divides inside a reproductive cyst', refs: ['colpodaCysts'], ev: 'simplified' }
      ],
      numbers: [['Length', '~50–100 µm', 'documented'], ['Divides', 'every ~5 h with plenty of bacteria', 'estimate'], ['Cyst triggers', 'starvation, drying, crowding', 'documented']],
      tiers: {
        explorer: 'Colpoda is shaped like a kidney bean. When food runs out or the water dries up, it rolls into a ball, builds a tough shell called a cyst, and waits — maybe for years.',
        detective: 'Look for the notch on one side where the mouth is. Cysts are round, thick-walled and do not move. When food is plentiful Colpoda also divides inside a thin cyst, making several babies at once.',
        microscopist: 'About 50–100 µm long. Resting cysts survive drying and hot or cold temperatures. Crowding alone can trigger encystment, even crowding with non-living particles.',
        researcher: 'Woodruff (1912) watched hay infusions day after day and found a reliable order: tiny flagellates ("monads"), then Colpoda, then hypotrichs, Paramecium, Vorticella and finally Amoeba. Colpoda wins the early race because it hatches and divides fast.',
        naturalist: 'Colpoda is mostly a soil ciliate, living in thin films of water around soil grains where drying out is a daily danger. Cysts make it one of the most widespread living things on Earth.'
      },
      quiz: { q: 'In Woodruff\'s 1912 hay infusions, which of these dominated FIRST?', choices: ['Amoeba', 'Vorticella', 'Colpoda', 'Paramecium'], a: 2, why: 'Monads, then Colpoda, then hypotrichs, Paramecium, Vorticella, Amoeba (Woodruff 1912).' }
    },
    {
      id: 'stentor_coeruleus', name: 'Stentor coeruleus', nick: 'The Blue Trumpet', group: 'Ciliate',
      len: 1000, wid: 260, color: '#3d7fd6', draw: 'stentor',
      habitats: { lakewood: 3, bangs: 2, volo: 2 },
      where: 'Attached to plant stems and dead leaves in clean, still ponds: Lakewood Forest Preserve ponds and the weedy shallows of Bangs Lake. Big enough to see as a blue speck with a hand lens.',
      b: { mode: 'sessile', speed: 500, rot: 0.2, steer: 1.5, spont: 0.03, arTh: 0.08, arRev: 0.6,
        tPref: 20, tMin: 2, tMax: 32, tW: 0.04, o2Lo: 20, o2Hi: 100, o2W: 0.4, grav: 0, galv: 0,
        light: { r: 1, g: 0.55, b: 0.25, q: -1.0, taxis: -0.9 },
        chem: { bact: 0.3, salt: -1 }, mech: 'stentor' },
      life: { dbl: 36, metab: 0.02, eat: { bact: 0.6, algae: 0.6 }, prey: ['halteria_grandinella', 'colpoda_cucullus'], preyGain: 0.25, handle: 20, sated: 0.15 },
      spots: [
        { id: 'contract', label: 'Contracts into a ball', refs: ['rajan2023'], ev: 'documented' },
        { id: 'habituate', label: 'Ignores a tap (habituated)', refs: ['rajan2023'], ev: 'documented' },
        { id: 'fleelight', label: 'Lets go and swims away from light', refs: ['kim1984'], ev: 'documented' },
        { id: 'regenerate', label: 'Regenerates after being cut', refs: ['marshall2021'], ev: 'simplified' }
      ],
      numbers: [['Length (extended)', '~1 mm or more', 'documented'], ['Most disturbing light', 'orange-red, ~610 nm', 'documented'], ['New mouth after cutting', '~8 hours', 'documented']],
      tiers: {
        explorer: 'Stentor is a giant single cell shaped like a trumpet, big enough to see without a microscope. It holds onto a plant with its "foot" and uses a crown of cilia to whirl food into its mouth. Poke it and — snap! — it shrinks into a ball.',
        detective: 'The blue color comes from a pigment called stentorin, in stripes down the cell. The crown is a ring of fused cilia (membranelles). The nucleus is a long chain of beads. Stentor can let go and swim, pear-shaped.',
        microscopist: 'Extended cells reach about 1 mm. Stentor swims away from light, and its blue pigment is the light sensor: it is most sensitive to orange-red light near 610 nm, so red light bothers it more than blue. Cut one in half and each half that keeps a piece of nucleus rebuilds a whole cell; a new mouth takes about 8 hours.',
        researcher: 'Rajan et al. (2023) tapped Stentor over and over with a machine. Cells stopped contracting, but not gradually: each one switched suddenly from "responsive" to "ignoring", and different cells switched at different times. Stronger taps made habituation slower.',
        naturalist: 'Stentor is a model for regeneration and for "learning" inside a single cell. It eats bacteria, algae and even small ciliates. Open question: where in one cell is a memory kept?'
      },
      quiz: { q: 'In Rajan et al. (2023), how did single Stentor cells habituate to repeated taps?', choices: ['Each became a little less likely to contract with every tap', 'Each suddenly switched from responsive to ignoring', 'They never habituated', 'Only weak taps caused contraction'], a: 1, why: 'Habituation was a step-like switch in each cell; the population curve looked gradual because cells differ.' }
    },
    {
      id: 'stentor_roeseli', name: 'Stentor roeseli', nick: 'The Decision Maker', group: 'Ciliate',
      len: 600, wid: 150, color: '#ece5cf', draw: 'roeseli',
      habitats: { lakewood: 2, bangs: 2 },
      where: 'Clear, plant-rich ponds. It sits inside a loose jelly tube on stems and leaves.',
      b: { mode: 'sessile', speed: 400, rot: 0.2, steer: 1.5, spont: 0.03, arTh: 0.08, arRev: 0.5,
        tPref: 20, tMin: 2, tMax: 32, tW: 0.04, o2Lo: 20, o2Hi: 100, o2W: 0.3, grav: 0, galv: 0,
        light: { r: 0.3, g: 0.3, b: 0.3, q: -0.2, taxis: 0 }, chem: { bact: 0.3 }, mech: 'roeseli' },
      life: { dbl: 36, metab: 0.02, eat: { bact: 0.7, algae: 0.5 } },
      spots: [
        { id: 'bend', label: 'Bends away', refs: ['dexter2019'], ev: 'documented' },
        { id: 'ciliarev', label: 'Reverses cilia to blow particles away', refs: ['dexter2019'], ev: 'documented' },
        { id: 'contract', label: 'Contracts into its tube', refs: ['dexter2019'], ev: 'documented' },
        { id: 'detach', label: 'Detaches and swims away', refs: ['dexter2019'], ev: 'documented' }
      ],
      numbers: [['Length (extended)', '~0.5–1 mm', 'estimate'], ['Contract vs. detach', 'like a fair coin toss', 'documented']],
      tiers: {
        explorer: 'This pale cousin of the blue Stentor lives in a soft tube stuck to plants. When something annoys it, it tries one trick, then another, then another — almost like it is making decisions.',
        detective: 'Watch the steps: bend away → flip its cilia to blow particles out → contract into its tube → let go and swim off. Not every cell uses every step, or in the same order.',
        microscopist: 'Roughly 0.5–1 mm when stretched out. It is colorless, so unlike the blue Stentor it is not a strong light-avoider here.',
        researcher: 'Jennings described this "hierarchy of avoidance" in the early 1900s. Later scientists using the blue Stentor could not repeat it, so it was doubted for decades. Dexter, Prabakaran & Gunawardena (2019) used the right species, S. roeseli, with tiny plastic beads, and confirmed it. The choice between contracting and detaching looked like a fair coin toss.',
        naturalist: 'This study shows why the species name matters: a "failed replication" was really a different organism. Detaching is costly — it must find a new home and build a new tube — so it comes last.'
      },
      quiz: { q: 'Why did earlier scientists fail to repeat Jennings\'s Stentor experiment?', choices: ['They used a different Stentor species', 'Their microscopes were too weak', 'Stentor had evolved since 1906', 'They used too much light'], a: 0, why: 'They used Stentor coeruleus; Dexter et al. (2019) used S. roeseli, the species Jennings studied.' }
    },
    {
      id: 'vorticella_convallaria', name: 'Vorticella convallaria', nick: 'Bell on a Spring', group: 'Ciliate',
      len: 60, wid: 48, color: '#dfe9e2', draw: 'vorticella',
      habitats: { hay: 3, bangs: 3, lakewood: 3 },
      where: 'On almost anything that sits in water: duckweed roots, snail shells and sticks in Bangs Lake. Often in clusters.',
      b: { mode: 'sessile', speed: 400, rot: 0.25, steer: 1.8, spont: 0.02, arTh: 0.08, arRev: 0.3, stalk: 220,
        tPref: 22, tMin: 2, tMax: 35, tW: 0.04, o2Lo: 20, o2Hi: 100, o2W: 0.4, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { bact: 0.6 }, mech: 'vorticella' },
      life: { dbl: 10, metab: 0.04, eat: { bact: 1 } },
      spots: [
        { id: 'spring', label: 'Stalk snaps into a coil', refs: ['upadhyaya2008'], ev: 'documented' },
        { id: 'telotroch', label: 'Leaves its stalk and swims (telotroch)', refs: ['vorticellaTelotroch'], ev: 'documented' },
        { id: 'settle', label: 'Settles and grows a new stalk', refs: ['vorticellaTelotroch'], ev: 'documented' }
      ],
      numbers: [['Bell width', '~50–60 µm', 'documented'], ['Snap time', 'a few milliseconds', 'documented'], ['Stalk regrowth starts', '15–20 min after settling', 'documented']],
      tiers: {
        explorer: 'Vorticella looks like an upside-down bell on a stretchy stalk. Its cilia make a whirlpool that pulls in bacteria. If anything bumps it, the stalk coils like a spring, faster than you can blink.',
        detective: 'Look for the ring of cilia around the bell\'s rim and the coiled stalk after it springs back. If its spot gets bad it grows a ring of cilia at its back end, lets go of the stalk and swims off as a "telotroch".',
        microscopist: 'The bell is about 50–60 µm across. The stalk spring (the spasmoneme) shortens in a few milliseconds: the bell travels thousands of its own lengths per second. Stretching back out takes seconds.',
        researcher: 'Upadhyaya et al. (2008) filmed Vorticella at high speed in thicker and thicker fluids. The snap is limited by power, not force: an actively contracting spring, triggered by calcium, does the work.',
        naturalist: 'Vorticella are filter feeders that clean water; they are common in sewage-treatment tanks. Engineers study the spasmoneme as a model for tiny engines.'
      },
      quiz: { q: 'What drives the Vorticella stalk\'s snap?', choices: ['Muscle cells', 'A calcium-triggered contractile spring (the spasmoneme)', 'An air bubble', 'Water pressure'], a: 1, why: 'The spasmoneme is an active, calcium-triggered spring (Upadhyaya et al. 2008).' }
    },
    {
      id: 'didinium_nasutum', name: 'Didinium nasutum', nick: 'The Gobbler', group: 'Ciliate',
      len: 120, wid: 90, color: '#cbbb9e', draw: 'didinium',
      habitats: { hay: 2, lakewood: 2 },
      where: 'Wherever Paramecium is plentiful: leafy ponds at Lakewood Forest Preserve, hay infusions. It often shows up after a Paramecium boom.',
      b: { mode: 'swim', speed: 1100, rot: 0.6, steer: 2, spont: 0.12, arTh: 0.1, arRev: 0.3,
        tPref: 22, tMin: 3, tMax: 34, tW: 0.04, o2Lo: 15, o2Hi: 100, o2W: 0.3, grav: 0.1, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { salt: -1 }, mech: 'avoid' },
      life: { dbl: 8, metab: 0.08, eat: {}, prey: ['paramecium_caudatum', 'paramecium_bursaria'], preyGain: 0.55, capture: 0.9, handle: 90, sated: 2, cyst: { starve: 0.2 } },
      spots: [
        { id: 'capture', label: 'Swallows a Paramecium whole', refs: ['wessenberg1970'], ev: 'documented' },
        { id: 'divide', label: 'Divides after eating', refs: ['gause1934'], ev: 'simplified' },
        { id: 'encyst', label: 'Forms a cyst when prey runs out', refs: ['mast1909'], ev: 'simplified' }
      ],
      numbers: [['Length', '~100–150 µm', 'documented'], ['Swimming speed', '~1 mm/s', 'estimate'], ['Swallowing a Paramecium', '1–2 minutes', 'estimate']],
      tiers: {
        explorer: 'Didinium is a barrel-shaped hunter that eats Paramecium, which can be bigger than Didinium! It swallows its prey whole, like a snake swallowing an egg.',
        detective: 'Look for the snout (proboscis) at the front and two belts of cilia. It does not track prey; it zooms around until it bumps into one.',
        microscopist: 'About 100–150 µm long. When the snout touches a Paramecium it fires two kinds of darts at once: short ones that stick and long toxicysts that pierce. Then its mouth opens wide and the prey is pulled in.',
        researcher: 'Gause (1934) put Didinium with Paramecium: the predator ate them all, then starved. Luckinbill (1973) thickened the water with methyl cellulose so they met less often, and the two survived together far longer, with populations rising and falling in cycles.',
        naturalist: 'Didinium is a specialist that needs Paramecium. Starved cells keep dividing into smaller cells and may form cysts, though what triggers encystment has been debated since 1909 (Mast). Paramecium trichocysts do not stop it.'
      },
      quiz: { q: 'In Luckinbill\'s (1973) experiment, what helped predator and prey coexist longer?', choices: ['Adding more light', 'Thickening the water so they met less often', 'Adding more predators', 'Keeping the water cold'], a: 1, why: 'Methyl cellulose reduced contacts between Didinium and Paramecium.' }
    },
    {
      id: 'lacrymaria_olor', name: 'Lacrymaria olor', nick: 'The Swan', group: 'Ciliate',
      len: 55, wid: 22, color: '#ece7d4', draw: 'lacrymaria',
      habitats: { bangs: 2, lakewood: 2, ditch: 2 },
      where: 'Among bottom detritus and algae in ponds and ditches. Easy to miss until the neck shoots out.',
      b: { mode: 'swim', speed: 220, rot: 0.5, steer: 1.5, spont: 0.05, arTh: 0.08, arRev: 0.3, neck: 1100,
        tPref: 20, tMin: 2, tMax: 32, tW: 0.04, o2Lo: 10, o2Hi: 100, o2W: 0.3, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { bact: 0.2, salt: -1 }, mech: 'avoid' },
      life: { dbl: 24, metab: 0.04, eat: {}, prey: ['colpoda_cucullus', 'halteria_grandinella', 'euglena_gracilis', 'peranema_trichophorum'], preyGain: 0.35, capture: 0.7, handle: 40, sated: 1 },
      spots: [
        { id: 'neck', label: 'Neck stretches to full length', refs: ['flaum2024'], ev: 'documented' },
        { id: 'capture', label: 'Catches prey with its head', refs: ['flaum2024'], ev: 'simplified' }
      ],
      numbers: [['Body', '~40–60 µm', 'documented'], ['Neck reach', 'up to ~30× body length (over 1 mm)', 'documented'], ['Extend-and-return cycle', 'under 30 s', 'documented']],
      tiers: {
        explorer: 'Lacrymaria olor means "swan\'s tear". This small cell has a "neck" it can stretch far longer than its body to snatch food, like a swan reaching for bread.',
        detective: 'The "head" at the end of the neck has a ring of cilia and a mouth. The neck sweeps around, then whips back.',
        microscopist: 'The body is only about 40–60 µm, but the neck can reach about 30 times that, over a millimeter, in a cycle shorter than 30 seconds.',
        researcher: 'Flaum & Prakash (2024) found how: the cell surface is folded into 15 curved pleats, like origami. Curved creases snap between fully folded and fully open, so the neck unfolds and refolds in the same order every time without tangling.',
        naturalist: 'Engineers want to copy Lacrymaria\'s folds for tiny robots and structures that unfold. It hunts other small protists.'
      },
      quiz: { q: 'How does Lacrymaria extend its neck so far (Flaum & Prakash 2024)?', choices: ['It inflates it with water', 'Curved-crease origami pleats unfold', 'It grows new material in seconds', 'Muscles stretch it'], a: 1, why: 'Fifteen curved pleats unspool in order, like origami.' }
    },
    {
      id: 'coleps_hirtus', name: 'Coleps hirtus', nick: 'Armored Barrel', group: 'Ciliate',
      len: 60, wid: 32, color: '#d6c79f', draw: 'coleps',
      habitats: { bangs: 3, lakewood: 3, volo: 1, ditch: 2 },
      where: 'Very common in ponds and lake shallows. Look for many tumbling barrels gathered around something that died.',
      b: { mode: 'swim', speed: 450, rot: 0.4, steer: 2, spont: 0.08, arTh: 0.06, arRev: 0.3,
        tPref: 22, tMin: 2, tMax: 35, tW: 0.04, o2Lo: 10, o2Hi: 100, o2W: 0.3, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { injury: 1.6, algae: 0.5, bact: 0.2, salt: -1 }, mech: 'avoid' },
      life: { dbl: 14, metab: 0.04, eat: { algae: 0.6, bact: 0.4 }, scavenger: true, preyGain: 0.3 },
      spots: [
        { id: 'swarm', label: 'Gathers at an injured cell', refs: ['buonanno2014'], ev: 'simplified' },
        { id: 'attack', label: 'Attacks with toxicysts', refs: ['buonanno2014'], ev: 'documented' }
      ],
      numbers: [['Length', '~40–65 µm', 'documented'], ['Armor', 'calcium carbonate plates', 'documented']],
      tiers: {
        explorer: 'Coleps looks like a tiny barrel wearing armor. It is a cleanup crew and a hunter: it eats algae and attacks injured or weak cells.',
        detective: 'The armor is plates of calcium carbonate (like chalk) in neat rows. Look for small spines at the back end.',
        microscopist: 'About 40–65 µm long. It spins as it swims. Its weapons (toxicysts) are clustered around the mouth at the front.',
        researcher: 'Buonanno et al. (2014) collected what Coleps\'s toxicysts release and tested it on other ciliates: it was toxic, and it was essential for Coleps to hunt well. Coleps uses chemical weapons.',
        naturalist: 'Coleps is partly a scavenger. In this simulation it follows chemicals leaking from injured cells; that is a simplification of how it finds damaged prey.'
      },
      quiz: { q: 'What did Buonanno et al. (2014) find about Coleps\'s toxicysts?', choices: ['They help it swim', 'Their discharge is toxic to other ciliates and essential for hunting', 'They store food', 'They block light'], a: 1, why: 'The toxicyst discharge was cytotoxic and needed for effective predation.' }
    },
    {
      id: 'halteria_grandinella', name: 'Halteria grandinella', nick: 'Jumping Bean', group: 'Ciliate',
      len: 25, wid: 25, color: '#ddd5b3', draw: 'halteria',
      habitats: { bangs: 4, lakewood: 3, volo: 2 },
      where: 'Plankton of lakes (Bangs Lake open water in summer) and almost any pond. At low power it looks like a dot that teleports.',
      b: { mode: 'swim', speed: 120, rot: 1.2, steer: 1.5, spont: 0, arTh: 0.08, arRev: 0.2, jump: 8 / 60, jumpSpeed: 3700,
        tPref: 22, tMin: 2, tMax: 32, tW: 0.04, o2Lo: 15, o2Hi: 100, o2W: 0.3, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { bact: 0.4, virus: 0.6, algae: 0.3 }, mech: 'jump' },
      life: { dbl: 9, metab: 0.05, eat: { bact: 0.8, algae: 0.5, virus: 1 } },
      spots: [
        { id: 'jump', label: 'Jumps', refs: ['gilbert1994'], ev: 'documented' },
        { id: 'virovory', label: 'Divides after eating viruses', refs: ['delong2023'], ev: 'simplified' }
      ],
      numbers: [['Diameter', '~25 µm', 'documented'], ['Jumps (undisturbed)', '~8 per minute', 'documented'], ['Jump speed', 'up to 3.7 mm/s', 'documented']],
      tiers: {
        explorer: 'Halteria is a tiny round cell that hovers and then JUMPS. It was also the first creature shown to grow on a diet of viruses.',
        detective: 'Look for a ring of long bristles around its middle: cirri it uses to jump. Between jumps it slowly spins in place.',
        microscopist: 'Only about 25 µm across. Undisturbed, it jumps about 8 times a minute at up to 3.7 mm/s. Jumping is expensive: about 41% of its energy budget if done all the time.',
        researcher: 'DeLong et al. (2023) gave Halteria only chloroviruses to eat. In two days virus numbers fell up to 100-fold and Halteria grew about 15-fold. With no viruses it did not grow. Viruses can be food!',
        naturalist: 'Viruses are everywhere in ponds. If many protists eat them ("virovory"), viruses may return energy to food webs instead of only killing things. Gilbert (1994) showed jumping helps Halteria escape rotifers.'
      },
      quiz: { q: 'In DeLong et al. (2023), what happened when Halteria had ONLY viruses to eat?', choices: ['It starved', 'It grew about 15-fold in 2 days', 'It formed cysts', 'It ate other Halteria'], a: 1, why: 'Viruses fell up to 100-fold while Halteria grew ~15-fold.' }
    },
    {
      id: 'euplotes_octocarinatus', name: 'Euplotes octocarinatus', nick: 'The Walker', group: 'Ciliate',
      len: 80, wid: 55, color: '#d3c59f', draw: 'euplotes',
      habitats: { bangs: 2, lakewood: 2, hay: 3 },
      where: 'Walking over algae, sand grains and plant surfaces in ponds; common in older hay infusions.',
      b: { mode: 'walk', speed: 150, rot: 0.4, steer: 2, spont: 0.12, arTh: 0.06, arRev: 0.3,
        tPref: 22, tMin: 2, tMax: 34, tW: 0.04, o2Lo: 10, o2Hi: 100, o2W: 0.3, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { bact: 0.4, algae: 0.5, salt: -1 }, mech: 'jerk' },
      life: { dbl: 18, metab: 0.03, eat: { bact: 0.6, algae: 0.7 } },
      spots: [
        { id: 'walk', label: 'Walks on its cirri', refs: ['kuhlmann1985'], ev: 'simplified' },
        { id: 'wings', label: 'Grows defensive wings', refs: ['kuhlmann1985'], ev: 'documented' },
        { id: 'jerk', label: 'Jerks backward', refs: ['jennings1906'], ev: 'simplified' }
      ],
      numbers: [['Length', '~80 µm', 'documented'], ['Wings appear', 'within hours, no division needed', 'documented']],
      tiers: {
        explorer: 'Euplotes does not just swim, it walks! Bundles of fused cilia called cirri work like little legs. If it smells a predator, it grows "wings" that make it too wide to swallow.',
        detective: 'Look underneath for the cirri "legs" and a big curved mouth area on one side. It walks, stops, darts backward, and walks on.',
        microscopist: 'About 80 µm long. The winged form appears within hours of smelling the predator, without dividing, and lasts while the predator\'s chemical stays around.',
        researcher: 'Kuhlmann & Heckmann (1985) showed that cell-free water from the predator Lembadion made Euplotes octocarinatus grow side wings that blocked engulfment. The chemical later became known as the "Lembadion factor".',
        naturalist: 'This is an inducible defense: building armor only when needed saves energy. Other predators, like the flatworm Stenostomum, release different signals that cause similar wings. (Lembadion is not in the tank, so the wings here protect against nothing; try the "predator water" drop.)'
      },
      quiz: { q: 'What made Euplotes grow wings in Kuhlmann & Heckmann (1985)?', choices: ['Cold water', 'A chemical released by its predator', 'Bright light', 'Too much food'], a: 1, why: 'A predator-released morphogen, later called the Lembadion factor.' }
    },
    {
      id: 'spirostomum_ambiguum', name: 'Spirostomum ambiguum', nick: 'Lightning Worm', group: 'Ciliate',
      len: 1500, wid: 70, color: '#ddd0ab', draw: 'spirostomum',
      habitats: { ditch: 4, lakewood: 2, bangs: 1 },
      where: 'The mucky bottoms of ponds and ditches full of rotting leaves, where oxygen is low. Visible to the naked eye as a white thread.',
      b: { mode: 'swim', speed: 400, rot: 0.1, steer: 0.8, spont: 0.04, arTh: 0.08, arRev: 0.6,
        tPref: 20, tMin: 2, tMax: 32, tW: 0.04, o2Lo: 3, o2Hi: 60, o2W: 0.4, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { bact: 0.4, salt: -0.8, kcl: -1 }, mech: 'spiro' },
      life: { dbl: 48, metab: 0.015, eat: { bact: 0.8 } },
      spots: [
        { id: 'contract', label: 'Ultrafast contraction', refs: ['mathijssen2019'], ev: 'documented' },
        { id: 'trigger', label: 'Triggered by a neighbor\'s contraction', refs: ['mathijssen2019'], ev: 'documented' }
      ],
      numbers: [['Length', '1–3 mm (model: 1.5 mm)', 'documented'], ['Shortening', '~50–60% in milliseconds', 'documented'], ['Wave speed', '~0.25 m/s', 'documented']],
      tiers: {
        explorer: 'Spirostomum is a worm-shaped single cell up to 3 mm long: you can see it with your eyes! When startled it shrinks to about half its length in a few thousandths of a second, one of the fastest movements in biology.',
        detective: 'Look for spiral stripes along its body and a long beaded nucleus. When one contracts, its neighbors often contract too, like dominoes.',
        microscopist: 'It shortens by roughly 50–60% within milliseconds, with an acceleration around 14 g, then slowly stretches back out.',
        researcher: 'Mathijssen et al. (2019) found that a contraction makes a whirl of water that can trigger neighbors, so waves race through a crowd at about 0.25 m/s, hundreds of times faster than the cells swim. Waves only spread when cells are packed above a critical density.',
        naturalist: 'The authors suggest groups may contract together to release toxins at once against predators. Spirostomum is also used in toxicity tests because pollutants make it contract and deform.'
      },
      quiz: { q: 'Why did contraction waves sometimes fail to spread (Mathijssen et al. 2019)?', choices: ['The water was too warm', 'Cells were too far apart (below a critical density)', 'The light was off', 'The cells were asleep'], a: 1, why: 'Communication needs a critical colony density, like a percolation threshold.' }
    },
    {
      id: 'blepharisma_americanum', name: 'Blepharisma americanum', nick: 'Pink Slipper', group: 'Ciliate',
      len: 150, wid: 50, color: '#e9a2b8', draw: 'blepharisma',
      habitats: { lakewood: 2, ditch: 3, hay: 2 },
      where: 'Decaying plant material in ponds, ditches and old infusions. It prefers dim places.',
      b: { mode: 'swim', speed: 450, rot: 0.25, steer: 2, spont: 0.05, arTh: 0.05, arRev: 0.4,
        tPref: 22, tMin: 2, tMax: 33, tW: 0.04, o2Lo: 10, o2Hi: 100, o2W: 0.3, grav: 0.1, galv: 0,
        light: { r: 0.6, g: 1, b: 0.55, q: -1.4, taxis: 0 }, chem: { bact: 0.4, salt: -1 }, mech: 'avoid', photodamage: true },
      life: { dbl: 24, metab: 0.03, eat: { bact: 0.9 }, cannibal: true, preyGain: 0.4 },
      spots: [
        { id: 'fleelight', label: 'Backs away from brighter light', refs: ['matsuoka1992'], ev: 'documented' },
        { id: 'bleach', label: 'Pigment fades in steady dim light', refs: ['gieseZeuthen1949'], ev: 'simplified' },
        { id: 'photodamage', label: 'Harmed by strong light', refs: ['gieseZeuthen1949'], ev: 'documented' },
        { id: 'giant', label: 'Becomes a cannibal giant', refs: ['giese1938'], ev: 'simplified' }
      ],
      numbers: [['Length', '~150 µm', 'estimate'], ['Light response', 'reverses when light increases', 'documented']],
      tiers: {
        explorer: 'Blepharisma is pink! Its color comes from a pigment that senses light. It dislikes bright light and hides in shadows; too much light can actually hurt it.',
        detective: 'Look for pink granules just under the surface and a long row of mouth cilia along the front. Hungry, crowded Blepharisma sometimes turn into giant cannibals that eat smaller cells.',
        microscopist: 'About 150 µm long. When light suddenly gets brighter it backs up and turns (a "step-up photophobic response"). In steady dim light the pigment fades, and these "bleached" cells are much less sensitive.',
        researcher: 'Giese & Zeuthen (1949) found strong light killed pink Blepharisma during a burst of oxygen use, but cells bleached first in dim light survived. The pigment, blepharismin, makes damaging oxygen chemicals when lit: a sensor that can also be a poison.',
        naturalist: 'Most research uses B. japonicum; the North American B. americanum is assumed to behave similarly here. Giese (1938) described cannibal giants. The pigment also helps defend against some predators.'
      },
      quiz: { q: 'In Giese & Zeuthen (1949), which Blepharisma survived strong light?', choices: ['The pinkest ones', 'Ones bleached first in dim light', 'Ones kept cold', 'Giant cannibals'], a: 1, why: 'Less pigment meant less light-driven oxygen damage.' }
    },
    {
      id: 'loxodes_striatus', name: 'Loxodes striatus', nick: 'Gravity Glider', group: 'Ciliate',
      len: 150, wid: 40, color: '#bf9e6c', draw: 'loxodes',
      habitats: { bangs: 3, ditch: 2 },
      where: 'Just above the mud on the bottom of ponds and lakes like Bangs Lake, where oxygen is scarce. In summer it can live in the deep, low-oxygen water of lakes.',
      b: { mode: 'swim', speed: 300, rot: 0.2, steer: 1.6, spont: 0.05, arTh: 0.05, arRev: 0.35,
        tPref: 18, tMin: 1, tMax: 30, tW: 0.03, o2Lo: 0.5, o2Hi: 8, o2W: 1.6, o2Harm: 60, grav: 0, gravO2: true, galv: 0,
        light: { r: 0.5, g: 0.7, b: 1, q: -0.6, taxis: 0 }, chem: { algae: 0.3 }, mech: 'avoid' },
      life: { dbl: 36, metab: 0.025, eat: { algae: 0.8, bact: 0.3 } },
      spots: [
        { id: 'gravswitch', label: 'Switches between sinking and rising with oxygen', refs: ['fenchel1984', 'loxodesO2'], ev: 'documented' },
        { id: 'band', label: 'Settles into the low-oxygen layer', refs: ['fenchel1984'], ev: 'documented' },
        { id: 'fleelight', label: 'Turns away from light', refs: ['loxodesO2'], ev: 'documented' }
      ],
      numbers: [['Length', '~100–200 µm', 'estimate'], ['Preferred oxygen', 'below ~5% of air saturation', 'documented'], ['Goes down when oxygen is', '≥ 40% saturation', 'documented']],
      tiers: {
        explorer: 'Loxodes is shaped like a curved knife blade. It likes water with very little oxygen and uses tiny "balance stones" inside to know which way is down.',
        detective: 'Look for a row of small round vesicles along its back: the Müller bodies. Each holds a mineral grain that works like the stones in your inner ear.',
        microscopist: 'About 100–200 µm. It prefers oxygen below about 5% of air saturation. In well-oxygenated water (40% or more) it swims DOWN; when oxygen is low it stops going down, so it collects in a thin low-oxygen layer.',
        researcher: 'Fenchel & Finlay (1984) showed that Loxodes\'s gravity response depends on oxygen: the Müller bodies sense gravity, and oxygen sets which way to go. With faster, twistier swimming in bad conditions, this parks the cells in a narrow band.',
        naturalist: 'Loxodes can use nitrate instead of oxygen to respire, so it thrives near the oxygen-free mud of rich lakes. Light also drives it away (Fenchel & Finlay 1986).'
      },
      quiz: { q: 'In well-oxygenated water, which way does Loxodes swim?', choices: ['Up toward the surface', 'Down toward the mud', 'Toward light', 'In circles'], a: 1, why: 'At ≥40% oxygen saturation its gravitaxis is positive (downward).' }
    },
    {
      id: 'dileptus_margaritifer', name: 'Dileptus margaritifer', nick: 'Elephant Trunk', group: 'Ciliate',
      len: 400, wid: 50, color: '#e0d8c2', draw: 'dileptus',
      habitats: { lakewood: 2, bangs: 1, ditch: 1 },
      where: 'Among plants and detritus in ponds. It glides along sweeping its long "trunk".',
      b: { mode: 'swim', speed: 350, rot: 0.4, steer: 1.5, spont: 0.05, arTh: 0.08, arRev: 0.4,
        tPref: 20, tMin: 2, tMax: 32, tW: 0.04, o2Lo: 15, o2Hi: 100, o2W: 0.3, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { salt: -1 }, mech: 'avoid' },
      life: { dbl: 24, metab: 0.04, eat: {}, prey: PREY_CILIATES, preyGain: 0.45, capture: 0.85, handle: 60, sated: 2 },
      spots: [
        { id: 'strike', label: 'Strikes with its trunk', refs: ['harumoto1991'], ev: 'documented' },
        { id: 'capture', label: 'Eats its prey', refs: ['harumoto1991'], ev: 'simplified' }
      ],
      numbers: [['Length', '~250–500 µm with trunk', 'estimate'], ['Paramecium without trichocysts', 'eaten 9–45× faster', 'documented']],
      tiers: {
        explorer: 'Dileptus has a long trunk like an elephant, lined with poison darts. It sweeps the trunk around and stabs small creatures. But Paramecium can fight back with fireworks!',
        detective: 'The trunk (proboscis) carries toxicysts along one side. Watch a struck Paramecium explode a cloud of threads (trichocysts).',
        microscopist: 'About 250–500 µm long including the trunk. Its mouth is at the base of the trunk.',
        researcher: 'Harumoto & Miyake (1991) removed trichocysts from Paramecium and found those cells were eaten far more often. Mutants that cannot fire trichocysts were eaten 9–45 times faster (Harumoto 1994): trichocysts are a real defense against Dileptus.',
        naturalist: 'The same trichocysts that save Paramecium from Dileptus do not stop Didinium. Each defense works against some predators, not all.'
      },
      quiz: { q: 'What did Harumoto\'s experiments show about Paramecium trichocysts?', choices: ['They help it swim faster', 'They defend against Dileptus', 'They catch bacteria', 'They glow in the dark'], a: 1, why: 'Trichocyst-less cells were eaten much faster by Dileptus.' }
    },
    {
      id: 'euglena_gracilis', name: 'Euglena gracilis', nick: 'Green Eye', group: 'Flagellate',
      len: 60, wid: 12, color: '#5fae5a', draw: 'euglena',
      habitats: { lakewood: 3, ditch: 4, bangs: 1, volo: 1, hay: 1 },
      where: 'Green films on puddles and nutrient-rich ponds: runoff ditches and the edges of Lakewood ponds. It can turn water bright green.',
      b: { mode: 'swim', speed: 75, rot: 0.2, steer: 1.2, spont: 0.02, arTh: 0.05, arRev: 0.4,
        tPref: 24, tMin: 2, tMax: 35, tW: 0.04, o2Lo: 5, o2Hi: 100, o2W: 0.2, grav: 0.4, galv: 0,
        light: { r: 0.05, g: 0.25, b: 1, q: 0.8, taxis: 1.0, flip: 0.85, clock: true }, chem: { salt: -0.5 }, mech: 'avoid', metaboly: true },
      life: { dbl: 24, metab: 0.02, eat: { photo: 1, nutr: 0.3 } },
      spots: [
        { id: 'phototaxis', label: 'Swims toward the light', refs: ['hader2017'], ev: 'documented' },
        { id: 'lighttrap', label: 'Reverses at the edge of a light spot', refs: ['hader2017'], ev: 'documented' },
        { id: 'fleebright', label: 'Turns away from too-strong light', refs: ['hader2017'], ev: 'documented' },
        { id: 'metaboly', label: 'Squirms and changes shape (metaboly)', refs: ['hader2017'], ev: 'simplified' }
      ],
      numbers: [['Length', '~50–100 µm', 'documented'], ['Speed', '60–90 µm/s', 'documented'], ['Best light for steering', 'blue; red barely works', 'documented'], ['Rhythm', '~24-hour cycle of light response', 'documented']],
      tiers: {
        explorer: 'Euglena is part plant, part animal: it has chloroplasts to make food from light, but it also swims and can absorb food. A red eyespot helps it find light.',
        detective: 'Look for the red eyespot near the front and one long flagellum pulling it forward. When it stops, it squirms and changes shape: euglenoid movement, or metaboly.',
        microscopist: 'About 50–100 µm long, swimming 60–90 µm/s. It swims toward weak light, away from strong light, and upward in darkness (negative gravitaxis). Its light sensor answers mostly to blue light; red light barely steers it.',
        researcher: 'Bruce & Pittendrigh (1956) measured how strongly Euglena swam to light at different hours. The response rose and fell on a ~24-hour cycle even in constant conditions, and the clock ran at nearly the same speed at different temperatures.',
        naturalist: 'Euglena\'s clock was one of the first found in a single cell. Its light sensor, a light-switched enzyme (PAC), is now a tool in neuroscience labs.'
      },
      quiz: { q: 'What did Bruce & Pittendrigh (1956) discover about Euglena?', choices: ['It sees red light best', 'Its response to light follows a ~24-hour rhythm', 'It eats Paramecium', 'It cannot swim in darkness'], a: 1, why: 'A circadian rhythm in phototaxis that is temperature-compensated.' }
    },
    {
      id: 'volvox_aureus', name: 'Volvox aureus', nick: 'Rolling Globe', group: 'Green colony',
      len: 400, wid: 400, color: '#3f9b4b', draw: 'volvox',
      habitats: { bangs: 3, lakewood: 3, volo: 1 },
      where: 'Open water of ponds and lakes in late spring and summer: Bangs Lake and Lakewood ponds. You can see tiny green dots rolling in a jar.',
      b: { mode: 'swim', speed: 120, rot: 0.02, steer: 0.6, spont: 0, arTh: 0.2, arRev: 0.3,
        tPref: 20, tMin: 3, tMax: 32, tW: 0.04, o2Lo: 5, o2Hi: 100, o2W: 0.1, grav: 0.5, galv: 0,
        light: { r: 0.15, g: 0.6, b: 1, q: 0, taxis: 1.2, flip: 0.95 }, chem: {}, mech: 'none' },
      life: { dbl: 48, metab: 0.015, eat: { photo: 1 }, hatch: 4 },
      spots: [
        { id: 'phototaxis', label: 'Rolls toward the light', refs: ['drescher2010'], ev: 'documented' },
        { id: 'hatch', label: 'Daughter colonies hatch', refs: ['drescher2009'], ev: 'simplified' }
      ],
      numbers: [['Diameter', '~0.3–0.5 mm', 'documented'], ['Spin', '~1 radian per second', 'documented'], ['Swimming speed', '~0.1 mm/s', 'estimate']],
      tiers: {
        explorer: 'Volvox is a hollow ball made of hundreds to thousands of tiny cells, each with two flagella. The ball rolls toward light. Inside are baby balls: daughter colonies.',
        detective: 'Look for the dark-green daughter colonies inside and the slow spin of the whole ball. When the daughters are ready they burst out and the parent falls apart.',
        microscopist: 'Colonies are about 0.3–0.5 mm across. They are bottom-heavy because daughters cluster at the back, so they tend to swim upward while spinning about one radian per second.',
        researcher: 'Drescher, Goldstein & Tuval (2010) showed how a ball with no brain steers: when a surface cell turns to face the light, its flagella briefly slow, tipping the spinning colony toward light. The spin rate is tuned to how fast the cells respond.',
        naturalist: 'Volvox is a classic model for how multicellular life evolved: only germ cells make babies, while the surface (somatic) cells swim and then die.'
      },
      quiz: { q: 'Why does spinning matter for Volvox steering (Drescher et al. 2010)?', choices: ['It keeps the colony warm', 'Surface cells take turns facing the light, so the colony can tip toward it', 'It scares predators', 'It mixes food'], a: 1, why: 'Rotation plus a timed, adapting flagellar response gives accurate phototaxis.' }
    },
    {
      id: 'peranema_trichophorum', name: 'Peranema trichophorum', nick: 'The Glider', group: 'Flagellate',
      len: 50, wid: 15, color: '#e8e3d4', draw: 'peranema',
      habitats: { ditch: 3, lakewood: 2, hay: 1 },
      where: 'Bottom detritus in ponds and ditches that are rich in Euglena and bacteria.',
      b: { mode: 'walk', speed: 20, rot: 0.2, steer: 1, spont: 0.02, arTh: 0.08, arRev: 0.3,
        tPref: 22, tMin: 2, tMax: 34, tW: 0.04, o2Lo: 5, o2Hi: 100, o2W: 0.2, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: { bact: 0.2 }, mech: 'avoid' },
      life: { dbl: 30, metab: 0.03, eat: { bact: 0.2, nutr: 0.2 }, prey: ['euglena_gracilis'], preyGain: 0.4, capture: 0.6, handle: 120, sated: 3 },
      spots: [
        { id: 'glide', label: 'Glides with flagellum held forward', refs: ['peranema1934'], ev: 'simplified' },
        { id: 'capture', label: 'Swallows a Euglena', refs: ['peranema1934'], ev: 'documented' }
      ],
      numbers: [['Length', '~20–70 µm', 'documented'], ['Gliding speed', '~20 µm/s', 'estimate']],
      tiers: {
        explorer: 'Peranema is Euglena\'s colorless cousin, and it eats Euglena! It glides smoothly with a thick flagellum held straight out in front, only the tip flicking.',
        detective: 'It has no chloroplasts and no eyespot. Near its front is a feeding apparatus stiffened by two rods. Watch its body stretch around a meal.',
        microscopist: 'Roughly 20–70 µm long. Gliding speed here is about 20 µm/s (an estimate).',
        researcher: 'Early observers (Brown 1930, discussed in a 1934 paper) reported Peranema swallowing Euglena and other flagellates whole. Exactly how the rod "feeding organ" helps was debated for decades.',
        naturalist: 'Euglenids show how a predator lineage gained chloroplasts: green Euglena\'s ancestors were probably hunters like Peranema that kept an eaten green alga.'
      },
      quiz: { q: 'How is Peranema related to Euglena?', choices: ['It is a colorless euglenid cousin that eats Euglena', 'It is a plant', 'It is Euglena\'s parent cell', 'It is a bacterium'], a: 0, why: 'Both are euglenids; Peranema has no chloroplasts and is a predator.' }
    },
    {
      id: 'dinobryon_divergens', name: 'Dinobryon divergens', nick: 'Tree of Vases', group: 'Golden alga',
      len: 160, wid: 70, color: '#c9a23a', draw: 'dinobryon',
      habitats: { bangs: 4, volo: 2 },
      where: 'Plankton of clear lakes in spring, like Bangs Lake: a golden-brown, branching colony.',
      b: { mode: 'swim', speed: 40, rot: 0.15, steer: 0.8, spont: 0, arTh: 0.2, arRev: 0.3,
        tPref: 15, tMin: 1, tMax: 26, tW: 0.04, o2Lo: 10, o2Hi: 100, o2W: 0.1, grav: 0.2, galv: 0,
        light: { r: 0.5, g: 0.4, b: 1, q: 0, taxis: 0.8 }, chem: {}, mech: 'none' },
      life: { dbl: 30, metab: 0.02, eat: { photo: 1 }, mixotroph: true },
      spots: [
        { id: 'graze', label: 'Eats bacteria while lit', refs: ['caron1993'], ev: 'documented' },
        { id: 'grow', label: 'Adds a new vase to the colony', refs: ['caron1993'], ev: 'simplified' }
      ],
      numbers: [['Cell', '~10–15 µm', 'documented'], ['In continuous darkness', 'cannot survive', 'documented']],
      tiers: {
        explorer: 'Dinobryon is a golden alga that lives in a tree of see-through vases, one cell per vase. It makes food from sunlight AND eats bacteria.',
        detective: 'Each vase (lorica) holds one golden cell with two flagella. New cells build new vases at the rim, so the colony branches like a tree.',
        microscopist: 'Each cell is about 10–15 µm. Living things that both photosynthesize and eat are called mixotrophs.',
        researcher: 'Caron et al. (1993) found Dinobryon cannot live without light even with plenty of bacteria, and it stops eating bacteria in the dark. Without bacteria it grows poorly: eating seems to supply nutrients it needs for photosynthesis.',
        naturalist: 'Mixotrophs like Dinobryon can be major bacteria-grazers in clear lakes in spring. (The 1993 study used D. cylindricum; we assume D. divergens behaves similarly.)'
      },
      quiz: { q: 'What happened to Dinobryon in continuous darkness with lots of bacteria (Caron et al. 1993)?', choices: ['It grew fast by eating bacteria', 'It could not survive', 'It turned green', 'It built more vases'], a: 1, why: 'It is an obligate phototroph; bacterivory stopped in the dark.' }
    },
    {
      id: 'ceratium_hirundinella', name: 'Ceratium hirundinella', nick: 'Horned Dancer', group: 'Dinoflagellate',
      len: 200, wid: 55, color: '#b98b4c', draw: 'ceratium',
      habitats: { bangs: 4, lakewood: 1 },
      where: 'Summer plankton of lakes like Bangs Lake. In late summer it can tint the water brownish.',
      b: { mode: 'swim', speed: 200, rot: 0.05, steer: 0.8, spont: 0, arTh: 0.2, arRev: 0.3,
        tPref: 20, tMin: 4, tMax: 30, tW: 0.04, o2Lo: 10, o2Hi: 100, o2W: 0.1, grav: 0, galv: 0,
        light: { r: 0.6, g: 0.6, b: 1, q: 0, taxis: 1.0, flip: 0.9 }, chem: {}, mech: 'none', dvm: true },
      life: { dbl: 96, metab: 0.01, eat: { photo: 1 } },
      spots: [
        { id: 'rise', label: 'Swims up toward daylight', refs: ['heaney1980'], ev: 'documented' },
        { id: 'sink', label: 'Moves down at night', refs: ['heaney1980'], ev: 'simplified' }
      ],
      numbers: [['Length with horns', '~100–400 µm (model 200)', 'documented'], ['Speed', '~0.2 mm/s', 'estimate'], ['Divides', 'every few days', 'estimate']],
      tiers: {
        explorer: 'Ceratium is a dinoflagellate with armor and long horns. It swims up toward light in the day and down at night: a daily commute.',
        detective: 'Look for one long front horn and two or three back horns, armor plates, and a groove around the middle where a flagellum wraps around and makes it spin.',
        microscopist: 'About 100–400 µm long including horns (200 µm here). It swims about 0.2 mm/s in this model (an estimate).',
        researcher: 'Heaney & Talling (1980) tracked Ceratium in a small English lake and found it moved up and down each day, positioning itself in a favorable light layer instead of drifting.',
        naturalist: 'Ceratium grows slowly (days per division) but can dominate summer lakes because it can swim to light and nutrients. Its horns slow its sinking.'
      },
      quiz: { q: 'What did Heaney & Talling (1980) observe about Ceratium?', choices: ['It never moves', 'It migrates up and down daily to favorable light', 'It eats water fleas', 'It only lives in bogs'], a: 1, why: 'Daily vertical migration to a favorable light layer.' }
    },
    {
      id: 'amoeba_proteus', name: 'Amoeba proteus', nick: 'The Shape-shifter', group: 'Amoeba',
      len: 420, wid: 220, color: '#d3dcd4', draw: 'amoeba',
      habitats: { lakewood: 2, ditch: 1, hay: 1 },
      where: 'The bottom of clean ponds among decaying leaves and algae. One of the last to appear in hay infusions.',
      b: { mode: 'crawl', speed: 5, rot: 0.004, steer: 0.02, spont: 0.02, arTh: 0.1, arRev: 30,
        tPref: 21, tMin: 2, tMax: 32, tW: 0.04, o2Lo: 10, o2Hi: 100, o2W: 0.3, grav: 0, galv: 1.0,
        light: { r: 0.4, g: 0.6, b: 1, q: -0.6, taxis: 0 }, chem: { pep: 1.2, salt: -1, injury: 0.3 }, mech: 'amoeba', conditioning: true },
      life: { dbl: 48, metab: 0.02, eat: { bact: 0.1 }, prey: ['paramecium_caudatum', 'paramecium_bursaria', 'colpoda_cucullus', 'euglena_gracilis', 'halteria_grandinella', 'peranema_trichophorum', 'euplotes_octocarinatus'], preyGain: 0.35, capture: 0.5, handle: 600, sated: 2 },
      spots: [
        { id: 'pseudopod', label: 'Changes direction with a new pseudopod', refs: ['delafuente2019'], ev: 'simplified' },
        { id: 'engulf', label: 'Engulfs prey in a food cup', refs: ['schaeffer1917'], ev: 'simplified' },
        { id: 'galvano', label: 'Crawls toward the − electrode', refs: ['delafuente2019'], ev: 'documented' },
        { id: 'conditioned', label: 'Crawls to the + electrode after training', refs: ['delafuente2019'], ev: 'documented' }
      ],
      numbers: [['Size', '~250–750 µm', 'documented'], ['Crawling speed', '~300 µm per minute', 'documented'], ['Field used in research', '~300 mV/mm', 'documented']],
      tiers: {
        explorer: 'Amoeba has no fixed shape. It flows along by pushing out "false feet" (pseudopods) and wraps around its food to eat it.',
        detective: 'Look for clear cytoplasm at the tips of pseudopods, grainy cytoplasm flowing forward, one nucleus and a contractile vacuole. Food is wrapped in a "food cup".',
        microscopist: 'Usually 250–750 µm across. It crawls about 300 µm per minute. In a DC electric field it crawls toward the cathode (−), and it avoids intense light.',
        researcher: 'De la Fuente et al. (2019) paired an electric field with a food peptide placed at the anode (+). After 30 minutes about half the amoebae were "induced". Later, in the field alone, 82% of those crawled to the anode for 44 minutes on average: a single cell showing Pavlov-style conditioning.',
        naturalist: 'Amoebae hunt ciliates and flagellates. Whether conditioning in one cell counts as "learning" is a lively debate, and other labs have not yet repeated this result.'
      },
      quiz: { q: 'After training (De la Fuente et al. 2019), where did induced amoebae crawl in the electric field alone?', choices: ['To the cathode (−)', 'To the anode (+)', 'They stopped moving', 'In circles'], a: 1, why: '82% of induced cells went to the anode, where the peptide used to be.' }
    },
    {
      id: 'pelomyxa_palustris', name: 'Pelomyxa palustris', nick: 'Mud Giant', group: 'Amoeba',
      len: 800, wid: 380, color: '#a3ab9f', draw: 'pelomyxa',
      habitats: { ditch: 3, lakewood: 1 },
      where: 'Black, smelly mud on the bottom of still ponds and ditches, where there is no oxygen.',
      b: { mode: 'crawl', speed: 2, rot: 0.003, steer: 0.015, spont: 0.01, arTh: 0.1, arRev: 40,
        tPref: 18, tMin: 1, tMax: 28, tW: 0.03, o2Lo: 0, o2Hi: 10, o2W: 1.5, o2Harm: 25, grav: 0, galv: 0,
        light: { r: 0.4, g: 0.6, b: 1, q: -0.5, taxis: 0 }, chem: { injury: 0.2 }, mech: 'amoeba' },
      life: { dbl: 120, metab: 0.008, eat: { bact: 0.6, nutr: 0.4, algae: 0.3 } },
      spots: [
        { id: 'fleeo2', label: 'Retreats from oxygen', refs: ['pelomyxa2023'], ev: 'simplified' },
        { id: 'engulf', label: 'Engulfs mud and detritus', refs: ['pelomyxa2023'], ev: 'simplified' }
      ],
      numbers: [['Size', 'up to several mm', 'documented'], ['Oxygen', 'anaerobic or microaerobic', 'documented']],
      tiers: {
        explorer: 'Pelomyxa is a giant amoeba that can be bigger than a millimeter. It lives in mud with almost no oxygen. Oxygen actually bothers it.',
        detective: 'It has many nuclei, no classic mitochondria, and lots of bacteria living inside it. It moves slowly as one big blob with a fuzzy tail end.',
        microscopist: 'Up to several millimeters long. It lives in oxygen-free or nearly oxygen-free mud, so here oxygen above about 25% of saturation stresses it.',
        researcher: 'Pelomyxa was long thought to lack mitochondria entirely. A 2023 genome study of its relative P. schiedti found it depends on symbiotic methane-making microbes living inside it: partners that get energy without oxygen.',
        naturalist: 'Pelomyxa helps scientists understand how cells live without oxygen, as many did on early Earth.'
      },
      quiz: { q: 'Why does Pelomyxa live in mud?', choices: ['It needs bright light', 'It lives without oxygen, with help from symbiotic microbes', 'It eats sand', 'It is too heavy to swim'], a: 1, why: 'It is anaerobic/microaerobic and depends on symbiotic prokaryotes.' }
    },
    {
      id: 'arcella_vulgaris', name: 'Arcella vulgaris', nick: 'Hot-Air Balloon', group: 'Testate amoeba',
      len: 120, wid: 60, color: '#b2783a', draw: 'arcella',
      habitats: { volo: 4, lakewood: 2, bangs: 1 },
      where: 'Sphagnum moss and bog pools (Volo Bog is the classic local habitat type) plus algae on pond bottoms. Its brown dome shell is easy to spot.',
      b: { mode: 'crawl', speed: 1.2, rot: 0.003, steer: 0.01, spont: 0.01, arTh: 0.2, arRev: 40,
        tPref: 20, tMin: 1, tMax: 32, tW: 0.03, o2Lo: 5, o2Hi: 100, o2W: 0.2, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: {}, mech: 'arcella' },
      life: { dbl: 72, metab: 0.01, eat: { algae: 0.7, bact: 0.4 } },
      spots: [
        { id: 'flip', label: 'Gets flipped upside down', refs: ['ogden1991'], ev: 'simplified' },
        { id: 'gas', label: 'Makes gas bubbles', refs: ['ogden1991'], ev: 'documented' },
        { id: 'float', label: 'Floats up or rights itself', refs: ['ogden1991'], ev: 'documented' }
      ],
      numbers: [['Shell', '~100–150 µm across', 'documented'], ['Gas in vacuoles', 'contains oxygen', 'documented']],
      tiers: {
        explorer: 'Arcella is an amoeba living in a round brown shell like a tiny flying saucer. If it gets flipped upside down, it makes gas bubbles to float and turn itself back over!',
        detective: 'From above you see a round brown shell with a hole (the aperture) in the middle underneath, where pseudopods come out. Gas vacuoles look like clear bubbles.',
        microscopist: 'The shell is about 100–150 µm across and made of material the cell secretes, not sand. Gas vacuoles can lift it off the bottom.',
        researcher: 'Cicak et al. (1963) found that the gas in Arcella\'s vacuoles contains oxygen. Ogden (1991) described Arcella floating up from the bottom, upside down, on gas vacuoles it made itself.',
        naturalist: 'Arcella and other testate amoebae help scientists read past climates: their shells last in peat and lake mud for thousands of years and show how wet a bog was.'
      },
      quiz: { q: 'How does Arcella float up or turn itself over?', choices: ['It swims with cilia', 'It makes gas vacuoles', 'It grows legs', 'It flaps its shell'], a: 1, why: 'Gas vacuoles (containing oxygen) make it buoyant.' }
    },
    {
      id: 'difflugia_oblonga', name: 'Difflugia oblonga', nick: 'Sand-Castle Builder', group: 'Testate amoeba',
      len: 180, wid: 90, color: '#a29277', draw: 'difflugia',
      habitats: { volo: 2, bangs: 2, lakewood: 2 },
      where: 'Pond and lake bottoms with fine sand and algae, and bog pools.',
      b: { mode: 'crawl', speed: 1, rot: 0.003, steer: 0.01, spont: 0.01, arTh: 0.2, arRev: 40,
        tPref: 20, tMin: 1, tMax: 32, tW: 0.03, o2Lo: 5, o2Hi: 100, o2W: 0.2, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: {}, mech: 'none', builder: true },
      life: { dbl: 96, metab: 0.01, eat: { algae: 0.7, bact: 0.4 } },
      spots: [
        { id: 'build', label: 'Builds a daughter shell from stored grains', refs: ['verworn1888'], ev: 'documented' },
        { id: 'forage', label: 'Picks up grains', refs: ['verworn1888'], ev: 'simplified' }
      ],
      numbers: [['Length', '~100–250 µm', 'estimate'], ['Shell', 'mineral grains glued with organic cement', 'documented']],
      tiers: {
        explorer: 'Difflugia builds its own house out of sand grains it picks up. When it divides, the new cell gets a brand-new house made of grains the parent saved.',
        detective: 'Look for a pear-shaped shell covered with tiny mineral grains and an opening at the narrow end where pseudopods reach out.',
        microscopist: 'About 100–250 µm long. It swallows grains and stores them inside, and before dividing it pushes them out to build the daughter\'s shell.',
        researcher: 'Verworn (1888) chose Difflugia because it builds with foreign particles, and traced stored grains to shell building. Ogden (1988) showed the particles it gets can even change the shell\'s organic cement.',
        naturalist: 'Difflugia shells preserved in lake mud help reconstruct past lake conditions. Different species choose grains of different sizes: building behavior in one cell.'
      },
      quiz: { q: 'Where do Difflugia\'s shell grains come from?', choices: ['The cell makes them from calcium', 'It swallows mineral grains and saves them for its daughter\'s shell', 'They stick by accident', 'Bacteria build them'], a: 1, why: 'Stored particles are used to build the daughter shell (Verworn 1888).' }
    },
    {
      id: 'actinosphaerium_eichhornii', name: 'Actinosphaerium eichhornii', nick: 'Sun Animalcule', group: 'Heliozoan',
      len: 300, wid: 300, color: '#ece9da', draw: 'actinosphaerium',
      habitats: { volo: 3, bangs: 2, lakewood: 2 },
      where: 'Floating among plants in clean ponds and bog pools: a sparkling ball with spikes.',
      b: { mode: 'float', speed: 0.6, rot: 0.01, steer: 0, spont: 0, arTh: 1, arRev: 1, axo: 260,
        tPref: 20, tMin: 1, tMax: 32, tW: 0.03, o2Lo: 10, o2Hi: 100, o2W: 0.1, grav: 0, galv: 0,
        light: { r: 0, g: 0, b: 0, q: 0, taxis: 0 }, chem: {}, mech: 'none' },
      life: { dbl: 60, metab: 0.015, eat: {}, prey: ['paramecium_caudatum', 'paramecium_bursaria', 'colpoda_cucullus', 'halteria_grandinella', 'euglena_gracilis', 'peranema_trichophorum', 'didinium_nasutum', 'coleps_hirtus', 'euplotes_octocarinatus', 'blepharisma_americanum'], preyGain: 0.3, capture: 0.5, handle: 1200, sated: 3 },
      spots: [
        { id: 'catch', label: 'Prey sticks to the axopods', refs: ['patterson1981'], ev: 'documented' },
        { id: 'retract', label: 'Axopods melt away in the cold', refs: ['tilney1967'], ev: 'documented' },
        { id: 'regrow', label: 'Axopods regrow after warming', refs: ['tilney1967'], ev: 'documented' }
      ],
      numbers: [['Body', '~200–500 µm', 'estimate'], ['Axopods vanish at', '4 °C', 'documented'], ['Regrowth after warming', '30–45 min', 'documented'], ['Prey enclosed', '~20 min', 'documented']],
      tiers: {
        explorer: 'This "sun animalcule" is a ball with long, stiff rays like sunbeams. Small creatures that bump the rays get stuck and are slowly pulled in and eaten.',
        detective: 'The rays are axopods, each stiffened by a bundle of microtubules. The body looks foamy because it is full of vacuoles. It mostly floats.',
        microscopist: 'Prey stuck to axopods is wrapped into a food vacuole within about 20 minutes (seen in its relative Actinophrys).',
        researcher: 'Tilney & Porter (1967) chilled Actinosphaerium to 4 °C: the axopods retracted and their microtubules disappeared. Back at room temperature the microtubules reappeared and the axopods regrew to full length in 30–45 minutes: evidence that microtubules build and hold cell shape.',
        naturalist: 'Heliozoans are ambush predators. The microtubules studied here are the same structures that pull chromosomes apart in your own dividing cells.'
      },
      quiz: { q: 'What happened to the axopods at 4 °C (Tilney & Porter 1967)?', choices: ['They grew longer', 'They retracted as their microtubules disappeared', 'They turned blue', 'Nothing'], a: 1, why: 'Cold depolymerizes the axoneme microtubules; they regrow after warming.' }
    }
  ];

  DZ.SPECIES_BY_ID = {};
  DZ.SPECIES.forEach(function (s, i) { s.index = i; DZ.SPECIES_BY_ID[s.id] = s; });

  /* Wauconda-area habitat presets. Species weights decide what a sample
   * contains; conditions set the starting tank. */
  DZ.HABITATS = [
    { id: 'lakewood', name: 'Lakewood Forest Preserve pond', short: 'Lakewood pond',
      blurb: 'Wauconda\'s forest-preserve ponds and marsh edges: plants, fallen leaves, lots of life.',
      temp: 20, bact: 0.6, nutr: 0.4, algae: 0.4, plants: 'elodea', sediment: '#6d5a3f', tint: '#cfe3d6', sedO2: 0.8 },
    { id: 'bangs', name: 'Bangs Lake shallows', short: 'Bangs Lake',
      blurb: 'The lake in the middle of Wauconda: clear water, weed beds and summer plankton.',
      temp: 21, bact: 0.4, nutr: 0.25, algae: 0.5, plants: 'coontail', sediment: '#7a6a4e', tint: '#d4e6ea', sedO2: 0.6 },
    { id: 'volo', name: 'Bog pool (like Volo Bog)', short: 'Bog pool',
      blurb: 'Acidic, tea-colored water among sphagnum moss, like nearby Volo Bog. Look but do not collect there: it is a protected State Natural Area.',
      temp: 18, bact: 0.3, nutr: 0.2, algae: 0.35, plants: 'sphagnum', sediment: '#4b3a26', tint: '#e8dcbc', sedO2: 0.7 },
    { id: 'ditch', name: 'Roadside ditch muck', short: 'Ditch muck',
      blurb: 'Rotting leaves and black mud: low oxygen near the bottom, lots of bacteria.',
      temp: 19, bact: 1.0, nutr: 0.8, algae: 0.3, plants: 'leaves', sediment: '#3b3328', tint: '#d9d8c0', sedO2: 1.6 },
    { id: 'hay', name: 'Classroom hay infusion', short: 'Hay jar',
      blurb: 'Dried hay soaked in water: the classic way to raise protozoa (Woodruff 1912).',
      temp: 22, bact: 1.2, nutr: 1.2, algae: 0.1, plants: 'hay', sediment: '#8a7550', tint: '#ece3c4', sedO2: 1.2 }
  ];
  DZ.HABITAT_BY_ID = {};
  DZ.HABITATS.forEach(function (h) { DZ.HABITAT_BY_ID[h.id] = h; });
})(typeof window !== 'undefined' ? window : globalThis);
