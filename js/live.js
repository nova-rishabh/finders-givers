/* live.js: new-post alerts, "New" marker, sync status. Loads last. */
(function () {
  if (!window.Store) return;
  var seen = {}, fresh = {}, ready = false;

  function visible(it) {
    return it && it.status === 'active' && !it.hidden && !((it.flags || []).length >= 2);
  }
  function snapshot() { Store.items.all().forEach(function (it) { seen[it.id] = 1; }); }

  function check() {
    if (!ready) return;
    var me = Store.me(), meId = me && me.id, added = [];
    Store.items.all().forEach(function (it) {
      if (seen[it.id]) return;
      seen[it.id] = 1;
      if (visible(it) && it.ownerId !== meId) added.push(it);
    });
    if (!added.length) return;
    var now = Date.now();
    added.forEach(function (it) { fresh[it.id] = now; });
    var msg = null;
    if (meId && window.Match && Match.score) {
      added.some(function (it) {
        return Store.items.all().some(function (mine) {
          if (mine.ownerId !== meId || mine.status !== 'active' || mine.type === it.type) return false;
          var r;
          try { r = mine.type === 'lost' ? Match.score(mine, it) : Match.score(it, mine); } catch (e) { return false; }
          if (r && r.score >= 50) { msg = 'Possible match for your ' + mine.name + ' was just posted'; return true; }
          return false;
        });
      });
    }
    if (!msg) msg = added.length === 1
      ? Store.userName(added[0].ownerId) + ' posted a ' + added[0].type + ' item: ' + added[0].name
      : added.length + ' new posts on the board';
    UI.toast(msg);
  }

  function mark() {
    var grid = document.getElementById('board-grid'); if (!grid) return;
    var now = Date.now();
    Object.keys(fresh).forEach(function (id) {
      if (now - fresh[id] > 60000) { delete fresh[id]; return; }
      var el = grid.querySelector('[data-open-item="' + id + '"]');
      if (el && !el.classList.contains('lv-new')) el.classList.add('lv-new');
    });
    Array.prototype.forEach.call(grid.querySelectorAll('.lv-new'), function (el) {
      if (!fresh[el.getAttribute('data-open-item')]) el.classList.remove('lv-new');
    });
  }

  function status() {
    var foot = document.querySelector('.foot'); if (!foot) return;
    var s = foot.querySelector('.lv-status');
    if (!s) {
      s = document.createElement('span'); s.className = 'lv-status';
      s.innerHTML = '<span class="lv-dot" aria-hidden="true"></span><span class="lv-text"></span>';
      foot.appendChild(s);
    }
    var live = Store.shared && Store.online;
    s.classList.toggle('is-live', !!live);
    s.querySelector('.lv-text').textContent = !Store.shared ? 'Saved on this device'
      : live ? 'Live, synced across devices' : 'Offline, saved on this device';
  }

  Store.subscribe(function () { check(); status(); setTimeout(mark, 0); });
  setInterval(status, 2000);
  setInterval(mark, 5000);
  var grid = document.getElementById('board-grid');
  if (grid && window.MutationObserver) new MutationObserver(function () { mark(); }).observe(grid, { childList: true, subtree: true });

  snapshot(); status();
  setTimeout(function () { snapshot(); ready = true; }, 3000);
})();
