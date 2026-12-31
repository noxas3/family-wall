/* Checks the hourly and 10-day lists. Run: node tests/test_forecast.mjs */
import assert from 'node:assert/strict';
const { setZone, HomeDate } = await import('../custom_components/family_wall/frontend/zone.js');
const { bars, canGive, dayList, hourList, units, wet } = await import('../custom_components/family_wall/frontend/forecast.js');
setZone('America/Chicago');

const now = new HomeDate(2027, 0, 30, 14, 20), F = units('°F', 'in'), C = units('°C', 'mm'), day = d => `${d.date.getMonth() + 1}/${d.date.getDate()}`;
const iso = (d, h = 12) => new HomeDate(2027, 0, d, h).toISOString();

/* The longer forecast the way forecast.py gives it: hourly at first, then every six hours, ending at end */
const steps = (end = new HomeDate(2027, 1, 8, 18)) => { const out = []; let t = +new HomeDate(2027, 0, 30, 13); for (let i = 0; t < end; i++) { const hours = i < 53 ? 1 : 6; out.push({ start: new Date(t).toISOString(), hours, temp: 10, high: 20, low: 0, condition: 'rainy', rain: 25.4, chance: null }); t += hours * 3600000; } return out; };

// Which forecasts a weather service has
assert.deepEqual([canGive(0), canGive(3), canGive(6), canGive(7)], [{ days: null, hours: false }, { days: 'daily', hours: true }, { days: 'twice_daily', hours: true }, { days: 'daily', hours: true }]);

// Six days of Home Assistant's own come first, and the longer forecast fills in the other four
const own = Array.from({ length: 6 }, (_, i) => ({ datetime: iso(30 + i), condition: 'sunny', temperature: 50 + i, templow: 40, precipitation: 0 }));
let d = dayList(own, steps(), now, F);
assert.deepEqual(d.map(day), ['1/30', '1/31', '2/1', '2/2', '2/3', '2/4', '2/5', '2/6', '2/7', '2/8']);
assert.deepEqual(d.map(x => !!x.more), [0, 0, 0, 0, 0, 0, 1, 1, 1, 1].map(Boolean));
assert.deepEqual([d[0].hi, d[0].lo, Math.round(d[6].hi), Math.round(d[6].lo), d[6].condition], [50, 40, 68, 32, 'rainy']);
// Without the longer forecast there are just fewer days
assert.equal(dayList(own, [], now, F).length, 6); assert.deepEqual(dayList([], [], now, F), []);
// The last day is left out when its afternoon is not known yet
assert.equal(dayList(own, steps(new HomeDate(2027, 1, 8, 9)), now, F).length, 9);
// Rain adds up over the day once: 4 steps of six hours with an inch each
assert.equal(Math.round(d[8].rain), 4);

// The National Weather Service gives day and night apart. The night's temperature is the low.
const halves = [{ datetime: iso(30, 18), is_daytime: false, temperature: 30, condition: 'clear-night', precipitation_probability: 10 }, { datetime: iso(31, 6), is_daytime: true, temperature: 55, condition: 'rainy', precipitation_probability: 60 }, { datetime: iso(31, 18), is_daytime: false, temperature: 35, condition: 'cloudy', precipitation_probability: 80 }];
d = dayList(halves, [], now, F);
assert.deepEqual(d.map(x => [day(x), x.hi, x.lo, x.chance, x.condition]), [['1/30', null, 30, 10, 'clear-night'], ['1/31', 55, 35, 80, 'rainy']]);
// A low that is not known yet comes from the longer forecast, but today's high does not
d = dayList(halves.slice(0, 2), steps(), now, F); assert.deepEqual([d[0].hi, d[0].lo, d[1].hi, Math.round(d[1].lo), d[1].more], [null, 30, 55, 32, true]);
// A plain date is that day at home. Days that are over are left out.
assert.deepEqual(dayList([{ datetime: '2027-01-29', temperature: 1 }, { datetime: '2027-01-30', temperature: 2 }], [], now, C).map(x => [day(x), x.hi]), [['1/30', 2]]);

// Hours start with the one we are in, and stop after 24
const hourly = Array.from({ length: 48 }, (_, i) => ({ datetime: iso(30, 10 + i), temperature: i, condition: 'sunny' })), sun = { rise: new HomeDate(2027, 0, 31, 6, 45), set: new HomeDate(2027, 0, 30, 17, 15) };
let h = hourList(hourly, steps(), now, F, sun);
assert.deepEqual([h.length, h[0].at.getHours(), h[0].temp, h[0].more], [24, 14, 4, undefined]);
assert.deepEqual(h.filter(x => x.night).map(x => x.at.getHours()), [18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4, 5, 6]);
// Without hours of its own, the longer forecast's are used
h = hourList([], steps(), now, F); assert.deepEqual([h.length, h[0].at.getHours(), h[0].temp, h[0].more], [24, 14, 50, true]);
assert.deepEqual(hourList([], [], now, F), []);

// Rain in words
assert.deepEqual([wet({ chance: 42, rain: 1 }, 'in'), wet({ chance: 0, rain: 1 }, 'in'), wet({ chance: null, rain: .126 }, 'in'), wet({ chance: null, rain: 2 }, 'mm'), wet({ chance: null, rain: 0 }, 'mm'), wet({ chance: null, rain: null }, 'in')], ['40%', '', '0.13 in', '2.0 mm', '', '']);
// Bars run from the coldest low to the warmest high
assert.deepEqual(bars([{ lo: 0, hi: 50 }, { lo: 50, hi: 100 }, { lo: null, hi: 60 }]), [{ from: 0, to: 50 }, { from: 50, to: 100 }, null]);
console.log('forecast: all good');
