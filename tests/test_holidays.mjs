/* Checks every holiday's date, the categories, and that each one has a moving scene. Run: node tests/test_holidays.mjs */
import assert from 'node:assert/strict';
const { HomeDate, setZone } = await import('../custom_components/family_wall/frontend/zone.js');
const { HOLIDAYS, CATEGORIES, DEFAULT_CATS, candlesFor, chosen, holidaysFor, inCategory, seasonStart, setCategory, takeTurns, tidyHolidays } = await import('../custom_components/family_wall/frontend/holidays.js');
setZone('America/Chicago');

/* ---------- Dates, compared with published calendars ---------- */
const at = (day, h = 12) => { const [y, m, d] = day.split('-').map(Number); return new HomeDate(y, m - 1, d, h); };
/* Every day of a year that a holiday falls on, as month-day */
const days = (id, year) => { const out = []; for (let d = new HomeDate(year, 0, 1, 12); d.getFullYear() === year; d = new HomeDate(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12)) if (HOLIDAYS[id].on(d)) out.push(`${d.getMonth() + 1}-${d.getDate()}`); return out.join(' '); };
const check = (id, dates) => { for (const [year, want] of Object.entries(dates)) assert.equal(days(id, +year), want, `${id} ${year}`); };

// Federal, by the rules in 5 U.S.C. 6103
check('newyear', { 2027: '1-1 12-31' }); check('mlk', { 2027: '1-18', 2028: '1-17', 2029: '1-15' }); check('presidents', { 2027: '2-15', 2028: '2-21' });
check('memorial', { 2027: '5-31', 2028: '5-29' }); check('juneteenth', { 2027: '6-19' }); check('july4', { 2027: '7-4' }); check('labor', { 2027: '9-6', 2028: '9-4', 2031: '9-1' });
check('columbus', { 2027: '10-11', 2028: '10-9' }); check('veterans', { 2027: '11-11' }); check('thanksgiving', { 2026: '11-26', 2027: '11-25', 2028: '11-23' }); check('christmas', { 2027: '12-24 12-25' });
// Christian, from liturgyoffice.org's table of moveable feasts
const feasts = { 2026: ['2-18', '4-5', '5-14', '5-24', '11-29'], 2027: ['2-10', '3-28', '5-6', '5-16', '11-28'], 2028: ['3-1', '4-16', '5-25', '6-4', '12-3'], 2029: ['2-14', '4-1', '5-10', '5-20', '12-2'], 2030: ['3-6', '4-21', '5-30', '6-9', '12-1'], 2031: ['2-26', '4-13', '5-22', '6-1', '11-30'], 2032: ['2-11', '3-28', '5-6', '5-16', '11-28'] };
for (const [y, want] of Object.entries(feasts)) ['ashwed', 'easter', 'ascension', 'pentecost', 'advent'].forEach((id, i) => check(id, { [y]: want[i] }));
check('palm', { 2027: '3-21' }); check('maundy', { 2027: '3-25' }); check('goodfriday', { 2027: '3-26', 2029: '3-30' }); check('epiphany', { 2027: '1-6' }); check('allsaints', { 2027: '11-1' });
// Jewish, from hebcal.com (outside Israel). 2028's Purim is in Adar, 2027's in Adar II
check('roshhashanah', { 2027: '10-2 10-3' }); check('yomkippur', { 2027: '10-11' }); check('sukkot', { 2027: '10-16 10-17 10-18 10-19 10-20 10-21 10-22' }); check('simchat', { 2027: '10-23 10-24' });
check('tubishvat', { 2028: '2-12' }); check('purim', { 2027: '3-23', 2028: '3-12' }); check('passover', { 2028: '4-11 4-12 4-13 4-14 4-15 4-16 4-17 4-18' }); check('shavuot', { 2028: '5-31 6-1' });
check('tishabav', { 2027: '8-12', 2028: '8-1', 2029: '7-22' });                     // in 2029 the 9th of Av is a Saturday, so it moves to Sunday
check('hanukkah', { 2027: '12-25 12-26 12-27 12-28 12-29 12-30 12-31', 2028: '1-1 12-13 12-14 12-15 12-16 12-17 12-18 12-19 12-20' });   // and into the new year
// Muslim, from Utrecht University's Umm al-Qura table. Two Islamic years can begin holidays in one of ours
check('ramadan', { 2026: '2-18', 2027: '2-8', 2028: '1-28', 2029: '1-16' }); check('eid', { 2026: '3-20', 2027: '3-9', 2028: '2-26', 2029: '2-14' }); check('adha', { 2026: '5-27', 2027: '5-16', 2028: '5-5', 2029: '4-24' });
check('islamicny', { 2026: '6-16', 2027: '6-6', 2028: '5-25' }); check('mawlid', { 2026: '8-25', 2027: '8-14', 2028: '8-3' });
check('arafah', { 2027: '5-15' }); check('ashura', { 2027: '6-15' }); check('qadr', { 2027: '3-6' }); check('isra', { 2027: '1-5 12-25' });
// Pagan. The sun's dates are from the National Weather Service, in Central time
const sun = { 2026: ['3-20', '6-21', '9-22', '12-21'], 2027: ['3-20', '6-21', '9-23', '12-21'], 2028: ['3-19', '6-20', '9-22', '12-21'], 2029: ['3-20', '6-20', '9-22', '12-21'], 2030: ['3-20', '6-21', '9-22', '12-21'] };
for (const [y, want] of Object.entries(sun)) ['ostara', 'litha', 'mabon', 'yule'].forEach((id, i) => check(id, { [y]: want[i] }));
assert.ok(Math.abs(seasonStart(2027, 2) - Date.UTC(2027, 8, 23, 6, 2)) < 5 * 60000);        // 1:02 AM, so the day before in Denver
setZone('America/Denver'); check('mabon', { 2027: '9-23' }); setZone('America/Los_Angeles'); check('mabon', { 2027: '9-22' }); setZone('America/Chicago');
check('imbolc', { 2027: '2-1 2-2' }); check('beltane', { 2027: '5-1' }); check('lughnasadh', { 2027: '8-1' }); check('samhain', { 2027: '10-31 11-1' });
// Every holiday comes round every year for as long as Lunar New Year is listed
for (const id of Object.keys(HOLIDAYS)) for (let y = 2026; y <= 2040; y++) assert.ok(days(id, y), `${id} is missing in ${y}`);

