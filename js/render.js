/* Drop Zoo — canvas renderer. Draws the tank as seen through a microscope.
 * All organism drawings are procedural, in micrometers, so they scale with zoom.
 * Level of detail: cilia, organelles and textures appear only when zoomed in.
 */
(function (G) {
  'use strict';
  var DZ = G.DZ = G.DZ || {};
  var TAU = Math.PI * 2, W = DZ.TANK.W, H = DZ.TANK.H, CELL = DZ.TANK.CELL, NX = DZ.TANK.NX, NY = DZ.TANK.NY;
  var clamp = DZ.util.clamp;

  function hexToRgb(h) { h = h.replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function rgba(hex, a) { var c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function shade(hex, f) { // f < 0 darker, f > 0 lighter
    var c = hexToRgb(hex);
    for (var i = 0; i < 3; i++) c[i] = Math.round(f < 0 ? c[i] * (1 + f) : c[i] + (255 - c[i]) * f);
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }
  function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

  /* ------------------------------------------------------------------ */
  function Renderer(canvas, sim, opts) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.sim = sim;
    this.opts = opts || {};
    this.mode = 'bright';        // 'bright' | 'dark'
    this.overlay = null;         // field name or 'temp' | 'light'
    this.easy = true;            // enlarge tiny organisms so they can be seen at low power
    this.showSparkles = true;
    this.labels = true;
    this.cam = { x: W / 2, y: H / 2, zoom: 1 };
    this.selected = null; this.hover = null;
    this.ruler = null;           // {x1,y1,x2,y2} in µm
    this.ovCanvas = null;
    this.speckle = null;
    this.dpr = 1;
    this.resize();
  }
  DZ.Renderer = Renderer;

  Renderer.prototype.setSim = function (sim) { this.sim = sim; this.speckle = null; };

  Renderer.prototype.resize = function () {
    var c = this.canvas, dpr = (G.devicePixelRatio || 1);
    var r = c.getBoundingClientRect ? c.getBoundingClientRect() : { width: c.width, height: c.height };
    this.dpr = dpr; this.cw = Math.max(200, r.width); this.ch = Math.max(150, r.height);
    c.width = Math.round(this.cw * dpr); c.height = Math.round(this.ch * dpr);
    this.base = Math.min(this.cw / (W * 1.02), this.ch / (H * 1.04));
  };
  Renderer.prototype.scale = function () { return this.base * this.cam.zoom; };
  Renderer.prototype.toScreen = function (x, y) { var s = this.scale(); return { x: (x - this.cam.x) * s + this.cw / 2, y: (y - this.cam.y) * s + this.ch / 2 }; };
  Renderer.prototype.toWorld = function (sx, sy) { var s = this.scale(); return { x: (sx - this.cw / 2) / s + this.cam.x, y: (sy - this.ch / 2) / s + this.cam.y }; };
  Renderer.prototype.clampCam = function () {
    var s = this.scale(), hw = this.cw / 2 / s, hh = this.ch / 2 / s;
    this.cam.zoom = clamp(this.cam.zoom, 1, 60);
    this.cam.x = hw * 2 >= W ? W / 2 : clamp(this.cam.x, hw, W - hw);
    this.cam.y = hh * 2 >= H ? H / 2 : clamp(this.cam.y, hh, H - hh);
  };
  Renderer.prototype.zoomAt = function (sx, sy, factor) {
    var before = this.toWorld(sx, sy);
    this.cam.zoom = clamp(this.cam.zoom * factor, 1, 60);
    var after = this.toWorld(sx, sy);
    this.cam.x += before.x - after.x; this.cam.y += before.y - after.y;
    this.clampCam();
  };
  Renderer.prototype.magnification = function () {
    // A 8 mm wide field of view is about what a 20x microscope view shows; scale from there.
    return Math.round(20 * this.cam.zoom);
  };

  /* --------------------------- main draw --------------------------- */
  Renderer.prototype.draw = function () {
    var ctx = this.ctx, sim = this.sim, env = sim.env, s = this.scale(), dark = this.mode === 'dark';
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = dark ? '#05070a' : '#1b2128';
    ctx.fillRect(0, 0, this.cw, this.ch);
    ctx.save();
    ctx.translate(this.cw / 2, this.ch / 2); ctx.scale(s, s); ctx.translate(-this.cam.x, -this.cam.y);
    this.view = this.viewRect();
    this.drawWater(ctx, env, dark);
    if (this.overlay) this.drawOverlay(ctx, env);
    this.drawLights(ctx, env, dark);
    this.drawBacteria(ctx, env, dark);
    this.drawPlants(ctx, env, dark);
    this.drawSediment(ctx, env, dark);
    this.drawParticles(ctx, env, dark);
    this.drawEquipment(ctx, env, dark);
    this.drawOrganisms(ctx, sim, dark);
    this.drawRipples(ctx, sim);
    if (this.ruler) this.drawRuler(ctx);
    ctx.restore();
    this.drawVignette(ctx, dark);
    this.drawScaleBar(ctx, dark);
    if (this.overlay) this.drawLegend(ctx);
  };

  Renderer.prototype.viewRect = function () {
    var a = this.toWorld(0, 0), b = this.toWorld(this.cw, this.ch);
    return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
  };
  Renderer.prototype.visible = function (x, y, r) {
    var v = this.view; return x + r > v.x0 && x - r < v.x1 && y + r > v.y0 && y - r < v.y1;
  };

  Renderer.prototype.drawWater = function (ctx, env, dark) {
    var hab = env.hab, g = ctx.createLinearGradient(0, 0, 0, H);
    if (dark) { g.addColorStop(0, '#0b1318'); g.addColorStop(1, '#06090b'); }
    else { g.addColorStop(0, shade(hab.tint, 0.55)); g.addColorStop(1, shade(hab.tint, -0.05)); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // night dims the field (the student's microscope lamp stays on, but less)
    if (env.overhead.cycle) {
      var d = env.dayFactor();
      if (d < 1) { ctx.fillStyle = 'rgba(10,15,40,' + (0.35 * (1 - d)) + ')'; ctx.fillRect(0, 0, W, H); }
    }
    // water surface
    ctx.strokeStyle = dark ? 'rgba(160,200,220,0.35)' : 'rgba(90,130,150,0.45)'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(W, 7); ctx.stroke();
    if (env.sealed) { ctx.fillStyle = dark ? 'rgba(200,230,255,0.18)' : 'rgba(170,200,220,0.5)'; ctx.fillRect(0, -40, W, 40); }
  };

  /* Heat-map overlay of one environment field. */
  var OV = {
    o2: { label: 'Oxygen (% of air)', max: 100, c0: [255, 120, 80], c1: [70, 140, 255] },
    temp: { label: 'Temperature (°C)', min: 0, max: 40, c0: [60, 120, 255], c1: [255, 70, 40] },
    light: { label: 'Light', max: 1.5, c0: [0, 0, 0], c1: [255, 235, 120] },
    bact: { label: 'Bacteria (food)', max: 2, c0: [255, 255, 255], c1: [150, 100, 40] },
    algae: { label: 'Algae (food)', max: 1.5, c0: [255, 255, 255], c1: [40, 160, 60] },
    nutr: { label: 'Dissolved nutrients', max: 1.5, c0: [255, 255, 255], c1: [190, 150, 40] },
    salt: { label: 'Salt', max: 2, c0: [255, 255, 255], c1: [120, 120, 140] },
    acid: { label: 'Weak acid', max: 1, c0: [255, 255, 255], c1: [255, 140, 0] },
    kcl: { label: 'Potassium chloride', max: 1, c0: [255, 255, 255], c1: [150, 60, 200] },
    pep: { label: 'Peptide (amoeba attractant)', max: 1, c0: [255, 255, 255], c1: [220, 40, 120] },
    lemb: { label: 'Predator scent (Lembadion)', max: 1, c0: [255, 255, 255], c1: [200, 60, 60] },
    virus: { label: 'Chloroviruses', max: 1, c0: [255, 255, 255], c1: [230, 60, 160] },
    injury: { label: 'Injury cue', max: 1, c0: [255, 255, 255], c1: [200, 0, 0] }
  };
  DZ.OVERLAYS = OV;
  Renderer.prototype.fieldValue = function (name, k, x, y) {
    var env = this.sim.env;
    if (name === 'temp') return env.tempAt(x, y);
    if (name === 'light') return Math.max(env.Lr[k], env.Lg[k], env.Lb[k]);
    return env.f[name][k];
  };
  Renderer.prototype.drawOverlay = function (ctx, env) {
    var name = this.overlay, spec = OV[name]; if (!spec) return;
    if (!this.ovCanvas) { this.ovCanvas = document.createElement('canvas'); this.ovCanvas.width = NX; this.ovCanvas.height = NY; this.ovCtx = this.ovCanvas.getContext('2d'); this.ovImg = this.ovCtx.createImageData(NX, NY); }
    var d = this.ovImg.data, min = spec.min || 0, max = spec.max;
    for (var j = 0; j < NY; j++) for (var i = 0; i < NX; i++) {
      var k = j * NX + i, v = this.fieldValue(name, k, (i + 0.5) * CELL, (j + 0.5) * CELL);
      var t = clamp((v - min) / (max - min), 0, 1), p = k * 4;
      d[p] = spec.c0[0] + (spec.c1[0] - spec.c0[0]) * t; d[p + 1] = spec.c0[1] + (spec.c1[1] - spec.c0[1]) * t; d[p + 2] = spec.c0[2] + (spec.c1[2] - spec.c0[2]) * t;
      d[p + 3] = name === 'light' ? 120 * t : name === 'o2' || name === 'temp' ? 120 : 150 * t;
    }
    this.ovCtx.putImageData(this.ovImg, 0, 0);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(this.ovCanvas, 0, 0, W, H); ctx.restore();
  };
  Renderer.prototype.drawLegend = function (ctx) {
    var spec = OV[this.overlay]; if (!spec) return;
    var x = 14, y = this.ch - 64, w = 180;
    ctx.fillStyle = 'rgba(15,20,26,0.8)'; roundRect(ctx, x - 6, y - 22, w + 12, 50, 8); ctx.fill();
    var g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgb(' + spec.c0.join(',') + ')'); g.addColorStop(1, 'rgb(' + spec.c1.join(',') + ')');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = '#e8eef2'; ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(spec.label, x, y - 7);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(String(spec.min || 0), x, y + 23); ctx.textAlign = 'right'; ctx.fillText(String(spec.max) + '+', x + w, y + 23);
  };

  Renderer.prototype.drawLights = function (ctx, env, dark) {
    var col = { white: '255,250,220', blue: '110,150,255', green: '110,230,120', red: '255,90,80' };
    var g;
    if (env.side.left) {
      g = ctx.createLinearGradient(0, 0, 2600, 0);
      g.addColorStop(0, 'rgba(' + col[env.side.left.color] + ',' + (0.45 * env.side.left.intensity + 0.1) + ')'); g.addColorStop(1, 'rgba(' + col[env.side.left.color] + ',0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 2600, H);
    }
    if (env.side.right) {
      g = ctx.createLinearGradient(W, 0, W - 2600, 0);
      g.addColorStop(0, 'rgba(' + col[env.side.right.color] + ',' + (0.45 * env.side.right.intensity + 0.1) + ')'); g.addColorStop(1, 'rgba(' + col[env.side.right.color] + ',0)');
      ctx.fillStyle = g; ctx.fillRect(W - 2600, 0, 2600, H);
    }
    if (env.spot) {
      var sp = env.spot;
      g = ctx.createRadialGradient(sp.x, sp.y, sp.r * 0.6, sp.x, sp.y, sp.r * 1.15);
      g.addColorStop(0, 'rgba(' + col[sp.color] + ',' + (0.35 * sp.intensity + 0.08) + ')'); g.addColorStop(1, 'rgba(' + col[sp.color] + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r * 1.2, 0, TAU); ctx.fill();
    }
    if (env.overhead.on && env.overhead.color !== 'white') {
      ctx.fillStyle = 'rgba(' + col[env.overhead.color] + ',' + (0.12 * env.overhead.intensity) + ')'; ctx.fillRect(0, 0, W, H);
    }
    if (env.shade) {
      var x0 = env.shade === 'left' ? 0 : W / 2;
      ctx.fillStyle = dark ? 'rgba(0,0,0,0.5)' : 'rgba(20,25,35,0.32)'; ctx.fillRect(x0, 0, W / 2, H);
    }
    if (!env.overhead.on && !dark) { ctx.fillStyle = 'rgba(10,15,30,0.28)'; ctx.fillRect(0, 0, W, H); }
  };

  // Bacteria show up as tiny specks at high magnification, as many as the food field says.
  Renderer.prototype.drawBacteria = function (ctx, env, dark) {
    var s = this.scale(); if (s < 0.6) return;
    var v = this.view, f = env.f.bact, t = this.sim.t;
    ctx.fillStyle = dark ? 'rgba(220,230,220,0.55)' : 'rgba(90,80,60,0.45)';
    var i0 = clamp((v.x0 / CELL) | 0, 0, NX - 1), i1 = clamp((v.x1 / CELL) | 0, 0, NX - 1), j0 = clamp((v.y0 / CELL) | 0, 0, NY - 1), j1 = clamp((v.y1 / CELL) | 0, 0, NY - 1);
    var r = Math.max(0.8, 1.2 / s);
    for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
      var k = j * NX + i, n = Math.min(40, (f[k] * 14) | 0);
      for (var q = 0; q < n; q++) {
        var hsh = hash(k * 131 + q), hsh2 = hash(k * 977 + q * 7);
        var x = (i + hsh) * CELL + Math.sin(t * 2 + q) * 3, y = (j + hsh2) * CELL + Math.cos(t * 1.7 + q) * 3;
        ctx.fillRect(x, y, r * 1.8, r);
      }
    }
  };

  Renderer.prototype.drawPlants = function (ctx, env, dark) {
    var plants = env.plants, t = this.sim.t;
    for (var p = 0; p < plants.length; p++) {
      var pl = plants[p], pts = pl.pts, kind = pl.kind;
      var col = kind === 'hay' ? '#c9a95a' : kind === 'leaf' ? '#7a5a32' : kind === 'sphagnum' ? '#8fae4c' : kind === 'coontail' ? '#3f7a3a' : '#4c8f43';
      if (dark) col = shade(col, -0.25);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (kind === 'leaf') {
        var a = pts[0], b = pts[1], ang = Math.atan2(b.y - a.y, b.x - a.x), L = Math.hypot(b.x - a.x, b.y - a.y);
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(ang);
        ctx.fillStyle = rgba('#6b4b2a', dark ? 0.6 : 0.85); ctx.strokeStyle = '#4a321b'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, -pl.r * 4, L, 0); ctx.quadraticCurveTo(L * 0.5, pl.r * 4, 0, 0); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke();
        for (var v = 1; v < 6; v++) { ctx.beginPath(); ctx.moveTo(L * v / 6, 0); ctx.lineTo(L * v / 6 + 90, -pl.r * 2.2); ctx.moveTo(L * v / 6, 0); ctx.lineTo(L * v / 6 + 90, pl.r * 2.2); ctx.stroke(); }
        ctx.restore(); continue;
      }
      ctx.strokeStyle = col; ctx.lineWidth = pl.r * 2;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      if (kind === 'hay') {
        ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y - pl.r * 0.4); ctx.lineTo(pts[1].x, pts[1].y - pl.r * 0.4); ctx.stroke();
        continue;
      }
      if (!pl.leaves) continue;
      // leaves along the stem
      ctx.fillStyle = rgba(kind === 'sphagnum' ? '#a6c15a' : '#5aa04e', dark ? 0.5 : 0.75);
      ctx.strokeStyle = kind === 'coontail' ? col : 'rgba(0,0,0,0)'; ctx.lineWidth = 7;
      for (i = 0; i < pts.length - 1; i++) {
        for (var q = 0; q < 3; q++) {
          var tt = (q + 0.5) / 3, x = pts[i].x + (pts[i + 1].x - pts[i].x) * tt, y = pts[i].y + (pts[i + 1].y - pts[i].y) * tt;
          var sway = Math.sin(t * 0.6 + pl.seed + i) * 0.08;
          for (var side = -1; side <= 1; side += 2) {
            var la = (side < 0 ? Math.PI : 0) + side * (0.5 + hash(i * 17 + q * 5 + p) * 0.5) + sway;
            var LL = kind === 'sphagnum' ? 110 : kind === 'coontail' ? 260 : 210;
            if (kind === 'coontail') {
              ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(la) * LL, y + Math.sin(la) * LL);
              ctx.moveTo(x + Math.cos(la) * LL * 0.6, y + Math.sin(la) * LL * 0.6); ctx.lineTo(x + Math.cos(la + 0.4) * LL * 0.9, y + Math.sin(la + 0.4) * LL * 0.9); ctx.stroke();
            } else {
              ctx.save(); ctx.translate(x, y); ctx.rotate(la);
              ctx.beginPath(); ctx.ellipse(LL * 0.5, 0, LL * 0.5, LL * 0.17, 0, 0, TAU); ctx.fill();
              ctx.restore();
            }
          }
        }
      }
    }
  };

  Renderer.prototype.drawSediment = function (ctx, env, dark) {
    var hab = env.hab, sed = env.sed;
    ctx.beginPath(); ctx.moveTo(0, H + 50);
    for (var i = 0; i <= NX; i++) ctx.lineTo(i * CELL, sed[i]);
    ctx.lineTo(W, H + 50); ctx.closePath();
    var g = ctx.createLinearGradient(0, H - 450, 0, H);
    g.addColorStop(0, dark ? shade(hab.sediment, -0.4) : shade(hab.sediment, 0.1)); g.addColorStop(1, shade(hab.sediment, dark ? -0.7 : -0.35));
    ctx.fillStyle = g; ctx.fill();
    // grains
    if (!this.speckle) {
      this.speckle = [];
      for (var q = 0; q < 900; q++) { var x = hash(q * 3 + 1) * W, d = hash(q * 7 + 2) * 380; this.speckle.push({ x: x, d: d, r: 6 + hash(q * 11) * 18, c: hash(q * 13) }); }
    }
    for (q = 0; q < this.speckle.length; q++) {
      var sp = this.speckle[q], y = env.sedTop(sp.x) + sp.d + sp.r;
      var col = env.grainColorAt(sp.x, sp.c);
      ctx.fillStyle = dark ? shade(col, -0.45) : col;
      ctx.beginPath(); ctx.arc(sp.x, y, sp.r, 0, TAU); ctx.fill();
    }
  };

  Renderer.prototype.drawParticles = function (ctx, env, dark) {
    var ps = env.particles;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i]; if (!this.visible(p.x, p.y, 20)) continue;
      ctx.fillStyle = p.type === 'yeast' ? '#d0464a' : '#999';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 5, 4, 0, 0, TAU); ctx.fill();
    }
  };

  Renderer.prototype.drawEquipment = function (ctx, env, dark) {
    var el = env.electrodes;
    if (el.on && el.V > 0) {
      var catRight = el.polarity > 0;
      plate(ctx, 0, catRight ? '+' : '−', catRight ? '#d34b4b' : '#3a6fd8');
      plate(ctx, W, catRight ? '−' : '+', catRight ? '#3a6fd8' : '#d34b4b');
      ctx.strokeStyle = 'rgba(255,220,90,' + clamp(el.V / 12, 0.08, 0.3) + ')'; ctx.lineWidth = 10; ctx.setLineDash([60, 90]);
      ctx.lineDashOffset = -this.sim.t * 400 * (catRight ? 1 : -1);
      for (var y = 500; y < H - 500; y += 700) { ctx.beginPath(); ctx.moveTo(120, y); ctx.lineTo(W - 120, y); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    for (var i = 0; i < env.heaters.length; i++) {
      var h = env.heaters[i], hot = h.dT > 0;
      var g = ctx.createRadialGradient(h.x, h.y, 50, h.x, h.y, 1600);
      g.addColorStop(0, hot ? 'rgba(255,120,60,0.35)' : 'rgba(120,190,255,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, 1600, 0, TAU); ctx.fill();
      ctx.fillStyle = hot ? '#e2552d' : '#bfe6ff'; ctx.strokeStyle = hot ? '#7a2a12' : '#5a8fb8'; ctx.lineWidth = 12;
      if (hot) { ctx.beginPath(); ctx.arc(h.x, h.y, 110, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = 'bold 140px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♨', h.x, h.y + 6); }
      else { ctx.fillRect(h.x - 110, h.y - 110, 220, 220); ctx.strokeRect(h.x - 110, h.y - 110, 220, 220); }
    }
    if (env.tgrad) {
      var gg = ctx.createLinearGradient(0, 0, W, 0);
      gg.addColorStop(0, tempColor(env.tgrad.left)); gg.addColorStop(1, tempColor(env.tgrad.right));
      ctx.fillStyle = gg; ctx.fillRect(0, H - 60, W, 60);
    }
    if (env.pump) { // bubbles
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 6;
      for (var b = 0; b < 14; b++) { var by = H - ((this.sim.t * 500 + b * 330) % H), bx = 150 + Math.sin(b + this.sim.t) * 40; ctx.beginPath(); ctx.arc(bx, by, 30 + (b % 3) * 12, 0, TAU); ctx.stroke(); }
    }
  };
  function tempColor(T) { var t = clamp((T - 4) / 36, 0, 1); return 'rgba(' + Math.round(60 + 195 * t) + ',' + Math.round(120 - 50 * t) + ',' + Math.round(255 - 215 * t) + ',0.8)'; }
  function plate(ctx, x, sign, col) {
    ctx.fillStyle = col; ctx.fillRect(x - 60, 0, 120, H);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 260px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sign, x === 0 ? 220 : W - 220, 420);
  }

  Renderer.prototype.drawRipples = function (ctx, sim) {
    for (var i = 0; i < sim.ripples.length; i++) {
      var r = sim.ripples[i], age = sim.t - r.t, rad = 80 + age * 900;
      ctx.strokeStyle = 'rgba(120,200,255,' + clamp(0.6 - age * 0.5, 0, 0.6) + ')'; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TAU); ctx.stroke();
    }
  };

  Renderer.prototype.drawRuler = function (ctx) {
    var r = this.ruler, s = this.scale(), L = Math.hypot(r.x2 - r.x1, r.y2 - r.y1);
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3 / s; ctx.beginPath(); ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); ctx.stroke();
    var a = Math.atan2(r.y2 - r.y1, r.x2 - r.x1), nx = -Math.sin(a) * 8 / s, ny = Math.cos(a) * 8 / s;
    ctx.beginPath(); ctx.moveTo(r.x1 - nx, r.y1 - ny); ctx.lineTo(r.x1 + nx, r.y1 + ny); ctx.moveTo(r.x2 - nx, r.y2 - ny); ctx.lineTo(r.x2 + nx, r.y2 + ny); ctx.stroke();
    ctx.save(); ctx.translate((r.x1 + r.x2) / 2, (r.y1 + r.y2) / 2); ctx.scale(1 / s, 1 / s);
    var txt = L >= 1000 ? (L / 1000).toFixed(2) + ' mm' : Math.round(L) + ' µm';
    ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(txt, 0, -10); ctx.fillStyle = '#ffd23f'; ctx.fillText(txt, 0, -10);
    ctx.restore();
  };

  Renderer.prototype.drawVignette = function (ctx, dark) {
    var g = ctx.createRadialGradient(this.cw / 2, this.ch / 2, Math.min(this.cw, this.ch) * 0.45, this.cw / 2, this.ch / 2, Math.max(this.cw, this.ch) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, dark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.28)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, this.cw, this.ch);
  };

  Renderer.prototype.drawScaleBar = function (ctx, dark) {
    var s = this.scale(), nice = [5, 10, 20, 50, 100, 200, 500, 1000, 2000], L = nice[0];
    for (var i = 0; i < nice.length; i++) if (nice[i] * s <= 160) L = nice[i];
    var px = L * s, x = this.cw - px - 22, y = this.ch - 24;
    ctx.fillStyle = 'rgba(15,20,26,0.75)'; roundRect(ctx, x - 10, y - 26, px + 20, 38, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y - 4, px, 5);
    ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText((L >= 1000 ? L / 1000 + ' mm' : L + ' µm') + '   ·   ' + this.magnification() + '×', x + px / 2, y - 10);
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  DZ.roundRect = roundRect;

  /* --------------------------- organisms --------------------------- */
  Renderer.prototype.drawOrganisms = function (ctx, sim, dark) {
    var s = this.scale(), list = sim.orgs.slice();
    // big and attached things first so small swimmers draw on top
    list.sort(function (a, b) { return (b.sp.len * b.size) - (a.sp.len * a.size); });
    for (var i = 0; i < list.length; i++) {
      var o = list[i]; if (!o.alive && !o.dead) continue;
      var c = o.att ? o.center() : o, R = o.sp.len * o.size + (o.sp.b.neck || 0) + (o.sp.b.axo || 0) + 300;
      if (!this.visible(c.x, c.y, R)) continue;
      this.drawOrg(ctx, o, s, dark);
    }
    // selection, pet tags and sparkles on top
    for (i = 0; i < list.length; i++) {
      o = list[i]; if (!o.alive) continue;
      c = o.att ? o.center() : o;
      if (!this.visible(c.x, c.y, 400)) continue;
      var ex = this.exaggeration(o, s), rr = Math.max(o.sp.len, o.sp.wid) * o.size * 0.6 * ex + 14 / s;
      if (o === this.selected) {
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5 / s; ctx.setLineDash([6 / s, 5 / s]);
        ctx.beginPath(); ctx.arc(c.x, c.y, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      if (o.pet && this.labels) this.tag(ctx, c.x, c.y - rr - 4 / s, '★ ' + (o.name || 'pet'), s, '#ffd23f');
      if (o.flash && this.showSparkles && sim.t - o.flash.t < 4) {
        var seenN = this.seenCount ? this.seenCount(o.sp.id, o.flash.id) : 0;
        if (seenN < 3 || o === this.selected || o.pet) this.sparkle(ctx, c.x, c.y, rr, s, sim.t - o.flash.t, seenN === 0);
        else if (seenN < 8) this.sparkle(ctx, c.x, c.y, rr, s, sim.t - o.flash.t, false, 0.35);
      }
    }
  };
  Renderer.prototype.exaggeration = function (o, s) {
    if (!this.easy) return 1;
    var px = Math.max(o.sp.len, o.sp.wid) * o.size * s;
    return px < 16 ? Math.min(6, 16 / Math.max(px, 0.1)) : 1;
  };
  Renderer.prototype.tag = function (ctx, x, y, text, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1 / s, 1 / s);
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    var w = ctx.measureText(text).width + 10;
    ctx.fillStyle = 'rgba(15,20,26,0.75)'; roundRect(ctx, -w / 2, -18, w, 18, 6); ctx.fill();
    ctx.fillStyle = col; ctx.fillText(text, 0, -3);
    ctx.restore();
  };
  Renderer.prototype.sparkle = function (ctx, x, y, r, s, age, isNew, alpha) {
    var a = (1 - age / 4) * (alpha || 1), n = isNew ? 6 : 4, big = isNew ? 1.5 : 1;
    if (isNew) { ctx.strokeStyle = 'rgba(255,210,63,' + (0.55 * a) + ')'; ctx.lineWidth = 2.5 / s; ctx.beginPath(); ctx.arc(x, y, r + (4 + 3 * Math.sin(age * 5)) / s, 0, TAU); ctx.stroke(); }
    ctx.save(); ctx.translate(x, y);
    for (var i = 0; i < n; i++) {
      var ang = i / n * TAU + age * 1.5, d = r + (6 + 4 * Math.sin(age * 6 + i)) / s;
      var sx = Math.cos(ang) * d, sy = Math.sin(ang) * d, z = big * (5 + 2 * Math.sin(age * 9 + i)) / s;
      ctx.fillStyle = 'rgba(255,230,90,' + a + ')';
      ctx.beginPath(); ctx.moveTo(sx, sy - z); ctx.lineTo(sx + z * 0.3, sy - z * 0.3); ctx.lineTo(sx + z, sy); ctx.lineTo(sx + z * 0.3, sy + z * 0.3);
      ctx.lineTo(sx, sy + z); ctx.lineTo(sx - z * 0.3, sy + z * 0.3); ctx.lineTo(sx - z, sy); ctx.lineTo(sx - z * 0.3, sy - z * 0.3); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };

  Renderer.prototype.drawOrg = function (ctx, o, s, dark) {
    var ex = this.exaggeration(o, s), sp = o.sp;
    var px = sp.len * o.size * s * ex; // on-screen length → level of detail
    var P = { s: s * ex, lod: px > 70 ? 2 : px > 26 ? 1 : 0, dark: dark, t: this.sim.t };
    ctx.save();
    if (!o.alive) { ctx.globalAlpha = 0.55; }
    if (o.att) {
      var a = o.axis();
      ctx.translate(a.tx, a.ty); if (ex !== 1) ctx.scale(ex, ex);
      ctx.rotate(Math.atan2(a.dy, a.dx));
      var stalkOff = 0;
      if (sp.id === 'vorticella_convallaria') {
        // stalk from the attachment point to the bell
        var st = sp.b.stalk * o.ext;
        ctx.translate(-Math.hypot(a.tx - o.att.x, a.ty - o.att.y), 0);
        drawStalk(ctx, Math.hypot(a.tx - o.att.x, a.ty - o.att.y), o, P);
        ctx.translate(Math.hypot(a.tx - o.att.x, a.ty - o.att.y), 0);
      }
      var L = Math.hypot(a.hx - a.tx, a.hy - a.ty);
      ctx.translate(L / 2, 0);
      DRAW[sp.draw](ctx, o, P, L);
    } else {
      ctx.translate(o.x, o.y); if (ex !== 1) ctx.scale(ex, ex);
      var md = sp.b.mode;
      if ((md === 'crawl' || md === 'walk') && Math.cos(o.h) < 0) { ctx.scale(-1, 1); ctx.rotate(Math.PI - o.h); } // face left without turning upside down
      else ctx.rotate(o.h);
      if (o.state === 'cyst' || o.state === 'repcyst') drawCyst(ctx, o, P);
      else DRAW[sp.draw](ctx, o, P, sp.len * o.size * (sp.b.mode === 'sessile' ? 1 : o.contract));
    }
    ctx.restore();
  };

  /* Shared drawing helpers (local coordinates: body axis along +x, head at +x). */
  function outline(P, col) { return P.dark ? shade(col, 0.45) : shade(col, -0.45); }
  function fill(P, col, a) { return P.dark ? rgba(col, 0.25 * (a || 1)) : rgba(col, 0.55 * (a || 1)); }
  function lw(P, px) { return (px || 1.2) / P.s; }
  function cilia(ctx, P, pts, len, col, phase, step) {
    if (P.lod < 2) return;
    ctx.strokeStyle = P.dark ? 'rgba(220,235,240,0.55)' : 'rgba(60,60,50,0.45)'; ctx.lineWidth = lw(P, 0.8);
    ctx.beginPath();
    for (var i = 0; i < pts.length; i += (step || 1)) {
      var p = pts[i], w = Math.sin(phase + i * 0.7) * 0.5;
      ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + (p.nx + w * p.ny) * len, p.y + (p.ny - w * p.nx) * len);
    }
    ctx.stroke();
  }
  // ellipse-ish outline points with normals
  function ovalPts(a, b, n, warp) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var t = i / n * TAU, c = Math.cos(t), s = Math.sin(t), r = warp ? warp(t) : 1;
      var x = a * c * r, y = b * s * r, nx = b * c, ny = a * s, l = Math.hypot(nx, ny) || 1;
      pts.push({ x: x, y: y, nx: nx / l, ny: ny / l });
    }
    return pts;
  }
  function pathPts(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath(); }
  function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function contractileVacuole(ctx, P, x, y, r, phase) {
    if (P.lod < 1) return;
    var k = 0.5 + 0.5 * Math.sin(phase);
    ctx.fillStyle = P.dark ? 'rgba(200,230,255,0.5)' : 'rgba(255,255,255,0.75)'; dot(ctx, x, y, r * (0.35 + 0.65 * k));
    if (P.lod > 1) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = lw(P, 0.7); ctx.beginPath(); for (var i = 0; i < 6; i++) { var a = i / 6 * TAU; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 2.2, y + Math.sin(a) * r * 2.2); } ctx.stroke(); }
  }
  function nucleus(ctx, P, x, y, rx, ry, col) {
    if (P.lod < 1) return;
    ctx.fillStyle = P.dark ? 'rgba(220,220,255,0.25)' : rgba(col || '#8a7a9a', 0.45); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  }
  function meal(ctx, o, P, x, y, scale) {
    var m = o.mem.meal; if (!m) return;
    ctx.fillStyle = rgba(m.color, 0.75); ctx.strokeStyle = shade(m.color, -0.4); ctx.lineWidth = lw(P, 0.8);
    ctx.beginPath(); ctx.ellipse(x, y, m.len * 0.5 * scale, m.wid * 0.5 * scale, 0.4, 0, TAU); ctx.fill(); ctx.stroke();
  }
  function granules(ctx, P, n, rx, ry, seed, col, r) {
    if (P.lod < 1) return;
    ctx.fillStyle = col;
    for (var i = 0; i < n; i++) {
      var a = hash(seed + i * 3) * TAU, d = Math.sqrt(hash(seed + i * 7 + 1)) * 0.85;
      dot(ctx, Math.cos(a) * rx * d, Math.sin(a) * ry * d, r);
    }
  }
  function flagellum(ctx, P, x, y, len, phase, amp, dir) {
    ctx.strokeStyle = P.dark ? 'rgba(220,235,240,0.7)' : 'rgba(60,60,50,0.6)'; ctx.lineWidth = lw(P, 1);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (var i = 1; i <= 12; i++) { var t = i / 12; ctx.lineTo(x + dir * len * t, y + Math.sin(phase * 3 + t * 7) * amp * t); }
    ctx.stroke();
  }

  function drawCyst(ctx, o, P) {
    var r = Math.min(o.sp.len, o.sp.wid * 1.4) * 0.5 * o.size, col = o.sp.color;
    ctx.fillStyle = P.dark ? rgba(col, 0.3) : rgba(col, 0.75);
    ctx.strokeStyle = outline(P, col); ctx.lineWidth = Math.max(r * 0.15, lw(P, 2));
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    if (P.lod > 0) {
      ctx.lineWidth = lw(P, 1);
      if (o.state === 'repcyst') { // reproductive cyst: daughters forming inside
        for (var i = 0; i < 3; i++) { var a = i / 3 * TAU + 0.5; ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, r * 0.35, r * 0.24, a, 0, TAU); ctx.stroke(); }
      } else { ctx.fillStyle = P.dark ? 'rgba(255,255,255,0.2)' : 'rgba(80,60,40,0.3)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, TAU); ctx.fill(); }
    }
  }

  function drawStalk(ctx, len, o, P) {
    ctx.strokeStyle = P.dark ? 'rgba(220,230,220,0.8)' : 'rgba(90,100,90,0.85)'; ctx.lineWidth = lw(P, 1.6) + 3;
    ctx.beginPath(); ctx.moveTo(0, 0);
    var coil = 1 - o.ext;
    if (coil > 0.1) { // contracted stalk is a tight coil (Upadhyaya et al. 2008)
      var turns = 9, amp = 10 * coil + 4;
      for (var i = 1; i <= turns * 6; i++) { var t = i / (turns * 6); ctx.lineTo(len * t, Math.sin(t * turns * TAU) * amp); }
    } else ctx.lineTo(len, 0);
    ctx.stroke();
  }

  /* Each species drawing: (ctx, org, P, L) — L is the drawn body length in µm. */
  var DRAW = {};
  DZ.DRAW = DRAW;

  DRAW.paramecium = function (ctx, o, P, L, green) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5;
    var pts = ovalPts(a, w, 40, function (t) { var c = Math.cos(t); return 1 - 0.18 * Math.max(0, -c) * Math.abs(Math.sin(t)) - (Math.sin(t) > 0 && c > -0.2 && c < 0.6 ? 0.12 : 0); });
    pathPts(ctx, pts); ctx.fillStyle = fill(P, sp.color); ctx.fill();
    ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.3); ctx.stroke();
    cilia(ctx, P, pts, 9, sp.color, P.t * 18 + o.phase, 1);
    if (P.lod >= 1) {
      // oral groove
      ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1);
      ctx.beginPath(); ctx.moveTo(a * 0.7, w * 0.15); ctx.quadraticCurveTo(a * 0.2, w * 0.55, -a * 0.05, w * 0.2); ctx.stroke();
      if (green) granules(ctx, P, 70, a * 0.9, w * 0.85, o.id * 13, P.dark ? 'rgba(120,220,120,0.7)' : 'rgba(60,140,50,0.85)', Math.max(4, w * 0.12));
      nucleus(ctx, P, -a * 0.05, -w * 0.05, a * 0.28, w * 0.38);
      contractileVacuole(ctx, P, a * 0.5, -w * 0.4, w * 0.18, P.t * 1.2 + o.phase);
      contractileVacuole(ctx, P, -a * 0.5, -w * 0.4, w * 0.18, P.t * 1.2 + o.phase + 2);
      // food vacuoles; yeast vacuoles change from red to blue as they acidify (Fok et al. 1982)
      var vac = o.mem.vac;
      if (vac) for (var i = 0; i < vac.length; i++) {
        var v = vac[i], tt = clamp(v.age / 600, 0, 1), along = a * (0.25 - 0.9 * (v.age / (25 * 60)));
        ctx.fillStyle = 'rgb(' + Math.round(210 - 150 * tt) + ',' + Math.round(70 + 20 * tt) + ',' + Math.round(80 + 140 * tt) + ')';
        dot(ctx, along, (v.off - 0.5) * w * 0.9, w * 0.16);
      }
      if (!green && P.lod > 1) granules(ctx, P, 8, a * 0.7, w * 0.6, o.id * 7, P.dark ? 'rgba(255,240,200,0.4)' : 'rgba(150,120,70,0.5)', w * 0.1);
    }
    // trichocysts just fired
    if (o.mem.tric !== undefined && o.mem.tric < 0.05 && P.lod > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = lw(P, 0.7); ctx.beginPath();
      for (var k = 0; k < pts.length; k += 2) { var p = pts[k]; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.nx * 30, p.y + p.ny * 30); }
      ctx.stroke();
    }
  };
  DRAW.bursaria = function (ctx, o, P, L) { DRAW.paramecium(ctx, o, P, L, true); };

  DRAW.colpoda = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5;
    var pts = ovalPts(a, w, 36, function (t) { var s = Math.sin(t), c = Math.cos(t); return 1 - (s > 0 && c > 0.1 ? 0.35 * s * c : 0); });
    pathPts(ctx, pts); ctx.fillStyle = fill(P, sp.color); ctx.fill(); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.2); ctx.stroke();
    cilia(ctx, P, pts, 6, sp.color, P.t * 20 + o.phase, 1);
    if (P.lod > 0) { ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 0.6); for (var i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-a * 0.8, i * w * 0.3); ctx.quadraticCurveTo(0, i * w * 0.38, a * 0.7, i * w * 0.25); ctx.stroke(); } nucleus(ctx, P, -a * 0.1, 0, a * 0.25, w * 0.35); contractileVacuole(ctx, P, -a * 0.65, 0, w * 0.2, P.t + o.phase); }
  };

  // Stentor (trumpet). Attached: foot at −L/2, oral disc at +L/2. Contracted: a ball.
  DRAW.stentor = function (ctx, o, P, L) {
    var sp = o.sp, c = o.att ? o.ext : 1, wMax = sp.wid * o.size, blue = o.sp.id === 'stentor_coeruleus';
    var ball = c < 0.5;
    var col = sp.color;
    if (!o.att && !ball) L = sp.len * o.size * 0.55;
    var a = L * 0.5;
    if (o.mem.regen > 0 && P.lod > 0) col = blue ? '#7aa8e0' : col;
    ctx.fillStyle = fill(P, col, 1.3); ctx.strokeStyle = outline(P, col); ctx.lineWidth = lw(P, 1.3);
    if (ball) {
      var r = Math.max(a, wMax * 0.45);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    } else {
      var head = o.att ? wMax * 0.5 : wMax * 0.42, foot = o.att ? wMax * 0.05 : wMax * 0.16, pw = o.att ? 2.3 : 1.3;
      var prof = function (t) { return foot + (head - foot) * Math.pow(t, pw); }; // trumpet profile: thin stalk flaring to a wide bell
      var sway = o.att ? 0 : Math.sin(P.t * 2 + o.phase) * 0.05;
      ctx.beginPath();
      for (var q2 = 0; q2 <= 24; q2++) { var tq = q2 / 24, xq = -a + tq * 2 * a * 0.94; ctx[q2 ? 'lineTo' : 'moveTo'](xq, -prof(tq) + sway * xq); }
      for (q2 = 24; q2 >= 0; q2--) { tq = q2 / 24; xq = -a + tq * 2 * a * 0.94; ctx.lineTo(xq, prof(tq) + sway * xq); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // oral disc (peristome) seen at an angle, with the spiral frontal field
      var ox = -a + 2 * a * 0.94;
      ctx.fillStyle = blue ? (P.dark ? 'rgba(90,150,255,0.35)' : 'rgba(40,90,190,0.45)') : (P.dark ? 'rgba(255,255,230,0.2)' : 'rgba(170,160,120,0.45)');
      ctx.beginPath(); ctx.ellipse(ox, 0, head * 0.2, head * 0.98, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (P.lod > 0) {
        ctx.lineWidth = lw(P, 0.8); ctx.beginPath();
        for (var sp2 = 0; sp2 <= 40; sp2++) { var ang2 = sp2 / 40 * TAU * 1.6, rr2 = 1 - sp2 / 48; ctx[sp2 ? 'lineTo' : 'moveTo'](ox + Math.cos(ang2) * head * 0.18 * rr2, Math.sin(ang2) * head * 0.9 * rr2); }
        ctx.stroke();
      }
      if (P.lod > 0 && blue) { // stentorin pigment stripes follow the body
        ctx.strokeStyle = P.dark ? 'rgba(120,170,255,0.6)' : 'rgba(30,70,160,0.5)'; ctx.lineWidth = lw(P, 1);
        for (var i = -3; i <= 3; i++) { ctx.beginPath(); for (q2 = 0; q2 <= 12; q2++) { tq = q2 / 12; xq = -a + tq * 2 * a * 0.93; ctx[q2 ? 'lineTo' : 'moveTo'](xq, i / 3.6 * prof(tq) + sway * xq); } ctx.stroke(); }
      }
      if (P.lod > 0 && !blue) { granules(ctx, P, 14, a * 0.7, head * 0.4, o.id, P.dark ? 'rgba(255,255,230,0.3)' : 'rgba(150,140,110,0.4)', head * 0.06); }
      // membranelle band at the oral end, swirling
      ctx.strokeStyle = P.dark ? 'rgba(230,240,255,0.8)' : 'rgba(40,40,60,0.7)'; ctx.lineWidth = lw(P, 1.4);
      var rev = o.mem.cilRev > 0 ? -1 : 1;
      ctx.beginPath();
      for (var k = 0; k < 18; k++) { var ang3 = (k + 0.5) / 18 * TAU, y = Math.sin(ang3) * head * 0.98, x0 = ox + Math.cos(ang3) * head * 0.2, ph = P.t * 14 * rev + k; ctx.moveTo(x0, y); ctx.lineTo(x0 + 14 + 7 * Math.sin(ph), y + 6 * Math.cos(ph)); }
      ctx.stroke();
      if (P.lod > 1) { // moniliform macronucleus (beads) in S. coeruleus
        ctx.fillStyle = blue ? 'rgba(220,230,255,0.55)' : 'rgba(120,110,90,0.5)';
        for (var b = 0; b < (blue ? 9 : 2); b++) { var tb = 0.45 + b * 0.055; dot(ctx, -a + tb * 2 * a * 0.94, Math.sin(b * 1.3) * prof(tb) * 0.35, Math.max(prof(tb) * 0.16, head * 0.05)); }
      }
      if (o.mem.meal) meal(ctx, o, P, a * 0.2, 0, 0.8);
    }
    if (!blue && P.lod > 1 && !ball) { // S. roeseli's long caudal cilia
      ctx.strokeStyle = 'rgba(80,80,70,0.4)'; ctx.lineWidth = lw(P, 0.7); ctx.beginPath();
      for (var q = 0; q < 10; q++) { ctx.moveTo(-a * 0.6 + q * a * 0.1, (q % 2 ? 1 : -1) * wMax * 0.12); ctx.lineTo(-a * 0.6 + q * a * 0.1 + 20, (q % 2 ? 1 : -1) * (wMax * 0.12 + 50)); }
      ctx.stroke();
    }
  };
  DRAW.roeseli = DRAW.stentor;

  DRAW.vorticella = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = sp.len * o.size * 0.5;
    var closed = o.att && o.ext < 0.6;
    ctx.fillStyle = fill(P, sp.color, 1.3); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.3);
    if (o.state === 'telotroch' || (!o.att && o.mem.telo)) { // telotroch: cylinder with a ring of cilia at the back
      ctx.beginPath(); ctx.ellipse(0, 0, a * 0.8, w * 0.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); for (var t = 0; t < 12; t++) { var y = -w * 0.8 + t / 11 * w * 1.6; ctx.moveTo(-a * 0.55, y); ctx.lineTo(-a * 0.55 - 10 - 5 * Math.sin(P.t * 20 + t), y); } ctx.stroke();
      return;
    }
    // bell: narrow base at −a, wide open mouth at +a
    ctx.beginPath();
    if (closed) { ctx.ellipse(0, 0, a * 0.7, w * 0.7, 0, 0, TAU); }
    else { ctx.moveTo(-a, -w * 0.25); ctx.bezierCurveTo(-a * 0.2, -w * 1.05, a * 0.6, -w * 1.05, a, -w * 0.95); ctx.lineTo(a * 1.05, w * 0.95); ctx.bezierCurveTo(a * 0.6, w * 1.05, -a * 0.2, w * 1.05, -a, w * 0.25); ctx.closePath(); }
    ctx.fill(); ctx.stroke();
    if (!closed && P.lod > 0) {
      ctx.strokeStyle = P.dark ? 'rgba(230,240,255,0.8)' : 'rgba(50,50,60,0.65)'; ctx.lineWidth = lw(P, 1);
      ctx.beginPath(); for (var k = 0; k < 9; k++) { var yy = -w * 0.9 + k / 8 * w * 1.8, ph = P.t * 16 + k; ctx.moveTo(a * 1.03, yy); ctx.lineTo(a * 1.03 + 8 + 4 * Math.sin(ph), yy + 4 * Math.cos(ph)); } ctx.stroke();
      if (P.lod > 1) { ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.4); ctx.beginPath(); ctx.arc(-a * 0.1, 0, w * 0.45, -1.3, 1.3); ctx.stroke(); contractileVacuole(ctx, P, a * 0.5, -w * 0.4, w * 0.15, P.t + o.phase); }
    }
  };

  DRAW.didinium = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5, eating = !!o.mem.meal;
    ctx.fillStyle = fill(P, sp.color, 1.2); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.3);
    var bw = eating ? w * 1.25 : w;
    ctx.beginPath(); ctx.moveTo(a * 0.6, -bw * 0.75); ctx.bezierCurveTo(a * 0.1, -bw * 1.1, -a * 0.9, -bw * 1.0, -a, 0); ctx.bezierCurveTo(-a * 0.9, bw * 1.0, a * 0.1, bw * 1.1, a * 0.6, bw * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke();
    // snout (proboscis)
    ctx.beginPath(); ctx.moveTo(a * 0.6, -bw * 0.35); ctx.quadraticCurveTo(a * 1.05, -bw * 0.2, a * 1.05, 0); ctx.quadraticCurveTo(a * 1.05, bw * 0.2, a * 0.6, bw * 0.35); ctx.fill(); ctx.stroke();
    if (eating) meal(ctx, o, P, -a * 0.1, 0, 0.55);
    // two girdles of cilia
    if (P.lod > 0) {
      ctx.strokeStyle = P.dark ? 'rgba(230,240,255,0.7)' : 'rgba(50,50,50,0.55)'; ctx.lineWidth = lw(P, 1.1);
      [0.35, -0.35].forEach(function (gx) {
        ctx.beginPath(); ctx.moveTo(a * gx, -bw * 0.95); ctx.lineTo(a * gx, bw * 0.95); ctx.stroke();
        if (P.lod > 1) { ctx.beginPath(); for (var k = -4; k <= 4; k++) { var ph = P.t * 22 + k; ctx.moveTo(a * gx, k * bw * 0.22); ctx.lineTo(a * gx - 10 - 4 * Math.sin(ph), k * bw * 0.26); } ctx.stroke(); }
      });
      nucleus(ctx, P, -a * 0.2, 0, a * 0.35, w * 0.2);
    }
  };

  DRAW.lacrymaria = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5, m = o.mem;
    ctx.fillStyle = fill(P, sp.color, 1.2); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.2);
    ctx.beginPath(); ctx.moveTo(a, 0); ctx.bezierCurveTo(a * 0.3, -w * 1.2, -a, -w, -a, 0); ctx.bezierCurveTo(-a, w, a * 0.3, w * 1.2, a, 0); ctx.fill(); ctx.stroke();
    // neck: up to ~7 body lengths (Flaum & Prakash 2024)
    var n = (sp.b.neck || 0) * (m.neck || 0), ang = (m.neckA || 0) * Math.min(1, (m.neck || 0) * 3);
    ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = Math.max(w * 0.25, lw(P, 1.4)); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a, 0);
    var hx = a, hy = 0;
    for (var i = 1; i <= 16; i++) { var t = i / 16, ca = ang * t + Math.sin(P.t * 2 + t * 6 + o.phase) * 0.25 * t; hx += Math.cos(ca) * (n / 16 + 1.5); hy += Math.sin(ca) * (n / 16 + 1.5); ctx.lineTo(hx, hy); }
    ctx.stroke();
    // head with a crown of cilia
    ctx.fillStyle = fill(P, sp.color, 1.6); dot(ctx, hx, hy, w * 0.32);
    if (P.lod > 0) { ctx.strokeStyle = P.dark ? 'rgba(230,240,255,0.8)' : 'rgba(50,50,50,0.6)'; ctx.lineWidth = lw(P, 0.8); ctx.beginPath(); for (var k = 0; k < 8; k++) { var aa = k / 8 * TAU + P.t * 6; ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(aa) * w * 0.7, hy + Math.sin(aa) * w * 0.7); } ctx.stroke(); }
    if (P.lod > 1) { ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 0.5); for (var s2 = -2; s2 <= 2; s2++) { ctx.beginPath(); ctx.moveTo(-a * 0.9, s2 * w * 0.3); ctx.quadraticCurveTo(0, s2 * w * 0.45, a * 0.9, s2 * w * 0.05); ctx.stroke(); } }
    if (o.mem.meal) meal(ctx, o, P, -a * 0.2, 0, 0.6);
  };

  DRAW.coleps = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5;
    ctx.fillStyle = fill(P, sp.color, 1.4); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.3);
    ctx.beginPath(); ctx.moveTo(a, -w * 0.7); ctx.lineTo(a, w * 0.7); ctx.quadraticCurveTo(0, w * 1.15, -a, w * 0.6); ctx.lineTo(-a, -w * 0.6); ctx.quadraticCurveTo(0, -w * 1.15, a, -w * 0.7); ctx.fill(); ctx.stroke();
    if (P.lod > 0) { // armor plates (calcium carbonate)
      ctx.lineWidth = lw(P, 0.8);
      for (var i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(-a, i * w * 0.18); ctx.quadraticCurveTo(0, i * w * 0.3, a, i * w * 0.2); ctx.stroke(); }
      for (var j = -3; j <= 3; j++) { ctx.beginPath(); ctx.moveTo(j * a * 0.28, -w * 0.9); ctx.lineTo(j * a * 0.28, w * 0.9); ctx.stroke(); }
      ctx.beginPath(); for (var k = -1; k <= 1; k++) { ctx.moveTo(-a, k * w * 0.4); ctx.lineTo(-a - 10, k * w * 0.5); } ctx.stroke(); // posterior spines
    }
    cilia(ctx, P, ovalPts(a, w * 0.9, 22), 6, sp.color, P.t * 18 + o.phase, 1);
  };

  DRAW.halteria = function (ctx, o, P, L) {
    var sp = o.sp, r = sp.wid * o.size * 0.5;
    ctx.fillStyle = fill(P, sp.color, 1.3); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.2);
    dot(ctx, 0, 0, r); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    // equatorial bristles; long and splayed while jumping
    var jumping = o.state === 'jump', len = jumping ? r * 1.6 : r * 1.2;
    ctx.strokeStyle = P.dark ? 'rgba(230,240,255,0.8)' : 'rgba(50,50,50,0.6)'; ctx.lineWidth = lw(P, 0.9);
    ctx.beginPath();
    for (var i = 0; i < 14; i++) { var a = i / 14 * TAU; ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); ctx.lineTo(Math.cos(a + (jumping ? 0 : 0.5)) * (r + len), Math.sin(a + (jumping ? 0 : 0.5)) * (r + len)); }
    ctx.stroke();
    if (P.lod > 0) { ctx.beginPath(); for (var k = 0; k < 10; k++) { var aa = -0.9 + k * 0.2; ctx.moveTo(Math.cos(aa) * r, Math.sin(aa) * r); ctx.lineTo(Math.cos(aa) * (r + 6 + 2 * Math.sin(P.t * 25 + k)), Math.sin(aa) * (r + 6)); } ctx.stroke(); }
  };

  DRAW.euplotes = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5;
    if (o.mem.winged) w *= 1.35; // lateral wings induced by Lembadion (Kuhlmann & Heckmann 1985)
    ctx.fillStyle = fill(P, sp.color, 1.3); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.3);
    ctx.beginPath(); ctx.ellipse(0, 0, a, w, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (o.mem.winged && P.lod > 0) { ctx.strokeStyle = rgba('#c46a3a', 0.8); ctx.beginPath(); ctx.ellipse(0, 0, a * 0.95, w * 0.98, 0, 0.3, 2.8); ctx.stroke(); }
    if (P.lod > 0) {
      ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 0.8);
      for (var i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-a * 0.8, i * w * 0.4); ctx.quadraticCurveTo(0, i * w * 0.55, a * 0.8, i * w * 0.4); ctx.stroke(); } // dorsal ridges
      ctx.beginPath(); ctx.moveTo(a * 0.85, -w * 0.6); ctx.quadraticCurveTo(a * 0.2, -w * 0.2, -a * 0.1, -w * 0.5); ctx.stroke(); // adoral zone
      // cirri "legs" underneath, stepping
      ctx.strokeStyle = P.dark ? 'rgba(230,240,255,0.8)' : 'rgba(50,50,50,0.7)'; ctx.lineWidth = lw(P, 1.6);
      ctx.beginPath();
      for (var k = 0; k < 7; k++) { var x = -a * 0.6 + k * a * 0.22, st = Math.sin(P.t * 10 + k * 1.3) * 6; ctx.moveTo(x, w * 0.8); ctx.lineTo(x + st, w + 12); }
      for (var q = 0; q < 4; q++) { ctx.moveTo(-a * 0.9, -w * 0.3 + q * w * 0.2); ctx.lineTo(-a - 14, -w * 0.35 + q * w * 0.25); }
      ctx.stroke();
      nucleus(ctx, P, 0, w * 0.1, a * 0.6, w * 0.1);
    }
  };

  DRAW.spirostomum = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5, c = o.contract;
    ctx.fillStyle = fill(P, sp.color, 1.2); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.2);
    ctx.beginPath();
    var n = 30, top = [], bot = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, x = -a + t * 2 * a, ww = w * (0.75 + 0.25 * Math.sin(t * Math.PI)) * (c < 0.9 ? 1.4 - 0.4 * c : 1);
      var y = (c < 0.9 ? Math.sin(t * 22) * w * 0.6 * (1 - c) : 0) + Math.sin(P.t * 0.8 + t * 3 + o.phase) * w * 0.15;
      top.push([x, y - ww]); bot.push([x, y + ww]);
    }
    ctx.moveTo(top[0][0], top[0][1]); for (i = 1; i <= n; i++) ctx.lineTo(top[i][0], top[i][1]);
    for (i = n; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (P.lod > 0) {
      ctx.fillStyle = P.dark ? 'rgba(220,220,255,0.35)' : 'rgba(120,100,140,0.45)'; // beaded macronucleus
      for (var b = 0; b < 12; b++) dot(ctx, -a * 0.75 + b * a * 0.12, 0, w * 0.35);
      ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1); ctx.beginPath(); ctx.moveTo(a * 0.98, -w * 0.5); ctx.lineTo(a * 0.1, -w * 0.7); ctx.stroke(); // peristome
      contractileVacuole(ctx, P, -a * 0.92, 0, w * 0.5, P.t * 0.5 + o.phase);
    }
  };

  DRAW.blepharisma = function (ctx, o, P, L) {
    var sp = o.sp, pig = o.mem.pig !== undefined ? o.mem.pig : 1;
    var col = pig > 0.6 ? sp.color : pig > 0.4 ? '#e4c2cb' : '#e6dfd8';
    var w = sp.wid * o.size * 0.5, a = L * 0.5;
    var pts = ovalPts(a, w, 36, function (t) { var c = Math.cos(t); return c > 0 ? 1 - 0.35 * c * c : 1; });
    pathPts(ctx, pts); ctx.fillStyle = fill(P, col, 1.3); ctx.fill(); ctx.strokeStyle = outline(P, col); ctx.lineWidth = lw(P, 1.2); ctx.stroke();
    cilia(ctx, P, pts, 7, col, P.t * 18 + o.phase, 1);
    if (P.lod > 0) {
      ctx.strokeStyle = outline(P, col); ctx.lineWidth = lw(P, 1.2); ctx.beginPath(); ctx.moveTo(a * 0.85, -w * 0.2); ctx.quadraticCurveTo(a * 0.2, -w * 0.85, -a * 0.2, -w * 0.3); ctx.stroke(); // membranelles along the peristome
      nucleus(ctx, P, -a * 0.15, w * 0.1, a * 0.35, w * 0.25);
      contractileVacuole(ctx, P, -a * 0.85, 0, w * 0.25, P.t + o.phase);
      if (o.mem.giant && o.mem.meal) meal(ctx, o, P, 0, 0, 0.6);
    }
  };

  DRAW.loxodes = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5;
    ctx.fillStyle = fill(P, sp.color, 1.2); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.2);
    ctx.beginPath(); ctx.moveTo(-a, 0); ctx.bezierCurveTo(-a * 0.5, -w * 1.3, a * 0.6, -w * 1.1, a, -w * 0.3); ctx.quadraticCurveTo(a * 0.85, w * 0.2, a * 0.5, w * 0.6); ctx.bezierCurveTo(0, w * 1.2, -a * 0.6, w * 0.9, -a, 0); ctx.fill(); ctx.stroke();
    if (P.lod > 0) {
      ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1); ctx.beginPath(); ctx.moveTo(a * 0.95, -w * 0.25); ctx.quadraticCurveTo(a * 0.6, w * 0.1, a * 0.4, w * 0.4); ctx.stroke();
      ctx.fillStyle = P.dark ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.85)'; ctx.strokeStyle = 'rgba(60,60,60,0.6)'; ctx.lineWidth = lw(P, 0.6);
      for (var i = 0; i < 6; i++) { var x = -a * 0.6 + i * a * 0.22; ctx.beginPath(); ctx.arc(x, -w * 0.55, w * 0.13, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(80,60,40,0.8)'; dot(ctx, x, -w * 0.55, w * 0.05); ctx.fillStyle = 'rgba(255,255,255,0.85)'; } // Müller vesicles (gravity sensors)
      granules(ctx, P, 16, a * 0.6, w * 0.5, o.id * 3, 'rgba(140,90,40,0.55)', w * 0.08);
    }
  };

  DRAW.dileptus = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5;
    ctx.fillStyle = fill(P, sp.color, 1.2); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.2);
    var sway = Math.sin(P.t * 2.2 + o.phase) * w * 0.6;
    ctx.beginPath();
    ctx.moveTo(-a, 0); ctx.quadraticCurveTo(-a * 0.7, -w * 1.1, -a * 0.2, -w * 1.1); ctx.quadraticCurveTo(a * 0.2, -w * 0.9, a * 0.4, -w * 0.4);
    ctx.quadraticCurveTo(a * 0.75, -w * 0.3 + sway * 0.5, a, sway); ctx.quadraticCurveTo(a * 0.75, w * 0.1 + sway * 0.5, a * 0.4, w * 0.4);
    ctx.quadraticCurveTo(a * 0.2, w * 0.9, -a * 0.2, w * 1.1); ctx.quadraticCurveTo(-a * 0.7, w * 1.1, -a, 0); ctx.fill(); ctx.stroke();
    if (P.lod > 0) {
      ctx.strokeStyle = P.dark ? 'rgba(255,230,200,0.7)' : 'rgba(150,60,40,0.6)'; ctx.lineWidth = lw(P, 1.5); // toxicyst band on the trunk
      ctx.beginPath(); ctx.moveTo(a * 0.4, w * 0.35); ctx.quadraticCurveTo(a * 0.75, w * 0.05 + sway * 0.5, a * 0.98, sway); ctx.stroke();
      ctx.fillStyle = P.dark ? 'rgba(220,220,255,0.3)' : 'rgba(120,100,140,0.4)'; for (var b = 0; b < 7; b++) dot(ctx, -a * 0.6 + b * a * 0.12, 0, w * 0.22);
      for (var v = 0; v < 4; v++) contractileVacuole(ctx, P, -a * 0.6 + v * a * 0.2, w * 0.55, w * 0.15, P.t + v);
      if (o.mem.meal) meal(ctx, o, P, -a * 0.3, 0, 0.5);
    }
    cilia(ctx, P, ovalPts(a * 0.6, w, 24).map(function (p) { p.x -= a * 0.35; return p; }), 6, sp.color, P.t * 18 + o.phase, 1);
  };

  DRAW.euglena = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5;
    var meta = o.mem.metaT && P.t - o.mem.metaT < 3 ? Math.sin((P.t - o.mem.metaT) * 4) : 0;
    var squish = 1 + 0.6 * Math.abs(meta);
    ctx.fillStyle = fill(P, sp.color, 1.5); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.1);
    ctx.beginPath(); ctx.moveTo(a / squish, 0);
    ctx.bezierCurveTo(a * 0.6 / squish, -w * 1.3 * squish, -a * 0.5 / squish, -w * squish, -a / squish, 0);
    ctx.bezierCurveTo(-a * 0.5 / squish, w * squish, a * 0.6 / squish, w * 1.3 * squish, a / squish, 0); ctx.fill(); ctx.stroke();
    if (P.lod > 0) {
      ctx.fillStyle = P.dark ? 'rgba(120,230,120,0.7)' : 'rgba(40,130,40,0.8)';
      for (var i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(-a * 0.5 + i * a * 0.11, (i % 2 ? 1 : -1) * w * 0.35, w * 0.28, w * 0.14, 0.5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#e0412a'; dot(ctx, a * 0.62, -w * 0.25, w * 0.22); // eyespot (stigma)
    }
    flagellum(ctx, P, a / squish, 0, L * 0.9, P.t * 6 + o.phase, w * 0.8, 1);
  };

  DRAW.volvox = function (ctx, o, P, L) {
    var sp = o.sp, r = sp.len * o.size * 0.5, rot = P.t * 0.6 + o.phase;
    ctx.fillStyle = P.dark ? 'rgba(80,200,90,0.12)' : 'rgba(110,190,110,0.25)'; ctx.strokeStyle = P.dark ? 'rgba(140,230,140,0.6)' : 'rgba(40,110,40,0.6)'; ctx.lineWidth = lw(P, 1.2);
    dot(ctx, 0, 0, r); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    // surface cells
    ctx.fillStyle = P.dark ? 'rgba(140,240,140,0.8)' : 'rgba(40,120,40,0.85)';
    var n = P.lod > 1 ? 120 : P.lod > 0 ? 50 : 16;
    for (var i = 0; i < n; i++) {
      var la = Math.acos(1 - 2 * (i + 0.5) / n), lo = i * 2.39996 + rot;
      var x = Math.sin(la) * Math.cos(lo), z = Math.sin(la) * Math.sin(lo);
      if (z < -0.2) continue;
      dot(ctx, x * r * 0.97, Math.cos(la) * r * 0.97, r * 0.022 * (0.6 + 0.4 * z));
    }
    // daughter colonies
    var kids = 4, grow = clamp(o.sinceDiv / (sp.life.dbl * 3600), 0.15, 1);
    ctx.fillStyle = P.dark ? 'rgba(60,170,70,0.75)' : 'rgba(30,110,40,0.7)';
    for (var k = 0; k < kids; k++) { var aa = k / kids * TAU + rot * 0.3; dot(ctx, Math.cos(aa) * r * 0.45, Math.sin(aa) * r * 0.45, r * 0.2 * grow); }
  };

  DRAW.peranema = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5;
    ctx.fillStyle = fill(P, sp.color, 1.4); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.1);
    ctx.beginPath(); ctx.moveTo(a, -w * 0.3); ctx.bezierCurveTo(a * 0.2, -w * 1.3, -a * 0.6, -w * 1.6, -a, 0); ctx.bezierCurveTo(-a * 0.6, w * 1.6, a * 0.2, w * 1.3, a, w * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (P.lod > 0) granules(ctx, P, 10, a * 0.5, w * 0.8, o.id, 'rgba(150,130,90,0.55)', w * 0.2);
    // thick leading flagellum held straight, only the tip beats (Chen 1950 description in the guide)
    ctx.strokeStyle = P.dark ? 'rgba(230,240,255,0.85)' : 'rgba(60,60,50,0.75)'; ctx.lineWidth = lw(P, 1.6);
    ctx.beginPath(); ctx.moveTo(a, 0); ctx.lineTo(a + L * 0.9, 0);
    for (var i = 1; i <= 6; i++) ctx.lineTo(a + L * 0.9 + i * 3, Math.sin(P.t * 18 + i) * 4 * i / 6);
    ctx.stroke();
    if (o.mem.meal) meal(ctx, o, P, -a * 0.1, 0, 0.6);
  };

  DRAW.dinobryon = function (ctx, o, P, L) {
    var sp = o.sp, cells = o.mem.cells || 6, vl = sp.len * o.size * 0.45, vw = sp.wid * o.size * 0.4;
    // branching colony of vase-shaped loricae, each with a golden cell
    var pos = [{ x: -vl, y: 0, a: 0 }], k = 1;
    while (pos.length < cells) {
      var p = pos[(k - 1) >> 1] || pos[0];
      var sgn = k % 2 ? -1 : 1, aa = p.a + sgn * 0.35;
      pos.push({ x: p.x + Math.cos(aa) * vl * 0.85, y: p.y + Math.sin(aa) * vl * 0.85, a: aa }); k++;
    }
    for (var i = 0; i < pos.length; i++) {
      var q = pos[i];
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a);
      ctx.strokeStyle = P.dark ? 'rgba(230,220,170,0.7)' : 'rgba(120,100,50,0.75)'; ctx.lineWidth = lw(P, 1);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(vl * 0.4, -vw * 1.1, vl, -vw); ctx.moveTo(0, 0); ctx.quadraticCurveTo(vl * 0.4, vw * 1.1, vl, vw); ctx.stroke();
      ctx.fillStyle = P.dark ? 'rgba(230,190,80,0.6)' : 'rgba(200,150,40,0.8)'; ctx.beginPath(); ctx.ellipse(vl * 0.65, 0, vl * 0.22, vw * 0.55, 0, 0, TAU); ctx.fill();
      if (P.lod > 1) flagellum(ctx, P, vl * 0.85, 0, vl * 0.8, P.t * 5 + i, vw * 0.4, 1);
      ctx.restore();
    }
  };

  DRAW.ceratium = function (ctx, o, P, L) {
    var sp = o.sp, w = sp.wid * o.size * 0.5, a = L * 0.5;
    ctx.fillStyle = fill(P, sp.color, 1.3); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.2);
    // body with one long apical horn (front) and antapical horns (back)
    ctx.beginPath();
    ctx.moveTo(a, -w * 0.08); ctx.lineTo(a * 0.15, -w * 0.4); ctx.quadraticCurveTo(-a * 0.05, -w * 1.1, -a * 0.25, -w * 0.6);
    ctx.lineTo(-a, -w * 0.9); ctx.lineTo(-a * 0.35, -w * 0.25); ctx.lineTo(-a * 0.8, w * 0.05); ctx.lineTo(-a * 0.3, w * 0.25);
    ctx.lineTo(-a * 0.6, w * 0.95); ctx.lineTo(-a * 0.15, w * 0.55); ctx.quadraticCurveTo(a * 0.05, w * 1.0, a * 0.15, w * 0.4); ctx.lineTo(a, w * 0.08); ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (P.lod > 0) { ctx.beginPath(); ctx.moveTo(-a * 0.05, -w * 0.9); ctx.lineTo(-a * 0.05, w * 0.85); ctx.stroke(); granules(ctx, P, 14, a * 0.15, w * 0.5, o.id, 'rgba(150,100,40,0.6)', w * 0.06); flagellum(ctx, P, -a * 0.05, w * 0.6, a * 0.6, P.t * 6, w * 0.15, -1); }
  };

  // Amoeba proteus and Pelomyxa: crawling blobs with pseudopods (outline from smooth noise)
  DRAW.amoeba = function (ctx, o, P, L, big) {
    var sp = o.sp, rx = sp.len * o.size * 0.5, ry = sp.wid * o.size * 0.5, t = P.t * (big ? 0.05 : 0.12) + o.id;
    var dir = 1; // heading already applied (+x is the direction of travel)
    var pts = [], n = 48;
    for (var i = 0; i < n; i++) {
      var a = i / n * TAU, c = Math.cos(a), s = Math.sin(a);
      var lobes = 0.22 * Math.sin(a * 3 + t * 1.3) + 0.16 * Math.sin(a * 5 - t * 0.9 + 1) + 0.1 * Math.sin(a * 7 + t * 2.1);
      var front = 0.25 * Math.max(0, c) * dir;
      var r = 1 + lobes + front;
      pts.push({ x: c * rx * r * 0.9, y: s * ry * r * (s > 0 ? 0.55 : 1) });
    }
    ctx.beginPath(); ctx.moveTo((pts[0].x + pts[n - 1].x) / 2, (pts[0].y + pts[n - 1].y) / 2);
    for (i = 0; i < n; i++) { var p = pts[i], q = pts[(i + 1) % n]; ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2); }
    ctx.closePath();
    ctx.fillStyle = fill(P, sp.color, big ? 1.6 : 1.2); ctx.fill(); ctx.strokeStyle = outline(P, sp.color); ctx.lineWidth = lw(P, 1.2); ctx.stroke();
    if (P.lod > 0) {
      granules(ctx, P, big ? 90 : 45, rx * 0.75, ry * 0.65, o.id * 5, big ? 'rgba(60,60,50,0.55)' : 'rgba(120,120,100,0.45)', Math.max(4, ry * (big ? 0.04 : 0.035)));
      if (!big) { nucleus(ctx, P, -rx * 0.1, -ry * 0.1, ry * 0.22, ry * 0.18, '#6c6a8a'); contractileVacuole(ctx, P, -rx * 0.45, ry * 0.1, ry * 0.12, P.t * 0.5 + o.phase); }
      else for (var k = 0; k < 6; k++) nucleus(ctx, P, (hash(o.id + k) - 0.5) * rx, (hash(o.id + k * 3) - 0.5) * ry * 0.6, ry * 0.06, ry * 0.06, '#6c6a8a');
      if (o.mem.meal) meal(ctx, o, P, 0, -ry * 0.1, 0.6);
    }
  };
  DRAW.pelomyxa = function (ctx, o, P, L) { DRAW.amoeba(ctx, o, P, L, true); };

  // Arcella: a brown dome-shaped shell (test); mouth faces down onto the mud.
  DRAW.arcella = function (ctx, o, P, L) {
    var sp = o.sp, r = sp.len * o.size * 0.5, hgt = sp.wid * o.size, m = o.mem;
    var flipped = m.arc === 'flipped' || m.arc === 'righting' && P.t % 1 < 0.5;
    ctx.save();
    ctx.rotate(-o.h); // keep the dome upright regardless of crawl direction
    if (m.arc === 'flipped') ctx.scale(1, -1);
    if (m.arc === 'righting') ctx.rotate(Math.sin(P.t * 3) * 0.6);
    ctx.fillStyle = P.dark ? 'rgba(200,130,60,0.5)' : 'rgba(178,120,58,0.85)'; ctx.strokeStyle = P.dark ? '#e0a060' : '#6a3d14'; ctx.lineWidth = lw(P, 1.4);
    ctx.beginPath(); ctx.moveTo(-r, hgt * 0.35); ctx.quadraticCurveTo(-r, -hgt * 0.8, 0, -hgt * 0.8); ctx.quadraticCurveTo(r, -hgt * 0.8, r, hgt * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (P.lod > 0) {
      ctx.strokeStyle = P.dark ? 'rgba(255,200,140,0.35)' : 'rgba(90,50,15,0.35)'; ctx.lineWidth = lw(P, 0.7); // hexagonal pattern hint
      for (var i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.27, hgt * 0.3); ctx.quadraticCurveTo(i * r * 0.2, -hgt * 0.4, i * r * 0.1, -hgt * 0.75); ctx.stroke(); }
      if (m.gas > 0.05) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (var b = 0; b < 6; b++) { var bx = (hash(o.id + b) - 0.5) * r * 1.2, by = -hgt * 0.2 - hash(o.id * 2 + b) * hgt * 0.4; dot(ctx, bx, by, r * 0.09 * m.gas + r * 0.02); } } // gas vacuoles
      // pseudopods from the mouth
      if (!m.arc || m.arc === 'ok' || m.arc === 'flipped') {
        ctx.fillStyle = P.dark ? 'rgba(220,230,220,0.35)' : 'rgba(200,210,200,0.7)';
        for (var q = 0; q < (m.arc === 'flipped' ? 4 : 3); q++) { var px = (q - 1) * r * 0.3 + Math.sin(P.t * 0.4 + q) * r * 0.08; ctx.beginPath(); ctx.ellipse(px, hgt * 0.45 + (m.arc === 'flipped' ? 0 : 0), r * 0.08, hgt * 0.25 + (m.arc === 'flipped' ? Math.abs(Math.sin(P.t + q)) * hgt * 0.5 : 0), 0, 0, TAU); ctx.fill(); }
      }
    }
    ctx.restore();
  };

  // Difflugia: vase-shaped shell built from mineral grains; colors come from the grains it collected.
  DRAW.difflugia = function (ctx, o, P, L) {
    var sp = o.sp, a = sp.len * o.size * 0.5, w = sp.wid * o.size * 0.5, shell = o.mem.shell || ['#b9a27c'];
    ctx.fillStyle = P.dark ? 'rgba(170,150,120,0.35)' : 'rgba(162,146,119,0.6)'; ctx.strokeStyle = P.dark ? '#d8c8a8' : '#5c4f3a'; ctx.lineWidth = lw(P, 1.3);
    ctx.beginPath(); ctx.moveTo(a, -w * 0.35); ctx.quadraticCurveTo(a * 0.6, -w * 0.4, a * 0.3, -w * 0.9); ctx.quadraticCurveTo(-a * 0.6, -w * 1.25, -a, 0); ctx.quadraticCurveTo(-a * 0.6, w * 1.25, a * 0.3, w * 0.9); ctx.quadraticCurveTo(a * 0.6, w * 0.4, a, w * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (P.lod > 0) {
      var n = P.lod > 1 ? 60 : 24;
      for (var i = 0; i < n; i++) {
        var t = hash(o.id * 31 + i), u = hash(o.id * 17 + i * 3) * 2 - 1;
        var x = a * 0.9 - t * a * 1.85, half = w * (x > a * 0.3 ? 0.4 : Math.sqrt(Math.max(0, 1 - Math.pow((x + a * 0.15) / (a * 1.05), 2))) * 1.05);
        ctx.fillStyle = shell[i % shell.length]; dot(ctx, x, u * half * 0.92, Math.max(w * 0.07, lw(P, 1.5)));
      }
      // stored grains inside, ready for the daughter shell
      var st = o.mem.store || [];
      for (var g = 0; g < st.length; g++) { ctx.fillStyle = st[g]; dot(ctx, -a * 0.3 + (g % 4) * a * 0.12, (Math.floor(g / 4) - 1.5) * w * 0.18, w * 0.06); }
      ctx.fillStyle = P.dark ? 'rgba(220,230,220,0.35)' : 'rgba(200,210,200,0.75)';
      for (var q = 0; q < 2; q++) { ctx.beginPath(); ctx.ellipse(a * 1.15 + q * 10, (q - 0.5) * w * 0.3, a * 0.22 + Math.sin(P.t * 0.3 + q) * a * 0.06, w * 0.09, 0, 0, TAU); ctx.fill(); }
    }
  };

  DRAW.actinosphaerium = function (ctx, o, P, L) {
    var sp = o.sp, r = sp.len * o.size * 0.5, axo = (sp.b.axo || 200) * (o.mem.axo !== undefined ? o.mem.axo : 1);
    // axopods
    if (axo > 5) {
      ctx.strokeStyle = P.dark ? 'rgba(240,240,220,0.7)' : 'rgba(110,105,85,0.7)'; ctx.lineWidth = lw(P, 1.1);
      ctx.beginPath();
      for (var i = 0; i < 44; i++) { var a = i / 44 * TAU + o.id; var l = axo * (0.85 + 0.15 * hash(o.id + i)); ctx.moveTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); ctx.lineTo(Math.cos(a) * (r + l), Math.sin(a) * (r + l)); }
      ctx.stroke();
      if (P.lod > 1) { ctx.fillStyle = 'rgba(120,110,90,0.5)'; for (var g = 0; g < 44; g += 2) { var aa = g / 44 * TAU + o.id; dot(ctx, Math.cos(aa) * (r + axo * 0.5), Math.sin(aa) * (r + axo * 0.5), 3); } }
    }
    ctx.fillStyle = P.dark ? 'rgba(240,240,220,0.2)' : 'rgba(236,233,218,0.85)'; ctx.strokeStyle = P.dark ? 'rgba(240,240,220,0.7)' : 'rgba(110,105,85,0.8)'; ctx.lineWidth = lw(P, 1.2);
    dot(ctx, 0, 0, r); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    if (P.lod > 0) { // foamy vacuolated cytoplasm
      ctx.strokeStyle = P.dark ? 'rgba(240,240,220,0.3)' : 'rgba(110,105,85,0.35)'; ctx.lineWidth = lw(P, 0.8);
      var n = P.lod > 1 ? 40 : 16;
      for (var k = 0; k < n; k++) { var ang = hash(o.id + k * 5) * TAU, d = Math.sqrt(hash(o.id * 3 + k)) * r * 0.8; ctx.beginPath(); ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, r * 0.1, 0, TAU); ctx.stroke(); }
      if (o.mem.meal) meal(ctx, o, P, 0, 0, 0.8);
    }
  };

  /* Field-guide portrait: draw one organism centered in a small canvas. */
  DZ.drawPortrait = function (canvas, spId, opts) {
    var sp = DZ.SPECIES_BY_ID[spId]; if (!sp) return;
    opts = opts || {};
    var ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height, dark = !!opts.dark;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    var ext = sp.len + 2 * ((sp.b.axo || 0)) + (sp.id === 'vorticella_convallaria' ? sp.b.stalk * 0.45 : 0) + (sp.b.neck ? sp.b.neck * 0.5 : 0);
    var fake = { id: sp.index + 1, sp: sp, x: 0, y: 0, h: 0, state: 'swim', contract: 1, ext: 1, att: null, size: 1, phase: 1, alive: true, sinceDiv: 0,
      mem: { neck: 0.5, neckA: 0.3, axo: 1, cells: 7, pig: 1, tric: 1, shell: ['#b9a27c', '#9d8a6a', '#c8b796', '#8c7b60'], store: [], arc: 'ok', gas: 0 } };
    var s = Math.min(w, h) * 0.8 / Math.max(ext, sp.wid * 1.6);
    var P = { s: s, lod: 2, dark: dark, t: opts.t || 0 };
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.scale(s, s);
    if (sp.b.neck) ctx.translate(-sp.b.neck * 0.25, 0);
    if (sp.b.mode === 'sessile') {
      if (sp.id === 'vorticella_convallaria') { var stl = sp.b.stalk * 0.45; ctx.rotate(-Math.PI / 2); ctx.translate(-(sp.len + stl) / 2, 0); drawStalk(ctx, stl, fake, P); ctx.translate(stl + sp.len / 2, 0); }
      fake.att = { x: 0, y: 0, nx: 1, ny: 0 }; DRAW[sp.draw](ctx, fake, P, sp.len);
    } else DRAW[sp.draw](ctx, fake, P, sp.len);
    ctx.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
