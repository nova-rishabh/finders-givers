/* alerts.js: match alerts and the first-visit guide. Renders into #alerts-root. */
(function () {
  var DISMISSED_KEY = 'lostfound-dismissed';
  var GUIDE_KEY = 'lostfound-guide-off';
  var MIN_SCORE = 50;
  var MAX_ROWS = 3;
  var lastHtml = null;

  function readDismissed() {
    try {
      var list = JSON.parse(localStorage.getItem(DISMISSED_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function writeDismissed(list) {
    try { localStorage.setItem(DISMISSED_KEY, JSON.stringify(list.slice(-200))); } catch (e) {}
  }
  function guideOff() {
    try { return localStorage.getItem(GUIDE_KEY) === '1'; } catch (e) { return false; }
  }
  function pairKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }

  // Hidden or twice-flagged posts never raise an alert. flags may be a list or a count.
  function blocked(it) {
    var f = it.flags;
    var n = Array.isArray(f) ? f.length : (Number(f) || 0);
    return !!it.hidden || n >= 2;
  }

  function findAlerts() {
    var me = Store.me();
    if (!me || !window.Match || typeof Match.forItem !== 'function') return [];
    var dismissed = readDismissed();
    var seen = {};
    var out = [];
    Store.items.all().forEach(function (item) {
      if (item.ownerId !== me.id || item.status !== 'active' || blocked(item)) return;
      var matches;
      try { matches = Match.forItem(item) || []; } catch (e) { matches = []; }
      matches.forEach(function (m) {
        if (!m || !m.item || m.score < MIN_SCORE) return;
        if (m.item.ownerId === me.id || blocked(m.item)) return;
        var key = pairKey(item.id, m.item.id);
        if (seen[key] || dismissed.indexOf(key) !== -1) return;
        seen[key] = true;
        out.push({ mine: item, other: m.item, score: Math.round(m.score), key: key });
      });
    });
    out.sort(function (x, y) { return y.score - x.score; });
    return out.slice(0, MAX_ROWS);
  }

  function alertsHtml(list) {
    var rows = list.map(function (a) {
      return '<li class="al-row ' + (a.other.type === 'found' ? 'found' : 'lost') + '">' +
        '<p class="al-text">Possible match for your <strong>' + esc(a.mine.name) + '</strong>: ' +
        '<strong>' + esc(a.other.name) + '</strong>, <span class="al-score">' + a.score + '% match</span></p>' +
        '<span class="al-actions">' +
        '<button type="button" class="btn small primary" data-open-item="' + esc(a.other.id) + '">See the match</button>' +
        '<button type="button" class="btn small" data-al-dismiss="' + esc(a.key) + '">Not mine</button>' +
        '</span></li>';
    }).join('');
    return '<ul class="al-list" aria-label="Possible matches for your posts">' + rows + '</ul>';
  }

  function guideHtml() {
    var steps = [
      'Post what you lost or found',
      'Prove it is yours by answering the finder\'s question',
      'Chat here and hand it back with a code'
    ];
    return '<section class="al-guide" aria-label="How it works">' +
      '<ol class="al-steps">' + steps.map(function (s, i) {
        return '<li class="al-step"><span class="al-dot" aria-hidden="true">' + (i + 1) + '</span>' +
          '<span>' + esc(s) + '</span></li>';
      }).join('') + '</ol>' +
      '<div class="al-guide-foot">' +
      '<p class="al-hint"><strong>Try both sides.</strong> No login. Use the You button to switch person, or open a second tab.</p>' +
      '<button type="button" class="btn small" data-al-guide-off>Got it</button>' +
      '</div></section>';
  }

  function render() {
    var root = document.getElementById('alerts-root');
    if (!root) return;
    var list = findAlerts();
    var html = list.length ? alertsHtml(list) : (guideOff() ? '' : guideHtml());
    if (html === lastHtml) return;
    lastHtml = html;
    root.innerHTML = html;
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var d = t.closest('[data-al-dismiss]');
    if (d) {
      var list = readDismissed();
      var key = d.getAttribute('data-al-dismiss');
      if (list.indexOf(key) === -1) list.push(key);
      writeDismissed(list);
      render();
      return;
    }
    if (t.closest('[data-al-guide-off]')) {
      try { localStorage.setItem(GUIDE_KEY, '1'); } catch (err) {}
      render();
    }
  });

  window.addEventListener('storage', function (e) {
    if (e.key === DISMISSED_KEY || e.key === GUIDE_KEY) render();
  });
  document.addEventListener('viewchange', function (e) { if (e.detail === 'board') render(); });

  if (window.Store) Store.subscribe(render);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();

  window.Alerts = { render: render };
})();