/* ---------- Categories ---------- */
const all = Object.fromEntries(Object.keys(CATEGORIES).map(c => [c, true])), none = Object.fromEntries(Object.keys(CATEGORIES).map(c => [c, false]));
const s = (on, off = []) => ({ holidays: true, holCats: { ...none, ...Object.fromEntries(on.map(c => [c, true])) }, holOff: off });
for (const [id, h] of Object.entries(HOLIDAYS)) assert.ok(h.in.length && h.in.every(c => CATEGORIES[c]) && h.n && /^#[0-9a-f]{6}$/.test(h.bg + '') && /^#[0-9a-f]{6}$/.test(h.ac), id);
assert.deepEqual(holidaysFor(at('2027-06-21'), s(['federal'])), []); assert.deepEqual(holidaysFor(at('2027-06-21'), s(['pagan'])), ['litha']);
assert.deepEqual(holidaysFor(at('2027-06-21'), { ...s(['pagan']), holidays: false }), []);
// Christmas is federal and Christian, Easter is seasonal and Christian: one category is enough
for (const c of ['federal', 'christian']) assert.ok(chosen('christmas', s([c]))); for (const c of ['more', 'christian']) assert.ok(chosen('easter', s([c]))); assert.ok(!chosen('christmas', s(['more', 'jewish'])));
// A single holiday can be left out, and switching the category on again brings it back
assert.ok(!chosen('purim', s(['jewish'], ['purim']))); assert.deepEqual(setCategory(s([], ['purim', 'lunar']), 'jewish', true), { holCats: { ...none, jewish: true }, holOff: ['lunar'] });
assert.deepEqual(setCategory(s(['jewish'], ['purim']), 'jewish', false), { holCats: none, holOff: ['purim'] });
// Jewish and Muslim days begin at 5 PM the evening before. Others begin at midnight.
assert.deepEqual(holidaysFor(at('2027-10-10', 16), s(['jewish'])), []); assert.deepEqual(holidaysFor(at('2027-10-10', 17), s(['jewish'])), ['yomkippur']);
assert.deepEqual(holidaysFor(at('2027-03-08', 18), s(['muslim'])), ['eid']); assert.deepEqual(holidaysFor(at('2027-07-03', 22), s(['federal'])), []);
// Two on one day take turns, an hour each
const both = holidaysFor(at('2027-10-11'), s(['federal', 'jewish'])); assert.deepEqual(both, ['columbus', 'yomkippur']);
assert.equal(takeTurns(both, at('2027-10-11', 8)), 'columbus'); assert.equal(takeTurns(both, at('2027-10-11', 9)), 'yomkippur'); assert.equal(takeTurns([], at('2027-10-11')), null);
// One more Hanukkah candle each evening, from the evening before the first day
assert.deepEqual([['24', 17], ['25', 9], ['25', 18], ['26', 9], ['31', 12], ['31', 18]].map(([d, h]) => candlesFor(at('2027-12-' + d, h))), [1, 1, 2, 2, 7, 8]); assert.equal(candlesFor(at('2028-01-01')), 8);

/* ---------- Choices saved by older versions ---------- */
const shown = x => Object.keys(HOLIDAYS).filter(h => chosen(h, { holidays: true, ...x })).sort(), before = ['newyear', 'valentine', 'patrick', 'easter', 'memorial', 'juneteenth', 'july4', 'halloween', 'veterans', 'thanksgiving', 'christmas'];
// A home that never changed anything keeps what it had, and gains only the four new federal days
assert.deepEqual(shown(tidyHolidays(undefined, ['hanukkah', 'lunar', 'eid'])), [...before, 'mlk', 'presidents', 'labor', 'columbus'].sort());
// A home that had switched Hanukkah on still has it, without the rest of that category appearing by itself
assert.deepEqual(shown(tidyHolidays(undefined, ['lunar', 'eid', 'valentine'])), [...before.filter(x => x !== 'valentine'), 'mlk', 'presidents', 'labor', 'columbus', 'hanukkah'].sort());
// Saving and loading again changes nothing, and nonsense is repaired
for (const off of [undefined, ['lunar', 'eid'], []]) { const one = tidyHolidays(undefined, off); assert.deepEqual(tidyHolidays(one.holCats, one.holOff), one); }
for (const bad of [null, 5, 'x', []]) assert.deepEqual(tidyHolidays(bad, bad === 5 ? 5 : undefined).holCats, DEFAULT_CATS);
assert.deepEqual(tidyHolidays({ pagan: true, jewish: 'yes', other: true }, []).holCats, { ...DEFAULT_CATS, pagan: true });

/* ---------- Every holiday has its own scene, and it moves ---------- */
let calls = [];                                                     // a pretend canvas that writes down what it is asked to draw
const canvas = () => { const made = { addColorStop() {} }, cx = new Proxy({}, { get: (o, k) => k in o ? o[k] : /Gradient$/.test(k) ? () => made : (...a) => { for (const x of a) if (typeof x === 'number') assert.ok(Number.isFinite(x), `${k}(${a})`); if (k === 'save' || k === 'restore') depth += k === 'save' ? 1 : -1; calls.push(k + a.filter(x => typeof x === 'number').map(x => x.toFixed(1))); }, set: (o, k, v) => { o[k] = v; if (/Style$/.test(k) && typeof v === 'string') assert.ok(!/undefined|NaN/.test(v), `${k} ${v}`); return true; } }); return { getContext: () => cx }; };
let frame, depth = 0;
globalThis.document = { createElement: canvas, hidden: false }; globalThis.matchMedia = () => ({ matches: false }); globalThis.Path2D = class {};
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#5f9a78' }); globalThis.requestAnimationFrame = f => { frame = f; return 1; }; globalThis.cancelAnimationFrame = () => {};
const { createScene, COND } = await import('../custom_components/family_wall/frontend/scene.js'), { LAND_COLORS } = await import('../custom_components/family_wall/frontend/festivals.js');
const drawings = new Map();          // Veterans Day is left out, because it shares Memorial Day's drawing
for (const width of [410, 1600]) for (const id of [...Object.keys(HOLIDAYS), 'unknown-scene']) for (const phase of ['day', 'sunset', 'night']) for (const cond of Object.keys(COND)) {
  const look = { cond, phase, fx: 'full', scene: id, candles: 3, mph: cond === 'clear' ? 0 : null }, scene = createScene({ canvas: canvas(), wall: {}, clock: { style: {} }, flash: { style: {} } }, () => look);
  scene.size(width); scene.refresh(); scene.start(); const shots = [];
  for (const ms of [500, 1000, 1500]) { calls = []; depth = 0; frame(ms); assert.equal(depth, 0, `${id} leaves the brush moved`); shots.push(calls.join('|')); }
  scene.stop(); assert.notEqual(shots[0], shots[2], `${id} does not move`);
  if (cond === 'clear' && phase === 'day' && id !== 'veterans') drawings.set(`${width} ${id}`, shots[0]);
}
// None of them fell back to the mountains that an unknown name gets, and no two are the same
assert.equal(new Set(drawings.values()).size, 2 * Object.keys(HOLIDAYS).length);
for (const id of Object.keys(LAND_COLORS)) assert.ok(HOLIDAYS[id], `${id} has a scene but no date`);
console.log(`holidays: all checks passed (${Object.keys(HOLIDAYS).length} holidays, ${Object.keys(CATEGORIES).length} categories)`);
