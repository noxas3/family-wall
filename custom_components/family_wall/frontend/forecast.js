/* ================= THE HOURLY AND 10-DAY FORECAST =================
   Puts together the lists shown when the weather fills the screen. It only works with plain data,
   so tests/test_forecast.mjs can check it without a screen.

   There are two sources. Home Assistant's own forecast, the one chosen in setup, always goes first.
   Hours or days that it does not have are filled in from the longer forecast in forecast.py.

   An hour is  {at: Date, night, condition, temp, chance, rain}
   A day is    {date: Date, condition, hi, lo, chance, rain}
   Both have more: true when they come from the longer forecast. chance is in percent. rain is an
   amount, in the unit Home Assistant uses. Anything unknown is null. */
import { HomeDate as Date } from './zone.js';   // dates and times in the home's time zone

const HOUR = 3600000, num = v => typeof v === 'number' && isFinite(v) ? v : null;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const most = list => { const v = list.filter(x => x !== null); return v.length ? Math.max(...v) : null; };
const least = list => { const v = list.filter(x => x !== null); return v.length ? Math.min(...v) : null; };
const total = list => { const v = list.filter(x => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
/* A forecast's time. A plain date such as 2027-01-31 means that day at home, not midnight in London. */
const when = text => new Date(/^\d{4}-\d\d-\d\d$/.test(text) ? `${text}T12:00:00` : text);

/* What a weather entity can give, from its supported_features number */
export const canGive = features => ({ days: features & 1 ? 'daily' : features & 4 ? 'twice_daily' : null, hours: !!(features & 2) });

/* The longer forecast is in Celsius and millimeters. This gives a function for each that changes it to the home's units. */
export const units = (temp, rain) => ({
  temp: v => num(v) === null ? null : /F/.test(temp || '') ? v * 1.8 + 32 : v,
  rain: v => num(v) === null ? null : rain === 'in' ? v / 25.4 : v,
});

/* The next hours, starting with the one we are in.
   own: Home Assistant's hourly forecast. steps: the longer one. u: see units. sun: {rise, set} as Dates of any day, or null. */
export function hourList(own, steps, now, u, sun = null, count = 24) {
  const from = Math.floor(now / HOUR) * HOUR, late = h => h.at >= from && !isNaN(h.at);
  let list = own.map(f => ({ at: when(f.datetime), condition: f.condition, temp: num(f.temperature), chance: num(f.precipitation_probability), rain: num(f.precipitation) })).filter(late);
  if (!list.length) list = steps.filter(s => s.hours === 1).map(s => ({ at: new Date(s.start), condition: s.condition, temp: u.temp(s.temp), chance: num(s.chance), rain: u.rain(s.rain), more: true })).filter(late);
  // Day or night, by the time of day the sun rises and sets
  const min = d => d.getHours() * 60 + d.getMinutes(), rise = sun && min(sun.rise), set = sun && min(sun.set);
  return list.sort((a, b) => a.at - b.at).slice(0, count).map(h => ({ ...h, night: h.condition === 'clear-night' || (!!sun && rise < set && (min(h.at) < rise || min(h.at) >= set)) }));
}

/* Up to ten days, starting today. A day that neither source knows is left out. */
export function dayList(own, steps, now, u, count = 10) {
  const mine = new Map(), out = [];        // date in words -> the forecasts for that day. Some services give day and night apart.
  for (const f of own) { const d = when(f.datetime); if (isNaN(d)) continue; const k = d.toDateString(); mine.set(k, [...(mine.get(k) || []), f]); }
  for (let i = 0; i < count; i++) {
    const date = addDays(now, i), parts = mine.get(date.toDateString());
    const own = parts && ownDay(parts), more = !own || own.hi === null || own.lo === null ? longDay(steps, date, u) : null;
    if (!own) { if (more) out.push({ date, ...more, more: true }); }
    // The last day often has no low yet. Today is left as it is: its high may be over, and the longer forecast only looks ahead.
    else if (i && more) out.push({ date, ...own, hi: own.hi ?? more.hi, lo: own.lo ?? more.lo, more: true });
    else out.push({ date, ...own });
  }
  return out;
}

/* One day from Home Assistant. Its night half, if there is one, has the low as its temperature. */
function ownDay(parts) {
  const nights = parts.filter(f => f.is_daytime === false), days = parts.filter(f => f.is_daytime !== false), first = days[0] || nights[0];
  return {
    condition: first.condition,
    hi: most(days.map(f => num(f.temperature))),
    lo: least([...parts.map(f => num(f.templow)), ...nights.map(f => num(f.temperature))]),
    chance: most(parts.map(f => num(f.precipitation_probability))), rain: total(parts.map(f => num(f.precipitation))),
  };
}

/* One day from the longer forecast. Each step belongs to the day its middle is in. A day that is not
   known until at least 3 PM is left out, because its high would be too low. */
function longDay(steps, date, u) {
  const next = addDays(date, 1), three = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 15), one = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 13);
  const all = steps.map(s => { const start = +new Date(s.start); return { ...s, start, end: start + s.hours * HOUR, mid: start + s.hours * HOUR / 2 }; });
  const list = all.filter(s => s.mid >= date && s.mid < next);
  if (!list.length || list[list.length - 1].end < three) return null;
  const noon = list.find(s => s.start <= one && s.end > one) || list[0];         // early afternoon stands for the whole day
  return { condition: noon.condition === 'clear-night' ? 'sunny' : noon.condition, hi: u.temp(most(list.map(s => num(s.high)))), lo: u.temp(least(list.map(s => num(s.low)))), chance: most(list.map(s => num(s.chance))), rain: u.rain(total(list.map(s => num(s.rain)))) };
}

/* The rain next to an hour or a day, in words: the chance if it is known, or else the amount. Empty when it stays dry. */
export function wet(x, unit) {
  if (x.chance !== null) return x.chance >= 5 ? `${Math.round(x.chance / 5) * 5}%` : '';
  const small = unit === 'in' ? .01 : .1;
  return x.rain >= small ? `${unit === 'in' ? x.rain.toFixed(2) : x.rain.toFixed(1)} ${unit || 'mm'}` : '';
}

/* Where each day's bar begins and ends, in percent of the line from the coldest low to the warmest high.
   null for a day without both. */
export function bars(days) {
  const cold = least(days.map(d => d.lo)), warm = most(days.map(d => d.hi)), span = Math.max(1, warm - cold);
  return days.map(d => d.lo === null || d.hi === null ? null : { from: (d.lo - cold) / span * 100, to: (d.hi - cold) / span * 100 });
}
