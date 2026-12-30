/* Checks how events over several days become bars. Run: node tests/test_spans.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Load the file as a module without needing any setup
const code = readFileSync(new URL('../custom_components/family_wall/frontend/spans.js', import.meta.url));
const { spanBars } = await import('data:text/javascript;base64,' + code.toString('base64'));

/* A week that starts on day 10 of the month. Times are (day, hour). */
const at = (d, h = 0) => new Date(2027, 5, d, h);
const week = events => Array.from({ length: 7 }, (_, i) => { const start = at(10 + i), end = at(11 + i); return { start, end, list: events.filter(e => e.start < end && e.end > start) }; });
const event = (title, start, end, all = true) => ({ title, start, end, all });
const place = r => r.bars.map(b => [b.e.title, b.from, b.to, b.lane, b.before, b.after]);

// A three-day trip is one bar, and a one-day event is not a bar. All-day events end at the next midnight.
let r = spanBars(week([event('Trip', at(11), at(14)), event('Birthday', at(12), at(13))]));
assert.deepEqual(place(r), [['Trip', 1, 3, 0, false, false]]);
assert.deepEqual(r.lanes, [0, 1, 1, 1, 0, 0, 0]);
// It began before today and goes on past the week
r = spanBars(week([event('School break', at(5), at(25))]));
assert.deepEqual(place(r), [['School break', 0, 6, 0, true, true]]);
// Only its last day is on the wall, so there is nothing to connect
assert.deepEqual(place(spanBars(week([event('Trip', at(5), at(11))]))), []);
// Bars that meet on a day go on different lines, and a free line is used again
r = spanBars(week([event('A', at(10), at(13)), event('B', at(12), at(15)), event('C', at(14), at(16))]));
assert.deepEqual(place(r).map(b => [b[0], b[3]]), [['A', 0], ['B', 1], ['C', 0]]);
// With times: a sleepover connects both days, but a party that ends at 1 AM stays on its evening
r = spanBars(week([event('Sleepover', at(11, 18), at(12, 10), false), event('Party', at(13, 20), at(14, 1), false)]));
assert.deepEqual(place(r).map(b => b[0]), ['Sleepover']);
// Too many at once: the rest get no bar, so the wall draws them inside each day
r = spanBars(week([1, 2, 3].map(k => event('E' + k, at(10), at(12)))), 2);
assert.deepEqual([r.bars.length, r.lanes], [2, [2, 2, 0, 0, 0, 0, 0]]);
console.log('spans: all checks passed');
