/* campus.js: school map of where things go missing, and "watch for" alerts. Classes start with cp-. */
(function () {
  if (!window.Store) return;
  var WKEY = 'lostfound-watch';
  var root, picked = 'all', seen = {}, ready = false;

  // Each place gets a spot on a simple school plan (grid areas in campus.css).
  var AREA = { Playground: 'play', Classroom: 'class', Lab: 'lab', Park: 'park', Corridor: 'corr',
    Bus: 'bus', Gate: 'gate', Library: 'lib', Canteen: 'cant', Other: 'other' };

  function active() {
    return Store.items.all().filter(function (i) { return i.status === 'active' && !i.hidden && !((i.flags || []).length >= 2); });
  }
  function meId() { var m = Store.me(); return m ? m.id : 'guest'; }
  function watches() {
    try { return (JSON.parse(localStorage.getItem(WKEY) || '{}')[meId()]) || []; } catch (e) { return []; }
  }
  function saveWatches(list) {
    var all = {}; try { all = JSON.parse(localStorage.getItem(WKEY) || '{}'); } catch (e) {}
    all[meId()] = list; localStorage.setItem(WKEY, JSON.stringify(all));
  }
  function words(t) { return String(t || '').toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length > 2; }); }
  function hits(watch, it) {
    var hay = ' ' + words([it.name, it.desc, it.category, it.place, it.placeNote].join(' ')).join(' ') + ' ';
    var ws = words(watch); if (!ws.length) return false;
    return ws.every(function (w) { return hay.indexOf(' ' + w) >= 0; });
  }
  function foundFor(watch) {
    var me = meId();
    return active().filter(function (it) { return it.type === 'found' && it.ownerId !== me && hits(watch, it); });
  }

  function dots(n, cls) {
    var s = ''; for (var i = 0; i < Math.min(n, 5); i++) s += '<i class="cp-dot ' + cls + '"></i>';
    return s + (n > 5 ? '<b class="cp-more">+' + (n - 5) + '</b>' : '');
  }

  function mapHtml() {
    var list = active();
    var tiles = PLACES.map(function (p) {
      var lost = list.filter(function (i) { return i.place === p && i.type === 'lost'; }).length;
      var found = list.filter(function (i) { return i.place === p && i.type === 'found'; }).length;
      var on = picked === p;
      var label = p + ': ' + lost + ' lost, ' + found + ' found' + (on ? '. Showing only this place' : '. Show only this place');
      return '<button type="button" class="cp-tile' + (lost + found ? '' : ' empty') + (on ? ' on' : '') + '" style="grid-area:' + AREA[p] + '"' +
        ' data-fplace="' + (on ? 'all' : esc(p)) + '" data-cp-place="' + esc(p) + '" aria-pressed="' + on + '" aria-label="' + esc(label) + '">' +
        '<span class="cp-name">' + esc(p) + '</span>' +
        '<span class="cp-dots" aria-hidden="true">' + dots(lost, 'lost') + dots(found, 'found') + '</span></button>';
    }).join('');
    return '<section class="cp-card" aria-labelledby="cp-map-h">' +
      '<div class="cp-head"><h2 id="cp-map-h">Map of the school</h2>' +
      '<span class="cp-key"><i class="cp-dot lost"></i>lost <i class="cp-dot found"></i>found</span></div>' +
      '<p class="cp-sub">Tap a place to show only what was lost or found there.' +
      (picked !== 'all' ? ' <button type="button" class="cp-link" data-fplace="all" data-cp-place="all">Show all places</button>' : '') + '</p>' +
      '<div class="cp-map">' + tiles + '</div></section>';
  }

  function watchHtml() {
    var list = watches();
    var rows = list.map(function (w, n) {
      var f = foundFor(w);
      return '<li class="cp-watch"><div class="cp-wtop"><span class="cp-wname">' + esc(w) + '</span>' +
        '<button type="button" class="cp-x" data-cp-unwatch="' + n + '" aria-label="Stop watching for ' + esc(w) + '">Remove</button></div>' +
        (f.length
          ? '<div class="cp-found">' + f.slice(0, 3).map(function (it) {
              return '<button type="button" class="cp-link" data-open-item="' + esc(it.id) + '">Found: ' + esc(it.name) + ', ' + esc(it.place) + '</button>';
            }).join('') + '</div>'
          : '<div class="cp-none">Nothing yet. You will get an alert the moment it is posted.</div>') + '</li>';
    }).join('');
    return '<section class="cp-card" aria-labelledby="cp-w-h">' +
      '<div class="cp-head"><h2 id="cp-w-h">Watch for something</h2></div>' +
      '<p class="cp-sub">Lost something but not ready to post? Save a few words and this board tells you when a matching find turns up.</p>' +
      '<form class="cp-form" id="cp-form"><label class="sr-only" for="cp-q">Words to watch for</label>' +
      '<input id="cp-q" class="search grow" maxlength="40" placeholder="e.g. red umbrella" autocomplete="off">' +
      '<button class="btn small primary" type="submit">Watch</button></form>' +
      '<div class="error" id="cp-err" role="alert"></div>' +
      (rows ? '<ul class="cp-wlist">' + rows + '</ul>' : '') + '</section>';
  }

  function render() {
    if (!root) {
      var after = $('#alerts-root'); if (!after) return;
      root = document.createElement('div'); root.id = 'campus-root';
      after.parentNode.insertBefore(root, after.nextSibling);
    }
    var focusQ = document.activeElement && document.activeElement.id === 'cp-q', qv = focusQ ? $('#cp-q').value : '';
    root.innerHTML = mapHtml() + watchHtml();
    if (focusQ) { var q = $('#cp-q'); q.value = qv; q.focus(); }
  }

  function checkNew() {
    var list = watches();
    Store.items.all().forEach(function (it) {
      if (seen[it.id]) return; seen[it.id] = 1;
      if (!ready || it.type !== 'found' || it.status !== 'active' || it.ownerId === meId()) return;
      var w = list.filter(function (x) { return hits(x, it); })[0];
      if (!w) return;
      setTimeout(function () { UI.toast('Something you are watching for was just found: ' + it.name); }, 3000);
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification('A match for "' + w + '" was found', { body: it.name + ', ' + it.place, tag: 'fg-watch-' + it.id, icon: 'icons/icon.svg' }); } catch (e) {}
      }
    });
  }

  document.addEventListener('click', function (e) {
    var p = e.target.closest('[data-cp-place]');
    if (p) {
      picked = p.getAttribute('data-fplace') === 'all' ? 'all' : p.getAttribute('data-cp-place');
      setTimeout(function () { render(); var g = $('#board-controls'); if (g && picked !== 'all') g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 0);
      return;
    }
    var fp = e.target.closest('[data-fplace]');
    if (fp && !fp.closest('#campus-root')) { picked = fp.getAttribute('data-fplace'); setTimeout(render, 0); return; }
    if (e.target.closest('[data-act="clear"]')) { picked = 'all'; setTimeout(render, 0); return; }
    var u = e.target.closest('[data-cp-unwatch]');
    if (u) { var l = watches(); l.splice(+u.getAttribute('data-cp-unwatch'), 1); saveWatches(l); render(); }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'cp-form') return;
    e.preventDefault();
    var v = $('#cp-q').value.trim(), err = $('#cp-err');
    if (words(v).length === 0) { err.textContent = 'Type at least one word of 3 letters or more.'; return; }
    if (window.Claims && Claims.looksLikeContact && Claims.looksLikeContact(v)) { err.textContent = 'Leave out phone numbers and emails.'; return; }
    var l = watches();
    if (l.some(function (x) { return x.toLowerCase() === v.toLowerCase(); })) { err.textContent = 'You are already watching for that.'; return; }
    if (l.length >= 5) { err.textContent = 'You can watch for up to 5 things. Remove one first.'; return; }
    l.push(v); saveWatches(l); $('#cp-q').value = ''; render();
    var f = foundFor(v).length;
    UI.toast(f ? f + ' found item' + (f > 1 ? 's' : '') + ' already match. See below.' : 'Watching for "' + v + '". We will tell you when it turns up.');
  });

  Store.subscribe(function () { checkNew(); render(); });
  window.addEventListener('storage', function (e) { if (e.key === WKEY) render(); });
  Store.items.all().forEach(function (it) { seen[it.id] = 1; });
  setTimeout(function () { Store.items.all().forEach(function (it) { seen[it.id] = 1; }); ready = true; }, 4000);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
  window.Campus = { hits: hits, render: render };
})();
