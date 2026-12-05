/* badges.js: finder badges and class leaderboard. Counted from Store data; never writes. */
(function () {
  if (!window.Store) return;
  var DAY = 86400000;

  function finderOf(it, threads) {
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

  function startOf(it) {
    if (it.created) return it.created;
    if (it.date) { var d = new Date(it.date + 'T00:00:00').getTime(); if (!isNaN(d)) return d; }
    return 0;
  }

  var ICONS = {
    first: '<path d="M5 12l4 4 10-10"/>',
    hand: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    hero: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    quick: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    honest: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>'
  };
  function icon(k) {
    return '<svg class="bg-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[k] + '</svg>';
  }

  var BADGES = [
    { k: 'first', name: 'First hand-back', hint: 'Return 1 found item', test: function (s) { return s.returns >= 1; } },
    { k: 'hand', name: 'Helping hand', hint: 'Return 3 items', test: function (s) { return s.returns >= 3; } },
    { k: 'hero', name: 'Lost-property hero', hint: 'Return 5 items', test: function (s) { return s.returns >= 5; } },
    { k: 'quick', name: 'Quick return', hint: 'Return an item within a day', test: function (s) { return s.quick; } },
    { k: 'honest', name: 'Honest finder', hint: 'Post a found item', test: function (s) { return s.posted >= 1; } }
  ];

  function statsFor(uid, items, threads) {
    var s = { returns: 0, quick: false, posted: 0 };
    items.forEach(function (it) {
      if (it.type === 'found' && it.ownerId === uid && !it.hidden) s.posted++;
      if (it.status !== 'returned' || it.donated === true) return;
      if (finderOf(it, threads) !== uid) return;
      s.returns++;
      var st = startOf(it);
      if (it.returnedAt && st && it.returnedAt - st <= DAY) s.quick = true;
    });
    return s;
  }

  function badgeCard(me, items, threads) {
    var body;
    if (!me) {
      body = '<p class="bg-signin">Sign in to see your badges</p>';
    } else {
      var s = statsFor(me.id, items, threads);
      body = '<ul class="bg-list">' + BADGES.map(function (b) {
        var on = b.test(s);
        return '<li class="bg-chip ' + (on ? 'bg-on' : 'bg-off') + '">' + icon(b.k) +
          '<span class="bg-chip-text"><b>' + esc(b.name) + '</b><span>' + (on ? 'Earned' : 'Not yet') + '</span></span></li>';
      }).join('') + '</ul>';
    }
    return '<section class="bg-card"><h3 class="bg-h">Finder badges</h3>' +
      '<p class="bg-lead">Earned by handing things back.</p>' + body + '</section>';
  }

  function boardCard(items, threads) {
    var byGroup = {};
    items.forEach(function (it) {
      if (it.status !== 'returned' || it.donated === true) return;
      var fid = finderOf(it, threads);
      if (!fid || fid === 'u-desk') return;
      var u = Store.users.get ? Store.users.get(fid) : null;
      var g = u && String(u.group || '').trim();
      if (g) byGroup[g] = (byGroup[g] || 0) + 1;
    });
    var rows = Object.keys(byGroup).map(function (g) { return { label: g, n: byGroup[g] }; })
      .sort(function (a, b) { return b.n - a.n || a.label.localeCompare(b.label); }).slice(0, 5);
    var body = rows.length ? '<ol class="bg-rows">' + rows.map(function (r, i) {
      var pct = Math.max(6, Math.round(r.n / rows[0].n * 100));
      return '<li class="bg-row"><span class="bg-rank">' + (i + 1) + '</span><span class="bg-label">' + esc(r.label) + '</span>' +
        '<span class="bg-track"><span class="bg-bar" style="width:' + pct + '%"></span></span>' +
        '<span class="bg-n">' + r.n + '</span></li>';
    }).join('') + '</ol>' : '<p class="bg-empty">No hand-backs yet this term.</p>';
    return '<section class="bg-card"><h3 class="bg-h">Class leaderboard</h3>' + body + '</section>';
  }

  function render() {
    var root = document.getElementById('badges-root');
    if (!root) return;
    var items = Store.items.all() || [], threads = Store.threads.all() || [];
    var me = Store.me ? Store.me() : null;
    root.innerHTML = badgeCard(me, items, threads) + boardCard(items, threads);
  }

  function start() {
    render();
    Store.subscribe(render);
    document.addEventListener('viewchange', function (e) { if (e.detail === 'returned') render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
