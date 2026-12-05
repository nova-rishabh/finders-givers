/* tests.js: tiny in-page test runner for tests.html. Storage is in memory (see tests.html). */
(function () {
  var out = document.getElementById('results');
  var totalEl = document.getElementById('total');
  var pass = 0, fail = 0, skip = 0, list = null;

  function group(title) {
    var h = document.createElement('h2'); h.textContent = title; out.appendChild(h);
    list = document.createElement('ul'); out.appendChild(list);
  }
  function row(kind, label, note) {
    var li = document.createElement('li'); li.className = kind;
    var tag = document.createElement('span'); tag.className = 'tag';
    tag.textContent = kind === 'pass' ? 'Pass' : kind === 'fail' ? 'Fail' : 'Skipped';
    var text = document.createElement('span'); text.textContent = label;
    li.appendChild(tag); li.appendChild(text);
    if (note) { var n = document.createElement('span'); n.className = 'note'; n.textContent = note; li.appendChild(n); }
    list.appendChild(li);
  }
  function check(label, fn) {
    try {
      var r = fn();
      if (r === true) { pass++; row('pass', label); }
      else { fail++; row('fail', label, typeof r === 'string' ? r : 'got ' + JSON.stringify(r)); }
    } catch (e) { fail++; row('fail', label, 'threw: ' + (e && e.message)); }
  }
  function skipped(label, why) { skip++; row('skip', label, why); }

  function item(over) {
    var base = { id: uid(), type: 'lost', name: '', category: 'Other', place: 'Other', placeNote: '',
      date: today(), desc: '', photo: '', ownerId: 'u-t', status: 'active', proofQ: '' };
    for (var k in over) base[k] = over[k];
    return base;
  }

  /* ---------- Match ---------- */
  group('Match.score');
  if (window.Match && Match.score) {
    var lostBottle = item({ type: 'lost', name: 'Blue water bottle', category: 'Bottle', place: 'Library', date: today(-1), desc: 'Steel bottle with a star sticker' });
    var foundBottle = item({ type: 'found', name: 'Blue bottle', category: 'Bottle', place: 'Library', date: today(), desc: 'Found a blue steel flask on a desk' });
    var lostCalc = item({ type: 'lost', name: 'Scientific calculator', category: 'Electronics', place: 'Lab', date: today(-6), desc: 'Name scratched on the back' });
    var foundCalc = item({ type: 'found', name: 'Casio calculator', category: 'Electronics', place: 'Canteen', date: today(), desc: 'Left on a table' });
    var foundKeys = item({ type: 'found', name: 'Bunch of keys', category: 'Keys', place: 'Gate', date: today(-9), desc: 'Three keys on a red ring' });

    var hi = Match.score(lostBottle, foundBottle);
    var mid = Match.score(lostCalc, foundCalc);
    var low = Match.score(lostBottle, foundKeys);

    check('Bottle pair scores high (70 or more)', function () { return hi.score >= 70 || 'score ' + hi.score; });
    check('Bottle pair explains itself with reasons', function () { return hi.reasons.indexOf('same category') > -1 && hi.reasons.length >= 3 || hi.reasons.join(', '); });
    check('Calculator pair scores medium (35 to 69)', function () { return (mid.score >= 35 && mid.score < 70) || 'score ' + mid.score; });
    check('Unrelated pair scores low (under 35)', function () { return low.score < 35 || 'score ' + low.score; });
    check('High beats medium beats low', function () { return hi.score > mid.score && mid.score > low.score; });
    check('Two lost items score 0', function () { return Match.score(lostBottle, item({ type: 'lost', name: 'Blue bottle', category: 'Bottle', place: 'Library' })).score === 0; });
    check('Two found items score 0', function () { return Match.score(foundBottle, foundBottle).score === 0; });
    check('A returned lost item scores 0', function () {
      var r = item({ type: 'lost', name: 'Blue water bottle', category: 'Bottle', place: 'Library', status: 'returned' });
      return Match.score(r, foundBottle).score === 0;
    });
    check('A returned found item scores 0', function () {
      var r = item({ type: 'found', name: 'Blue bottle', category: 'Bottle', place: 'Library', status: 'returned' });
      return Match.score(lostBottle, r).score === 0;
    });
    check('Found days before it was lost is penalised', function () {
      var early = item({ type: 'found', name: 'Blue bottle', category: 'Bottle', place: 'Library', date: today(-5), desc: 'Found a blue steel flask on a desk' });
      var s = Match.score(lostBottle, early).score;
      return s < hi.score || 'early ' + s + ' vs ' + hi.score;
    });
    check('Score stays between 0 and 100', function () { return hi.score <= 100 && low.score >= 0; });
    check('Missing items do not throw and score 0', function () { return Match.score(null, undefined).score === 0; });
  } else {
    skipped('Match.score checks', 'match.js did not load');
  }

  /* ---------- Store ---------- */
  group('Store');
  if (window.Store) {
    var fired = 0;
    Store.subscribe(function () { fired++; });

    check('Test storage starts empty', function () { return Store.items.all().length === 0 || 'items: ' + Store.items.all().length; });

    var it = Store.items.add({ type: 'found', name: 'Test umbrella', category: 'Other', place: 'Gate', date: today(), desc: '', status: 'active' });
    check('items.add gives an id and a created time', function () { return !!it.id && typeof it.created === 'number'; });
    check('items.get finds it', function () { return Store.items.get(it.id) === it; });
    check('items.update patches it', function () { Store.items.update(it.id, { status: 'returned' }); return Store.items.get(it.id).status === 'returned'; });
    check('items.update on a missing id returns undefined', function () { return Store.items.update('nope', { a: 1 }) === undefined; });
    check('items.remove deletes it', function () { Store.items.remove(it.id); return Store.items.get(it.id) === undefined && Store.items.all().length === 0; });

    var th = Store.threads.add({ itemId: 'x', fromId: 'a', toId: 'b', kind: 'claim', status: 'pending', messages: [], seenBy: {} });
    check('threads.add and get', function () { return Store.threads.get(th.id) === th; });
    check('threads.update', function () { Store.threads.update(th.id, { status: 'accepted' }); return Store.threads.get(th.id).status === 'accepted'; });
    check('threads.remove', function () { Store.threads.remove(th.id); return Store.threads.get(th.id) === undefined; });

    var u = Store.users.add({ name: 'Test person', group: 'Class 9B' });
    check('users.add and get', function () { return Store.users.get(u.id).name === 'Test person'; });
    check('users.update', function () { Store.users.update(u.id, { group: 'Class 9C' }); return Store.users.get(u.id).group === 'Class 9C'; });
    check('userName gives the name, or "Someone" when unknown', function () { return Store.userName(u.id) === 'Test person' && Store.userName('nobody') === 'Someone'; });
    check('me() is null until chosen, then the chosen person', function () {
      var before = Store.me(); Store.setMe(u.id);
      return before === null && Store.me() === u;
    });
    check('users.remove', function () { Store.users.remove(u.id); return Store.users.get(u.id) === undefined && Store.me() === null; });
    check('subscribe fires on every change', function () { return fired >= 10 || 'fired ' + fired; });
    check('New records go first in the list', function () {
      var a = Store.items.add({ name: 'first' }), b = Store.items.add({ name: 'second' });
      var ok = Store.items.all()[0] === b && Store.items.all()[1] === a;
      Store.items.remove(a.id); Store.items.remove(b.id);
      return ok;
    });
    check('Data is written to the in-memory storage only', function () {
      Store.set({ seeded: true });
      var inMem = /"seeded":true/.test(window.__mem.get('l:lostfound-v1') || '');
      var real = null;
      try { real = window.__realGet.call(window.localStorage, 'lostfound-v1'); } catch (e) {}
      return (inMem && real === window.__realSnapshot) || 'real storage changed';
    });
    check('reset empties everything', function () { Store.reset(); var s = Store.state(); return s.items.length === 0 && s.threads.length === 0 && s.users.length === 0 && s.seeded === false; });
  } else {
    skipped('Store checks', 'store.js did not load');
  }

  /* ---------- helpers ---------- */
  group('Helpers');
  check('today() is YYYY-MM-DD', function () { return /^\d{4}-\d{2}-\d{2}$/.test(today()) || today(); });
  check('today() matches the local calendar date', function () {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return today() === d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) || today();
  });
  check('today(-1) is one day before today()', function () { return daysBetween(today(-1), today()) === 1; });
  check('daysBetween counts forward and backward', function () {
    return daysBetween('2026-01-01', '2026-01-04') === 3 && daysBetween('2026-01-04', '2026-01-01') === -3 && daysBetween('2026-02-27', '2026-03-01') === 2;
  });
  check('niceDate says Today and Yesterday', function () { return niceDate(today()) === 'Today' && niceDate(today(-1)) === 'Yesterday'; });
  check('niceDate says "3 days ago"', function () { return niceDate(today(-3)) === '3 days ago' || niceDate(today(-3)); });
  check('niceDate gives a short date for older days and "" for nothing', function () {
    var old = niceDate(today(-30));
    return (old.length > 0 && !/ago|Today|Yesterday/.test(old) && niceDate('') === '') || old;
  });
  check('esc escapes all five characters', function () {
    var r = esc('&<>"\'');
    return r === '&amp;&lt;&gt;&quot;&#39;' || r;
  });
  check('esc neutralises a script tag and handles null', function () {
    return esc('<script>alert("x")</scr' + 'ipt>').indexOf('<') === -1 && esc(null) === '' && esc(7) === '7';
  });
  check('uid is unique over 1000 calls', function () {
    var seen = {}, i, id;
    for (i = 0; i < 1000; i++) { id = uid(); if (seen[id]) return 'repeat at call ' + i; seen[id] = true; }
    return true;
  });
  check('UI.toast and UI.closeDialog do not throw', function () { UI.toast('Test'); UI.closeDialog(); return document.getElementById('toast').textContent === 'Test'; });

  /* ---------- Claims ---------- */
  group('Claims');
  if (window.Claims) {
    check('Claims.unreadCount is 0 with no data', function () { return Claims.unreadCount() === 0 || Claims.unreadCount(); });
    if (typeof Claims.looksLikeContact === 'function') {
      var L = Claims.looksLikeContact;
      check('Spots a 10 digit phone number', function () { return !!L('call me on 9876543210'); });
      check('Spots a spaced phone number', function () { return !!L('my number is 98765 43210'); });
      check('Spots an email address', function () { return !!L('write to aanya@example.com'); });
      check('Lets clean text through', function () { return !L('It has a star sticker on the lid'); });
      check('Lets short numbers through', function () { return !L('Meet at gate 2 at 3 pm'); });
    } else {
      skipped('Claims.looksLikeContact (phone numbers, emails, clean text)', 'not in this build of claims.js');
    }
  } else {
    skipped('Claims checks', 'claims.js did not load');
  }

  /* ---------- script errors ---------- */
  if (window.__loadErrors && window.__loadErrors.length) {
    group('Script errors while loading');
    window.__loadErrors.forEach(function (m) { fail++; row('fail', m); });
  }

  var n = pass + fail;
  totalEl.textContent = pass + ' of ' + n + ' passed' + (fail ? ', ' + fail + ' failed' : '') + (skip ? ', ' + skip + ' skipped' : '');
  totalEl.className = fail ? 'bad' : 'good';
  document.title = (fail ? 'Failed' : 'Passed') + ' ' + pass + '/' + n + ' · Finders Givers tests';
})();
