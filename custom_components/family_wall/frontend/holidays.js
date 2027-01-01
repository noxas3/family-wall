/* ================= HOLIDAYS =================
   Which holidays there are, which categories they belong to, and on which days they fall, for any year.
   The drawings are in scene.js and festivals.js, under the same short names.

   To add a holiday: add a line to HOLIDAYS here, and a drawing with the same name in festivals.js. */
import { HomeDate as Date } from './zone.js';   // dates and times in the home's time zone

/* The categories a family switches on and off, in the order Settings shows them.
   on: whether it starts switched on. Christmas and Easter are in two categories, and show when either one is on.
   Every religion starts switched off, so each family chooses its own. */
export const CATEGORIES = {
  federal:   { n: 'Federal', on: true },
  more:      { n: 'Seasonal and cultural', on: true },
  christian: { n: 'Christian', on: false },
  jewish:    { n: 'Jewish', on: false },
  muslim:    { n: 'Muslim', on: false },
  pagan:     { n: 'Pagan', on: false },
};

/* ---------- Ways to say when a holiday is ----------
   Each of these gives back a function that answers: is this date the holiday? */
const DAY = 86400000;
const later = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);             // noon, n days later (or earlier)
const md = (m, ...days) => d => d.getMonth() === m - 1 && days.includes(d.getDate());             // the same date every year
const nth = (m, weekday, n) => d => d.getMonth() === m - 1 && d.getDay() === weekday && Math.ceil(d.getDate() / 7) === n;   // such as the third Monday of January

