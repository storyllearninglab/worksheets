/* Story Learning Lab: word lists for the worksheet makers.
   Adds a "Word lists" button above the maker's word box (#sll-words).
   - Story Learning Lab lists: free lists for everyone, more lists with Pro.
   - My lists: saved on this device for everyone; Pro members' lists sync across devices
     (the same lists as on the members site, app.storylearninglab.com).
   Use: a script tag for sll-lists.js with data-format="words", "def", "defsent" or "sentences". */
(function () {
  'use strict';
  var me = document.currentScript;
  var FORMAT = (me && me.getAttribute('data-format')) || 'words';
  var SB_URL = 'https://fmalmeqcyhtrqllhkddu.supabase.co';
  var SB_KEY = 'sb_publishable_Rzaqq2xYud8JAjlOAmvF_Q_mLjkmlAV';
  var LOCAL = 'sll-my-lists';
  var MEMBERS = 'https://app.storylearninglab.com/';
  var sb = null, user = null, pro = false, builtin = null, mine = null, tab = 'sll', grade = 'All', box = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function loadLib() {
    return new Promise(function (res) {
      if (window.supabase && window.supabase.createClient) return res(true);
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      s.onload = function () { res(true); }; s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
  }
  function client() {
    if (sb) return Promise.resolve(sb);
    return loadLib().then(function (ok) {
      if (!ok || !window.supabase) return null;
      try { sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } }); } catch (e) { sb = null; }
      return sb;
    });
  }

  /* ---------- turning a list into what this maker needs ---------- */
  function clean(s) { return String(s || '').replace(/[|:\n]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function toText(words) {
    var missing = 0, lines = words.map(function (x) {
      var w = clean(x.w), d = clean(x.d), s = clean(x.s);
      if (FORMAT === 'def') { if (!d) missing++; return w + ': ' + d; }
      if (FORMAT === 'defsent') { if (!d || !s) missing++; return w + ': ' + d + (s ? ' | ' + s : ''); }
      if (FORMAT === 'sentences') { if (!s) missing++; return s; }
      return w;
    });
    if (FORMAT === 'sentences') lines = lines.filter(Boolean);
    return { text: lines.join('\n'), missing: missing };
  }
  function fromText(t) {
    return String(t || '').split(FORMAT === 'words' ? /\n|,/ : /\n/).map(function (line) {
      line = line.trim(); if (!line) return null;
      if (FORMAT === 'sentences') return { w: line.split(' ')[0].replace(/[^\w'-]/g, ''), s: line };
      var parts = line.split('|'), head = parts[0], i = head.indexOf(':');
      var o = { w: (i >= 0 ? head.slice(0, i) : head).trim() };
      if (i >= 0 && head.slice(i + 1).trim()) o.d = head.slice(i + 1).trim();
      if (parts[1] && parts[1].trim()) o.s = parts[1].trim();
      return o.w ? o : null;
    }).filter(Boolean).slice(0, 200);
  }
  function fill(list) {
    var ta = document.getElementById('sll-words'); if (!ta) return;
    var r = toText(list.words || []);
    if (!r.text) { note('This list has no example sentences for this maker.'); return; }
    ta.value = r.text;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
    /* puzzle makers only rebuild when their Create button is pressed */
    var make = document.getElementById('sll-create') || document.getElementById('sll-shuffle');
    if (make) make.click();
    close();
    var msg = 'Loaded “' + list.title + '” (' + (list.words || []).length + ' words).';
    if (r.missing && FORMAT === 'def') msg += ' Some words have no meaning yet: add one after each colon.';
    if (r.missing && FORMAT === 'defsent') msg += ' Some words need a meaning or a sentence: add them in the box.';
    toast(msg);
    try { ta.focus({ preventScroll: true }); } catch (e) {}
  }

  /* ---------- data ---------- */
  function localLists() { try { return JSON.parse(localStorage.getItem(LOCAL) || '[]'); } catch (e) { return []; } }
  function saveLocal(arr) { try { localStorage.setItem(LOCAL, JSON.stringify(arr)); return true; } catch (e) { return false; } }
  function loadAll() {
    return client().then(function (c) {
      if (!c) { builtin = builtin || []; mine = localLists(); return; }
      return c.auth.getSession().then(function (r) {
        user = r.data && r.data.session ? r.data.session.user : null;
        var jobs = [c.from('word_lists').select('slug,title,grade,category,tier,words,sort_order').order('sort_order')];
        if (user) jobs.push(c.rpc('is_pro'));
        return Promise.all(jobs).then(function (res) {
          builtin = (res[0] && res[0].data) || [];
          pro = !!(res[1] && res[1].data === true);
          if (user && pro) return c.from('teacher_lists').select('id,title,unit,week,words,sort_order,updated_at').order('unit').order('sort_order').order('title').then(function (m) { mine = (m && m.data) || []; });
          mine = localLists();
        });
      });
    });
  }

  /* ---------- panel ---------- */
  function css() {
    if (document.getElementById('sllw-css')) return;
    var s = document.createElement('style'); s.id = 'sllw-css';
    s.textContent = '.sllw-btn{display:inline-flex;align-items:center;gap:6px;margin:0 0 8px;padding:8px 14px;min-height:40px;border-radius:10px;border:1.5px solid #2b5b84;background:#fff;color:#2b5b84;font:600 14px/1.2 inherit;cursor:pointer}.sllw-btn:hover{background:#e8f0f7}' +
      '.sllw-ov{position:fixed;inset:0;background:rgba(20,32,46,.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow:auto}' +
      '.sllw{background:#fff;color:#1f2d3a;border-radius:18px;width:100%;max-width:640px;box-shadow:0 20px 60px rgba(0,0,0,.25);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '.sllw header{display:flex;align-items:center;gap:10px;padding:16px 18px 8px}.sllw h2{margin:0;font-size:19px;flex:1;color:#1f3a52}' +
      '.sllw .x{border:0;background:#f0f4f8;border-radius:10px;width:40px;height:40px;font-size:20px;cursor:pointer}' +
      '.sllw .tabs{display:flex;gap:6px;padding:0 18px}.sllw .tabs button{flex:1;padding:10px;border:0;border-bottom:3px solid transparent;background:none;font:600 15px inherit;color:#5b6b7a;cursor:pointer}.sllw .tabs button[aria-selected=true]{color:#2b5b84;border-color:#2b5b84}' +
      '.sllw .body{padding:12px 18px 18px;max-height:64vh;overflow:auto}' +
      '.sllw .chips{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 10px}.sllw .chips button{border:1.5px solid #dfe7ef;background:#fff;border-radius:99px;padding:5px 12px;font:600 13px inherit;cursor:pointer;min-height:34px}.sllw .chips button[aria-pressed=true]{background:#1f3a52;border-color:#1f3a52;color:#fff}' +
      '.sllw h3{font-size:13px;color:#5b6b7a;margin:14px 0 6px;font-weight:700}' +
      '.sllw .row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid #e3e9ef;background:#fff;border-radius:12px;padding:10px 12px;margin:0 0 6px;cursor:pointer;font:inherit;color:inherit;min-height:48px}.sllw .row:hover{border-color:#2b5b84}' +
      '.sllw .row b{flex:1;font-weight:600}.sllw .row small{color:#6b7b8a}.sllw .tag{font-size:11px;font-weight:700;border-radius:99px;padding:2px 8px;background:#e3f5ea;color:#1f7a45}.sllw .tag.pro{background:#f1ebfb;color:#6a3fb5}' +
      '.sllw .mrow{display:flex;align-items:center;gap:6px;margin:0 0 6px}.sllw .mrow .row{margin:0;flex:1;min-width:0}.sllw .row[aria-disabled=true]{cursor:default;opacity:.75}.sllw .del{border:0!important;background:none!important;color:#a3261b;font:600 13px inherit;cursor:pointer;padding:6px}' +
      '.sllw .note{background:#fff7e8;border:1px solid #f1d9a8;border-radius:10px;padding:9px 12px;font-size:14px;margin:6px 0 10px}.sllw .note a{color:#2b5b84;font-weight:700}' +
      '.sllw form{border:1px solid #e3e9ef;border-radius:12px;padding:12px;margin:10px 0;display:grid;gap:8px}.sllw label{font-size:13px;font-weight:600;color:#33475b;display:grid;gap:4px}' +
      '.sllw input{font:16px inherit;padding:9px 11px;border:1.5px solid #dfe7ef;border-radius:10px}.sllw .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
      '.sllw .go{background:#2b5b84;color:#fff;border:0;border-radius:10px;padding:10px 16px;font:700 15px inherit;cursor:pointer;min-height:44px}.sllw .lite{background:#fff;color:#2b5b84;border:1.5px solid #2b5b84}' +
      '.sllw-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#1f3a52;color:#fff;padding:11px 16px;border-radius:12px;z-index:10000;font:15px system-ui,sans-serif;max-width:90vw;box-shadow:0 10px 30px rgba(0,0,0,.25)}' +
      '@media print{.sllw-btn,.sllw-ov,.sllw-toast{display:none!important}}';
    document.head.appendChild(s);
  }
  function toast(t) { var d = document.createElement('div'); d.className = 'sllw-toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4200); }
  function note(t) { var n = box && box.querySelector('.msg'); if (n) n.innerHTML = '<div class="note">' + t + '</div>'; else toast(t); }
  function close() { var o = document.getElementById('sllw-ov'); if (o) o.remove(); }

  function open() {
    css(); close();
    var o = document.createElement('div'); o.className = 'sllw-ov'; o.id = 'sllw-ov';
    o.innerHTML = '<div class="sllw" role="dialog" aria-modal="true" aria-labelledby="sllwT"><header><h2 id="sllwT">Word lists</h2><button class="x" data-x aria-label="Close">×</button></header>' +
      '<div class="tabs" role="tablist"><button role="tab" data-tab="sll">Story Learning Lab lists</button><button role="tab" data-tab="mine">My lists</button></div><div class="body"><div class="msg"></div><div class="list"><p>Loading…</p></div></div></div>';
    document.body.appendChild(o); box = o;
    o.addEventListener('click', onClick);
    o.addEventListener('submit', onSubmit);
    paint();
    loadAll().then(paint, function () { builtin = builtin || []; mine = localLists(); paint(); });
  }
  function paint() {
    if (!box) return;
    box.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab); });
    var el = box.querySelector('.list');
    if (builtin === null) { el.innerHTML = '<p>Loading…</p>'; return; }
    el.innerHTML = tab === 'sll' ? paintSll() : paintMine();
  }
  function paintSll() {
    var h = '<div class="chips" role="group" aria-label="Grade">' + ['All', 'K', '1', '2', '3'].map(function (g) {
      return '<button data-grade="' + g + '" aria-pressed="' + (grade === g) + '">' + (g === 'All' ? 'All grades' : g === 'K' ? 'Kindergarten' : 'Grade ' + g) + '</button>'; }).join('') + '</div>';
    var shown = builtin.filter(function (l) { return grade === 'All' || l.grade === grade; });
    var cats = [];
    shown.forEach(function (l) { if (cats.indexOf(l.category) < 0) cats.push(l.category); });
    if (!pro) h += '<div class="note">More lists with meanings and example sentences come with <b>Pro</b>. <a href="' + MEMBERS + '#/pricing" target="_blank" rel="noopener">See Pro</a></div>';
    cats.forEach(function (c) {
      h += '<h3>' + esc(c) + '</h3>';
      shown.filter(function (l) { return l.category === c; }).forEach(function (l) {
        h += '<button class="row" data-sll="' + esc(l.slug) + '"><b>' + esc(l.title) + '</b><small>' + (l.grade === 'K' ? 'K' : 'Grade ' + esc(l.grade)) + ' · ' + l.words.length + ' words</small>' + (l.tier === 'pro' ? '<span class="tag pro">Pro</span>' : '<span class="tag">Free</span>') + '</button>';
      });
    });
    if (!pro) h += '<h3>Pro lists</h3><div class="row" aria-disabled="true"><b>Feelings, Weather, Plants, Seasons, Habitats, Describing Characters and more</b><span class="tag pro">Pro</span></div>';
    return h;
  }
  function paintMine() {
    var h = '';
    if (!user) h += '<div class="note">Your lists are saved on <b>this device</b>. With <b>Pro</b>, sign in and your lists sync to every device and open in every maker. <a href="#" data-signin>Sign in</a></div>';
    else if (!pro) h += '<div class="note">Your lists are saved on <b>this device</b>. <a href="' + MEMBERS + '#/pricing" target="_blank" rel="noopener">Pro</a> keeps them on all your devices.</div>';
    else h += '<div class="note">Your lists sync across devices. Edit them on the <a href="' + MEMBERS + '#/lists" target="_blank" rel="noopener">members site</a>.</div>';
    h += '<button class="go lite" data-new>Save the words in the box as a list</button><div class="newform"></div>';
    var arr = mine || [];
    if (!arr.length) return h + '<p style="color:#6b7b8a">No lists yet. Type or paste words into the maker, then save them here.</p>';
    var units = [];
    arr.forEach(function (l) { var u = l.unit || 'Other lists'; if (units.indexOf(u) < 0) units.push(u); });
    units.forEach(function (u) {
      h += '<h3>' + esc(u) + '</h3>';
      arr.forEach(function (l, i) {
        if ((l.unit || 'Other lists') !== u) return;
        h += '<div class="mrow"><button class="row" data-mine="' + i + '"><b>' + esc(l.title) + '</b><small>' + (l.week ? esc(l.week) + ' · ' : '') + (l.words || []).length + ' words</small></button><button class="del" data-del="' + i + '" aria-label="Delete ' + esc(l.title) + '">Delete</button></div>';
      });
    });
    return h;
  }
  function onClick(e) {
    var t = e.target;
    if (t === box || t.closest('[data-x]')) return close();
    var b;
    if ((b = t.closest('[data-tab]'))) { tab = b.getAttribute('data-tab'); paint(); return; }
    if ((b = t.closest('[data-grade]'))) { grade = b.getAttribute('data-grade'); paint(); return; }
    if ((b = t.closest('[data-sll]'))) { var l = builtin.filter(function (x) { return x.slug === b.getAttribute('data-sll'); })[0]; if (l) fill(l); return; }
    if ((b = t.closest('[data-mine]'))) { fill(mine[+b.getAttribute('data-mine')]); return; }
    if ((b = t.closest('[data-del]'))) { del(+b.getAttribute('data-del')); return; }
    if (t.closest('[data-new]')) { newForm(); return; }
    if (t.closest('[data-signin]')) { e.preventDefault(); signInForm(); return; }
  }
  function newForm() {
    var ta = document.getElementById('sll-words'), words = fromText(ta && ta.value);
    var f = box.querySelector('.newform');
    if (!words.length) { f.innerHTML = '<div class="note">The word box is empty. Type or paste your words into the maker first.</div>'; return; }
    f.innerHTML = '<form data-save><label>List name<input name="title" required maxlength="80" placeholder="e.g. Week 3 spelling"></label>' +
      '<div class="two"><label>Unit or module (optional)<input name="unit" maxlength="60" placeholder="e.g. Module 2"></label><label>Week (optional)<input name="week" maxlength="30" placeholder="e.g. Week 3"></label></div>' +
      '<small style="color:#6b7b8a">' + words.length + ' words from the box will be saved' + (words.some(function (w) { return w.d; }) ? ', with their meanings' : '') + '.</small>' +
      '<div><button class="go" type="submit">Save list</button></div></form>';
    var i = f.querySelector('input'); if (i) i.focus();
  }
  function onSubmit(e) {
    e.preventDefault();
    var f = e.target;
    if (f.hasAttribute('data-signin-form')) return sendLink(f);
    var ta = document.getElementById('sll-words');
    var rec = { title: f.title.value.trim(), unit: f.unit.value.trim() || null, week: f.week.value.trim() || null, words: fromText(ta && ta.value) };
    if (!rec.title) return;
    if (user && pro && sb) {
      sb.from('teacher_lists').insert(rec).select('id,title,unit,week,words,sort_order,updated_at').then(function (r) {
        if (r.error) { note('That list could not be saved. Please try again.'); return; }
        mine = (mine || []).concat(r.data || []); paint(); toast('Saved “' + rec.title + '” to your lists.');
      });
    } else {
      var arr = localLists(); rec.id = 'local-' + Date.now(); arr.push(rec);
      if (!saveLocal(arr)) { note('This browser would not save the list. Try a different browser.'); return; }
      mine = arr; paint(); toast('Saved “' + rec.title + '” on this device.');
    }
  }
  function del(i) {
    var l = mine[i]; if (!l) return;
    var row = box.querySelector('[data-del="' + i + '"]');
    if (row && row.getAttribute('data-sure') !== '1') { row.setAttribute('data-sure', '1'); row.textContent = 'Tap again to delete'; return; }
    if (user && pro && sb && l.id && String(l.id).indexOf('local-') !== 0) {
      sb.from('teacher_lists').delete().eq('id', l.id).then(function (r) { if (r.error) { note('That list could not be deleted.'); return; } mine.splice(i, 1); paint(); });
    } else { var arr = localLists().filter(function (x) { return x.id !== l.id; }); saveLocal(arr); mine = arr; paint(); }
  }
  function signInForm() {
    var f = box.querySelector('.newform');
    f.innerHTML = '<form data-signin-form><label>Your email<input name="email" type="email" required autocomplete="email" placeholder="you@school.org"></label><small style="color:#6b7b8a">We\'ll email you a sign-in link. It is the same account as the Classroom Screen and the members site.</small><div><button class="go" type="submit">Send link</button></div></form>';
    f.querySelector('input').focus();
  }
  function sendLink(f) {
    client().then(function (c) {
      if (!c) { note('Sign-in is not available right now.'); return; }
      c.auth.signInWithOtp({ email: f.email.value.trim(), options: { emailRedirectTo: location.origin + location.pathname } }).then(function (r) {
        note(r.error ? 'That did not work. Please check the email address.' : 'Check your inbox for a sign-in link, then come back to this page.');
      });
    });
  }

  /* ---------- button ---------- */
  function addButton() {
    var ta = document.getElementById('sll-words');
    if (!ta || document.getElementById('sllw-open')) return;
    css();
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'sllw-open'; b.className = 'sllw-btn';
    b.innerHTML = '<span aria-hidden="true">☰</span> Word lists';
    b.title = 'Load a word list into this maker, or save these words as a list';
    b.addEventListener('click', open);
    var label = ta.closest('label');
    var anchor = label || ta;
    anchor.parentNode.insertBefore(b, anchor);
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
  window.SLLWordLists = { open: open, _toText: toText, _fromText: fromText };
})();
