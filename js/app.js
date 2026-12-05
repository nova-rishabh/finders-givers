/* app.js: board, post form, detail dialog, returned view, who-are-you. Owner: Builder 2. */
(function () {
  var fType = 'all', fCat = 'all', fQ = '';
  var photoData = '';
  var whoResolve = null;
  var fMine = false, fSort = 'new';
  var editId = null, draftTimer = null;
  var fPlace = 'all', photoColour = '', downOn = null;

  window.App = { render: render, openItem: openItem, askWho: askWho };

  var NO_CONTACT = 'Keep contact details out. People reach you through the chat here.';
  function isContact(text) { return !!(text && window.Claims && Claims.looksLikeContact && Claims.looksLikeContact(text)); }
  function first(name) { return String(name || 'Someone').split(' ')[0]; }
  function me() { return Store.me(); }
  /* Hidden by the desk, or reported by two or more people: never listed or counted. */
  function visible(i) { return !!i && i.hidden !== true && (i.flags || []).length < 2; }
  function isoOf(ms) { var d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function fresh(i) { return Math.max(i.created || 0, i.bumpedAt || 0); }
  function active() {
    return Store.items.all().filter(function (i) { return i.status === 'active' && visible(i); })
      .sort(function (a, b) { return fresh(b) - fresh(a); });
  }

  /* ---------- who are you ---------- */
  function whoHtml() {
    var cur = me();
    var list = Store.users.all().map(function (u) {
      return '<button type="button" class="who-opt" data-who="' + esc(u.id) + '"' + (cur && cur.id === u.id ? ' aria-current="true"' : '') + '>' +
        '<b>' + esc(u.name) + '</b>' + (u.group ? ' <span class="muted small">' + esc(u.group) + '</span>' : '') + '</button>';
    }).join('');
    return '<div class="stack"><h2>' + (cur ? 'Switch person' : 'Sign in to continue') + '</h2>' +
      '<p class="muted">Pick a demo student, or make your profile below. Open a second tab as someone else to try the other side.</p>' +
      (list ? '<div class="who-list">' + list + '</div>' : '') +
      '<form id="who-form" class="stack" novalidate><h3>' + (list ? 'Not on the list?' : 'Add yourself') + '</h3>' +
      '<div class="field"><label for="who-name">Your name</label><input id="who-name" maxlength="30" autocomplete="off"><div class="error" id="who-err" role="alert"></div></div>' +
      '<div class="field"><label for="who-group">Class or group (optional)</label><input id="who-group" maxlength="30" placeholder="Class 9B" autocomplete="off"></div>' +
      '<div class="row end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Continue</button></div></form>' +
      (cur ? '<div class="row"><button type="button" class="btn danger small" data-hm-out>Sign out of ' + esc(cur.name) + '</button></div>' : '') + '</div>';
  }
  function openPicker() { UI.dialog(whoHtml()); }
  function finishWho(user) {
    var r = whoResolve; whoResolve = null;
    UI.closeDialog();
    if (r) r(user);
  }
  function askWho() {
    var m = me();
    if (m) return Promise.resolve(m);
    return new Promise(function (resolve) {
      if (whoResolve) { var prev = whoResolve; whoResolve = function (u) { prev(u); resolve(u); }; }
      else whoResolve = resolve;
      openPicker();
    });
  }
  document.addEventListener('close', function (e) {
    if (e.target && e.target.id === 'dialog' && whoResolve) { var r = whoResolve; whoResolve = null; r(null); }
    if (e.target && e.target.id === 'dialog' && /^#item=/.test(location.hash)) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { location.hash = ''; }
    }
  }, true);
  /* A click on the backdrop (outside the dialog box) closes it. */
  document.addEventListener('mousedown', function (e) { downOn = e.target; }, true);
  document.addEventListener('click', function (e) {
    var d = $('#dialog');
    if (!d || !d.open || e.target !== d || (downOn && downOn !== d)) return;
    var r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) UI.closeDialog();
  });

  /* ---------- deep links ---------- */
  function hashId() { var m = /^#item=(.+)$/.exec(location.hash); if (!m) return ''; try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }
  function shownId() { var d = $('#dialog'); var det = d && d.open ? $('.detail', d) : null; return det ? det.getAttribute('data-id') : ''; }
  function fromHash() {
    var id = hashId();
    if (id) { if (id !== shownId() && Store.items.get(id)) openItem(id); }
    else if (shownId()) UI.closeDialog();
  }
  window.addEventListener('hashchange', fromHash);
  function itemLink(id) { return location.href.split('#')[0] + '#item=' + encodeURIComponent(id); }
  function copyText(text) {
    function fallback() {
      var ok = false, host = $('#dialog').open ? $('#dialog') : document.body;
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      host.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e) {}
      host.removeChild(ta);
      UI.toast(ok ? copied : 'Could not copy the link');
    }
    var copied = Store.shared ? 'Link copied.' : 'Link copied. It opens on this device only.';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { UI.toast(copied); }, fallback);
    } else fallback();
  }

  /* ---------- tag card ---------- */
  function cardHtml(it, returned) {
    var m = me();
    var mine = m && it.ownerId === m.id;
    var photo = it.photo
      ? '<div class="tag-photo"><img src="' + esc(it.photo) + '" alt="" loading="lazy"></div>'
      : '<div class="tag-photo none" aria-hidden="true">' + esc((it.category || '?').charAt(0)) + '</div>';
    var bumped = '';
    if (!returned && it.type === 'lost' && it.bumpedAt) {
      var bn = daysBetween(isoOf(it.bumpedAt), today());
      bumped = 'Still missing, checked ' + (bn <= 0 ? 'today' : bn === 1 ? 'yesterday' : bn + ' days ago');
    }
    var meta = [it.place, returned ? niceDate((it.returnedAt ? new Date(it.returnedAt - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : ''))
      : bumped ? bumped : (it.type === 'lost' && it.date && daysBetween(it.date, today()) >= 3 ? daysBetween(it.date, today()) + ' days missing' : niceDate(it.date))].filter(Boolean).join(' · ');
    return '<button type="button" class="tag-card ' + esc(it.type) + (mine ? ' mine' : '') + '" data-open-item="' + esc(it.id) + '">' +
      photo +
      '<span class="pill ' + (returned ? 'returned' : esc(it.type)) + '">' + (returned ? 'Returned' : it.type === 'lost' ? 'Lost' : 'Found') + '</span>' +
      '<span class="tag-name">' + esc(it.name) + '</span>' +
      '<span class="tag-meta">' + esc(meta) + '</span>' +
      (returned ? '<span class="stamp">Returned</span>' : '<span class="tag-desc">' + esc(it.desc || '') + '</span>') +
      '</button>';
  }

  /* ---------- board ---------- */
  function renderHead() {
    var all = Store.items.all().filter(visible);
    if (!all.length) { $('#board-head').innerHTML = '<h1>Lost something? Found something?</h1>'; return; }
    var l = all.filter(function (i) { return i.status === 'active' && i.type === 'lost'; }).length;
    var f = all.filter(function (i) { return i.status === 'active' && i.type === 'found'; }).length;
    var r = all.filter(function (i) { return i.status === 'returned'; }).length;
    $('#board-head').innerHTML = '<h1>Lost something? Found something?</h1>' +
      '<div class="counts"><div class="count"><b>' + l + '</b> <span>lost</span></div>' +
      '<div class="count"><b>' + f + '</b> <span>found</span></div>' +
      '<div class="count"><b>' + r + '</b> <span>returned</span></div></div>';
  }
  function renderControls() {
    var box = $('#board-controls');
    var focused = document.activeElement && document.activeElement.id === 'board-q';
    var sortFocused = document.activeElement && document.activeElement.id === 'board-sort';
    if (!me()) fMine = false;
    function sopt(v, label) { return '<option value="' + v + '"' + (fSort === v ? ' selected' : '') + '>' + label + '</option>'; }
    var pos = focused ? document.activeElement.selectionStart : 0;
    var cats = CATEGORIES.filter(function (c) { return active().some(function (i) { return i.category === c; }); });
    if (fCat !== 'all' && cats.indexOf(fCat) < 0) fCat = 'all';
    var places = PLACES.filter(function (p) { return active().some(function (i) { return i.place === p; }); });
    if (fPlace !== 'all' && places.indexOf(fPlace) < 0) fPlace = 'all';
    function chip(kind, val, label, cur) {
      return '<button type="button" class="chip' + (cur === val ? ' on' : '') + '" data-' + kind + '="' + esc(val) + '" aria-pressed="' + (cur === val) + '">' + esc(label) + '</button>';
    }
    box.innerHTML = '<div class="row"><input class="search grow" id="board-q" type="search" placeholder="Search name, place or category" aria-label="Search items" value="' + esc(fQ) + '" style="min-width:180px">' +
      '<select id="board-sort" aria-label="Sort items" style="width:auto;flex:0 0 auto">' + sopt('new', 'Newest') + sopt('old', 'Oldest') + sopt('missing', 'Missing longest') + '</select></div>' +
      '<div class="chips" role="group" aria-label="Type">' + chip('ftype', 'all', 'All', fType) + chip('ftype', 'lost', 'Lost', fType) + chip('ftype', 'found', 'Found', fType) +
      (me() ? '<button type="button" class="chip' + (fMine ? ' on' : '') + '" data-fmine="1" aria-pressed="' + fMine + '">My posts</button>' : '') + '</div>' +
      '<div class="chips" role="group" aria-label="Category">' + chip('fcat', 'all', 'All categories', fCat) +
      cats.map(function (c) { return chip('fcat', c, c, fCat); }).join('') + '</div>' +
      '<div class="chips" role="group" aria-label="Where">' + chip('fplace', 'all', 'All places', fPlace) +
      places.map(function (p) { return chip('fplace', p, p, fPlace); }).join('') + '</div>' +
      '<p class="muted small" id="board-count" aria-live="polite"></p>';
    if (focused) { var q = $('#board-q'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) {} }
    if (sortFocused) $('#board-sort').focus();
  }
  function renderGrid() {
    var q = fQ.trim().toLowerCase();
    var list = active().filter(function (i) {
      if (fType !== 'all' && i.type !== fType) return false;
      if (fCat !== 'all' && i.category !== fCat) return false;
      if (fPlace !== 'all' && i.place !== fPlace) return false;
      if (fMine && !(me() && i.ownerId === me().id)) return false;
      if (q && [i.name, i.desc, i.place, i.placeNote, i.category].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    if (fSort === 'old') list.reverse();
    else if (fSort === 'missing') list.sort(function (a, b) {
      if (a.type !== b.type) return a.type === 'lost' ? -1 : 1;
      return String(a.date || '') < String(b.date || '') ? -1 : String(a.date || '') > String(b.date || '') ? 1 : 0;
    });
    var g = $('#board-grid');
    var bc = $('#board-count');
    var freshBoard = !Store.items.all().filter(visible).length;
    if (bc) bc.textContent = freshBoard ? '' : list.length + (list.length === 1 ? ' item' : ' items');
    if (freshBoard) {
      g.innerHTML = '<div class="empty"><h3>The board is empty</h3>' +
        '<p class="muted">Lost something, or found something? Post it here and everyone can see it.</p>' +
        '<button class="btn primary" type="button" data-view="post">Post the first item</button></div>';
      return;
    }
    if (!list.length) {
      var none = !active().length;
      g.innerHTML = '<div class="empty"><h3>' + (none ? 'Nothing on the board yet' : 'No items match') + '</h3>' +
        '<p class="muted">' + (none ? 'Be the first to post a lost or found item.' : 'Try a different search or clear the filters.') + '</p>' +
        (none ? '<button class="btn primary" type="button" data-view="post">Post an item</button>'
          : '<div class="row"><button class="btn" type="button" data-act="clear">Clear filters</button><button class="btn primary" type="button" data-view="post">Post an item</button></div>') + '</div>';
      return;
    }
    g.innerHTML = list.map(function (i) { return cardHtml(i, false); }).join('');
  }
  function renderReturned() {
    var list = Store.items.all().filter(function (i) { return i.status === 'returned' && visible(i); })
      .sort(function (a, b) { return (b.returnedAt || 0) - (a.returnedAt || 0); });
    var n = list.length;
    $('#returned-root').innerHTML = '<h2>' + n + (n === 1 ? ' thing back with its owner' : ' things back with their owners') + '</h2>' +
      (n ? '<div class="board-grid-inline" id="returned-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px">' +
        list.map(function (i) { return cardHtml(i, true); }).join('') + '</div>'
        : '<div class="empty"><h3>Nothing returned yet</h3><p class="muted">When an owner gets their item back, it shows up here.</p></div>');
  }
  function render() {
    renderHead(); renderControls(); renderGrid(); renderReturned();
    var m = me();
    $('#me-chip').textContent = m ? 'You: ' + m.name : 'Sign in';
    var n = (window.Claims && Claims.unreadCount) ? Claims.unreadCount() : 0;
    var b = $('#inbox-badge');
    if (b) { b.textContent = n; b.hidden = !n; }
    var sample = Store.items.all().some(function (i) { return i.sample; });
    var sn = $('#sample-note');
    if (sn) { sn.hidden = !sample; sn.textContent = 'Showing sample listings.'; }
  }

  /* ---------- detail ---------- */
  function openItem(id) {
    var it = Store.items.get(id);
    if (!it) return;
    var m = me();
    var mine = m && it.ownerId === m.id;
    var isActive = it.status === 'active';
    var photo = it.photo ? '<div class="detail-photo" data-act="zoom" role="button" tabindex="0" aria-label="Open photo full size" title="Open photo full size" style="cursor:zoom-in"><img src="' + esc(it.photo) + '" alt="' + esc(it.name) + '"></div>' : '';
    var canBump = isActive && mine && it.type === 'lost' && it.date && daysBetween(it.date, today()) >= 3 &&
      !(it.bumpedAt && isoOf(it.bumpedAt) === today());
    var report = '';
    if (isActive && !mine) {
      report = m && (it.flags || []).indexOf(m.id) >= 0
        ? '<p class="muted small">You reported this listing.</p>'
        : '<button type="button" class="link" data-act="report">Report this listing</button>';
    }
    var where = it.place + (it.placeNote ? ', ' + it.placeNote : '');
    var acts = '';
    if (isActive && window.Claims && Claims.actionsFor) acts += Claims.actionsFor(it) || '';
    var tools = '<div class="row"><button class="btn small" type="button" data-act="copy-link">Copy link</button>' +
      (isActive ? '<button class="btn small" type="button" data-act="print">Print notice</button>' : '') +
      (isActive && mine ? '<button class="btn small" type="button" data-act="edit">Edit</button>' : '') +
      (canBump ? '<button class="btn small" type="button" data-act="bump">Still missing</button>' : '') + '</div>';
    if (isActive && mine) {
      acts += '<div id="own-actions" class="row"><button class="btn primary" type="button" data-act="ask-return">Mark as returned</button>' +
        '<button class="btn danger" type="button" data-act="ask-delete">Delete</button></div>';
    }
    var html = '<div class="detail" data-id="' + esc(it.id) + '">' +
      '<div class="row between"><span class="pill ' + (isActive ? esc(it.type) : 'returned') + '">' + (isActive ? (it.type === 'lost' ? 'Lost' : 'Found') : 'Returned') + '</span>' +
      '<button class="btn small" type="button" data-close>Close</button></div>' +
      photo + '<h2>' + esc(it.name) + '</h2>' +
      '<dl class="detail-facts">' +
      '<div><dt>Category</dt><dd>' + esc(it.category) + '</dd></div>' +
      '<div><dt>Where</dt><dd>' + esc(where) + '</dd></div>' +
      '<div><dt>When</dt><dd>' + esc(niceDate(it.date)) + '</dd></div>' +
      '<div><dt>Posted by</dt><dd>' + esc(first(Store.userName(it.ownerId))) + '</dd></div></dl>' +
      (it.desc ? '<p>' + esc(it.desc) + '</p>' : '') + tools +
      (acts ? '<div class="actions">' + acts + '</div>' : '') + report +
      (isActive && window.Match && Match.html ? Match.html(it) || '' : '') +
      '</div>';
    UI.dialog(html);
    if (hashId() !== it.id) location.hash = '#item=' + encodeURIComponent(it.id);
  }

  function openPhoto(id) {
    var it = Store.items.get(id);
    if (!it || !it.photo) return;
    UI.dialog('<div class="detail" data-id="' + esc(it.id) + '">' +
      '<div class="row between"><button class="btn small" type="button" data-act="zoom-back">Back</button>' +
      '<button class="btn small" type="button" data-close>Close</button></div>' +
      '<img src="' + esc(it.photo) + '" alt="' + esc(it.name) + '" style="display:block;max-width:100%;height:auto;margin:0 auto"></div>');
  }

  /* ---------- print a notice ---------- */
  function printNotice(id) {
    var it = Store.items.get(id);
    if (!it) return;
    var w = window.open('', '_blank');
    if (!w) { UI.toast('Allow pop-ups to print the notice.'); return; }
    var lost = it.type === 'lost';
    var where = it.place + (it.placeNote ? ', ' + it.placeNote : '');
    var when = it.date ? new Date(it.date + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    var css = 'body{font-family:"Atkinson Hyperlegible",Arial,Helvetica,sans-serif;color:#111;background:#fff;margin:0;padding:32px;text-align:center}' +
      '.kind{font-size:96px;font-weight:800;line-height:1;margin:0 0 16px;padding:16px;border:8px solid #111;letter-spacing:4px}' +
      'h1{font-size:44px;margin:24px 0 16px}img{max-width:100%;max-height:340px;margin:0 auto 16px;display:block}' +
      'dl{display:inline-block;text-align:left;font-size:22px;margin:0 0 16px}dt{font-weight:700;float:left;clear:left;width:110px}dd{margin:0 0 8px 110px}' +
      'p{font-size:22px;margin:0 0 16px}.how{border-top:3px solid #111;padding-top:16px;margin-top:24px;font-size:20px}.url{font-size:14px;word-break:break-all}' +
      '@page{margin:12mm}';
    w.document.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + esc((lost ? 'Lost: ' : 'Found: ') + it.name) + '</title><style>' + css + '</style></head><body>' +
      '<div class="kind">' + (lost ? 'LOST' : 'FOUND') + '</div>' +
      '<h1>' + esc(it.name) + '</h1>' +
      (it.photo ? '<img src="' + esc(it.photo) + '" alt="">' : '') +
      '<dl><dt>Where</dt><dd>' + esc(where) + '</dd><dt>When</dt><dd>' + esc(when) + '</dd></dl>' +
      (it.desc ? '<p>' + esc(it.desc) + '</p>' : '') +
      '<div class="how"><p>Open Finders Givers and search for: <b>' + esc(it.name) + '</b></p>' +
      '<p class="url">' + esc(itemLink(it.id)) + '</p></div></body></html>');
    w.document.close();
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 300);
  }

  /* ---------- post form ---------- */
  function postHtml() {
    var opts = function (arr) { return '<option value="">Choose one</option>' + arr.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join(''); };
    return '<form id="post-form" class="stack" novalidate><h2 id="p-title">Post an item</h2>' +
      '<div class="type-switch" role="radiogroup" aria-label="Lost or found">' +
      '<label class="type-opt lost"><input type="radio" name="ptype" value="lost" checked><span>I lost something</span></label>' +
      '<label class="type-opt found"><input type="radio" name="ptype" value="found"><span>I found something</span></label></div>' +
      '<div class="field"><label for="p-name">Item name</label><input id="p-name" maxlength="60" placeholder="Blue steel bottle" autocomplete="off"><div class="error" data-err="name" role="alert"></div></div>' +
      '<div class="field"><label for="p-cat">Category</label><select id="p-cat">' + opts(CATEGORIES) + '</select><div class="error" data-err="cat" role="alert"></div></div>' +
      '<div class="field"><label for="p-place">Where</label><select id="p-place">' + opts(PLACES) + '</select><div class="error" data-err="place" role="alert"></div></div>' +
      '<div class="field"><label for="p-note">Place details (optional)</label><input id="p-note" maxlength="60" placeholder="Near the back door" autocomplete="off"><div class="error" data-err="note" role="alert"></div></div>' +
      '<div class="field"><label for="p-date">When</label><input id="p-date" type="date" max="' + today() + '" value="' + today() + '"><div class="error" data-err="date" role="alert"></div></div>' +
      '<div class="field"><label for="p-desc">Short description</label><textarea id="p-desc" maxlength="200" rows="3" placeholder="Colour, size, marks"></textarea><div class="hint">Up to 200 characters.</div><div class="error" data-err="desc" role="alert"></div></div>' +
      '<div class="field"><label for="p-photo">Photo (optional)</label><div class="photo-drop"><input id="p-photo" type="file" accept="image/*"><img class="photo-preview" id="p-preview" alt="Photo preview" hidden></div>' +
      '<div class="hint" id="p-colour" hidden></div>' +
      '<button type="button" class="link" id="p-remove" data-act="rm-photo" hidden>Remove photo</button><div class="error" data-err="photo" role="alert"></div></div>' +
      '<div class="proof-box" id="p-proof" hidden><div class="field"><label for="p-q">A question only the owner could answer</label>' +
      '<input id="p-q" maxlength="100" placeholder="What sticker is on the lid?" autocomplete="off">' +
      '<div class="hint">Do not put the answer in the description.</div><div class="error" data-err="proof" role="alert"></div></div></div>' +
      '<div class="row end"><button class="btn" type="button" id="p-cancel" data-act="cancel-edit" hidden>Cancel</button>' +
      '<button class="btn primary" type="submit" id="p-submit">Post lost item</button></div></form><div id="p-matches" aria-live="polite"></div>';
  }
  function ptype() { var r = $('input[name="ptype"]:checked'); return r ? r.value : 'lost'; }
  function syncType() {
    var f = ptype() === 'found';
    $('#p-proof').hidden = !f;
    $('#p-submit').textContent = editId ? 'Save changes' : f ? 'Post found item' : 'Post lost item';
    $('#p-title').textContent = editId ? 'Edit your post' : 'Post an item';
    $('#p-cancel').hidden = !editId;
    $$('.type-opt').forEach(function (l) { l.classList.toggle('on', l.classList.contains(ptype())); });
  }
  function setErr(k, msg) { var e = $('[data-err="' + k + '"]'); if (e) e.textContent = msg || ''; }
  function showColour() {
    var c = $('#p-colour');
    if (!c) return;
    c.textContent = photoColour ? 'Main colour: ' + photoColour : '';
    c.hidden = !photoColour;
  }
  function detectColour(data) {
    if (!data || !window.Match || !Match.photoColour) return;
    try {
      Promise.resolve(Match.photoColour(data)).then(function (c) {
        if (photoData !== data) return;
        photoColour = String(c || '').toLowerCase().slice(0, 24);
        showColour();
      }, function () {});
    } catch (e) {}
  }
  function setPhoto(data, colour) {
    photoData = data || '';
    photoColour = photoData ? String(colour || '') : '';
    showColour();
    var p = $('#p-preview'), rm = $('#p-remove');
    if (photoData) p.src = photoData; else p.removeAttribute('src');
    p.hidden = !photoData; rm.hidden = !photoData;
    if (!photoData) $('#p-photo').value = '';
  }
  function downscale(file) {
    setErr('photo', '');
    if (!file || !/^image\//.test(file.type)) { setErr('photo', 'Choose an image file.'); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, 480 / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var out = c.toDataURL('image/jpeg', 0.7);
        setPhoto(out);
        detectColour(out);
      };
      img.onerror = function () { setErr('photo', 'That image could not be read.'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function resetPost() {
    editId = null;
    ['name', 'cat', 'place', 'note', 'date', 'desc', 'proof', 'photo'].forEach(function (k) { setErr(k, ''); });
    $('#post-form').reset(); setPhoto('');
    $('#p-date').value = today(); syncType();
    clearTimeout(draftTimer); $('#p-matches').innerHTML = '';
  }
  function startEdit(id) {
    var it = Store.items.get(id), m = me();
    if (!it || !m || it.ownerId !== m.id || it.status !== 'active') return;
    UI.closeDialog();
    resetPost();
    editId = id;
    $$('input[name="ptype"]').forEach(function (r) { r.checked = r.value === it.type; });
    $('#p-name').value = it.name || ''; $('#p-cat').value = it.category || ''; $('#p-place').value = it.place || '';
    $('#p-note').value = it.placeNote || ''; $('#p-date').value = it.date || today();
    $('#p-desc').value = it.desc || ''; $('#p-q').value = it.proofQ || '';
    setPhoto(it.photo || '', it.colour || '');
    if (it.photo && !it.colour) detectColour(it.photo);
    syncType();
    UI.show('post');
    $('#p-name').focus();
  }
  document.addEventListener('viewchange', function (e) { if (e.detail !== 'post' && editId) resetPost(); });

  /* ---------- match while you type ---------- */
  function draftMatches() {
    var box = $('#p-matches');
    if (!box) return;
    var d = { type: ptype(), name: $('#p-name').value.trim(), category: $('#p-cat').value, place: $('#p-place').value,
      date: $('#p-date').value, desc: $('#p-desc').value.trim(), status: 'active' };
    if (!window.Match || !Match.score || !d.name || !d.category || !d.place) { box.innerHTML = ''; return; }
    var out = [];
    Store.items.all().forEach(function (o) {
      if (o.status !== 'active' || !visible(o) || o.type === d.type || o.id === editId) return;
      var r = d.type === 'lost' ? Match.score(d, o) : Match.score(o, d);
      if (r && r.score >= 40) out.push({ item: o, score: r.score, reasons: r.reasons || [] });
    });
    out.sort(function (x, y) { return y.score - x.score; });
    out = out.slice(0, 3);
    box.innerHTML = out.length ? '<div class="matches"><h3>Already on the board?</h3>' + out.map(function (m) {
      var o = m.item;
      var thumb = o.photo ? '<img class="tag-photo" src="' + esc(o.photo) + '" alt="">'
        : '<span class="tag-photo none" aria-hidden="true">' + esc((o.category || '?').charAt(0)) + '</span>';
      return '<button type="button" class="match" data-open-item="' + esc(o.id) + '">' + thumb +
        '<span class="grow"><strong>' + esc(o.name) + '</strong>' +
        '<span class="match-score">' + esc(m.score) + '% match</span>' +
        '<span class="match-why">' + m.reasons.map(function (r) { return '<span class="reason">' + esc(r) + '</span>'; }).join('') + '</span></span></button>';
    }).join('') + '</div>' : '';
  }
  function queueDraft() { clearTimeout(draftTimer); draftTimer = setTimeout(draftMatches, 250); }

  function submitPost(e) {
    e.preventDefault();
    var type = ptype();
    var v = { name: $('#p-name').value.trim(), cat: $('#p-cat').value, place: $('#p-place').value, date: $('#p-date').value, q: $('#p-q').value.trim() };
    var ok = true;
    ['name', 'cat', 'place', 'note', 'date', 'desc', 'proof'].forEach(function (k) { setErr(k, ''); });
    [['name', v.name], ['note', $('#p-note').value], ['desc', $('#p-desc').value], ['proof', type === 'found' ? v.q : '']].forEach(function (c) {
      if (isContact(c[1])) { setErr(c[0], NO_CONTACT); ok = false; }
    });
    if (!v.name) { setErr('name', 'Give the item a name.'); ok = false; }
    if (!v.cat) { setErr('cat', 'Choose a category.'); ok = false; }
    if (!v.place) { setErr('place', 'Choose where.'); ok = false; }
    if (!v.date) { setErr('date', 'Choose a date.'); ok = false; }
    else if (v.date > today()) { setErr('date', 'The date cannot be in the future.'); ok = false; }
    if (type === 'found' && !v.q) { setErr('proof', 'Add a question only the owner could answer.'); ok = false; }
    if (!ok) { var bad = $('.error:not(:empty)', $('#post-form')); if (bad) { var inp = bad.parentNode.querySelector('input,select,textarea'); if (inp) inp.focus(); } return; }
    askWho().then(function (user) {
      if (!user) return;
      if (editId) {
        var cur = Store.items.get(editId);
        if (!cur || cur.ownerId !== user.id || cur.status !== 'active') { UI.toast('This post can no longer be edited.'); resetPost(); UI.show('board'); return; }
        var eid = editId;
        Store.items.update(eid, {
          type: type, name: v.name, category: v.cat, place: v.place, placeNote: $('#p-note').value.trim(),
          date: v.date, desc: $('#p-desc').value.trim(), photo: photoData, colour: photoData ? photoColour : '', proofQ: type === 'found' ? v.q : ''
        });
        UI.toast('Changes saved.');
        resetPost();
        UI.show('board');
        openItem(eid);
        return;
      }
      var item = Store.items.add({
        type: type, name: v.name, category: v.cat, place: v.place, placeNote: $('#p-note').value.trim(),
        date: v.date, desc: $('#p-desc').value.trim(), photo: photoData, colour: photoData ? photoColour : '', ownerId: user.id, status: 'active',
        proofQ: type === 'found' ? v.q : ''
      });
      if (photoData) {
        var saved = [];
        try { saved = JSON.parse(localStorage.getItem('lostfound-v1') || '{}').items || []; } catch (err) { saved = []; }
        if (!saved.some(function (s) { return s && s.id === item.id; })) {
          Store.items.remove(item.id);
          UI.toast('That photo is too large to save. Try a smaller one or post without it.');
          return;
        }
      }
      UI.toast(type === 'found' ? 'Found item posted.' : 'Lost item posted.');
      resetPost();
      UI.show('board');
      openItem(item.id);
    });
  }
  function initPost() {
    $('#post-root').innerHTML = postHtml();
    var f = $('#post-form');
    f.addEventListener('submit', submitPost);
    f.addEventListener('change', function (e) {
      if (e.target.name === 'ptype') syncType();
      if (e.target.id === 'p-photo') downscale(e.target.files && e.target.files[0]);
      queueDraft();
    });
    f.addEventListener('input', queueDraft);
    syncType();
  }

  /* ---------- delegated clicks ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var o = t.closest('[data-open-item]');
    if (o) { openItem(o.getAttribute('data-open-item')); return; }
    var w = t.closest('[data-who]');
    if (w) { Store.setMe(w.getAttribute('data-who')); finishWho(me()); return; }
    if (t.closest('#me-chip')) { openPicker(); return; }
    var ft = t.closest('[data-ftype]');
    if (ft) { fType = ft.getAttribute('data-ftype'); renderControls(); renderGrid(); return; }
    var fc = t.closest('[data-fcat]');
    if (fc) { fCat = fc.getAttribute('data-fcat'); renderControls(); renderGrid(); return; }
    var fp = t.closest('[data-fplace]');
    if (fp) { fPlace = fp.getAttribute('data-fplace'); renderControls(); renderGrid(); return; }
    if (t.closest('[data-fmine]')) { fMine = !fMine; renderControls(); renderGrid(); return; }
    var a = t.closest('[data-act]');
    if (!a) { if (t.closest('#reset')) doReset(); return; }
    var act = a.getAttribute('data-act');
    var det = t.closest('.detail');
    var id = det && det.getAttribute('data-id');
    if (act === 'clear') { fType = 'all'; fCat = 'all'; fPlace = 'all'; fQ = ''; fMine = false; renderControls(); renderGrid(); }
    else if (act === 'copy-link' && id) copyText(itemLink(id));
    else if (act === 'print' && id) printNotice(id);
    else if (act === 'edit' && id) startEdit(id);
    else if (act === 'cancel-edit') { resetPost(); UI.show('board'); }
    else if (act === 'rm-photo') setPhoto('');
    else if (act === 'zoom' && id) openPhoto(id);
    else if (act === 'zoom-back' && id) openItem(id);
    else if (act === 'bump' && id) {
      var bi = Store.items.get(id), bm = me();
      if (bi && bm && bi.ownerId === bm.id && bi.status === 'active' && bi.type === 'lost') {
        Store.items.update(id, { bumpedAt: Date.now() });
        UI.toast('Marked as still missing. It is back at the top of the board.');
        openItem(id);
      }
    } else if (act === 'report' && id) {
      askWho().then(function (user) {
        if (!user) return;
        var cur = Store.items.get(id);
        if (!cur) return;
        if (cur.ownerId === user.id) { UI.toast('This is your own post.'); return; }
        var flags = (cur.flags || []).slice();
        if (flags.indexOf(user.id) < 0) { flags.push(user.id); Store.items.update(id, { flags: flags }); }
        UI.toast('Reported to the lost property desk.');
        if (shownId() === id) { if (visible(Store.items.get(id))) openItem(id); else UI.closeDialog(); }
      });
    }
    else if (act === 'ask-return') {
      $('#own-actions').innerHTML = '<span>Mark this as returned? It will leave the board.</span> <button class="btn primary small" type="button" data-act="do-return">Yes, mark as returned</button> <button class="btn small" type="button" data-act="cancel-own">Cancel</button>';
    } else if (act === 'ask-delete') {
      $('#own-actions').innerHTML = '<span>Delete this post for good?</span> <button class="btn danger small" type="button" data-act="do-delete">Yes, delete</button> <button class="btn small" type="button" data-act="cancel-own">Cancel</button>';
    } else if (act === 'cancel-own' && id) openItem(id);
    else if (act === 'do-return' && id) {
      Store.items.update(id, { status: 'returned', returnedAt: Date.now() });
      UI.closeDialog(); UI.toast('Marked as returned. It has left the board.');
    } else if (act === 'do-delete' && id) {
      Store.items.remove(id); UI.closeDialog(); UI.toast('Post deleted.');
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'board-q') { fQ = e.target.value; renderHead(); renderGrid(); }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'board-sort') { fSort = e.target.value; renderGrid(); }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'who-form') return;
    e.preventDefault();
    var name = $('#who-name').value.trim();
    if (!name) { $('#who-err').textContent = 'Type your name.'; $('#who-name').focus(); return; }
    var group = $('#who-group').value.trim();
    if (isContact(name) || isContact(group)) { $('#who-err').textContent = NO_CONTACT; $(isContact(name) ? '#who-name' : '#who-group').focus(); return; }
    var u = Store.users.add({ name: name, group: group });
    Store.setMe(u.id);
    finishWho(u);
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t && t.getAttribute && t.getAttribute('data-act') === 'zoom') { e.preventDefault(); t.click(); return; }
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    var a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    var d = $('#dialog');
    if (d && d.open) return;
    if (e.key === '/') {
      e.preventDefault();
      var vb = $('#view-board');
      if (vb && vb.hidden) UI.show('board');
      var q = $('#board-q'); if (q) q.focus();
    } else if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      UI.show('post');
      var pn = $('#p-name'); if (pn) pn.focus();
    }
  });
  function doReset() {
    if (!window.confirm('Reset the demo? This clears all posts and messages.')) return;
    Store.reset(); location.reload();
  }

  Store.subscribe(render);
  initPost();
  render();
  var bootId = hashId();
  if (!bootId) UI.show('board');
  fromHash();
  if (bootId && !Store.items.get(bootId)) {
    var waiting = !!Store.shared;
    var giveUp = function () { waiting = false; UI.show('board'); UI.toast('That listing is not on this board.'); };
    if (!waiting) giveUp();
    else {
      var bootTimer = setTimeout(function () { if (waiting) giveUp(); }, 6000);
      Store.subscribe(function () {
        if (!waiting) return;
        if (hashId() !== bootId) { waiting = false; clearTimeout(bootTimer); return; }
        if (Store.items.get(bootId)) { waiting = false; clearTimeout(bootTimer); openItem(bootId); }
      });
    }
  }
})();
