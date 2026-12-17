/* Drop Zoo — student app controller (DOM). */
(function () {
  'use strict';
  var DZ = window.DZ, L = DZ.Learning;
  var KEY = { profile: 'dropzoo.profile.v1', tank: 'dropzoo.tank.v1', home: 'dropzoo.home.v1', cls: 'dropzoo.class.v1', mission: 'dropzoo.mission.v1' };
  var W = DZ.TANK.W, H = DZ.TANK.H;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function words(s) { return (s || '').trim().split(/\s+/).filter(Boolean).length; }
  function fmtTime(h) { h = ((h % 24) + 24) % 24; var hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm; }
  function sp(id) { return DZ.SPECIES_BY_ID[id]; }
  function spotOf(s, id) { for (var i = 0; i < s.spots.length; i++) if (s.spots[i].id === id) return s.spots[i]; return null; }
  function evPill(ev) { return '<span class="pill ev-' + ev + '" title="' + esc(DZ.EVIDENCE[ev]) + '">' + ev + '</span>'; }

  /* ---------------------------- state ---------------------------- */
  var P, sim, R, M = null;
  var tool = 'look', missionTools = {};
  var opt = { chem: 'salt', big: false, strong: false, addSp: 'paramecium_caudatum', grain: '#3fa9f5', place: 'heater', overlay: null };
  var follow = false, speedIdx = 3, lastPanel = 0, lastGraph = 0, lastSave = Date.now(), tickerQ = [];
  var SPEEDS = [
    { id: 'pause', label: '⏸', title: 'Pause (space)' },
    { label: '¼×', slow: 0.25, title: 'Slow motion' }, { label: '½×', slow: 0.5, title: 'Half speed' }, { label: '1×', slow: 1, title: 'Real time' }, { label: '4×', slow: 4, title: 'Four times faster' },
    { label: '1 min/s', warp: 60, title: 'Time-lapse: 1 minute each second' }, { label: '10 min/s', warp: 600, title: 'Time-lapse: 10 minutes each second' }, { label: '1 h/s', warp: 3600, title: 'Time-lapse: 1 hour each second' }
  ];

  /* ------------------------- class config ------------------------- */
  function readClassConfig() {
    var m = location.hash.match(/class=([^&]+)/), cfg = null;
    if (m) {
      try { cfg = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))); save(KEY.cls, cfg); } catch (e) { toast('That class link did not work. Ask your teacher for a new one.', 'bad'); }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file:// */ }
    }
    if (!cfg) cfg = load(KEY.cls);
    DZ.setClassConfig(cfg);
    return cfg;
  }
  function cls() { return DZ.classConfig || {}; }
  function allowedSpecies() { var c = cls(); return DZ.SPECIES.filter(function (s) { return !c.species || c.species.indexOf(s.id) >= 0; }); }
  function allowedMissions() { var c = cls(); return DZ.MISSIONS.filter(function (m) { return !c.missions || c.missions.indexOf(m.id) >= 0; }); }

  /* ---------------------------- tank ---------------------------- */
  function sampleHabitat(habId) {
    var s = new DZ.Sim({ habitat: habId, seed: (Math.random() * 1e9) | 0 });
    allowedSpecies().forEach(function (q) {
      var w = q.habitats[habId]; if (!w) return;
      var n = Math.round(w * (1.2 + 5 / Math.sqrt(Math.max(1, q.len / 50))) * (0.75 + Math.random() * 0.5));
      if (q.len >= 700) n = Math.min(n, 4);
      s.addMany(q.id, n);
    });
    s.rebuildGrid();
    return s;
  }
  function setSim(s) {
    sim = s; R.setSim(s); R.selected = null; follow = false;
    sim.on(onSimEvent);
    applySpeed(speedIdx);
    $('habName').textContent = DZ.HABITAT_BY_ID[sim.habitat].short;
  }
  function saveAll() {
    lastSave = Date.now();
    save(KEY.profile, P);
    if (!save(KEY.tank, sim.toJSON())) { sim.history = sim.history.slice(-100); save(KEY.tank, sim.toJSON()); }
    save(KEY.mission, M ? M.toJSON() : null);
  }

  /* --------------------------- events --------------------------- */
  function onSimEvent(ev, o) {
    if (M) M.onEvent(ev, sim);
    if (ev.type === 'death' && o.pet) {
      var why = ev.why || 'unknown causes';
      toast('😢 Your pet <b>' + esc(o.name) + '</b> died: ' + esc(why) + '. ' + deathTip(why), 'bad', 9000);
      var pet = P.pets.filter(function (p) { return p.id === o.id; })[0]; if (pet) { pet.died = Date.now(); pet.why = why; }
    }
    if (ev.type === 'eaten' && o.pet) {
      toast('😱 Your pet <b>' + esc(o.name) + '</b> was eaten by ' + esc(sp(ev.by).name) + '. That is pond life!', 'bad', 8000);
      var pt = P.pets.filter(function (p) { return p.id === o.id; })[0]; if (pt) { pt.died = Date.now(); pt.why = 'eaten by ' + sp(ev.by).name; }
    }
    if (ev.spot) {
      var s = sp(ev.species), spot = spotOf(s, ev.type);
      if (spot) tickerQ.push({ html: '<b>' + esc(s.name) + '</b> — ' + esc(spot.label) + (ev.extra && typeof ev.extra === 'string' && ev.type === 'avoid' ? ' (' + esc(causeWord(ev.extra)) + ')' : ''), org: ev.org, spot: true });
    }
    if (ev.type === 'divide' && o.pet) tickerQ.push({ html: '★ <b>' + esc(o.name) + '</b> divided into two!', org: ev.org });
  }
  function causeWord(c) { return { touch: 'touched', chem: 'chemical', kcl: 'potassium', temp: 'temperature', o2: 'oxygen', light: 'light', obstacle: 'bumped into something', spont: 'all by itself' }[c] || c; }
  function deathTip(why) {
    if (/cold|hot/.test(why)) return 'Check the temperature tool: every species has a range it can survive.';
    if (/oxygen/.test(why)) return 'Oxygen matters. Try the air pump, or see the oxygen map.';
    if (/salt/.test(why)) return 'Too much salt pulls water out of freshwater cells.';
    if (/starved/.test(why)) return 'It ran out of food. Add the food it eats (see the Field Guide).';
    if (/light/.test(why)) return 'Some pigmented cells are hurt by bright light.';
    if (/darkness/.test(why)) return 'This one needs light to live.';
    return '';
  }

  /* ---------------------------- XP UI ---------------------------- */
  function giveXP(res, text) {
    if (res && res.xp) toast('<span class="xpn">+' + res.xp + ' XP</span>' + text, 'xp');
    else if (text && res && res.xp === 0 && res.first === false) toast(text);
    if (res && res.leveledUp) levelUp(res.level);
    updateLevel();
  }
  function updateLevel() {
    var lv = L.level(P), nx = L.nextLevel(P);
    $('lvIcon').textContent = lv.icon; $('lvName').textContent = lv.name;
    $('lvXP').textContent = P.xp + ' XP' + (nx ? ' · ' + (nx.xp - P.xp) + ' to ' + nx.name : '');
    var lo = lv.xp, hi = nx ? nx.xp : lv.xp + 1;
    $('xpFill').style.width = (nx ? Math.min(100, (P.xp - lo) / (hi - lo) * 100) : 100) + '%';
    buildTools();
  }
  function levelUp(lv) {
    confetti();
    var tools = DZ.TOOLS.filter(function (t) { return t.level === lv.id; }).map(function (t) { return t.icon + ' ' + t.name; });
    var ms = allowedMissions().filter(function (m) { return m.level === lv.id; }).map(function (m) { return '🎯 ' + m.title; });
    modal('Level up!', '<div style="text-align:center"><div style="font-size:64px">' + lv.icon + '</div><h2>You are now a ' + esc(lv.name) + '!</h2>' +
      '<p class="muted">New Field Guide pages are open for every species.</p>' +
      (tools.length ? '<h3>New tools</h3><p>' + tools.map(esc).join('<br>') + '</p>' : '') +
      (ms.length ? '<h3>New missions</h3><p>' + ms.map(esc).join('<br>') + '</p>' : '') +
      '<button class="btn primary" data-act="closeModal">Keep exploring</button></div>', { narrow: true });
  }

  /* ---------------------------- toasts ---------------------------- */
  function toast(html, kind, ms) {
    var d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.innerHTML = html;
    $('toasts').appendChild(d);
    while ($('toasts').children.length > 4) $('toasts').removeChild($('toasts').firstChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ms || 4200);
  }
  function confetti() {
    var c = $('confetti'), ctx = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
    var bits = []; for (var i = 0; i < 160; i++) bits.push({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 12 - 2, c: ['#3fd0b6', '#ffd23f', '#ff7eb6', '#5cb8ff', '#b28cff'][i % 5], r: Math.random() * 6 + 3, a: Math.random() * 6 });
    var t0 = performance.now();
    (function frame(t) {
      ctx.clearRect(0, 0, c.width, c.height);
      bits.forEach(function (b) { b.vy += 0.35; b.x += b.vx; b.y += b.vy; b.a += 0.2; ctx.fillStyle = b.c; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.fillRect(-b.r, -b.r / 2, b.r * 2, b.r); ctx.restore(); });
      if (t - t0 < 2600) requestAnimationFrame(frame); else ctx.clearRect(0, 0, c.width, c.height);
    })(t0);
  }

  /* ---------------------------- modal ---------------------------- */
  function modal(title, html, o) {
    o = o || {};
    $('modalRoot').innerHTML = '<div class="modal-back" data-act="' + (o.sticky ? '' : 'closeModalBack') + '"><div class="modal ' + (o.narrow ? 'narrow' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<header><h2>' + title + '</h2>' + (o.sticky ? '' : '<button class="close" data-act="closeModal" aria-label="Close">✕</button>') + '</header><div class="body" id="modalBody">' + html + '</div></div></div>';
    var f = $('modalRoot').querySelector('input[type=text], textarea') || $('modalRoot').querySelector('.close, button.primary'); if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 30);
  }
  function closeModal() { $('modalRoot').innerHTML = ''; }

  /* ---------------------------- top bar ---------------------------- */
  function buildTimebar() {
    $('timebar').innerHTML = SPEEDS.map(function (s, i) { return '<button data-speed="' + i + '" title="' + esc(s.title) + '" class="' + (s.warp ? 'warp' : '') + '">' + s.label + '</button>'; }).join('');
    $('timebar').addEventListener('click', function (e) { var b = e.target.closest('[data-speed]'); if (b) applySpeed(+b.dataset.speed); });
  }
  function applySpeed(i) {
    var s = SPEEDS[i];
    if (s.id === 'pause') { sim.paused = !sim.paused; }
    else { speedIdx = i; sim.paused = false; sim.slow = s.slow || 1; sim.warp = s.warp || 1; }
    var btns = $('timebar').children;
    for (var k = 0; k < btns.length; k++) btns[k].classList.toggle('on', k === 0 ? sim.paused : (!sim.paused && k === speedIdx));
  }
  function updateClock() {
    var h = sim.clockHours(), day = Math.floor(h / 24) + 1, night = sim.env.overhead.cycle && sim.env.isNight();
    $('clock').textContent = (night ? '🌙' : '☀️') + ' Day ' + day + ' · ' + fmtTime(h);
    $('nightBadge').style.display = night ? 'block' : 'none';
  }

  /* ---------------------------- tools ---------------------------- */
  function toolOpen(id) { return L.toolUnlocked(P, id) || missionTools[id]; }
  function buildTools() {
    $('tools').innerHTML = DZ.TOOLS.map(function (t) {
      var open = toolOpen(t.id);
      return '<button class="tool ' + (t.id === tool ? 'on ' : '') + (open ? '' : 'locked ') + (missionTools[t.id] ? 'mission-hint' : '') + '" data-tool="' + t.id + '" title="' + esc(t.name + ' — ' + (open ? t.tip : 'Unlocks at ' + levelName(t.level))) + '"><span class="ic">' + t.icon + '</span>' + esc(t.name) + '</button>';
    }).join('');
  }
  function levelName(id) { var l = L.levels().filter(function (x) { return x.id === id; })[0]; return l ? l.name : id; }
  function setTool(id) {
    if (!toolOpen(id)) { toast('🔒 ' + esc(DZ.TOOL_BY_ID[id].name) + ' unlocks at <b>' + esc(levelName(DZ.TOOL_BY_ID[id].level)) + '</b>. Spot behaviors, read the Field Guide and do missions to earn XP.'); return; }
    tool = id; buildTools(); renderPanel(true);
    $('tank').className = id === 'look' ? 'look' : '';
    var t = DZ.TOOL_BY_ID[id]; hint(t.icon + ' ' + t.tip);
    if (id === 'overlay' && !opt.overlay) { opt.overlay = 'o2'; R.overlay = 'o2'; missionTool('overlay', { overlay: 'o2' }); }
    if (id !== 'ruler') R.ruler = null;
  }
  var hintTimer = 0;
  function hint(text) { var h = $('hint'); h.textContent = text; h.style.display = 'block'; clearTimeout(hintTimer); hintTimer = setTimeout(function () { h.style.display = 'none'; }, 6000); }
  function missionTool(name, info) { if (M) M.onTool(name, info || {}, sim); }

  /* ---------------------------- panel ---------------------------- */
  function renderPanel(force) {
    var html = '';
    if (M) html += missionBox();
    if (R.selected && (R.selected.alive || R.selected.dead)) html += inspector(R.selected);
    else html += toolBox();
    $('panel').innerHTML = html;
    var pc = $('panel').querySelector('canvas.portrait');
    if (pc && R.selected) { pc.width = pc.clientWidth * 2; pc.height = 300; DZ.drawPortrait(pc, R.selected.sp.id, { dark: R.mode === 'dark', t: sim.t }); }
    lastPanel = performance.now();
  }
  function refreshLive() { // cheap update of numbers without rebuilding inputs
    var live = $('live'); if (live && R.selected) live.innerHTML = liveInfo(R.selected);
    var ml = $('missionLive'); if (ml && M) ml.innerHTML = missionLive();
    var ov = $('overview'), nowMs = Date.now();
    if (ov && nowMs - (refreshLive.ovT || 0) > 2000 && !ov.matches(':hover') && !ov.contains(document.activeElement)) { refreshLive.ovT = nowMs; var tmp = document.createElement('div'); tmp.innerHTML = tankOverview(); ov.innerHTML = tmp.firstChild.innerHTML; }
  }

  function toolBox() {
    var t = DZ.TOOL_BY_ID[tool], env = sim.env, h = '<h2>' + t.icon + ' ' + esc(t.name) + '</h2><p class="muted small">' + esc(t.tip) + '</p>';
    switch (tool) {
      case 'look':
        h += '<div class="card small">✨ <b>Sparkles</b> appear when a critter does something scientists have studied. Click it while it sparkles to log what you saw and earn XP.</div>';
        h += '<label class="row small"><input type="checkbox" data-set="easy" ' + (R.easy ? 'checked' : '') + '> Make tiny critters easier to see</label>';
        h += tankOverview(); break;
      case 'poke':
        h += '<div class="row"><button class="btn ' + (!opt.strong ? 'on' : '') + '" data-act="strong" data-v="0">Gentle</button><button class="btn ' + (opt.strong ? 'on' : '') + '" data-act="strong" data-v="1">Strong</button></div>';
        h += '<p class="small muted">Click right on a cell. Try the very front, then the very back. Zoom in (scroll) for better aim.</p>'; break;
      case 'tap':
        h += '<div class="row"><button class="btn" data-act="tap" data-v="0">✊ Gentle tap</button><button class="btn" data-act="tap" data-v="1">💥 Strong tap</button></div>';
        h += '<h3>Auto-tap</h3><div class="row">' + [0, 10, 30, 60].map(function (s) { var on = s === 0 ? !sim.autoTap : sim.autoTap && sim.autoTap.interval === s; return '<button class="btn sm ' + (on ? 'on' : '') + '" data-act="autotap" data-v="' + s + '">' + (s ? 'every ' + s + ' s' : 'off') + '</button>'; }).join('') + '</div>';
        h += '<label class="row small"><input type="checkbox" data-set="autoStrong" ' + (sim.autoTap && sim.autoTap.strength ? 'checked' : '') + '> Auto-taps are strong</label>';
        h += '<p class="small muted">Taps so far: ' + sim.tapLog.length + '</p>'; break;
      case 'pipette':
        h += '<div class="grid2">' + DZ.CHEMS.map(function (c) {
          var lock = c.level && !L.atLeast(P, c.level) && !(M && M.def.tools.indexOf('pipette') >= 0 && missionNeedsChem(c.id));
          return '<button class="btn chem sm ' + (opt.chem === c.id ? 'on' : '') + '" data-act="chem" data-v="' + c.id + '" ' + (lock ? 'disabled title="Unlocks at ' + esc(levelName(c.level)) + '"' : 'title="' + esc(c.tip) + '"') + '><i style="background:' + c.color + '"></i>' + esc(c.name) + (lock ? ' 🔒' : '') + '</button>';
        }).join('') + '</div>';
        var cc = DZ.CHEM_BY_ID[opt.chem]; h += '<p class="small">' + esc(cc.tip) + '</p>';
        h += '<div class="row"><button class="btn sm ' + (!opt.big ? 'on' : '') + '" data-act="big" data-v="0">Small drop</button><button class="btn sm ' + (opt.big ? 'on' : '') + '" data-act="big" data-v="1">Big drop</button>' + (cc.field ? '<button class="btn sm" data-act="everywhere">Add everywhere</button>' : '') + '</div>';
        break;
      case 'light':
        var ov = env.overhead;
        h += '<h3>Microscope lamp (above)</h3><div class="row"><label class="small"><input type="checkbox" data-set="ovOn" ' + (ov.on ? 'checked' : '') + '> On</label>' + colorSelect('ovColor', ov.color) + '</div>';
        h += '<label class="field">Brightness<input type="range" min="0.05" max="1.5" step="0.05" value="' + ov.intensity + '" data-set="ovI"></label>';
        h += '<label class="row small"><input type="checkbox" data-set="cycle" ' + (ov.cycle ? 'checked' : '') + '> Natural day and night (sunrise 5:30, sunset 20:30)</label>';
        ['left', 'right'].forEach(function (side) {
          var l = env.side[side];
          h += '<h3>Side lamp — ' + side + '</h3><div class="row"><label class="small"><input type="checkbox" data-set="side_' + side + '" ' + (l ? 'checked' : '') + '> On</label>' + colorSelect('sideColor_' + side, l ? l.color : 'white') + '</div>';
          h += '<label class="field">Brightness<input type="range" min="0.05" max="1.2" step="0.05" value="' + (l ? l.intensity : 0.3) + '" data-set="sideI_' + side + '"></label>';
        });
        h += '<h3>Spotlight</h3><div class="row"><label class="small"><input type="checkbox" data-set="spot" ' + (env.spot ? 'checked' : '') + '> On (click the tank to move it)</label>' + colorSelect('spotColor', env.spot ? env.spot.color : 'white') + '</div>';
        h += '<h3>Shade card</h3><div class="row">' + [['none', 'None'], ['left', 'Left half'], ['right', 'Right half']].map(function (s) { return '<button class="btn sm ' + ((env.shade || 'none') === s[0] ? 'on' : '') + '" data-act="shade" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>';
        break;
      case 'add':
        h += '<p class="small">Pick a critter, then click in the tank (Shift-click adds 5).</p><div class="cards" style="grid-template-columns:repeat(2,1fr)">' + allowedSpecies().map(function (s) {
          return '<button class="sp-card ' + (opt.addSp === s.id ? 'on' : '') + '" data-act="addSp" data-v="' + s.id + '" style="' + (opt.addSp === s.id ? 'border-color:var(--accent)' : '') + '"><canvas data-portrait="' + s.id + '" width="220" height="120"></canvas><div class="nm">' + esc(s.name) + '</div><div class="nk">' + esc(s.nick) + ' · ' + sim.countSpecies(s.id) + '</div></button>';
        }).join('') + '</div><div class="row" style="margin-top:8px"><button class="btn" data-act="add10">Add 10 at random</button></div>';
        break;
      case 'stir':
        h += '<button class="btn primary" data-act="stir">🌀 Stir the tank</button><p class="small muted">Stirring mixes the water and knocks loose some attached critters. Watch the testate amoebae!</p>'; break;
      case 'camera':
        h += '<button class="btn primary" data-act="snap">📷 Take a snapshot</button><p class="small muted">Your picture and note go into your journal. Zoom in on something interesting first!</p>'; break;
      case 'temp':
        h += '<label class="field">Room temperature: <b id="roomT">' + env.room + ' °C</b><input type="range" min="2" max="38" step="1" value="' + env.room + '" data-set="room"></label>';
        h += '<h3>Place with a click</h3><div class="row"><button class="btn sm ' + (opt.place === 'heater' ? 'on' : '') + '" data-act="place" data-v="heater">♨️ Heater (+12 °C)</button><button class="btn sm ' + (opt.place === 'ice' ? 'on' : '') + '" data-act="place" data-v="ice">🧊 Ice (−12 °C)</button><button class="btn sm" data-act="clearHeat">Remove all</button></div>';
        h += '<h3>Gradient bar</h3><label class="row small"><input type="checkbox" data-set="tgrad" ' + (env.tgrad ? 'checked' : '') + '> Cold on the left, warm on the right</label>';
        if (env.tgrad) h += '<div class="grid2"><label class="field">Left °C<input type="number" min="2" max="40" value="' + env.tgrad.left + '" data-set="tgL"></label><label class="field">Right °C<input type="number" min="2" max="40" value="' + env.tgrad.right + '" data-set="tgR"></label></div>';
        break;
      case 'electro':
        var el = env.electrodes;
        h += '<label class="row"><input type="checkbox" data-set="elOn" ' + (el.on ? 'checked' : '') + '> Electrodes on</label>';
        h += '<label class="field">Field strength: <b id="elV">' + el.V + ' V/cm</b><input type="range" min="0.5" max="10" step="0.5" value="' + el.V + '" data-set="elV"></label>';
        h += '<div class="row"><button class="btn sm ' + (el.polarity > 0 ? 'on' : '') + '" data-act="pol" data-v="1">− on the right</button><button class="btn sm ' + (el.polarity < 0 ? 'on' : '') + '" data-act="pol" data-v="-1">− on the left</button></div>';
        h += '<p class="small muted">The − electrode is the cathode; + is the anode.</p>'; break;
      case 'ruler':
        h += '<p>Drag across the tank to measure.</p>' + (R.ruler ? '<div class="card">Last measurement: <b>' + Math.round(Math.hypot(R.ruler.x2 - R.ruler.x1, R.ruler.y2 - R.ruler.y1)) + ' µm</b></div>' : '') + '<p class="small muted">1 mm = 1000 µm. A Paramecium is about 200 µm long.</p>'; break;
      case 'overlay':
        h += '<div class="grid2">' + ['none'].concat(Object.keys(DZ.OVERLAYS)).map(function (k) { var lab = k === 'none' ? 'Off' : DZ.OVERLAYS[k].label; return '<button class="btn sm ' + ((opt.overlay || 'none') === k ? 'on' : '') + '" data-act="overlay" data-v="' + k + '">' + esc(lab) + '</button>'; }).join('') + '</div>'; break;
      case 'oxygen':
        h += '<label class="row"><input type="checkbox" data-set="sealed" ' + (env.sealed ? 'checked' : '') + '> Seal with a coverslip (no air gets in)</label>';
        h += '<label class="row"><input type="checkbox" data-set="pump" ' + (env.pump ? 'checked' : '') + '> Air pump (bubbles)</label>';
        h += '<p class="small muted">Average oxygen: <b>' + Math.round(env.mean('o2')) + '%</b> of air saturation. Use "See the invisible" to map it.</p>'; break;
      case 'thick':
        h += '<label class="field">Thickness: <b id="viscV">' + env.visc.toFixed(1) + '×</b> slower swimming<input type="range" min="1" max="5" step="0.5" value="' + env.visc + '" data-set="visc"></label><p class="small muted">Methyl cellulose makes water syrupy. Luckinbill (1973) used it to slow predators and prey.</p>'; break;
      case 'yeast': h += '<p>Click to drop Congo-red stained yeast. Paramecium will eat it; zoom in on one to watch its food vacuoles change from red to blue as they turn acidic.</p>'; break;
      case 'irritant': h += '<p>Click right next to a Stentor roeseli (or any attached critter) to puff irritating particles at it. Try puffing the same one again and again.</p>'; break;
      case 'scalpel': h += '<p>Click a Stentor coeruleus to cut it in two. Each piece needs part of the bead-like macronucleus. Warp time and check back in about 8 hours.</p>'; break;
      case 'grains':
        h += '<div class="row">' + ['#3fa9f5', '#ff5aa5', '#ffd23f', '#5fe05f', '#ffffff'].map(function (c) { return '<button class="btn sm ' + (opt.grain === c ? 'on' : '') + '" data-act="grain" data-v="' + c + '"><span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:' + c + '"></span></button>'; }).join('') + '</div><p class="small">Click the mud to sprinkle colored glass. Difflugia that forage there store the grains and use them to build their daughter’s shell (Verworn 1888).</p>'; break;
    }
    return '<div class="card" style="margin-top:0">' + h + '</div>' + (tool !== 'look' ? tankOverview() : '');
  }
  function missionNeedsChem(id) { var mid = M && M.def.id; return (mid === 'virus' && id === 'virus') || (mid === 'amoeba' && id === 'pep'); }
  function colorSelect(key, val) {
    return '<select data-set="' + key + '" style="width:auto">' + ['white', 'blue', 'green', 'red'].map(function (c) { return '<option value="' + c + '" ' + (c === val ? 'selected' : '') + '>' + c + ' filter</option>'; }).join('') + '</select>';
  }
  function tankOverview() {
    var hab = DZ.HABITAT_BY_ID[sim.habitat], counts = {};
    sim.orgs.forEach(function (o) { if (o.alive) counts[o.sp.id] = (counts[o.sp.id] || 0) + 1; });
    var ids = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
    var pets = P.pets.filter(function (p) { return !p.died; });
    var h = '<div id="overview"><h3>In this tank</h3><p class="small muted">' + esc(hab.name) + '. ' + esc(hab.blurb) + '</p>';
    h += ids.length ? '<div class="small">' + ids.map(function (id) { return '<div class="row" style="justify-content:space-between"><span>' + esc(sp(id).name) + '</span><b>' + counts[id] + '</b></div>'; }).join('') + '</div>' : '<p class="small">Empty! Use ➕ Add critters or start a new tank from a habitat (top left).</p>';
    h += '<h3>My pets</h3>' + (pets.length ? pets.map(function (p) { var o = findOrg(p.id); return '<div class="row small" style="justify-content:space-between"><span>★ ' + esc(p.name) + ' <span class="muted">' + esc(sp(p.sp).name) + '</span></span>' + (o ? '<button class="btn sm" data-act="findPet" data-v="' + p.id + '">Find</button>' : '<span class="muted">in another tank</span>') + '</div>'; }).join('') : '<p class="small muted">Click a critter with 🔎 Look and adopt it!</p>');
    h += '</div>';
    return h;
  }
  function findOrg(id) { for (var i = 0; i < sim.orgs.length; i++) if (sim.orgs[i].id === id && sim.orgs[i].alive) return sim.orgs[i]; return null; }

  /* ---- inspector ---- */
  var STATE_WORDS = { swim: 'swimming', reverse: 'backing up! (avoiding reaction)', turn: 'turning to try a new direction', attached: 'attached and feeding', eating: 'eating a meal', cyst: 'resting inside a tough cyst', repcyst: 'dividing inside a cyst', telotroch: 'swimming free, looking for a new spot', jump: 'jumping!', walk: 'walking along the mud', dead: 'dead' };
  function stateWords(o) {
    var s = o.sp, m = o.mem;
    if (!o.alive) return '💀 Dead' + (o.why ? ': ' + o.why : '');
    if (s.id === 'arcella_vulgaris' && m.arc && m.arc !== 'ok') return { flipped: 'flipped upside down! making gas bubbles…', righting: 'pushing itself right side up', rising: 'floating up on its gas bubbles', floating: 'floating at the surface', sinking: 'sinking back down' }[m.arc];
    if (o.att && o.ext < 0.5) return s.id === 'vorticella_convallaria' ? 'stalk coiled tight (contracted)' : 'contracted into a ball';
    if (s.id === 'lacrymaria_olor' && m.neck > 0.3) return 'stretching its long neck to hunt';
    if (m.regen > 0) return 'regenerating its mouth parts (' + Math.ceil(m.regen / 3600) + ' h left)';
    if (s.id === 'peranema_trichophorum' && o.state === 'walk') return 'gliding along the mud';
    if (s.b.mode === 'crawl') return o.state === 'eating' ? 'engulfing food' : 'crawling on the mud with pseudopods';
    if (s.b.mode === 'float') return o.state === 'eating' ? 'digesting prey' : 'floating, arms out to catch prey';
    return STATE_WORDS[o.state] || o.state;
  }
  function meter(label, val, text, col) {
    val = Math.max(0, Math.min(1, val));
    col = col || (val > 0.66 ? 'var(--good)' : val > 0.33 ? 'var(--accent2)' : 'var(--bad)');
    return '<div class="meter"><div class="lab"><span>' + label + '</span><span>' + text + '</span></div><div class="bar"><i style="width:' + Math.round(val * 100) + '%;background:' + col + '"></i></div></div>';
  }
  function liveInfo(o) {
    var s = o.sp, b = s.b, c = o.att ? o.center() : o, env = sim.env, k = env.idx(c.x, c.y);
    var T = env.tempAt(c.x, c.y), o2 = env.f.o2[k];
    var h = '<div class="state">Now: <b>' + esc(stateWords(o)) + '</b></div>';
    if (!o.alive) return h;
    var tSpan = Math.max(o.tPref - b.tMin, b.tMax - o.tPref);
    h += meter('🌡️ Temperature', 1 - Math.abs(T - o.tPref) / tSpan, T.toFixed(1) + ' °C (likes ~' + Math.round(o.tPref) + ')');
    var o2ok = o2 < b.o2Lo ? o2 / Math.max(1, b.o2Lo) : o2 > b.o2Hi ? Math.max(0, 1 - (o2 - b.o2Hi) / 60) : 1;
    h += meter('🫧 Oxygen', o2ok, Math.round(o2) + '% of air');
    var e = s.life.eat, food = 0, n = 0;
    if (e.bact) { food += Math.min(1, env.f.bact[k] / 1); n++; } if (e.algae) { food += Math.min(1, env.f.algae[k]); n++; } if (e.virus) { food += Math.min(1, env.f.virus[k] * 3); n++; }
    if (e.photo) { food += Math.min(1, env.lightEff(k, DZ.PS_SPEC) / 0.6); n++; }
    if (n) h += meter(e.photo && n === 1 ? '☀️ Light for food' : '🍽️ Food here', food / n, food / n > 0.6 ? 'plenty' : food / n > 0.25 ? 'some' : 'scarce');
    else if (s.life.prey) h += meter('🍽️ Hunger', 1 - Math.min(1, o.energy), o.mem.sated > 0 ? 'full (digesting)' : o.energy < 0.4 ? 'hungry! hunting' : 'hunting');
    h += meter('⚡ Energy', o.energy / 1.0, o.energy >= 1 ? 'ready to divide' : Math.round(o.energy * 100) + '%');
    h += meter('❤️ Health', o.health, o.mem.stress ? '⚠️ ' + o.mem.stress : 'healthy');
    h += '<p class="small muted">Age ' + ageText(o.age) + ' · generation ' + o.gen + ' · ' + (o.size !== 1 ? (o.size > 1 ? 'giant' : 'small') + ' · ' : '') + 'about ' + Math.round(s.len * o.size) + ' µm</p>';
    return h;
  }
  function ageText(sec) { if (sec < 3600) return Math.round(sec / 60) + ' min'; if (sec < 86400) return (sec / 3600).toFixed(1) + ' h'; return (sec / 86400).toFixed(1) + ' days'; }
  function inspector(o) {
    var s = o.sp, h = '<div class="card" style="margin-top:0"><canvas class="portrait"></canvas>';
    h += '<h2 style="margin-top:8px">' + (o.pet ? '★ ' + esc(o.name) + ' <span class="muted small">the ' + esc(s.name) + '</span>' : esc(s.name)) + '</h2>';
    h += '<div class="muted small">“' + esc(s.nick) + '” · ' + esc(s.group) + '</div><div id="live">' + liveInfo(o) + '</div>';
    if (o.alive) {
      if (!o.pet) h += '<div class="row" style="margin-top:8px"><input type="text" id="petName" maxlength="24" placeholder="Give it a name" style="flex:1"><button class="btn primary" data-act="adopt">Adopt</button></div>';
      else h += '<div class="row" style="margin-top:8px"><button class="btn sm" data-act="rename">Rename</button><button class="btn sm" data-act="unpet">Release</button></div>';
      h += '<div class="row" style="margin-top:8px"><button class="btn sm ' + (follow ? 'on' : '') + '" data-act="follow">🎥 ' + (follow ? 'Following' : 'Follow') + '</button><button class="btn sm" data-act="guide" data-v="' + s.id + '">📖 Field Guide</button><button class="btn sm" data-act="deselect">✕</button></div>';
    } else h += '<button class="btn sm" data-act="deselect">Close</button>';
    h += '</div>';
    var seen = s.spots.map(function (p) { var n = P.sightings[s.id + ':' + p.id] || 0; return '<div class="small" style="margin:3px 0">' + (n ? '✅' : '⬜') + ' ' + esc(p.label) + ' ' + evPill(p.ev) + '</div>'; }).join('');
    h += '<h3>Behaviors to spot</h3>' + seen;
    return h;
  }

  /* ---- mission box ---- */
  function missionBox() {
    var d = M.def, pr = M.progress();
    var h = '<div class="card" style="margin-top:0;border-color:var(--accent2)"><div class="small muted">🎯 MISSION · ' + pr.done + '/' + pr.of + ' steps</div><h2>' + esc(d.title) + '</h2>';
    h += '<p class="small"><b>Question:</b> ' + esc(d.question) + '</p><div id="missionLive">' + missionLive() + '</div>';
    h += '<div class="row" style="margin-top:8px"><button class="btn ' + (pr.complete ? 'gold' : '') + '" data-act="cer">✍️ Write up (CER)</button><button class="btn sm" data-act="mRestart">↺ Restart</button><button class="btn sm" data-act="mLeave">Leave</button></div></div>';
    return h;
  }
  function missionLive() {
    var d = M.def, h = '<ul class="steps">' + d.steps.map(function (s, i) { return '<li class="' + (M.stepDone[i] ? 'done ' : '') + (s.optional ? 'opt' : '') + '"><div class="ck">' + (M.stepDone[i] ? '✓' : '') + '</div><span>' + esc(s.text) + '</span></li>'; }).join('') + '</ul>';
    if (M.rows.length) h += '<div class="small muted">Data (recorded automatically)</div>' + dataTable(M.def.record.cols, M.rows.slice(-12));
    return h;
  }
  function dataTable(cols, rows) {
    return '<div class="tablewrap"><table class="data"><tr>' + cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' + rows.map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  }

  /* --------------------------- actions --------------------------- */
  var ACT = {
    closeModal: closeModal,
    closeModalBack: function (el, v, e) { if (e.target === el) closeModal(); },
    strong: function (el, v) { opt.strong = v === '1'; renderPanel(); },
    tap: function (el, v) { sim.tap(v === '1'); missionTool('tap', { strong: v === '1' }); renderPanel(); },
    autotap: function (el, v) { var s = +v; sim.autoTap = s ? { interval: s, strength: sim.autoTap ? sim.autoTap.strength : false, next: s } : null; renderPanel(); },
    chem: function (el, v) { opt.chem = v; renderPanel(); },
    big: function (el, v) { opt.big = v === '1'; renderPanel(); },
    everywhere: function () { var c = DZ.CHEM_BY_ID[opt.chem]; sim.env.addEverywhere(c.field, c.amount * 0.5); missionTool('pipette', { chem: c.id, x: W / 2, y: H / 2, everywhere: true }); toast('Added ' + esc(c.name) + ' to the whole tank.'); },
    shade: function (el, v) { sim.env.shade = v === 'none' ? null : v; sim.env.lightDirty = true; missionTool('lamp'); renderPanel(); },
    addSp: function (el, v) { opt.addSp = v; renderPanel(); },
    add10: function () { var n = sim.addMany(opt.addSp, 10).length; missionTool('add', { sp: opt.addSp, n: n }); if (n < 10) toast('The tank is full for that species.'); renderPanel(); },
    stir: function () { sim.stir(); missionTool('stir'); toast('🌀 Swirl!'); },
    snap: snapshot,
    place: function (el, v) { opt.place = v; renderPanel(); },
    clearHeat: function () { sim.env.heaters = []; missionTool('temp'); renderPanel(); },
    pol: function (el, v) { sim.env.electrodes.polarity = +v; missionTool('electrodes'); renderPanel(); },
    overlay: function (el, v) { opt.overlay = v === 'none' ? null : v; R.overlay = opt.overlay; missionTool('overlay', { overlay: opt.overlay }); renderPanel(); },
    grain: function (el, v) { opt.grain = v; renderPanel(); },
    findPet: function (el, v) { var o = findOrg(+v); if (o) { select(o); follow = true; R.cam.zoom = Math.max(R.cam.zoom, 4); renderPanel(); } },
    adopt: function () {
      var o = R.selected, name = ($('petName').value || '').trim().slice(0, 24); if (!o || !o.alive) return;
      if (!name) { toast('Type a name first!'); $('petName').focus(); return; }
      o.pet = true; o.name = name; P.pets.push({ id: o.id, name: name, sp: o.sp.id, adopted: Date.now() });
      var first = P.pets.length === 1, res = first ? L.addXP(P, 10, 'Adopted a pet') : null;
      if (res) { res.xp = 10; giveXP(res, 'Meet ' + esc(name) + '! Keep it healthy: watch its meters.'); } else toast('★ ' + esc(name) + ' adopted!');
      renderPanel();
    },
    rename: function () { var o = R.selected; var n = prompt('New name for ' + o.name + ':', o.name); if (n) { o.name = n.slice(0, 24); P.pets.forEach(function (p) { if (p.id === o.id) p.name = o.name; }); renderPanel(); } },
    unpet: function () { var o = R.selected; o.pet = false; P.pets = P.pets.filter(function (p) { return p.id !== o.id; }); renderPanel(); },
    follow: function () { follow = !follow; if (follow) R.cam.zoom = Math.max(R.cam.zoom, 3); renderPanel(); },
    deselect: function () { R.selected = null; follow = false; renderPanel(); },
    guide: function (el, v) { openGuide(v); },
    cer: openCER,
    mRestart: function () { if (confirm('Restart this mission with a fresh tank? Your data table keeps the earlier runs.')) { M.restart(sim, { visc: sim.env.visc }); afterMissionSetup(); } },
    mLeave: function () { if (confirm('Leave this mission? You can come back to it later from 🎯 Missions.')) leaveMission(); },
    startMission: function (el, v) { startMission(v); },
    tier: function (el, v) { showTier(el.dataset.sp, v); },
    quiz: function (el, v) { openQuiz(v); },
    answer: function (el, v) { answerQuiz(+v); },
    openSpecies: function (el, v) { openGuide(v); },
    guideHome: function () { openGuide(); },
    habitat: function (el, v) { newTank(v); },
    jtab: function (el, v) { openJournal(v); },
    note: addNote,
    download: downloadJournal,
    print: printReport,
    submitCER: submitCER,
    saveDraft: function () { saveCERDraft(); toast('Draft saved.'); },
    settingsSave: settingsSave,
    resetTank: function () { if (confirm('Replace this tank with a fresh sample?')) { closeModal(); chooseHabitat(); } },
    resetAll: function () { var t = prompt('This erases ALL your XP, journal and pets on this computer. Type RESET to confirm.'); if (t === 'RESET') { localStorage.removeItem(KEY.profile); localStorage.removeItem(KEY.tank); localStorage.removeItem(KEY.mission); localStorage.removeItem(KEY.home); location.reload(); } },
    welcomeGo: welcomeGo,
    sightingTicker: function () { }
  };
  function onClickAct(e) {
    var b = e.target.closest('[data-act]'); if (!b || !b.dataset.act) return;
    var f = ACT[b.dataset.act]; if (f) f(b, b.dataset.v, e);
  }
  var SET = {
    easy: function (v) { R.easy = v; P.settings.easy = v; },
    autoStrong: function (v) { if (sim.autoTap) sim.autoTap.strength = v; },
    ovOn: function (v) { sim.env.overhead.on = v; light(); },
    ovColor: function (v) { sim.env.overhead.color = v; light(); },
    ovI: function (v) { sim.env.overhead.intensity = +v; light(); },
    cycle: function (v) { sim.env.overhead.cycle = v; light(); },
    side_left: function (v) { sim.env.side.left = v ? { intensity: 0.3, color: 'white' } : null; light(true); },
    side_right: function (v) { sim.env.side.right = v ? { intensity: 0.3, color: 'white' } : null; light(true); },
    sideColor_left: function (v) { if (!sim.env.side.left) sim.env.side.left = { intensity: 0.3, color: v }; sim.env.side.left.color = v; light(true); },
    sideColor_right: function (v) { if (!sim.env.side.right) sim.env.side.right = { intensity: 0.3, color: v }; sim.env.side.right.color = v; light(true); },
    sideI_left: function (v) { if (sim.env.side.left) sim.env.side.left.intensity = +v; light(); },
    sideI_right: function (v) { if (sim.env.side.right) sim.env.side.right.intensity = +v; light(); },
    spot: function (v) { sim.env.spot = v ? { x: R.cam.x, y: R.cam.y, r: 900, intensity: 1, color: 'white' } : null; light(true); },
    spotColor: function (v) { if (!sim.env.spot) sim.env.spot = { x: R.cam.x, y: R.cam.y, r: 900, intensity: 1, color: v }; sim.env.spot.color = v; light(true); },
    room: function (v) { sim.env.room = +v; var e = $('roomT'); if (e) e.textContent = v + ' °C'; missionTool('temp'); },
    tgrad: function (v) { sim.env.tgrad = v ? { left: 12, right: 36 } : null; missionTool('tgrad'); renderPanel(); },
    tgL: function (v) { if (sim.env.tgrad) sim.env.tgrad.left = +v; missionTool('tgrad'); },
    tgR: function (v) { if (sim.env.tgrad) sim.env.tgrad.right = +v; missionTool('tgrad'); },
    elOn: function (v) { sim.env.electrodes.on = v; missionTool('electrodes'); },
    elV: function (v) { sim.env.electrodes.V = +v; var e = $('elV'); if (e) e.textContent = v + ' V/cm'; missionTool('electrodes'); },
    sealed: function (v) { sim.env.sealed = v; missionTool('seal'); },
    pump: function (v) { sim.env.pump = v; missionTool('pump'); },
    visc: function (v) { sim.env.visc = +v; var e = $('viscV'); if (e) e.textContent = (+v).toFixed(1) + '×'; missionTool('visc'); }
  };
  function light(rebuild) { sim.env.lightDirty = true; missionTool('lamp'); if (rebuild) renderPanel(); }
  function onInputSet(e) {
    var el = e.target, k = el.dataset && el.dataset.set; if (!k || !SET[k]) return;
    var v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'range' && e.type === 'change') return; // ranges update live on input
    if (el.type !== 'range' && e.type === 'input' && el.tagName !== 'INPUT') return;
    SET[k](v);
  }

  /* ---------------------------- canvas ---------------------------- */
  var ptrs = {}, drag = null, pinch = null;
  function worldAt(e) { var r = $('tank').getBoundingClientRect(); return R.toWorld(e.clientX - r.left, e.clientY - r.top); }
  function setupCanvas() {
    var c = $('tank');
    c.addEventListener('pointerdown', function (e) {
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* synthetic or already-released pointer */ }
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(ptrs);
      if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: R.cam.zoom }; drag = null; return; }
      drag = { x: e.clientX, y: e.clientY, cx: R.cam.x, cy: R.cam.y, moved: false, w: worldAt(e), shift: e.shiftKey };
      if (tool === 'ruler') { R.ruler = { x1: drag.w.x, y1: drag.w.y, x2: drag.w.x, y2: drag.w.y }; }
    });
    c.addEventListener('pointermove', function (e) {
      if (ptrs[e.pointerId]) ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pinch) { var ids = Object.keys(ptrs); if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; R.cam.zoom = pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(10, pinch.d); R.clampCam(); } return; }
      if (drag) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 6) drag.moved = true;
        if (tool === 'ruler') { var w = worldAt(e); R.ruler.x2 = w.x; R.ruler.y2 = w.y; return; }
        if (drag.moved) { var s = R.scale(); R.cam.x = drag.cx - dx / s; R.cam.y = drag.cy - dy / s; R.clampCam(); follow = false; c.className = 'grabbing'; }
        return;
      }
      hoverTip(e);
    });
    function up(e) {
      delete ptrs[e.pointerId];
      if (pinch) { if (Object.keys(ptrs).length < 2) pinch = null; drag = null; return; }
      if (!drag) return;
      var d = drag; drag = null; c.className = tool === 'look' ? 'look' : '';
      if (tool === 'ruler') { if (!d.moved) R.ruler = null; renderPanel(); return; }
      if (!d.moved) canvasClick(d.w, d.shift || e.shiftKey);
    }
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; drag = null; pinch = null; });
    c.addEventListener('wheel', function (e) { e.preventDefault(); var r = c.getBoundingClientRect(); R.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    c.addEventListener('pointerleave', function () { $('hoverTip').style.display = 'none'; });
  }
  function pickAt(w, px) { return sim.pick(w.x, w.y, (px || 14) / R.scale()); }
  function hoverTip(e) {
    var tip = $('hoverTip'), w = worldAt(e), o = pickAt(w, 10);
    if (!o) { tip.style.display = 'none'; return; }
    var r = $('tank').getBoundingClientRect();
    tip.style.display = 'block'; tip.style.left = (e.clientX - r.left + 14) + 'px'; tip.style.top = (e.clientY - r.top + 10) + 'px';
    tip.innerHTML = (o.pet ? '★ ' + esc(o.name) + ' · ' : '') + esc(o.sp.name) + (o.flash && sim.t - o.flash.t < 4 ? ' ✨ ' + esc(o.flash.label) : '') + (!o.alive ? ' (dead)' : '');
  }
  function select(o) {
    R.selected = o;
    if (o && o.alive) { var r = L.meet(P, o.sp.id); if (r.xp) giveXP(r, 'New species met: <b>' + esc(o.sp.name) + '</b>'); }
    renderPanel();
  }
  function canvasClick(w, shift) {
    var env = sim.env;
    switch (tool) {
      case 'look':
        // prefer a sparkling critter near the click
        var best = null, bd = 22 / R.scale();
        sim.orgs.forEach(function (o) { if (!o.alive || !o.flash || sim.t - o.flash.t > 4) return; var c = o.att ? o.center() : o, ex = R.exaggeration(o, R.scale()); var d = Math.hypot(c.x - w.x, c.y - w.y) - Math.max(o.sp.len, o.sp.wid) * o.size * 0.5 * ex; if (d < bd) { bd = d; best = o; } });
        if (best) {
          var f = best.flash; best.flash = null;
          var res = L.logSighting(P, best.sp.id, f.id, sim.t), spot = spotOf(best.sp, f.id);
          giveXP(res, (res.first ? '✨ New behavior! ' : '✨ ') + '<b>' + esc(best.sp.name) + '</b>: ' + esc(f.label) + (spot ? ' ' + evPill(spot.ev) : ''));
          if (res.first && spot) setTimeout(function () { toast('📖 ' + esc(spot.label) + ' — source: ' + esc((DZ.REFS[spot.refs[0]] || {}).cite || '').slice(0, 110) + '…', '', 6500); }, 600);
          select(best); return;
        }
        var o = pickAt(w, 14);
        select(o && (o.alive || o.dead) ? o : null); if (!o) follow = false;
        return;
      case 'poke':
        var p = sim.poke(w.x, w.y, opt.strong);
        if (!p) { // allow slightly sloppy clicks
          var near = pickAt(w, 18); if (near && near.alive) { var a = near.axis(), front = Math.hypot(w.x - a.hx, w.y - a.hy) < Math.hypot(w.x - a.tx, w.y - a.ty); sim.mech(near, front ? 'front' : 'back', opt.strong ? 1 : 0.5); p = near; }
        }
        missionTool('poke', { hit: !!p });
        if (!p) hint('Missed! Zoom in and click right on a cell.');
        return;
      case 'tap': sim.tap(opt.strong); missionTool('tap', { strong: opt.strong }); return;
      case 'pipette':
        var c = DZ.CHEM_BY_ID[opt.chem], big = opt.big ? 1.8 : 1;
        if (c.id === 'rinse') { rinse(w.x, w.y, 900 * big); missionTool('rinse', { x: w.x, y: w.y }); }
        else { env.addBlob(c.field, w.x, w.y, c.amount, c.radius * big); missionTool('pipette', { chem: c.id, x: w.x, y: w.y }); }
        sim.ripples.push({ x: w.x, y: w.y, t: sim.t }); return;
      case 'light': if (env.spot) { env.spot.x = w.x; env.spot.y = w.y; light(); } else hint('Turn the spotlight on in the panel, then click to move it.'); return;
      case 'add':
        var n = sim.addMany(opt.addSp, shift ? 5 : 1, w.x, w.y, shift ? 500 : 50).length;
        missionTool('add', { sp: opt.addSp, n: n }); if (!n) toast('The tank is full for that species.'); return;
      case 'temp': env.heaters.push({ x: w.x, y: w.y, dT: opt.place === 'heater' ? 12 : -12 }); if (env.heaters.length > 6) env.heaters.shift(); missionTool('temp'); return;
      case 'yeast': sim.addYeast(w.x, w.y, 30); missionTool('yeast'); return;
      case 'irritant': var hits = sim.irritate(w.x, w.y); sim.ripples.push({ x: w.x, y: w.y, t: sim.t }); missionTool('irritate', { hits: hits.length }); if (!hits.length) hint('Puff right next to a critter.'); return;
      case 'scalpel': var cutO = sim.cut(w.x, w.y); if (!cutO) hint('Click right on a Stentor coeruleus (the big blue trumpet).'); else toast('🔪 Cut! Each piece will try to regenerate. Warp time to watch.'); return;
      case 'grains': if (w.y > env.sedTop(w.x) - 400) { sim.addGrains(w.x, opt.grain); R.speckle = null; missionTool('grains'); } else hint('Click on the mud at the bottom.'); return;
      case 'camera': snapshot(); return;
      default: return;
    }
  }
  function rinse(x, y, r) {
    var env = sim.env, T = DZ.TANK;
    ['salt', 'acid', 'kcl', 'pep', 'lemb', 'virus', 'injury'].forEach(function (n) {
      var f = env.f[n];
      for (var j = 0; j < T.NY; j++) for (var i = 0; i < T.NX; i++) { var dx = (i + 0.5) * T.CELL - x, dy = (j + 0.5) * T.CELL - y; if (dx * dx + dy * dy < r * r) f[j * T.NX + i] *= 0.05; }
    });
  }

  /* ---------------------------- snapshot ---------------------------- */
  function snapshot() {
    var src = $('tank'), c = document.createElement('canvas'), w = 520, h = Math.round(w * src.height / src.width);
    c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h);
    var img = c.toDataURL('image/jpeg', 0.72);
    var sel = R.selected && R.selected.alive ? R.selected : null;
    modal('📷 Snapshot', '<img src="' + img + '" style="max-width:100%;border-radius:10px"><label class="field">Title<input type="text" id="snapTitle" value="' + esc(sel ? (sel.pet ? sel.name + ' the ' : '') + sel.sp.name : DZ.HABITAT_BY_ID[sim.habitat].short + ', day ' + (Math.floor(sim.clockHours() / 24) + 1)) + '"></label>' +
      '<label class="field">What do you notice? What do you wonder? (15+ words earns XP)<textarea id="snapText"></textarea></label><button class="btn primary" id="snapSave">Save to journal</button>', { narrow: true });
    $('snapSave').onclick = function () {
      var imgs = P.journal.filter(function (e) { return e.img; });
      if (imgs.length >= 15) imgs[0].img = null; // keep storage small
      var res = L.addJournal(P, { kind: 'snapshot', title: $('snapTitle').value, text: $('snapText').value, img: img, species: sel ? sel.sp.id : null, simDay: Math.floor(sim.clockHours() / 24) + 1 });
      closeModal(); giveXP(res, 'Snapshot saved to your journal.'); if (!res.xp) toast('📓 Saved. Write 15+ words next time to earn XP.');
      saveAll();
    };
  }

  /* ---------------------------- field guide ---------------------------- */
  var TIERS = ['explorer', 'detective', 'microscopist', 'researcher', 'naturalist'];
  function openGuide(spId) {
    if (!spId) {
      var html = '<p class="muted">Every critter here lives in Wauconda-area waters. Pages unlock as you level up. Click a card.</p><div class="cards">' + allowedSpecies().map(function (s) {
        var seen = s.spots.filter(function (p) { return P.sightings[s.id + ':' + p.id]; }).length;
        return '<button class="sp-card ' + (P.met[s.id] ? '' : 'unmet') + '" data-act="openSpecies" data-v="' + s.id + '"><canvas data-portrait="' + s.id + '" width="300" height="184"></canvas><div class="nm">' + esc(s.name) + '</div><div class="nk">“' + esc(s.nick) + '”</div><div class="seen">' + (P.met[s.id] ? '✅ met · ' : '') + seen + '/' + s.spots.length + ' behaviors</div></button>';
      }).join('') + '</div>';
      modal('📖 Field Guide', html); drawPortraits(); return;
    }
    var s = sp(spId), lvIdx = L.levelIndex(L.level(P).id);
    var h = '<button class="btn sm" data-act="guideHome">← All species</button><div style="display:grid;grid-template-columns:minmax(200px,300px) 1fr;gap:16px;margin-top:10px">';
    h += '<div><canvas data-portrait="' + s.id + '" width="600" height="420" style="width:100%;border-radius:12px;background:radial-gradient(circle,#f4f1e4,#d9d4bd)"></canvas>';
    h += '<h2 style="margin:8px 0 0">' + esc(s.name) + '</h2><div class="muted">“' + esc(s.nick) + '” · ' + esc(s.group) + '</div>';
    h += '<h3>By the numbers</h3><table class="data">' + s.numbers.map(function (n) { return '<tr><td style="text-align:left">' + esc(n[0]) + '</td><td style="text-align:left">' + esc(n[1]) + '</td><td>' + evPill(n[2]) + '</td></tr>'; }).join('') + '</table>';
    h += '<h3>Where to find it near Wauconda</h3><p class="small">' + esc(s.where) + '</p>';
    h += '<h3>Behaviors</h3>' + s.spots.map(function (p) { var n = P.sightings[s.id + ':' + p.id] || 0; return '<div class="small" style="margin:4px 0">' + (n ? '✅' : '⬜') + ' ' + esc(p.label) + ' ' + evPill(p.ev) + (n ? ' <span class="muted">×' + n + '</span>' : '') + '</div>'; }).join('');
    h += '<button class="btn primary" style="margin-top:10px" data-act="quiz" data-v="' + s.id + '">❓ Quiz me</button></div>';
    h += '<div><div class="tabs">' + TIERS.map(function (t, i) { var open = i <= lvIdx; return '<button class="' + (open ? '' : 'locked') + '" data-act="tier" data-sp="' + s.id + '" data-v="' + t + '">' + (open ? '' : '🔒 ') + esc(DZ.LEVELS[i].name) + '</button>'; }).join('') + '</div><div id="tierBox"></div>';
    var refs = {}; s.spots.forEach(function (p) { p.refs.forEach(function (r) { refs[r] = 1; }); });
    h += '<h3>Sources</h3><ol class="refs">' + Object.keys(refs).map(function (k) { var r = DZ.REFS[k]; return r ? '<li>' + esc(r.cite) + (r.url ? ' <a href="' + esc(r.url) + '" target="_blank" rel="noopener">link</a>' : '') + '<br><i>' + esc(r.supports) + '</i></li>' : ''; }).join('') + '</ol>';
    h += '<p class="small muted">Evidence labels: ' + evPill('documented') + ' ' + esc(DZ.EVIDENCE.documented) + ' ' + evPill('simplified') + ' ' + esc(DZ.EVIDENCE.simplified) + ' ' + evPill('estimate') + ' ' + esc(DZ.EVIDENCE.estimate) + '</p></div></div>';
    modal('📖 ' + esc(s.name), h); drawPortraits();
    showTier(s.id, TIERS[Math.min(lvIdx, TIERS.length - 1)]);
  }
  function showTier(spId, tier) {
    var i = TIERS.indexOf(tier), lvIdx = L.levelIndex(L.level(P).id), box = $('tierBox'); if (!box) return;
    var btns = document.querySelectorAll('[data-act="tier"]'); for (var k = 0; k < btns.length; k++) btns[k].classList.toggle('on', btns[k].dataset.v === tier);
    if (i > lvIdx) { box.innerHTML = '<div class="card">🔒 This page opens when you reach <b>' + esc(DZ.LEVELS[i].name) + '</b> (' + L.levels()[i].xp + ' XP). You have ' + P.xp + ' XP.</div>'; return; }
    box.innerHTML = '<div class="tier-text">' + esc(sp(spId).tiers[tier]) + '</div>';
    var r = L.readGuide(P, spId, tier); if (r.xp) giveXP(r, 'Read: ' + esc(sp(spId).name) + ' (' + esc(DZ.LEVELS[i].name) + ' page)');
  }
  function drawPortraits() {
    var cs = document.querySelectorAll('canvas[data-portrait]');
    for (var i = 0; i < cs.length; i++) DZ.drawPortrait(cs[i], cs[i].dataset.portrait, { t: 1 });
  }
  var curQuiz = null;
  function openQuiz(spId) {
    curQuiz = L.makeQuiz(P, spId);
    modal('❓ Quiz: ' + esc(sp(spId).name), '<p style="font-size:17px">' + esc(curQuiz.q) + '</p>' + curQuiz.choices.map(function (c, i) { return '<button class="btn quiz-choice" data-act="answer" data-v="' + i + '">' + esc(c) + '</button>'; }).join('') + '<div id="quizFb"></div>', { narrow: true });
  }
  function answerQuiz(i) {
    if (!curQuiz || curQuiz.answered) return; curQuiz.answered = true;
    var r = L.answerQuiz(P, curQuiz, i), btns = document.querySelectorAll('.quiz-choice');
    for (var k = 0; k < btns.length; k++) { btns[k].disabled = true; if (k === curQuiz.a) btns[k].classList.add('right'); else if (k === i) btns[k].classList.add('wrong'); }
    $('quizFb').innerHTML = '<div class="card">' + (r.right ? '✅ <b>Right!</b> ' : '❌ <b>Not quite.</b> ') + esc(r.why) + '</div><div class="row"><button class="btn" data-act="quiz" data-v="' + curQuiz.sp + '">Another question</button><button class="btn" data-act="openSpecies" data-v="' + curQuiz.sp + '">Back to the guide</button></div>';
    giveXP(r, r.right ? 'Quiz answer correct!' : '');
  }

  /* ---------------------------- missions ---------------------------- */
  function openMissions() {
    var h = '<p class="muted">Each mission recreates a real experiment from a published study. Do the steps, collect data, then write a Claim, Evidence and Reasoning.</p>';
    h += allowedMissions().map(function (m) {
      var open = L.atLeast(P, m.level), st = P.missions[m.id], s = st && st.status === 'submitted' ? '<span class="status-sub">✅ Submitted</span>' : (M && M.def.id === m.id) ? '<span class="status-go">▶ In progress</span>' : '';
      return '<div class="card mission-card ' + (open ? '' : 'locked') + '"><div><div class="t">🎯 ' + esc(m.title) + ' <span class="pill">' + esc(sp(m.species).name) + '</span> ' + s + '</div><div class="small muted">' + esc(m.question) + '</div><div class="small">Based on ' + m.refs.map(function (r) { return esc((DZ.REFS[r].cite || '').split('(')[0].trim() + ' (' + ((DZ.REFS[r].cite.match(/\((\d{4})/) || [])[1] || '') + ')'); }).join('; ') + ' · ' + m.xp + ' XP</div></div>' +
        (open ? '<button class="btn ' + (M && M.def.id === m.id ? '' : 'primary') + '" data-act="startMission" data-v="' + m.id + '">' + (M && M.def.id === m.id ? 'Continue' : st ? 'Redo' : 'Start') + '</button>' : '<span class="small muted">🔒 ' + esc(levelName(m.level)) + '</span>') + '</div>';
    }).join('');
    modal('🎯 Research Missions', h);
  }
  function startMission(id) {
    if (M && M.def.id === id) { closeModal(); return; }
    var def = DZ.MISSION_BY_ID[id];
    if (!M) save(KEY.home, sim.toJSON()); // keep the student's own tank safe
    M = new DZ.MissionRun(def);
    var s = new DZ.Sim({ habitat: def.setup.habitat }); setSim(s);
    M.setup(sim); afterMissionSetup();
    P.missions[id] = P.missions[id] || { status: 'started', started: Date.now() };
    closeModal();
    modal('🎯 ' + esc(def.title), '<p><b>Question:</b> ' + esc(def.question) + '</p><p>' + esc(def.background) + '</p><p class="small muted">Your own tank is saved. It comes back when you leave the mission. Steps and data are in the side panel.</p><button class="btn primary" data-act="closeModal">Let’s go!</button>', { narrow: true });
  }
  function afterMissionSetup() {
    missionTools = {}; M.def.tools.forEach(function (t) { missionTools[t] = true; });
    speedIdx = sim.warp >= 3600 ? 7 : sim.warp >= 600 ? 6 : sim.warp >= 60 ? 5 : 3; applySpeed(speedIdx);
    R.cam = { x: W / 2, y: H / 2, zoom: 1 }; R.overlay = opt.overlay = null; R.selected = null;
    buildTools(); setTool(M.def.tools[1] || 'look');
    $('app').classList.remove('panel-closed');
  }
  function leaveMission() {
    if (M) saveCERDraft();
    M = null; missionTools = {};
    var home = load(KEY.home);
    setSim(home ? DZ.Sim.fromJSON(home) : sampleHabitat('lakewood'));
    localStorage.removeItem(KEY.home);
    buildTools(); setTool('look'); saveAll();
  }
  function cerDraft() { var d = P.missions[M.def.id]; return (d && d.draft) || {}; }
  function saveCERDraft() {
    if (!M) return; var c = $('cerC'); if (!c) return;
    var rec = P.missions[M.def.id] || (P.missions[M.def.id] = { status: 'started' });
    rec.draft = { claim: $('cerC').value, evidence: $('cerE').value, reasoning: $('cerR').value };
  }
  function openCER() {
    var d = M.def, dr = cerDraft(), pr = M.progress();
    var h = '<p><b>Question:</b> ' + esc(d.question) + '</p>' + (pr.complete ? '' : '<div class="card small">⚠️ You have finished ' + pr.done + ' of ' + pr.of + ' required steps. You can save a draft now and submit when the steps are done.</div>');
    h += '<label class="field"><b>Claim</b> — ' + esc(d.cer.claim) + '<textarea id="cerC">' + esc(dr.claim) + '</textarea></label>';
    h += '<label class="field"><b>Evidence</b> — ' + esc(d.cer.evidence) + '<textarea id="cerE">' + esc(dr.evidence) + '</textarea></label>';
    h += '<label class="field"><b>Reasoning</b> — ' + esc(d.cer.reasoning) + '<textarea id="cerR">' + esc(dr.reasoning) + '</textarea></label>';
    h += '<div class="small muted">Your data table is attached automatically:</div>' + dataTable(d.record.cols, M.rows.slice(-40));
    h += '<div class="row" style="margin-top:10px"><button class="btn" data-act="saveDraft">Save draft</button><button class="btn primary" data-act="submitCER" ' + (pr.complete ? '' : 'disabled') + '>Submit to my journal</button></div><div id="cerMsg"></div>';
    modal('✍️ ' + esc(d.title) + ' — Claim, Evidence, Reasoning', h);
  }
  function submitCER() {
    var c = $('cerC').value, e = $('cerE').value, r = $('cerR').value, msg = $('cerMsg');
    if (words(c) < 6 || words(e) < 10 || words(r) < 10) { msg.innerHTML = '<div class="card small">Write a little more: at least a sentence for the claim and two sentences each for evidence and reasoning. Use numbers from your table!</div>'; return; }
    var d = M.def, again = P.missions[d.id] && P.missions[d.id].status === 'submitted';
    P.missions[d.id] = { status: 'submitted', submitted: Date.now(), cer: { claim: c, evidence: e, reasoning: r }, cols: d.record.cols, rows: M.rows.slice(-80), runs: M.runs, steps: M.stepDone.slice(), title: d.title };
    var res = again ? { xp: 0 } : L.addXP(P, d.xp, 'Mission: ' + d.title); if (!again) res.xp = d.xp;
    L.addJournal(P, { kind: 'mission', title: 'Mission report: ' + d.title, text: 'Claim: ' + c, mission: d.id });
    var refs = d.refs.map(function (k) { var rr = DZ.REFS[k]; return '<li>' + esc(rr.cite) + (rr.url ? ' <a href="' + esc(rr.url) + '" target="_blank" rel="noopener">link</a>' : '') + '</li>'; }).join('');
    modal('🔬 What the scientists found', '<div class="finding">' + esc(d.finding) + '</div><h3>Compare</h3><p>How does your claim match? If it doesn’t, is that because of your data, the model, or the real experiment? Write about it in your journal for extra XP.</p><ol class="refs">' + refs + '</ol><button class="btn primary" data-act="closeModal">Done</button>');
    giveXP(res, 'Mission submitted: ' + esc(d.title)); saveAll();
  }

  /* ---------------------------- journal ---------------------------- */
  function openJournal(tab) {
    tab = tab || 'entries';
    var S = L.summary(P), c = cls();
    var h = '<div>' + [['XP', S.xp], ['Level', S.level], ['Species met', S.species + '/' + allowedSpecies().length], ['Behaviors seen', S.behaviors + '/' + S.behaviorsTotal], ['Missions', S.missions], ['Entries', S.journal]].map(function (x) { return '<span class="stat"><b>' + esc(x[1]) + '</b><span class="small muted">' + x[0] + '</span></span>'; }).join('') + '</div>';
    h += '<div class="tabs">' + [['entries', '📓 Entries'], ['missions', '🎯 Mission reports'], ['sightings', '✨ Sightings'], ['turnin', '📤 Turn in']].map(function (t) { return '<button class="' + (t[0] === tab ? 'on' : '') + '" data-act="jtab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
    if (tab === 'entries') {
      h += '<div class="card"><label class="field">New note — title<input type="text" id="noteTitle" placeholder="What I noticed"></label><label class="field">Note (15+ words earns XP)<textarea id="noteText" placeholder="I noticed… I wonder… I think this happens because…"></textarea></label><button class="btn primary" data-act="note">Add note</button></div>';
      h += P.journal.slice().reverse().map(function (e) { return '<div class="journal-entry"><b>' + esc(e.title || e.kind) + '</b> <span class="small muted">' + new Date(e.t).toLocaleString() + (e.xp ? ' · +' + e.xp + ' XP' : '') + '</span>' + (e.img ? '<img src="' + e.img + '" alt="">' : '') + '<div class="small">' + esc(e.text) + '</div></div>'; }).join('') || '<p class="muted">No entries yet.</p>';
    } else if (tab === 'missions') {
      var ms = Object.keys(P.missions).filter(function (k) { return P.missions[k].status === 'submitted'; });
      h += ms.map(function (k) { var m = P.missions[k]; return '<div class="card"><h3 style="margin-top:0">🎯 ' + esc(m.title) + '</h3><p><b>Claim:</b> ' + esc(m.cer.claim) + '</p><p><b>Evidence:</b> ' + esc(m.cer.evidence) + '</p><p><b>Reasoning:</b> ' + esc(m.cer.reasoning) + '</p>' + dataTable(m.cols, m.rows.slice(-20)) + '</div>'; }).join('') || '<p class="muted">No mission reports yet. Open 🎯 Missions to start one.</p>';
    } else if (tab === 'sightings') {
      h += allowedSpecies().map(function (s) { var got = s.spots.filter(function (p) { return P.sightings[s.id + ':' + p.id]; }); if (!got.length) return ''; return '<div class="card small"><b>' + esc(s.name) + '</b><br>' + got.map(function (p) { return '✅ ' + esc(p.label) + ' ×' + P.sightings[s.id + ':' + p.id]; }).join('<br>') + '</div>'; }).join('') || '<p class="muted">Nothing logged yet. Click sparkles in the tank with 🔎 Look.</p>';
    } else {
      h += '<div class="card"><p>Your journal collects your XP, sightings, notes and mission reports. Turn it in the way your teacher asked:</p>' + (c.instructions ? '<p><b>From your teacher:</b> ' + esc(c.instructions) + '</p>' : '') +
        '<p class="small">Name on this journal: <b>' + esc(P.name || '(none)') + '</b>' + (P.period ? ' · Period/Class: <b>' + esc(P.period) + '</b>' : '') + (c.name ? ' · Class: <b>' + esc(c.name) + '</b>' : '') + ' <a href="#" data-act="settings">change</a></p>' +
        '<div class="row"><button class="btn primary" data-act="download">⬇️ Download my journal file</button><button class="btn" data-act="print">🖨️ Print / save as PDF</button>' +
        (c.formUrl ? '<a class="btn gold" href="' + esc(c.formUrl) + '" target="_blank" rel="noopener">📤 Open the class turn-in form</a>' : '') +
        (c.email ? '<a class="btn" href="mailto:' + esc(c.email) + '?subject=' + encodeURIComponent('Drop Zoo journal — ' + (P.name || 'student')) + '&body=' + encodeURIComponent(mailBody()) + '">✉️ Email my teacher</a>' : '') + '</div>' +
        '<p class="small muted">The journal file ends in .dropzoo.json. Upload or attach it where your teacher asked. Your teacher’s dashboard checks that it has not been edited by hand.</p></div>';
    }
    modal('📓 Field Journal — ' + esc(P.name || 'Explorer'), h);
  }
  function mailBody() { var S = L.summary(P); return 'Drop Zoo journal for ' + (P.name || '') + ' (' + (P.period || '') + ')\nLevel: ' + S.level + ', XP: ' + S.xp + '\nSpecies met: ' + S.species + ', behaviors seen: ' + S.behaviors + ', missions: ' + S.missions + '\n\n(Attach the .dropzoo.json file you downloaded.)'; }
  function addNote() {
    var t = $('noteTitle').value.trim(), x = $('noteText').value.trim(); if (!x) { toast('Write something first!'); return; }
    var r = L.addJournal(P, { kind: 'note', title: t || 'Note', text: x });
    giveXP(r, 'Note added to your journal.'); if (!r.xp) toast('📓 Note saved.'); saveAll(); openJournal('entries');
  }
  function downloadJournal() {
    var c = cls(), pkt = L.packet(P, { classCode: c.code || '', className: c.name || '' });
    var blob = new Blob([JSON.stringify(pkt, null, 1)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'DropZoo-' + (P.name || 'student').replace(/[^\w-]+/g, '_') + '-' + (function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })(new Date()) + '.dropzoo.json';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('⬇️ Journal file downloaded. Now turn it in where your teacher asked.');
  }
  function printReport() {
    var w = window.open('', '_blank'); if (!w) { toast('Your browser blocked the report window. Allow pop-ups for this page.', 'bad'); return; }
    w.document.write(DZ.reportHTML(L.packet(P, { classCode: cls().code || '', className: cls().name || '' }), P.journal));
    w.document.close(); setTimeout(function () { try { w.focus(); w.print(); } catch (e) { /* user can print manually */ } }, 500);
  }

  /* ---------------------------- settings ---------------------------- */
  function openSettings() {
    var c = cls();
    var h = '<label class="field">Your first name or nickname (no last names)<input type="text" id="setName" maxlength="40" value="' + esc(P.name) + '"></label>';
    h += '<label class="field">Class period or section<input type="text" id="setPeriod" maxlength="20" value="' + esc(P.period) + '"></label>';
    h += '<h3>Microscope</h3><div class="row"><label><input type="radio" name="mode" value="bright" ' + (R.mode === 'bright' ? 'checked' : '') + '> Brightfield</label><label><input type="radio" name="mode" value="dark" ' + (R.mode === 'dark' ? 'checked' : '') + '> Darkfield</label></div>';
    h += '<label class="row"><input type="checkbox" id="setEasy" ' + (R.easy ? 'checked' : '') + '> Make tiny critters easier to see</label><label class="row"><input type="checkbox" id="setSpark" ' + (R.showSparkles ? 'checked' : '') + '> Show behavior sparkles</label><label class="row"><input type="checkbox" id="setTags" ' + (R.labels ? 'checked' : '') + '> Show pet name tags</label>';
    h += '<h3>Color</h3><div class="row">' + ['teal', 'purple', 'orange', 'pink', 'blue'].map(function (a) { return '<label><input type="radio" name="accent" value="' + a + '" ' + ((P.settings.accent || 'teal') === a ? 'checked' : '') + '> ' + a + '</label>'; }).join('') + '</div>';
    h += '<h3>Class</h3><p class="small">' + (c.name ? 'Connected to <b>' + esc(c.name) + '</b>' + (c.teacher ? ' (' + esc(c.teacher) + ')' : '') : 'Not connected to a class. Open the class link from your teacher, or paste it here:') + '</p><input type="text" id="setLink" placeholder="Paste a class link">';
    h += '<h3>Moving to another computer?</h3><p class="small">Download your journal file (📓 Journal → Turn in) on the old computer, then load it here. Snapshots stay behind; everything else comes with you.</p><label class="btn">📂 Load my journal file<input type="file" class="restoreFile" accept=".json,application/json" hidden></label>';
    h += '<div class="row" style="margin-top:14px"><button class="btn primary" data-act="settingsSave">Save</button><button class="btn" data-act="resetTank">New tank</button><button class="btn" data-act="resetAll" style="margin-left:auto">Erase my progress…</button></div>';
    modal('⚙️ Settings', h, { narrow: true });
  }
  function settingsSave() {
    P.name = $('setName').value.trim(); P.period = $('setPeriod').value.trim();
    var mode = document.querySelector('input[name=mode]:checked'); R.mode = mode ? mode.value : 'bright'; P.settings.mode = R.mode;
    R.easy = $('setEasy').checked; R.showSparkles = $('setSpark').checked; R.labels = $('setTags').checked;
    P.settings.easy = R.easy; P.settings.sparkles = R.showSparkles; P.settings.tags = R.labels;
    var ac = document.querySelector('input[name=accent]:checked'); P.settings.accent = ac ? ac.value : 'teal'; applyAccent();
    var link = $('setLink').value.trim(), m = link.match(/class=([^&\s]+)/);
    if (m) { location.hash = 'class=' + m[1]; readClassConfig(); updateLevel(); toast('Connected to class ' + esc(cls().name || '')); }
    document.body.classList.toggle('dark', R.mode === 'dark');
    saveAll(); closeModal(); renderPanel();
  }
  function applyAccent() { var a = P.settings.accent; if (a && a !== 'teal') document.documentElement.setAttribute('data-accent', a); else document.documentElement.removeAttribute('data-accent'); }

  /* ---------------------------- habitat / welcome ---------------------------- */
  function habitatButtons() {
    return DZ.HABITATS.map(function (h) { return '<button class="card" data-act="habitat" data-v="' + h.id + '" style="display:block;width:100%;text-align:left;cursor:pointer;border-left:6px solid ' + h.sediment + '"><b>' + esc(h.name) + '</b><div class="small muted">' + esc(h.blurb) + '</div></button>'; }).join('');
  }
  function chooseHabitat() {
    if (M) { toast('Leave the mission first (side panel) to start a new tank.'); return; }
    modal('🌿 Collect a new sample', '<p>Where do you want to dip your jar? Each place near Wauconda has different critters. Your current tank will be replaced (pets in it stay behind).</p>' + habitatButtons());
  }
  function newTank(habId) {
    closeModal();
    P.pets.forEach(function (p) { if (!p.died && findOrg(p.id)) { p.died = Date.now(); p.why = 'stayed in the old tank'; } });
    setSim(sampleHabitat(habId)); R.cam = { x: W / 2, y: H / 2, zoom: 1 }; saveAll(); renderPanel();
    toast('🫙 Fresh sample from <b>' + esc(DZ.HABITAT_BY_ID[habId].name) + '</b>. What can you find?');
    if (!P.tutorial) tutorial();
  }
  function welcome() {
    modal('Welcome to Drop Zoo! 🔬', '<p style="font-size:16px">Every drop of pond water is a zoo. In here live <b>25 real protists</b> from ponds, bogs and ditches around <b>Wauconda, Illinois</b>, and they act the way scientists have measured in experiments.</p><p>Adopt pets, run experiments, level up from <b>Curious Explorer</b> to <b>Naturalist</b>, and keep a Field Journal to turn in.</p>' +
      '<label class="field">Your first name or nickname (no last names)<input type="text" id="wName" maxlength="40"></label><label class="field">Class period (optional)<input type="text" id="wPeriod" maxlength="20"></label>' +
      '<button class="btn primary" data-act="welcomeGo">Start exploring</button>' + '<p class="small muted" style="margin-top:14px">Started on another computer? <label class="linklike">Continue from my journal file<input type="file" class="restoreFile" accept=".json,application/json" hidden></label></p>', { narrow: true, sticky: true });
  }
  function welcomeGo() {
    P.name = $('wName').value.trim(); P.period = $('wPeriod').value.trim();
    if (!P.name) { toast('Type a name or nickname first.'); return; }
    saveAll();
    modal('🌿 Collect your first sample', '<p>Where should we dip the jar?</p>' + habitatButtons(), { sticky: true });
  }
  // Continue on another computer: load a journal file this app exported earlier.
  function restoreFrom(file) {
    if (file.size > 5e6) { toast('That file is too big to be a Drop Zoo journal.', 'bad'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      var pkt = null; try { pkt = JSON.parse(rd.result); } catch (e) { /* handled below */ }
      if (!pkt || pkt.format !== 'dropzoo-journal' || !pkt.profile || !Array.isArray(pkt.profile.journal)) { toast('That is not a Drop Zoo journal file.', 'bad'); return; }
      if (!L.verify(pkt)) { toast('That journal file was changed after it was downloaded, so it cannot be loaded. Ask your teacher for help.', 'bad', 8000); return; }
      var np = pkt.profile, fresh = L.newProfile();
      for (var k in fresh) if (np[k] === undefined) np[k] = fresh[k];
      if (P.xp > 0 && P.created !== np.created && !confirm('Replace the progress on this computer (' + P.xp + ' XP, ' + esc(P.name || 'no name') + ') with the journal file (' + np.xp + ' XP, ' + (np.name || 'no name') + ')?')) return;
      var firstRun = !P.name; // restoring from the welcome screen: no sample chosen yet
      P = np; saveAll(); applyAccent(); updateLevel(); buildTools(); closeModal();
      toast('📂 Welcome back, <b>' + esc(P.name || 'explorer') + '</b>! Your journal is loaded (' + P.xp + ' XP).', 'xp', 6000);
      if (firstRun) modal('🌿 Collect a sample', '<p>Where should we dip the jar?</p>' + habitatButtons(), { sticky: true });
      renderPanel();
    };
    rd.readAsText(file);
  }
  function tutorial() {
    P.tutorial = true;
    setTimeout(function () { toast('🔎 Click a critter to see how it is doing. Scroll to zoom in.', '', 7000); }, 800);
    setTimeout(function () { toast('✨ When something sparkles, click it fast to log the behavior and earn XP!', '', 7000); }, 5000);
    setTimeout(function () { toast('🧰 Tools on the left let you experiment. More unlock as you level up.', '', 7000); }, 9500);
  }

  /* ---------------------------- graph + ticker ---------------------------- */
  function drawGraph() {
    var c = $('graph'), r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (c.width !== Math.round(r.width * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
    var ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    var hs = sim.history; ctx.fillStyle = '#9fb3c2'; ctx.font = '11px system-ui'; ctx.textAlign = 'left';
    if (hs.length < 2) { ctx.fillText('Population graph — fills in as time passes', 10, 18); return; }
    var last = hs[hs.length - 1].counts, ids = Object.keys(last).sort(function (a, b) { return last[b] - last[a]; }).slice(0, 6);
    if (M && M.def.species && ids.indexOf(M.def.species) < 0) ids.unshift(M.def.species);
    var max = 5; hs.forEach(function (h) { ids.forEach(function (id) { max = Math.max(max, h.counts[id] || 0); }); });
    var t0 = hs[0].life, t1 = hs[hs.length - 1].life, pw = r.width - 110, ph = r.height - 26;
    ctx.strokeStyle = '#2c3e4f'; ctx.beginPath(); ctx.moveTo(30, 8); ctx.lineTo(30, 8 + ph); ctx.lineTo(30 + pw, 8 + ph); ctx.stroke();
    ctx.fillText(String(max), 4, 14); ctx.fillText('0', 18, 8 + ph);
    var span = t1 - t0; ctx.fillText(span > 7200 ? 'last ' + (span / 3600).toFixed(span > 36000 ? 0 : 1) + ' h' : 'last ' + Math.round(span / 60) + ' min', 34, r.height - 4);
    ids.forEach(function (id, n) {
      var col = sp(id).color; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
      hs.forEach(function (h, i) { var x = 30 + (h.life - t0) / Math.max(1, span) * pw, y = 8 + ph - (h.counts[id] || 0) / max * ph; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke(); ctx.fillStyle = col; ctx.fillText(sp(id).name.split(' ')[0] + ' ' + (last[id] || 0), 36 + pw, 14 + n * 13);
    });
  }
  function flushTicker() {
    if (!tickerQ.length) return;
    var t = $('ticker'), q = tickerQ.splice(0, 3); tickerQ.length = Math.min(tickerQ.length, 6);
    q.forEach(function (it) { var d = document.createElement('div'); d.innerHTML = it.html; if (it.spot) d.className = 'spot'; d.dataset.org = it.org; t.insertBefore(d, t.firstChild); });
    while (t.children.length > 5) t.removeChild(t.lastChild);
  }

  /* ---------------------------- main loop ---------------------------- */
  var lastT = 0;
  var frameErrors = 0;
  function frame(now) {
    requestAnimationFrame(frame); // schedule first so one bad frame can never stop the tank
    try { tick(now); } catch (err) {
      if (++frameErrors <= 3 && window.console) console.error('Drop Zoo frame error', err);
      if (frameErrors === 1) toast('Something glitched in the tank. It kept running; if it looks odd, tell your teacher.', 'bad', 6000);
    }
  }
  function tick(now) {
    var dt = lastT ? Math.max(0, (now - lastT) / 1000) : 0.016; lastT = Math.max(lastT, now);
    sim.step(Math.min(dt, 0.1));
    if (M) {
      var wasDone = M.progress().complete; M.tick(sim);
      if (!wasDone && M.progress().complete) { toast('🎉 All mission steps done! Click <b>✍️ Write up (CER)</b> in the side panel.', 'xp', 8000); renderPanel(); }
    }
    if (follow && R.selected && R.selected.alive) { var c = R.selected.att ? R.selected.center() : R.selected; R.cam.x += (c.x - R.cam.x) * 0.15; R.cam.y += (c.y - R.cam.y) * 0.15; R.clampCam(); }
    if (R.selected && !R.selected.alive && !R.selected.dead) { R.selected = null; follow = false; renderPanel(); }
    R.draw();
    if (now - lastPanel > 400) { refreshLive(); lastPanel = now; updateClock(); flushTicker(); }
    if (now - lastGraph > 1000) { drawGraph(); lastGraph = now; }
    if (Date.now() - lastSave > 20000) saveAll();
  }

  /* ---------------------------- start ---------------------------- */
  function start() {
    readClassConfig();
    P = load(KEY.profile) || L.newProfile();
    P.settings = P.settings || {};
    var tank = load(KEY.tank), s = null;
    try { s = tank ? DZ.Sim.fromJSON(tank) : null; } catch (e) { s = null; }
    R = new DZ.Renderer($('tank'), s || new DZ.Sim({ habitat: 'lakewood' }));
    R.seenCount = function (spId, spotId) { return P.sightings[spId + ':' + spotId] || 0; };
    R.mode = P.settings.mode || 'bright'; R.easy = P.settings.easy !== false; R.showSparkles = P.settings.sparkles !== false; R.labels = P.settings.tags !== false;
    document.body.classList.toggle('dark', R.mode === 'dark'); applyAccent();
    buildTimebar();
    setSim(s || sampleHabitat('lakewood'));
    var ms = load(KEY.mission);
    if (ms && DZ.MISSION_BY_ID[ms.id]) { M = new DZ.MissionRun(DZ.MISSION_BY_ID[ms.id], ms); missionTools = {}; M.def.tools.forEach(function (t) { missionTools[t] = true; }); }
    updateLevel(); setTool('look'); renderPanel(); setupCanvas();
    document.addEventListener('click', onClickAct);
    document.addEventListener('input', onInputSet); document.addEventListener('change', onInputSet);
    $('tools').addEventListener('click', function (e) { var b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
    $('btnGuide').onclick = function () { openGuide(); };
    $('btnMissions').onclick = openMissions; $('btnJournal').onclick = function () { openJournal(); }; $('btnSettings').onclick = openSettings; $('habChip').onclick = chooseHabitat;
    $('levelBox').onclick = function () { openJournal(); };
    ACT.settings = function (el, v, e) { e.preventDefault(); openSettings(); };
    $('zoomIn').onclick = function () { R.zoomAt(R.cw / 2, R.ch / 2, 1.5); }; $('zoomOut').onclick = function () { R.zoomAt(R.cw / 2, R.ch / 2, 1 / 1.5); };
    $('zoomFit').onclick = function () { R.cam = { x: W / 2, y: H / 2, zoom: 1 }; follow = false; };
    $('panelToggle').onclick = function () { $('app').classList.toggle('panel-closed'); setTimeout(function () { R.resize(); }, 30); };
    $('ticker').addEventListener('click', function (e) { var d = e.target.closest('[data-org]'); if (!d) return; var o = findOrg(+d.dataset.org); if (o) { select(o); R.cam.x = o.x; R.cam.y = o.y; R.cam.zoom = Math.max(R.cam.zoom, 4); R.clampCam(); } });
    window.addEventListener('resize', function () { R.resize(); });
    window.addEventListener('keydown', function (e) {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); applySpeed(0); }
      else if (e.key === '+' || e.key === '=') R.zoomAt(R.cw / 2, R.ch / 2, 1.4);
      else if (e.key === '-') R.zoomAt(R.cw / 2, R.ch / 2, 1 / 1.4);
      else if (e.key === 'Escape') { if ($('modalRoot').firstChild && !document.querySelector('.modal-back[data-act=""]')) closeModal(); else { R.selected = null; follow = false; renderPanel(); } }
    });
    document.addEventListener('change', function (e) { if (e.target.classList && e.target.classList.contains('restoreFile') && e.target.files[0]) restoreFrom(e.target.files[0]); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) saveAll(); });
    window.addEventListener('beforeunload', saveAll);
    // refresh portraits whenever panel content appears
    new MutationObserver(function () { var cs = $('panel').querySelectorAll('canvas[data-portrait]'); for (var i = 0; i < cs.length; i++) if (!cs[i].dataset.done) { cs[i].dataset.done = 1; DZ.drawPortrait(cs[i], cs[i].dataset.portrait, { t: 1 }); } }).observe($('panel'), { childList: true, subtree: true });
    R.resize();
    if (!P.name) welcome();
    requestAnimationFrame(frame);
    window.DZApp = { get sim() { return sim; }, get R() { return R; }, get P() { return P; }, get M() { return M; }, saveAll: saveAll }; // for debugging in the console
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