/* Easter, and the days counted from it, such as 46 days before */
const easterDay = y => { const a = y % 19, b = y / 100 | 0, c = y % 100, e = (19 * a + b - (b >> 2) - ((b - ((b + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30, f = (32 + 2 * (b % 4) + 2 * (c >> 2) - e - c % 4) % 7, g = e + f - 7 * ((a + 11 * e + 22 * f) / 451 | 0) + 114; return Date.UTC(y, (g / 31 | 0) - 1, g % 31 + 1); };
const fromEaster = n => d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) === easterDay(d.getFullYear()) + n * DAY;

/* Reads a date in the Hebrew or Islamic calendar, which browsers have built in. Gives [month, day], or null if this browser has no such calendar. */
const calendars = {}, inCalendar = (name, d) => {
  try {
    const f = calendars[name] ||= new Intl.DateTimeFormat('en-u-ca-' + name, { timeZone: 'UTC', month: name === 'hebrew' ? 'long' : 'numeric', day: 'numeric' });
    if (f.resolvedOptions().calendar !== name) return null;
    const p = Object.fromEntries(f.formatToParts(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)).map(x => [x.type, x.value]));
    return [p.month, +p.day];
  } catch (e) { return null; }
};
/* from: the first day, in that calendar. length: how many days it lasts. Counted back from today, so it can run on into the next month. */
const span = (name, month, from, length = 1) => d => { for (let k = 0; k < length; k++) { const x = inCalendar(name, later(d, -k)); if (x && x[0] === month && x[1] === from) return true; } return false; };
const hebrew = (...a) => span('hebrew', ...a), islamic = (...a) => span('islamic-umalqura', ...a);
/* Tisha B'Av is a day later when it would fall on a Saturday */
const av9 = hebrew('Av', 9), tishaBav = d => d.getDay() === 0 ? av9(d) || av9(later(d, -1)) : d.getDay() !== 6 && av9(d);

/* The exact moment a season starts (Jean Meeus, "Astronomical Algorithms", chapter 27, good to a few minutes).
   q: 0 spring equinox, 1 summer solstice, 2 fall equinox, 3 winter solstice. The day depends on the home's time zone. */
const START = [[2451623.80984, 365242.37404, .05169], [2451716.56767, 365241.62603, .00325], [2451810.21715, 365242.01767, -.11575], [2451900.05952, 365242.74049, -.06223]];
const WOBBLE = [[485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186], [182, 27.85, 445267.112], [156, 73.14, 45036.886], [136, 171.52, 22518.443], [77, 222.54, 65928.934], [74, 296.72, 3034.906], [70, 243.58, 9037.513], [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226], [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417], [18, 155.12, 67555.328], [17, 288.79, 4562.452], [16, 198.04, 62894.029], [14, 199.76, 31436.921], [12, 95.39, 14577.848], [12, 287.11, 31931.756], [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074]];
export const seasonStart = (year, q) => {
  const rad = Math.PI / 180, Y = (year - 2000) / 1000, [a, b, c] = START[q], day = a + b * Y + c * Y * Y, T = (day - 2451545) / 36525, W = (35999.373 * T - 2.47) * rad;
  const pull = WOBBLE.reduce((s, [A, B, C]) => s + A * Math.cos((B + C * T) * rad), 0);                     // how the moon and planets shift it
  return new Date((day + .00001 * pull / (1 + .0334 * Math.cos(W) + .0007 * Math.cos(2 * W)) - 2440587.5) * DAY - 70000);   // astronomers' clocks run about 70 seconds ahead
};
const season = q => d => seasonStart(d.getFullYear(), q).toDateString() === d.toDateString();

/* Lunar New Year, 2026 to 2040, as month and day. Browsers can be a day off, so these are listed. */
const LUNAR = [217, 206, 126, 213, 203, 123, 211, 131, 219, 208, 128, 215, 204, 124, 212];

/* ---------- The holidays ----------
   n    the name shown under the clock
   in   its categories
   on   on(date) says whether that date is the holiday
   eve  true when it begins the evening before, as Jewish and Muslim days do
   bg, ac and card work like custom colors. */
export const HOLIDAYS = {
  // Federal
  newyear: { n: 'New Year', in: ['federal'], on: d => md(12, 31)(d) || md(1, 1)(d), bg: '#1c2340', ac: '#ffd24a', card: 'dark' },
  mlk: { n: 'Martin Luther King Jr. Day', in: ['federal'], on: nth(1, 1, 3), bg: '#2b3a67', ac: '#ffc46b', card: 'light' },
  presidents: { n: 'Presidents’ Day', in: ['federal'], on: nth(2, 1, 3), bg: '#1d3a6e', ac: '#e5484d', card: 'light' },
  memorial: { n: 'Memorial Day', in: ['federal'], on: d => d.getMonth() === 4 && d.getDay() === 1 && d.getDate() > 24, bg: '#1d3a6e', ac: '#e5484d', card: 'light' },
  juneteenth: { n: 'Juneteenth', in: ['federal'], on: md(6, 19), bg: '#8c1f28', ac: '#ffc94d', card: 'light' },
  july4: { n: 'Independence Day', in: ['federal'], on: md(7, 4), bg: '#1d3a6e', ac: '#e5484d', card: 'light' },
  labor: { n: 'Labor Day', in: ['federal'], on: nth(9, 1, 1), bg: '#27496d', ac: '#ffb03b', card: 'light' },
  columbus: { n: 'Columbus Day and Indigenous Peoples’ Day', in: ['federal'], on: nth(10, 1, 2), bg: '#1f5a66', ac: '#f0a04b', card: 'light' },
  veterans: { n: 'Veterans Day', in: ['federal'], on: md(11, 11), bg: '#1d3a6e', ac: '#e5484d', card: 'light' },
  thanksgiving: { n: 'Thanksgiving', in: ['federal'], on: nth(11, 4, 4), bg: '#7a4a1e', ac: '#ffb03b', card: 'light' },
  christmas: { n: 'Christmas', in: ['federal', 'christian'], on: md(12, 24, 25), bg: '#1d5a38', ac: '#e5484d', card: 'light' },
  // Seasonal and cultural
  lunar: { n: 'Lunar New Year', in: ['more'], on: d => LUNAR[d.getFullYear() - 2026] === (d.getMonth() + 1) * 100 + d.getDate(), bg: '#9b1c1f', ac: '#ffd24a', card: 'light' },
  valentine: { n: 'Valentine’s Day', in: ['more'], on: md(2, 14), bg: '#8a2b52', ac: '#ff8fb3', card: 'light' },
  patrick: { n: 'St. Patrick’s Day', in: ['more'], on: md(3, 17), bg: '#1f6b3a', ac: '#ffc94d', card: 'light' },
  easter: { n: 'Easter', in: ['more', 'christian'], on: fromEaster(0), bg: '#6a4c93', ac: '#ffd166', card: 'light' },
  halloween: { n: 'Halloween', in: ['more'], on: md(10, 31), bg: '#3a1d4d', ac: '#ff8a1f', card: 'dark' },
  // Christian (Western dates)
  epiphany: { n: 'Epiphany', in: ['christian'], on: md(1, 6), bg: '#2c2f66', ac: '#ffd166', card: 'light' },
  ashwed: { n: 'Ash Wednesday', in: ['christian'], on: fromEaster(-46), bg: '#4a3a5e', ac: '#c9b6dd', card: 'light' },
  palm: { n: 'Palm Sunday', in: ['christian'], on: fromEaster(-7), bg: '#2f6b45', ac: '#f2c14e', card: 'light' },
  maundy: { n: 'Maundy Thursday', in: ['christian'], on: fromEaster(-3), bg: '#5b2a3a', ac: '#f0b95a', card: 'light' },
  goodfriday: { n: 'Good Friday', in: ['christian'], on: fromEaster(-2), bg: '#3a2530', ac: '#d98b7a', card: 'dark' },
  ascension: { n: 'Ascension Day', in: ['christian'], on: fromEaster(39), bg: '#2a5d8f', ac: '#ffe08a', card: 'light' },
  pentecost: { n: 'Pentecost', in: ['christian'], on: fromEaster(49), bg: '#8c2f2b', ac: '#ffb03b', card: 'light' },
  allsaints: { n: 'All Saints’ Day', in: ['christian'], on: md(11, 1), bg: '#3d4a6b', ac: '#ffd58a', card: 'light' },
  advent: { n: 'First Sunday of Advent', in: ['christian'], on: d => d.getDay() === 0 && (md(11, 27, 28, 29, 30)(d) || md(12, 1, 2, 3)(d)), bg: '#3b2a5e', ac: '#e9a8c0', card: 'light' },
  // Jewish
  tubishvat: { n: 'Tu BiShvat', in: ['jewish'], eve: true, on: hebrew('Shevat', 15), bg: '#35683f', ac: '#f5b6c8', card: 'light' },
  purim: { n: 'Purim', in: ['jewish'], eve: true, on: d => hebrew('Adar', 14)(d) || hebrew('Adar II', 14)(d), bg: '#6a2a7e', ac: '#ffd24a', card: 'light' },   // in Adar II when the year has two
  passover: { n: 'Passover', in: ['jewish'], eve: true, on: hebrew('Nisan', 15, 8), bg: '#1f5f86', ac: '#f0cf8a', card: 'light' },
  shavuot: { n: 'Shavuot', in: ['jewish'], eve: true, on: hebrew('Sivan', 6, 2), bg: '#3a6b4a', ac: '#f7c6d6', card: 'light' },
  tishabav: { n: 'Tisha B’Av', in: ['jewish'], eve: true, on: tishaBav, bg: '#3b3a44', ac: '#d8bd8a', card: 'dark' },
  roshhashanah: { n: 'Rosh Hashanah', in: ['jewish'], eve: true, on: hebrew('Tishri', 1, 2), bg: '#7d2b2b', ac: '#ffc04a', card: 'light' },
  yomkippur: { n: 'Yom Kippur', in: ['jewish'], eve: true, on: hebrew('Tishri', 10), bg: '#4b5f7a', ac: '#f3e6c0', card: 'light' },
  sukkot: { n: 'Sukkot', in: ['jewish'], eve: true, on: hebrew('Tishri', 15, 7), bg: '#4f5d23', ac: '#ffc94d', card: 'light' },
  simchat: { n: 'Shemini Atzeret and Simchat Torah', in: ['jewish'], eve: true, on: hebrew('Tishri', 22, 2), bg: '#27407e', ac: '#ffd24a', card: 'light' },
  hanukkah: { n: 'Hanukkah', in: ['jewish'], eve: true, on: hebrew('Kislev', 25, 8), bg: '#1d4e89', ac: '#cfd8e6', card: 'light' },
  // Muslim. Worked out with the Umm al-Qura calendar. A local moon sighting can be a day different.
  isra: { n: 'Isra and Mi’raj', in: ['muslim'], eve: true, on: islamic('7', 27), bg: '#23305f', ac: '#f2cf6b', card: 'light' },
  ramadan: { n: 'Ramadan begins', in: ['muslim'], eve: true, on: islamic('9', 1), bg: '#3a2a66', ac: '#f5c45e', card: 'light' },
  qadr: { n: 'Laylat al-Qadr', in: ['muslim'], eve: true, on: islamic('9', 27), bg: '#1b2a52', ac: '#e9d48a', card: 'dark' },
  eid: { n: 'Eid al-Fitr', in: ['muslim'], eve: true, on: islamic('10', 1), bg: '#14614f', ac: '#e9c46a', card: 'light' },
  arafah: { n: 'Day of Arafah', in: ['muslim'], eve: true, on: islamic('12', 9), bg: '#7a5330', ac: '#f6dfae', card: 'light' },
  adha: { n: 'Eid al-Adha', in: ['muslim'], eve: true, on: islamic('12', 10), bg: '#1f6b5a', ac: '#f2c14e', card: 'light' },
  islamicny: { n: 'Islamic New Year', in: ['muslim'], eve: true, on: islamic('1', 1), bg: '#2b4a7a', ac: '#f2d27a', card: 'light' },
  ashura: { n: 'Ashura', in: ['muslim'], eve: true, on: islamic('1', 10), bg: '#2f3b46', ac: '#c9b27a', card: 'dark' },
  mawlid: { n: 'Mawlid', in: ['muslim'], eve: true, on: islamic('3', 12), bg: '#17603a', ac: '#f0d070', card: 'light' },
  // Pagan (the Wheel of the Year)
  imbolc: { n: 'Imbolc', in: ['pagan'], on: md(2, 1, 2), bg: '#3c6b62', ac: '#ffe6a3', card: 'light' },
  ostara: { n: 'Ostara', in: ['pagan'], on: season(0), bg: '#4d7a3a', ac: '#f6b3cf', card: 'light' },
  beltane: { n: 'Beltane', in: ['pagan'], on: md(5, 1), bg: '#2d6b3c', ac: '#ff8a5c', card: 'light' },
  litha: { n: 'Litha', in: ['pagan'], on: season(1), bg: '#8a5a14', ac: '#ffd84a', card: 'light' },
  lughnasadh: { n: 'Lughnasadh', in: ['pagan'], on: md(8, 1), bg: '#7d5a1c', ac: '#ffd27a', card: 'light' },
  mabon: { n: 'Mabon', in: ['pagan'], on: season(2), bg: '#7a3420', ac: '#f0b040', card: 'light' },
  samhain: { n: 'Samhain', in: ['pagan'], on: d => md(10, 31)(d) || md(11, 1)(d), bg: '#33223f', ac: '#ff9a3d', card: 'dark' },
  yule: { n: 'Yule', in: ['pagan'], on: season(3), bg: '#1f4a3c', ac: '#ffc46b', card: 'light' },
};

/* ---------- What the wall asks ---------- */
const EVENING = 17;                        // days that begin the evening before start at 5 PM
const isOn = (h, d) => h.on(d) || !!h.eve && d.getHours() >= EVENING && h.on(later(d, 1));

/* May this holiday show? One of its categories has to be on, and it must not be switched off by itself. */
export const chosen = (id, s) => s.holidays && !s.holOff.includes(id) && HOLIDAYS[id].in.some(c => s.holCats[c]);

/* Every holiday this family celebrates at this moment, as a list of short names */
export const holidaysFor = (date, s) => s.holidays ? Object.keys(HOLIDAYS).filter(h => chosen(h, s) && isOn(HOLIDAYS[h], date)) : [];

/* Which one of them to draw. When two fall on the same day, they take turns, an hour each. */
export const takeTurns = (list, date) => list.length ? list[date.getHours() % list.length] : null;

/* How many Hanukkah candles to light: one more each night, starting at 5 PM the evening before the first day */
export const candlesFor = date => {
  const first = hebrew('Kislev', 25), evening = date.getHours() >= EVENING ? 1 : 0;
  for (let k = 0; k < 8; k++) if (first(later(date, -k))) return Math.min(8, k + 1 + evening);
  return 1;                                // the first evening
};

/* ---------- The family's choices ---------- */
export const DEFAULT_CATS = Object.fromEntries(Object.entries(CATEGORIES).map(([k, c]) => [k, c.on]));
export const inCategory = c => Object.keys(HOLIDAYS).filter(h => HOLIDAYS[h].in.includes(c));

/* Repairs the saved choices, and carries over the ones made before there were categories (0.17.0 and older).
   Back then Hanukkah and Eid had a switch of their own. Where one was on, only that holiday stays on. */
export function tidyHolidays(cats, off) {
  const list = Array.isArray(off) ? off.filter(x => typeof x === 'string') : null, out = { ...DEFAULT_CATS };
  if (cats && typeof cats === 'object' && !Array.isArray(cats)) {
    for (const c in out) if (typeof cats[c] === 'boolean') out[c] = cats[c];
    return { holCats: out, holOff: list || ['lunar'] };
  }
  const holOff = new Set(list || ['lunar', 'hanukkah', 'eid']);
  for (const [c, one] of [['jewish', 'hanukkah'], ['muslim', 'eid']]) {
    if (holOff.has(one)) holOff.delete(one);                                         // switched off then: the whole category is off now
    else { out[c] = true; for (const h of inCategory(c)) if (h !== one) holOff.add(h); }
  }
  return { holCats: out, holOff: [...holOff] };
}

/* Switches a category on or off. Switching it on brings back every holiday in it. */
export const setCategory = (s, c, on) => ({ holCats: { ...s.holCats, [c]: on }, holOff: on ? s.holOff.filter(h => !HOLIDAYS[h]?.in.includes(c)) : s.holOff });
