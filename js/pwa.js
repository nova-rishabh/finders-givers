/* pwa.js: install support, offline notice, title badge, optional alerts. Loaded last. */
(function () {
  var hasNotify = 'Notification' in window;

  /* ---------- service worker ---------- */
  function registerSW() {
    try {
      if (!('serviceWorker' in navigator)) return;
      var h = location.hostname;
      var local = h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
      if (location.protocol !== 'https:' && !local) return;
      navigator.serviceWorker.register('./sw.js').then(function () {
        // Keep a copy of the start page so a first offline visit still opens.
        if (window.caches && navigator.onLine) fetch('./index.html').catch(function () {});
      }).catch(function () {});
    } catch (e) {}
  }
  if (document.readyState === 'complete') registerSW();
  else window.addEventListener('load', registerSW);

  /* ---------- offline indicator ---------- */
  var toldOffline = false;
  function toast(text) { try { if (window.UI) UI.toast(text); } catch (e) {} }
  function offline() {
    if (toldOffline) return;
    toldOffline = true;
    toast('You are offline. Posts are saved on this device.');
  }
  function online() {
    if (!toldOffline) return;
    toldOffline = false;
    toast('Back online.');
  }
  window.addEventListener('offline', offline);
  window.addEventListener('online', online);
  if (navigator.onLine === false) offline();

  /* ---------- title badge + notifications ---------- */
  function unread() {
    try { return (window.Claims && Claims.unreadCount && Claims.unreadCount()) || 0; } catch (e) { return 0; }
  }
  var lastUnread = unread();
  function refresh() {
    var n = unread();
    var base = document.title.replace(/^\(\d+\)\s/, '');
    var next = n > 0 ? '(' + n + ') ' + base : base;
    if (document.title !== next) document.title = next;
    if (n > lastUnread && document.hidden && hasNotify && Notification.permission === 'granted') {
      try { new Notification('New message on Finders Givers', { tag: 'finders-givers-unread', icon: 'icons/icon.svg' }); } catch (e) {}
    }
    lastUnread = n;
  }
  try { if (window.Store && Store.subscribe) Store.subscribe(refresh); } catch (e) {}
  document.addEventListener('visibilitychange', refresh);
  refresh();

  /* ---------- alerts permission ---------- */
  var alertBtn = null;
  function removeBtn() { if (alertBtn && alertBtn.parentNode) alertBtn.parentNode.removeChild(alertBtn); alertBtn = null; }
  function askNotify() {
    if (!hasNotify) return Promise.resolve('unsupported');
    return new Promise(function (resolve) {
      var settled = false;
      function done(p) {
        if (settled) return; settled = true;
        p = p || Notification.permission;
        if (p !== 'default') removeBtn();
        if (p === 'granted') toast('Alerts are on.');
        else if (p === 'denied') toast('Alerts are off.');
        resolve(p);
      }
      try {
        var r = Notification.requestPermission(done);
        if (r && r.then) r.then(done, function () { done(); });
      } catch (e) { done(); }
    });
  }
  function addBtn() {
    if (!hasNotify || Notification.permission !== 'default' || alertBtn) return;
    var foot = document.querySelector('.foot');
    if (!foot) return;
    alertBtn = document.createElement('button');
    alertBtn.type = 'button';
    alertBtn.className = 'link';
    alertBtn.textContent = 'Turn on alerts';
    alertBtn.addEventListener('click', function () { askNotify(); });
    foot.appendChild(alertBtn);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addBtn); else addBtn();

  window.PWA = { askNotify: askNotify };
})();
