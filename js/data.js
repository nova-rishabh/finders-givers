/* data.js: sample people and listings, added once. Does not choose who "you" are. */
(function () {
  if (!window.Store || Store.state().seeded) return;

  var users = [
    { id: 'u-aanya', name: 'Aanya', group: 'Class 9B' },
    { id: 'u-mateo', name: 'Mateo', group: 'Class 8A' },
    { id: 'u-kofi', name: 'Kofi', group: 'Class 10C' },
    { id: 'u-yuki', name: 'Yuki', group: 'Class 7B' }
  ];
  users.forEach(function (u) { Store.users.add(u); });

  // Sample photos (AI-generated, see README) and their main colour.
  var PHOTOS = {
    's-bottle-lost': ['bottle-lost', 'blue'], 's-bottle-found': ['bottle-found', 'blue'],
    's-calc-lost': ['calc-lost', 'black'], 's-calc-found': ['calc-found', 'black'],
    's-hoodie-lost': ['hoodie', 'green'], 's-keys-found': ['keys', 'red'],
    's-pouch-found': ['pouch', 'black'], 's-book-lost': ['book', 'blue'],
    's-specs-found': ['specs', 'brown'], 's-card-returned': ['card', 'white']
  };
  function item(o) {
    o.id = o.id || uid();
    var pic = PHOTOS[o.id];
    o.photo = pic ? 'img/' + pic[0] + '.jpg' : '';
    if (pic) o.colour = pic[1];
    o.placeNote = o.placeNote || '';
    o.status = o.status || 'active';
    o.sample = true;
    o.proofQ = o.proofQ || '';
    Store.items.add(o);
  }

  item({ id: 's-bottle-lost', type: 'lost', name: 'Blue steel water bottle', category: 'Bottle', place: 'Canteen',
    placeNote: 'Near the water cooler', date: today(-3), ownerId: 'u-aanya',
    desc: 'Dark blue steel bottle with a white lid. I put it down while queueing for lunch.' });
  item({ id: 's-bottle-found', type: 'found', name: 'Blue bottle with dents', category: 'Bottle', place: 'Canteen',
    placeNote: 'On a table by the window', date: today(-2), ownerId: 'u-mateo',
    desc: 'Blue metal water bottle, a few dents on the side. Handed to the canteen desk.',
    proofQ: 'What sticker is on the lid?' });
  item({ id: 's-calc-lost', type: 'lost', name: 'Scientific calculator', category: 'Electronics', place: 'Classroom',
    placeNote: 'Room 12', date: today(-4), ownerId: 'u-kofi',
    desc: 'Black scientific calculator with my initials on the back. Needed for the maths test.' });
  item({ id: 's-calc-found', type: 'found', name: 'Casio calculator', category: 'Electronics', place: 'Lab',
    placeNote: 'Under a stool', date: today(-3), ownerId: 'u-yuki',
    desc: 'Black Casio scientific calculator with a small scratch on the cover.',
    proofQ: 'What is written on the back of it?' });
  item({ id: 's-hoodie-lost', type: 'lost', name: 'Green hoodie', category: 'Clothing', place: 'Playground',
    placeNote: 'Near the football goal', date: today(-5), ownerId: 'u-mateo',
    desc: 'Dark green zip hoodie, size M, name tag inside the collar.' });
  item({ id: 's-keys-found', type: 'found', name: 'Keys with a red tag', category: 'Keys', place: 'Corridor',
    placeNote: 'Outside the science block', date: today(-1), ownerId: 'u-aanya',
    desc: 'Three keys on a ring with a red cloth tag.',
    proofQ: 'How many keys are on the ring, and what colour is the tag?' });
  item({ id: 's-pouch-found', type: 'found', name: 'Black pencil case', category: 'Stationery', place: 'Library',
    placeNote: 'Reading table', date: today(-2), ownerId: 'u-kofi',
    desc: 'Black zip pouch with pens, a ruler and a small eraser inside.',
    proofQ: 'Name one thing that is inside it.' });
  item({ id: 's-book-lost', type: 'lost', name: 'Maths textbook, class 8', category: 'Book', place: 'Library',
    placeNote: '', date: today(-6), ownerId: 'u-yuki',
    desc: 'Blue paperback with a torn corner and a bus pass used as a bookmark.' });
  item({ id: 's-specs-found', type: 'found', name: 'Round glasses in a brown case', category: 'Other', place: 'Bus',
    placeNote: 'Back seat, route 4', date: today(-1), ownerId: 'u-mateo',
    desc: 'Thin metal round specs in a brown hard case.',
    proofQ: 'What colour is the case lining?' });
  item({ id: 's-card-returned', type: 'found', name: 'Library card', category: 'ID card', place: 'Library',
    placeNote: '', date: today(-8), ownerId: 'u-aanya', status: 'returned',
    desc: 'Library card found between two shelves. Handed back to its owner.',
    proofQ: 'What is the first name on it?' });
  var returned = Store.items.get('s-card-returned');
  if (returned) Store.items.update('s-card-returned', { returnedAt: Date.now() - 6 * 86400000 });

  Store.set({ seeded: true });
})();
