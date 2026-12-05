/* Finders Givers: how a hand-back works. Read-only walkthrough, never touches Store. */
(function () {
  'use strict';

  var root = document.getElementById('demo-root');
  if (!root) return;

  var step = 0;

  function tag(extra) {
    return '<div class="tag-card found" aria-hidden="true">' +
      '<span class="pill found">Found</span>' +
      '<span class="tag-photo none">B</span>' +
      '<span class="tag-name">Blue bottle</span>' +
      '<span class="tag-meta">Canteen, today</span>' + (extra || '') +
      '</div>';
  }

  var STEPS = [
    {
      h: 'Mateo posts what he found',
      p: 'He found a blue bottle. He adds a question only the owner could answer.',
      mock: tag() +
        '<div class="proof-box"><p class="small muted">Question from the finder</p>' +
        '<p><strong>What sticker is on the lid?</strong></p></div>'
    },
    {
      h: 'Aanya says it is hers',
      p: 'She taps This is mine and answers the question.',
      mock: '<div class="proof-box"><p class="small muted">What sticker is on the lid?</p>' +
        '<p><strong>A yellow star</strong></p></div>' +
        '<div class="row"><button type="button" class="btn found small" disabled tabindex="-1">Send answer</button></div>'
    },
    {
      h: 'Mateo checks the answer',
      p: 'The answer matches the sticker, so he accepts. Anyone guessing would have been declined.',
      mock: '<div class="claim-card"><p class="small muted">Your question</p>' +
        '<p><strong>What sticker is on the lid?</strong></p>' +
        '<p class="small muted">Aanya answered</p><p><strong>A yellow star</strong></p>' +
        '<div class="row"><button type="button" class="btn found" disabled tabindex="-1">Accept, it is theirs</button>' +
        '<button type="button" class="btn" disabled tabindex="-1">Not a match</button></div></div>'
    },
    {
      h: 'They meet through the chat',
      p: 'They agree on the canteen inside the app. No phone numbers are shared.',
      mock: '<div class="bubbles">' +
        '<div class="bubble system">Claim accepted. Arrange the hand-back here.</div>' +
        '<div class="bubble">Canteen at lunch?</div>' +
        '<div class="bubble me">Yes, see you there.</div>' +
        '<div class="bubble me dm-struck">call me 98765...</div>' +
        '<div class="bubble system">Keep contact details out. Chat here instead.</div>' +
        '</div>'
    },
    {
      h: 'The code closes it',
      p: 'Aanya gives Mateo her 4-digit hand-back code. He enters it and the item is marked returned.',
      mock: '<div class="proof-box"><p>Hand-back code: <strong>4821</strong></p></div>' +
        tag('<span class="stamp">Returned</span>')
    }
  ];

  function stepHtml() {
    var s = STEPS[step], last = step === STEPS.length - 1;
    return '<div class="dm-step">' +
      '<p class="small muted dm-count" aria-live="polite">' + (step + 1) + ' of ' + STEPS.length + '</p>' +
      '<h2 id="dm-title">' + s.h + '</h2>' +
      '<p>' + s.p + '</p>' +
      '<div class="dm-mock" aria-hidden="true" inert>' + s.mock + '</div>' +
      '<div class="row between dm-nav">' +
      '<button type="button" class="btn" data-demo="back"' + (step === 0 ? ' disabled' : '') + '>Back</button>' +
      (last
        ? '<button type="button" class="btn primary" data-demo="try">Try it yourself</button>'
        : '<button type="button" class="btn primary" data-demo="next">Next</button>') +
      '</div>' +
      '<div class="row end"><button type="button" class="link" data-demo="close">Close</button></div>' +
      '</div>';
  }

  function isOpen() { return !!document.querySelector('.dm-wrap'); }

  function render(animate) {
    var wrap = document.querySelector('.dm-wrap');
    if (!wrap) return;
    wrap.innerHTML = stepHtml();
    if (animate) {
      var el = wrap.firstChild;
      el.classList.add('dm-in');
    }
    var h = wrap.querySelector('h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  function open() {
    step = 0;
    UI.dialog('<div class="dm-wrap" role="group" aria-labelledby="dm-title"></div>');
    render(false);
  }

  function go(n) {
    if (n < 0 || n >= STEPS.length || n === step) return;
    step = n;
    render(true);
  }

  root.innerHTML =
    '<div class="dm-strip">' +
    '<p class="dm-pitch">Anyone can say a lost thing is theirs. Here, the finder asks a question only the real owner can answer.</p>' +
    '<button type="button" class="btn primary" data-demo="open">See how a hand-back works</button>' +
    '</div>';

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-demo]');
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-demo');
    if (a === 'open') open();
    else if (a === 'next') go(step + 1);
    else if (a === 'back') go(step - 1);
    else if (a === 'close') UI.closeDialog();
    else if (a === 'try') { UI.closeDialog(); UI.show('post'); }
  });

  document.addEventListener('keydown', function (e) {
    if (!isOpen()) return;
    var t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(step + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(step - 1); }
  });
})();
