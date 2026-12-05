/* samplechats.js: three sample chats so the Messages tab is not empty. Never overwrites (sample:true). */
(function () {
  if (!window.Store) return;

  function build() {
    var now = Date.now(), MIN = 60000, HR = 3600000;
    function seen(map) { return map; }
    return [
      {
        id: 's-t-bottle', sample: true, itemId: 's-bottle-found', fromId: 'u-aanya', toId: 'u-mateo', kind: 'claim',
        proofAnswer: 'A yellow star', tries: 1, status: 'accepted', code: '4821',
        messages: [
          { by: 'system', text: 'Claim accepted. Arrange the hand-back here.', at: now - 5 * HR },
          { by: 'u-mateo', text: 'Hi Aanya, the yellow star matches. It is safe with me.', at: now - 5 * HR + 2 * MIN },
          { by: 'u-aanya', text: 'Thank you so much! Can we meet at the canteen at lunch?', at: now - 4 * HR },
          { by: 'u-mateo', text: 'Sure, I will be near the juice counter around 1.', at: now - 3 * HR },
          { by: 'u-aanya', text: 'Perfect, see you there!', at: now - 25 * MIN }
        ],
        seenBy: { 'u-aanya': now - 25 * MIN, 'u-mateo': now - 3 * HR },
        updatedAt: now - 25 * MIN, updatedBy: 'u-aanya', created: now - 5 * HR - 10 * MIN
      },
      {
        id: 's-t-calc', sample: true, itemId: 's-calc-found', fromId: 'u-kofi', toId: 'u-yuki', kind: 'claim',
        proofAnswer: 'My initials K.A. on the back', tries: 1, status: 'pending', messages: [],
        seenBy: { 'u-kofi': now - 40 * MIN }, updatedAt: now - 40 * MIN, updatedBy: 'u-kofi', created: now - 40 * MIN
      },
      {
        id: 's-t-hoodie', sample: true, itemId: 's-hoodie-lost', fromId: 'u-kofi', toId: 'u-mateo', kind: 'found-it',
        proofAnswer: '', tries: 1, status: 'accepted', code: '7305',
        messages: [
          { by: 'u-kofi', text: 'Hey Mateo, I think I found your green hoodie. It was on the bench by the library.', at: now - 2 * HR },
          { by: 'u-kofi', text: 'I can hand it over at the main gate after school if that works.', at: now - 2 * HR + MIN }
        ],
        seenBy: { 'u-kofi': now - 2 * HR }, updatedAt: now - 2 * HR + MIN, updatedBy: 'u-kofi', created: now - 2 * HR
      }
    ];
  }

  setTimeout(function () {
    try {
      build().forEach(function (t) { if (!Store.threads.get(t.id)) Store.threads.add(t); });
    } catch (e) { /* sample data is optional */ }
  }, 3000);
})();
