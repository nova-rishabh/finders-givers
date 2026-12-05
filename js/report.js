/* report.js: school report. Everything is counted from Store data (read-only). */
(function () {
  if (!window.Store) return;
  var DAYS = 14;
  var DAY = 86400000;

  function ok(it) {
    if (!it || it.hidden === true) return false;
    var f = it.flags;
    var n = Array.isArray(f) ? f.length : (Number(f) || 0);
    return n < 2;
  }
  function dayKey(offset) { return today(offset); }
  function pct(a, b) { return Math.round((a / b) * 100); }
  function shortDay(k) {
    var p = String(k).split('-');
    var m = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(p[1]) - 1] || '';
    return Number(p[2]) + ' ' + m;
  }

  function compute() {
    var items = Store.items.all().filter(ok);
    var threads = Store.threads.all();
    var keys = [];
    for (var i = DAYS - 1; i >= 0; i--) keys.push(dayKey(-i));
    var days = keys.map(function (k) { return { key: k, lost: 0, found: 0 }; });
    var idx = {};
    keys.forEach(function (k, n) { idx[k] = n; });
    var total = 0;
    items.forEach(function (it) {
      var n = idx[it.date];
      if (n === undefined) return;
      if (it.type === 'found') days[n].found++; else days[n].lost++;
      total++;
    });

    var visible = {};
    items.forEach(function (it) { visible[it.id] = true; });
    var accepted = 0, decided = 0;
    threads.forEach(function (t) {
      if (t.kind !== 'claim' || !visible[t.itemId]) return;
      if (t.status === 'accepted') { accepted++; decided++; }
      else if (t.status === 'declined') decided++;
    });

    var found = items.filter(function (it) { return it.type === 'found'; });
    var withPhoto = found.filter(function (it) { return !!it.photo; }).length;

    var cutoff = Date.now() - 7 * DAY;
    var waiting = items.filter(function (it) {
      if (it.type !== 'lost' || it.status !== 'active') return false;
      var t = it.created || Date.parse(it.date + 'T00:00:00');
      return t && t < cutoff;
    }).length;

    return {
      days: days, total: total,
      claims: decided ? pct(accepted, decided) + '%' : 'No claims yet',
      claimsNote: decided ? accepted + ' of ' + decided + ' decided' : '',
      photo: found.length ? pct(withPhoto, found.length) + '%' : 'No found items',
      photoNote: found.length ? withPhoto + ' of ' + found.length + ' found' : '',
      waiting: waiting
    };
  }

  function tile(n, label, note) {
    return '<div class="rp-tile"><div class="rp-num">' + esc(String(n)) + '</div><div class="rp-label">' + esc(label) + '</div>' +
      (note ? '<div class="rp-note">' + esc(note) + '</div>' : '') + '</div>';
  }

  function render() {
    var root = document.getElementById('report-root');
    if (!root) return;
    var d = compute();
    var max = 1;
    d.days.forEach(function (x) { max = Math.max(max, x.lost + x.found); });
    var lostTotal = 0, foundTotal = 0;
    d.days.forEach(function (x) { lostTotal += x.lost; foundTotal += x.found; });
    var summary = d.total + ' posts in the last 14 days, ' + lostTotal + ' lost and ' + foundTotal + ' found, from ' +
      shortDay(d.days[0].key) + ' to ' + shortDay(d.days[DAYS - 1].key) + '.';

    var bars = d.days.map(function (x) {
      var lh = x.lost ? Math.max(4, Math.round(x.lost / max * 100)) : 0;
      var fh = x.found ? Math.max(4, Math.round(x.found / max * 100)) : 0;
      return '<div class="rp-col"><div class="rp-pair">' +
        '<span class="rp-bar rp-bar-lost" style="height:' + lh + '%"></span>' +
        '<span class="rp-bar rp-bar-found" style="height:' + fh + '%"></span></div></div>';
    }).join('');

    root.innerHTML =
      '<section class="rp-card" aria-labelledby="rp-h">' +
        '<h2 class="rp-title" id="rp-h">School report</h2>' +
        '<p class="rp-sub">How the board is doing, from the posts on it.</p>' +
        '<div class="rp-chart" role="img" aria-label="' + esc(summary) + '">' +
          '<div class="rp-bars" aria-hidden="true">' + bars + '</div>' +
          '<div class="rp-axis" aria-hidden="true"><span>' + esc(shortDay(d.days[0].key)) + '</span><span>' + esc(shortDay(d.days[DAYS - 1].key)) + '</span></div>' +
        '</div>' +
        '<div class="rp-legend" aria-hidden="true"><span class="rp-key rp-key-lost"></span>Lost <span class="rp-key rp-key-found"></span>Found</div>' +
        '<p class="rp-sr">' + esc(summary) + '</p>' +
        '<div class="rp-tiles">' +
          tile(d.total, 'Posts in the last 14 days', '') +
          tile(d.claims, 'Claims accepted', d.claimsNote) +
          tile(d.photo, 'Found items with a photo', d.photoNote) +
          tile(d.waiting, 'Still waiting', 'Lost, active, over 7 days') +
        '</div>' +
      '</section>';
  }

  function go() { try { render(); } catch (e) { if (window.console) console.error(e); } }
  go();
  document.addEventListener('DOMContentLoaded', go);
  if (Store.subscribe) Store.subscribe(go);
})();
