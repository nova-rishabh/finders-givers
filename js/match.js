/* match.js: suggests likely matches between lost and found items. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;

  var STOP = ('a an the and or of in on at to for with my our your his her its is was were be been it this that these those ' +
    'i we you they he she me us them from by as but not no near under over some very just have has had found lost left ' +
    'one two small big old new there here then so if up out into after before while about').split(' ');
  var COLOURS = ['blue', 'red', 'green', 'black', 'white', 'yellow', 'pink', 'purple', 'orange', 'grey', 'brown', 'silver', 'gold'];
  var GROUPS = [
    ['bottle', 'flask', 'sipper', 'tumbler'],
    ['calculator', 'casio'],
    ['id card', 'identity card', 'badge', 'id', 'identity', 'card'],
    ['glasses', 'specs', 'spectacles'],
    ['earphones', 'earbuds', 'headphones', 'airpods'],
    ['pouch', 'pencil case', 'pencil box'],
    ['jacket', 'hoodie', 'sweater'],
    ['umbrella', 'brolly'],
    ['charger', 'adapter', 'cable'],
    ['wallet', 'purse'],
    ['watch', 'smartwatch'],
    ['lunchbox', 'tiffin', 'lunch box'],
    ['notebook', 'copy', 'register', 'diary'],
    ['shoe', 'sneaker', 'trainer'],
    ['cap', 'hat'],
    ['key', 'keys', 'keychain'],
    ['bag', 'backpack', 'rucksack', 'satchel']
  ];
  var WEAK_GROUPS = [
    ['pen', 'marker', 'highlighter']
  ];
  var CANON = {}, WEAK = {}, PHRASES = [];
  function addGroup(g, weak) {
    g.forEach(function (w) {
      var key = w.split(' ').join('_');
      CANON[key] = g[0];
      if (w.indexOf(' ') > -1) PHRASES.push(w);
    });
    if (weak) WEAK[g[0]] = true;
  }
  GROUPS.forEach(function (g) { addGroup(g, false); });
  WEAK_GROUPS.forEach(function (g) { addGroup(g, true); });
  PHRASES.sort(function (x, y) { return y.length - x.length; });

  function stem(w) {
    return (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) ? w.slice(0, -1) : w;
  }

  /* Levenshtein distance, two rows. */
  function editDistance(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = cur;
    }
    return prev[b.length];
  }

  /* Returns { canonicalWord: [the words the post really used] }. */
  function tokenMap(item) {
    var text = ' ' + ((item.name || '') + ' ' + (item.desc || '')).toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ';
    // join multi-word synonyms into one word first
    PHRASES.forEach(function (p) {
      text = text.split(' ' + p + ' ').join(' ' + p.split(' ').join('_') + ' ');
    });
    var out = {};
    text.split(' ').forEach(function (w) {
      if (!w || w.length < 2 || STOP.indexOf(w) > -1) return;
      if (w === 'gray') w = 'grey';
      if (!CANON[w]) { w = stem(w); if (STOP.indexOf(w) > -1) return; }
      var key = CANON[w] || w;
      var said = w.split('_').join(' ');
      if (!out[key]) out[key] = [];
      if (out[key].indexOf(said) === -1) out[key].push(said);
    });
    return out;
  }

  function tokens(item) { return Object.keys(tokenMap(item)); }

  function dayGap(a, b) {
    if (typeof root.daysBetween === 'function') return root.daysBetween(a, b);
    return Math.round((new Date(b) - new Date(a)) / 86400000);
  }

  function blocked(it) {
    return !it || it.hidden || (it.flags && it.flags.length >= 2);
  }

  function colourName(c) {
    c = String(c || '').toLowerCase();
    return c === 'gray' ? 'grey' : c;
  }

  /* All the evidence for one lost/found pair. score and explain both read it. */
  function analyse(lost, found) {
    var r = {
      ok: false, sameCategory: false, otherCategory: false, samePlace: false,
      colours: [], exact: [], synonyms: [], similar: [],
      photoBoth: '', photoText: '', days: null
    };
    if (!lost || !found || lost.type !== 'lost' || found.type !== 'found') return r;
    if (lost.status !== 'active' || found.status !== 'active') return r;
    if (blocked(lost) || blocked(found)) return r;
    r.ok = true;

    if (lost.category && found.category) {
      if (lost.category === found.category) r.sameCategory = true; else r.otherCategory = true;
    }
    if (lost.place && lost.place === found.place) r.samePlace = true;

    var a = tokenMap(lost), b = tokenMap(found);
    var restA = [], restB = [];
    Object.keys(a).forEach(function (k) {
      if (!b[k]) { restA.push(k); return; }
      if (COLOURS.indexOf(k) > -1) { r.colours.push(k); return; }
      var same = a[k].filter(function (w) { return b[k].indexOf(w) > -1; });
      if (same.length) r.exact.push(same[0]);
      else r.synonyms.push({ a: a[k][0], b: b[k][0], weak: !!WEAK[k] });
    });
    Object.keys(b).forEach(function (k) { if (!a[k]) restB.push(k); });

    // typos and near-words
    var used = {};
    restA.forEach(function (wa) {
      if (wa.length < 5 || /\d/.test(wa)) return;
      for (var i = 0; i < restB.length; i++) {
        var wb = restB[i];
        if (used[wb] || wb.length < 5 || /\d/.test(wb)) continue;
        if (Math.abs(wa.length - wb.length) > 1) continue;
        if (COLOURS.indexOf(wa) > -1 && COLOURS.indexOf(wb) > -1) continue;
        if (editDistance(wa, wb) === 1) {
          used[wb] = true;
          r.similar.push({ a: a[wa][0], b: b[wb][0] });
          break;
        }
      }
    });

    // colour read from the photos
    var ca = colourName(lost.colour), cb = colourName(found.colour);
    if (ca && cb && ca === cb) r.photoBoth = ca;
    else if (cb && a[cb]) r.photoText = cb;
    else if (ca && b[ca]) r.photoText = ca;

    if (lost.date && found.date) r.days = dayGap(lost.date, found.date); // positive: found after lost
    return r;
  }

  function score(lost, found) {
    var res = { score: 0, reasons: [] };
    var r = analyse(lost, found);
    if (!r.ok) return res;
    var s = 0;

    if (r.sameCategory) { s += 30; res.reasons.push('same category'); }
    else if (r.otherCategory) s -= 10;

    var wordPts = r.colours.length * 18 + r.exact.length * 12 + r.similar.length * 10;
    r.synonyms.forEach(function (p) { wordPts += p.weak ? 6 : 12; });
    wordPts = Math.min(45, wordPts);
    r.colours.slice(0, 2).forEach(function (w) { res.reasons.push('both say "' + w + '"'); });
    r.exact.slice(0, 2).forEach(function (w) { res.reasons.push('both mention "' + w + '"'); });
    r.synonyms.slice(0, 2).forEach(function (p) {
      res.reasons.push('"' + p.a + '" and "' + p.b + '" mean the same thing');
    });
    r.similar.slice(0, 1).forEach(function (p) {
      res.reasons.push('similar spelling: "' + p.a + '" and "' + p.b + '"');
    });

    var photoPts = 0;
    if (r.photoBoth) { photoPts = 12; res.reasons.push('photos are both mostly ' + r.photoBoth); }
    else if (r.photoText) { photoPts = 10; res.reasons.push('photo colour matches "' + r.photoText + '"'); }
    var evidence = Math.min(55, wordPts + photoPts);
    s += evidence;

    if (r.samePlace) { s += 15; res.reasons.push('same place'); }

    if (r.days !== null) {
      var d = r.days;
      if (d < -1) s -= 15;
      else if (d >= 0 && d <= 3) {
        s += 10;
        res.reasons.push(d === 0 ? 'same day' : d + (d === 1 ? ' day apart' : ' days apart'));
      }
    }

    // nothing in the words or photos ties them together: keep it low
    if (!evidence) s = r.sameCategory ? Math.min(s, 45) : s * 0.5;

    res.score = Math.max(0, Math.min(100, Math.round(s)));
    return res;
  }

  /* One plain sentence about a pair, in either order. */
  function explain(x, y) {
    var lost = x, found = y;
    if (x && y && x.type === 'found' && y.type === 'lost') { lost = y; found = x; }
    var r = analyse(lost, found);
    if (!r.ok) return 'These two listings cannot be compared.';
    var parts = [];
    if (r.sameCategory && r.samePlace) parts.push('same category and place');
    else if (r.sameCategory) parts.push('same category');
    else if (r.samePlace) parts.push('same place');

    var colour = r.colours[0] || r.photoBoth || r.photoText;
    if (colour) parts.push('both ' + colour);

    if (r.exact.length) parts.push('both mention "' + r.exact[0] + '"');
    else if (r.synonyms.length) parts.push('"' + r.synonyms[0].a + '" and "' + r.synonyms[0].b + '" mean the same thing');
    else if (r.similar.length) parts.push('"' + r.similar[0].a + '" and "' + r.similar[0].b + '" are spelled alike');

    if (r.days !== null) {
      var d = r.days;
      if (d === 0) parts.push('found the same day it was lost');
      else if (d > 0) parts.push('found ' + d + (d === 1 ? ' day' : ' days') + ' after it was lost');
      else parts.push('found ' + (-d) + (d === -1 ? ' day' : ' days') + ' before it was reported lost');
    }
    if (!parts.length) return 'Not much in common.';
    var text = parts.join(', ');
    return text.charAt(0).toUpperCase() + text.slice(1) + '.';
  }

  /* ---- colour from a photo ---- */

  function nameFor(h, s, l) {
    if (l < 0.13) return 'black';
    if (l > 0.9) return 'white';
    if (s < 0.14) return l < 0.22 ? 'black' : (l > 0.8 ? 'white' : 'grey');
    if (h < 15 || h >= 345) return l > 0.72 ? 'pink' : (l < 0.3 && s < 0.6 ? 'brown' : 'red');
    if (h < 45) return (l < 0.42 || (s < 0.5 && l < 0.6)) ? 'brown' : 'orange';
    if (h < 70) return l < 0.3 ? 'brown' : 'yellow';
    if (h < 165) return 'green';
    if (h < 255) return 'blue';
    if (h < 290) return 'purple';
    return l < 0.3 ? 'purple' : 'pink';
  }

  /* data: RGBA bytes. Returns a colour name or ''. */
  function colourOfPixels(data) {
    var buckets = {}, total = 0, white = 0, black = 0, i;
    for (i = 0; i + 3 < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      var r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      var l = (max + min) / 2, s = 0, h = 0;
      if (d > 0) {
        s = d / (1 - Math.abs(2 * l - 1));
        if (max === r) h = ((g - b) / d) % 6;
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h *= 60;
        if (h < 0) h += 360;
      }
      total++;
      var name = nameFor(h, s, l);
      if (name === 'white') { white++; continue; }
      if (name === 'black') { black++; continue; }
      var key = name === 'grey' ? 'grey' : 'h' + Math.floor(h / 30);
      var bk = buckets[key] || (buckets[key] = { n: 0, h: 0, s: 0, l: 0 });
      bk.n++; bk.h += h; bk.s += s; bk.l += l;
    }
    if (!total) return '';
    var rest = total - white - black;
    if (rest < total * 0.15) return white >= black ? 'white' : 'black';
    var best = null;
    Object.keys(buckets).forEach(function (k) {
      if (!best || buckets[k].n > best.n) best = buckets[k];
    });
    if (!best) return '';
    return nameFor(best.h / best.n, best.s / best.n, best.l / best.n);
  }

  function photoColour(dataURL) {
    return new Promise(function (resolve) {
      try {
        if (!dataURL || typeof document === 'undefined' || typeof Image === 'undefined') { resolve(''); return; }
        var img = new Image();
        img.onload = function () {
          try {
            var c = document.createElement('canvas');
            c.width = 32; c.height = 32;
            var ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0, 32, 32);
            resolve(colourOfPixels(ctx.getImageData(0, 0, 32, 32).data));
          } catch (e) { resolve(''); }
        };
        img.onerror = function () { resolve(''); };
        img.src = dataURL;
      } catch (e) { resolve(''); }
    });
  }

  /* ---- board ---- */

  function forItem(item) {
    if (!item || item.status !== 'active' || blocked(item)) return [];
    var want = item.type === 'lost' ? 'found' : 'lost';
    var out = [];
    Store.items.all().forEach(function (o) {
      if (o.type !== want || o.status !== 'active' || o.id === item.id || blocked(o)) return;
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

  root.Match = {
    score: score, forItem: forItem, html: html, explain: explain,
    photoColour: photoColour, tokens: tokens, editDistance: editDistance,
    _colourOfPixels: colourOfPixels
  };
})();
