/* Drop Zoo — simulation engine (no DOM; runs headless for tests).
 *
 * Space: a side view of a small tank, 8 mm wide × 5 mm deep, in micrometers.
 * Water surface at y = 0, mud at the bottom. Environment fields live on a
 * 64 × 40 grid (125 µm cells).
 *
 * Two clocks:
 *   behavior time (t)  — swimming, reversing, contracting. Runs at real speed or slow motion.
 *   life time (life)   — feeding, growth, division, cysts, day/night. Can be sped up ("time warp").
 * When time warp is on, swimming is shown in time-lapse (faster), and predator–prey
 * encounters that the screen cannot show are added from the encounter rate.
 */
(function (G) {
  'use strict';
  var DZ = G.DZ = G.DZ || {};

  var W = 8000, H = 5000, CELL = 125, NX = 64, NY = 40, N = NX * NY;
  var LN2 = Math.LN2, TAU = Math.PI * 2;
  DZ.TANK = { W: W, H: H, CELL: CELL, NX: NX, NY: NY };

  var FIELDS = ['o2', 'bact', 'algae', 'nutr', 'acid', 'salt', 'kcl', 'pep', 'lemb', 'virus', 'injury'];
  var DIFF = { o2: 2000, bact: 100, algae: 10, nutr: 500, acid: 1500, salt: 1500, kcl: 1800, pep: 400, lemb: 300, virus: 5, injury: 600 };
  var HALF = { acid: 900, pep: 3600, lemb: 86400, injury: 240, virus: 14 * 86400 }; // decay time constants (s); chlorovirus particles are fairly stable (estimate)
  DZ.FIELDS = FIELDS;

  var COLORS = { white: [1 / 3, 1 / 3, 1 / 3], blue: [0, 0, 1], green: [0, 1, 0], red: [1, 0, 0] }; // r,g,b shares
  var PS_SPEC = { r: 0.9, g: 0.35, b: 1 }; // photosynthesis (chlorophyll) — approximate
  DZ.PS_SPEC = PS_SPEC;

  // Energy used per energy unit eaten, for a Paramecium-sized cell (calibrated in tests).
  var C_BACT = 16, C_ALGAE = 10, C_VIRUS = 600, C_NUTR = 6;
  var MAX_ORGS = 480, MAX_PER_SPECIES = 140;

  /* ---------- small helpers ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
  function sat(c, K) { return c <= 0 ? 0 : c * (1 + K) / (c + K); }
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = 0;
    if (l2 > 0) t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
    var qx = ax + t * dx - px, qy = ay + t * dy - py;
    return Math.sqrt(qx * qx + qy * qy);
  }
  DZ.util = { clamp: clamp, angDiff: angDiff, sat: sat, segDist: segDist, mulberry: mulberry };

  /* ====================================================================
   * Environment
   * ==================================================================== */
  function Env(sim, hab) {
    this.sim = sim;
    this.f = {};
    for (var i = 0; i < FIELDS.length; i++) this.f[FIELDS[i]] = new Float32Array(N);
    this.tmp = new Float32Array(N);
    this.Lr = new Float32Array(N); this.Lg = new Float32Array(N); this.Lb = new Float32Array(N);
    this.plantMask = new Float32Array(N); this.hayMask = new Float32Array(N);
    this.sed = new Float32Array(NX + 1);
    this.room = hab.temp;
    this.overhead = { on: true, intensity: 0.6, color: 'white', cycle: false };
    this.side = { left: null, right: null };  // {intensity, color}
    this.spot = null;                          // {x, y, r, intensity, color}
    this.shade = null;                         // 'left' | 'right' | null
    this.heaters = [];                         // {x, y, dT}
    this.tgrad = null;                         // {left, right}: thermal gradient bar under the tank (Tawada & Oosawa 1972 style)
    this.sealed = false; this.pump = false; this.visc = 1;
    this.electrodes = { on: false, V: 3, polarity: 1 }; // V in volts/cm; polarity 1 → cathode (−) on the RIGHT
    this.hab = hab;
    this.segs = []; this.plants = []; this.particles = []; this.grains = [];
    this.lightDirty = true; this.lightTimer = 0;
  }
  DZ.Env = Env;

  Env.prototype.idx = function (x, y) {
    var i = clamp((x / CELL) | 0, 0, NX - 1), j = clamp((y / CELL) | 0, 0, NY - 1);
    return j * NX + i;
  };
  Env.prototype.get = function (name, x, y) { return this.f[name][this.idx(x, y)]; };
  Env.prototype.sedTop = function (x) {
    var fx = clamp(x / CELL, 0, NX - 0.001), i = fx | 0, t = fx - i;
    return this.sed[i] * (1 - t) + this.sed[i + 1] * t;
  };
  Env.prototype.inWater = function (x, y, r) {
    return x > r && x < W - r && y > r && y < this.sedTop(x) - r;
  };
  Env.prototype.tempAt = function (x, y) {
    var T = this.tgrad ? this.tgrad.left + (this.tgrad.right - this.tgrad.left) * clamp(x / W, 0, 1) : this.room;
    for (var i = 0; i < this.heaters.length; i++) {
      var hh = this.heaters[i], dx = x - hh.x, dy = y - hh.y;
      T += hh.dT * Math.exp(-Math.sqrt(dx * dx + dy * dy) / 1500);
    }
    return T;
  };
  Env.prototype.dayFactor = function () {
    if (!this.overhead.cycle) return 1;
    var h = ((this.sim.clockHours() % 24) + 24) % 24;
    if (h < 5.5 || h > 20.5) return 0;
    if (h < 6.5) return h - 5.5;
    if (h > 19.5) return 20.5 - h;
    return 1;
  };
  Env.prototype.isNight = function () { return this.overhead.cycle && this.dayFactor() < 0.05; };

  /* Light: three color channels per cell. A white lamp of intensity I puts I/3
   * in each channel, so any species sees white light of intensity I as I. */
  Env.prototype.computeLight = function () {
    var ov = this.overhead, day = this.dayFactor(), sp = this.spot;
    for (var j = 0; j < NY; j++) {
      var y = (j + 0.5) * CELL;
      for (var i = 0; i < NX; i++) {
        var x = (i + 0.5) * CELL, k = j * NX + i, r = 0, g = 0, b = 0, c, I;
        if (ov.on) {
          I = ov.intensity * day * Math.exp(-y / 25000);
          if ((this.shade === 'left' && x < W / 2) || (this.shade === 'right' && x >= W / 2)) I *= 0.08;
          c = COLORS[ov.color]; r += I * c[0] * 3; g += I * c[1] * 3; b += I * c[2] * 3;
        }
        if (this.side.left) { I = this.side.left.intensity * Math.exp(-x / 2500); c = COLORS[this.side.left.color]; r += I * c[0] * 3; g += I * c[1] * 3; b += I * c[2] * 3; }
        if (this.side.right) { I = this.side.right.intensity * Math.exp(-(W - x) / 2500); c = COLORS[this.side.right.color]; r += I * c[0] * 3; g += I * c[1] * 3; b += I * c[2] * 3; }
        if (sp) {
          var d = Math.sqrt((x - sp.x) * (x - sp.x) + (y - sp.y) * (y - sp.y));
          I = sp.intensity / (1 + Math.exp((d - sp.r) / 45)); c = COLORS[sp.color];
          r += I * c[0] * 3; g += I * c[1] * 3; b += I * c[2] * 3;
        }
        // stored so that white intensity I gives r=g=b=I
        this.Lr[k] = r; this.Lg[k] = g; this.Lb[k] = b;
      }
    }
    this.lightDirty = false;
  };
  // Effective light for a sensitivity spectrum {r,g,b}. White light of intensity I → I.
  Env.prototype.lightEff = function (k, s) {
    var sum = s.r + s.g + s.b; if (sum <= 0) return 0;
    return (s.r * this.Lr[k] + s.g * this.Lg[k] + s.b * this.Lb[k]) / sum;
  };
  function lampEff(I, color, s) {
    var sum = s.r + s.g + s.b; if (sum <= 0) return 0;
    var c = COLORS[color]; return I * 3 * (s.r * c[0] + s.g * c[1] + s.b * c[2]) / sum;
  }
  // Direction light comes FROM, weighted by how strongly the species sees each lamp.
  Env.prototype.lightDir = function (x, y, s) {
    var vx = 0, vy = 0, e;
    var ov = this.overhead;
    if (ov.on) {
      var I = ov.intensity * this.dayFactor() * Math.exp(-y / 25000);
      if ((this.shade === 'left' && x < W / 2) || (this.shade === 'right' && x >= W / 2)) I *= 0.08;
      vy -= lampEff(I, ov.color, s);
    }
    if (this.side.left) { e = lampEff(this.side.left.intensity * Math.exp(-x / 2500), this.side.left.color, s); vx -= e; }
    if (this.side.right) { e = lampEff(this.side.right.intensity * Math.exp(-(W - x) / 2500), this.side.right.color, s); vx += e; }
    if (this.spot) {
      var sp = this.spot, d = Math.sqrt((x - sp.x) * (x - sp.x) + (y - sp.y) * (y - sp.y));
      vy -= lampEff(sp.intensity / (1 + Math.exp((d - sp.r) / 45)), sp.color, s);
    }
    return { x: vx, y: vy };
  };

  Env.prototype.build = function (rng) {
    var hab = this.hab, i, j;
    for (i = 0; i <= NX; i++) {
      var x = i * CELL;
      this.sed[i] = H - 380 + 70 * Math.sin(x / 900 + 1.3) + 40 * Math.sin(x / 370 + 0.4) + 25 * (rng() - 0.5);
    }
    this.makePlants(rng);
    var f = this.f;
    for (j = 0; j < NY; j++) {
      for (i = 0; i < NX; i++) {
        var k = j * NX + i, depth = j / (NY - 1);
        f.bact[k] = hab.bact * (0.8 + 0.4 * rng()) * (1 + 0.6 * depth);
        f.nutr[k] = hab.nutr * (0.9 + 0.2 * rng()) * (1 + 0.5 * depth);
        f.algae[k] = hab.algae * (0.7 + 0.6 * rng()) * (1.2 - 0.6 * depth);
        f.o2[k] = 100 - 92 * Math.pow(depth, 2.2 / Math.max(0.5, hab.sedO2));
      }
    }
    this.computeLight();
    // let oxygen settle into its gradient
    for (i = 0; i < 15; i++) this.update(240, true);
  };

  Env.prototype.makePlants = function (rng) {
    var type = this.hab.plants, segs = this.segs, plants = this.plants, self = this;
    function stem(x0, topY, sway, r, kind, leaves) {
      var y0 = self.sedTop(x0) + 20, pts = [], n = 7;
      for (var s = 0; s <= n; s++) {
        var t = s / n; pts.push({ x: x0 + sway * Math.sin(t * 2.2) * t, y: y0 + (topY - y0) * t });
      }
      var p = { kind: kind, pts: pts, leaves: leaves, r: r, seed: rng() * 1000 };
      plants.push(p);
      for (s = 0; s < n; s++) segs.push({ x1: pts[s].x, y1: pts[s].y, x2: pts[s + 1].x, y2: pts[s + 1].y, r: r, plant: p, green: kind !== 'hay' && kind !== 'leaf' });
    }
    var count, i;
    if (type === 'elodea' || type === 'coontail') {
      count = 3;
      for (i = 0; i < count; i++) stem(900 + i * 2700 + rng() * 900, 500 + rng() * 1300, (rng() - 0.5) * 900, 32, type, true);
    } else if (type === 'sphagnum') {
      for (i = 0; i < 4; i++) {
        var x0 = 700 + i * 1900 + rng() * 700, len = 1300 + rng() * 900, pts = [];
        for (var s = 0; s <= 6; s++) pts.push({ x: x0 + (rng() - 0.5) * 300 * s / 6, y: 10 + len * s / 6 });
        var p = { kind: 'sphagnum', pts: pts, leaves: true, r: 30, seed: rng() * 1000 };
        plants.push(p);
        for (s = 0; s < 6; s++) segs.push({ x1: pts[s].x, y1: pts[s].y, x2: pts[s + 1].x, y2: pts[s + 1].y, r: 30, plant: p, green: true });
      }
    } else if (type === 'leaves') {
      for (i = 0; i < 3; i++) {
        var lx = 800 + i * 2600 + rng() * 800, ly = this.sedTop(lx) - 60, ang = (rng() - 0.5) * 0.4, L = 1200 + rng() * 600;
        var lp = { kind: 'leaf', pts: [{ x: lx, y: ly }, { x: lx + Math.cos(ang) * L, y: ly + Math.sin(ang) * L }], leaves: false, r: 40, seed: rng() * 1000 };
        plants.push(lp); segs.push({ x1: lp.pts[0].x, y1: lp.pts[0].y, x2: lp.pts[1].x, y2: lp.pts[1].y, r: 40, plant: lp, green: false });
      }
      stem(4300, 1800, 500, 26, 'elodea', true);
    } else if (type === 'hay') {
      for (i = 0; i < 4; i++) {
        var hx = 600 + i * 1900 + rng() * 600, hy = this.sedTop(hx) - 30, a = -0.35 - rng() * 0.8, HL = 1800 + rng() * 1400;
        var hp = { kind: 'hay', pts: [{ x: hx, y: hy }, { x: hx + Math.cos(a) * HL, y: hy + Math.sin(a) * HL }], leaves: false, r: 30, seed: rng() * 1000 };
        plants.push(hp); segs.push({ x1: hp.pts[0].x, y1: hp.pts[0].y, x2: hp.pts[1].x, y2: hp.pts[1].y, r: 30, plant: hp, green: false });
      }
    }
    this.computeMasks();
  };
  Env.prototype.computeMasks = function () {
    var segs = this.segs, i;
    this.plantMask.fill(0); this.hayMask.fill(0);
    for (var j = 0; j < NY; j++) for (i = 0; i < NX; i++) {
      var x = (i + 0.5) * CELL, y = (j + 0.5) * CELL, k = j * NX + i;
      for (var q = 0; q < segs.length; q++) {
        var sg = segs[q];
        if (segDist(x, y, sg.x1, sg.y1, sg.x2, sg.y2) < CELL) {
          if (sg.green) this.plantMask[k] = 1; else if (sg.plant.kind === 'hay') this.hayMask[k] = 1;
        }
      }
    }
  };

  Env.prototype.hitsPlant = function (x, y, r) {
    for (var i = 0; i < this.segs.length; i++) {
      var s = this.segs[i];
      if (segDist(x, y, s.x1, s.y1, s.x2, s.y2) < s.r + r) return s;
    }
    return null;
  };

  // Add a Gaussian blob to a field (drops from the pipette).
  Env.prototype.addBlob = function (name, x, y, amount, radius) {
    var f = this.f[name], r2 = radius * radius;
    var i0 = clamp(((x - 3 * radius) / CELL) | 0, 0, NX - 1), i1 = clamp(((x + 3 * radius) / CELL) | 0, 0, NX - 1);
    var j0 = clamp(((y - 3 * radius) / CELL) | 0, 0, NY - 1), j1 = clamp(((y + 3 * radius) / CELL) | 0, 0, NY - 1);
    for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
      var dx = (i + 0.5) * CELL - x, dy = (j + 0.5) * CELL - y;
      f[j * NX + i] += amount * Math.exp(-(dx * dx + dy * dy) / (2 * r2));
    }
  };
  Env.prototype.addEverywhere = function (name, amount) { var f = this.f[name]; for (var k = 0; k < N; k++) f[k] += amount; };
  Env.prototype.setEverywhere = function (name, v) { var f = this.f[name]; for (var k = 0; k < N; k++) f[k] = v; };
  // Remove `amount` total, spread over cells within `rad` µm (feeding currents draw from an area).
  Env.prototype.consume = function (name, x, y, amount, rad) {
    var f = this.f[name];
    var rc = Math.max(0, Math.round(rad / CELL)), ci = clamp((x / CELL) | 0, 0, NX - 1), cj = clamp((y / CELL) | 0, 0, NY - 1);
    var n = 0, i, j;
    for (j = cj - rc; j <= cj + rc; j++) for (i = ci - rc; i <= ci + rc; i++) if (i >= 0 && j >= 0 && i < NX && j < NY) n++;
    var each = amount / n;
    for (j = cj - rc; j <= cj + rc; j++) for (i = ci - rc; i <= ci + rc; i++) if (i >= 0 && j >= 0 && i < NX && j < NY) {
      var k = j * NX + i; f[k] = Math.max(0, f[k] - each);
    }
  };
  Env.prototype.mean = function (name) { var f = this.f[name], s = 0; for (var k = 0; k < N; k++) s += f[k]; return s / N; };

  Env.prototype.diffuse = function (name, h) {
    var f = this.f[name], D = DIFF[name], a = Math.min(0.24, D * h / (CELL * CELL));
    if (a < 1e-7) return;
    var t = this.tmp; t.set(f);
    for (var j = 0; j < NY; j++) {
      var row = j * NX;
      for (var i = 0; i < NX; i++) {
        var k = row + i, c = t[k];
        var l = i > 0 ? t[k - 1] : c, r = i < NX - 1 ? t[k + 1] : c;
        var u = j > 0 ? t[k - NX] : c, d = j < NY - 1 ? t[k + NX] : c;
        f[k] = c + a * (l + r + u + d - 4 * c);
      }
    }
  };

  Env.prototype.react = function (h) {
    var f = this.f, o2 = f.o2, bact = f.bact, nutr = f.nutr, algae = f.algae, hab = this.hab;
    var bg = LN2 / 7200, bd = 1 / (48 * 3600), ag = LN2 / 86400, ad = 1 / (5 * 86400);
    for (var j = 0; j < NY; j++) {
      var yc = (j + 0.5) * CELL;
      for (var i = 0; i < NX; i++) {
        var k = j * NX + i, b = bact[k], n = nutr[k], a = algae[k];
        var ps = this.lightEff(k, PS_SPEC);
        // bacteria grow on dissolved nutrients
        var g = bg * n / (n + 0.3) * b * (1 - b / 2.2), d = bd * b;
        b += (g - d) * h; n += (-0.5 * g + 0.3 * d) * h;
        if (b < 0.003) b += 0.00002 * h;
        // algae grow with light
        var ga = ag * Math.min(ps, 1.5) * (n / (n + 0.2) + 0.15) * a * (1 - a / 1.6);
        a += (ga - ad * a) * h; n -= 0.15 * ga * h;
        // oxygen: respiration, mud, photosynthesis
        var sedY = this.sedTop((i + 0.5) * CELL), sink = 0;
        if (yc > sedY) sink = 0.25 * hab.sedO2; else if (yc > sedY - CELL) sink = 0.05 * hab.sedO2;
        var dO = -0.0016 * b - sink * o2[k] / 100 + 0.004 * a * Math.min(ps, 1.5) + 0.012 * this.plantMask[k] * Math.min(ps, 1.5);
        if (this.pump) dO += (100 - o2[k]) * 0.003;
        o2[k] = clamp(o2[k] + dO * h, 0, 160);
        // hay releases nutrients; mud releases a little
        n += (0.00004 * this.hayMask[k] + (yc > sedY ? 0.000004 : 0)) * h;
        bact[k] = Math.max(0, b); nutr[k] = Math.max(0, n); algae[k] = Math.max(0, a);
      }
    }
    for (var name in HALF) {
      var ff = f[name], m = Math.exp(-h / HALF[name]);
      for (var q = 0; q < N; q++) ff[q] *= m;
    }
    if (!this.sealed) for (var s = 0; s < NX; s++) o2[s] = 100;
  };

  Env.prototype.update = function (ldt, quiet) {
    if (ldt <= 0) return;
    var n = Math.min(40, Math.max(1, Math.ceil(ldt / 1.5))), h = ldt / n;
    for (var s = 0; s < n; s++) {
      this.react(h);
      for (var q = 0; q < FIELDS.length; q++) this.diffuse(FIELDS[q], h);
    }
    // particles (yeast, grains) sink slowly
    for (var p = this.particles.length - 1; p >= 0; p--) {
      var pt = this.particles[p];
      pt.age += ldt;
      if (pt.y < this.sedTop(pt.x) - 8) pt.y += 4 * ldt; else pt.y = this.sedTop(pt.x) - 8;
      if (pt.age > 4 * 3600) this.particles.splice(p, 1);
    }
    this.lightTimer -= ldt;
    if (!quiet && (this.lightDirty || (this.overhead.cycle && this.lightTimer <= 0))) { this.computeLight(); this.lightTimer = 60; }
  };

  // Sand color for Difflugia foraging, including any colored glass the student sprinkled.
  var SAND = ['#b9a27c', '#9d8a6a', '#c8b796', '#8c7b60', '#d3c4a3'];
  Env.prototype.grainColorAt = function (x, rnd) {
    for (var i = 0; i < this.grains.length; i++) {
      var g = this.grains[i];
      if (Math.abs(x - g.x) < g.w && rnd < 0.8) return g.color;
    }
    return SAND[(rnd * SAND.length * 7 | 0) % SAND.length];
  };

  /* ====================================================================
   * Organisms
   * ==================================================================== */
  function Org(sim, sp, x, y, opt) {
    opt = opt || {};
    var r = sim.rng;
    this.id = sim.nextId++;
    this.sp = sp; this.x = x; this.y = y;
    this.h = opt.h !== undefined ? opt.h : r() * TAU;
    this.state = 'swim'; this.timer = 0; this.spd = 0; this.age = 0;
    this.energy = opt.energy !== undefined ? opt.energy : 0.5 + r() * 0.35;
    this.health = 1; this.alive = true; this.dead = false;
    this.size = opt.size || 1;
    this.sinceDiv = r() * sp.life.dbl * 3600 * 0.6;
    this.qMem = null; this.qp = null;
    this.phase = r() * TAU; this.contract = 1;
    this.mem = {}; this.lastEmit = {}; this.flash = null;
    this.name = opt.name || null; this.gen = opt.gen || 0;
    this.tPref = sp.b.tPref;
    this.sens = 0.6 + r() * 0.8; // individual variation
    this.dir = r() < 0.5 ? -1 : 1;
    this.surf = null; this.att = null; this.ext = 1; this.extTarget = 1; this.lean = 0;
    var m = sp.b.mode;
    if (m === 'sessile' && !opt.free) sim.anchor(this);
    else if (m === 'crawl') { this.surf = { k: 'sed' }; this.y = sim.env.sedTop(this.x) - sp.wid * 0.35; this.h = this.dir > 0 ? 0 : Math.PI; }
    else if (m === 'walk') { this.surf = { k: 'sed' }; this.y = sim.env.sedTop(this.x) - sp.wid * 0.4; this.h = this.dir > 0 ? 0 : Math.PI; }
    if (sp.id === 'paramecium_caudatum' || sp.id === 'paramecium_bursaria') this.mem.tric = 1;
    if (sp.id === 'dinobryon_divergens') this.mem.cells = 4 + (r() * 5 | 0);
    if (sp.id === 'blepharisma_americanum') this.mem.pig = 1;
    if (sp.id === 'actinosphaerium_eichhornii') this.mem.axo = 1;
    if (sp.id === 'difflugia_oblonga') { this.mem.store = []; this.mem.shell = []; for (var s = 0; s < 14; s++) this.mem.shell.push(sim.env.grainColorAt(this.x, r())); }
    if (sp.id === 'lacrymaria_olor') { this.mem.neck = 0; this.mem.neckA = 0; this.mem.nState = 'rest'; this.mem.nT = r() * 5; }
    if (sp.id === 'euglena_gracilis') this.mem.clock = sim.clockHours();
    if (sp.id === 'stentor_coeruleus') this.mem.hab = { st: 'R', k: Math.exp((r() - 0.5) * 1.4), last: -1e9 };
    if (sp.id === 'spirostomum_ambiguum') this.mem.refr = 0;
  }
  DZ.Org = Org;

  Org.prototype.len = function () {
    var L = this.sp.len * this.size;
    if (this.sp.b.mode === 'sessile' && this.att) return L * this.ext;
    return L * this.contract;
  };
  // Body as a segment: tail (tx,ty) → head (hx,hy)
  Org.prototype.axis = function () {
    var sp = this.sp, L;
    if (this.att) {
      var a = Math.atan2(this.att.ny, this.att.nx) + this.lean, cx = Math.cos(a), cy = Math.sin(a);
      if (sp.id === 'vorticella_convallaria') {
        var st = sp.b.stalk * this.ext, base = { x: this.att.x + cx * st, y: this.att.y + cy * st };
        return { tx: base.x, ty: base.y, hx: base.x + cx * sp.len * this.size, hy: base.y + cy * sp.len * this.size, dx: cx, dy: cy };
      }
      L = sp.len * this.size * this.ext;
      return { tx: this.att.x, ty: this.att.y, hx: this.att.x + cx * L, hy: this.att.y + cy * L, dx: cx, dy: cy };
    }
    L = this.len() * 0.5;
    var c = Math.cos(this.h), s = Math.sin(this.h);
    return { tx: this.x - c * L, ty: this.y - s * L, hx: this.x + c * L, hy: this.y + s * L, dx: c, dy: s };
  };
  Org.prototype.center = function () {
    if (this.att) { var a = this.axis(); return { x: (a.tx + a.hx) / 2, y: (a.ty + a.hy) / 2 }; }
    return { x: this.x, y: this.y };
  };

  /* ====================================================================
   * Simulation
   * ==================================================================== */
  function Sim(opts) {
    opts = opts || {};
    this.seed = opts.seed || ((Math.random() * 1e9) | 0);
    this.rng = mulberry(this.seed);
    this.nextId = 1;
    this.t = 0; this.life = 0; this.startHour = opts.startHour !== undefined ? opts.startHour : 10;
    this.slow = 1; this.warp = 1; this.paused = false;
    this.orgs = []; this.born = []; this.events = []; this.listeners = [];
    this.history = []; this.lastRec = -1e9;
    this.grid = null; this.scheduled = []; this.ripples = [];
    this.autoTap = null; this.tapLog = [];
    this.reset(opts.habitat || 'lakewood', opts.populate);
  }
  DZ.Sim = Sim;

  /* A bug in one cell should never freeze a classroom tank: put the cell back in a
   * plain, valid state, note the error for debugging (sim.errors), and carry on. */
  Sim.prototype.heal = function (o, err) {
    this.errors = (this.errors || 0) + 1; this.lastError = o.sp.id + ' ' + o.state + ': ' + (err && err.message);
    if (this.errors <= 3 && typeof console !== 'undefined' && console.error) console.error('Drop Zoo: repaired ' + o.sp.id + ' #' + o.id + ' (' + (err && err.message) + ')', err);
    if (!isFinite(o.x) || !isFinite(o.y)) { o.x = 500 + this.rng() * (W - 1000); o.y = 400 + this.rng() * (this.env.sedTop(o.x) - 900); o.att = null; o.surf = null; }
    if (!isFinite(o.h)) o.h = this.rng() * TAU;
    o.qMem = null; o.qp = null; o.timer = 0;
    if (!o.att && o.state !== 'cyst' && o.state !== 'dead') o.state = 'swim';
  };

  Sim.prototype.clockHours = function () { return this.startHour + this.life / 3600; };
  Sim.prototype.gauss = function () {
    var u = this.rng() || 1e-9, v = this.rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  };

  Sim.prototype.reset = function (habId, populate) {
    var hab = DZ.HABITAT_BY_ID[habId] || DZ.HABITATS[0];
    this.habitat = hab.id;
    this.env = new Env(this, hab);
    this.env.build(this.rng);
    this.orgs = []; this.history = []; this.events = []; this.scheduled = []; this.ripples = [];
    this.t = 0; this.life = 0; this.lastRec = -1e9;
    if (populate) this.populate(populate);
    this.rebuildGrid();
  };

  Sim.prototype.populate = function (counts) {
    for (var id in counts) this.addMany(id, counts[id]);
  };

  Sim.prototype.randomWaterPoint = function (margin) {
    var env = this.env;
    for (var tries = 0; tries < 60; tries++) {
      var x = margin + this.rng() * (W - 2 * margin);
      var y = margin + this.rng() * (env.sedTop(x) - 2 * margin);
      if (env.inWater(x, y, margin) && !env.hitsPlant(x, y, margin * 0.5)) return { x: x, y: y };
    }
    return { x: W / 2, y: H / 2 };
  };

  Sim.prototype.add = function (id, x, y, opt) {
    var sp = DZ.SPECIES_BY_ID[id]; if (!sp) return null;
    if (this.orgs.length >= MAX_ORGS || this.countSpecies(id) >= MAX_PER_SPECIES) return null;
    if (x === undefined) { var p = this.randomWaterPoint(Math.min(300, sp.len * 0.6 + 40)); x = p.x; y = p.y; }
    var o = new Org(this, sp, x, y, opt);
    this.orgs.push(o);
    return o;
  };
  Sim.prototype.addMany = function (id, n, x, y, spread) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var px, py;
      if (x !== undefined) {
        px = clamp(x + (this.rng() - 0.5) * (spread || 400), 100, W - 100);
        py = clamp(y + (this.rng() - 0.5) * (spread || 400), 100, this.env.sedTop(px) - 100);
      }
      var o = this.add(id, px, py); if (o) out.push(o);
    }
    return out;
  };
  Sim.prototype.countSpecies = function (id) {
    var n = 0; for (var i = 0; i < this.orgs.length; i++) { var o = this.orgs[i]; if (o.alive && o.sp.id === id) n++; }
    return n;
  };
  Sim.prototype.living = function (id) {
    return this.orgs.filter(function (o) { return o.alive && (!id || o.sp.id === id); });
  };

  // Attach a sessile organism to a random surface (plant, mud, or tank wall).
  Sim.prototype.anchor = function (o, near) {
    var env = this.env, r = this.rng, pick, x, y, nx, ny;
    var segs = env.segs;
    if (near) {
      x = near.x; y = near.y;
      var seg = near.seg;
      if (seg) {
        var dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1, l = Math.sqrt(dx * dx + dy * dy) || 1;
        nx = -dy / l; ny = dx / l;
        if ((o.x - x) * nx + (o.y - y) * ny < 0) { nx = -nx; ny = -ny; }
        x = clamp(o.x, Math.min(seg.x1, seg.x2), Math.max(seg.x1, seg.x2)); y = near.y;
      } else if (near.wall === 'sed') { nx = 0; ny = -1; y = env.sedTop(x); }
      else if (near.wall === 'left') { nx = 1; ny = 0; x = 0; }
      else if (near.wall === 'right') { nx = -1; ny = 0; x = W; }
      else { nx = 0; ny = 1; y = 0; }
    } else if (segs.length && r() < 0.75) {
      pick = segs[(r() * segs.length) | 0];
      var t = 0.15 + r() * 0.8;
      x = pick.x1 + (pick.x2 - pick.x1) * t; y = pick.y1 + (pick.y2 - pick.y1) * t;
      var ddx = pick.x2 - pick.x1, ddy = pick.y2 - pick.y1, ll = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
      nx = -ddy / ll; ny = ddx / ll; if (r() < 0.5) { nx = -nx; ny = -ny; }
      x += nx * pick.r; y += ny * pick.r;
    } else {
      x = 300 + r() * (W - 600); y = env.sedTop(x); nx = 0; ny = -1;
    }
    o.att = { x: x, y: y, nx: nx, ny: ny };
    o.ext = 1; o.extTarget = 1; o.lean = (r() - 0.5) * 0.6; o.state = 'attached';
    var c = o.center(); o.x = c.x; o.y = c.y;
  };

  /* ---------------- events ---------------- */
  Sim.prototype.emit = function (o, spotId, extra) {
    var t = this.t;
    if (o.lastEmit[spotId] !== undefined && t - o.lastEmit[spotId] < 2.5) return;
    o.lastEmit[spotId] = t;
    var spot = null, list = o.sp.spots;
    for (var i = 0; i < list.length; i++) if (list[i].id === spotId) spot = list[i];
    var ev = { type: spotId, org: o.id, species: o.sp.id, t: t, life: this.life, x: o.x, y: o.y, extra: extra || null };
    if (spot) { o.flash = { id: spotId, label: spot.label, t: t }; ev.spot = true; }
    this.events.push(ev);
    if (this.events.length > 600) this.events.splice(0, this.events.length - 600);
    for (var l = 0; l < this.listeners.length; l++) this.listeners[l](ev, o);
  };
  Sim.prototype.on = function (fn) { this.listeners.push(fn); };

  /* ---------------- spatial grid ---------------- */
  var GC = 300, GX = Math.ceil(W / GC), GY = Math.ceil(H / GC);
  Sim.prototype.rebuildGrid = function () {
    var g = this.grid || (this.grid = []);
    for (var i = 0; i < GX * GY; i++) g[i] = null;
    for (var k = 0; k < this.orgs.length; k++) {
      var o = this.orgs[k]; if (!o.alive && !o.dead) continue;
      var c = o.att ? o.center() : o;
      var gi = clamp((c.x / GC) | 0, 0, GX - 1) + GX * clamp((c.y / GC) | 0, 0, GY - 1);
      o._next = g[gi]; g[gi] = o;
    }
  };
  Sim.prototype.near = function (x, y, rad, fn) {
    var i0 = clamp(((x - rad) / GC) | 0, 0, GX - 1), i1 = clamp(((x + rad) / GC) | 0, 0, GX - 1);
    var j0 = clamp(((y - rad) / GC) | 0, 0, GY - 1), j1 = clamp(((y + rad) / GC) | 0, 0, GY - 1);
    for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
      for (var o = this.grid[i + j * GX]; o; o = o._next) if (fn(o) === false) return;
    }
  };

  /* ---------------- main step ---------------- */
  Sim.prototype.step = function (realDt) {
    if (this.paused) return;
    if (!(realDt > 0)) return; // negative, zero or NaN steps would poison positions (sqrt of a negative)
    realDt = Math.min(realDt, 0.1);
    var bdt = realDt * this.slow, ldt = bdt * this.warp;
    var mf = this.warp >= 60 ? Math.min(6, Math.sqrt(this.warp) / 3) : 1;
    this.t += bdt; this.life += ldt;
    this.env.update(ldt);
    var nsub = clamp(Math.ceil(bdt * mf / 0.04), 1, 5), sb = bdt / nsub, sl = ldt / nsub;
    for (var s = 0; s < nsub; s++) {
      this.rebuildGrid();
      for (var i = 0; i < this.orgs.length; i++) {
        var o = this.orgs[i];
        try {
          if (o.alive) this.updateOrg(o, sb, sl, mf);
          else if (o.dead) this.updateDead(o, sb, sl);
          if (!isFinite(o.x) || !isFinite(o.y) || !isFinite(o.h)) throw new Error('non-finite position');
        } catch (err) { this.heal(o, err); }
      }
      this.runScheduled();
      if (this.born.length) { Array.prototype.push.apply(this.orgs, this.born); this.born = []; }
      var keep = [];
      for (i = 0; i < this.orgs.length; i++) if (this.orgs[i].alive || this.orgs[i].dead) keep.push(this.orgs[i]);
      this.orgs = keep;
    }
    if (this.autoTap) {
      this.autoTap.next -= bdt;
      if (this.autoTap.next <= 0) { this.tap(this.autoTap.strength); this.autoTap.next = this.autoTap.interval; }
    }
    for (var r = this.ripples.length - 1; r >= 0; r--) if (this.t - this.ripples[r].t > 1.2) this.ripples.splice(r, 1);
    this.record();
  };

  Sim.prototype.record = function () {
    var every = this.warp > 1 ? Math.max(30, this.warp * 0.5) : 5;
    if (this.life - this.lastRec < every) return;
    this.lastRec = this.life;
    var counts = {};
    for (var i = 0; i < this.orgs.length; i++) { var o = this.orgs[i]; if (o.alive) counts[o.sp.id] = (counts[o.sp.id] || 0) + 1; }
    this.history.push({ life: this.life, t: this.t, counts: counts, bact: this.env.mean('bact'), virus: this.env.mean('virus'), o2: this.env.mean('o2') });
    if (this.history.length > 3000) this.history.splice(0, this.history.length - 3000);
  };

  Sim.prototype.runScheduled = function () {
    for (var i = this.scheduled.length - 1; i >= 0; i--) {
      var s = this.scheduled[i];
      if (this.t >= s.at) { this.scheduled.splice(i, 1); if (s.o.alive) s.fn(s.o); }
    }
  };

  /* ---------------- sensing and "quality" ----------------
   * Ciliates like Paramecium do not steer toward good things. They compare
   * conditions now with a moment ago; if things got worse they do an avoiding
   * reaction (Jennings 1906). q is the organism's sense of "how good is here". */
  Sim.prototype.sense = function (o, x, y) {
    var env = this.env, k = env.idx(x, y), f = env.f, b = o.sp.b;
    var S = { k: k, T: env.tempAt(x, y), o2: f.o2[k], eff: 0, ps: 0 };
    if (b.light.r + b.light.g + b.light.b > 0) S.eff = env.lightEff(k, b.light);
    S.ps = env.lightEff(k, PS_SPEC);
    return S;
  };
  Sim.prototype.quality = function (o, S) {
    var b = o.sp.b, f = this.env.f, k = S.k, ch = b.chem, parts = { temp: 0, o2: 0, light: 0, chem: 0 };
    parts.temp = -b.tW * Math.abs(S.T - o.tPref);
    if (S.o2 < b.o2Lo) parts.o2 = -b.o2W * (b.o2Lo - S.o2) / Math.max(4, b.o2Lo);
    else if (S.o2 > b.o2Hi) parts.o2 = -b.o2W * (S.o2 - b.o2Hi) / 40;
    if (b.light.q) parts.light = b.light.q * Math.min(S.eff, 2.5) * (o.mem.pig !== undefined ? o.mem.pig : 1);
    var c = 0;
    for (var name in ch) {
      var v = f[name][k];
      if (name === 'acid') c += ch.acid * (v < 0.5 ? v * 1.6 : 0.8 - 2.4 * (v - 0.5)); // weak acid attracts, strong repels (Jennings)
      else c += ch[name] * sat(v, 0.3) / 1.3;
    }
    parts.chem = c;
    return parts;
  };

  Sim.prototype.startAR = function (o, sev, cause) {
    var b = o.sp.b;
    o.state = 'reverse';
    o.timer = b.arRev * (0.4 + 1.6 * sev);
    if (cause === 'kcl') o.timer = 4 + 14 * sev; // K+ depolarizes: long backward swimming
    o.turnDir = this.rng() < 0.5 ? -1 : 1;
    o.turnAmt = (0.6 + this.rng() * 2.2);
    var id = o.sp.id;
    if (cause === 'light') {
      if (id === 'paramecium_bursaria') this.emit(o, 'shadow');
      else if (id === 'euglena_gracilis') this.emit(o, 'lighttrap');
      else if (id === 'blepharisma_americanum' || id === 'loxodes_striatus' || id === 'stentor_coeruleus') this.emit(o, 'fleelight');
    } else if (cause !== 'spont' || this.rng() < 0.3) {
      this.emit(o, 'avoid', cause);
    }
    if (id === 'euglena_gracilis' && this.rng() < 0.3) { o.mem.metaT = this.t; this.emit(o, 'metaboly'); }
  };

  /* ---------------- per-organism update ---------------- */
  Sim.prototype.updateOrg = function (o, dt, ldt, mf) {
    var sp = o.sp, b = sp.b, env = this.env;
    o.phase += dt * 6;
    if (o.flash && this.t - o.flash.t > 4) o.flash = null;
    if (o.contract < 1) o.contract = Math.min(1, o.contract + dt / (sp.id === 'spirostomum_ambiguum' ? 4 : 2));
    if (o.mem.refr > 0) o.mem.refr -= dt;

    var cpos = o.att ? o.axis() : null;
    var sx = cpos ? cpos.hx : o.x, sy = cpos ? cpos.hy : o.y;
    var S = this.sense(o, sx, sy);

    if (o.state === 'cyst' || o.state === 'repcyst') { this.updateCyst(o, dt, ldt, S); return; }

    this.physiology(o, dt, ldt, S);
    if (!o.alive) return;

    if (o.state === 'eating') {
      o.timer -= ldt;
      if (o.timer <= 0) { o.state = o.att ? 'attached' : (b.mode === 'crawl' || b.mode === 'walk') && o.surf ? 'walk' : 'swim'; o.mem.meal = null; }
      if (b.mode !== 'float' && !o.att) return;
    }
    if (o.mem.regen > 0) {
      o.mem.regen -= ldt;
      if (o.mem.regen <= 0) { delete o.mem.regen; this.emit(o, 'regenerate'); }
    }
    if (o.mem.sated > 0) o.mem.sated -= ldt;

    // species specials that run every step
    this.specials(o, dt, ldt, S, mf);
    if (!o.alive) return;

    var m = b.mode;
    if (o.att) this.updateSessile(o, dt, ldt, S, mf);
    else if (m === 'crawl') this.updateCrawl(o, dt, ldt, S, mf);
    else if (m === 'walk' && o.surf) this.updateWalk(o, dt, ldt, S, mf);
    else if (m === 'float') this.updateFloat(o, dt, ldt, S, mf);
    else this.updateSwim(o, dt, ldt, S, mf);

    this.interactions(o, dt, ldt, mf);
  };

  Sim.prototype.speedFactor = function (o, S) {
    var b = o.sp.b, T = S.T;
    var f = clamp(0.35 + 0.65 * Math.pow(2, (T - 20) / 10), 0.15, 1.7);
    if (T < b.tMin + 1 || T > b.tMax - 1) f *= 0.3;
    return f / this.env.visc;
  };

  Sim.prototype.steering = function (o, S) {
    var b = o.sp.b, env = this.env, dx = 0, dy = 0, L = b.light;
    // gravity (side view: up is −y)
    var grav = b.grav;
    if (b.gravO2) { // Loxodes: oxygen sets the sign (Fenchel & Finlay 1984)
      var sign = S.o2 >= 40 ? -0.9 : S.o2 <= 5 ? 0.35 : 0;
      grav = sign;
      var prev = o.mem.gsign; o.mem.gsign = sign > 0 ? 1 : sign < 0 ? -1 : 0;
      if (prev !== undefined && prev !== o.mem.gsign && o.mem.gsign !== 0) this.emit(o, 'gravswitch');
    }
    if (o.sp.id === 'euglena_gracilis' && S.eff < 0.05) grav = 0.7; // swims up in darkness
    if (b.dvm && env.overhead.cycle && env.isNight()) { grav = -0.6; if (o.mem.dvm !== 'down') { o.mem.dvm = 'down'; this.emit(o, 'sink'); } }
    dy -= grav;
    // phototaxis (direct steering toward or away from where light comes from)
    if (L.taxis && S.eff > 0.02 && !(b.dvm && env.isNight())) {
      var v = env.lightDir(o.x, o.y, L), mag = Math.sqrt(v.x * v.x + v.y * v.y);
      if (mag > 0) {
        var gain = L.taxis, flipped = false;
        if (L.flip && S.eff > L.flip) { gain = -Math.abs(gain); flipped = true; }
        if (L.clock) gain *= this.clockGain(o);
        var w = Math.min(1, S.eff * 2.5);
        dx += v.x / mag * gain * w; dy += v.y / mag * gain * w; // v points toward the lamp; positive gain swims toward it
        if (gain > 0.3 && this.rng() < 0.002) this.emit(o, o.sp.id === 'ceratium_hirundinella' ? 'rise' : 'phototaxis');
        if (b.dvm && gain > 0 && o.mem.dvm !== 'up') { o.mem.dvm = 'up'; this.emit(o, 'rise'); }
        if (flipped && this.rng() < 0.01) this.emit(o, o.sp.id === 'euglena_gracilis' ? 'fleebright' : 'phototaxis');
        if (L.taxis < 0 && o.sp.id === 'stentor_coeruleus' && this.rng() < 0.01) this.emit(o, 'fleelight');
      }
    }
    // galvanotaxis
    if (b.galv && env.electrodes.on && env.electrodes.V > 0) {
      var E = env.electrodes.V, cath = env.electrodes.polarity;
      var g = b.galv * E / (E + 0.8);
      dx += cath * g * 1.6;
      if (this.rng() < 0.003 && Math.cos(o.h) * cath > 0.7) this.emit(o, 'galvano');
    }
    return { x: dx, y: dy };
  };
  // Euglena's phototactic sensitivity follows a ~24 h clock peaking around midday (Bruce & Pittendrigh 1956).
  Sim.prototype.clockGain = function (o) {
    var c = o.mem.clock !== undefined ? o.mem.clock : this.clockHours();
    return 0.2 + 0.8 * (0.5 + 0.5 * Math.cos(TAU * (c - 13) / 24));
  };

  Sim.prototype.updateSwim = function (o, dt, ldt, S, mf) {
    var sp = o.sp, b = sp.b, env = this.env;
    var parts = this.quality(o, S), q = parts.temp + parts.o2 + parts.light + parts.chem;
    if (o.qMem === null || !o.qp) { o.qMem = q; o.qp = parts; } // crawlers keep qMem but no per-cause memory
    var dq = q - o.qMem, tau = 0.6;
    var cause = 'spont', worst = 0;
    for (var key in parts) { var d = parts[key] - o.qp[key]; if (d < worst) { worst = d; cause = key; } o.qp[key] += (parts[key] - o.qp[key]) * Math.min(1, dt / tau); }
    o.qMem += (q - o.qMem) * Math.min(1, dt / tau);
    if (cause === 'chem' && env.f.kcl[S.k] > 0.25) cause = 'kcl';

    var spd = b.speed * this.speedFactor(o, S) * mf * (o.mem.regen > 0 ? 0.3 : 1);
    if (o.mem.dash > 0) { o.mem.dash -= dt; spd *= 2.4; }

    if (o.state === 'swim' || o.state === 'telotroch') {
      var th = b.arTh / o.sens;
      if (dq < -th) this.startAR(o, clamp(-dq / (th * 5), 0.1, 1), cause);
      else if (this.rng() < b.spont * dt) this.startAR(o, 0.15, 'spont');
    }

    if (o.state === 'reverse') {
      o.timer -= dt;
      this.moveBy(o, -spd * 0.6 * dt, true);
      if (o.timer <= 0) { o.state = 'turn'; o.timer = 0.35; }
      return;
    }
    if (o.state === 'turn') {
      o.timer -= dt;
      o.h += (o.turnDir || 1) * (o.turnAmt || 1.5) / 0.35 * dt;
      this.moveBy(o, spd * 0.25 * dt, false);
      if (o.timer <= 0) o.state = o.mem.telo ? 'telotroch' : 'swim';
      return;
    }
    if (o.state === 'jump') {
      o.timer -= dt;
      this.moveBy(o, b.jumpSpeed * mf * dt / this.env.visc, false);
      if (o.timer <= 0) o.state = 'swim';
      return;
    }
    // steering
    var st = this.steering(o, S);
    if (st.x || st.y) {
      var tgt = Math.atan2(st.y, st.x), mag = Math.sqrt(st.x * st.x + st.y * st.y);
      o.h += clamp(angDiff(tgt, o.h), -1, 1) * b.steer * Math.min(1, mag) * dt * mf;
    }
    o.h += this.gauss() * Math.sqrt(Math.max(0, 2 * b.rot * dt * mf));
    // orthokinesis: Paramecium-like cells slow down in food
    if (b.chem.bact) spd *= 1 - 0.25 * Math.min(1, env.f.bact[S.k] / 1.5);
    this.moveBy(o, spd * dt, false);
  };

  // Move along heading; obstacles trigger avoiding reactions, or landing for walkers/sessile.
  Sim.prototype.moveBy = function (o, dist, backward) {
    var env = this.env, c = Math.cos(o.h), s = Math.sin(o.h);
    var nx = o.x + c * dist, ny = o.y + s * dist;
    var half = Math.min(o.len() * 0.5, 700), r = Math.min(o.sp.wid * 0.4, 60);
    var dirSign = dist >= 0 ? 1 : -1;
    var px = nx + c * half * dirSign, py = ny + s * half * dirSign; // leading end
    var wall = null;
    if (px < r) wall = 'left'; else if (px > W - r) wall = 'right';
    else if (py < r) wall = 'top'; else if (py > env.sedTop(px) - r) wall = 'sed';
    var seg = wall ? null : env.hitsPlant(px, py, r);
    if (!wall && !seg) { o.x = nx; o.y = ny; return; }
    // keep the center inside
    o.x = clamp(o.x, half * 0.3 + r, W - half * 0.3 - r);
    o.y = clamp(o.y, r + 5, env.sedTop(o.x) - r - 5);
    var b = o.sp.b;
    if (backward) { o.timer = Math.min(o.timer, 0.05); return; }
    if (b.mode === 'walk' && o.state !== 'jump') { this.land(o, wall, seg, px, py); return; }
    if (b.mode === 'sessile' && o.mem.seekHome && this.rng() < 0.5) {
      this.anchor(o, { x: px, y: py, seg: seg, wall: wall });
      o.mem.seekHome = false; o.mem.telo = false; o.state = 'attached';
      if (o.sp.id === 'vorticella_convallaria') { o.ext = 0.05; o.extTarget = 0.05; o.mem.stalkGrow = 15 * 60; this.emit(o, 'settle'); }
      return;
    }
    if (o.state === 'swim' || o.state === 'telotroch') this.startAR(o, 0.5, 'obstacle');
    else o.h += Math.PI * 0.5 * (this.rng() < 0.5 ? 1 : -1);
  };

  /* Walkers (Euplotes, Peranema) follow the mud surface; they can swim off and land again. */
  Sim.prototype.land = function (o, wall, seg, px, py) {
    o.surf = { k: 'sed' };
    o.dir = Math.cos(o.h) >= 0 ? 1 : -1;
    if (wall === 'left') o.dir = 1; if (wall === 'right') o.dir = -1;
    o.y = this.env.sedTop(o.x) - o.sp.wid * 0.4;
    if (seg || wall === 'top') { o.surf = null; o.h += Math.PI * 0.6; o.state = 'swim'; return; } // only the mud surface is walkable in this model
    o.state = 'walk';
  };
  Sim.prototype.updateWalk = function (o, dt, ldt, S, mf) {
    var b = o.sp.b, env = this.env;
    var parts = this.quality(o, S), q = parts.temp + parts.o2 + parts.light + parts.chem;
    if (o.qMem === null) o.qMem = q;
    var dq = q - o.qMem; o.qMem += (q - o.qMem) * Math.min(1, dt / 0.8);
    if (o.mem.pause > 0) { o.mem.pause -= dt; return; }
    if (o.mem.back > 0) {
      o.mem.back -= dt;
      o.x = clamp(o.x - o.dir * b.speed * 1.6 * dt * mf, 60, W - 60);
    } else {
      if (dq < -b.arTh || this.rng() < b.spont * dt) {
        o.mem.back = 0.3; o.dir = -o.dir;
        if (this.rng() < 0.4) this.emit(o, 'jerk'); else if (this.rng() < 0.2) this.emit(o, 'avoid');
      }
      if (this.rng() < 0.15 * dt) o.mem.pause = 0.3 + this.rng() * 1.5;
      var spd = b.speed * this.speedFactor(o, S) * mf;
      o.x += o.dir * spd * dt;
      if (o.x < 80 || o.x > W - 80) { o.dir = -o.dir; o.x = clamp(o.x, 80, W - 80); }
      if (this.rng() < 0.01 * dt) this.emit(o, o.sp.id === 'peranema_trichophorum' ? 'glide' : 'walk');
    }
    var gy = env.sedTop(o.x), gy2 = env.sedTop(o.x + o.dir * 40);
    o.y = gy - o.sp.wid * 0.4;
    o.h = Math.atan2(gy2 - gy, o.dir * 40);
    // occasionally swim off (Peranema glides on surfaces but also swims)
    if (this.rng() < 0.004 * dt * mf) { o.surf = null; o.state = 'swim'; o.h = -Math.PI / 2 + (this.rng() - 0.5) * 1.5; o.y -= 30; }
  };

  /* Crawlers: amoebae and testate amoebae on the mud surface. They choose a
   * direction every so often, weighing chemicals, light, oxygen and the electric field. */
  Sim.prototype.updateCrawl = function (o, dt, ldt, S, mf) {
    var b = o.sp.b, env = this.env, id = o.sp.id;
    if (id === 'arcella_vulgaris' && o.mem.arc && o.mem.arc !== 'ok') { this.updateArcella(o, dt, ldt); return; }
    if (o.y < env.sedTop(o.x) - o.sp.wid) { // not on the bottom: sink back down
      o.y += 40 * dt * mf;
      if (o.y >= env.sedTop(o.x) - o.sp.wid * 0.35) o.y = env.sedTop(o.x) - o.sp.wid * 0.35;
      return;
    }
    if (o.mem.pause > 0) { o.mem.pause -= ldt; }
    o.mem.choose = (o.mem.choose || 0) - ldt;
    if (o.mem.choose <= 0) {
      o.mem.choose = 40 + this.rng() * 80;
      var score = this.crawlScore(o, S);
      var newDir = this.rng() < 1 / (1 + Math.exp(-3 * score)) ? 1 : -1;
      if (newDir !== o.dir) { o.dir = newDir; if (id === 'amoeba_proteus' || id === 'pelomyxa_palustris') this.emit(o, id === 'pelomyxa_palustris' && o.mem.o2push ? 'fleeo2' : 'pseudopod'); }
    }
    var spd = (o.mem.pause > 0 ? 0 : b.speed) * this.speedFactor(o, S) * mf * Math.max(1, Math.min(this.warp, 600) / 10);
    o.x += o.dir * spd * dt;
    if (o.x < 150 || o.x > W - 150) { o.dir = -o.dir; o.x = clamp(o.x, 150, W - 150); }
    o.y = env.sedTop(o.x) - o.sp.wid * 0.35;
    o.h = o.dir > 0 ? 0 : Math.PI;
    if (id === 'difflugia_oblonga') {
      o.mem.forage = (o.mem.forage || 0) + ldt;
      if (o.mem.forage > 600 && o.mem.store.length < 16) { o.mem.forage = 0; o.mem.store.push(env.grainColorAt(o.x, this.rng())); if (this.rng() < 0.2) this.emit(o, 'forage'); }
    }
  };
  // Positive score → move right (+x).
  Sim.prototype.crawlScore = function (o, S) {
    var b = o.sp.b, env = this.env, x = o.x, y = o.y - 60, score = 0;
    var kl = env.idx(x - 400, y), kr = env.idx(x + 400, y), f = env.f;
    for (var name in b.chem) score += b.chem[name] * (sat(f[name][kr], 0.3) - sat(f[name][kl], 0.3)) * 4;
    if (b.light.q) score += b.light.q * (env.lightEff(kr, b.light) - env.lightEff(kl, b.light)) * 3;
    o.mem.o2push = false;
    if (b.o2W && (b.o2Hi < 50)) { var d = (f.o2[kl] - f.o2[kr]) / 20 * b.o2W; score += d; if (S.o2 > b.o2Hi) o.mem.o2push = true; }
    if (b.galv && env.electrodes.on && env.electrodes.V > 0.5) {
      var cath = env.electrodes.polarity, E = env.electrodes.V, pull = 2.5 * E / (E + 1);
      var c = o.mem.cond;
      if (c && c.until > this.life) { score -= cath * pull; if (this.rng() < 0.5) this.emit(o, 'conditioned'); }
      else {
        if (o.mem.pairing && o.mem.induce) score -= cath * pull; // during training: follows the peptide
        else { score += cath * pull; if (this.rng() < 0.3) this.emit(o, 'galvano'); }
      }
    }
    return score + (this.rng() - 0.5) * 0.6;
  };

  // Arcella flipped / gas / floating sequence (Ogden 1991; Cicak et al. 1963).
  Sim.prototype.updateArcella = function (o, dt, ldt) {
    var m = o.mem, env = this.env;
    m.arcT = (m.arcT || 0) + ldt;
    if (m.arc === 'flipped') {
      if (m.arcT > 40) { m.gas = Math.min(1, (m.gas || 0) + ldt / 150); if (m.gas > 0.3 && !m.gasSaid) { m.gasSaid = true; this.emit(o, 'gas'); } }
      if (m.gas >= 1) { m.arc = this.rng() < 0.5 ? 'righting' : 'rising'; m.arcT = 0; }
    } else if (m.arc === 'righting') {
      if (m.arcT > 20) { m.arc = 'ok'; m.gas = 0; this.emit(o, 'float'); }
    } else if (m.arc === 'rising') {
      o.y -= 25 * dt * Math.max(1, Math.min(this.warp, 60));
      if (o.y < 80) { o.y = 80; m.arc = 'floating'; m.arcT = 0; this.emit(o, 'float'); }
    } else if (m.arc === 'floating') {
      if (m.arcT > 600) { m.gas = Math.max(0, m.gas - ldt / 300); }
      if (m.gas <= 0) { m.arc = 'sinking'; }
    } else if (m.arc === 'sinking') {
      o.y += 30 * dt * Math.max(1, Math.min(this.warp, 60));
      if (o.y >= env.sedTop(o.x) - o.sp.wid * 0.35) { o.y = env.sedTop(o.x) - o.sp.wid * 0.35; m.arc = 'ok'; }
    }
  };

  Sim.prototype.updateFloat = function (o, dt, ldt, S, mf) {
    var env = this.env;
    o.mem.vx = (o.mem.vx || 0) * 0.98 + this.gauss() * 0.4 * dt;
    o.mem.vy = (o.mem.vy || 0) * 0.98 + this.gauss() * 0.4 * dt + 0.02 * dt;
    var vx = clamp(o.mem.vx, -1.5, 1.5) * mf, vy = clamp(o.mem.vy, -1.5, 1.5) * mf;
    o.x += vx * dt; o.y += vy * dt;
    var r = o.sp.len * 0.5 * o.size;
    if (o.x < r || o.x > W - r) { o.mem.vx = -o.mem.vx; o.x = clamp(o.x, r, W - r); }
    if (o.y < r || o.y > env.sedTop(o.x) - r) { o.mem.vy = -o.mem.vy; o.y = clamp(o.y, r, env.sedTop(o.x) - r); }
    o.h += 0.02 * dt;
  };

  /* Sessile: Stentor, S. roeseli, Vorticella. */
  Sim.prototype.updateSessile = function (o, dt, ldt, S, mf) {
    var sp = o.sp, id = sp.id, m = o.mem;
    // stretch back out after contracting
    if (o.ext < o.extTarget) {
      var rate = id === 'vorticella_convallaria' ? 1 / 2.5 : 1 / 18;
      if (m.stalkGrow !== undefined) rate = 0;
      o.ext = Math.min(o.extTarget, o.ext + rate * dt);
    }
    if (m.stalkGrow !== undefined) { // Vorticella settling: stalk starts growing 15–20 min after attaching
      m.stalkGrow -= ldt;
      if (m.stalkGrow < 0) { o.ext = Math.min(1, o.ext + ldt / (20 * 60)); o.extTarget = o.ext; if (o.ext >= 1) { delete m.stalkGrow; o.extTarget = 1; } }
    }
    o.lean += (Math.sin(this.t * 0.3 + o.phase) * 0.15 - o.lean * 0.05) * dt;
    if (m.bend > 0) { m.bend -= dt; o.lean += m.bendDir * 0.9 * dt; }
    if (m.cilRev > 0) m.cilRev -= dt;
    // Stentor coeruleus: step-up in light → contract; lasting bright light → let go and swim away (Kim et al. 1984)
    if (id === 'stentor_coeruleus') {
      var eff = S.eff;
      if (m.lastEff !== undefined && eff - m.lastEff > 0.25 && o.ext > 0.8) { this.contractSessile(o); }
      m.lastEff = eff;
      if (eff > 0.6) m.bright = (m.bright || 0) + ldt; else m.bright = 0;
      if (m.bright > 90) { m.bright = 0; this.detach(o, 'fleelight'); return; }
    }
    // Vorticella: bad conditions → telotroch (leaves stalk and swims)
    if (id === 'vorticella_convallaria') {
      var bad = this.env.f.bact[S.k] < 0.06 || S.o2 < 10;
      m.badT = bad ? (m.badT || 0) + ldt : 0;
      if (m.badT > 2 * 3600) { m.badT = 0; this.detach(o, 'telotroch'); return; }
      if (this.rng() < dt / 45 && o.ext > 0.9) this.contractSessile(o, true); // spontaneous snaps are common
    }
    var c = o.center(); o.x = c.x; o.y = c.y;
  };
  Sim.prototype.contractSessile = function (o, quiet) {
    o.ext = o.sp.id === 'vorticella_convallaria' ? 0.18 : 0.28;
    if (!quiet || this.rng() < 0.5) this.emit(o, o.sp.id === 'vorticella_convallaria' ? 'spring' : 'contract');
  };
  Sim.prototype.detach = function (o, why) {
    var a = o.axis();
    o.att = null; o.x = (a.tx + a.hx) / 2; o.y = (a.ty + a.hy) / 2; o.h = Math.atan2(a.dy, a.dx);
    o.state = 'swim'; o.ext = 1; o.contract = 0.6; o.qMem = null;
    o.mem.seekHome = true; o.mem.homeT = 0;
    if (why === 'telotroch') { o.mem.telo = true; o.state = 'telotroch'; }
    this.emit(o, why);
  };

  /* ---------------- life processes ---------------- */
  Sim.prototype.physiology = function (o, dt, ldt, S) {
    var sp = o.sp, L = sp.life, b = sp.b, env = this.env, f = env.f, k = S.k;
    o.age += ldt; o.sinceDiv += ldt;
    var T = S.T;
    if (b.acclimate) o.tPref += (T - o.tPref) * Math.min(1, ldt / (36 * 3600)); // slowly adopts the culture temperature
    if (o.mem.clock !== undefined) {
      if (env.overhead.cycle) o.mem.clock = this.clockHours(); else o.mem.clock += ldt / 3600 * (24 / 23.5); // free-running
    }
    if (ldt <= 0) return;
    var growT = T < b.tMin || T > b.tMax ? 0 : Math.exp(-Math.pow((T - b.tPref) / 9, 2));
    var q10 = Math.pow(2, (T - 20) / 10);
    var rate0 = (0.5 + L.metab * L.dbl) / (L.dbl * 3600);
    var vol = (sp.len * sp.wid * sp.wid) / (200 * 55 * 55) * o.size * o.size * o.size;
    var rad = Math.max(CELL, Math.min(sp.len * o.size, 600));
    var e = L.eat, food = 0, parts = {};
    var lit = S.ps;
    if (e.bact && !(L.mixotroph && lit < 0.1)) parts.bact = e.bact * sat(f.bact[k], 0.3) / 1.3;
    if (e.algae) parts.algae = e.algae * sat(f.algae[k], 0.3) / 1.3;
    if (e.virus) parts.virus = e.virus * sat(f.virus[k], 0.02) / 1.02;
    if (e.photo) parts.photo = e.photo * sat(lit, 0.35) / 1.35;
    if (e.nutr) parts.nutr = e.nutr * sat(f.nutr[k], 0.3) / 1.3;
    for (var p in parts) food += parts[p];
    food = Math.min(food, 1.3);
    if (o.mem.regen > 0) food *= 0.2;
    if (L.mixotroph) { // Dinobryon: bacteria supply what photosynthesis needs (Caron et al. 1993)
      var bacFrac = parts.bact || 0;
      food = (parts.photo || 0) * (0.3 + 0.7 * Math.min(1, bacFrac * 2));
      if (bacFrac > 0.05 && this.rng() < 0.0005 * ldt) this.emit(o, 'graze');
    }
    var intake = rate0 * food * growT;
    var starveSlow = 0.3 + 0.7 * Math.min(1, Math.max(0, o.energy) / 0.4); // starving cells slow their metabolism (simplified)
    o.energy += intake * ldt - L.metab / 3600 * q10 * starveSlow * ldt * (o.state === 'jump' ? 3 : 1);
    // consume food fields in proportion to what was eaten
    if (food > 0 && intake > 0) {
      var tot = intake * ldt * vol;
      if (parts.bact) env.consume('bact', o.x, o.y, tot * parts.bact / food * C_BACT, rad);
      if (parts.algae) env.consume('algae', o.x, o.y, tot * parts.algae / food * C_ALGAE, rad);
      if (parts.virus) {
        env.consume('virus', o.x, o.y, tot * parts.virus / food * C_VIRUS, rad);
        o.mem.virusMeal = (o.mem.virusMeal || 0) + tot * parts.virus / food;
      }
      if (parts.nutr) env.consume('nutr', o.x, o.y, tot * parts.nutr / food * C_NUTR, rad);
      if (parts.photo) env.f.o2[k] = Math.min(160, env.f.o2[k] + 0.02 * tot * parts.photo / food * 100);
    }
    // stress and health
    var dmg = 0, why = '';
    if (T < b.tMin || T > b.tMax) { dmg += 1 / 1800; why = T < b.tMin ? 'too cold' : 'too hot'; }
    if (S.o2 < b.o2Lo * 0.3 && b.o2Lo > 3) { dmg += 1 / (3 * 3600); why = 'not enough oxygen'; }
    if (b.o2Harm && S.o2 > b.o2Harm) { dmg += 1 / (2 * 3600); why = 'too much oxygen'; }
    if (f.salt[k] > 1.2) { dmg += 1 / 1200; why = 'too salty'; }
    if (b.photodamage) {
      var pig = o.mem.pig;
      var target = S.eff > 0.15 ? 0.3 : 1;
      o.mem.pig = pig + (target - pig) * Math.min(1, ldt / (2 * 86400));
      if (pig > 0.5 && o.mem.pig <= 0.5) this.emit(o, 'bleach');
      if (S.eff > 0.8 && S.o2 > 15) { dmg += o.mem.pig * (S.eff - 0.8) / 600; why = 'light damage'; if (this.rng() < 0.002) this.emit(o, 'photodamage'); }
    }
    if (L.mixotroph && lit < 0.03) { dmg += 1 / (36 * 3600); why = 'darkness'; }
    if (dmg > 0) o.health -= dmg * ldt; else o.health = Math.min(1, o.health + ldt / 7200);
    o.mem.stress = dmg > 0 ? why : '';
    if (o.health <= 0) { this.die(o, why || 'stress'); return; }
    if (o.energy <= 0) {
      if (L.cyst) { this.encyst(o, 'starved'); o.energy = 0.05; return; }
      this.die(o, 'starved'); return;
    }
    // encystment
    if (L.cyst) {
      if (o.energy < L.cyst.starve) { o.mem.hungry = (o.mem.hungry || 0) + ldt; if (o.mem.hungry > 1800) { this.encyst(o, 'hungry'); return; } }
      else o.mem.hungry = 0;
      if (L.cyst.crowd && this.rng() < ldt / 3600 * 0.3) {
        var n = 0; this.near(o.x, o.y, 250, function (q) { if (q.alive && q.sp === sp && q !== o) n++; });
        if (n >= L.cyst.crowd) { this.encyst(o, 'crowded'); return; }
      }
    }
    // division
    var minT = 0.6 * L.dbl * 3600 / Math.max(0.2, growT);
    if (o.energy >= 1 && o.sinceDiv >= minT && o.state !== 'eating' && !(o.mem.regen > 0)) this.divide(o);
    o.energy = Math.min(o.energy, 1.4);
  };

  Sim.prototype.encyst = function (o, why) {
    o.state = 'cyst'; o.att = null; o.mem.cystT = 0; o.mem.goodT = 0; o.contract = 0.6;
    this.emit(o, 'encyst', why);
  };
  Sim.prototype.updateCyst = function (o, dt, ldt, S) {
    var env = this.env, sp = o.sp;
    if (o.y < env.sedTop(o.x) - 20) o.y += 25 * dt * Math.max(1, Math.min(this.warp, 60)); else o.y = env.sedTop(o.x) - 20;
    o.mem.cystT += ldt;
    o.energy -= sp.life.metab * 0.02 / 3600 * ldt;
    if (o.state === 'repcyst') {
      if (o.mem.cystT > 2 * 3600) { // reproductive cyst releases daughters
        o.state = 'swim'; o.qMem = null;
        var kids = 3, e = 0.32; o.energy = e;
        for (var i = 0; i < kids; i++) this.spawnChild(o, e, i);
        this.emit(o, 'reprocyst');
      }
      return;
    }
    var good = false;
    if (sp.id === 'colpoda_cucullus') good = env.f.bact[S.k] > 0.5 || env.f.nutr[S.k] > 0.6;
    else if (sp.id === 'didinium_nasutum') { var n = 0; this.near(o.x, o.y, 1500, function (q) { if (q.alive && (q.sp.id === 'paramecium_caudatum' || q.sp.id === 'paramecium_bursaria')) n++; }); good = n >= 2; }
    o.mem.goodT = good ? o.mem.goodT + ldt : 0;
    if (o.mem.goodT > 3600 && o.mem.cystT > 1800) {
      o.state = 'swim'; o.energy = Math.max(o.energy, 0.45); o.contract = 1; o.qMem = null; o.mem.hungry = 0;
      o.y -= 40; this.emit(o, 'excyst');
    }
    if (o.energy <= 0) this.die(o, 'starved in cyst');
  };

  Sim.prototype.spawnChild = function (o, energy, i) {
    var c = new Org(this, o.sp, o.x + (this.rng() - 0.5) * o.sp.len * 0.6, o.y + (this.rng() - 0.5) * o.sp.len * 0.4,
      { energy: energy, h: o.h + (this.rng() - 0.5) * 2, gen: o.gen + 1, free: true });
    if (o.name) c.name = o.name + ' ' + String.fromCharCode(66 + (i || 0));
    c.tPref = o.tPref; c.sinceDiv = 0;
    if (o.mem.clock !== undefined) c.mem.clock = o.mem.clock;
    if (o.mem.pig !== undefined) c.mem.pig = o.mem.pig;
    if (o.mem.cond) c.mem.cond = o.mem.cond;
    this.born.push(c);
    return c;
  };

  Sim.prototype.divide = function (o) {
    var sp = o.sp, id = sp.id;
    if (this.orgs.length + this.born.length >= MAX_ORGS || this.countSpecies(id) >= MAX_PER_SPECIES) { o.energy = 0.95; return; }
    o.sinceDiv = 0;
    if (id === 'volvox_aureus') { // daughter colonies hatch; the parent colony falls apart
      var n = sp.life.hatch, e = 0.5;
      for (var i = 0; i < n; i++) { var k = this.spawnChild(o, e, i); k.size = 0.55; }
      this.emit(o, 'hatch');
      this.die(o, 'released its daughter colonies', true);
      return;
    }
    if (id === 'colpoda_cucullus' && this.rng() < 0.6) { o.state = 'repcyst'; o.mem.cystT = 0; o.energy = 0.9; return; }
    if (id === 'dinobryon_divergens') {
      o.mem.cells++; o.energy = 0.55; this.emit(o, 'grow');
      if (o.mem.cells < 14) return;
      o.mem.cells = 7;
      var kid = this.spawnChild(o, 0.55); kid.mem.cells = 7; return;
    }
    if (id === 'difflugia_oblonga') {
      if (o.mem.store.length < 8) { o.energy = 0.95; return; } // needs grains saved up first (Verworn 1888)
      var d = this.spawnChild(o, (o.energy - 0.05) / 2);
      d.mem.shell = o.mem.store.slice(); d.mem.store = []; o.mem.store = [];
      d.surf = { k: 'sed' }; d.y = this.env.sedTop(d.x) - sp.wid * 0.35;
      o.energy = d.energy; this.emit(o, 'build'); return;
    }
    if (o.mem.virusMeal > 0.15) { this.emit(o, 'virovory'); o.mem.virusMeal = 0; }
    var e2 = (o.energy - 0.05) / 2;
    o.energy = e2;
    var c = this.spawnChild(o, e2, 1);
    if (o.name) o.name = o.name + ' A';
    if (o.att) { // sessile: daughter swims off to find its own spot
      c.mem.seekHome = true; c.state = 'swim';
      if (id === 'vorticella_convallaria') { c.mem.telo = true; c.state = 'telotroch'; }
    }
    if (sp.b.mode === 'crawl' || sp.b.mode === 'walk') { c.surf = o.surf ? { k: 'sed' } : null; c.dir = -o.dir; c.y = o.y; c.h = c.dir > 0 ? 0 : Math.PI; }
    if (o.mem.tric !== undefined) c.mem.tric = 1;
    if (o.mem.winged) c.mem.winged = true;
    if (id === 'arcella_vulgaris') c.mem.arc = 'ok';
    this.emit(o, 'divide');
  };

  Sim.prototype.die = function (o, why, noBody) {
    o.alive = false; o.dead = !noBody; o.state = 'dead'; o.deathT = this.life; o.why = why; o.att = o.att || null;
    o.mem.carcass = 1;
    var c = o.center();
    var vol = (o.sp.len * o.sp.wid * o.sp.wid) / (200 * 55 * 55) * o.size * o.size * o.size;
    this.env.addBlob('injury', c.x, c.y, 1.2, 150);
    this.env.addBlob('nutr', c.x, c.y, Math.min(0.5, 0.01 * vol), 150);
    for (var l = 0; l < this.listeners.length; l++) this.listeners[l]({ type: 'death', org: o.id, species: o.sp.id, why: why, t: this.t, life: this.life }, o);
  };
  Sim.prototype.updateDead = function (o, dt, ldt) {
    var env = this.env;
    if (o.att) { var c = o.center(); o.x = c.x; o.y = c.y; o.att = null; }
    if (o.y < env.sedTop(o.x) - 15) o.y += 15 * dt * Math.max(1, Math.min(this.warp, 60));
    if (this.rng() < 0.2) env.addBlob('injury', o.x, o.y, 0.02, 120);
    if (this.life - o.deathT > 1800 || o.mem.carcass <= 0) o.dead = false;
  };

  /* ---------------- species specials ---------------- */
  Sim.prototype.specials = function (o, dt, ldt, S, mf) {
    var id = o.sp.id, m = o.mem, env = this.env, b = o.sp.b;
    if (b.jump && o.state === 'swim' && this.rng() < b.jump * dt) this.jump(o);
    if (id === 'lacrymaria_olor') this.updateNeck(o, dt);
    if (id === 'euplotes_octocarinatus') { // Lembadion factor → wings within hours (Kuhlmann & Heckmann 1985)
      var lemb = env.f.lemb[S.k];
      if (lemb > 0.15) { m.wingT = (m.wingT || 0) + ldt; m.offT = 0; } else { m.offT = (m.offT || 0) + ldt; }
      if (!m.winged && m.wingT > 2 * 3600) { m.winged = true; this.emit(o, 'wings'); }
      if (m.winged && m.offT > 24 * 3600) { m.winged = false; m.wingT = 0; }
    }
    if (id === 'actinosphaerium_eichhornii') { // axopods melt in cold, regrow in 30–45 min (Tilney & Porter 1967)
      var T = S.T, target = T < 6 ? 0 : T < 10 ? 0.4 : 1, a = m.axo;
      if (a > target) m.axo = Math.max(target, a - ldt / 600); else if (a < target) m.axo = Math.min(target, a + ldt / (38 * 60));
      if (a >= 0.3 && m.axo < 0.3) this.emit(o, 'retract');
      if (a < 0.9 && m.axo >= 0.9 && m.wasLow) { this.emit(o, 'regrow'); m.wasLow = false; }
      if (m.axo < 0.3) m.wasLow = true;
    }
    if (id === 'loxodes_striatus') {
      var inBand = S.o2 >= 0.5 && S.o2 <= 8;
      m.bandT = inBand ? (m.bandT || 0) + dt : 0;
      if (m.bandT > 20 && !m.bandSaid) { m.bandSaid = true; this.emit(o, 'band'); }
      if (!inBand) m.bandSaid = false;
    }
    if (id === 'amoeba_proteus') this.conditioning(o, ldt);
    if (id === 'blepharisma_americanum' && !m.giant && o.energy < 0.3 && this.rng() < ldt / 3600 * 0.05) {
      var n = 0; this.near(o.x, o.y, 600, function (q) { if (q.alive && q.sp === o.sp) n++; });
      if (n >= 6) { m.giant = true; o.size = 1.8; this.emit(o, 'giant'); }
    }
    if (o.state === 'telotroch' || m.seekHome) {
      m.homeT = (m.homeT || 0) + dt;
      if (m.homeT > 600 && this.rng() < 0.01) { m.seekHome = false; m.telo = false; if (o.state === 'telotroch') o.state = 'swim'; } // gives up: free-swimming
    }
    if (id === 'paramecium_caudatum' || id === 'paramecium_bursaria') {
      if (m.tric < 1) m.tric = Math.min(1, m.tric + ldt / (3 * 3600));
      if (m.vac) for (var i = m.vac.length - 1; i >= 0; i--) {
        var v = m.vac[i]; v.age += ldt;
        if (v.age > 240 && !v.said) { v.said = true; this.emit(o, 'vacuole'); }
        if (v.age > 25 * 60) m.vac.splice(i, 1);
      }
    }
  };
  Sim.prototype.jump = function (o) {
    o.state = 'jump'; o.timer = 0.08; o.h = this.rng() * TAU; this.emit(o, 'jump');
  };
  // Lacrymaria neck cycle: extend over seconds, snap back fast; whole cycle < 30 s (Flaum & Prakash 2024).
  Sim.prototype.updateNeck = function (o, dt) {
    var m = o.mem;
    m.nT -= dt;
    if (m.nState === 'rest' && m.nT <= 0) { m.nState = 'ext'; m.nGoal = 0.35 + this.rng() * 0.65; m.neckA = (this.rng() - 0.5) * 1.6; }
    else if (m.nState === 'ext') {
      m.neck += dt / 9; m.neckA += Math.sin(this.t * 1.7 + o.phase) * dt * 0.6;
      if (m.neck >= m.nGoal) { if (m.nGoal > 0.92) this.emit(o, 'neck'); m.nState = 'ret'; }
    } else if (m.nState === 'ret') {
      m.neck -= dt / 1.5;
      if (m.neck <= 0) { m.neck = 0; m.nState = 'rest'; m.nT = 2 + this.rng() * 8; }
    }
  };
  Sim.prototype.neckTip = function (o) {
    var L = o.sp.b.neck * o.mem.neck, a = o.h + (o.mem.neckA || 0) * Math.min(1, o.mem.neck * 3);
    var hx = o.x + Math.cos(o.h) * o.sp.len * 0.5, hy = o.y + Math.sin(o.h) * o.sp.len * 0.5;
    return { x: hx + Math.cos(a) * L, y: hy + Math.sin(a) * L };
  };

  /* Amoeba conditioning (De la Fuente et al. 2019):
   *  - field alone: ~all go to the cathode;
   *  - field + nFMLP peptide placed at the anode for 30 min: 53% follow the peptide (induced);
   *  - afterwards, field alone: 82% of induced cells go to the anode for 44 ± 22 min, then revert. */
  Sim.prototype.conditioning = function (o, ldt) {
    var env = this.env, m = o.mem, el = env.electrodes;
    var fieldOn = el.on && el.V >= 2;
    var anodeX = el.polarity > 0 ? 0 : W, y = o.y - 80;
    var pepAnode = env.get('pep', anodeX === 0 ? Math.max(0, o.x - 1200) : Math.min(W - 1, o.x + 1200), y);
    var pepCath = env.get('pep', anodeX === 0 ? Math.min(W - 1, o.x + 1200) : Math.max(0, o.x - 1200), y);
    var pairing = fieldOn && pepAnode > 0.05 && pepAnode > pepCath * 1.3;
    if (pairing) {
      if (!m.pairing) { m.pairing = true; m.induce = this.rng() < 0.53; m.pairT = 0; }
      m.pairT += ldt;
      if (m.pairT >= 1800 && m.induce && !m.induced) { m.induced = true; m.inducedAt = this.life; }
    } else if (m.pairing) { m.pairing = false; }
    var pepNow = env.get('pep', o.x, y);
    if (m.induced && fieldOn && !pairing && pepNow < 0.05 && !m.tested) {
      m.tested = true;
      if (this.rng() < 0.82) {
        var dur = clamp(44 + 22 * this.gauss(), 10, 110) * 60;
        m.cond = { until: this.life + dur, dur: dur };
        o.mem.choose = 0;
      }
    }
    if (m.induced && !m.tested && this.life - m.inducedAt > 3 * 3600) { m.induced = false; } // unused memory fades (assumption)
    if (m.cond && this.life > m.cond.until) { m.cond = null; o.mem.choose = 0; }
  };

  /* ---------------- interactions: predation, scavenging, contacts ---------------- */
  Sim.prototype.interactions = function (o, dt, ldt, mf) {
    var sp = o.sp, L = sp.life, id = sp.id, self = this;
    if (o.state === 'eating' && sp.b.mode !== 'float') return;
    // Halteria: jump away from nearby predators (Gilbert 1994)
    if (id === 'halteria_grandinella' && o.state === 'swim' && this.rng() < 0.3) {
      var threat = false;
      this.near(o.x, o.y, 120, function (q) {
        if (q.alive && q.sp.life.prey && q.sp.life.prey.indexOf(id) >= 0) {
          var a = q.axis(); var d = segDist(o.x, o.y, a.tx, a.ty, a.hx, a.hy);
          if (d < q.sp.wid * 0.5 + 50) { threat = true; return false; }
        }
      });
      if (threat && this.rng() < 0.8) this.jump(o);
    }
    if (L.scavenger) this.scavenge(o, dt);
    if (L.cannibal && o.mem.giant) this.hunt(o, dt, ldt, mf, ['colpoda_cucullus', 'halteria_grandinella', 'blepharisma_americanum', 'paramecium_caudatum']);
    if (L.prey) this.hunt(o, dt, ldt, mf, L.prey);
    // indicator yeast particles: Paramecium makes food vacuoles that acidify (Fok et al. 1982)
    if ((id === 'paramecium_caudatum' || id === 'paramecium_bursaria') && this.env.particles.length) {
      var ax = o.axis(), parts = this.env.particles;
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        if (p.type === 'yeast' && Math.abs(p.x - o.x) < 140 && Math.abs(p.y - o.y) < 140 && segDist(p.x, p.y, ax.tx, ax.ty, ax.hx, ax.hy) < o.sp.wid * 0.6) {
          parts.splice(i, 1); (o.mem.vac || (o.mem.vac = [])).push({ age: 0, said: false, off: this.rng() });
          o.energy += 0.02;
        }
      }
    }
  };

  Sim.prototype.mouth = function (o) {
    if (o.sp.id === 'lacrymaria_olor') return this.neckTip(o);
    var a = o.axis();
    return { x: a.hx, y: a.hy };
  };

  Sim.prototype.hunt = function (o, dt, ldt, mf, preyList) {
    var sp = o.sp, L = sp.life, self = this, id = sp.id;
    var mode = sp.b.mode, reach, mx, my;
    var mouth = this.mouth(o); mx = mouth.x; my = mouth.y;
    if (id === 'actinosphaerium_eichhornii') { mx = o.x; my = o.y; reach = sp.len * 0.5 * o.size + sp.b.axo * o.mem.axo; }
    else if (mode === 'crawl') { mx = o.x; my = o.y; reach = sp.len * 0.5 * o.size; }
    else if (id === 'dileptus_margaritifer') reach = 40;
    else if (id === 'stentor_coeruleus') reach = 70;
    else reach = 18;
    if (o.mem.giant) reach = 30;
    if (o.mem.cooldown > 0) { o.mem.cooldown -= dt; }
    var caught = null;
    if (o.mem.sated > 0) return;
    if (!(o.mem.cooldown > 0) && o.state !== 'eating' && o.state !== 'cyst') {
      this.near(mx, my, reach + 400, function (q) {
        if (!q.alive || q === o || preyList.indexOf(q.sp.id) < 0 || q.state === 'cyst' || q.state === 'repcyst') return;
        if (q.mem.giant) return;
        var a = q.axis();
        var d = segDist(mx, my, a.tx, a.ty, a.hx, a.hy);
        if (d < reach + q.sp.wid * 0.5 * q.size) { caught = q; return false; }
      });
    }
    if (caught) {
      // Halteria often escapes sticky axopods by jumping
      if (caught.sp.id === 'halteria_grandinella' && this.rng() < 0.6) { this.jump(caught); o.mem.cooldown = 1; return; }
      if (id === 'dileptus_margaritifer') {
        this.emit(o, 'strike');
        if (caught.mem.tric !== undefined && caught.mem.tric > 0.5) { // trichocyst defense (Harumoto & Miyake 1991)
          caught.mem.tric = 0; this.emit(caught, 'trichocyst');
          if (this.rng() < 0.9) { caught.mem.dash = 1.2; caught.h = Math.atan2(caught.y - o.y, caught.x - o.x); o.mem.cooldown = 3; return; }
        }
      }
      if (this.rng() < (L.capture || 0.6)) { this.eat(o, caught); }
      else o.mem.cooldown = 1.5;
      return;
    }
    // Time-lapse: add the encounters that real swimming would have produced during skipped time.
    var extra = ldt - dt * mf;
    if (extra > 1 && o.state !== 'eating' && o.state !== 'cyst') {
      var R = 1000, n = 0, cand = [], vp = (sp.b.speed || 1) / this.env.visc;
      this.near(o.x, o.y, R, function (q) {
        if (q.alive && q !== o && preyList.indexOf(q.sp.id) >= 0 && q.state !== 'cyst' && q.state !== 'repcyst' && !q.mem.giant) {
          var dx = q.x - o.x, dy = q.y - o.y; if (dx * dx + dy * dy < R * R) { n++; cand.push(q); }
        }
      });
      if (n) {
        var vq = 0; for (var c = 0; c < cand.length; c++) vq += (cand[c].sp.b.speed || 0); vq = vq / n / this.env.visc;
        var contactR = reach + cand[0].sp.wid * 0.5 + (id === 'actinosphaerium_eichhornii' ? 0 : 20);
        var rate = n / (Math.PI * R * R) * 2 * contactR * (vp + vq) * (L.capture || 0.6);
        if (cand[0].sp.id === 'halteria_grandinella') rate *= 0.4;
        if (id === 'dileptus_margaritifer' && cand[0].mem.tric !== undefined) rate *= 0.15;
        if (this.rng() < 1 - Math.exp(-rate * extra)) this.eat(o, cand[(this.rng() * n) | 0], true);
      }
    }
  };

  Sim.prototype.eat = function (o, q, quiet) {
    var L = o.sp.life, id = o.sp.id;
    var vq = (q.sp.len * q.sp.wid * q.sp.wid) * q.size * q.size * q.size, vo = (o.sp.len * o.sp.wid * o.sp.wid) * o.size * o.size * o.size;
    var gain = (L.preyGain || 0.3) * Math.min(2, Math.max(0.3, Math.sqrt(vq / vo) * 1.2));
    if (o.mem.giant) gain = 0.4;
    q.alive = false; q.dead = false; q.state = 'eaten';
    for (var l = 0; l < this.listeners.length; l++) this.listeners[l]({ type: 'eaten', org: q.id, species: q.sp.id, by: o.sp.id, t: this.t, life: this.life }, q);
    o.energy += gain;
    o.state = 'eating'; o.timer = L.handle || 60; o.mem.sated = (L.sated !== undefined ? L.sated : 1) * 3600;
    o.mem.meal = { color: q.sp.color, len: q.sp.len * q.size, wid: q.sp.wid * q.size, sp: q.sp.id };
    if (!quiet || this.rng() < 0.3) {
      var ev = { didinium_nasutum: 'capture', lacrymaria_olor: 'capture', dileptus_margaritifer: 'capture', peranema_trichophorum: 'capture', amoeba_proteus: 'engulf', pelomyxa_palustris: 'engulf', actinosphaerium_eichhornii: 'catch' }[id];
      if (ev) this.emit(o, ev);
    }
  };

  // Coleps: drawn to injured/dead cells (simplified), attacks with toxicysts (Buonanno et al. 2014)
  Sim.prototype.scavenge = function (o, dt) {
    var self = this, m = this.mouth(o), hit = null;
    this.near(m.x, m.y, 200, function (q) {
      if (q === o) return;
      var weak = q.dead || (q.alive && (q.energy < 0.12 || q.health < 0.35) && q.sp.len < 400);
      if (!weak) return;
      var a = q.axis();
      if (segDist(m.x, m.y, a.tx, a.ty, a.hx, a.hy) < q.sp.wid * 0.5 + 15) { hit = q; return false; }
    });
    if (!hit) return;
    if (this.rng() < 0.3) this.emit(o, 'swarm');
    if (this.rng() < dt * 0.5) this.emit(o, 'attack');
    if (hit.dead) { hit.mem.carcass -= dt * 0.01; o.energy += dt * 0.004; }
    else { hit.health -= dt * 0.02; o.energy += dt * 0.002; if (hit.health <= 0) this.die(hit, 'attacked by Coleps'); }
  };

  /* ====================================================================
   * Tools: what the student can do to the tank
   * ==================================================================== */
  Sim.prototype.pick = function (x, y, rad) {
    var best = null, bd = rad || 60;
    for (var i = 0; i < this.orgs.length; i++) {
      var o = this.orgs[i]; if (!o.alive && !o.dead) continue;
      var a = o.axis();
      var w = o.sp.draw === 'volvox' || o.sp.draw === 'actinosphaerium' ? o.sp.len * 0.5 * o.size : o.sp.wid * 0.5 * o.size;
      var d = segDist(x, y, a.tx, a.ty, a.hx, a.hy) - w;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  };

  // Poke with a fine needle (Naitoh & Eckert 1969 used a glass microprobe).
  Sim.prototype.poke = function (x, y, strong) {
    this.rebuildGrid();
    var o = this.pick(x, y, 40); if (!o || !o.alive) return null;
    var a = o.axis(), along = (x - (a.tx + a.hx) / 2) * a.dx + (y - (a.ty + a.hy) / 2) * a.dy;
    this.mech(o, along >= 0 ? 'front' : 'back', strong ? 1 : 0.5);
    return o;
  };
  Sim.prototype.tap = function (strong) {
    this.rebuildGrid();
    var s = strong ? 1 : 0.5;
    this.tapN = (this.tapN || 0) + 1;
    this.tapLog.push({ n: this.tapN, t: this.t, strong: !!strong, results: [] });
    if (this.tapLog.length > 400) this.tapLog.shift();
    for (var i = 0; i < this.orgs.length; i++) { var o = this.orgs[i]; if (o.alive) this.mech(o, 'tap', s); }
  };
  Sim.prototype.mech = function (o, where, s) {
    var kind = o.sp.b.mech, r = this.rng;
    if (o.state === 'cyst' || o.state === 'repcyst' || o.state === 'eating' && kind !== 'stentor') return;
    if (kind === 'paramecium' || kind === 'avoid') {
      if (where === 'tap') { if (r() < 0.25 * s && o.state === 'swim') this.startAR(o, 0.4, 'touch'); return; }
      if (where === 'front') { if (o.state !== 'swim') o.state = 'swim'; this.startAR(o, 0.6 + 0.4 * s, 'touch'); }
      else if (kind === 'paramecium') { o.mem.dash = 0.8; this.emit(o, 'escape'); }
      else this.startAR(o, 0.4, 'touch');
      if (kind === 'paramecium' && s >= 1 && o.mem.tric > 0.5 && r() < 0.5) { o.mem.tric = 0; this.emit(o, 'trichocyst'); }
    } else if (kind === 'stentor') {
      if (!o.att) { if (where !== 'tap' || r() < 0.3) this.startAR(o, 0.5, 'touch'); return; }
      this.stentorStim(o, where, s);
    } else if (kind === 'roeseli') {
      if (!o.att) { this.startAR(o, 0.5, 'touch'); return; }
      if (where === 'tap' && r() > 0.6 * s) return;
      this.contractSessile(o);
    } else if (kind === 'vorticella') {
      if (!o.att) { if (where !== 'tap') this.startAR(o, 0.5, 'touch'); return; }
      if (where !== 'tap' || r() < 0.85 * s + 0.1) this.contractSessile(o);
    } else if (kind === 'spiro') {
      if (where === 'tap' && r() > 0.5 * s) return;
      this.spiroContract(o, false);
    } else if (kind === 'jump') {
      if (where !== 'tap' || r() < 0.7) this.jump(o);
    } else if (kind === 'jerk') {
      if (where === 'tap' && r() > 0.4) return;
      o.mem.back = 0.35; o.dir = -o.dir; this.emit(o, 'jerk');
    } else if (kind === 'amoeba') {
      if (where === 'tap') return;
      o.dir = -o.dir; o.mem.pause = 30; o.mem.choose = 60; this.emit(o, 'pseudopod');
    } else if (kind === 'arcella') {
      if (where === 'tap' && r() > 0.15 * s) return;
      if (s >= 1 || where === 'tap') this.flipArcella(o);
    }
  };
  Sim.prototype.flipArcella = function (o) {
    if (o.mem.arc && o.mem.arc !== 'ok') return;
    o.mem.arc = 'flipped'; o.mem.arcT = 0; o.mem.gas = 0; o.mem.gasSaid = false; this.emit(o, 'flip');
  };

  /* Stentor habituation, after Rajan et al. (2023): each cell is in one of two
   * states. Responsive cells usually contract; habituated cells rarely do. With
   * each stimulus a responsive cell may switch to habituated, faster for weak and
   * closely spaced stimuli; cells drift back to responsive during rest. Cells differ. */
  Sim.prototype.stentorStim = function (o, where, s) {
    var H = o.mem.hab, now = this.t, isi = now - H.last; H.last = now;
    if (H.st === 'H' && this.rng() < 1 - Math.exp(-isi / 900)) H.st = 'R';
    var strong = s >= 1;
    var p = H.st === 'R' ? (strong ? 0.95 : 0.8) : (strong ? 0.6 : 0.05); // a strong stimulus still gets through to habituated cells (simplified)
    if (where !== 'tap') p = Math.max(p, 0.9);
    var did = this.rng() < p;
    if (did) this.contractSessile(o); else this.emit(o, 'habituate');
    if (where === 'tap' && this.tapLog.length) this.tapLog[this.tapLog.length - 1].results.push({ id: o.id, contracted: did, state: H.st });
    if (H.st === 'R' && where === 'tap') {
      var pSwitch = (strong ? 0.04 : 0.14) * H.k * clamp(60 / Math.max(1, isi), 0.5, 3);
      if (this.rng() < pSwitch) H.st = 'H';
    }
  };

  /* Spirostomum contraction and hydrodynamic trigger waves (Mathijssen et al. 2019).
   * A neighbor is triggered if it is within its sensitivity radius; waves travel
   * ~0.25 m/s (essentially instant on screen); ripples are drawn slowed down. */
  Sim.prototype.spiroContract = function (o, triggered) {
    if (o.mem.refr > 0 || !o.alive) return;
    o.mem.refr = 5; o.contract = 0.45; o.mem.trig = triggered;
    this.emit(o, triggered ? 'trigger' : 'contract');
    this.ripples.push({ x: o.x, y: o.y, t: this.t });
    var self = this, Rc = 950;
    this.near(o.x, o.y, Rc * 1.6, function (q) {
      if (q === o || !q.alive || q.sp !== o.sp || q.mem.refr > 0) return;
      var dx = q.x - o.x, dy = q.y - o.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < Rc * q.sens) self.scheduled.push({ at: self.t + d / 250000, o: q, fn: function (z) { self.spiroContract(z, true); } });
    });
  };

  /* Stentor roeseli avoidance hierarchy (Dexter et al. 2019): repeated irritant
   * puffs escalate bend → ciliary reversal → contraction → (coin toss) detach. */
  Sim.prototype.irritate = function (x, y) {
    this.rebuildGrid();
    var hits = [], self = this;
    for (var i = 0; i < this.orgs.length; i++) {
      var o = this.orgs[i]; if (!o.alive) continue;
      var a = o.axis(); if (segDist(x, y, a.tx, a.ty, a.hx, a.hy) > 220) continue;
      hits.push(o);
      if (o.sp.id === 'stentor_roeseli' && o.att) this.hierarchy(o);
      else if (o.sp.b.mech === 'paramecium' || o.sp.b.mech === 'avoid') this.startAR(o, 0.6, 'chem');
      else if (o.att) this.contractSessile(o);
    }
    return hits;
  };
  Sim.prototype.hierarchy = function (o) {
    var m = o.mem, r = this.rng(), now = this.t;
    if (m.hierLast !== undefined && now - m.hierLast > 60) m.hier = 0;
    m.hierLast = now;
    var lvl = m.hier || 0, act;
    if (lvl === 0) act = r < 0.7 ? 'bend' : r < 0.85 ? 'ciliarev' : 'contract';
    else if (lvl === 1) act = r < 0.65 ? 'ciliarev' : r < 0.85 ? 'bend' : 'contract';
    else if (lvl === 2) act = r < 0.7 ? 'contract' : 'ciliarev';
    else act = r < 0.5 ? 'detach' : 'contract'; // a fair coin
    var newLvl = { bend: 1, ciliarev: 2, contract: 3, detach: 4 }[act];
    m.hier = Math.max(lvl, newLvl);
    (m.hierSeq || (m.hierSeq = [])).push(act);
    if (act === 'bend') { m.bend = 2; m.bendDir = this.rng() < 0.5 ? -1 : 1; this.emit(o, 'bend'); }
    else if (act === 'ciliarev') { m.cilRev = 2.5; this.emit(o, 'ciliarev'); }
    else if (act === 'contract') { o.ext = 0.3; this.emit(o, 'contract'); }
    else { this.detach(o, 'detach'); }
    return act;
  };

  // Cut a Stentor in two; pieces with macronucleus regenerate (~8 h for a new oral apparatus).
  Sim.prototype.cut = function (x, y) {
    var o = this.pick(x, y, 40);
    if (!o || !o.alive || o.sp.id !== 'stentor_coeruleus') return null;
    if (o.size < 0.25) { this.die(o, 'piece too small to regenerate'); return o; }
    var a = o.axis(); var cx = (a.tx + a.hx) / 2, cy = (a.ty + a.hy) / 2;
    if (o.att) this.detach(o, 'contract');
    o.size *= 0.62; o.mem.regen = 8 * 3600; o.energy = Math.max(0.4, o.energy * 0.6);
    o.x = cx; o.y = cy;
    var piece = new Org(this, o.sp, cx + 80, cy + 60, { energy: o.energy, size: o.size, free: true, h: o.h + 1.5 });
    piece.mem.regen = 8 * 3600; piece.name = o.name ? o.name + ' (piece)' : null;
    this.born.push(piece);
    return o;
  };

  Sim.prototype.stir = function () {
    for (var i = 0; i < this.orgs.length; i++) {
      var o = this.orgs[i]; if (!o.alive) continue;
      o.h = this.rng() * TAU; o.qMem = null;
      if (o.sp.id === 'arcella_vulgaris' && this.rng() < 0.6) this.flipArcella(o);
      if (o.att && this.rng() < 0.15) this.detach(o, o.sp.id === 'stentor_roeseli' ? 'detach' : 'contract');
      else if (o.att) this.contractSessile(o, true);
      if (o.sp.b.mode === 'walk' && o.surf && this.rng() < 0.5) { o.surf = null; o.state = 'swim'; o.y -= 100; }
    }
    var f = this.env.f;
    for (var n in f) { if (n === 'o2') continue; var arr = f[n], m = this.env.mean(n); for (var k = 0; k < N; k++) arr[k] += (m - arr[k]) * 0.35; }
  };

  Sim.prototype.addYeast = function (x, y, n) {
    for (var i = 0; i < (n || 30); i++) this.env.particles.push({ type: 'yeast', x: x + (this.rng() - 0.5) * 500, y: y + (this.rng() - 0.5) * 400, age: 0 });
  };
  Sim.prototype.addGrains = function (x, color) {
    this.env.grains.push({ x: x, w: 900, color: color });
  };

  /* ---------------- measurement helpers for missions ---------------- */
  Sim.prototype.fractionIn = function (id, test) {
    var n = 0, k = 0;
    for (var i = 0; i < this.orgs.length; i++) {
      var o = this.orgs[i]; if (!o.alive || o.sp.id !== id) continue;
      n++; var c = o.att ? o.center() : o; if (test(c.x, c.y, o)) k++;
    }
    return n ? k / n : 0;
  };
  Sim.prototype.countIn = function (id, test) {
    var k = 0;
    for (var i = 0; i < this.orgs.length; i++) {
      var o = this.orgs[i]; if (!o.alive || o.sp.id !== id) continue;
      var c = o.att ? o.center() : o; if (test(c.x, c.y, o)) k++;
    }
    return k;
  };
  Sim.prototype.meanY = function (id) {
    var s = 0, n = 0; for (var i = 0; i < this.orgs.length; i++) { var o = this.orgs[i]; if (o.alive && o.sp.id === id) { s += o.y; n++; } }
    return n ? s / n : null;
  };

  /* ---------------- save / load ---------------- */
  function packField(f) {
    var out = new Array(f.length);
    for (var i = 0; i < f.length; i++) out[i] = Math.round(f[i] * 1000) / 1000;
    return out;
  }
  Sim.prototype.toJSON = function () {
    var env = this.env, fields = {};
    for (var i = 0; i < FIELDS.length; i++) fields[FIELDS[i]] = packField(env.f[FIELDS[i]]);
    return {
      v: 1, seed: this.seed, habitat: this.habitat, t: this.t, life: this.life, startHour: this.startHour, nextId: this.nextId,
      env: { room: env.room, tgrad: env.tgrad, overhead: env.overhead, side: env.side, spot: env.spot, shade: env.shade, heaters: env.heaters,
        sealed: env.sealed, pump: env.pump, visc: env.visc, electrodes: env.electrodes, sed: Array.prototype.slice.call(env.sed),
        segs: env.segs.map(function (s) { return [s.x1, s.y1, s.x2, s.y2, s.r]; }),
        plants: env.plants.map(function (p) { return { kind: p.kind, pts: p.pts, leaves: p.leaves, r: p.r, seed: p.seed }; }),
        grains: env.grains, fields: fields },
      orgs: this.orgs.filter(function (o) { return o.alive; }).map(function (o) {
        return { sp: o.sp.id, id: o.id, x: o.x, y: o.y, h: o.h, st: o.state, tm: o.timer, e: o.energy, hp: o.health, sz: o.size,
          sd: o.sinceDiv, age: o.age, tp: o.tPref, nm: o.name, gen: o.gen, dir: o.dir, surf: o.surf, att: o.att, ext: o.ext, lean: o.lean,
          sens: o.sens, td: o.turnDir, ta: o.turnAmt, ct: o.contract, et: o.extTarget, mem: JSON.parse(JSON.stringify(o.mem, function (k, v) { return k === 'meal' ? undefined : v; })), pet: o.pet || false };
      }),
      history: this.history.slice(-600)
    };
  };
  Sim.fromJSON = function (d) {
    var sim = new Sim({ seed: d.seed, habitat: d.habitat, startHour: d.startHour });
    var env = sim.env, e = d.env;
    sim.t = d.t; sim.life = d.life; sim.nextId = d.nextId;
    env.room = e.room; env.tgrad = e.tgrad || null; env.overhead = e.overhead; env.side = e.side; env.spot = e.spot; env.shade = e.shade; env.heaters = e.heaters || [];
    env.sealed = e.sealed; env.pump = e.pump; env.visc = e.visc; env.electrodes = e.electrodes; env.grains = e.grains || [];
    env.sed = new Float32Array(e.sed);
    env.plants = e.plants; env.segs = [];
    e.plants.forEach(function (p) {
      for (var s = 0; s < p.pts.length - 1; s++) env.segs.push({ x1: p.pts[s].x, y1: p.pts[s].y, x2: p.pts[s + 1].x, y2: p.pts[s + 1].y, r: p.r, plant: p, green: p.kind !== 'hay' && p.kind !== 'leaf' });
    });
    for (var n in e.fields) if (env.f[n]) env.f[n].set(e.fields[n]);
    env.computeMasks(); env.computeLight();
    sim.orgs = [];
    d.orgs.forEach(function (r) {
      if (!isFinite(r.x) || !isFinite(r.y) || r.x === null || r.y === null) return; // skip a corrupted record rather than spread NaN
      if (!isFinite(r.h) || r.h === null) r.h = 0;
      var sp = DZ.SPECIES_BY_ID[r.sp]; if (!sp) return;
      var o = new Org(sim, sp, r.x, r.y, { free: true, h: r.h, energy: r.e, size: r.sz, name: r.nm, gen: r.gen });
      o.id = r.id; o.state = r.st === 'eating' ? (r.att ? 'attached' : 'swim') : r.st; o.timer = r.tm; o.health = r.hp; o.sinceDiv = r.sd; o.age = r.age || 0;
      o.tPref = r.tp; o.dir = r.dir; o.surf = r.surf; o.att = r.att; o.ext = r.ext; o.lean = r.lean; o.sens = r.sens; o.mem = r.mem || {}; o.pet = r.pet;
      if (o.att) o.extTarget = 1;
      if (r.td) o.turnDir = r.td; if (r.ta) o.turnAmt = r.ta; if (r.ct) o.contract = r.ct; if (r.et) o.extTarget = r.et;
      sim.orgs.push(o);
    });
    sim.history = d.history || [];
    sim.rebuildGrid();
    return sim;
  };
})(typeof window !== 'undefined' ? window : globalThis);
