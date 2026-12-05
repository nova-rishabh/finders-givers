/* match.js: suggests likely matches between lost and found items. */
(function () {
  var STOP = ('a an the and or of in on at to for with my our your his her its is was were be been it this that these those ' +
    'i we you they he she me us them from by as but not no near under over some very just have has had found lost left ' +
    'one two small big old new there here then so if up out into after before while about').split(' ');
  var COLOURS = ['blue', 'red', 'green', 'black', 'white', 'yellow', 'pink', 'purple', 'orange', 'grey', 'gray', 'brown', 'silver', 'gold'];
  var GROUPS = [
    ['bottle', 'flask', 'sipper'],
    ['calculator', 'casio'],
    ['id', 'card', 'identity'],
    ['specs', 'glasses', 'spectacles'],
    ['earphones', 'earbuds', 'headphones'],
    ['pouch', 'pencil case', 'pencil box'],
    ['jacket', 'hoodie', 'sweater']
  ];
  var CANON = {};
  GROUPS.forEach(function (g) { g.forEach(function (w) { CANON[w] = g[0]; }); });

  function stem(w) {
    return (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) ? w.slice(0, -1) : w;
  }

  function tokens(item) {
    var text = (' ' + (item.name || '') + ' ' + (item.desc || '')).toLowerCase().replace(/[^a-z0-9 ]/g, ' ');
    // join multi-word synonyms into one word first
    GROUPS.forEach(function (g) {
      g.forEach(function (w) {
        if (w.indexOf(' ') > -1) text = text.split(' ' + w + ' ').join(' ' + g[0] + ' ');
      });
    });
    var out = {};
    text.split(/\s+/).forEach(function (w) {
      if (!w || w.length < 2 || STOP.indexOf(w) > -1) return;
      if (!CANON[w]) { w = stem(w); if (STOP.indexOf(w) > -1) return; }
      if (CANON[w]) w = CANON[w];
      out[w] = true;
    });
    return Object.keys(out);
  }

  function score(lost, found) {
    var res = { score: 0, reasons: [] };
    if (!lost || !found || lost.type !== 'lost' || found.type !== 'found') return res;
    if (lost.status !== 'active' || found.status !== 'active') return res;
    var s = 0;

    if (lost.category && lost.category === found.category) { s += 30; res.reasons.push('same category'); }

    var a = tokens(lost), b = tokens(found);
    var shared = a.filter(function (w) { return b.indexOf(w) > -1; });
    var colours = shared.filter(function (w) { return COLOURS.indexOf(w) > -1; });
    var others = shared.filter(function (w) { return COLOURS.indexOf(w) === -1; });
    var wordPts = Math.min(45, colours.length * 18 + others.length * 12);
    s += wordPts;
    colours.slice(0, 2).forEach(function (w) { res.reasons.push('both say "' + w + '"'); });
    others.slice(0, 2).forEach(function (w) { res.reasons.push('both mention "' + w + '"'); });

    if (lost.place && lost.place === found.place) { s += 15; res.reasons.push('same place'); }

    if (lost.date && found.date) {
      var d = daysBetween(lost.date, found.date); // positive: found after lost
      if (d < -1) s -= 15;
      else if (d >= 0 && d <= 3) {
        s += 10;
        res.reasons.push(d === 0 ? 'same day' : d + (d === 1 ? ' day apart' : ' days apart'));
      }
    }

    res.score = Math.max(0, Math.min(100, Math.round(s)));
    return res;
  }

  function forItem(item) {
    if (!item || item.status !== 'active') return [];
    var want = item.type === 'lost' ? 'found' : 'lost';
    var out = [];
    Store.items.all().forEach(function (o) {
      if (o.type !== want || o.status !== 'active' || o.id === item.id) return;
      var r = item.type === 'lost' ? score(item, o) : score(o, item);
      if (r.score >= 35) out.push({ item: o, score: r.score, reasons: r.reasons });
    });
    out.sort(function (x, y) { return y.score - x.score; });
    return out.slice(0, 3);
  }

  function html(item) {
    var list = forItem(item);
    if (!list.length) return '';
    var rows = list.map(function (m) {
      var o = m.item;
      var thumb = o.photo
        ? '<img class="tag-photo" src="' + esc(o.photo) + '" alt="">'
        : '<span class="tag-photo none" aria-hidden="true">' + esc((o.category || '?').charAt(0)) + '</span>';
      var why = m.reasons.map(function (r) { return '<span class="reason">' + esc(r) + '</span>'; }).join('');
      return '<button type="button" class="match" data-open-item="' + esc(o.id) + '">' + thumb +
        '<span class="grow"><strong>' + esc(o.name) + '</strong>' +
        '<span class="match-score">' + m.score + '% match</span>' +
        '<span class="match-why">' + why + '</span></span></button>';
    }).join('');
    return '<div class="matches"><h3>Possible matches</h3>' + rows + '</div>';
  }

  window.Match = { score: score, forItem: forItem, html: html };
})();
