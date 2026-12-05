/* home.js: home page for people not signed in, the sign-in screen and sign out. Classes start with hm-. */
(function () {
  if (!window.Store) return;
  var ME = 'lostfound-me', GUEST = 'lostfound-guest';
  var el, mode = 'home';

  function signedIn() { return !!Store.me(); }
  function counts() {
    var all = Store.items.all().filter(function (i) { return !i.hidden && (i.flags || []).length < 2; });
    return {
      lost: all.filter(function (i) { return i.status === 'active' && i.type === 'lost'; }).length,
      found: all.filter(function (i) { return i.status === 'active' && i.type === 'found'; }).length,
      returned: all.filter(function (i) { return i.status === 'returned'; }).length
    };
  }
  function previews() {
    return Store.items.all().filter(function (i) { return i.status === 'active' && i.photo && !i.hidden; }).slice(0, 3).map(function (i) {
      return '<figure class="hm-tag ' + i.type + '"><img src="' + esc(i.photo) + '" alt="">' +
        '<figcaption><span class="hm-kind">' + (i.type === 'lost' ? 'Lost' : 'Found') + '</span><b>' + esc(i.name) + '</b><span>' + esc(i.place) + ', ' + esc(niceDate(i.date)) + '</span></figcaption></figure>';
    }).join('');
  }

  function homeHtml() {
    var c = counts();
    return '<div class="hm-wrap">' +
      '<header class="hm-bar"><span class="hm-brand">' + $('.brand-mark').outerHTML + 'Finders Givers</span>' +
      '<button type="button" class="btn small primary" data-hm="signin">Sign in</button></header>' +
      '<section class="hm-hero"><div class="hm-copy">' +
        '<p class="hm-eyebrow">The school lost and found, online</p>' +
        '<h1>Lost it at school? Someone may have already found it.</h1>' +
        '<p class="hm-lede">Post what you lost or found, see possible matches, and get it back through a private chat. No phone numbers on show, and a claim needs proof.</p>' +
        '<div class="hm-cta"><button type="button" class="btn primary" data-hm="signin">Sign in to post or claim</button>' +
        '<button type="button" class="btn" data-hm="guest">Look around first</button></div>' +
        '<dl class="hm-stats"><div><dt>Lost now</dt><dd>' + c.lost + '</dd></div><div><dt>Found now</dt><dd>' + c.found + '</dd></div><div><dt>Handed back</dt><dd>' + c.returned + '</dd></div></dl>' +
      '</div><div class="hm-tags" aria-hidden="true">' + previews() + '</div></section>' +
      '<section class="hm-steps" aria-label="How it works"><ol>' +
        '<li><b>Post it</b><span>Name, category, where and when. Add a photo if you have one.</span></li>' +
        '<li><b>Prove it</b><span>The finder sets a question only the real owner can answer, like "What sticker is on the lid?"</span></li>' +
        '<li><b>Hand it back</b><span>Chat in the app, meet at school, and confirm with a 4-digit code. It leaves the board.</span></li>' +
      '</ol></section>' +
      '<section class="hm-promise"><h2>Safe for students</h2><ul>' +
        '<li>No phone number or email field anywhere, and the chat blocks them.</li>' +
        '<li>Only the finder sees a claimer\'s answer.</li>' +
        '<li>Anyone can report a listing or a chat to the lost property desk.</li>' +
      '</ul></section>' +
      '<footer class="hm-foot"><button type="button" class="hm-link" data-hm="desk">Lost property desk (staff)</button>' +
        '<a class="hm-link" href="tests.html">Tests</a>' +
        '<a class="hm-link" href="https://github.com/nova-rishabh/finders-givers" target="_blank" rel="noopener">Source code</a>' +
        '<p class="hm-made">Made for NYPO 2026, Junior Track.</p></footer></div>';
  }

  function signinHtml() {
    var people = Store.users.all().filter(function (u) { return /^u-/.test(u.id) && u.id !== 'u-desk'; });
    var others = Store.users.all().filter(function (u) { return !/^u-/.test(u.id); }).slice(0, 6);
    function opt(u) {
      return '<button type="button" class="hm-person" data-hm-who="' + esc(u.id) + '"><span class="hm-av" aria-hidden="true">' + esc((u.name || '?').charAt(0)) + '</span>' +
        '<span><b>' + esc(u.name) + '</b>' + (u.group ? '<small>' + esc(u.group) + '</small>' : '') + '</span></button>';
    }
    return '<div class="hm-wrap hm-narrow">' +
      '<header class="hm-bar"><button type="button" class="hm-link" data-hm="home">Back</button></header>' +
      '<section class="hm-card"><h1>Sign in</h1>' +
      '<p class="hm-lede">Pick a demo student to try it straight away, or make your own profile. Open a second tab as someone else to play both sides.</p>' +
      '<h2>Demo students</h2><div class="hm-people">' + people.map(opt).join('') + '</div>' +
      (others.length ? '<h2>Recent on this board</h2><div class="hm-people">' + others.map(opt).join('') + '</div>' : '') +
      '<h2>New here?</h2><form id="hm-form" class="hm-form" novalidate>' +
        '<div class="field"><label for="hm-name">Your first name</label><input id="hm-name" maxlength="30" autocomplete="given-name" required></div>' +
        '<div class="field"><label for="hm-group">Class or group</label><input id="hm-group" maxlength="30" placeholder="Class 9B" autocomplete="off"></div>' +
        '<div class="error" id="hm-err" role="alert"></div>' +
        '<button class="btn primary" type="submit">Make my profile</button>' +
        '<p class="hm-note">Your name is shown to people you chat with. Never add a phone number or email.</p></form>' +
      '</section></div>';
  }

  function show(m) {
    mode = m || mode;
    if (!el) { el = document.createElement('div'); el.id = 'home'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Welcome'); document.body.appendChild(el); }
    var html = mode === 'signin' ? signinHtml() : homeHtml();
    var same = html === el._html && !el.hidden; el._html = html;
    if (same) return;
    el.innerHTML = html;
    el.hidden = false; document.body.classList.add('hm-open'); el.scrollTop = 0;
    var f = mode === 'signin' ? el.querySelector('h1') : null; if (f) { f.tabIndex = -1; f.focus(); }
  }
  function hide() { if (el) el.hidden = true; document.body.classList.remove('hm-open'); }
  function enter(view) { hide(); if (window.App) App.render(); UI.show(view || 'board'); }

  function signOut() {
    sessionStorage.removeItem(ME); sessionStorage.removeItem(GUEST); sessionStorage.removeItem('lostfound-desk-ok');
    if (window.App) App.render();
    show('home'); UI.toast('Signed out.');
  }

  function addOutButton() {
    var chip = $('#me-chip'); if (!chip || $('#hm-out')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'hm-out'; b.className = 'hm-out'; b.textContent = 'Sign out';
    chip.parentNode.insertBefore(b, chip.nextSibling);
  }
  function syncOut() { var b = $('#hm-out'); if (b) b.hidden = !signedIn(); }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-hm]');
    if (t) {
      var a = t.getAttribute('data-hm');
      if (a === 'signin') show('signin');
      else if (a === 'home') show('home');
      else if (a === 'guest') { sessionStorage.setItem(GUEST, '1'); enter('board'); }
      else if (a === 'desk') { sessionStorage.setItem(GUEST, '1'); enter('desk'); }
      return;
    }
    var w = e.target.closest('[data-hm-who]');
    if (w) { Store.setMe(w.getAttribute('data-hm-who')); enter('board'); UI.toast('Signed in as ' + Store.userName(w.getAttribute('data-hm-who')) + '.'); return; }
    if (e.target.closest('#hm-out, [data-hm-out]')) { UI.closeDialog(); signOut(); }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'hm-form') return;
    e.preventDefault();
    var name = $('#hm-name').value.trim(), group = $('#hm-group').value.trim(), err = $('#hm-err');
    var bad = window.Claims && Claims.looksLikeContact;
    if (name.length < 2) { err.textContent = 'Type your first name.'; $('#hm-name').focus(); return; }
    if (bad && (bad(name) || bad(group))) { err.textContent = 'Leave out phone numbers and emails.'; return; }
    var same = Store.users.all().filter(function (u) { return u.name.toLowerCase() === name.toLowerCase() && (u.group || '').toLowerCase() === group.toLowerCase(); })[0];
    var u = same || Store.users.add({ name: name, group: group });
    Store.setMe(u.id); enter('board'); UI.toast('Welcome, ' + u.name + '.');
  });

  Store.subscribe(function () {
    syncOut();
    if (el && !el.hidden && mode === 'home' && !el.contains(document.activeElement)) show('home');
  });
  function boot() {
    addOutButton(); syncOut();
    var deep = /^#item=/.test(location.hash) || /^#(desk|tests)/.test(location.hash);
    if (!signedIn() && !sessionStorage.getItem(GUEST) && !deep) show('home');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.Home = { show: show, hide: hide, signOut: signOut };
})();
