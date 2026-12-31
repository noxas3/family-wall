/* Checks where the cards go when someone arranges them. Run: node tests/test_cards.mjs */
import assert from 'node:assert/strict';
const { CARDS, arrange, choices, describe, divide, fits, keep, move, resize, swap, tidyLayout, tidySizes } = await import('../custom_components/family_wall/frontend/layout.js');

const ALL = Object.keys(CARDS), on = (...c) => Object.fromEntries(c.map(x => [x, true])), every = on(...ALL);

// Without a saved layout, homes keep the layout they always had
assert.deepEqual(arrange(null, every, true), { col: ['home', 'play', 'todo'], row: ['pics', 'cams'], strip: false });
assert.deepEqual(arrange(null, every, false), { col: ['pics', 'home', 'play', 'todo'], row: ['cams'], strip: false });
assert.deepEqual(arrange(null, on('play', 'cams'), true), { col: ['play'], row: ['cams'], strip: true });

// A damaged or older saved layout is repaired, and never loses or doubles a card
for (const bad of [undefined, null, 5, 'x', [], {}, { col: 'home', row: [] }]) assert.equal(tidyLayout(bad), null);
assert.deepEqual(tidyLayout({ col: ['home', 'home', 7, 'toString'], row: ['home', 'cams'] }), { col: ['home', 'pics', 'play', 'todo'], row: ['cams'] });

// Try every saved layout with every mix of cards: all cards show once, and nothing gets too full
const orders = list => list.length ? list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map(r => [x, ...r])) : [[]];
let tried = 0;
for (const order of orders(ALL)) for (let cut = 0; cut <= 5; cut++) for (let mix = 1; mix < 32; mix++) {
  const saved = { col: order.slice(0, cut), row: order.slice(cut) }, cards = ALL.filter((_, i) => mix >> i & 1), now = arrange(saved, on(...cards), true);
  assert.deepEqual([...now.col, ...now.row].sort(), [...cards].sort()); assert.ok(fits(now));
  // Every spot and every swap on offer also leads to a layout that fits, and is drawn as promised
  for (const card of cards) {
    const can = choices(now, card), next = [...can.swaps.map(c => swap(now, card, c)), ...['col', 'row'].flatMap(a => can.spots[a].map(i => move(now, card, a, i)))];
    for (const n of next) {
      assert.ok(fits(n)); assert.notDeepEqual(n, { col: now.col, row: now.row });
      const stored = keep(n, saved); assert.deepEqual([...stored.col, ...stored.row].sort(), [...ALL].sort());
      const drawn = arrange(tidyLayout(stored), on(...cards), true); assert.deepEqual([drawn.col, drawn.row], [n.col, n.row]); tried++;
    }
    if (cards.length > 1) assert.ok(next.length, 'a card with nowhere to go');
  }
}

// A card that is switched off keeps its area for when it comes back
assert.deepEqual(keep({ col: ['todo'], row: ['cams', 'home'] }, null), { col: ['pics', 'todo', 'play'], row: ['cams', 'home'] });

// The sentence after a move says what was moved and where it is now
assert.equal(describe({ col: ['pics', 'home'], row: [] }, 'pics'), 'Photos are now beside the calendar, above Lights.');
assert.equal(describe({ col: [], row: ['cams', 'play'] }, 'play'), 'Music is now under the calendar, to the right of Cameras.');
// Sizes: damaged choices are dropped, and Medium is never stored because it is the standard size
for (const bad of [undefined, null, 5, 'l', ['l'], { home: 'xl', toString: 'l', clock: 's' }]) assert.deepEqual(tidySizes(bad), {});
assert.deepEqual(resize({ home: 'l' }, 'todo', 's'), { home: 'l', todo: 's' });
assert.deepEqual(resize({ home: 'l' }, 'home', 'm'), {});

// Every mix of sizes: all Medium changes nothing, the shares fill the area, and a bigger size gets a bigger share
for (const area of ['col', 'row']) for (let mix = 1; mix < 32; mix++) {
  const cards = ALL.filter((_, i) => mix >> i & 1); assert.equal(divide(area, cards, {}), null);
  for (let n = 1; n < 3 ** cards.length; n++) {
    const sizes = tidySizes(Object.fromEntries(cards.map((c, i) => [c, 'msl'[Math.floor(n / 3 ** i) % 3]]))), now = divide(area, cards, sizes);
    assert.ok(Math.abs(Object.values(now.part).reduce((a, b) => a + b, 0) - 1) < 1e-9);
    for (const c of cards) {
      const [s, m, l] = ['s', 'm', 'l'].map(x => divide(area, cards, resize(sizes, c, x)) || { span: area === 'col' ? 300 : 212, part: null });
      if (m.part) { assert.ok(s.span <= m.span && m.span <= l.span); if (cards.length > 1) assert.ok(s.part[c] < m.part[c] && m.part[c] < l.part[c]); }
      if (cards.length === 1) assert.ok(s.span < m.span && m.span < l.span);       // a card that is alone changes the area itself
    }
  }
}
// A size chosen for a card that is not in this area does not touch it
assert.equal(divide('col', ['home', 'todo'], { cams: 'l' }), null);
console.log(`cards: all good (${tried} moves tried)`);
