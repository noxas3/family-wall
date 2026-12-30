/* Checks what the to-do card shows. Run: node tests/test_todo.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

process.env.TZ = 'America/Chicago';        // a home behind London, where dates are easy to get a day wrong
// Load the file as a module without needing any setup
const code = readFileSync(new URL('../custom_components/family_wall/frontend/todo.js', import.meta.url));
const { dueText, readList, onCard, onPage, left, personFor, settle, LINGER } = await import('data:text/javascript;base64,' + code.toString('base64'));

const now = new Date(2027, 0, 5, 18, 0);   // Tuesday, 6 PM
const due = s => { const d = dueText(s, now); return d && [d.text, d.late]; };
// A date without a time is that day at home, and is only late once the day is over
assert.equal(due(null), null);
assert.equal(due('nonsense'), null);
assert.deepEqual(due('2027-01-05'), ['Today', false]);
assert.deepEqual(due('2027-01-06'), ['Tomorrow', false]);
assert.deepEqual(due('2027-01-04'), ['Yesterday', true]);
assert.deepEqual(due('2027-01-09'), ['Saturday', false]);
assert.deepEqual(due('2027-01-12'), ['Jan 12', false]);        // a week ahead needs the date, because the weekday is today's
assert.deepEqual(due('2026-12-20'), ['Dec 20', true]);
// With a time, it is late as soon as that time has passed
assert.deepEqual(due('2027-01-05T17:00:00-06:00').map(String), ['Today 5:00 PM', 'true']);
assert.deepEqual(due('2027-01-06T01:00:00+00:00').map(String), ['Today 7:00 PM', 'false']);
// The clocks change on March 14, 2027, and the next day is still tomorrow
assert.equal(dueText('2027-03-15', new Date(2027, 2, 14, 0, 30)).text, 'Tomorrow');

const state = (over = {}) => ({ state: '2', attributes: { friendly_name: 'Emma', supported_features: 127, ...over } });
const items = [
  { uid: 'a', summary: 'Feed the dog', status: 'needs_action' },
  { uid: 'b', summary: 'Homework', status: 'completed', completed: '2027-01-05T16:00:00-06:00' },
  { uid: 'c', summary: 'Old chore', status: 'completed', completed: '2027-01-04T16:00:00-06:00' },
  { uid: 'd', summary: 'No date', status: 'completed', completed: null },
  { uid: 'e', summary: 'Set the table', status: 'needs_action' },
  { uid: 'f', summary: '  ', status: 'needs_action' },
];
let r = readList('todo.emma', state(), items, {}, now);
// Finished today stays on the page. Finished earlier, or at an unknown time, is gone. Blank ones never show.
assert.deepEqual(onPage(r).map(x => x.key), ['a', 'e', 'b']);
assert.deepEqual(onCard(r).map(x => x.key), ['a', 'e']);
assert.equal(left(r), 2);

// A tap counts at once and stays in its place on the card for a moment, so it can be undone
const tap = { a: { done: true, at: +now - 1000 } };
r = readList('todo.emma', state(), items, tap, now);
assert.deepEqual(onCard(r).map(x => [x.key, x.done]), [['a', true], ['e', false]]); assert.equal(left(r), 1);
r = readList('todo.emma', state(), items, tap, new Date(+now + LINGER));
assert.deepEqual(onCard(r).map(x => x.key), ['e']); assert.deepEqual(onPage(r).map(x => x.key), ['e', 'a', 'b']);
// Unticking works the same way
r = readList('todo.emma', state(), items, { b: { done: false, at: +now } }, now);
assert.deepEqual(onCard(r).map(x => x.key), ['a', 'b', 'e']);
// A to-do from a service that gives no id is found by its text
assert.equal(readList('todo.x', state(), [{ summary: 'Milk', status: 'needs_action' }], {}, now).items[0].key, 'Milk');

// A tap is kept until the list agrees. After that, or after 15 seconds, a different answer from the list wins.
const settled = (tap, status, gone) => { const t = { a: tap }; settle(t, gone ? [] : [{ uid: 'a', status }], now); return !!t.a; };
assert.equal(settled({ done: true, at: +now - 5000 }, 'needs_action'), true);
assert.equal(settled({ done: true, at: +now - 16000 }, 'needs_action'), false);
assert.equal(settled({ done: true, at: +now - 1000, seen: true }, 'needs_action'), false);   // unticked on a phone
assert.equal(settled({ done: true, at: +now - 3600000 }, 'completed'), true);                 // remembers when, for lists that do not say
assert.equal(settled({ done: true, at: +now - 86400000 }, 'completed'), false);               // forgotten the next day
assert.equal(settled({ done: true, at: +now }, 'completed', true), false);                    // deleted from the list

// A list that cannot be changed gets no buttons, and an unavailable one gets none either
assert.deepEqual([0, 1, 4].map(f => { const x = readList('todo.x', state({ supported_features: f }), [], {}, now); return [x.canAdd, x.canTick]; }), [[false, false], [true, false], [false, true]]);
r = readList('todo.x', { ...state(), state: 'unavailable' }, null, {}, now); assert.deepEqual([r.ok, r.canAdd, r.canTick, r.loading], [false, false, false, false]);
assert.equal(readList('todo.x', state(), null, {}, now).loading, true);

assert.equal(personFor(' emma ', [{ name: 'Sam' }, { name: 'Emma' }]).name, 'Emma');
assert.equal(personFor('Family', [{ name: 'Sam' }]), undefined);
console.log('todo: all checks passed');
