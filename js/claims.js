/* claims.js: "This is mine" claims with proof, "I found this" messages, and the Messages inbox. */
(function () {
  var openId = null;      // thread open in the inbox
  var lastCount = -1;     // message count of the open thread at last render

  function me() { return Store.me(); }
  function first(id) { return String(Store.userName(id)).split(' ')[0]; }
  function itemOf(t) { return Store.items.get(t.itemId); }

  /* True when text looks like it carries a phone number or an email, written plainly or spelled out. */
  function looksLikeContact(text, proof) {
    text = String(text == null ? '' : text);
    // Proof answers may carry a date or a short ID such as a roll number.
    if (proof) text = text.replace(/\b\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}\b|\b\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}\b/g, ' date ');
    if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) return true;
    if (/@\s*[\w-]+\s*(\.|\bdot\b)\s*[a-z]{2,}/i.test(text)) return true;
    if (/(\bat\b|@|\(at\)|\[at\])\s*(gmail|yahoo|outlook|hotmail|icloud|protonmail|proton|rediffmail)\b/i.test(text)) return true;
    if (/(\bat\b|\(at\)|\[at\])\s*[\w-]+\s*(\bdot\b|\(dot\)|\[dot\])\s*[a-z]{2,}\b/i.test(text)) return true;
    if (/\bdot\s*(com|org|net|edu)\b/i.test(text)) return true;
    var runs = text.match(/\+?\d[\d\s().-]{6,}\d/g) || [];
    var min = proof ? 10 : 8;
    return runs.some(function (r) { return r.replace(/\D/g, '').length >= min; });
  }
  var hasContact = looksLikeContact;
  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  /* A number split across the sender's previous message and this one. */
  function splitNumber(t, uid, text) {
    var prev = (t.messages || []).filter(function (m) { return m.by === uid; }).pop();
    var a = digits(prev && prev.text), b = digits(text);
    return a.length >= 3 && b.length >= 3 && a.length + b.length >= 10;
  }
  /* Once an item is returned, every other pending claim on it is closed. */
  var RETURNED_MSG = 'This item has been returned to its owner.';
  function closeOthers(itemId, exceptId) {
    Store.threads.all().filter(function (x) {
      return x.itemId === itemId && x.id !== exceptId && x.kind === 'claim' && x.status === 'pending';
    }).forEach(function (x) {
      touch(x, { status: 'declined', closedByReturn: true,
        messages: (x.messages || []).concat([{ by: 'system', text: RETURNED_MSG, at: Date.now() }]) });
    });
  }

  /* ---------- times ---------- */
  function clock(ms) {
    var d = new Date(ms), h = d.getHours(), m = d.getMinutes();
    return (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' am' : ' pm');
  }
  function dayKey(ms) { var d = new Date(ms); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
  function dayLabel(ms) {
    var now = Date.now();
    if (dayKey(ms) === dayKey(now)) return 'Today';
    if (dayKey(ms) === dayKey(now - 86400000)) return 'Yesterday';
    return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /* Another person's claim on this found item was accepted already. */
  function takenByOther(itemId, exceptId) {
    return Store.threads.all().some(function (x) {
      return x.itemId === itemId && x.kind === 'claim' && x.status === 'accepted' && x.id !== exceptId;
    });
  }
  var TAKEN = "Someone else's answer was accepted";
  var filter = 'all';     // inbox filter: all | waiting | returned

  var QUICK = ['Is it still with you?', 'I can meet at the main gate', 'After school today works'];
  function newCode() { return String(Math.floor(Math.random() * 10000) + 10000).slice(1); }
  /* The person the belonging belongs to: the claimer on a found item, the poster of a lost item. */
  function ownerOf(t) { return t.kind === 'claim' ? t.fromId : t.toId; }
  function canRetry(t) { return !!t && t.kind === 'claim' && t.status === 'declined' && (t.tries || 1) < 2; }

  function ask() {
    if (me()) return Promise.resolve(me());
    if (window.App && App.askWho) return App.askWho();
    UI.toast('Pick who you are first.');
    return Promise.resolve(null);
  }

  function myThread(itemId) {
    var u = me();
    if (!u) return null;
    return Store.threads.all().find(function (t) { return t.itemId === itemId && t.fromId === u.id; }) || null;
  }

  function statusLine(t) {
    if (t.status === 'pending' && t.kind === 'claim' && t.toId !== (me() && me().id) && takenByOther(t.itemId, t.id)) return TAKEN + '.';
    if (t.status === 'pending') return t.toId === (me() && me().id) ? 'Wants to claim this. Check their answer.' : 'Waiting for the finder to check your answer.';
    if (t.status === 'declined') return t.closedByReturn ? RETURNED_MSG : 'The finder said it is not a match.';
    return 'Chat is open.';
  }

  function touch(t, patch) {
    var u = me();
    patch.updatedAt = Date.now();
    patch.updatedBy = u ? u.id : '';
    var seen = Object.assign({}, t.seenBy || {});
    if (u) seen[u.id] = patch.updatedAt;
    patch.seenBy = seen;
    return Store.threads.update(t.id, patch);
  }

  /* ---------- detail dialog ---------- */
  function actionsFor(item) {
    if (!item || item.status === 'returned') return '';
    var u = me();
    if (u && item.ownerId === u.id) {
      var n = Store.threads.all().filter(function (t) { return t.itemId === item.id && t.toId === u.id; }).length;
      var line = n === 0 ? 'No one has responded yet.' : n === 1 ? '1 person has responded.' : n + ' people have responded.';
      return '<p class="muted">' + line + '</p><button type="button" class="btn small" data-view="inbox">View messages</button>';
    }
    var t = myThread(item.id);
    if (item.type === 'found' && (!t || t.status !== 'accepted') && takenByOther(item.id, t ? t.id : '')) {
      return '<p class="muted">' + esc(TAKEN) + '.</p>' +
        (t ? '<button type="button" class="btn small" data-view="inbox" data-goto-thread="' + esc(t.id) + '">Open messages</button>' : '');
    }
    if (canRetry(t)) {
      return '<p class="muted">The finder said it is not a match. You can try once more.</p>' +
        '<button type="button" class="btn found" data-claim="' + esc(item.id) + '">Try once more</button>';
    }
    if (t && t.kind === 'claim' && t.status === 'declined') {
      return '<p class="muted">The finder said it was not a match.</p>' +
        '<button type="button" class="btn small" data-view="inbox" data-goto-thread="' + esc(t.id) + '">Open messages</button>';
    }
    if (t) {
      return '<p class="muted">' + esc(statusLine(t)) + '</p>' +
        '<button type="button" class="btn small" data-view="inbox" data-goto-thread="' + esc(t.id) + '">Open messages</button>';
    }
    if (item.type === 'found') return '<button type="button" class="btn found" data-claim="' + esc(item.id) + '">This is mine</button>';
    return '<button type="button" class="btn lost" data-foundit="' + esc(item.id) + '">I found this</button>';
  }

  function startClaim(id) {
    var item = Store.items.get(id);
    if (!item) return;
    ask().then(function (u) {
      if (!u) return;
      if (item.ownerId === u.id) { UI.toast('You cannot claim your own item.'); return; }
      var prev = myThread(id);
      if (prev && !canRetry(prev)) { UI.toast('You already sent an answer for this one.'); return; }
      if (item.status === 'returned') { UI.toast('This item has already been returned.'); return; }
      if (takenByOther(id, prev ? prev.id : '')) { UI.toast(TAKEN + '.'); return; }
      var q = item.proofQ || 'Describe something about it that is not in the listing.';
      UI.dialog('<div class="stack"><h2>Prove it is yours</h2>' +
        '<div class="proof-box"><p class="small muted">Question from the finder</p><p><strong>' + esc(q) + '</strong></p></div>' +
        '<form class="stack" data-claim-form="' + esc(id) + '">' +
        '<div class="field"><label for="claim-answer">Your answer</label><input id="claim-answer" type="text" autocomplete="off">' +
        '<p class="error" id="claim-error" hidden></p></div>' +
        '<div class="row end"><button type="button" class="btn" data-close>Cancel</button>' +
        '<button type="submit" class="btn primary">Send answer</button></div></form></div>');
      var inp = $('#claim-answer'); if (inp) inp.focus();
    });
  }

  function sendClaim(form) {
    var id = form.dataset.claimForm, item = Store.items.get(id), u = me();
    var text = $('#claim-answer').value.trim(), err = $('#claim-error');
    if (!item || !u) return;
    if (!text) { err.textContent = 'Type an answer first.'; err.hidden = false; return; }
    if (hasContact(text, true)) { err.textContent = 'Keep contact details out. Chat here instead.'; err.hidden = false; return; }
    var prev = myThread(id);
    if (takenByOther(id, prev ? prev.id : '')) { err.textContent = TAKEN + '.'; err.hidden = false; return; }
    if (prev) {
      if (!canRetry(prev)) { err.textContent = 'You already sent an answer for this one.'; err.hidden = false; return; }
      touch(prev, { status: 'pending', proofAnswer: text, tries: 2 });
      UI.closeDialog();
      UI.toast('Sent. The finder will check your new answer.');
      return;
    }
    var now = Date.now(), seen = {}; seen[u.id] = now;
    Store.threads.add({ itemId: id, fromId: u.id, toId: item.ownerId, kind: 'claim', proofAnswer: text, tries: 1,
      status: 'pending', messages: [], seenBy: seen, updatedAt: now, updatedBy: u.id });
    UI.closeDialog();
    UI.toast('Sent. The finder will check your answer.');
  }

  function startFoundIt(id) {
    var item = Store.items.get(id);
    if (!item) return;
    ask().then(function (u) {
      if (!u) return;
      if (item.ownerId === u.id) { UI.toast('You cannot respond to your own post.'); return; }
      if (myThread(id)) { UI.toast('You already sent a message for this one.'); return; }
      UI.dialog('<div class="stack"><h2>Tell them you found it</h2>' +
        '<form class="stack" data-foundit-form="' + esc(id) + '">' +
        '<div class="field"><label for="foundit-msg">Where can they collect it?</label>' +
        '<textarea id="foundit-msg" rows="3"></textarea>' +
        '<p class="hint">No phone numbers needed, chat here.</p><p class="error" id="foundit-error" hidden></p></div>' +
        '<div class="row end"><button type="button" class="btn" data-close>Cancel</button>' +
        '<button type="submit" class="btn primary">Send message</button></div></form></div>');
      var inp = $('#foundit-msg'); if (inp) inp.focus();
    });
  }

  function sendFoundIt(form) {
    var id = form.dataset.founditForm, item = Store.items.get(id), u = me();
    var text = $('#foundit-msg').value.trim(), err = $('#foundit-error');
    if (!item || !u) return;
    if (!text) { err.textContent = 'Write a short message first.'; err.hidden = false; return; }
    if (hasContact(text)) { err.textContent = 'Keep contact details out. Chat here instead.'; err.hidden = false; return; }
    var now = Date.now(), seen = {}; seen[u.id] = now;
    Store.threads.add({ itemId: id, fromId: u.id, toId: item.ownerId, kind: 'found-it', proofAnswer: '',
      status: 'accepted', code: newCode(), messages: [{ by: u.id, text: text, at: now }], seenBy: seen, updatedAt: now, updatedBy: u.id });
    UI.closeDialog();
    UI.toast('Sent. The owner will see your message.');
  }

  /* ---------- unread ---------- */
  function isUnread(t, u) {
    return (t.updatedAt || t.created || 0) > ((t.seenBy && t.seenBy[u.id]) || 0) && t.updatedBy !== u.id;
  }
  function mine(u) { return Store.threads.all().filter(function (t) { return t.fromId === u.id || t.toId === u.id; }); }
  function unreadCount() {
    var u = me(); if (!u) return 0;
    return mine(u).filter(function (t) { return isUnread(t, u); }).length;
  }
  function updateBadge() {
    var b = $('#inbox-badge'); if (!b) return;
    var n = unreadCount(); b.textContent = n; b.hidden = !n;
  }

  function markSeen() {
    var u = me(), root = $('#view-inbox');
    if (!u || !openId || (root && root.hidden)) return;
    var t = Store.threads.get(openId);
    if (!t || (t.fromId !== u.id && t.toId !== u.id)) return;
    var seen = (t.seenBy && t.seenBy[u.id]) || 0, act = t.updatedAt || t.created || 0;
    if (act > seen && Date.now() - seen > 1000) {
      var s = Object.assign({}, t.seenBy || {}); s[u.id] = Date.now();
      if (Store.threads.get(t.id) !== t) return;
      Store.threads.update(t.id, { seenBy: s });
    }
  }

  /* ---------- inbox ---------- */
  function itemHead(item) {
    if (!item) return '<p class="muted">This item was removed.</p>';
    return '<div class="row"><span class="pill ' + esc(item.type) + '">' + (item.type === 'lost' ? 'Lost' : 'Found') + '</span>' +
      '<strong>' + esc(item.name) + '</strong></div>' +
      '<p class="muted small">' + esc(item.place) + ' &middot; ' + esc(niceDate(item.date)) + '</p>';
  }

  function bodyHtml(t, u) {
    var item = itemOf(t), finder = t.toId === u.id, html = itemHead(item);
    if (t.kind === 'claim' && t.status === 'pending') {
      if (item && item.status === 'returned') {
        html += '<p class="banner">' + esc(RETURNED_MSG) + '</p>';
      } else if (finder) {
        var q =(item && item.proofQ) || 'Describe something about it that is not in the listing.';
        html += '<div class="claim-card"><p class="small muted">Your question</p><p><strong>' + esc(q) + '</strong></p>' +
          '<p class="small muted">' + esc(first(t.fromId)) + ' answered</p><p>' + esc(t.proofAnswer) + '</p>' +
          '<div class="row"><button type="button" class="btn found" data-accept="' + esc(t.id) + '">Accept, it is theirs</button>' +
          '<button type="button" class="btn" data-decline="' + esc(t.id) + '">Not a match</button></div></div>';
      } else {
        html += '<p class="banner">' + esc(statusLine(t)) + '</p>';
      }
    } else if (t.status === 'declined') {
      if (t.closedByReturn) html += '<p class="banner">' + esc(RETURNED_MSG) + '</p>';
      else if (finder) html += '<p class="banner">You marked this as not a match.</p>';
      else if (canRetry(t) && item && item.status !== 'returned' && !takenByOther(item.id, t.id)) {
        html += '<p class="banner">The finder said it is not a match. You can try once more.</p>' +
          '<div class="row"><button type="button" class="btn found" data-claim="' + esc(item.id) + '">Try once more</button></div>';
      } else html += '<p class="banner">The finder said it was not a match.</p>';
    } else {
      if (t.code && item && item.status !== 'returned' && ownerOf(t) === u.id) {
        html += '<div class="proof-box"><p>Your hand-back code: <strong>' + esc(t.code) + '</strong>. Tell it to the finder only when the item is in your hands.</p></div>';
      }
      var msgs = t.messages || [], otherId = t.fromId === u.id ? t.toId : t.fromId;
      var otherSeen = (t.seenBy && t.seenBy[otherId]) || 0, lastMine = -1, day = '';
      msgs.forEach(function (m, i) { if (m.by === u.id) lastMine = i; });
      html += '<div class="bubbles" id="bubbles">' + msgs.map(function (m, i) {
        var cls = m.by === 'system' ? 'bubble system' : m.by === u.id ? 'bubble me' : 'bubble', out = '';
        if (m.at && dayKey(m.at) !== day) { day = dayKey(m.at); out += '<div class="bubble system">' + esc(dayLabel(m.at)) + '</div>'; }
        out += '<div class="' + cls + '">' + esc(m.text) + '</div>';
        var meta = m.at ? clock(m.at) : '';
        if (i === lastMine) meta += (meta ? ' &middot; ' : '') + (otherSeen > (m.at || 0) ? 'Seen' : 'Sent');
        if (meta && m.by !== 'system') out += '<div class="' + (m.by === u.id ? 'row end ' : '') + 'muted small">' + meta + '</div>';
        return out;
      }).join('') + '</div>';
      html += t.reported
        ? '<p class="muted small">This chat was reported to the lost property desk.</p>'
        : '<div class="row end"><button type="button" class="link" data-report="' + esc(t.id) + '">Report this chat</button></div>';
    }
    return html;
  }

  function footHtml(t, u) {
    var item = itemOf(t);
    if (t.status !== 'accepted') return '';
    var own = ownerOf(t), other = own === t.fromId ? t.toId : t.fromId;
    if (item && item.status === 'returned') {
      var done = '<p class="banner">This item has been returned.</p>';
      if (u.id === own && t.returned && !item.thanks) {
        done += '<form class="field" id="thanks-form"><label for="thanks-input">Leave a thank-you for ' + esc(first(other)) + '</label>' +
          '<div class="row"><input class="grow" type="text" id="thanks-input" maxlength="80" autocomplete="off">' +
          '<button type="submit" class="btn primary">Send thanks</button></div>' +
          '<p class="error" id="thanks-error" hidden></p></form>';
      }
      return done;
    }
    var html = '<div class="chips">' + QUICK.map(function (q, i) {
      return '<button type="button" class="chip" data-quick="' + i + '">' + esc(q) + '</button>';
    }).join('') + '</div>' +
      '<div class="field"><form class="composer" id="composer"><input type="text" id="msg-input" autocomplete="off" aria-label="Message" placeholder="Write a message">' +
      '<button type="submit" class="btn primary">Send</button></form>' +
      '<p class="error" id="msg-warn" hidden>Keep contact details out. Chat here instead.</p></div>' +
      '<p class="muted small">Meet in a public place at school. Never share phone numbers here.</p>';
    if (item && t.code && u.id === other) {
      html += '<form class="field" id="code-form"><label for="code-input">Enter the owner\'s code</label>' +
        '<div class="row"><input class="grow" type="text" id="code-input" inputmode="numeric" maxlength="4" autocomplete="off">' +
        '<button type="submit" class="btn primary">Confirm hand-back</button></div>' +
        '<p class="error" id="code-error" hidden></p></form>';
    }
    if (item && item.ownerId === u.id) html += '<div class="row end"><button type="button" class="link" data-returned="' + esc(t.id) + '">Returned without a code</button></div>';
    return html;
  }

  function threadRow(t, u) {
    var item = itemOf(t), other = t.fromId === u.id ? t.toId : t.fromId;
    var last = t.status === 'accepted' && t.messages && t.messages.length ? t.messages[t.messages.length - 1].text : statusLine(t);
    return '<button type="button" class="thread-row' + (isUnread(t, u) ? ' unread' : '') + '" data-open-thread="' + esc(t.id) + '">' +
      '<strong>' + esc(item ? item.name : 'Removed item') + '</strong>' +
      '<span class="small muted">with ' + esc(first(other)) + '</span>' +
      '<span class="small">' + esc(last.length > 70 ? last.slice(0, 70) + '...' : last) + '</span></button>';
  }

  function renderInbox() {
    updateBadge();
    var root = $('#inbox-root'); if (!root) return;
    var u = me();
    if (!u) {
      openId = null; root.removeAttribute('data-tid');
      root.innerHTML = '<div class="empty"><h3>Sign in to see your messages</h3><p>Your chats with finders and owners show up here.</p>' +
        '<button type="button" class="btn primary" data-askwho>Sign in</button></div>';
      return;
    }
    var t = openId && Store.threads.get(openId);
    if (t && t.fromId !== u.id && t.toId !== u.id) t = null;
    if (!t) {
      openId = null; root.removeAttribute('data-tid');
      var list = mine(u).sort(function (a, b) { return (b.updatedAt || b.created || 0) - (a.updatedAt || a.created || 0); });
      var FILTERS = [['all', 'All'], ['waiting', 'Waiting for me'], ['returned', 'Returned']];
      var shown = list.filter(function (x) {
        var it = itemOf(x), gone = !!it && it.status === 'returned';
        if (filter === 'returned') return gone;
        if (filter !== 'waiting') return true;
        if (gone) return false;
        if (x.status === 'pending') return x.kind === 'claim' && x.toId === u.id;
        if (x.status !== 'accepted' || !x.messages || !x.messages.length) return false;
        var by = x.messages[x.messages.length - 1].by;
        return by !== u.id && by !== 'system';
      });
      root.innerHTML = list.length
        ? '<h2>Messages</h2><div class="chips">' + FILTERS.map(function (f) {
            return '<button type="button" class="chip' + (filter === f[0] ? ' on' : '') + '" data-inbox-filter="' + f[0] + '" aria-pressed="' + (filter === f[0]) + '">' + f[1] + '</button>';
          }).join('') + '</div>' +
          (shown.length
            ? '<div class="thread-list">' + shown.map(function (x) { return threadRow(x, u); }).join('') + '</div>'
            : '<p class="muted">Nothing here right now.</p>')
        : '<div class="empty"><h3>No messages yet</h3><p>When someone claims your found item, or you answer a lost item, the chat shows up here.</p>' +
          '<button type="button" class="btn primary" data-view="board">Browse the board</button></div>';
      return;
    }
    var item = itemOf(t);
    // Older accepted threads (made before codes existed) get one the first time they are opened.
    if (t.status === 'accepted' && !t.code && item && item.status !== 'returned') {
      t.code = newCode();
      Store.threads.update(t.id, { code: t.code });
      return;
    }
    var footKey = [t.status, item ? item.status : 'x', u.id, t.code ? 1 : 0, t.returned ? 1 : 0, item && item.thanks ? 1 : 0].join('|');
    var body = bodyHtml(t, u), count = (t.messages || []).length;
    var existing = root.getAttribute('data-tid') === t.id ? $('#thread-body', root) : null;
    if (existing) {
      existing.innerHTML = body;
      var foot = $('#thread-foot', root);
      if (foot.dataset.key !== footKey) { foot.innerHTML = footHtml(t, u); foot.dataset.key = footKey; }
    } else {
      root.setAttribute('data-tid', t.id);
      root.innerHTML = '<div class="thread stack"><div><button type="button" class="link" data-inbox-back>Back to messages</button></div>' +
        '<div id="thread-body" class="stack">' + body + '</div>' +
        '<div id="thread-foot" class="stack" data-key="' + esc(footKey) + '">' + footHtml(t, u) + '</div></div>';
    }
    if (count !== lastCount || !existing) { var b = $('#bubbles', root); if (b) b.scrollTop = b.scrollHeight; }
    lastCount = count;
    markSeen();
  }

  function openThread(id) { openId = id; lastCount = -1; var r = $('#inbox-root'); if (r) r.removeAttribute('data-tid'); renderInbox(); }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el;
    if ((el = e.target.closest('[data-claim]'))) { startClaim(el.dataset.claim); return; }
    if ((el = e.target.closest('[data-foundit]'))) { startFoundIt(el.dataset.foundit); return; }
    if ((el = e.target.closest('[data-goto-thread]'))) { openThread(el.dataset.gotoThread); return; }
    if ((el = e.target.closest('[data-open-thread]'))) { openThread(el.dataset.openThread); return; }
    if (e.target.closest('[data-inbox-back]')) { openId = null; renderInbox(); return; }
    if (e.target.closest('[data-askwho]')) { ask(); return; }
    if ((el = e.target.closest('[data-inbox-filter]'))) { filter = el.dataset.inboxFilter; renderInbox(); return; }
    var u = me(), t;
    if ((el = e.target.closest('[data-report]')) && u) {
      t = Store.threads.get(el.dataset.report);
      if (!t || t.reported || (t.fromId !== u.id && t.toId !== u.id)) return;
      touch(t, { reported: true, reportedBy: u.id, messages: (t.messages || []).concat([{ by: 'system', text: 'This chat was reported to the lost property desk.', at: Date.now() }]) });
      UI.toast('Reported to the lost property desk.');
      return;
    }
    if ((el = e.target.closest('[data-accept]')) && u) {
      t = Store.threads.get(el.dataset.accept); if (!t) return;
      var ai = itemOf(t);
      if (t.status !== 'pending' || (ai && ai.status === 'returned')) return;
      var msgs = (t.messages || []).concat([{ by: 'system', text: 'Claim accepted. Arrange the hand-back here.', at: Date.now() }]);
      touch(t, { status: 'accepted', code: t.code || newCode(), messages: msgs });
      return;
    }
    if ((el = e.target.closest('[data-decline]')) && u) {
      t = Store.threads.get(el.dataset.decline); if (t) touch(t, { status: 'declined' });
      return;
    }
    if ((el = e.target.closest('[data-returned]')) && u) {
      t = Store.threads.get(el.dataset.returned); if (!t) return;
      var item = itemOf(t);
      if (!item || item.ownerId !== u.id) return;
      Store.items.update(item.id, { status: 'returned', returnedAt: Date.now(), returnedTo: ownerOf(t) });
      touch(t, { returned: true, messages: (t.messages || []).concat([{ by: 'system', text: 'Marked as returned.', at: Date.now() }]) });
      closeOthers(item.id, t.id);
      UI.toast('Marked as returned.');
      return;
    }
    if ((el = e.target.closest('[data-quick]'))) {
      var box = $('#msg-input');
      if (box) { box.value = QUICK[+el.dataset.quick] || ''; box.focus(); }
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.matches('[data-claim-form]')) { e.preventDefault(); sendClaim(f); return; }
    if (f.matches('[data-foundit-form]')) { e.preventDefault(); sendFoundIt(f); return; }
    if (f.id === 'code-form') {
      e.preventDefault();
      var cu = me(), ct = openId && Store.threads.get(openId), cerr = $('#code-error'), cin = $('#code-input');
      if (!cu || !ct || !cin) return;
      var citem = itemOf(ct), cown = ownerOf(ct);
      if (!citem || citem.status === 'returned' || ct.status !== 'accepted' || cu.id === cown || (cu.id !== ct.fromId && cu.id !== ct.toId)) return;
      var typed = cin.value.replace(/\D/g, '');
      if (!typed) { cerr.textContent = 'Type the 4 digit code first.'; cerr.hidden = false; return; }
      if (!ct.code || typed !== ct.code) { cerr.textContent = 'That code does not match. Ask the owner to read it again.'; cerr.hidden = false; return; }
      Store.items.update(citem.id, { status: 'returned', returnedAt: Date.now(), returnedTo: cown });
      touch(ct, { returned: true, messages: (ct.messages || []).concat([{ by: 'system', text: 'Hand-back confirmed with the code.', at: Date.now() }]) });
      closeOthers(citem.id, ct.id);
      UI.toast('Hand-back confirmed. Marked as returned.');
      return;
    }
    if (f.id === 'thanks-form') {
      e.preventDefault();
      var tu = me(), tt = openId && Store.threads.get(openId), terr = $('#thanks-error'), tin = $('#thanks-input');
      if (!tu || !tt || !tin) return;
      var titem = itemOf(tt);
      if (!titem || titem.status !== 'returned' || titem.thanks || ownerOf(tt) !== tu.id) return;
      var note = tin.value.trim().slice(0, 80);
      if (!note) { terr.textContent = 'Write a short note first.'; terr.hidden = false; return; }
      if (hasContact(note)) { terr.textContent = 'Keep contact details out of the note.'; terr.hidden = false; return; }
      Store.items.update(titem.id, { thanks: note, thanksBy: tu.id });
      touch(tt, { messages: (tt.messages || []).concat([{ by: 'system', text: first(tu.id) + ' left a thank-you: ' + note, at: Date.now() }]) });
      UI.toast('Thank-you sent.');
      return;
    }
    if (f.id === 'composer') {
      e.preventDefault();
      var inp = $('#msg-input'), u = me(), t = openId && Store.threads.get(openId), warn = $('#msg-warn');
      if (!inp || !u || !t) return;
      var text = inp.value.trim(); if (!text) return;
      if (hasContact(text) || splitNumber(t, u.id, text)) { warn.hidden = false; return; }
      warn.hidden = true; inp.value = '';
      t = Store.threads.get(t.id); if (!t) return;
      touch(t, { messages: (t.messages || []).concat([{ by: u.id, text: text, at: Date.now() }]) });
      var again = $('#msg-input'); if (again) again.focus();
    }
  });

  document.addEventListener('viewchange', function (e) { if (e.detail === 'inbox') renderInbox(); else updateBadge(); });
  Store.subscribe(renderInbox);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderInbox); else renderInbox();

  window.Claims = { actionsFor: actionsFor, unreadCount: unreadCount, renderInbox: renderInbox, looksLikeContact: looksLikeContact };
})();
