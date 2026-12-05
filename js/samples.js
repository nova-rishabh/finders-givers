(function () {
  'use strict';
  var KEY = 'lostfound-hide-samples';
  function read() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function write(on) { try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) {} }
  function apply(on) { document.body.classList.toggle('hide-samples', on); }

  function init() {
    var on = read();
    apply(on);
    var foot = document.querySelector('footer.foot');
    if (!foot || document.getElementById('sample-switch')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'sample-switch';
    btn.className = 'sample-switch';
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
    btn.innerHTML = '<span class="sample-switch-track" aria-hidden="true"><span class="sample-switch-knob"></span></span><span class="sample-switch-label">Hide sample listings</span>';
    btn.addEventListener('click', function () {
      var next = btn.getAttribute('aria-checked') !== 'true';
      write(next);
      apply(next);
      btn.setAttribute('aria-checked', next ? 'true' : 'false');
      if (window.UI && UI.toast) UI.toast(next ? 'Sample listings hidden on this device.' : 'Sample listings shown.');
    });
    var note = document.getElementById('sample-note');
    if (note && note.parentNode === foot) note.insertAdjacentElement('afterend', btn);
    else foot.insertBefore(btn, foot.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
