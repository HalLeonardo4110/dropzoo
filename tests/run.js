/* Drop Zoo headless tests. Run from the DropZoo folder:
 *   /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc tests/run.js
 * (or any JS shell with load() and print()). No DOM, no GUI.
 * Each behavior test checks the simulation reproduces the direction of a
 * published finding, not exact numbers.
 */
var console = { log: print };
load('js/refs.js'); load('js/species.js'); load('js/engine.js');
try { load('js/learning.js'); } catch (e) { print('(learning.js not loaded yet: ' + e.message + ')'); }
function skip(why) { var e = new Error(why); e.skip = true; throw e; }

var tests = [], only = (typeof arguments !== 'undefined' && arguments[0]) || null;
function test(name, fn) { tests.push({ name: name, fn: fn }); }
function ok(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function run(sim, seconds, dt) { dt = dt || 0.05; var n = Math.ceil(seconds / (dt * sim.slow)); for (var i = 0; i < n; i++) sim.step(dt); }
function runLife(sim, lifeSeconds, warp) { sim.warp = warp; var dt = 0.1, n = Math.ceil(lifeSeconds / (dt * warp)); for (var i = 0; i < n; i++) sim.step(dt); }
function empty(hab, seed) { return new DZ.Sim({ habitat: hab || 'lakewood', seed: seed || 7 }); }
var W = DZ.TANK.W, H = DZ.TANK.H;

/* ---------------- data integrity ---------------- */
test('25 species with complete, cited content', function () {
  ok(DZ.SPECIES.length === 25, 'expected 25 species, got ' + DZ.SPECIES.length);
  var ids = {};
  DZ.SPECIES.forEach(function (s) {
    ok(!ids[s.id], 'duplicate id ' + s.id); ids[s.id] = 1;
    ['explorer', 'detective', 'microscopist', 'researcher', 'naturalist'].forEach(function (t) { ok(s.tiers[t] && s.tiers[t].length > 40, s.id + ' tier ' + t); });
    ok(s.quiz && s.quiz.choices[s.quiz.a] !== undefined, s.id + ' quiz');
    ok(s.spots.length >= 2, s.id + ' spots');
    s.spots.forEach(function (sp) { sp.refs.forEach(function (r) { ok(DZ.REFS[r], s.id + ' missing ref ' + r); }); });
    for (var h in s.habitats) ok(DZ.HABITAT_BY_ID[h], s.id + ' bad habitat ' + h);
    (s.life.prey || []).forEach(function (p) { ok(DZ.SPECIES_BY_ID[p], s.id + ' bad prey ' + p); });
  });
});

test('every mission references real species and sources', function () {
  if (!DZ.MISSIONS) skip('learning.js not loaded');
  ok(DZ.MISSIONS.length >= 10, 'missions');
  DZ.MISSIONS.forEach(function (m) {
    (m.refs || []).forEach(function (r) { ok(DZ.REFS[r], m.id + ' ref ' + r); });
    for (var sp in (m.setup.species || {})) ok(DZ.SPECIES_BY_ID[sp], m.id + ' species ' + sp);
  });
});

/* ---------------- environment ---------------- */
test('oxygen is high at the surface and low near the mud', function () {
  var sim = empty('ditch');
  var top = sim.env.get('o2', 4000, 100), mid = sim.env.get('o2', 4000, 2500), bot = sim.env.get('o2', 4000, sim.env.sedTop(4000) - 80);
  ok(top > 95, 'top ' + top); ok(bot < mid && bot < 45, 'bottom ' + bot + ' mid ' + mid);
});

test('sealing the coverslip lowers oxygen over hours', function () {
  var sim = empty('hay'); sim.env.sealed = true;
  var before = sim.env.mean('o2'); runLife(sim, 12 * 3600, 3600); var after = sim.env.mean('o2');
  ok(after < before - 15, 'mean O2 ' + before.toFixed(1) + ' → ' + after.toFixed(1));
});

/* ---------------- Paramecium ---------------- */
test('Paramecium: front touch reverses, back touch dashes (Naitoh & Eckert 1969)', function () {
  var sim = empty(); var o = sim.add('paramecium_caudatum', 4000, 2500); o.h = 0; sim.rebuildGrid();
  var a = o.axis(); sim.poke(a.hx - 10, a.hy); ok(o.state === 'reverse', 'front → ' + o.state);
  run(sim, 2); o.state = 'swim'; o.h = 0; a = o.axis();
  var evs = []; sim.on(function (e) { evs.push(e.type); });
  sim.poke(a.tx + 10, a.ty); ok(o.mem.dash > 0 && evs.indexOf('escape') >= 0, 'back → dash');
});

test('Paramecium swims ~1 mm/s', function () {
  var sim = empty(); sim.env.setEverywhere('bact', 0); var o = sim.add('paramecium_caudatum', 1500, 2500); o.h = 0;
  var dist = 0, time = 0, px = o.x, py = o.y;
  for (var i = 0; i < 200; i++) { var was = o.state; sim.step(0.05); if (was === 'swim' && o.state === 'swim') { dist += Math.hypot(o.x - px, o.y - py); time += 0.05; } px = o.x; py = o.y; }
  var v = dist / time; ok(v > 700 && v < 1400, 'forward speed ' + v.toFixed(0) + ' µm/s');
});

test('Paramecium avoids a salt drop and gathers in weak acid (Jennings 1906)', function () {
  var inS = 0, inA = 0, area = 0;
  for (var seed = 1; seed <= 3; seed++) {
    var sim = empty('lakewood', seed); sim.addMany('paramecium_caudatum', 80);
    sim.env.addBlob('salt', 2000, 2400, 2.0, 450); sim.env.addBlob('acid', 6000, 2400, 0.45, 450);
    run(sim, 60);
    inS += sim.countIn('paramecium_caudatum', function (x, y) { return Math.hypot(x - 2000, y - 2400) < 600; });
    inA += sim.countIn('paramecium_caudatum', function (x, y) { return Math.hypot(x - 6000, y - 2400) < 600; });
  }
  ok(inA > inS * 2 && inA >= 6, 'acid ' + inA + ' vs salt ' + inS);
});

test('Paramecium swims to the cathode (galvanotaxis)', function () {
  var sim = empty(); sim.addMany('paramecium_caudatum', 60);
  sim.env.electrodes.on = true; sim.env.electrodes.V = 3; sim.env.electrodes.polarity = 1;
  run(sim, 15);
  var right = sim.fractionIn('paramecium_caudatum', function (x) { return x > W * 0.66; });
  ok(right > 0.6, 'fraction at cathode third ' + right.toFixed(2));
  sim.env.electrodes.polarity = -1; run(sim, 15);
  var left = sim.fractionIn('paramecium_caudatum', function (x) { return x < W * 0.34; });
  ok(left > 0.6, 'after reversing polarity ' + left.toFixed(2));
});

test('Paramecium gathers near its culture temperature (Tawada & Oosawa 1972)', function () {
  var sim = empty(); sim.addMany('paramecium_caudatum', 80);
  sim.env.tgrad = { left: 12, right: 36 }; // culture (preferred) temperature 24 °C sits in the middle third
  run(sim, 90);
  var mid = sim.fractionIn('paramecium_caudatum', function (x) { return x > 2700 && x < 5300; });
  ok(mid > 0.45, 'fraction in comfortable middle ' + mid.toFixed(2));
});

test('green P. bursaria photoaccumulates in a light spot; algae-free logic absent in P. caudatum', function () {
  var sim = empty(); sim.env.overhead.intensity = 0.05; sim.env.spot = { x: 4000, y: 2400, r: 900, intensity: 1, color: 'blue' }; sim.env.lightDirty = true; sim.env.computeLight();
  sim.addMany('paramecium_bursaria', 60); sim.addMany('paramecium_caudatum', 60);
  run(sim, 120);
  var inSpot = function (x, y) { return Math.hypot(x - 4000, y - 2400) < 900; };
  var b = sim.fractionIn('paramecium_bursaria', inSpot), c = sim.fractionIn('paramecium_caudatum', inSpot);
  ok(b > 0.3 && b > c * 1.8, 'bursaria ' + b.toFixed(2) + ' caudatum ' + c.toFixed(2));
});

/* ---------------- light color ---------------- */
test('Euglena follows blue but not red light; Stentor flees red more than blue', function () {
  function frac(sp, color, sign) {
    var sim = empty(); sim.env.overhead.on = false; sim.env.side.left = { intensity: 0.3, color: color }; sim.env.computeLight();
    sim.addMany(sp, 60);
    if (sp === 'stentor_coeruleus') sim.living(sp).forEach(function (o) { sim.detach(o, 'contract'); o.mem.seekHome = false; });
    run(sim, sp === 'euglena_gracilis' ? 120 : 40);
    return sim.fractionIn(sp, function (x) { return x < W * 0.4; });
  }
  var eb = frac('euglena_gracilis', 'blue'), er = frac('euglena_gracilis', 'red');
  ok(eb > er + 0.15, 'Euglena blue ' + eb.toFixed(2) + ' red ' + er.toFixed(2));
  var sb = frac('stentor_coeruleus', 'blue'), sr = frac('stentor_coeruleus', 'red');
  ok(sr < sb - 0.1, 'Stentor near lamp: blue ' + sb.toFixed(2) + ' red ' + sr.toFixed(2));
});

/* ---------------- Stentor ---------------- */
test('Stentor habituates to repeated weak taps, step-wise per cell (Rajan et al. 2023)', function () {
  var sim = empty('lakewood', 3); sim.addMany('stentor_coeruleus', 40);
  var early = 0, late = 0, n = 0, switches = 0;
  for (var k = 0; k < 40; k++) {
    sim.tap(false); var log = sim.tapLog[sim.tapLog.length - 1];
    var frac = log.results.filter(function (r) { return r.contracted; }).length / Math.max(1, log.results.length);
    if (k < 3) early += frac / 3; if (k >= 37) late += frac / 3;
    run(sim, 60, 0.25);
  }
  ok(early > 0.65 && late < 0.35, 'early ' + early.toFixed(2) + ' late ' + late.toFixed(2));
  // each cell is in one of two states (no graded per-cell probability)
  sim.living('stentor_coeruleus').forEach(function (o) { ok(o.mem.hab.st === 'R' || o.mem.hab.st === 'H'); });
});

test('Stentor roeseli escalates and the contract-vs-detach choice is near a coin toss (Dexter et al. 2019)', function () {
  var first = { bend: 0, ciliarev: 0, contract: 0 }, detach = 0, contractAfter = 0;
  var sim = empty('lakewood', 11);
  for (var i = 0; i < 400; i++) {
    var o = sim.add('stentor_roeseli'); if (!o) { sim.orgs = []; o = sim.add('stentor_roeseli'); }
    var a1 = sim.hierarchy(o); first[a1]++;
    o.mem.hier = 3; var a = sim.hierarchy(o); if (a === 'detach') detach++; else contractAfter++;
  }
  ok(first.bend > first.ciliarev && first.bend > first.contract, 'bending usually first ' + JSON.stringify(first));
  var p = detach / (detach + contractAfter); ok(p > 0.42 && p < 0.58, 'detach share ' + p.toFixed(2));
});

/* ---------------- Spirostomum ---------------- */
test('Spirostomum trigger waves spread only above a critical density (Mathijssen et al. 2019)', function () {
  function cascade(n, seed) {
    var sim = empty('ditch', seed); sim.addMany('spirostomum_ambiguum', n); run(sim, 1);
    var count = 0; sim.on(function (e) { if (e.type === 'trigger' || e.type === 'contract') count++; });
    var o = sim.living('spirostomum_ambiguum')[0]; sim.rebuildGrid(); sim.spiroContract(o, false);
    run(sim, 0.5, 0.01); return count / n;
  }
  var lo = 0, hi = 0; for (var s = 1; s <= 4; s++) { lo += cascade(12, s) / 4; hi += cascade(110, s) / 4; }
  ok(hi > 0.5 && lo < 0.3, 'fraction contracting: sparse ' + lo.toFixed(2) + ', dense ' + hi.toFixed(2));
});

/* ---------------- predator & prey ---------------- */
test('Didinium overeats Paramecium; thickened water prolongs coexistence (Gause 1934; Luckinbill 1973)', function () {
  function coexist(visc, seed) {
    var sim = empty('hay', seed); sim.env.visc = visc;
    sim.addMany('paramecium_caudatum', 60); sim.addMany('didinium_nasutum', 6);
    var t = 0, step = 3 * 3600;
    while (t < 20 * 86400) {
      runLife(sim, step, 3600); t += step;
      var p = sim.countSpecies('paramecium_caudatum'), d = sim.living('didinium_nasutum').filter(function (o) { return o.state !== 'cyst'; }).length;
      if (p === 0 || d === 0) return t;
    }
    return t;
  }
  var thin = 0, thick = 0;
  for (var s = 1; s <= 3; s++) { thin += coexist(1, s) / 3; thick += coexist(3.5, s) / 3; }
  print('    coexistence (days): water ' + (thin / 86400).toFixed(1) + ', methyl cellulose ' + (thick / 86400).toFixed(1));
  ok(thin < 15 * 86400, 'predator and prey should not coexist forever in plain water');
  ok(thick > thin * 1.3, 'thickened medium should prolong coexistence');
});

test('Dileptus mostly fails against Paramecium with trichocysts (Harumoto & Miyake 1991)', function () {
  var eatenArmed = 0, eatenBare = 0;
  for (var s = 1; s <= 30; s++) {
    [true, false].forEach(function (armed) {
      var sim = empty('lakewood', s); var d = sim.add('dileptus_margaritifer', 4000, 2500); d.h = 0;
      var p = sim.add('paramecium_caudatum', 4000 + 230, 2500); p.h = Math.PI / 2; p.mem.tric = armed ? 1 : 0;
      sim.rebuildGrid(); sim.hunt(d, 0.05, 0.05, 1, d.sp.life.prey);
      if (!p.alive) { if (armed) eatenArmed++; else eatenBare++; }
    });
  }
  ok(eatenBare > eatenArmed * 3, 'eaten with trichocysts ' + eatenArmed + ', without ' + eatenBare);
});

/* ---------------- Halteria virovory ---------------- */
test('Halteria grows on viruses alone; viruses decline (DeLong et al. 2023)', function () {
  function trial(virus) {
    var sim = empty('bangs', 5); sim.env.setEverywhere('bact', 0); sim.env.setEverywhere('algae', 0); sim.env.setEverywhere('nutr', 0);
    sim.addMany('halteria_grandinella', 10);
    if (virus) sim.env.setEverywhere('virus', 1);
    var v0 = sim.env.mean('virus');
    runLife(sim, 2 * 86400, 3600);
    return { n: sim.countSpecies('halteria_grandinella'), v0: v0, v1: sim.env.mean('virus') };
  }
  var a = trial(true), b = trial(false);
  print('    with viruses: 10 → ' + a.n + ' Halteria, virus ' + a.v0.toFixed(2) + ' → ' + a.v1.toFixed(3) + '; without: 10 → ' + b.n);
  ok(a.n >= 50, 'Halteria should grow several-fold'); ok(a.v1 < a.v0 / 8, 'viruses should drop');
  ok(b.n <= 10, 'no growth without food');
});

/* ---------------- cold axopods ---------------- */
test('Actinosphaerium axopods retract at 4 °C and regrow in 30–45 min (Tilney & Porter 1967)', function () {
  var sim = empty(); var o = sim.add('actinosphaerium_eichhornii', 4000, 2500);
  sim.env.room = 4; runLife(sim, 30 * 60, 60); ok(o.mem.axo < 0.2, 'cold axo ' + o.mem.axo.toFixed(2));
  sim.env.room = 20; runLife(sim, 25 * 60, 60); var mid = o.mem.axo;
  runLife(sim, 20 * 60, 60); ok(mid < 0.9 && o.mem.axo > 0.95, 'regrowth 25 min ' + mid.toFixed(2) + ', 45 min ' + o.mem.axo.toFixed(2));
});

/* ---------------- Loxodes ---------------- */
test('Loxodes settles in low-oxygen water (Fenchel & Finlay 1984)', function () {
  var sim = empty('ditch', 2); sim.addMany('loxodes_striatus', 50); sim.addMany('paramecium_caudatum', 50);
  run(sim, 240, 0.1);
  function meanO2(id) { var s = 0, n = 0; sim.living(id).forEach(function (o) { s += sim.env.get('o2', o.x, o.y); n++; }); return s / n; }
  var l = meanO2('loxodes_striatus'), p = meanO2('paramecium_caudatum');
  ok(l < 30 && l < p - 25, 'Loxodes O2 ' + l.toFixed(1) + ' vs Paramecium ' + p.toFixed(1));
});

/* ---------------- Amoeba ---------------- */
test('Amoeba: cathode in a field; trained cells go to the anode (De la Fuente et al. 2019)', function () {
  var sim = empty('lakewood', 9); sim.addMany('amoeba_proteus', 40); sim.env.overhead.intensity = 0.2; sim.env.computeLight();
  var x0 = {}; sim.living('amoeba_proteus').forEach(function (o) { x0[o.id] = o.x; });
  var el = sim.env.electrodes; el.on = true; el.V = 3; el.polarity = 1;
  runLife(sim, 30 * 60, 60);
  var toCath = sim.living('amoeba_proteus').filter(function (o) { return o.x > x0[o.id]; }).length / 40;
  ok(toCath > 0.85, 'field alone, fraction toward cathode ' + toCath.toFixed(2));
  // training: peptide at the anode (left) plus field, 30 min
  el.on = false; runLife(sim, 5 * 60, 60);
  for (var i = 0; i < 10; i++) sim.env.addBlob('pep', 200, 4300, 3, 1500);
  el.on = true;
  for (var k = 0; k < 6; k++) { sim.env.addBlob('pep', 200, 4300, 1.2, 1500); runLife(sim, 6 * 60, 60); }
  var induced = sim.living('amoeba_proteus').filter(function (o) { return o.mem.induced; }).length / 40;
  ok(induced > 0.3 && induced < 0.75, 'induced fraction ' + induced.toFixed(2));
  // test: field alone, no peptide
  el.on = false; sim.env.setEverywhere('pep', 0); runLife(sim, 5 * 60, 60);
  sim.living('amoeba_proteus').forEach(function (o) { x0[o.id] = o.x; });
  el.on = true; runLife(sim, 20 * 60, 60);
  var ind = sim.living('amoeba_proteus').filter(function (o) { return o.mem.induced; });
  var toAnode = ind.filter(function (o) { return o.x < x0[o.id]; }).length / Math.max(1, ind.length);
  var ctrl = sim.living('amoeba_proteus').filter(function (o) { return !o.mem.induced; });
  var ctrlCath = ctrl.filter(function (o) { return o.x > x0[o.id]; }).length / Math.max(1, ctrl.length);
  ok(toAnode > 0.6, 'induced cells to anode ' + toAnode.toFixed(2)); ok(ctrlCath > 0.8, 'others still to cathode ' + ctrlCath.toFixed(2));
});

/* ---------------- testate amoebae ---------------- */
test('Arcella flipped by stirring makes gas and floats or rights itself', function () {
  var sim = empty('volo'); sim.addMany('arcella_vulgaris', 10);
  var evs = {}; sim.on(function (e) { evs[e.type] = (evs[e.type] || 0) + 1; });
  sim.living('arcella_vulgaris').forEach(function (o) { sim.flipArcella(o); });
  runLife(sim, 15 * 60, 10);
  ok(evs.flip >= 10 && evs.gas >= 5 && evs.float >= 3, JSON.stringify(evs));
});

test('Difflugia builds the daughter shell from grains it stored', function () {
  var sim = empty('volo'); sim.addGrains(4000, '#3fa9f5'); var o = sim.add('difflugia_oblonga', 4000, 4000);
  o.energy = 1.2; o.sinceDiv = 1e9; o.mem.store = [];
  for (var i = 0; i < 10; i++) o.mem.store.push(sim.env.grainColorAt(4000, 0.1));
  sim.divide(o); sim.orgs = sim.orgs.concat(sim.born); sim.born = [];
  var kids = sim.living('difflugia_oblonga').filter(function (q) { return q !== o; });
  ok(kids.length === 1 && kids[0].mem.shell.indexOf('#3fa9f5') >= 0, 'daughter shell uses blue glass');
});

/* ---------------- Colpoda ---------------- */
test('Colpoda encysts when food runs out and hatches when food returns', function () {
  var sim = empty('hay'); sim.addMany('colpoda_cucullus', 30); sim.env.setEverywhere('bact', 0); sim.env.setEverywhere('nutr', 0);
  runLife(sim, 24 * 3600, 600);
  var cysts = sim.living('colpoda_cucullus').filter(function (o) { return o.state === 'cyst'; }).length;
  ok(cysts >= 15, 'cysts ' + cysts);
  sim.env.setEverywhere('bact', 1.2); sim.env.setEverywhere('nutr', 1); runLife(sim, 4 * 3600, 600);
  var active = sim.living('colpoda_cucullus').filter(function (o) { return o.state !== 'cyst'; }).length;
  ok(active >= 10, 'active after food returns ' + active);
});

/* ---------------- Ceratium ---------------- */
test('Ceratium is higher in the day than at night', function () {
  var sim = new DZ.Sim({ habitat: 'bangs', seed: 4, startHour: 11 }); sim.env.overhead.cycle = true; sim.env.computeLight();
  sim.addMany('ceratium_hirundinella', 40);
  runLife(sim, 2 * 3600, 60); var day = sim.meanY('ceratium_hirundinella');
  runLife(sim, 12 * 3600, 600); runLife(sim, 1 * 3600, 60); var night = sim.meanY('ceratium_hirundinella');
  ok(night > day + 600, 'mean depth day ' + day.toFixed(0) + ' night ' + night.toFixed(0) + ' (clock ' + (sim.clockHours() % 24).toFixed(1) + ')');
});

/* ---------------- Euglena clock ---------------- */
test('Euglena phototactic sensitivity cycles over ~24 h', function () {
  var sim = empty(); var o = sim.add('euglena_gracilis'); o.mem.clock = 13; var noon = sim.clockGain(o); o.mem.clock = 1; var night = sim.clockGain(o);
  ok(noon > 0.9 && night < 0.3, 'gain noon ' + noon.toFixed(2) + ' night ' + night.toFixed(2));
});

/* ---------------- growth and persistence ---------------- */
test('Paramecium grows in a hay infusion', function () {
  var sim = empty('hay', 2); sim.addMany('paramecium_caudatum', 10); runLife(sim, 2 * 86400, 3600);
  var n = sim.countSpecies('paramecium_caudatum'); ok(n >= 25, 'Paramecium after 2 days: ' + n);
});

test('Dinobryon dies in continuous darkness even with bacteria (Caron et al. 1993)', function () {
  var sim = empty('bangs'); sim.env.overhead.on = false; sim.env.computeLight(); sim.env.setEverywhere('bact', 1);
  sim.addMany('dinobryon_divergens', 10); runLife(sim, 3 * 86400, 3600);
  ok(sim.countSpecies('dinobryon_divergens') <= 2, 'survivors ' + sim.countSpecies('dinobryon_divergens'));
});

test('save and load keeps organisms, names and memory', function () {
  var sim = empty(); sim.addMany('paramecium_caudatum', 5); sim.addMany('stentor_coeruleus', 3); sim.addMany('amoeba_proteus', 2);
  var s = sim.living('stentor_coeruleus')[0]; s.name = 'Bluebell'; s.pet = true;
  run(sim, 2);
  var json = JSON.stringify(sim.toJSON()); var back = DZ.Sim.fromJSON(JSON.parse(json));
  ok(back.orgs.length === sim.orgs.filter(function (o) { return o.alive; }).length, 'count');
  ok(back.orgs.some(function (o) { return o.name === 'Bluebell' && o.pet && o.att; }), 'pet kept');
  run(back, 2); ok(back.countSpecies('paramecium_caudatum') === 5, 'runs after load');
  print('    saved tank size: ' + (json.length / 1024).toFixed(0) + ' KB');
});

test('learning: XP, levels, journal checksum and tamper check', function () {
  if (!DZ.Learning) skip('learning.js not loaded');
  var P = DZ.Learning.newProfile('Test Student', 'P3');
  DZ.Learning.addXP(P, 160, 'test'); ok(DZ.Learning.level(P).id === 'detective', 'level ' + DZ.Learning.level(P).id);
  DZ.Learning.logSighting(P, 'paramecium_caudatum', 'avoid', 12.5);
  var a = DZ.Learning.logSighting(P, 'paramecium_caudatum', 'avoid', 20);
  ok(P.sightings['paramecium_caudatum:avoid'] === 2, 'sighting count');
  var pkt = DZ.Learning.packet(P, { classCode: 'BIO3' });
  ok(DZ.Learning.verify(pkt, 'BIO3'), 'verifies');
  pkt.profile.xp = 9999; ok(!DZ.Learning.verify(pkt, 'BIO3'), 'tampering is detected');
});

/* ---------------- missions (headless walk-throughs) ---------------- */
function mission(id, seed) {
  var sim = new DZ.Sim({ habitat: 'lakewood', seed: seed || 5 }), M = new DZ.MissionRun(DZ.MISSION_BY_ID[id]);
  M.setup(sim); sim.on(function (ev) { M.onEvent(ev, sim); });
  return { sim: sim, M: M, go: function (sec, dt) { dt = dt || 0.05; var n = Math.ceil(sec / (dt * sim.slow)); for (var i = 0; i < n; i++) { sim.step(dt); M.tick(sim); } } };
}
test('mission: avoiding reaction steps complete from real tool use', function () {
  if (!DZ.MissionRun) skip('learning.js not loaded');
  var r = mission('avoid'), sim = r.sim, M = r.M;
  var o = sim.living('paramecium_caudatum')[0]; o.state = 'swim'; var a = o.axis(); sim.poke(a.hx - 8, a.hy); M.onTool('poke', {}, sim);
  r.go(3); o = sim.living('paramecium_caudatum')[1]; o.state = 'swim'; a = o.axis(); sim.poke(a.tx + 8, a.ty); r.go(1);
  sim.living('paramecium_caudatum').forEach(function (p) { sim.env.addBlob('salt', p.x + Math.cos(p.h) * 300, p.y + Math.sin(p.h) * 300, 2, 300); });
  r.go(30);
  ok(M.stepDone[0] && M.stepDone[1] && M.stepDone[2], 'steps ' + JSON.stringify(M.stepDone) + ' ev ' + JSON.stringify(M.ev));
  ok(M.rows.length >= 5 && M.rows[0].length === DZ.MISSION_BY_ID.avoid.record.cols.length, 'rows recorded');
});
test('mission: galvanotaxis records the swing to the cathode and back', function () {
  if (!DZ.MissionRun) skip('learning.js not loaded');
  var r = mission('galvano'), sim = r.sim, M = r.M, e = sim.env.electrodes;
  r.go(4); e.on = true; e.V = 3; e.polarity = 1; M.onTool('electrodes', {}, sim); r.go(22);
  e.polarity = -1; M.onTool('electrodes', {}, sim); r.go(22);
  ok(M.progress().complete, 'complete ' + JSON.stringify(M.stepDone));
  var last = M.rows[M.rows.length - 1]; ok(last[2] > 55, 'left third after flip ' + last[2]);
});
test('mission: habituation table fills from auto-taps (no double counting)', function () {
  if (!DZ.MissionRun) skip('learning.js not loaded');
  var r = mission('habituation'), sim = r.sim, M = r.M;
  sim.tap(false); M.onTool('tap', {}, sim); r.go(0.2);
  ok(M.taps === 1, 'one tap counted, got ' + M.taps);
  sim.autoTap = { interval: 10, strength: false, next: 10 }; sim.slow = 4; r.go(220, 0.1);
  ok(M.taps >= 20, 'taps ' + M.taps);
  sim.autoTap = null; sim.tap(true); M.onTool('tap', {}, sim); r.go(0.2);
  ok(M.progress().complete, JSON.stringify(M.stepDone));
  var early = M.rows[0][2], late = M.rows[M.rows.length - 2][2], strong = M.rows[M.rows.length - 1][2];
  print('    contracted: first tap ' + early + '%, tap ' + (M.rows.length - 1) + ' ' + late + '%, strong tap ' + strong + '%');
  ok(early > late + 30 && strong > late + 20, 'habituation pattern');
});
test('mission: Spirostomum waves recorded per poke', function () {
  if (!DZ.MissionRun) skip('learning.js not loaded');
  var r = mission('trigger'), sim = r.sim, M = r.M;
  var o = sim.living('spirostomum_ambiguum')[0]; sim.rebuildGrid(); sim.spiroContract(o, false); r.go(1.5);
  sim.addMany('spirostomum_ambiguum', 90); r.go(6);
  for (var i = 0; i < 3; i++) { var q = sim.living('spirostomum_ambiguum')[i * 7 + 3]; sim.rebuildGrid(); sim.spiroContract(q, false); r.go(6); }
  ok(M.progress().complete, JSON.stringify(M.stepDone) + ' waves ' + JSON.stringify(M.waves));
  print('    % triggered: sparse ' + M.rows[0][3] + ', crowded ' + M.rows.slice(1).map(function (x) { return x[3]; }).join(', '));
});
test('mission: Halteria virus experiment completes with a control run', function () {
  if (!DZ.MissionRun) skip('learning.js not loaded');
  var r = mission('virus'), sim = r.sim, M = r.M;
  sim.env.setEverywhere('virus', 1); M.onTool('pipette', { chem: 'virus', x: 4000, y: 2500 }, sim);
  sim.warp = 3600; r.go(50, 0.1);
  ok(M.stepDone[0] && M.stepDone[1], JSON.stringify(M.stepDone));
  M.restart(sim); sim.warp = 3600; r.go(52, 0.1);
  ok(M.flags.controlDone, 'control run recognized');
});

/* ---------------- robustness ---------------- */
function firstBad(sim) {
  if (sim.errors) return { field: 'self-repair was needed (' + sim.lastError + ')' };
  for (var i = 0; i < sim.orgs.length; i++) { var o = sim.orgs[i]; if (!isFinite(o.x) || !isFinite(o.y) || !isFinite(o.h) || !isFinite(o.energy)) return o; }
  var f = sim.env.f; for (var k in f) for (var j = 0; j < f[k].length; j++) if (!isFinite(f[k][j])) return { field: k };
  return null;
}
test('no NaN: every mission survives random tool use and odd time steps', function () {
  if (!DZ.MissionRun) skip('learning.js not loaded');
  var chems = DZ.CHEMS.filter(function (c) { return c.field; });
  var homes = ['hay', 'lakewood'].map(function (hab) {
    var d = { id: hab + ' home tank, all 25 species', setup: { habitat: hab, species: {} }, steps: [], tools: [], refs: [] };
    DZ.SPECIES.forEach(function (sp) { d.setup.species[sp.id] = 6; }); return d;
  });
  homes.concat(DZ.MISSIONS).forEach(function (def, mi) {
    var sim = new DZ.Sim({ seed: 100 + mi }), M = new DZ.MissionRun(def); M.setup(sim, {});
    var env = sim.env, R = sim.rng.bind(sim), dts = [1 / 60, 0.1, 0, -0.02, 0.033, NaN, 1 / 30];
    for (var step = 0; step < 350; step++) {
      var live = sim.orgs.filter(function (o) { return o.alive; }), o = live[Math.floor(R() * live.length)];
      var x = R() * 8000, y = R() * 5000, act = Math.floor(R() * 40);
      if (o && act === 0) { sim.poke(o.x, o.y, R() < 0.5); }                       // exactly on the centre
      else if (o && act === 1) { var a = o.axis(); sim.poke(a.hx, a.hy, false); }
      else if (o && act === 2) { a = o.axis(); sim.poke(a.tx, a.ty, true); }
      else if (o && act === 3) { o.state = 'swim'; }                                // forced state, like a debugger would
      else if (act === 4) sim.tap(R() < 0.3);
      else if (act === 5) { var c = chems[Math.floor(R() * chems.length)]; env.addBlob(c.field, x, y, c.amount, c.radius); }
      else if (act === 6) { env.electrodes.on = !env.electrodes.on; env.electrodes.polarity *= -1; }
      else if (act === 7) env.tgrad = env.tgrad ? null : { left: 4, right: 38 };
      else if (act === 8) { env.side.left = env.side.left ? null : { intensity: 1.5, color: 'blue' }; env.lightDirty = true; }
      else if (act === 9) { env.spot = { x: x, y: y, r: 900, intensity: 1, color: 'red' }; env.lightDirty = true; }
      else if (act === 10) sim.stir();
      else if (act === 11) sim.irritate(o ? o.x + 30 : x, o ? o.y : y);
      else if (act === 12) sim.cut(o ? o.x : x, o ? o.y : y);
      else if (act === 13) sim.addYeast(x, y, 10);
      else if (act === 14) sim.addGrains(x, 'dark');
      else if (act === 15) env.visc = [1, 2.5, 4][Math.floor(R() * 3)];
      else if (act === 16) env.sealed = !env.sealed;
      else if (act === 17) env.heaters.push({ x: x, y: y, dT: R() < 0.5 ? 12 : -12 });
      else if (act === 18) env.room = 4 + R() * 32;
      else if (act === 19) sim.warp = [1, 60, 600, 3600][Math.floor(R() * 4)];
      var dt = dts[step % dts.length];
      sim.step(dt); M.tick(sim);
      var b = firstBad(sim);
      if (b) throw new Error(def.id + ': NaN after step ' + step + ' (dt ' + dt + ', act ' + act + ') ' + (b.field ? 'field ' + b.field : b.sp.id + ' state ' + b.state));
    }
  });
});

test('a walker that leaves the mud keeps swimming (Euplotes, Peranema)', function () {
  ['euplotes_octocarinatus', 'peranema_trichophorum'].forEach(function (id) {
    var sim = empty('lakewood', 4), o = sim.add(id, 3000, 1000);
    for (var i = 0; i < 30; i++) sim.step(1 / 30);          // walking: sets its quality memory
    ok(o.qMem !== null, id + ' should have walked first');
    o.surf = null; o.state = 'swim';                          // bumped a plant stem and swam off
    for (i = 0; i < 60; i++) sim.step(1 / 30);
    ok(isFinite(o.x) && isFinite(o.h), id + ' position stays finite');
    ok(!sim.errors, id + ': ' + sim.lastError);
  });
});

test('no NaN: saving and loading mid-behavior (turns, reversals, contractions) is safe', function () {
  if (!DZ.MissionRun) skip('learning.js not loaded');
  DZ.MISSIONS.forEach(function (def, mi) {
    var sim = new DZ.Sim({ seed: 40 + mi }), M = new DZ.MissionRun(def); M.setup(sim, {});
    for (var round = 0; round < 5; round++) {
      for (var i = 0; i < 25; i++) sim.step(0.1);
      if (round % 2) sim.tap(true);
      sim = DZ.Sim.fromJSON(JSON.parse(JSON.stringify(sim.toJSON())));
      for (i = 0; i < 20; i++) { sim.step(i % 2 ? 0.1 : 0.016); var b = firstBad(sim); if (b) throw new Error(def.id + ' round ' + round + ': NaN after load in ' + (b.field ? 'field ' + b.field : b.sp.id + ' state ' + b.state)); }
    }
  });
});

/* ---------------- performance ---------------- */
test('a crowded tank steps fast enough for 30+ fps', function () {
  var sim = empty('hay', 3);
  DZ.SPECIES.forEach(function (s) { sim.addMany(s.id, 14); });
  var t0 = Date.now(); for (var i = 0; i < 120; i++) sim.step(1 / 60); var ms = (Date.now() - t0) / 120;
  print('    ' + sim.orgs.length + ' organisms: ' + ms.toFixed(2) + ' ms per frame');
  ok(ms < 20, 'too slow: ' + ms.toFixed(1) + ' ms');
});

/* ---------------- runner ---------------- */
var pass = 0, fail = 0, skipped = 0, t00 = Date.now();
tests.forEach(function (t) {
  if (only && t.name.toLowerCase().indexOf(only.toLowerCase()) < 0) return;
  var t0 = Date.now();
  try { t.fn(); pass++; print('ok   ' + t.name + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + 's)'); }
  catch (e) {
    if (e.skip) { skipped++; print('skip ' + t.name + ' — ' + e.message); return; }
    fail++; print('FAIL ' + t.name + '\n     ' + e.message + (e.line ? ' @' + e.line : '') + (e.stack && !(e.message || '').match(/^[a-z].*[0-9]/) ? '\n' + String(e.stack).split('\n').slice(0, 3).join('\n') : ''));
  }
});
print('\n' + pass + ' passed, ' + fail + ' failed, ' + skipped + ' skipped in ' + ((Date.now() - t00) / 1000).toFixed(1) + 's');
