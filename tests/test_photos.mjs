/* Checks the order of the slideshow and the event shown under its clock. Run: node tests/test_photos.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Load the file as a module without needing any setup
const code = readFileSync(new URL('../custom_components/family_wall/frontend/photos.js', import.meta.url));
const { createOrder, nextEvent } = await import('data:text/javascript;base64,' + code.toString('base64'));

// Every photo is shown once before any comes back, and never twice in a row
const ids = ['a', 'b', 'c', 'd', 'e'];
for (let round = 0; round < 200; round++) {
  const order = createOrder(); let last = null;
  for (let k = 0; k < 3; k++) { const seen = ids.map(() => { const x = order.next(ids); assert.notEqual(x, last); return last = x; }); assert.deepEqual([...seen].sort(), ids); }
}
// An empty album shows nothing, and an album of one keeps showing it
assert.equal(createOrder().next([]), null);
const one = createOrder(); assert.equal(one.next(['a']), 'a'); assert.equal(one.next(['a']), 'a');
// A photo taken out of the album does not come up again
const order = createOrder(); order.next(ids); for (let k = 0; k < 20; k++) assert.ok(['a', 'b'].includes(order.next(['a', 'b'])));

// The next event has a time, has not started, belongs to someone who is shown, and is today or tomorrow
const now = new Date(2027, 0, 5, 15, 0), e = (title, day, hour, more) => ({ p: 'mom', title, all: false, start: new Date(2027, 0, day, hour), end: new Date(2027, 0, day, hour + 1), ...more });
const list = [e('Later', 5, 19), e('Soon', 5, 17), e('Now', 5, 14), e('Trip', 5, 16, { all: true }), e('Hidden', 5, 16, { p: 'dad' })];
assert.equal(nextEvent(list, now, new Set(['dad'])).title, 'Soon');
assert.equal(nextEvent([e('Tomorrow', 6, 23), e('Too far', 7, 0)], now).title, 'Tomorrow');
assert.equal(nextEvent([e('Too far', 7, 0)], now), null);
console.log('photos: all checks passed');
