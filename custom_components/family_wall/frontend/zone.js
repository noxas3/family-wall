/* ================= THE HOME'S TIME ZONE =================
   A browser's own Date follows the clock settings of the computer it runs on, so a screen set to
   the wrong time zone would show the wrong hour. HomeDate is a Date that follows the home instead.

   Files that read or show times start with
     import { HomeDate as Date } from './zone.js';
   so every "new Date()" in them is in the home's time zone. Everything else about Date is the same. */

const deviceZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
const QUARTER = 900000;                    // clocks only ever change on a quarter hour
let zone = deviceZone, reader = null, offsets = new Map();

/* Use the first of these names that this browser knows, or the screen's own time zone if it knows none.
   Returns true when that is a change. */
export function setZone(...names) {
  let next = deviceZone;
  for (const n of names) { if (!n) continue; try { new Intl.DateTimeFormat('en-US', { timeZone: n }); next = n; break; } catch (e) { /* unknown here, so try the next */ } }
  if (next === zone) return false;
  zone = next; reader = null; offsets = new Map();
  return true;
}
export const zoneNow = () => zone;

/* How far the home's clock is ahead of UTC at this moment, in milliseconds. Remembered, because asking the browser is slow. */
function ahead(ms) {
  if (isNaN(ms)) return NaN;
  const at = Math.floor(ms / QUARTER) * QUARTER; let off = offsets.get(at);
  if (off === undefined) {
    reader ||= new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    const p = {}; for (const x of reader.formatToParts(at)) p[x.type] = +x.value;
    off = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
    if (offsets.size > 2000) offsets.clear();          // the wall runs for months, so do not let this grow
    offsets.set(at, off);
  }
  return off;
}

/* The real moment when the home's clock shows this time. wall is that time written as if it were UTC.
   An hour that happens twice in the fall means the first one. An hour skipped in the spring moves on by one. */
function moment(wall) {
  const before = ahead(wall - 864e5), after = ahead(wall + 864e5);
  if (ahead(wall - before) !== before && ahead(wall - after) === after) return wall - after;
  return wall - before;
}

export class HomeDate extends Date {
  constructor(...a) {
    if (a.length > 1) super(moment(Date.UTC(...a)));                                 // year, month, day...
    else if (typeof a[0] === 'string' && /T[\d:.]+$/.test(a[0])) super(moment(Date.parse(a[0] + 'Z')));   // a time with no zone is the home's
    else super(...a);
  }
  getTimezoneOffset() { return -ahead(+this) / 60000; }
  toDateString() { return isNaN(this) ? 'Invalid Date' : new Date(+this + ahead(+this)).toUTCString().replace(/^(\w+), (\d+) (\w+) (\d+).*/, '$1 $3 $2 $4'); }
}
/* getHours, setHours and the rest: the UTC version of each does the work on the home's clock time */
for (const part of ['FullYear', 'Month', 'Date', 'Day', 'Hours', 'Minutes', 'Seconds', 'Milliseconds']) {
  HomeDate.prototype['get' + part] = function () { return new Date(+this + ahead(+this))['getUTC' + part](); };
  if (part !== 'Day') HomeDate.prototype['set' + part] = function (...v) { const d = new Date(+this + ahead(+this)); d['setUTC' + part](...v); return this.setTime(moment(+d)); };
}
for (const f of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'])
  HomeDate.prototype[f] = function (lang, opt) { return Date.prototype[f].call(this, lang, { timeZone: zone, ...opt }); };

/* ---------- Names for the menu in Setup ---------- */
const US = { 'America/New_York': 'Eastern', 'America/Chicago': 'Central', 'America/Denver': 'Mountain', 'America/Phoenix': 'Arizona', 'America/Los_Angeles': 'Pacific', 'America/Anchorage': 'Alaska', 'Pacific/Honolulu': 'Hawaii' };
export const zoneName = z => US[z] ? `${US[z]} time (${z.split('/').pop().replace(/_/g, ' ')})` : String(z ?? '').replace(/_/g, ' ');
/* {us, other}: the time zones to offer. chosen is added if this browser does not list it. */
export function zoneList(chosen) {
  const us = Object.keys(US), all = new Set([...(Intl.supportedValuesOf?.('timeZone') || []), 'UTC', ...(chosen ? [chosen] : [])]);
  return { us, other: [...all].filter(z => !US[z]).sort() };
}
