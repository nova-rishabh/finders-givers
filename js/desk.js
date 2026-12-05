/* desk.js: the lost property desk (staff side). Renders into #desk-root. Classes start with dk-. */
(function () {
  var DESK_ID = 'u-desk';
  var STALE_FOUND = 14, STALE_LOST = 21;
  var view = { q: '', sort: 'desc' };
  var draft = { name: '', category: '', place: '', proofQ: '' };
  var bound = false;
  var DESK_CODE = '2026', OK_KEY = 'lostfound-desk-ok';
  var pending = null;   // { act, id } waiting for Yes or Cancel

  function root() { return document.getElementById('desk-root'); }

  function ensureDesk() {
    if (!Store.users.get(DESK_ID)) {
      Store.users.add({ id: DESK_ID, name: 'Ms Okafor', group: 'Lost property desk', role: 'desk' });
    }
  }
  function codeOk() { try { return sessionStorage.getItem(OK_KEY) === '1'; } catch (e) { return false; } }
  function isDesk() { var me = Store.me(); return !!(me && me.role === 'desk') && codeOk(); }
  function confirmable(act, id, label, cls) {
    if (pending && pending.act === act && pending.id === id) {
      return '<span class="dk-confirm" role="group" aria-label="Confirm">' +
        '<span class="dk-confirm-q">Remove it for everyone?</span>' +
        '<button type="button" class="btn small danger" data-dk-act="yes" data-id="' + esc(id) + '">Yes</button>' +
        '<button type="button" class="btn small" data-dk-act="cancel" data-id="' + esc(id) + '">Cancel</button></span>';
    }
    return '<button type="button" class="btn small' + (cls ? ' ' + cls : '') + '" data-dk-act="' + act + '" data-id="' + esc(id) + '">' + label + '</button>';
  }

  function firstName(id) {
    var parts = String(Store.userName(id)).trim().split(/\s+/);
    if (parts.length > 1 && /^(mr|mrs|ms|miss|dr|sir|madam)\.?$/i.test(parts[0])) return parts.join(' ');
    return parts[0] || 'Someone';
  }
  function age(item) { return item.date ? daysBetween(item.date, today()) : 0; }
  function isActive(item) { return item.status === 'active' && !item.hidden; }
  function statusOf(item) {
    if (item.hidden) return 'Removed';
    if (item.donated) return 'Donated';
    if (item.status === 'returned') return item.type === 'lost' && item.closed ? 'Closed' : 'Returned';
    return 'Active';
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function options(list, picked) {
    return list.map(function (v) {
      return '<option' + (v === picked ? ' selected' : '') + '>' + esc(v) + '</option>';
    }).join('');
  }
  function section(title, lead, body) {
    return '<section class="dk-section"><h3 class="dk-h">' + esc(title) + '</h3>' +
      (lead ? '<p class="dk-lead">' + esc(lead) + '</p>' : '') + body + '</section>';
  }

  /* ---------- sections ---------- */
  function summaryHtml(items, threads, reviewCount) {
    var lost = items.filter(function (i) { return isActive(i) && i.type === 'lost'; }).length;
    var found = items.filter(function (i) { return isActive(i) && i.type === 'found'; }).length;
    var claims = threads.filter(function (t) { return t.kind === 'claim' && t.status === 'pending'; }).length;
    function fig(n, label) { return '<div class="dk-fig"><b>' + n + '</b><span>' + label + '</span></div>'; }
    return '<div class="dk-figs">' + fig(lost, 'active lost') + fig(found, 'active found') +
      fig(claims, 'waiting claims') + fig(reviewCount, 'reports to review') + '</div>';
  }

  function reviewHtml(flagged, reported) {
    if (!flagged.length && !reported.length) return '';
    var rows = flagged.map(function (i) {
      var n = (i.flags || []).length;
      return '<li class="dk-entry">' +
        '<div class="dk-entry-main">' +
          '<button type="button" class="link dk-name" data-open-item="' + esc(i.id) + '">' + esc(i.name) + '</button>' +
          '<p class="dk-meta">Posted by ' + esc(firstName(i.ownerId)) + '. ' + plural(n, 'report', 'reports') + '.' +
            (i.hidden ? ' Removed from the board.' : '') + '</p>' +
        '</div>' +
        '<div class="dk-actions">' +
          '<button type="button" class="btn small" data-dk-act="keep" data-id="' + esc(i.id) + '">Keep it</button>' +
          (i.hidden ? '' : confirmable('remove', i.id, 'Remove listing', 'danger')) +
        '</div></li>';
    }).join('');
    rows += reported.map(function (t) {
      var item = Store.items.get(t.itemId);
      var last = (t.messages || []).slice(-3).map(function (m) {
        return '<li><b>' + esc(firstName(m.by)) + ':</b> ' + esc(m.text) + '</li>';
      }).join('');
      return '<li class="dk-entry">' +
        '<div class="dk-entry-main">' +
          '<p class="dk-name">Chat about ' + esc(item ? item.name : 'a removed listing') + '</p>' +
          '<p class="dk-meta">Between ' + esc(firstName(t.fromId)) + ' and ' + esc(firstName(t.toId)) + '.</p>' +
          (last ? '<ul class="dk-msgs">' + last + '</ul>' : '<p class="dk-meta">No messages yet.</p>') +
        '</div>' +
        '<div class="dk-actions">' +
          '<button type="button" class="btn small" data-dk-act="reviewed" data-id="' + esc(t.id) + '">Mark as reviewed</button>' +
        '</div></li>';
    }).join('');
    return section('Reports to review', 'Listings and chats that people reported.', '<ul class="dk-list">' + rows + '</ul>');
  }

  function formHtml() {
    return section('Handed in at the desk', 'Log an item someone brought to the office. It goes on the board as found today.',
      '<form class="dk-form" id="dk-form" novalidate>' +
        '<div class="field"><label for="dk-f-name">Item name</label>' +
          '<input id="dk-f-name" data-dk-draft="name" type="text" maxlength="60" autocomplete="off" value="' + esc(draft.name) + '">' +
          '<span class="error" id="dk-f-error" hidden>Give the item a name.</span></div>' +
        '<div class="field"><label for="dk-f-cat">Category</label>' +
          '<select id="dk-f-cat" data-dk-draft="category">' + options(CATEGORIES, draft.category || 'Other') + '</select></div>' +
        '<div class="field"><label for="dk-f-place">Where it was found</label>' +
          '<select id="dk-f-place" data-dk-draft="place">' + options(PLACES, draft.place || 'Other') + '</select></div>' +
        '<div class="field"><label for="dk-f-proof">Proof question</label>' +
          '<input id="dk-f-proof" data-dk-draft="proofQ" type="text" maxlength="120" autocomplete="off" value="' + esc(draft.proofQ) + '">' +
          '<span class="hint">Something only the owner could answer.</span></div>' +
        '<div class="dk-form-foot"><button type="submit" class="btn found">Log found item</button></div>' +
      '</form>');
  }

  function staleHtml(oldFound, oldLost) {
    if (!oldFound.length && !oldLost.length) return '';
    function rows(list, act, label, word) {
      return '<ul class="dk-list">' + list.map(function (i) {
        return '<li class="dk-entry"><div class="dk-entry-main">' +
          '<button type="button" class="link dk-name" data-open-item="' + esc(i.id) + '">' + esc(i.name) + '</button>' +
          '<p class="dk-meta">' + esc(i.place || '') + '. ' + word + ' ' + age(i) + ' days ago.</p></div>' +
          '<div class="dk-actions">' + confirmable(act, i.id, label, '') + '</div></li>';
      }).join('') + '</ul>';
    }
    var html = '';
    if (oldFound.length) {
      html += '<p class="dk-lead">Found more than ' + STALE_FOUND + ' days ago and still here. Unclaimed items go to charity after 30 days.</p>' +
        rows(oldFound, 'donate', 'Mark as donated', 'Found');
    }
    if (oldLost.length) {
      html += '<h4 class="dk-sub">Probably gone</h4>' +
        '<p class="dk-lead">Lost more than ' + STALE_LOST + ' days ago with no finder.</p>' +
        rows(oldLost, 'close', 'Close listing', 'Lost');
    }
    return section('Unclaimed for a long time', '', html);
  }

  function tableRows(items) {
    var q = view.q.trim().toLowerCase();
    var list = items.filter(function (i) {
      if (!q) return true;
      return [i.name, i.type, i.category, i.place, i.date, statusOf(i), firstName(i.ownerId)]
        .join(' ').toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) {
      var c = String(a.date || '').localeCompare(String(b.date || '')) || ((a.created || 0) - (b.created || 0));
      return view.sort === 'asc' ? c : -c;
    });
    if (!list.length) return '<tr class="dk-none"><td colspan="7">No listings match that.</td></tr>';
    return list.map(function (i) {
      var type = i.type === 'found' ? 'found' : 'lost';
      return '<tr class="dk-tr" tabindex="0" data-open-item="' + esc(i.id) + '">' +
        '<td class="dk-td-name" data-label="Item">' + esc(i.name) + '</td>' +
        '<td data-label="Type"><span class="pill ' + type + '">' + (type === 'found' ? 'Found' : 'Lost') + '</span></td>' +
        '<td data-label="Category">' + esc(i.category || '') + '</td>' +
        '<td data-label="Place">' + esc(i.place || '') + '</td>' +
        '<td data-label="Date">' + esc(i.date || '') + '</td>' +
        '<td data-label="Status">' + esc(statusOf(i)) + '</td>' +
        '<td data-label="Posted by">' + esc(firstName(i.ownerId)) + '</td></tr>';
    }).join('');
  }

  function tableHtml(items) {
    if (!items.length) return '';
    var asc = view.sort === 'asc';
    return section('All listings', 'Every item, including returned and removed ones. Select a row to open it.',
      '<div class="field dk-filter"><label for="dk-q">Filter listings</label>' +
        '<input id="dk-q" type="search" autocomplete="off" placeholder="Name, place, person" value="' + esc(view.q) + '"></div>' +
      '<div class="dk-table-wrap"><table class="dk-table"><thead><tr>' +
        '<th scope="col">Item</th><th scope="col">Type</th><th scope="col">Category</th><th scope="col">Place</th>' +
        '<th scope="col" class="dk-th-date" aria-sort="' + (asc ? 'ascending' : 'descending') + '">' +
          '<button type="button" class="dk-sort" data-dk-act="sort">Date, ' + (asc ? 'oldest first' : 'newest first') + '</button></th>' +
        '<th scope="col">Status</th><th scope="col">Posted by</th>' +
      '</tr></thead><tbody id="dk-tbody">' + tableRows(items) + '</tbody></table></div>');
  }

  function demoHtml() {
    var asking = pending && pending.act === 'restore';
    return section('Demo board', 'Puts the sample board back the way judges first see it. Real posts are not touched.',
      '<div class="dk-buttons">' + (asking
        ? '<span class="dk-confirm" role="group" aria-label="Confirm"><span class="dk-confirm-q">Restore the sample listings for everyone?</span>' +
          '<button type="button" class="btn small danger" data-dk-act="yes" data-id="restore">Yes</button>' +
          '<button type="button" class="btn small" data-dk-act="cancel" data-id="restore">Cancel</button></span>'
        : '<button type="button" class="btn" data-dk-act="restore" data-id="restore">Restore sample listings</button>') +
      '</div>');
  }
  function restoreSamples() {
    Store.items.all().slice().forEach(function (i) {
      if (!i.sample || i.id === 's-card-returned') return;
      Store.items.update(i.id, { status: 'active', flags: [], hidden: false, returnedAt: null, returnedTo: null,
        donated: false, closed: false, thanks: null, thanksBy: null, bumpedAt: null });
    });
    var sampleIds = {};
    Store.items.all().forEach(function (i) { if (i.sample) sampleIds[i.id] = 1; });
    Store.threads.all().slice().forEach(function (t) { if (sampleIds[t.itemId]) Store.threads.remove(t.id); });
    UI.toast('Sample listings restored.');
  }

  function exportHtml(items) {
    var foundNow = items.filter(function (i) { return isActive(i) && i.type === 'found'; }).length;
    return section('Export and print', 'The CSV leaves out proof questions and chats. The backup is the full record, for safekeeping.',
      '<div class="dk-buttons">' +
        '<button type="button" class="btn" data-dk-act="csv">Download CSV</button>' +
        '<button type="button" class="btn" data-dk-act="backup">Download backup</button>' +
        (foundNow ? '<button type="button" class="btn primary" data-dk-act="print">Print today\'s found list</button>' : '') +
      '</div>');
  }

  /* ---------- render ---------- */
  function render() {
    var el = root(); if (!el) return;
    ensureDesk();
    bind(el);

    if (!isDesk()) {
      if (el.querySelector('#dk-code-form')) return;   // keep what is being typed
      el.innerHTML = '<div class="empty"><h3>This page is for the lost property desk</h3>' +
        '<p>The office uses it to review reports, log items handed in and print the found list.</p>' +
        '<form class="dk-form dk-gate" id="dk-code-form" novalidate>' +
          '<div class="field"><label for="dk-code">Staff code</label>' +
            '<input id="dk-code" type="password" inputmode="numeric" autocomplete="off" maxlength="12">' +
            '<span class="error" id="dk-code-error" hidden>That code is not right.</span></div>' +
          '<div class="dk-form-foot"><button type="submit" class="btn primary">Open the desk</button></div>' +
        '</form>' +
        '<p class="muted small">Demo code for judges: 2026. A real school would use its own sign-in.</p></div>';
      return;
    }

    // keep focus and caret through a re-render
    var act = document.activeElement, focusId = act && el.contains(act) ? act.id : '', selS = null, selE = null;
    try { if (focusId) { selS = act.selectionStart; selE = act.selectionEnd; } } catch (e) {}

    var items = Store.items.all(), threads = Store.threads.all();
    var flagged = items.filter(function (i) { return (i.flags || []).length > 0 || i.hidden; });
    var reported = threads.filter(function (t) { return t.reported; });
    var toReview = flagged.filter(function (i) { return !i.hidden; }).length + reported.length;
    var oldFound = items.filter(function (i) { return isActive(i) && i.type === 'found' && age(i) > STALE_FOUND; });
    var oldLost = items.filter(function (i) { return isActive(i) && i.type === 'lost' && age(i) > STALE_LOST; });
    var me = Store.me();

    el.innerHTML = '<div class="dk-sheet">' +
      '<h2 class="dk-title">Lost property desk</h2>' +
      '<p class="dk-lead">Signed in as ' + esc(me.name) + '.</p>' +
      summaryHtml(items, threads, toReview) +
      reviewHtml(flagged, reported) +
      formHtml() +
      staleHtml(oldFound, oldLost) +
      tableHtml(items) +
      exportHtml(items) +
      demoHtml() +
      '<div class="dk-leave"><button type="button" class="link" data-dk-act="leave">Leave the desk</button></div>' +
      '</div>';

    if (focusId) {
      var again = document.getElementById(focusId);
      if (again) {
        again.focus();
        try { if (selS != null) again.setSelectionRange(selS, selE); } catch (e) {}
      }
    }
  }

  /* ---------- actions ---------- */
  function logItem(form) {
    var nameEl = $('#dk-f-name', form), name = nameEl.value.trim();
    var err = $('#dk-f-error', form);
    if (!name) {
      err.hidden = false; nameEl.closest('.field').classList.add('invalid'); nameEl.focus();
      return;
    }
    var proof = $('#dk-f-proof', form).value.trim();
    var item = {
      type: 'found', name: name,
      category: $('#dk-f-cat', form).value, place: $('#dk-f-place', form).value, placeNote: '',
      date: today(), desc: 'Handed in at the lost property desk.', photo: '',
      ownerId: DESK_ID, status: 'active',
      proofQ: proof || 'Describe something about it that only the owner would know.'
    };
    draft = { name: '', category: '', place: '', proofQ: '' };
    Store.items.add(item);
    UI.toast('Logged. It is on the board as found today.');
  }

  function download(name, text, mime) {
    var url = URL.createObjectURL(new Blob([text], { type: mime }));
    var a = document.createElement('a');
    a.href = url; a.download = name; a.hidden = true;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function cell(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;   // stop spreadsheets reading user text as a formula
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function csv() {
    var head = ['Id', 'Type', 'Name', 'Category', 'Place', 'Place note', 'Date', 'Description', 'Status', 'Posted by', 'Reports', 'Closed on'];
    var lines = Store.items.all().map(function (i) {
      return [i.id, i.type, i.name, i.category, i.place, i.placeNote, i.date, i.desc, statusOf(i),
        Store.userName(i.ownerId), (i.flags || []).length,
        i.returnedAt ? new Date(i.returnedAt).toISOString().slice(0, 10) : ''].map(cell).join(',');
    });
    return '﻿' + [head.map(cell).join(',')].concat(lines).join('\r\n') + '\r\n';
  }
  function printList() {
    var list = Store.items.all().filter(function (i) { return isActive(i) && i.type === 'found'; })
      .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    var dateText = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
    var rows = list.map(function (i) {
      return '<tr><td>' + esc(i.name) + '</td><td>' + esc(i.category || '') + '</td><td>' + esc(i.place || '') +
        '</td><td>' + esc(i.date || '') + '</td></tr>';
    }).join('');
    var html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Found items, ' + esc(dateText) + '</title><style>' +
      'body{font-family:"Atkinson Hyperlegible","Segoe UI",system-ui,sans-serif;color:#1b1a17;margin:32px}' +
      'h1{font-size:28px;margin:0 0 8px}p{margin:0 0 16px;font-size:16px}' +
      'table{width:100%;border-collapse:collapse;font-size:16px}' +
      'th,td{text-align:left;padding:8px 12px 8px 0;border-bottom:1px solid #999}' +
      'th{border-bottom:2px solid #1b1a17}' +
      '</style></head><body><h1>Found items</h1>' +
      '<p>' + esc(dateText) + '. ' + plural(list.length, 'item', 'items') + ' waiting at the lost property desk.</p>' +
      '<table><thead><tr><th>Item</th><th>Category</th><th>Where it was found</th><th>Date found</th></tr></thead><tbody>' +
      rows + '</tbody></table>' +
      '<p style="margin-top:24px">Is one of these yours? Come to the desk and tell us something about it that only the owner would know. ' +
      'Unclaimed items go to charity after 30 days.</p></body></html>';
    var w = window.open('', '_blank');
    if (!w) { UI.toast('Allow pop-ups for this site to print the list.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 300);
  }

  function bind(el) {
    if (bound) return; bound = true;

    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-dk-act]'); if (!b) return;
      var act = b.dataset.dkAct, id = b.dataset.id;
      if (!isDesk()) return;
      if (act === 'remove' || act === 'donate' || act === 'close' || act === 'restore') { pending = { act: act, id: id }; render(); return; }
      if (act === 'cancel') { pending = null; render(); return; }
      if (act === 'yes') {
        var p = pending; pending = null;
        if (!p || p.id !== id) { render(); return; }
        act = p.act === 'restore' ? 'restore-go' : p.act + '-go';
      }
      if (act === 'leave') { try { sessionStorage.removeItem(OK_KEY); } catch (e) {} pending = null; UI.show('board'); render(); return; }
      if (act === 'keep') { Store.items.update(id, { flags: [], hidden: false }); UI.toast('Kept. The listing is on the board.'); }
      else if (act === 'remove-go') { Store.items.update(id, { hidden: true }); UI.toast('Listing removed from the board.'); }
      else if (act === 'reviewed') { Store.threads.update(id, { reported: false }); UI.toast('Chat marked as reviewed.'); }
      else if (act === 'donate-go') { Store.items.update(id, { status: 'returned', returnedAt: Date.now(), donated: true }); UI.toast('Marked as donated.'); }
      else if (act === 'close-go') { Store.items.update(id, { status: 'returned', returnedAt: Date.now(), closed: true }); UI.toast('Listing closed.'); }
      else if (act === 'restore-go') { restoreSamples(); }
      else if (act === 'sort') { view.sort = view.sort === 'asc' ? 'desc' : 'asc'; render(); }
      else if (act === 'csv') { download('lost-property-' + today() + '.csv', csv(), 'text/csv;charset=utf-8'); }
      else if (act === 'backup') { download('lost-property-backup-' + today() + '.json', JSON.stringify(Store.state(), null, 2), 'application/json'); }
      else if (act === 'print') { printList(); }
    });

    el.addEventListener('input', function (e) {
      var t = e.target;
      if (t.id === 'dk-q') {
        view.q = t.value;
        var body = document.getElementById('dk-tbody');
        if (body) body.innerHTML = tableRows(Store.items.all());
        return;
      }
      if (t.dataset && t.dataset.dkDraft) {
        draft[t.dataset.dkDraft] = t.value;
        if (t.id === 'dk-f-name' && t.value.trim()) {
          var err = document.getElementById('dk-f-error'); if (err) err.hidden = true;
          t.closest('.field').classList.remove('invalid');
        }
      }
    });
    el.addEventListener('change', function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.dkDraft) draft[t.dataset.dkDraft] = t.value;
    });

    el.addEventListener('submit', function (e) {
      if (e.target.id === 'dk-code-form') {
        e.preventDefault();
        var inp = document.getElementById('dk-code'), bad = document.getElementById('dk-code-error');
        if (inp && inp.value.trim() === DESK_CODE) {
          try { sessionStorage.setItem(OK_KEY, '1'); } catch (x) {}
          ensureDesk(); Store.setMe(DESK_ID); render();
        } else if (bad) { bad.hidden = false; inp.closest('.field').classList.add('invalid'); inp.focus(); }
        return;
      }
      if (e.target.id !== 'dk-form') return;
      e.preventDefault();
      if (isDesk()) logItem(e.target);
    });

    // rows are focusable: Enter or Space opens the item the same way a click does
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var tr = e.target.closest && e.target.closest('tr[data-open-item]');
      if (tr && e.target === tr) { e.preventDefault(); tr.click(); }
    });
  }

  function start() {
    ensureDesk();
    render();
    Store.subscribe(function () { render(); });
    document.addEventListener('viewchange', function (e) { if (e.detail === 'desk') render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.Desk = { render: render };
})();
