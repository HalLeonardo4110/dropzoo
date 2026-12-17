/* Drop Zoo — learning layer: levels, XP, sightings, quizzes, research missions,
 * and the Field Journal packet students turn in. No DOM here (tested headless).
 */
(function (G) {
  'use strict';
  var DZ = G.DZ = G.DZ || {};
  var W = DZ.TANK.W, H = DZ.TANK.H;

  /* ------------------------------------------------------------------
   * Tools and the level that unlocks each one (a teacher can unlock all).
   * ------------------------------------------------------------------ */
  DZ.TOOLS = [
    { id: 'look', name: 'Look & Spot', icon: '🔎', level: 'explorer', tip: 'Click a critter to see how it is doing. Click a sparkle to log a behavior you spotted.' },
    { id: 'poke', name: 'Poke', icon: '🪡', level: 'explorer', tip: 'A fine glass needle. Touch the front or the back of a cell (Naitoh & Eckert used one).' },
    { id: 'tap', name: 'Tap the tank', icon: '✊', level: 'explorer', tip: 'A gentle or strong tap on the dish. Everything feels it.' },
    { id: 'pipette', name: 'Pipette', icon: '💧', level: 'explorer', tip: 'Drop a chemical or food where you click.' },
    { id: 'light', name: 'Lights', icon: '💡', level: 'explorer', tip: 'Lamps, colored filters, a spotlight and a shade card.' },
    { id: 'add', name: 'Add critters', icon: '➕', level: 'explorer', tip: 'Add organisms to the tank.' },
    { id: 'stir', name: 'Stir', icon: '🌀', level: 'explorer', tip: 'Swirl the tank.' },
    { id: 'camera', name: 'Snapshot', icon: '📷', level: 'explorer', tip: 'Save a picture with a note to your journal.' },
    { id: 'temp', name: 'Temperature', icon: '🌡️', level: 'detective', tip: 'Room temperature, a heater, an ice cube, or a gradient bar.' },
    { id: 'electro', name: 'Electrodes', icon: '⚡', level: 'detective', tip: 'A weak electric field across the tank.' },
    { id: 'ruler', name: 'Ruler', icon: '📏', level: 'detective', tip: 'Drag to measure in micrometers.' },
    { id: 'overlay', name: 'See the invisible', icon: '🌈', level: 'detective', tip: 'Color maps of oxygen, temperature, light, food and chemicals.' },
    { id: 'oxygen', name: 'Air & coverslip', icon: '🫧', level: 'microscopist', tip: 'Seal the tank or bubble air through it.' },
    { id: 'thick', name: 'Thickener', icon: '🍯', level: 'microscopist', tip: 'Methyl cellulose makes the water syrupy (Luckinbill 1973).' },
    { id: 'yeast', name: 'Stained yeast', icon: '🔴', level: 'microscopist', tip: 'Congo-red yeast lets you watch food vacuoles change color (Fok et al. 1982).' },
    { id: 'irritant', name: 'Irritant puff', icon: '💨', level: 'researcher', tip: 'A puff of carmine particles, like Jennings and Dexter used on Stentor.' },
    { id: 'scalpel', name: 'Microscalpel', icon: '🔪', level: 'researcher', tip: 'Cut a Stentor in two and watch it regenerate.' },
    { id: 'grains', name: 'Colored glass', icon: '✨', level: 'researcher', tip: 'Sprinkle colored glass grains for Difflugia to build with.' }
  ];
  DZ.TOOL_BY_ID = {}; DZ.TOOLS.forEach(function (t) { DZ.TOOL_BY_ID[t.id] = t; });

  DZ.CHEMS = [
    { id: 'salt', name: 'Salt water', color: '#c9ced8', field: 'salt', amount: 2.0, radius: 420, tip: 'Most ciliates back away from salt.' },
    { id: 'acid', name: 'Weak acid', color: '#f2a03d', field: 'acid', amount: 0.45, radius: 420, tip: 'A little acid (like carbonated water) attracts Paramecium; strong acid repels.' },
    { id: 'kcl', name: 'Potassium chloride', color: '#a565d6', field: 'kcl', amount: 1.2, radius: 420, tip: 'K+ depolarizes ciliates: they swim backward for a long time.' },
    { id: 'bact', name: 'Bacteria broth', color: '#a98c5c', field: 'bact', amount: 1.2, radius: 600, tip: 'Food for most ciliates.' },
    { id: 'algae', name: 'Green algae', color: '#4fa651', field: 'algae', amount: 1.0, radius: 600, tip: 'Food for algae eaters.' },
    { id: 'pep', name: 'Peptide (nFMLP)', color: '#de4b8a', field: 'pep', amount: 1.5, radius: 700, tip: 'A chemical that attracts Amoeba (used by De la Fuente et al. 2019).', level: 'researcher' },
    { id: 'lemb', name: 'Predator water', color: '#c25a5a', field: 'lemb', amount: 1.0, radius: 900, tip: 'Water that held Lembadion, a predator of Euplotes.', level: 'microscopist' },
    { id: 'virus', name: 'Chloroviruses', color: '#e055b4', field: 'virus', amount: 1.0, radius: 900, tip: 'Giant viruses of green algae. Halteria eats them (DeLong et al. 2023).', level: 'researcher' },
    { id: 'rinse', name: 'Clean water rinse', color: '#9fd3f5', field: null, tip: 'Washes away chemicals near where you click.' }
  ];
  DZ.CHEM_BY_ID = {}; DZ.CHEMS.forEach(function (c) { DZ.CHEM_BY_ID[c.id] = c; });

  /* ------------------------------------------------------------------
   * Class configuration (set by the teacher page through the class link).
   * ------------------------------------------------------------------ */
  DZ.classConfig = null;
  // Class settings arrive in a link anyone could edit, so keep only safe, expected values.
  DZ.cleanClassConfig = function (cfg) {
    if (!cfg || typeof cfg !== 'object') return null;
    function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
    function ids(v, table) { return Array.isArray(v) ? v.filter(function (id) { return typeof id === 'string' && table[id]; }) : null; }
    var c = { code: str(cfg.code, 24).replace(/[^\w-]/g, ''), name: str(cfg.name, 80), teacher: str(cfg.teacher, 40), instructions: str(cfg.instructions, 600),
      formUrl: /^https:\/\/[^\s"'<>]+$/i.test(cfg.formUrl || '') ? str(cfg.formUrl, 500) : '',
      email: /^[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}$/i.test(cfg.email || '') ? str(cfg.email, 120) : '',
      unlockAll: cfg.unlockAll === true };
    // lists may be sent as "only these" (species/missions) or, when shorter, "all but these" (xSpecies/xMissions)
    function except(list, all) { var x = ids(list, {}) === null ? null : list; if (!x) return null; return all.filter(function (id) { return x.indexOf(id) < 0; }); }
    var allSp = (DZ.SPECIES || []).map(function (q) { return q.id; }), allMs = (DZ.MISSIONS || []).map(function (q) { return q.id; });
    var sp = cfg.xSpecies ? except(cfg.xSpecies, allSp) : ids(cfg.species, DZ.SPECIES_BY_ID || {}); if (sp && sp.length && sp.length < allSp.length) c.species = sp;
    var ms = cfg.xMissions ? except(cfg.xMissions, allMs) : ids(cfg.missions, DZ.MISSION_BY_ID || {}); if (ms && ms.length < allMs.length) c.missions = ms;
    if (Array.isArray(cfg.xp) && cfg.xp.length === DZ.LEVELS.length && cfg.xp.every(function (x, i) { return typeof x === 'number' && isFinite(x) && x >= 0 && (i === 0 || x > cfg.xp[i - 1]); })) c.xp = cfg.xp.slice();
    return c;
  };
  DZ.setClassConfig = function (cfg) { DZ.classConfig = DZ.cleanClassConfig(cfg); };
  function levels() {
    var L = DZ.LEVELS.map(function (l) { return { id: l.id, name: l.name, xp: l.xp, icon: l.icon }; });
    var c = DZ.classConfig;
    if (c && c.xp && c.xp.length === L.length) for (var i = 0; i < L.length; i++) L[i].xp = c.xp[i];
    return L;
  }
  function levelIndex(id) { for (var i = 0; i < DZ.LEVELS.length; i++) if (DZ.LEVELS[i].id === id) return i; return 0; }

  /* ------------------------------------------------------------------ */
  function cyrb53(str, seed) {
    var h1 = 0xdeadbeef ^ (seed || 0), h2 = 0x41c6ce57 ^ (seed || 0);
    for (var i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  function stable(o) { // JSON with sorted keys so checksums are reproducible
    if (o === null || typeof o !== 'object') return JSON.stringify(o);
    if (Array.isArray(o)) return '[' + o.map(stable).join(',') + ']';
    return '{' + Object.keys(o).sort().filter(function (k) { return o[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + stable(o[k]); }).join(',') + '}';
  }

  var L = DZ.Learning = {
    VERSION: '1.0',
    cyrb53: cyrb53,
    levels: levels,
    levelIndex: levelIndex,

    newProfile: function (name, period) {
      return { v: 1, name: name || '', period: period || '', created: Date.now(), xp: 0, xpLog: [], sightings: {}, firstSeen: {}, met: {},
        guideRead: {}, quizzes: {}, missions: {}, journal: [], pets: [], badges: [], settings: {} };
    },
    level: function (P) {
      var Ls = levels(), cur = Ls[0];
      for (var i = 0; i < Ls.length; i++) if (P.xp >= Ls[i].xp) cur = Ls[i];
      if (DZ.classConfig && DZ.classConfig.unlockAll) cur = Ls[Ls.length - 1];
      return cur;
    },
    nextLevel: function (P) { var Ls = levels(), i = levelIndex(L.level(P).id); return Ls[i + 1] || null; },
    atLeast: function (P, levelId) { return levelIndex(L.level(P).id) >= levelIndex(levelId); },
    toolUnlocked: function (P, toolId) { var t = DZ.TOOL_BY_ID[toolId]; return !t || L.atLeast(P, t.level); },
    addXP: function (P, amt, why) {
      if (!amt) return { leveledUp: false, level: L.level(P) };
      var before = L.level(P).id;
      P.xp += amt; P.xpLog.push({ t: Date.now(), amt: amt, why: why });
      if (P.xpLog.length > 600) P.xpLog.splice(0, P.xpLog.length - 600);
      var now = L.level(P);
      return { leveledUp: now.id !== before, level: now };
    },

    /* A student logs a behavior they saw (they must click it while it sparkles). */
    logSighting: function (P, spId, spotId, simTime) {
      var key = spId + ':' + spotId, first = !P.sightings[key];
      P.sightings[key] = (P.sightings[key] || 0) + 1;
      if (first) P.firstSeen[key] = { at: Date.now(), simT: simTime };
      var n = P.sightings[key], xp = first ? 15 : n <= 4 ? 2 : 0;
      var res = L.addXP(P, xp, first ? 'First sighting: ' + spotLabel(spId, spotId) : 'Sighting: ' + spotLabel(spId, spotId));
      return { first: first, xp: xp, count: n, leveledUp: res.leveledUp, level: res.level };
    },
    meet: function (P, spId) { // first time a student inspects a species
      if (P.met[spId]) return { xp: 0 };
      P.met[spId] = Date.now();
      var r = L.addXP(P, 5, 'Met ' + DZ.SPECIES_BY_ID[spId].name); r.xp = 5; return r;
    },
    readGuide: function (P, spId, tier) {
      var key = spId + ':' + tier; if (P.guideRead[key]) return { xp: 0 };
      P.guideRead[key] = Date.now();
      var r = L.addXP(P, 5, 'Read field guide: ' + DZ.SPECIES_BY_ID[spId].name + ' (' + tier + ')'); r.xp = 5; return r;
    },
    speciesSeen: function (P) { return Object.keys(P.met).length; },
    behaviorsSeen: function (P) { return Object.keys(P.sightings).length; },
    totalBehaviors: function () { var n = 0; DZ.SPECIES.forEach(function (s) { n += s.spots.length; }); return n; },

    /* ---------------- quizzes ---------------- */
    makeQuiz: function (P, spId, rnd) {
      rnd = rnd || Math.random;
      var sp = DZ.SPECIES_BY_ID[spId], pool = [];
      var others = DZ.SPECIES.filter(function (s) { return s.id !== spId; });
      function pickOthers(n, f) { var c = others.slice().sort(function () { return rnd() - 0.5; }), out = []; for (var i = 0; i < c.length && out.length < n; i++) if (!f || f(c[i])) out.push(c[i]); return out; }
      function shuffle(q) { var right = q.choices[q.a]; q.choices.sort(function () { return rnd() - 0.5; }); q.a = q.choices.indexOf(right); return q; }
      // explorer: which critter does this?
      var spot = sp.spots[(rnd() * sp.spots.length) | 0];
      var wrong = pickOthers(3, function (s) { return !s.spots.some(function (p) { return p.label === spot.label; }); });
      pool.push(shuffle({ kind: 'behavior', q: 'Which critter does this: "' + spot.label + '"?', choices: [sp.name].concat(wrong.map(function (s) { return s.name; })), a: 0, why: sp.name + ' — ' + spot.label + '.' }));
      var g = pickOthers(3, function (s) { return s.group !== sp.group; }).map(function (s) { return s.group; }).filter(function (v, i, arr) { return arr.indexOf(v) === i; });
      var gs = ['Ciliate', 'Flagellate', 'Amoeba', 'Testate amoeba', 'Heliozoan', 'Dinoflagellate', 'Colonial flagellate'].filter(function (x) { return x !== sp.group; });
      while (g.length < 3) { var cand = gs[(rnd() * gs.length) | 0]; if (g.indexOf(cand) < 0) g.push(cand); }
      pool.push(shuffle({ kind: 'group', q: 'What kind of protist is ' + sp.name + '?', choices: [sp.group].concat(g.slice(0, 3)), a: 0, why: sp.name + ' is a ' + sp.group.toLowerCase() + '.' }));
      if (L.atLeast(P, 'detective')) {
        var bigger = pickOthers(1, function (s) { return Math.abs(s.len - sp.len) / Math.max(s.len, sp.len) > 0.4; })[0];
        if (bigger) pool.push(shuffle({ kind: 'size', q: 'Which is longer?', choices: [sp.len > bigger.len ? sp.name : bigger.name, sp.len > bigger.len ? bigger.name : sp.name], a: 0, why: sp.name + ' is about ' + sp.len + ' µm long; ' + bigger.name + ' about ' + bigger.len + ' µm.' }));
      }
      if (L.atLeast(P, 'microscopist') && sp.quiz) pool.push({ kind: 'research', q: sp.quiz.q, choices: sp.quiz.choices.slice(), a: sp.quiz.a, why: sp.quiz.why });
      var q = pool[L.atLeast(P, 'microscopist') && sp.quiz && rnd() < 0.6 ? pool.length - 1 : (rnd() * pool.length) | 0];
      q.sp = spId; return q;
    },
    answerQuiz: function (P, q, choice) {
      var right = choice === q.a, key = q.sp + ':' + q.kind;
      var rec = P.quizzes[key] || (P.quizzes[key] = { tries: 0, right: 0 });
      rec.tries++; if (right) rec.right++;
      var xp = right ? (rec.right === 1 ? (q.kind === 'research' ? 25 : 10) : 2) : 0;
      var r = L.addXP(P, xp, (right ? 'Quiz correct: ' : 'Quiz: ') + DZ.SPECIES_BY_ID[q.sp].name);
      return { right: right, xp: xp, why: q.why, leveledUp: r.leveledUp, level: r.level };
    },

    /* ---------------- journal ---------------- */
    addJournal: function (P, entry) {
      entry.t = Date.now(); entry.id = cyrb53(entry.t + ':' + (entry.title || '') + Math.random());
      P.journal.push(entry);
      var words = (entry.text || '').trim().split(/\s+/).filter(Boolean).length;
      var today = new Date().toDateString(), countToday = P.journal.filter(function (e) { return new Date(e.t).toDateString() === today && e.xp; }).length;
      var xp = words >= 15 && countToday < 6 ? 10 : 0;
      entry.xp = xp;
      var r = L.addXP(P, xp, 'Journal: ' + (entry.title || 'note'));
      return { xp: xp, leveledUp: r.leveledUp, level: r.level };
    },

    /* ---------------- turn-in packet ---------------- */
    summary: function (P) {
      var done = 0; for (var k in P.missions) if (P.missions[k].status === 'submitted') done++;
      return { xp: P.xp, level: L.level(P).name, species: L.speciesSeen(P), behaviors: L.behaviorsSeen(P), behaviorsTotal: L.totalBehaviors(), missions: done, journal: P.journal.length };
    },
    packet: function (P, opts) {
      opts = opts || {};
      var profile = JSON.parse(JSON.stringify(P));
      profile.journal = profile.journal.map(function (e) { var c = {}; for (var k in e) if (k !== 'img') c[k] = e[k]; if (e.img) c.hasImage = true; return c; }); // pictures stay out of the file to keep it small
      var pkt = { format: 'dropzoo-journal', app: L.VERSION, exported: new Date().toISOString(), classCode: opts.classCode || '', className: opts.className || '', summary: L.summary(P), profile: profile };
      pkt.check = cyrb53(stable(pkt.profile) + '|' + stable(pkt.summary) + '|' + pkt.classCode, 7);
      return pkt;
    },
    verify: function (pkt, classCode) {
      if (!pkt || pkt.format !== 'dropzoo-journal') return false;
      var code = classCode !== undefined ? classCode : pkt.classCode;
      if (code !== pkt.classCode) return false;
      var sum = L.summaryOf(pkt.profile);
      if (sum.xp !== pkt.summary.xp || sum.missions !== pkt.summary.missions) return false;
      return cyrb53(stable(pkt.profile) + '|' + stable(pkt.summary) + '|' + pkt.classCode, 7) === pkt.check;
    },
    summaryOf: function (P) { var done = 0; for (var k in P.missions) if (P.missions[k].status === 'submitted') done++; return { xp: P.xp, missions: done }; }
  };

  function spotLabel(spId, spotId) {
    var sp = DZ.SPECIES_BY_ID[spId]; if (!sp) return spotId;
    for (var i = 0; i < sp.spots.length; i++) if (sp.spots[i].id === spotId) return sp.name + ' — ' + sp.spots[i].label;
    return sp.name + ' — ' + spotId;
  }
  L.spotLabel = spotLabel;

  /* ------------------------------------------------------------------
   * Research missions. Each one recreates a published experiment.
   *   setup   — the tank to start from
   *   steps   — what to do; done(M, sim) checks it automatically
   *   record  — data captured automatically into a table
   *   cer     — Claim / Evidence / Reasoning prompts
   *   finding — what the scientists found (shown after the student submits)
   * ------------------------------------------------------------------ */
  function near(sim, id, p, r) { if (!p) return 0; return sim.countIn(id, function (x, y) { return Math.hypot(x - p.x, y - p.y) < r; }); }
  function meanAt(sim, id, fn) { var s = 0, n = 0; sim.living(id).forEach(function (o) { if (o.state === 'cyst') return; var c = o.att ? o.center() : o; s += fn(c.x, c.y, o); n++; }); return n ? s / n : 0; }
  function pct(v) { return Math.round(v * 100); }
  function active(sim, id) { return sim.living(id).filter(function (o) { return o.state !== 'cyst' && o.state !== 'repcyst'; }).length; }
  function hours(sim) { return Math.round(sim.life / 360) / 10; }

  DZ.MISSIONS = [
    {
      id: 'avoid', title: 'Back Up, Turn, Try Again', level: 'explorer', species: 'paramecium_caudatum', xp: 60,
      refs: ['jennings1906', 'naitoh1969'],
      question: 'What does a Paramecium do when it bumps into something, and does it matter WHERE it is touched?',
      background: 'In 1906 Herbert Jennings watched Paramecium bump into things and described the "avoiding reaction". Later, Naitoh and Eckert poked cells with a tiny glass needle to find out what happens inside.',
      setup: { habitat: 'lakewood', species: { paramecium_caudatum: 14 } },
      tools: ['look', 'poke', 'pipette'],
      steps: [
        { text: 'Pick the Poke tool and touch the FRONT end of a Paramecium.', done: function (M) { return M.n('paramecium_caudatum:avoid:touch') >= 1; } },
        { text: 'Now touch the BACK end of a Paramecium. Watch closely: is it different?', done: function (M) { return M.n('paramecium_caudatum:escape') >= 1; } },
        { text: 'Use the Pipette to drop salt water right in front of a group of swimmers.', done: function (M) { return M.n('paramecium_caudatum:avoid:chem') >= 3; } },
        { text: 'Find a Paramecium bumping into a plant or the glass, and watch what it does.', done: function (M) { return M.n('paramecium_caudatum:avoid:obstacle') >= 2; } }
      ],
      record: { clock: 't', every: 5, cols: ['seconds', 'front touches → backed up', 'back touches → sped forward', 'backed up from chemicals', 'backed up from obstacles'],
        fn: function (sim, M) { return [Math.round(M.elapsed(sim)), M.n('paramecium_caudatum:avoid:touch'), M.n('paramecium_caudatum:escape'), M.n('paramecium_caudatum:avoid:chem'), M.n('paramecium_caudatum:avoid:obstacle')]; } },
      cer: { claim: 'How does a Paramecium respond to touch at the front compared with touch at the back?', evidence: 'What did you see? Use the numbers from your data table.', reasoning: 'Why would backing up and turning be a good strategy for a cell with no eyes or brain?' },
      finding: 'Jennings (1906) described the avoiding reaction: the cell backs up, turns, and tries a new direction. Naitoh & Eckert (1969) showed why: touching the front opens calcium channels, the cilia beat in reverse, and the cell swims backward. Touching the back opens potassium channels and the cell speeds forward. It is an electrical signal, like a tiny nerve impulse.'
    },
    {
      id: 'saltacid', title: 'Salty or Sour?', level: 'explorer', species: 'paramecium_caudatum', xp: 70,
      refs: ['jennings1906'],
      question: 'Do Paramecium gather in some chemicals and avoid others? How do they find the good spots without seeing?',
      background: 'Jennings put drops of different solutions under a microscope slide full of Paramecium and counted where they ended up.',
      setup: { habitat: 'lakewood', species: { paramecium_caudatum: 80 } },
      tools: ['look', 'pipette', 'overlay'],
      steps: [
        { text: 'Drop SALT water on one side of the tank.', done: function (M) { return !!M.marks.salt; } },
        { text: 'Drop WEAK ACID on the other side (at least a third of the tank away).', done: function (M) { return M.marks.acid && M.marks.salt && Math.abs(M.marks.acid.x - M.marks.salt.x) > 2400; } },
        { text: 'Wait one minute and watch. The table counts cells near each drop.', done: function (M, sim) { return M.marks.acid && M.marks.salt && sim.t - Math.max(M.marks.acid.t, M.marks.salt.t) > 60; } },
        { text: 'Switch on "See the invisible" → Weak acid. Watch a Paramecium try to leave the acid drop.', optional: true, done: function (M) { return M.flags.overlay_acid; } }
      ],
      record: { clock: 't', every: 5, cols: ['seconds', 'near salt drop', 'near acid drop'],
        fn: function (sim, M) { return [Math.round(M.elapsed(sim)), near(sim, 'paramecium_caudatum', M.marks.salt, 600), near(sim, 'paramecium_caudatum', M.marks.acid, 600)]; } },
      cer: { claim: 'Where did the Paramecium gather, and where did they stay away from?', evidence: 'Give counts near each drop at the start and after one minute.', reasoning: 'Paramecium do not steer toward the acid. Watch one at the edge of the drop: what does it do when it starts to leave? How could that make a crowd form?' },
      finding: 'Jennings (1906) found that Paramecium collect in weak acid and stay out of salt. They do not aim for the acid: whenever a cell swims out of the acid into plain water, conditions get "worse" and it does an avoiding reaction, which turns it back in. Crowds of Paramecium even make their own acid from the CO₂ they breathe out, which is why groups clump together.'
    },
    {
      id: 'galvano', title: 'Swimming in an Electric Field', level: 'detective', species: 'paramecium_caudatum', xp: 80,
      refs: ['machemer1973', 'naitoh1969'],
      question: 'Which way do Paramecium swim in a weak electric field, and what happens if you flip the poles?',
      background: 'Paramecium are electrically excitable. In a direct-current field, the side facing the positive electrode and the side facing the negative electrode feel opposite voltages.',
      setup: { habitat: 'lakewood', species: { paramecium_caudatum: 60 } },
      tools: ['look', 'electro'],
      steps: [
        { text: 'Turn on the Electrodes. Note which side is − (the cathode).', done: function (M, sim) { return sim.env.electrodes.on && sim.env.electrodes.V >= 1; } },
        { text: 'Wait 20 seconds with the field on.', done: function (M, sim) { return M.flags.fieldOnT && sim.t - M.flags.fieldOnT > 20; } },
        { text: 'Flip the polarity and watch for 20 more seconds.', done: function (M, sim) { return M.flags.flipT && sim.t - M.flags.flipT > 20; } },
        { text: 'Try a weaker or stronger field. Does it change how fast they line up?', optional: true, done: function (M) { return M.flags.vChanged; } }
      ],
      record: { clock: 't', every: 2, cols: ['seconds', 'field', '% in left third', '% in right third'],
        fn: function (sim, M) { var e = sim.env.electrodes; return [Math.round(M.elapsed(sim)), e.on ? e.V + ' V/cm, − on ' + (e.polarity > 0 ? 'right' : 'left') : 'off', pct(sim.fractionIn('paramecium_caudatum', function (x) { return x < W / 3; })), pct(sim.fractionIn('paramecium_caudatum', function (x) { return x > W * 2 / 3; }))]; } },
      cer: { claim: 'Toward which electrode do Paramecium swim?', evidence: 'Use the percentages before the field, with the field, and after flipping it.', reasoning: 'Why might a cell that reverses its cilia when its front end is excited end up swimming toward the − electrode? (Hint: think about which end faces which electrode.)' },
      finding: 'Paramecium swim toward the cathode (−). This is galvanotaxis, described since the 1800s and explained by Machemer & Eckert (1973) and others: the end of the cell facing the cathode is excited (depolarized) and its cilia reverse, while cilia facing the anode beat harder. The cell is turned until its front points at the cathode.'
    },
    {
      id: 'thermo', title: 'Goldilocks Temperature', level: 'detective', species: 'paramecium_caudatum', xp: 80,
      refs: ['tawada1972'],
      question: 'In a tank that is cold on one end and warm on the other, where do Paramecium end up? Does it depend on how they were raised?',
      background: 'Tawada and Oosawa (1972) put Paramecium in a temperature gradient and counted where they gathered.',
      setup: { habitat: 'lakewood', species: { paramecium_caudatum: 80 } },
      tools: ['look', 'temp', 'overlay'],
      steps: [
        { text: 'Turn on the Temperature Gradient bar (12 °C → 36 °C).', done: function (M, sim) { return !!sim.env.tgrad; } },
        { text: 'Wait 90 seconds. Where do most of them gather? (Look at the table.)', done: function (M, sim) { return M.flags.tgradT && sim.t - M.flags.tgradT > 90; } },
        { text: 'Advanced: turn the gradient off, set the room to 30 °C, warp time for a day, then test again.', optional: true, done: function (M, sim) { return meanAt(sim, 'paramecium_caudatum', function (x, y, o) { return o.tPref; }) > 27 && !!sim.env.tgrad; } }
      ],
      record: { clock: 't', every: 5, cols: ['seconds', 'coldest fifth %', '2nd %', 'middle %', '4th %', 'warmest fifth %', 'avg temp at cells °C'],
        fn: function (sim, M) {
          var row = [Math.round(M.elapsed(sim))];
          for (var q = 0; q < 5; q++) row.push(pct(sim.fractionIn('paramecium_caudatum', function (x) { return x >= q * W / 5 && x < (q + 1) * W / 5; })));
          row.push(Math.round(meanAt(sim, 'paramecium_caudatum', function (x, y) { return sim.env.tempAt(x, y); }) * 10) / 10);
          return row;
        } },
      cer: { claim: 'At about what temperature did the Paramecium gather?', evidence: 'Use the percentages in each fifth and the average temperature.', reasoning: 'Watch individuals: do they steer, or do they back up more when things get worse? Explain how that leads to a crowd at one temperature.' },
      finding: 'Tawada & Oosawa (1972) found that Paramecium gather near the temperature they were cultured at. They do it by klinokinesis: when temperature changes away from the preferred one, they do more avoiding reactions. Cells raised warmer prefer warmer water, so the preference is learned from experience (acclimation).'
    },
    {
      id: 'colors', title: 'Green Eye Sees Blue', level: 'detective', species: 'euglena_gracilis', xp: 80,
      refs: ['hader2017', 'kim1984'],
      question: 'Does Euglena swim toward every color of light, or only some?',
      background: 'Euglena has a red eyespot next to a light-sensing swelling on its flagellum. Scientists test which colors it responds to by using colored filters.',
      setup: { habitat: 'lakewood', species: { euglena_gracilis: 60 }, env: function (env) { env.overhead.on = false; } },
      tools: ['look', 'light'],
      steps: [
        { text: 'Turn on the LEFT side lamp with a BLUE filter (medium brightness). Wait 2 minutes.', done: function (M, sim) { var l = sim.env.side.left; return l && l.color === 'blue' && M.flags.colorT && sim.t - M.flags.colorT > 120; } },
        { text: 'Switch the filter to RED. Wait 2 minutes.', done: function (M, sim) { var l = sim.env.side.left; return l && l.color === 'red' && M.flags.colorT && sim.t - M.flags.colorT > 120; } },
        { text: 'Try GREEN, then very BRIGHT blue. What changes?', optional: true, done: function (M) { return M.flags.triedGreen && M.flags.triedBright; } }
      ],
      record: { clock: 't', every: 10, cols: ['seconds', 'left lamp', '% near the lamp (left 40%)'],
        fn: function (sim, M) { var l = sim.env.side.left; return [Math.round(M.elapsed(sim)), l ? l.color + ' ' + Math.round(l.intensity * 100) + '%' : 'off', pct(sim.fractionIn('euglena_gracilis', function (x) { return x < W * 0.4; }))]; } },
      cer: { claim: 'Which colors does Euglena respond to?', evidence: 'Compare the percentage near the lamp for each color.', reasoning: 'Why would a green, photosynthesizing cell be most sensitive to blue light? What happened in very bright light, and why might that protect it?' },
      finding: 'Euglena swims toward weak blue light and is nearly blind to red (Häder & Iseki 2017 review its photoreceptor, a flavin-based protein that absorbs blue). In very bright light it turns away, protecting its chloroplasts. Other protists see different colors: Stentor coeruleus is most sensitive to orange-red light around 610–620 nm and swims away from it (Kim et al. 1984).'
    },
    {
      id: 'habituation', title: 'Can a Single Cell Learn?', level: 'microscopist', species: 'stentor_coeruleus', xp: 110,
      refs: ['rajan2023', 'jennings1906'],
      question: 'If you tap a Stentor gently again and again, does it keep contracting?',
      background: 'Stentor contracts into a ball when disturbed. Rajan et al. (2023) tapped hundreds of Stentor once a minute and filmed each cell.',
      setup: { habitat: 'lakewood', species: { stentor_coeruleus: 30 } },
      tools: ['look', 'tap'],
      steps: [
        { text: 'Give the tank one GENTLE tap. How many Stentor contract?', done: function (M) { return M.taps >= 1; } },
        { text: 'Turn on Auto-tap (gentle). Collect at least 20 taps. Speed up time if you like.', done: function (M) { return M.taps >= 20; } },
        { text: 'Now give one STRONG tap. Do the "tired" cells respond?', done: function (M) { return M.strongAfter >= 1; } },
        { text: 'Stop tapping for 15 minutes, then tap gently again. Did they recover?', optional: true, done: function (M) { return M.flags.recovered; } }
      ],
      record: { clock: 'event', cols: ['tap #', 'strength', '% of Stentor that contracted'] },
      cer: { claim: 'What happened to the Stentor’s response as the gentle taps continued?', evidence: 'Use your table: early taps vs late taps, and the strong tap.', reasoning: 'Is this tiredness, or learning? Use the strong-tap result to argue your side. (If they still contract to a strong tap, are their muscles worn out?)' },
      finding: 'Rajan et al. (2023) found Stentor stop responding to repeated gentle taps: habituation, the simplest kind of learning. Watching single cells, they found each cell switches suddenly from "responsive" to "habituated" at its own time, instead of fading gradually. Strong taps still work, so the cells are not just exhausted.'
    },
    {
      id: 'roeseli', title: 'A Cell That Makes Decisions', level: 'researcher', species: 'stentor_roeseli', xp: 130,
      refs: ['dexter2019', 'jennings1906'],
      question: 'If you keep bothering a Stentor roeseli, does it always react the same way?',
      background: 'Jennings (1902) said S. roeseli escalated from bending away, to reversing its cilia, to contracting, to swimming away. Nobody could repeat it for 100 years, until Dexter et al. (2019) used a micro-pipette of irritating particles.',
      setup: { habitat: 'lakewood', species: { stentor_roeseli: 14 } },
      tools: ['look', 'irritant'],
      steps: [
        { text: 'Use the Irritant puff on ONE S. roeseli, again and again (a puff every few seconds).', done: function (M) { return M.n('stentor_roeseli:bend') + M.n('stentor_roeseli:ciliarev') >= 2; } },
        { text: 'Keep puffing the same cell until it either contracts or detaches.', done: function (M) { return M.n('stentor_roeseli:contract') >= 1; } },
        { text: 'Repeat with other cells until you have seen at least 8 "final choices" (contract or detach after escalating).', done: function (M) { return M.roeseliChoices() >= 8; } }
      ],
      record: { clock: 'event', cols: ['cell', 'puff #', 'action'] },
      cer: { claim: 'Did S. roeseli follow a sequence? At the end, how did it choose between contracting and detaching?', evidence: 'Use the action sequences and how many cells contracted vs detached at the end.', reasoning: 'Why might a cell try cheap responses before expensive ones? What does a 50/50 final choice suggest?' },
      finding: 'Dexter et al. (2019) found S. roeseli usually bends first, then reverses its cilia, then contracts, and finally detaches: a hierarchy of avoidance. The choice between contracting and detaching was close to a coin toss (about 50/50), as if the cell "decides" at random once the cheaper options fail.'
    },
    {
      id: 'trigger', title: 'Lightning in the Tank', level: 'researcher', species: 'spirostomum_ambiguum', xp: 130,
      refs: ['mathijssen2019'],
      question: 'When one Spirostomum contracts, does it set off its neighbors? Does crowding matter?',
      background: 'Spirostomum is one of the fastest-contracting cells known. Mathijssen et al. (2019) filmed colonies and saw contraction waves spread across thousands of cells.',
      setup: { habitat: 'ditch', species: { spirostomum_ambiguum: 12 } },
      tools: ['look', 'poke', 'add'],
      steps: [
        { text: 'Poke ONE Spirostomum while there are only a few. How many others contract?', done: function (M) { return M.waves.length >= 1; } },
        { text: 'Add many more Spirostomum (at least 80 in the tank).', done: function (M, sim) { return sim.countSpecies('spirostomum_ambiguum') >= 80; } },
        { text: 'Poke one again (wait 5 s between pokes). Do it at least 3 times.', done: function (M) { return M.waves.filter(function (w) { return w.n >= 80; }).length >= 3; } }
      ],
      record: { clock: 'event', cols: ['poke #', 'Spirostomum in tank', 'neighbors that contracted', '% of the tank'] },
      cer: { claim: 'How does the number of Spirostomum affect whether a contraction spreads?', evidence: 'Compare the % triggered in sparse and crowded tanks.', reasoning: 'The signal is a fast water flow, not a chemical. Why would it need the cells to be close together?' },
      finding: 'Mathijssen et al. (2019) found that one cell’s ultra-fast contraction pushes the water hard enough to trigger nearby cells, making a "trigger wave" that crosses the colony at about 0.25 m/s, far faster than the cells swim. Waves only spread when cells are packed above a critical density. This may warn the whole colony about predators.'
    },
    {
      id: 'predprey', title: 'Predator vs. Prey', level: 'microscopist', species: 'didinium_nasutum', xp: 130,
      refs: ['gause1934', 'luckinbill1973'],
      question: 'Can Didinium and Paramecium live together, or does the predator eat itself out of food? Can you change the outcome?',
      background: 'In the 1930s Georgy Gause put Didinium in a tube of Paramecium. In 1973 Leo Luckinbill tried again, but made the water thick and syrupy.',
      setup: { habitat: 'hay', species: { paramecium_caudatum: 60, didinium_nasutum: 6 }, warp: 3600 },
      tools: ['look', 'thick'],
      steps: [
        { text: 'Run the time-lapse (1 hour per second) and watch the graph.', done: function (M, sim) { return sim.life > 6 * 3600; } },
        { text: 'Keep going until one species is gone or 15 days pass. Record the day.', done: function (M, sim) { return M.endOf(1) !== null; } },
        { text: 'Press "Restart this mission" with the Thickener on (methyl cellulose), and run it again.', done: function (M, sim) { return M.endOf(2) !== null && M.runs[1] && M.runs[1].visc > 1; } }
      ],
      record: { clock: 'life', every: 3 * 3600, cols: ['run', 'day', 'Paramecium', 'Didinium (active)', 'Didinium cysts'],
        fn: function (sim, M) { return [M.run, Math.round(sim.life / 8640) / 10, sim.countSpecies('paramecium_caudatum'), active(sim, 'didinium_nasutum'), sim.countSpecies('didinium_nasutum') - active(sim, 'didinium_nasutum')]; } },
      cer: { claim: 'What happened to the predator and prey in plain water, and in thick water?', evidence: 'Use the day each run ended and the population numbers.', reasoning: 'How does thick water change how often a Didinium bumps into a Paramecium? Why would that help BOTH species last longer?' },
      finding: 'Gause (1934) found Didinium ate every Paramecium and then starved, unless he kept adding prey. Luckinbill (1973) thickened the water with methyl cellulose: predators met prey less often, so the populations rose and fell together for much longer. This simulation is simplified (fewer cells, a tiny tank), so the days will not match the papers exactly. Check whether the pattern does.'
    },
    {
      id: 'virus', title: 'The Virus Eaters', level: 'researcher', species: 'halteria_grandinella', xp: 130,
      refs: ['delong2023'],
      question: 'Can a protist live by eating only viruses?',
      background: 'Viruses are everywhere in pond water. DeLong et al. (2023) gave Halteria chloroviruses as their only food and counted both.',
      setup: { habitat: 'bangs', species: { halteria_grandinella: 10 }, env: function (env) { env.setEverywhere('bact', 0); env.setEverywhere('algae', 0); env.setEverywhere('nutr', 0); } },
      tools: ['look', 'pipette', 'overlay'],
      steps: [
        { text: 'Use the Pipette to add Chloroviruses in several places (or everywhere).', done: function (M, sim) { return sim.env.mean('virus') > 0.3; } },
        { text: 'Warp time 2 days. Watch the Halteria count and the virus level.', done: function (M, sim) { return sim.life - (M.flags.virusT || 0) >= 2 * 86400 && M.flags.virusT !== undefined; } },
        { text: 'Control: restart and run 2 days WITHOUT adding viruses.', optional: true, done: function (M) { return M.flags.controlDone; } }
      ],
      record: { clock: 'life', every: 4 * 3600, cols: ['run', 'hour', 'Halteria', 'virus level (relative)'],
        fn: function (sim, M) { return [M.run, Math.round(sim.life / 3600), sim.countSpecies('halteria_grandinella'), Math.round(sim.env.mean('virus') * 1000) / 1000]; } },
      cer: { claim: 'Can Halteria grow on viruses alone?', evidence: 'Give the Halteria counts and virus levels at the start and after 2 days, and the control if you ran it.', reasoning: 'Viruses contain nitrogen, phosphorus and fats. Why might eating them matter for a whole pond food web?' },
      finding: 'DeLong et al. (2023) found Halteria grew about 15-fold in two days on chloroviruses alone, while virus numbers dropped about 100-fold. They called it virovory. The simulation shows the same direction with smaller numbers.'
    },
    {
      id: 'cold', title: 'Cold Snap', level: 'microscopist', species: 'actinosphaerium_eichhornii', xp: 100,
      refs: ['tilney1967'],
      question: 'What happens to the sunbeam-like arms of Actinosphaerium in the cold, and how fast do they come back?',
      background: 'Each axopod is held stiff by a bundle of microtubules. Tilney & Porter (1967) chilled the cells to see if the microtubules matter.',
      setup: { habitat: 'volo', species: { actinosphaerium_eichhornii: 6, paramecium_caudatum: 15 } },
      tools: ['look', 'temp'],
      steps: [
        { text: 'Cool the tank to 4 °C (Temperature → room).', done: function (M, sim) { return sim.env.room <= 5; } },
        { text: 'Warp time and watch the axopods.', done: function (M) { return M.n('actinosphaerium_eichhornii:retract') >= 1; } },
        { text: 'Warm the tank back to 20 °C. How many minutes until the axopods are back?', done: function (M) { return M.n('actinosphaerium_eichhornii:regrow') >= 1; } }
      ],
      record: { clock: 'life', every: 300, cols: ['minute', 'room °C', 'axopod length (% of normal)'],
        fn: function (sim, M) { return [Math.round(M.elapsedLife(sim) / 60), sim.env.room, pct(meanAt(sim, 'actinosphaerium_eichhornii', function (x, y, o) { return o.mem.axo; }))]; } },
      cer: { claim: 'What does cold do to the axopods, and how long did they take to regrow?', evidence: 'Use the table and the time you warmed the tank.', reasoning: 'Microtubules disappear in the cold. What does this tell you about what holds the arms up?' },
      finding: 'At 4 °C the axopods retract and their microtubules come apart. After warming, microtubules rebuild and the axopods grow back to full length in 30–45 minutes (Tilney & Porter 1967). This helped show that microtubules hold cell shape.'
    },
    {
      id: 'oxygen', title: 'The Oxygen Line', level: 'researcher', species: 'loxodes_striatus', xp: 120,
      refs: ['fenchel1984', 'loxodesO2'],
      question: 'Where does Loxodes live in a pond, and how does it find that place?',
      background: 'Loxodes lives near the mucky bottom where oxygen is low. It has tiny gravity sensors called Müller bodies.',
      setup: { habitat: 'ditch', species: { loxodes_striatus: 40, paramecium_caudatum: 40 } },
      tools: ['look', 'overlay', 'oxygen'],
      steps: [
        { text: 'Turn on "See the invisible" → Oxygen.', done: function (M) { return M.flags.overlay_o2; } },
        { text: 'Watch for 2 minutes. Compare where Loxodes and Paramecium swim.', done: function (M, sim) { return M.elapsed(sim) > 120; } },
        { text: 'Bubble air through the tank (Air & coverslip → air pump) and warp a few hours. Where does Loxodes go now?', done: function (M, sim) { return sim.env.pump && M.flags.pumpLife !== undefined && sim.life - M.flags.pumpLife > 2 * 3600; } }
      ],
      record: { clock: 't', every: 10, cols: ['seconds', 'O₂ at Loxodes (%)', 'O₂ at Paramecium (%)', 'Loxodes depth (mm)', 'Paramecium depth (mm)'],
        fn: function (sim, M) {
          return [Math.round(M.elapsed(sim)), Math.round(meanAt(sim, 'loxodes_striatus', function (x, y) { return sim.env.get('o2', x, y); })), Math.round(meanAt(sim, 'paramecium_caudatum', function (x, y) { return sim.env.get('o2', x, y); })),
            Math.round(meanAt(sim, 'loxodes_striatus', function (x, y) { return y; }) / 100) / 10, Math.round(meanAt(sim, 'paramecium_caudatum', function (x, y) { return y; }) / 100) / 10];
        } },
      cer: { claim: 'Where does Loxodes stay, compared with Paramecium?', evidence: 'Use the oxygen values and depths.', reasoning: 'Loxodes swims DOWN when oxygen is high and UP when there is almost none. Explain how that keeps it in a thin layer.' },
      finding: 'Fenchel & Finlay (1984) showed that Loxodes uses gravity, sensed by its Müller bodies, to stay in a low-oxygen layer: in well-oxygenated water it swims down, and in water with almost no oxygen it swims up. Its "favorite" oxygen level is only a few percent of air.'
    },
    {
      id: 'amoeba', title: 'Training an Amoeba', level: 'naturalist', species: 'amoeba_proteus', xp: 160,
      refs: ['delafuente2019'],
      question: 'Can an amoeba learn to link an electric field with food?',
      background: 'De la Fuente et al. (2019) used a classic conditioning design, like Pavlov’s dogs, but with a single cell.',
      setup: { habitat: 'lakewood', species: { amoeba_proteus: 30 } },
      tools: ['look', 'electro', 'pipette'],
      steps: [
        { text: 'Turn on the Electrodes (− on the right). Warp 10 minutes. Which way do amoebae crawl?', done: function (M, sim) { return M.phaseMinutes('field') >= 10; } },
        { text: 'Training: drop Peptide near the + electrode (left wall) and keep the field ON for 30 minutes (re-drop the peptide every few minutes).', done: function (M, sim) { return M.phaseMinutes('train') >= 30; } },
        { text: 'Test: rinse the peptide away, keep the field ON, and warp 20 minutes. Which way do they go now?', done: function (M, sim) { return M.phaseMinutes('test') >= 20; } }
      ],
      record: { clock: 'life', every: 120, cols: ['minute', 'phase', '% moving toward −', '% moving toward +'],
        fn: function (sim, M) {
          var to = M.amoebaDirections(sim);
          return [Math.round(M.elapsedLife(sim) / 60), M.phase || '—', to.cath, to.anode];
        } },
      cer: { claim: 'Did training change how the amoebae respond to the field alone?', evidence: 'Compare % moving toward each electrode before and after training.', reasoning: 'Explain this using the words stimulus, response and association. Why do the researchers call it conditioning?' },
      finding: 'Without training, nearly all Amoeba proteus crawl toward the cathode (−). After 30 minutes of the field paired with the attractant peptide at the anode, about half the cells became "conditioned": when tested with the field alone, most of them (82%) crawled toward the anode, and the memory lasted about 44 minutes on average (De la Fuente et al. 2019).'
    },
    {
      id: 'succession', title: 'The Hay Jar Story', level: 'naturalist', species: 'colpoda_cucullus', xp: 150,
      refs: ['woodruff1912'],
      question: 'In a new hay infusion, which protists show up first, and which come later?',
      background: 'In 1912 Lorande Woodruff counted the protozoa in hay infusions for weeks and saw the same order again and again.',
      setup: { habitat: 'hay', species: { colpoda_cucullus: 3, paramecium_caudatum: 3, euplotes_octocarinatus: 2, vorticella_convallaria: 2, amoeba_proteus: 1, halteria_grandinella: 3 }, warp: 3600 },
      tools: ['look', 'add'],
      steps: [
        { text: 'Run the time-lapse. Watch the population graph.', done: function (M, sim) { return sim.life > 3 * 86400; } },
        { text: 'Keep going to day 14.', done: function (M, sim) { return sim.life > 14 * 86400; } },
        { text: 'Compare your order with Woodruff’s order (shown after you submit). Where does the model agree or disagree?', done: function (M) { return true; } }
      ],
      record: { clock: 'life', every: 86400, cols: ['day', 'Colpoda', 'Paramecium', 'Euplotes', 'Vorticella', 'Halteria', 'Amoeba'],
        fn: function (sim) { return [Math.round(sim.life / 86400), sim.countSpecies('colpoda_cucullus'), sim.countSpecies('paramecium_caudatum'), sim.countSpecies('euplotes_octocarinatus'), sim.countSpecies('vorticella_convallaria'), sim.countSpecies('halteria_grandinella'), sim.countSpecies('amoeba_proteus')]; } },
      cer: { claim: 'In what order did the populations peak in your hay jar?', evidence: 'Use the daily counts.', reasoning: 'This simulation only includes food, growth speed and cysts. Name one thing a real hay jar has that this model leaves out, and how it might change the order.' },
      finding: 'Woodruff (1912) found a regular sequence: small flagellates first, then Colpoda, then hypotrichs like Euplotes, then Paramecium, then Vorticella, and amoebae last. Fast growers that hatch from cysts get there first. Real jars also change in acidity, oxygen and toxins over time. A model is only as good as what it includes!'
    }
  ];
  DZ.MISSION_BY_ID = {}; DZ.MISSIONS.forEach(function (m) { DZ.MISSION_BY_ID[m.id] = m; });

  /* ------------------------------------------------------------------
   * Mission runtime: follows events and tool use, checks steps,
   * and records data rows. Saved inside the student profile.
   * ------------------------------------------------------------------ */
  function MissionRun(def, saved) {
    this.def = def;
    this.ev = {}; this.marks = {}; this.flags = {}; this.rows = []; this.stepDone = [];
    this.taps = 0; this.strongAfter = 0; this.waves = []; this.seq = {}; this.run = 1; this.runs = [];
    this.t0 = null; this.life0 = null; this.lastRec = -1e12; this.phase = null; this.phaseLife = {}; this.amoebaX = {};
    this.pendingWave = null; this.lastTapN = null;
    if (saved) for (var k in saved) if (k !== 'def') this[k] = saved[k];
  }
  DZ.MissionRun = MissionRun;
  MissionRun.prototype.toJSON = function () {
    var o = {}; for (var k in this) if (k !== 'def' && k !== 'pendingWave' && typeof this[k] !== 'function') o[k] = this[k];
    o.id = this.def.id; return o;
  };
  MissionRun.prototype.n = function (key) { return this.ev[key] || 0; };
  MissionRun.prototype.elapsed = function (sim) { return this.t0 === null ? 0 : sim.t - this.t0; };
  MissionRun.prototype.elapsedLife = function (sim) { return this.life0 === null ? 0 : sim.life - this.life0; };
  MissionRun.prototype.endOf = function (run) { var r = this.runs[run - 1]; return r && r.endDay !== undefined ? r.endDay : null; };
  MissionRun.prototype.phaseMinutes = function (p) { return (this.phaseLife[p] || 0) / 60; };
  MissionRun.prototype.roeseliChoices = function () {
    var n = 0; for (var id in this.seq) { var s = this.seq[id]; for (var i = 0; i < s.length; i++) if ((s[i] === 'contract' || s[i] === 'detach') && i > 0) { n++; break; } }
    return n;
  };
  MissionRun.prototype.amoebaDirections = function (sim) {
    var cath = 0, anode = 0, n = 0, el = sim.env.electrodes, cathRight = el.polarity > 0, self = this;
    sim.living('amoeba_proteus').forEach(function (o) {
      var x0 = self.amoebaX[o.id]; if (x0 === undefined) return;
      var dx = o.x - x0; if (Math.abs(dx) < 5) return;
      n++; if ((dx > 0) === cathRight) cath++; else anode++;
    });
    return { cath: n ? pct(cath / n) : 0, anode: n ? pct(anode / n) : 0 };
  };

  // Build the tank for this mission.
  MissionRun.prototype.setup = function (sim, opts) {
    var s = this.def.setup; opts = opts || {};
    sim.reset(s.habitat);
    var env = sim.env;
    if (s.env) s.env(env);
    if (opts.visc) env.visc = opts.visc;
    for (var id in s.species) sim.addMany(id, s.species[id]);
    sim.rebuildGrid();
    sim.warp = s.warp || 1; sim.slow = 1;
    this.t0 = sim.t; this.life0 = sim.life; this.lastRec = -1e12;
    this.runs.push({ run: this.run, visc: env.visc, started: Date.now() });
    this.amoebaX = {}; var self = this;
    sim.living('amoeba_proteus').forEach(function (o) { self.amoebaX[o.id] = o.x; });
  };
  MissionRun.prototype.restart = function (sim, opts) {
    var cur = this.runs[this.runs.length - 1];
    if (cur && cur.endDay === undefined) cur.endDay = Math.round(sim.life / 8640) / 10;
    this.run++;
    // a restart is a fresh tank: per-run counters start over (finished steps stay checked)
    this.ev = {}; this.marks = {}; this.taps = 0; this.strongAfter = 0; this.waves = []; this.seq = {};
    this.pendingWave = null; this.lastTapN = null; this.phase = null; this.phaseLife = {};
    var rec = this.def.record;
    if (!(rec && rec.cols && rec.cols[0] === 'run')) this.rows = []; // multi-run missions keep earlier runs to compare
    this.t0 = null;
    this.setup(sim, opts);
  };

  MissionRun.prototype.onEvent = function (ev, sim) {
    var key = ev.species + ':' + ev.type;
    this.ev[key] = (this.ev[key] || 0) + 1;
    if (ev.extra && typeof ev.extra === 'string') { var k2 = key + ':' + ev.extra; this.ev[k2] = (this.ev[k2] || 0) + 1; }
    this.ev[ev.type] = (this.ev[ev.type] || 0) + 1;
    var id = this.def.id;
    if (id === 'roeseli' && ev.species === 'stentor_roeseli' && ['bend', 'ciliarev', 'contract', 'detach'].indexOf(ev.type) >= 0 && ev.org) {
      var s = this.seq[ev.org] || (this.seq[ev.org] = []); s.push(ev.type);
      this.rows.push(['#' + ev.org, s.length, ev.type]);
    }
    if (id === 'trigger' && ev.species === 'spirostomum_ambiguum' && (ev.type === 'contract' || ev.type === 'trigger')) {
      if (!this.pendingWave) { if (ev.type === 'contract') this.pendingWave = { t: sim.t, n: sim.countSpecies('spirostomum_ambiguum'), k: 0 }; }
      else this.pendingWave.k++;
    }
    if (id === 'cold' && ev.type === 'regrow' && this.flags.warmLife !== undefined) this.flags.regrowMin = Math.round((sim.life - this.flags.warmLife) / 60);
  };

  MissionRun.prototype.onTool = function (name, info, sim) {
    info = info || {};
    var f = this.flags;
    if (name === 'pipette') {
      this.marks[info.chem] = { x: info.x, y: info.y, t: sim.t };
      if (info.chem === 'virus') { var cr = this.runs[this.runs.length - 1]; if (cr) cr.virus = true; }
    }
    if (name === 'electrodes') {
      var e = sim.env.electrodes;
      if (e.on && !f.fieldOnT) f.fieldOnT = sim.t;
      if (f.lastPol !== undefined && f.lastPol !== e.polarity && e.on) f.flipT = sim.t;
      if (f.lastV !== undefined && f.lastV !== e.V) f.vChanged = true;
      f.lastPol = e.polarity; f.lastV = e.V;
    }
    if (name === 'tgrad' && sim.env.tgrad) f.tgradT = sim.t;
    if (name === 'lamp') {
      var l = sim.env.side.left;
      if (l) { if (l.color !== f.lastColor) f.colorT = sim.t; f.lastColor = l.color; if (l.color === 'green') f.triedGreen = true; if (l.color === 'blue' && l.intensity >= 0.9) f.triedBright = true; }
    }
    if (name === 'overlay' && info.overlay) f['overlay_' + info.overlay] = true;
    if (name === 'pump' && sim.env.pump) f.pumpLife = sim.life;
    if (name === 'temp' && this.def.id === 'cold' && sim.env.room >= 18 && f.warmLife === undefined && this.n('actinosphaerium_eichhornii:retract') > 0) f.warmLife = sim.life;
    if (name === 'tap') this.noteTap(sim);
  };

  MissionRun.prototype.noteTap = function (sim) {
    if (this.def.id !== 'habituation') return;
    var log = sim.tapLog[sim.tapLog.length - 1]; if (!log || log.n === this.lastTapN) return;
    this.lastTapN = log.n;
    var res = log.results, k = res.filter(function (r) { return r.contracted; }).length;
    var p = res.length ? pct(k / res.length) : 0;
    this.taps++;
    if (log.strong && this.taps > 10) this.strongAfter++;
    if (this.flags.lastTapT !== undefined && log.t - this.flags.lastTapT > 900 && this.taps > 10 && !log.strong) this.flags.recovered = true;
    this.flags.lastTapT = log.t;
    this.rows.push([this.taps, log.strong ? 'strong' : 'gentle', p]);
  };

  // Called every frame.
  MissionRun.prototype.tick = function (sim) {
    var def = this.def, rec = def.record;
    if (this.t0 === null) { this.t0 = sim.t; this.life0 = sim.life; }
    // auto-taps happen inside the simulation; pick them up here
    if (def.id === 'habituation') this.noteTap(sim);
    if (def.id === 'trigger' && this.pendingWave && sim.t - this.pendingWave.t > 1) {
      var w = this.pendingWave; this.pendingWave = null; this.waves.push(w);
      this.rows.push([this.waves.length, w.n, w.k, pct(w.k / Math.max(1, w.n - 1))]);
    }
    if (def.id === 'amoeba') this.amoebaPhase(sim);
    if (def.id === 'predprey') {
      var cur = this.runs[this.runs.length - 1];
      if (cur && cur.endDay === undefined && (sim.countSpecies('paramecium_caudatum') === 0 || sim.countSpecies('didinium_nasutum') === 0 || sim.life > 15 * 86400)) cur.endDay = Math.round(sim.life / 8640) / 10;
    }
    if (def.id === 'virus') {
      var vr = this.runs[this.runs.length - 1];
      if (sim.env.mean('virus') > 0.3) { if (vr) vr.virus = true; if (this.flags.virusT === undefined) this.flags.virusT = sim.life; }
      if (vr && !vr.virus && this.run > 1 && sim.life > 2 * 86400) this.flags.controlDone = true;
    }
    if (rec && rec.fn) {
      var clock = rec.clock === 'life' ? sim.life : sim.t;
      if (clock - this.lastRec >= rec.every) { this.lastRec = clock; this.rows.push(rec.fn(sim, this)); if (this.rows.length > 400) this.rows.shift(); }
    }
    for (var i = 0; i < def.steps.length; i++) if (!this.stepDone[i] && def.steps[i].done(this, sim)) this.stepDone[i] = true;
  };
  MissionRun.prototype.amoebaPhase = function (sim) {
    var el = sim.env.electrodes, fieldOn = el.on && el.V >= 2;
    var anodeX = el.polarity > 0 ? 300 : W - 300;
    var pepAnode = sim.env.get('pep', anodeX, H - 600), pepMean = sim.env.mean('pep');
    var phase = !fieldOn ? null : pepAnode > 0.05 ? 'train' : this.phaseLife.train >= 20 * 60 ? 'test' : 'field';
    if (phase !== this.phase) {
      this.phase = phase; this.phaseStart = sim.life; var self = this;
      sim.living('amoeba_proteus').forEach(function (o) { self.amoebaX[o.id] = o.x; });
    }
    if (phase) { this.phaseLife[phase] = (this.phaseLife[phase] || 0) + Math.max(0, sim.life - (this.lastLife || sim.life)); }
    this.lastLife = sim.life;
  };
  MissionRun.prototype.required = function () { return this.def.steps.filter(function (s) { return !s.optional; }).length; };
  MissionRun.prototype.progress = function () {
    var n = 0, req = 0; for (var i = 0; i < this.def.steps.length; i++) if (!this.def.steps[i].optional) { req++; if (this.stepDone[i]) n++; }
    return { done: n, of: req, complete: n >= req };
  };
  MissionRun.prototype.cols = function () { return this.def.record.cols; };
  /* Printable journal report (used by the student app and the teacher dashboard). */
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  DZ.esc = esc;
  DZ.reportHTML = function (pkt, journal) {
    var p = pkt.profile, S = pkt.summary;
    var css = 'body{font-family:system-ui,Arial,sans-serif;max-width:800px;margin:24px auto;color:#111;line-height:1.45}h1{margin-bottom:0}table{border-collapse:collapse;font-size:12px;margin:6px 0}td,th{border:1px solid #bbb;padding:3px 6px}.muted{color:#666}.box{border:1px solid #ccc;border-radius:8px;padding:10px 14px;margin:12px 0;page-break-inside:avoid}img{max-width:320px;border-radius:6px}';
    var h = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Drop Zoo journal — ' + esc(p.name) + '</title><style>' + css + '</style></head><body>';
    h += '<h1>Drop Zoo Field Journal</h1><p class="muted">' + esc(p.name) + (p.period ? ' · ' + esc(p.period) : '') + (pkt.className ? ' · ' + esc(pkt.className) : '') + ' · exported ' + esc(new Date(pkt.exported).toLocaleString()) + '</p>';
    h += '<p><b>Level:</b> ' + esc(S.level) + ' · <b>XP:</b> ' + S.xp + ' · <b>Species met:</b> ' + S.species + ' · <b>Behaviors seen:</b> ' + S.behaviors + '/' + S.behaviorsTotal + ' · <b>Missions:</b> ' + S.missions + '</p>';
    var ms = Object.keys(p.missions).filter(function (k) { return p.missions[k].status === 'submitted'; });
    if (ms.length) h += '<h2>Mission reports</h2>' + ms.map(function (k) { var m = p.missions[k]; return '<div class="box"><h3>' + esc(m.title) + '</h3><p><b>Claim:</b> ' + esc(m.cer.claim) + '</p><p><b>Evidence:</b> ' + esc(m.cer.evidence) + '</p><p><b>Reasoning:</b> ' + esc(m.cer.reasoning) + '</p><table><tr>' + m.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' + m.rows.slice(-25).map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>'; }).join('');
    var sightings = Object.keys(p.sightings);
    if (sightings.length) h += '<h2>Behaviors observed</h2><ul>' + sightings.map(function (k) { var a = k.split(':'); return '<li>' + esc(DZ.Learning.spotLabel(a[0], a[1])) + ' ×' + p.sightings[k] + '</li>'; }).join('') + '</ul>';
    var J = journal || p.journal;
    if (J.length) h += '<h2>Journal entries</h2>' + J.map(function (e) { return '<div class="box"><b>' + esc(e.title || e.kind) + '</b> <span class="muted">' + esc(new Date(e.t).toLocaleString()) + '</span>' + (e.img ? '<br><img src="' + e.img + '">' : '') + '<p>' + esc(e.text) + '</p></div>'; }).join('');
    var quiz = Object.keys(p.quizzes || {}); if (quiz.length) h += '<h2>Quizzes</h2><p>' + quiz.map(function (k) { var q = p.quizzes[k], a = k.split(':'); return esc((DZ.SPECIES_BY_ID[a[0]] || {}).name + ' (' + a[1] + ')') + ': ' + q.right + '/' + q.tries; }).join('; ') + '</p>';
    h += '<p class="muted">Check code: ' + esc(pkt.check) + '</p></body></html>';
    return h;
  };

})(typeof window !== 'undefined' ? window : globalThis);
