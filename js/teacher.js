/* Drop Zoo — teacher dashboard.
 * Builds a class link (settings travel in the URL hash, nothing is uploaded),
 * imports student .dropzoo.json journals, checks them, scores CER write-ups
 * with a rubric, and exports a CSV gradebook. Everything stays in this browser. */
(function () {
  'use strict';
  var DZ = window.DZ, L = DZ.Learning, esc = DZ.esc;
  var KEY = { setup: 'dropzoo.teacher.v1', book: 'dropzoo.gradebook.v1', scores: 'dropzoo.scores.v1' };
  function $(id) { return document.getElementById(id); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function toast(html, kind) {
    var d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.innerHTML = html; $('toasts').appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 4200);
  }
  function localDate(t) { var d = t ? new Date(t) : new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function localStamp(t) { var d = new Date(t); return isNaN(d) ? '' : localDate(d) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function words(s) { return (s || '').trim().split(/\s+/).filter(Boolean).length; }
  function fmtDate(t) { if (!t) return ''; var d = new Date(t); return isNaN(d) ? '' : d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function newCode() { var a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', s = ''; var r = new Uint32Array(6); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(r) : r.forEach(function (_, i) { r[i] = Math.random() * 1e9; }); for (var i = 0; i < 6; i++) s += a[r[i] % a.length]; return s.slice(0, 3) + '-' + s.slice(3); }

  /* ------------------------------ tabs ------------------------------ */
  $('tTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]'); if (!b) return;
    [].forEach.call($('tTabs').children, function (x) { x.classList.toggle('on', x === b); });
    ['setup', 'grades', 'guide'].forEach(function (t) { $('tab-' + t).hidden = t !== b.dataset.tab; });
  });

  /* ------------------------------ setup ------------------------------ */
  var defaults = { name: '', code: newCode(), teacher: '', instructions: '', formUrl: '', email: '', unlockAll: false,
    species: DZ.SPECIES.map(function (s) { return s.id; }), missions: DZ.MISSIONS.map(function (m) { return m.id; }), xp: DZ.LEVELS.map(function (l) { return l.xp; }) };
  var setup = Object.assign({}, defaults, load(KEY.setup, {}));
  var levelName = {}; DZ.LEVELS.forEach(function (l) { levelName[l.id] = l.icon + ' ' + l.name; });

  function buildSetup() {
    $('cName').value = setup.name; $('cCode').value = setup.code; $('cTeacher').value = setup.teacher;
    $('cInstr').value = setup.instructions; $('cForm').value = setup.formUrl; $('cEmail').value = setup.email; $('cUnlock').checked = !!setup.unlockAll;
    $('xpBox').innerHTML = DZ.LEVELS.map(function (l, i) {
      return '<label>' + esc(l.icon + ' ' + l.name) + '<input type="number" min="0" step="10" data-xp="' + i + '" value="' + (setup.xp[i] || 0) + '"' + (i === 0 ? ' disabled' : '') + '></label>';
    }).join('');
    var groups = []; DZ.SPECIES.forEach(function (s) { if (groups.indexOf(s.group) < 0) groups.push(s.group); });
    $('spBox').innerHTML = groups.map(function (g) {
      return '<h3>' + esc(g) + '</h3>' + DZ.SPECIES.filter(function (s) { return s.group === g; }).map(function (s) {
        return '<label><input type="checkbox" data-sp="' + s.id + '"' + (setup.species.indexOf(s.id) >= 0 ? ' checked' : '') + '><span><i>' + esc(s.name) + '</i> <span class="muted small">“' + esc(s.nick) + '”</span></span></label>';
      }).join('');
    }).join('');
    $('msBox').innerHTML = DZ.LEVELS.map(function (l) {
      var ms = DZ.MISSIONS.filter(function (m) { return m.level === l.id; }); if (!ms.length) return '';
      return '<h3>' + esc(levelName[l.id]) + '</h3>' + ms.map(function (m) {
        var sp = DZ.SPECIES_BY_ID[m.species];
        return '<label><input type="checkbox" data-ms="' + m.id + '"' + (setup.missions.indexOf(m.id) >= 0 ? ' checked' : '') + '><span><b>' + esc(m.title) + '</b> <span class="muted small">' + esc(sp ? sp.name : '') + ' · ' + m.xp + ' XP</span><br><span class="small">' + esc(m.question) + '</span></span></label>';
      }).join('');
    }).join('');
    counts();
  }
  function counts() {
    $('spCount').textContent = '(' + setup.species.length + ' of ' + DZ.SPECIES.length + ')';
    $('msCount').textContent = '(' + setup.missions.length + ' of ' + DZ.MISSIONS.length + ')';
    $('emailWarn').hidden = !setup.email;
  }
  function readSetup() {
    setup.name = $('cName').value.trim(); setup.code = $('cCode').value.trim().replace(/[^\w-]/g, '') || setup.code;
    setup.teacher = $('cTeacher').value.trim(); setup.instructions = $('cInstr').value.trim();
    setup.formUrl = $('cForm').value.trim(); setup.email = $('cEmail').value.trim(); setup.unlockAll = $('cUnlock').checked;
    setup.species = [].map.call(document.querySelectorAll('[data-sp]:checked'), function (x) { return x.dataset.sp; });
    setup.missions = [].map.call(document.querySelectorAll('[data-ms]:checked'), function (x) { return x.dataset.ms; });
    setup.xp = [].map.call(document.querySelectorAll('[data-xp]'), function (x, i) { return i === 0 ? 0 : Math.max(0, Math.round(+x.value || 0)); });
    save(KEY.setup, setup); counts();
    if (!$('gbCode').value) $('gbCode').value = setup.code;
  }
  $('tab-setup').addEventListener('input', function () { readSetup(); $('linkOut').hidden = true; });
  $('tab-setup').addEventListener('change', function () { readSetup(); $('linkOut').hidden = true; });
  $('newCode').addEventListener('click', function () { $('cCode').value = newCode(); readSetup(); });
  $('tab-setup').addEventListener('click', function (e) {
    var a = e.target.closest('[data-all],[data-none]'); if (!a) return;
    var which = a.dataset.all || a.dataset.none, on = !!a.dataset.all;
    [].forEach.call(document.querySelectorAll(which === 'sp' ? '[data-sp]' : '[data-ms]'), function (x) { x.checked = on; });
    readSetup();
  });

  function classConfig() {
    var c = { v: 1, name: setup.name, code: setup.code, teacher: setup.teacher, instructions: setup.instructions, formUrl: setup.formUrl, email: setup.email };
    if (setup.unlockAll) c.unlockAll = true;
    function shortest(keep, all, key) { // send whichever list is shorter
      if (keep.length === all.length) return;
      var drop = all.filter(function (id) { return keep.indexOf(id) < 0; });
      if (drop.length < keep.length) c['x' + key[0].toUpperCase() + key.slice(1)] = drop; else c[key] = keep;
    }
    if (setup.species.length) shortest(setup.species, DZ.SPECIES.map(function (s) { return s.id; }), 'species');
    shortest(setup.missions, DZ.MISSIONS.map(function (m) { return m.id; }), 'missions');
    var def = DZ.LEVELS.map(function (l) { return l.xp; });
    if (setup.xp.join() !== def.join()) c.xp = setup.xp;
    return c;
  }
  function b64url(str) { return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64url(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
  function studentURL() {
    var u = location.href.split('#')[0].split('?')[0];
    return /teacher\.html$/i.test(u) ? u.replace(/teacher\.html$/i, 'index.html') : u.replace(/\/?$/, '/') + 'index.html';
  }
  $('makeLink').addEventListener('click', function () {
    readSetup();
    var c = classConfig(), clean = DZ.cleanClassConfig(c), problems = [];
    if (c.formUrl && !clean.formUrl) problems.push('the assignment link must start with https://');
    if (c.email && !clean.email) problems.push('the email address does not look right');
    var bad = setup.xp.some(function (x, i) { return i > 0 && x <= setup.xp[i - 1]; });
    if (bad) problems.push('each level needs more XP than the one before it');
    if (problems.length) { toast('Fix this first: ' + esc(problems.join('; ')) + '.', 'bad'); return; }
    if (!setup.species.length) toast('No species picked, so students will see all 25.', '');
    var link = studentURL() + '#class=' + b64url(JSON.stringify(c));
    $('linkText').value = link; $('tryLink').href = link; $('linkOut').hidden = false; $('copyMsg').textContent = '';
  });
  $('copyLink').addEventListener('click', function () {
    var t = $('linkText'); t.select();
    var done = function () { $('copyMsg').textContent = 'Copied!'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done, function () { try { document.execCommand('copy'); done(); } catch (e) { $('copyMsg').textContent = 'Press Ctrl+C to copy.'; } });
    else { try { document.execCommand('copy'); done(); } catch (e) { $('copyMsg').textContent = 'Press Ctrl+C to copy.'; } }
  });
  $('loadLink').addEventListener('click', function () {
    var m = $('oldLink').value.match(/class=([A-Za-z0-9_-]+)/);
    try {
      var c = DZ.cleanClassConfig(JSON.parse(unb64url(m[1])));
      setup = Object.assign({}, defaults, { name: c.name, code: c.code || newCode(), teacher: c.teacher, instructions: c.instructions, formUrl: c.formUrl, email: c.email, unlockAll: c.unlockAll,
        species: c.species || defaults.species, missions: c.missions || defaults.missions, xp: c.xp || defaults.xp });
      save(KEY.setup, setup); buildSetup(); toast('Loaded the class settings from that link.');
    } catch (e) { toast('That does not look like a Drop Zoo class link.', 'bad'); }
  });

  /* ------------------------------ gradebook ------------------------------ */
  var book = load(KEY.book, {}), scores = load(KEY.scores, {}), sortBy = { col: 'name', dir: 1 }, picked = null;
  function studentKey(p) { return String(p.name || '?').trim().toLowerCase() + '|' + String(p.period || '').trim().toLowerCase() + '|' + (p.created || ''); }
  function looksLikeJournal(pkt) {
    return pkt && pkt.format === 'dropzoo-journal' && pkt.profile && typeof pkt.profile === 'object' && pkt.summary && typeof pkt.summary === 'object' &&
      Array.isArray(pkt.profile.journal) && pkt.profile.missions && typeof pkt.profile.missions === 'object';
  }
  function status(pkt) {
    var code = $('gbCode').value.trim();
    if (!L.verify(pkt)) return { k: 'edited', html: '<span class="bad-badge" title="The checksum does not match. The file was changed after it was downloaded.">⚠️ edited</span>' };
    if (code && pkt.classCode !== code) return { k: 'other', html: '<span class="warn-badge" title="Made with class code ' + esc(pkt.classCode || '(none)') + '">⚠️ class ' + esc(pkt.classCode || 'none') + '</span>' };
    return { k: 'ok', html: '<span class="ok-badge" title="Checksum matches">✅ ok</span>' };
  }
  function cerScore(key, mid) { var s = (scores[key] || {})[mid]; if (!s) return null; var n = 0, any = false; ['c', 'e', 'r'].forEach(function (k) { if (s[k] !== '' && s[k] !== undefined) { n += +s[k]; any = true; } }); return any ? n : null; }
  function avgScore(key, pkt) {
    var ids = Object.keys(pkt.profile.missions).filter(function (k) { return pkt.profile.missions[k].status === 'submitted'; });
    var vals = ids.map(function (k) { return cerScore(key, k); }).filter(function (v) { return v !== null; });
    return vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : null;
  }
  function importFiles(list) {
    var files = [].slice.call(list), added = 0, replaced = 0, bad = [], left = files.length;
    if (!left) return;
    files.forEach(function (f) {
      if (f.size > 5e6) { bad.push(f.name + ' (too big)'); if (!--left) finish(); return; }
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var pkt = JSON.parse(rd.result);
          if (!looksLikeJournal(pkt)) throw new Error('not a journal');
          var key = studentKey(pkt.profile), old = book[key];
          if (old && String(old.pkt.exported) > String(pkt.exported)) { /* keep the newer file */ }
          else { if (old) replaced++; else added++; book[key] = { pkt: pkt, file: f.name, imported: Date.now() }; }
        } catch (e) { bad.push(f.name); }
        if (!--left) finish();
      };
      rd.onerror = function () { bad.push(f.name); if (!--left) finish(); };
      rd.readAsText(f);
    });
    function finish() {
      if (!save(KEY.book, book)) toast('This browser is out of storage space, so the gradebook will not be remembered after you close the page. Export a CSV before leaving.', 'bad');
      renderBook();
      $('gbMsg').textContent = added + ' added, ' + replaced + ' updated' + (bad.length ? ', ' + bad.length + ' skipped' : '') + '.';
      if (bad.length) toast('Skipped (not Drop Zoo journals): ' + esc(bad.slice(0, 5).join(', ')) + (bad.length > 5 ? '…' : ''), 'bad');
    }
  }
  $('files').addEventListener('change', function (e) { importFiles(e.target.files); e.target.value = ''; });
  var dz = $('drop');
  ['dragenter', 'dragover'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('over'); }); });
  dz.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) importFiles(e.dataTransfer.files); });
  $('gbCode').addEventListener('input', function () { renderBook(); });

  var COLS = [
    { id: 'name', label: 'Student', get: function (r) { return r.p.name || '(no name)'; } },
    { id: 'period', label: 'Period', get: function (r) { return r.p.period || ''; } },
    { id: 'level', label: 'Level', get: function (r) { return r.s.level || ''; } },
    { id: 'xp', label: 'XP', num: true, get: function (r) { return r.s.xp || 0; } },
    { id: 'species', label: 'Species met', num: true, get: function (r) { return r.s.species || 0; } },
    { id: 'behaviors', label: 'Behaviors', num: true, get: function (r) { return r.s.behaviors || 0; } },
    { id: 'missions', label: 'Missions', num: true, get: function (r) { return r.s.missions || 0; } },
    { id: 'notes', label: 'Notes', num: true, get: function (r) { return r.p.journal.filter(function (e) { return e.kind !== 'mission'; }).length; } },
    { id: 'cer', label: 'CER avg /9', num: true, get: function (r) { var a = avgScore(r.key, r.pkt); return a === null ? -1 : a; }, show: function (v) { return v < 0 ? '—' : v.toFixed(1); } },
    { id: 'check', label: 'File check', get: function (r) { return r.st.k; }, show: function (v, r) { return r.st.html; } },
    { id: 'exported', label: 'Exported', get: function (r) { return r.pkt.exported || ''; }, show: function (v) { return esc(fmtDate(v)); } }
  ];
  function rows() {
    return Object.keys(book).map(function (key) { var b = book[key]; return { key: key, pkt: b.pkt, p: b.pkt.profile, s: b.pkt.summary, st: status(b.pkt) }; });
  }
  function renderBook() {
    var rs = rows(), col = COLS.filter(function (c) { return c.id === sortBy.col; })[0] || COLS[0];
    rs.sort(function (a, b) { var x = col.get(a), y = col.get(b); return (x > y ? 1 : x < y ? -1 : 0) * sortBy.dir; });
    $('gbEmpty').hidden = rs.length > 0;
    $('gb').innerHTML = rs.length ? '<thead><tr>' + COLS.map(function (c) { return '<th data-sort="' + c.id + '">' + esc(c.label) + (c.id === sortBy.col ? (sortBy.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rs.map(function (r) {
        return '<tr data-key="' + esc(r.key) + '" class="' + (r.key === picked ? 'pick' : '') + '">' + COLS.map(function (c) { var v = c.get(r); return '<td class="' + (c.num ? 'num' : '') + '">' + (c.show ? c.show(v, r) : esc(v)) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody>' : '';
    if (picked && book[picked]) renderDetail(picked); else $('detail').innerHTML = '';
  }
  $('gb').addEventListener('click', function (e) {
    var th = e.target.closest('[data-sort]');
    if (th) { sortBy = { col: th.dataset.sort, dir: sortBy.col === th.dataset.sort ? -sortBy.dir : (th.dataset.sort === 'name' || th.dataset.sort === 'period' ? 1 : -1) }; renderBook(); return; }
    var tr = e.target.closest('[data-key]'); if (!tr) return;
    picked = tr.dataset.key; renderBook(); $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function table(cols, rs) {
    if (!cols || !rs || !rs.length) return '<p class="small muted">No data rows.</p>';
    return '<div class="tablewrap"><table class="data"><tr>' + cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' +
      rs.slice(-40).map(function (r) { return '<tr>' + (Array.isArray(r) ? r : []).map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  }
  function scoreSelect(key, mid, part) {
    var cur = ((scores[key] || {})[mid] || {})[part];
    return '<select data-score="' + part + '" data-mid="' + esc(mid) + '"><option value="">–</option>' + [0, 1, 2, 3].map(function (n) { return '<option' + (String(cur) === String(n) ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>';
  }
  function renderDetail(key) {
    var b = book[key], pkt = b.pkt, p = pkt.profile, S = pkt.summary, st = status(pkt);
    var h = '<div class="card"><h2>' + esc(p.name || '(no name)') + (p.period ? ' <span class="muted small">· ' + esc(p.period) + '</span>' : '') + ' — ' + esc(S.level || '') + '</h2>';
    h += '<div>' + [['XP', S.xp], ['Species met', S.species], ['Behaviors seen', S.behaviors + ' / ' + S.behaviorsTotal], ['Missions', S.missions], ['Journal entries', S.journal]].map(function (x) { return '<span class="stat"><b>' + esc(x[1]) + '</b><span class="small muted">' + esc(x[0]) + '</span></span>'; }).join('') + '</div>';
    h += '<p class="small">File: ' + esc(b.file) + ' · exported ' + esc(fmtDate(pkt.exported)) + ' · class code ' + esc(pkt.classCode || '(none)') + ' · ' + st.html + '</p>';
    h += '<div class="row"><button class="btn" data-do="report">🖨️ Printable report</button><button class="btn" data-do="remove">Remove from gradebook</button></div></div>';

    var ms = Object.keys(p.missions).filter(function (k) { return p.missions[k] && p.missions[k].status === 'submitted'; });
    h += '<div class="card"><h2>🎯 Mission write-ups (' + ms.length + ')</h2>';
    if (!ms.length) h += '<p class="small muted">No missions submitted yet.</p>';
    ms.forEach(function (mid) {
      var m = p.missions[mid], def = DZ.MISSION_BY_ID[mid], cer = m.cer || {}, sc = cerScore(key, mid);
      h += '<h3>' + esc(m.title || mid) + ' <span class="muted small">' + esc(fmtDate(m.submitted)) + '</span></h3>';
      if (def) h += '<p class="small muted"><b>Question:</b> ' + esc(def.question) + '</p>';
      h += '<div class="cer"><p><b>Claim</b> <span class="muted small">(' + words(cer.claim) + ' words)</span><br>' + esc(cer.claim) + '</p><p><b>Evidence</b> <span class="muted small">(' + words(cer.evidence) + ' words)</span><br>' + esc(cer.evidence) + '</p><p><b>Reasoning</b> <span class="muted small">(' + words(cer.reasoning) + ' words)</span><br>' + esc(cer.reasoning) + '</p></div>';
      h += '<div class="score">Claim ' + scoreSelect(key, mid, 'c') + ' Evidence ' + scoreSelect(key, mid, 'e') + ' Reasoning ' + scoreSelect(key, mid, 'r') + ' <span class="total">' + (sc === null ? '' : sc + ' / 9') + '</span></div>';
      h += '<details><summary class="small">Data table the student collected</summary>' + table(m.cols, m.rows) + '</details>';
      if (def) h += '<details><summary class="small">What the scientists found (shown to the student after submitting)</summary><p class="small">' + esc(def.finding) + '</p></details>';
    });
    h += '</div>';

    var notes = p.journal.filter(function (e) { return e.kind !== 'mission'; });
    h += '<div class="card"><h2>📓 Journal notes (' + notes.length + ')</h2>' + (notes.length ? notes.map(function (e) {
      return '<p><b>' + esc(e.title || 'Note') + '</b> <span class="muted small">' + esc(fmtDate(e.t)) + (e.hasImage ? ' · 📷 had a snapshot' : '') + ' · ' + words(e.text) + ' words</span><br>' + esc(e.text || '') + '</p>';
    }).join('') : '<p class="small muted">No notes yet.</p>') + '</div>';

    var seen = Object.keys(p.sightings || {}).sort(), met = Object.keys(p.met || {});
    h += '<div class="card"><h2>✨ Behaviors spotted (' + seen.length + ')</h2><div class="chips">' + seen.map(function (k) { var a = k.split(':'); return '<span>' + esc(L.spotLabel(a[0], a[1])) + '</span>'; }).join('') + '</div>';
    h += '<h2>🔬 Species met (' + met.length + ')</h2><div class="chips">' + met.map(function (id) { var s = DZ.SPECIES_BY_ID[id]; return '<span><i>' + esc(s ? s.name : id) + '</i></span>'; }).join('') + '</div>';
    if (p.pets && p.pets.length) h += '<h2>⭐ Pets</h2><div class="chips">' + p.pets.map(function (pt) { var s = DZ.SPECIES_BY_ID[pt.sp]; return '<span>' + esc(pt.name) + ' · <i>' + esc(s ? s.name : pt.sp) + '</i>' + (pt.died ? ' (died: ' + esc(pt.why || '') + ')' : '') + '</span>'; }).join('') + '</div>';
    h += '</div>';
    $('detail').innerHTML = h;
  }
  $('detail').addEventListener('change', function (e) {
    var s = e.target.closest('[data-score]'); if (!s || !picked) return;
    var rec = scores[picked] || (scores[picked] = {}), m = rec[s.dataset.mid] || (rec[s.dataset.mid] = {});
    m[s.dataset.score] = s.value === '' ? '' : +s.value; save(KEY.scores, scores); renderBook();
  });
  $('detail').addEventListener('click', function (e) {
    var b = e.target.closest('[data-do]'); if (!b || !picked || !book[picked]) return;
    if (b.dataset.do === 'report') {
      var pkt = book[picked].pkt, w = window.open('', '_blank');
      if (!w) { toast('The browser blocked the report window. Allow pop-ups for this page.', 'bad'); return; }
      w.document.write(DZ.reportHTML(pkt, pkt.profile.journal)); w.document.close();
    }
    if (b.dataset.do === 'remove' && confirm('Remove ' + (book[picked].pkt.profile.name || 'this student') + ' from the gradebook? (Their scores stay saved.)')) {
      delete book[picked]; picked = null; save(KEY.book, book); renderBook();
    }
  });
  $('clearGb').addEventListener('click', function () {
    if (!Object.keys(book).length) return;
    if (!confirm('Remove all imported journals from this browser? Your rubric scores are kept, and students keep their own files.')) return;
    book = {}; picked = null; save(KEY.book, book); renderBook(); $('gbMsg').textContent = '';
  });

  /* ------------------------------ CSV ------------------------------ */
  function csvCell(v) {
    var s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // keep spreadsheets from running a cell as a formula
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  $('csv').addEventListener('click', function () {
    var rs = rows(); if (!rs.length) { toast('Import some journals first.', 'bad'); return; }
    var mids = DZ.MISSIONS.map(function (m) { return m.id; }).filter(function (id) { return setup.missions.indexOf(id) >= 0 || rs.some(function (r) { return r.p.missions[id] && r.p.missions[id].status === 'submitted'; }); });
    var head = ['Student', 'Period', 'Level', 'XP', 'Species met', 'Behaviors seen', 'Missions submitted', 'Journal notes', 'CER average (/9)', 'File check', 'Class code', 'Exported'];
    mids.forEach(function (id) { var t = DZ.MISSION_BY_ID[id].title; head.push(t + ' — submitted', t + ' — CER (/9)'); });
    var lines = [head.map(csvCell).join(',')];
    rs.sort(function (a, b) { return (a.p.period + a.p.name).localeCompare(b.p.period + b.p.name); }).forEach(function (r) {
      var avg = avgScore(r.key, r.pkt);
      var row = [r.p.name, r.p.period, r.s.level, r.s.xp, r.s.species, r.s.behaviors, r.s.missions, r.p.journal.filter(function (e) { return e.kind !== 'mission'; }).length,
        avg === null ? '' : avg.toFixed(1), r.st.k === 'ok' ? 'ok' : r.st.k === 'edited' ? 'EDITED' : 'other class', r.pkt.classCode, localStamp(r.pkt.exported)];
      mids.forEach(function (id) { var m = r.p.missions[id], sc = cerScore(r.key, id); row.push(m && m.status === 'submitted' ? 'yes' : '', sc === null ? '' : sc); });
      lines.push(row.map(csvCell).join(','));
    });
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'DropZoo-gradebook-' + (setup.code || 'class') + '-' + localDate() + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });

  /* ------------------------------ start ------------------------------ */
  buildSetup(); save(KEY.setup, setup);
  $('gbCode').value = setup.code;
  renderBook();
  window.DZTeacher = { get setup() { return setup; }, get book() { return book; }, importFiles: importFiles, classConfig: classConfig }; // for debugging
})();
