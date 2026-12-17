# Drop Zoo 🫧

Drop Zoo is a microscope aquarium. Students keep real pond protists as pets, run experiments taken from published research, level up from **Curious Explorer** to **Naturalist**, and turn in a Field Journal.

It contains 25 species that live in ponds, lakes, bogs and ditches like those around Wauconda, Illinois. Each one behaves according to cited research. Tap a Stentor and it contracts, and it stops bothering after the twentieth gentle tap. Touch a Paramecium on the nose and it backs up; touch its tail and it dashes forward. Drop salt and the cells scatter; drop weak acid and they crowd in. Feed a Didinium and it eats every Paramecium in the tank, then starves.

## Running it

**Live site (GitHub Pages):**

- Student app: <https://halleonardo4110.github.io/dropzoo/>
- Teacher dashboard: <https://halleonardo4110.github.io/dropzoo/teacher.html>

Open the teacher dashboard from the live site, so the class links it makes point to the live student app.

It is plain HTML and JavaScript, with no install, no build step and no network calls. It also runs straight from the folder:

- **One computer:** open `index.html` in Chrome, Edge, Firefox or Safari.
- **A class set of Chromebooks:** put the `DropZoo` folder on any static web host your school allows (GitHub Pages, Netlify or a school web server) and share the address. Opening `index.html` from a Chromebook's Files app also works offline.
- **Teacher dashboard:** open `teacher.html` from the same place.

Progress is saved in each browser's local storage. A student who changes computers downloads their journal file (📓 Journal → Turn in) on the old computer and loads it with ⚙️ Settings → **Load my journal file**, or from the welcome screen, on the new one.

## For teachers

1. Open `teacher.html` → **Class setup**. Name the class, then choose which species appear, which research missions are available, how much XP each level needs, and how students turn work in (an assignment or Google Form link, an email button, or both).
2. Click **Make class link** and share it. Students open it once, and the class settings are stored on that device. Students who opened Drop Zoo from a folder can paste the link into ⚙️ Settings instead.
3. Students download a journal file (`.dropzoo.json`) and turn it in where you asked. They can also print the report or save it as a PDF.
4. Back in `teacher.html` → **Collect & grade**, drop in a batch of journal files. You get:
   - a gradebook of level, XP, species met, behaviors spotted, missions and notes;
   - a file check that flags journals edited by hand or made under another class code;
   - each mission's Claim–Evidence–Reasoning write-up next to the data the student collected, scored 0–3 per part with the rubric in the **Rubric & guide** tab;
   - a CSV export for your gradebook.

Everything in the teacher dashboard stays in that browser, and journal files are never uploaded.

### What students do

| Level | XP (default) | New tools | Missions open |
|---|---|---|---|
| 🔎 Curious Explorer | 0 | look & spot, poke, tap, pipette, lights, add critters, stir, snapshot | Back Up, Turn, Try Again · Salty or Sour? |
| 🕵️ Pond Detective | 150 | temperature, electrodes, ruler, "see the invisible" overlays | electric fields · temperature · light colors |
| 🔬 Microscopist | 400 | air & coverslip, thickener, stained yeast | habituation · predator–prey · cold shock |
| 📓 Field Researcher | 800 | irritant puffer, scalpel, sand grains | decision-making · trigger waves · eating viruses · oxygen |
| 🌿 Naturalist | 1500 | — | amoeba learning · hay-infusion succession |

Students earn XP for clicking ✨ sparkles when a cell does something scientists have studied, meeting species, reading Field Guide pages (one page per level), answering quizzes, writing journal notes (15+ words) and submitting missions. Each mission walks through a published experiment, records data automatically, and ends with a CER write-up. After they submit, students see what the scientists found and are asked to compare.

## Honest science

Every behavior and number in the Field Guide carries a label:

- **documented**: coded to match the cited study;
- **simplified**: real, but the model uses a simpler rule;
- **estimate**: an approximate value.

[`docs/RESEARCH.md`](docs/RESEARCH.md) lists every behavior with its label and sources, the 47 references, and the places where the model's numbers differ from the papers. For example, Didinium wipes out Paramecium faster than in Gause's flasks. The species are widespread freshwater protists typical of Wauconda-area habitats, but no Wauconda-specific survey was found, so the app says "you could find" rather than "was found". Volo Bog is a protected State Natural Area, and the app reminds students not to collect there.

## Privacy

- No accounts, no tracking, and nothing is sent anywhere.
- Students enter a first name or nickname only.
- Journal files contain the name, class period, progress and written work. Snapshots stay on the student's computer.
- The class link carries the class settings. If you add an email address it is readable by anyone with the link, so use a school address.

## For developers

```
index.html        student app          js/engine.js    simulation (fields, behaviors, physiology)
teacher.html      teacher dashboard    js/render.js    canvas drawing and the 25 organisms
css/              styles               js/learning.js  levels, XP, missions, journal, checksum
docs/RESEARCH.md  sources and limits   js/app.js       student interface
tests/run.js      headless tests       js/teacher.js   teacher dashboard
js/species.js     the 25 species       js/refs.js      bibliography
```

The tests run headless in JavaScriptCore, which ships with macOS. No Node or browser is needed:

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc tests/run.js
```

To update the live site, commit and `git push` from this folder. GitHub Pages rebuilds in about a minute. Git signs in through the GitHub CLI in `LocalLab/tools/gh-2.108.0`, so pushes will fail if that folder is moved.

Add a word after `--` to run only the matching tests, for example `-- "Stentor"`. The suite has 38 tests:

- each published result comes out in the right direction;
- each mission's steps complete from real tool use;
- save → load round-trips cleanly;
- a fuzz test drives every mission and two full home tanks with random tools and odd time steps;
- the engine stays fast enough for 30 fps with more than 300 organisms.

The engine repairs a cell that hits an error instead of freezing the tank (see `Sim.heal`), and the tests fail if any repair was needed.
