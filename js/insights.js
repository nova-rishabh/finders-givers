/* insights.js: figures under the Returned list. Everything is counted from Store data. */
(function () {
  var played = false;   // bars grow once, the first time the section is seen
  var DAY = 86400000;

  function firstName(id) { return String(Store.userName(id) || '').trim().split(/\s+/)[0]; }

  var PLACE_PREP = {
    bus: 'on the', gate: 'at the', canteen: 'in the', library: 'in the', classroom: 'in the',
    playground: 'on the', lab: 'in the', corridor: 'in the', park: 'in the'
  };
  function placePhrase(place) {
    var p = String(place || '').trim().toLowerCase();
    return (PLACE_PREP[p] || 'in the') + ' ' + p;
  }

  // The finder: the poster of a found item, or the other person in the accepted thread of a lost one.
  function finderOf(it, threads) {
    if (!it) return null;
    if (it.type === 'found') return it.ownerId || null;
    var owner = it.thanksBy || it.ownerId;
    if (!owner) return null;
    for (var i = 0; i < threads.length; i++) {
      var t = threads[i];
      if (t.itemId !== it.id || t.status !== 'accepted') continue;
      if (t.fromId && t.fromId !== owner) return t.fromId;
      if (t.toId && t.toId !== owner) return t.toId;
    }
    return null;
  }

  function tally(list, key) {
    var map = {};
    list.forEach(function (it) {
      var k = String(it[key] || '').trim();
      if (k) map[k] = (map[k] || 0) + 1;
    });
    return Object.keys(map)
      .map(function (k) { return { label: k, n: map[k] }; })
      .sort(function (a, b) { return b.n - a.n || a.label.localeCompare(b.label); })
      .slice(0, 5);
  }

  function chart(title, lead, rows, mod) {
    if (!rows.length) return '';
    var max = rows[0].n;
    return '<section class="in-chart ' + mod + '">' +
      '<h3 class="in-h">' + title + '</h3>' +
      (lead ? '<p class="in-lead">' + lead + '</p>' : '') +
      '<ol class="in-rows">' + rows.map(function (r) {
        var pct = Math.max(4, Math.round(r.n / max * 100));
        return '<li class="in-row">' +
          '<span class="in-label">' + esc(r.label) + '</span>' +
          '<span class="in-track"><span class="in-bar" style="width:' + pct + '%"></span></span>' +
          '<span class="in-n">' + r.n + '</span></li>';
      }).join('') + '</ol></section>';
  }

  // A lead sentence only when one row is clearly on top (no tie) and it reads well.
  function clearTop(rows) {
    if (!rows.length || rows[0].label === 'Other') return null;
    if (rows[1] && rows[1].n === rows[0].n) return null;
    return rows[0].label;
  }

  function returnDate(it) {
    var d = new Date(it.returnedAt);
    if (isNaN(d)) return null;
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }

  function figure(value, label) {
    return '<div class="in-fig"><b>' + value + '</b><span>' + label + '</span></div>';
  }

  function render() {
    var root = document.getElementById('insights-root');
    if (!root || !window.Store) return;
    var items = Store.items.all() || [];
    var threads = Store.threads.all() || [];
    if (!items.length) { root.innerHTML = ''; return; }

    var lost = items.filter(function (i) { return i.type === 'lost'; });
    var returned = items.filter(function (i) { return i.status === 'returned'; });

    // 1 and 2: where and what
    var places = tally(lost, 'place');
    var cats = tally(lost, 'category');
    var topPlace = clearTop(places);
    var topCat = clearTop(cats);
    var charts =
      chart('Where things go missing', topPlace ? 'Most things go missing ' + esc(placePhrase(topPlace)) + '.' : '', places, 'in-places') +
      chart('What goes missing', topCat ? esc(topCat) + ' is the category lost most often.' : '', cats, 'in-cats');

    // 3: figures
    var figs = figure(Math.round(returned.length / items.length * 100) + '%',
      returned.length + ' of ' + items.length + ' posts returned');
    var spans = [];
    returned.forEach(function (it) {
      if (!it.returnedAt || !it.date) return;
      var rd = returnDate(it);
      if (!rd) return;
      var n = daysBetween(it.date, rd);
      if (!isNaN(n)) spans.push(Math.max(0, n));
    });
    if (spans.length) {
      var avg = spans.reduce(function (a, b) { return a + b; }, 0) / spans.length;
      figs += figure(avg.toFixed(1), 'days on average from post to return');
    }
    if (threads.length) {
      var pending = threads.filter(function (t) { return t.status === 'pending'; }).length;
      figs += figure(pending, pending === 1 ? 'open claim waiting for a finder' : 'open claims waiting for a finder');
    }

    // 4: thank-you wall
    var thanked = items.filter(function (i) { return i.thanks && String(i.thanks).trim(); })
      .sort(function (a, b) { return (b.returnedAt || b.created || 0) - (a.returnedAt || a.created || 0); });
    var wall = thanked.length ? '<section class="in-wall"><h3 class="in-h">Thank-you wall</h3><ul class="in-notes">' +
      thanked.map(function (it) {
        var who = '';
        var finder = finderOf(it, threads);
        if (it.thanksBy && finder && finder !== it.thanksBy && Store.users.get(it.thanksBy) && Store.users.get(finder)) {
          var fromName = firstName(it.thanksBy), toName = firstName(finder);
          if (fromName && toName && fromName !== toName) {
            who = '<p class="in-note-who">' + esc(fromName) + ' to ' + esc(toName) + '</p>';
          }
        }
        return '<li class="in-note"><p class="in-note-text">&ldquo;' + esc(String(it.thanks).trim()) + '&rdquo;</p>' +
          '<p class="in-note-for">for returning ' + esc(it.name) + '</p>' + who + '</li>';
      }).join('') + '</ul></section>' : '';

    // 5: top finders
    var byFinder = {};
    returned.forEach(function (it) {
      if (it.donated === true) return;
      var fid = finderOf(it, threads);
      if (!fid || fid === 'u-desk') return;
      byFinder[fid] = (byFinder[fid] || 0) + 1;
    });
    var finders = Object.keys(byFinder)
      .map(function (id) { return { id: id, n: byFinder[id] }; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 3);
    var top = finders.length ? '<section class="in-finders"><h3 class="in-h">Top finders</h3><ol class="in-finder-list">' +
      finders.map(function (f, i) {
        return '<li class="in-finder"><span class="in-rank">' + (i + 1) + '</span>' +
          '<span class="in-finder-name">' + esc(Store.userName(f.id)) + '</span>' +
          '<span class="in-finder-n">' + f.n + (f.n === 1 ? ' item returned' : ' items returned') + '</span></li>';
      }).join('') + '</ol></section>' : '';

    root.innerHTML = '<div class="in-sheet' + (played ? '' : ' in-grow') + '">' +
      '<h2 class="in-title">The office ledger</h2>' +
      (charts ? '<div class="in-charts">' + charts + '</div>' : '') +
      '<div class="in-figs">' + figs + '</div>' +
      ((wall || top) ? '<div class="in-people">' + wall + top + '</div>' : '') +
      '</div>';

    // Once the bars have been on screen, later re-renders keep them still.
    if (!played && root.offsetParent !== null) {
      setTimeout(function () { played = true; }, 500);
    }
  }

  function start() {
    render();
    Store.subscribe(render);
    document.addEventListener('viewchange', function (e) { if (e.detail === 'returned') render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
