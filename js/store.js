/* store.js: shared data + helpers. FROZEN. See CONTRACT.md. Loaded first. */
(function () {
  var KEY = 'lostfound-v1';
  var ME_KEY = 'lostfound-me';           // sessionStorage: each browser tab can be a different person
  var listeners = [];
  var state = load();

  window.CATEGORIES = ['Bottle', 'ID card', 'Stationery', 'Electronics', 'Keys', 'Clothing', 'Bag', 'Book', 'Sports', 'Other'];
  window.PLACES = ['Classroom', 'Library', 'Canteen', 'Playground', 'Bus', 'Lab', 'Corridor', 'Gate', 'Park', 'Other'];

  function blank() { return { items: [], threads: [], users: [], seeded: false }; }
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) return Object.assign(blank(), JSON.parse(raw)); } catch (e) {}
    return blank();
  }
  function emit() { listeners.forEach(function (fn) { try { fn(state); } catch (e) { console.error(e); } }); }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { if (window.UI) UI.toast('Storage is full. Remove a photo and try again.'); }
    emit();
  }
  // Another tab changed the data: reload and re-render, so two tabs act as two people live.
  window.addEventListener('storage', function (e) { if (e.key === KEY) { state = load(); emit(); } });


  /* ---------- optional shared database (Supabase REST). Off when CLOUD.url is empty. ----------
     One table, one row per record: lf_records(id, kind, data jsonb, updated_at). See README. */
  var C = window.CLOUD || {};
  var cloudOn = !!(C.url && C.key);
  var since = '1970-01-01T00:00:00Z';
  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ apikey: C.key, Authorization: 'Bearer ' + C.key, 'Content-Type': 'application/json' }, opts.headers || {});
    return fetch(C.url.replace(/\/$/, '') + '/rest/v1/' + path, opts);
  }
  function push(kind, obj, keepExisting) {
    if (!cloudOn) return;
    api('lf_records?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'return=minimal,resolution=' + (keepExisting ? 'ignore-duplicates' : 'merge-duplicates') },
      body: JSON.stringify({ id: obj.id, kind: kind, data: obj })
    }).catch(function () { Store.online = false; });
  }
  function pull() {
    if (!cloudOn) return Promise.resolve();
    return api('lf_records?select=id,kind,data,updated_at&updated_at=gt.' + encodeURIComponent(since) + '&order=updated_at.asc')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (rows) {
        Store.online = true;
        if (!rows.length) return;
        rows.forEach(function (row) {
          since = row.updated_at;
          var list = state[row.kind]; if (!list) return;
          var i = list.findIndex(function (x) { return x.id === row.id; });
          if (row.data && row.data._deleted) { if (i >= 0) list.splice(i, 1); }
          else if (i >= 0) {
            var local = list[i];
            // Threads: never lose a chat message when two people write inside one poll.
            if (row.kind === 'threads' && local.messages && row.data.messages) {
              var seen = {}; var merged = [];
              row.data.messages.concat(local.messages).forEach(function (m) {
                var k = m.by + '|' + m.at + '|' + m.text; if (!seen[k]) { seen[k] = 1; merged.push(m); }
              });
              merged.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
              var grew = merged.length > row.data.messages.length;
              row.data.messages = merged;
              list[i] = row.data;
              if (grew) push('threads', row.data);
            } else list[i] = row.data;
          } else list.push(row.data);
        });
        ['items', 'threads', 'users'].forEach(function (k) { state[k].sort(function (a, b) { return (b.created || 0) - (a.created || 0); }); });
        try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
        emit();
      })
      .catch(function () { Store.online = false; });
  }

  function coll(name) {
    return {
      all: function () { return state[name]; },
      get: function (id) { return state[name].find(function (x) { return x.id === id; }); },
      add: function (obj) { obj.id = obj.id || uid(); obj.created = obj.created || Date.now(); state[name].unshift(obj); save(); push(name, obj, !!obj.sample || /^u-/.test(obj.id)); return obj; },
      update: function (id, patch) { var o = this.get(id); if (o) { Object.assign(o, patch); save(); push(name, o); } return o; },
      remove: function (id) { state[name] = state[name].filter(function (x) { return x.id !== id; }); save(); push(name, { id: id, _deleted: true }); }
    };
  }

  window.Store = {
    state: function () { return state; },
    items: coll('items'),
    threads: coll('threads'),
    users: coll('users'),
    set: function (patch) { Object.assign(state, patch); save(); },
    reset: function () { state = blank(); save(); },
    subscribe: function (fn) { listeners.push(fn); },
    /* Current person in THIS tab. null until chosen. */
    me: function () { var id = sessionStorage.getItem(ME_KEY); return id ? this.users.get(id) || null : null; },
    setMe: function (id) { sessionStorage.setItem(ME_KEY, id); emit(); },
    userName: function (id) { var u = this.users.get(id); return u ? u.name : 'Someone'; },
    shared: cloudOn, online: false
  };
  if (cloudOn) { pull(); setInterval(pull, 2000); document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(); }); }

  window.$ = function (s, root) { return (root || document).querySelector(s); };
  window.$$ = function (s, root) { return Array.from((root || document).querySelectorAll(s)); };
  window.esc = function (t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  window.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  window.today = function (offsetDays) {
    var d = new Date(); d.setDate(d.getDate() + (offsetDays || 0)); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };
  window.daysBetween = function (a, b) { return Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 86400000); };
  window.niceDate = function (iso) {
    if (!iso) return '';
    var n = daysBetween(iso, today());
    if (n === 0) return 'Today'; if (n === 1) return 'Yesterday'; if (n > 1 && n < 7) return n + ' days ago';
    return new Date(iso + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  };

  var toastTimer;
  window.UI = {
    toast: function (text) {
      var el = $('#toast'); if (!el) return; var d = $('#dialog'); var home = d && d.open ? d : document.body; if (el.parentNode !== home) home.appendChild(el); el.textContent = text; el.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
    },
    /* Opens the one shared <dialog id="dialog"> with any HTML. Close with UI.closeDialog(). */
    dialog: function (html) { var d = $('#dialog'); $('#dialog-body').innerHTML = html; if (!d.open) d.showModal(); },
    closeDialog: function () { var d = $('#dialog'); if (d.open) d.close(); },
    show: function (name) {
      $$('.view').forEach(function (v) { v.hidden = v.id !== 'view-' + name; });
      $$('.tab').forEach(function (t) {
        if (t.dataset.view === name) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
      });
      window.scrollTo(0, 0);
      document.dispatchEvent(new CustomEvent('viewchange', { detail: name }));
    }
  };

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-view]');
    if (t) { e.preventDefault(); UI.closeDialog(); UI.show(t.dataset.view); }
    if (e.target.closest('[data-close]')) UI.closeDialog();
  });
})();
