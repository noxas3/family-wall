/* ================= THE FAMILY WALL SCREEN =================
   Draws the wall and the phone settings page. It knows nothing about Home Assistant:
   it is handed plain data and calls simple functions, so the mockup and the real
   panel run exactly the same code.

   createWall(host, api, mode) returns { update(data, settings, locked), destroy() }
     mode      'wall' (the 24" screen) or 'phone' (settings only)
     api       save(settings), toggle(id), allOff(ids), snapshot(id), checkPin(pin),
               setPin(pin or null), pinHint (optional text),
               music(ids, play) plays or pauses HomePods, volume(ids, up) makes them louder or softer,
               photo(id) gives the address of one slideshow photo, loaded into memory,
               tick(list, key, done) ticks a to-do on or off, addTodo(list, text) adds one,
               watch(id or null) when a camera is opened or closed,
               phoneLink() gives the address for the QR code,
               newsRead() remembers that this person has read what's new,
               update {check(), install(), restart()} for the owner,
               support(hours) lets support in, or keeps them out with 0,
               login(id, keep) keeps a new login or switches it off, for the owner,
               openSetup(step) for the owner, with setupSteps() giving [{step, name, text}] to list,
               or setupHint (text) for everyone else
     data      see EMPTY below for the shape */
import { HomeDate as Date } from './zone.js';   // dates and times in the home's time zone
import { qrSvg } from './qr.js';
import { CSS } from './styles.js';
import { COND, createScene } from './scene.js';
import { moonPhase } from './moon.js';
import { spanBars, lateNight } from './spans.js';
import { nowPlaying } from './music.js';
import { createShow, nextEvent } from './photos.js';
import { dueText, left, onCard, onPage, personFor } from './todo.js';
import { CARDS, SIZES, arrange, choices, describe, divide, keep, move, resize, sizeOf, swap, tidyLayout, tidySizes } from './layout.js';
import { newsPage, newsPopup } from './news.js';
import { bars, wet } from './forecast.js';
import { supportBar, supportPage, loginBar, loginList } from './support.js';

export const EMPTY = {
  calOk: true,
  cond: 'partly', phase: 'day',          // which scene to draw, and day / sunset / night
  wx: null,                              // {t, text, hi, lo, rainUnit, days:[{ic, hi, lo, label, date}], hours:[{ic, temp, at}]}, see forecast.js for the rest
  alert: null,                           // {id, title, sub, scene}
  alertsOk: true, online: true, south: false,   // south: the home is below the equator
  people: [],                            // one per calendar: {id, name, color}
  events: [],                            // {p: person id, start: Date, end: Date, all: true/false, title}
  rooms: [],                             // {name, items:[{id, name, icon:'bulb'|'plug', on, ok}]}
  cams: [],                              // {id, name, src or art, when: Date|null, still: true/false}
  pods: [],                              // the HomePods, see findHomePods in music.js. Empty: no card.
  photos: null,                          // the slideshow's album: {from, title, ids, problem, busy, daily}. null: none connected.
  todos: [],                             // the to-do lists, see readList in todo.js, each with a color. Empty: no card.
  update: null,                          // see readUpdate in update.js. Owner only.
  running: '', news: null,               // the version that is running, and {at, due}: the notes this person has not read, see news.js
  support: null,                         // see support.js. mine: true when support is the one looking
  logins: [], owner: false,              // new logins: {id, name, admin, state}. owner: this person can decide
};

/* ---------- Homeowner choices and their starting values ---------- */
export const DEFAULTS = { look:'coast', custom:null, scene:'shore', fx:'full', view:'week', side:'left', column:'right', layout:null, sizes:{}, text:'normal', clock:'h12', title:'Family calendar',
  panels:{ weather:true, home:true, music:true, todo:true, photos:true }, photoIdle:'m5', photoEvery:'s30', photoCheck:'hour', camView:'tiles', hidden:[], favs:[], seasons:true, holidays:true, holOff:['hanukkah','lunar','eid'], takeover:true, sleep:true, from:22, to:6, people:{} };
export const OPT = { photoIdle:{off:'Never',m2:'2 minutes',m5:'5 minutes',m15:'15 minutes',m30:'30 minutes'}, photoEvery:{s15:'15 seconds',s30:'30 seconds',m1:'1 minute',m5:'5 minutes'}, photoCheck:{hour:'Every hour',day:'Once a day'}, camView:{tiles:'Pictures',button:'Button only',off:'Off'}, fx:{full:'Dramatic',calm:'Calm'}, scene:{shore:'Shore',hills:'Hills',peaks:'Mountains',forest:'Forest',prairie:'Prairie',desert:'Desert',bayou:'Bayou',jungle:'Jungle',polar:'Polar'}, view:{week:'Week',today:'Today and tomorrow'}, side:{left:'Left',right:'Right'}, column:{right:'Right',left:'Left'}, text:{normal:'Normal',large:'Large'}, clock:{h12:'12 hour',h24:'24 hour'} };
const seconds = v => +v.slice(1) * (v[0] === 'm' ? 60 : 1);       // turns the choices above into seconds: s30 is 30, m5 is 300
const PANELS = { weather:'Weather', home:'Smart home', music:'Now playing on HomePod', todo:'To-do' };
const LOOKS={coast:['Coast','#0b5f73','#ff7a59'],meadow:['Meadow','#2f7d4a','#ffd24a'],dusk:['Dusk','#38204e','#ffb35c'],night:['Night','#101815','#9be0b0'],custom:['Custom']};

/* ---------- Custom colors ----------
   The homeowner picks a background, a highlight and light or dark panels. Every other
   color is worked out from those, and nudged until the text on it is easy to read. */
const HEX = /^#[0-9a-f]{6}$/i, SWATCH = { bg: ['#0b5f73','#1d4e89','#2b3a67','#5a2a6e','#8a2b52','#8c2f2b','#7a4a1e','#4f5d23','#2f6b45','#3d4a50'], ac: ['#ff7a59','#ffb03b','#ffd24a','#b5d85a','#5fcf9a','#4cc9d6','#6ea8ff','#b590ff','#ff8fc0','#e8e2d6'] };
const nums = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
const blend = (a, b, k) => { const p = nums(a), q = nums(b); return hex(p.map((v, i) => v + (q[i] - v) * k)); };
const glow = h => { const [r, g, b] = nums(h).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const x = glow(a), y = glow(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const until = (c, toward, against, need) => { let k = 0, r = c; while (contrast(r, against) < need && k < 1) r = blend(c, toward, k += .04); return r; };   // shift a color until it can be read
const toHsl = h => { const [r, g, b] = nums(h).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), H = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [H * 60, s, l]; };
const fromHsl = (H, s, l) => hex([0, 8, 4].map(n => { const k = (n + H / 30) % 12, a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }));
export const customLook = c => {
  const gr = until(c.bg, '#000000', '#ffffff', 5), dark = c.card === 'dark', cd = dark ? until(blend(gr, '#0d1114', .45), '#000000', '#f3f7f8', 9) : blend('#ffffff', gr, .015), ik = dark ? '#f3f7f8' : until(blend(gr, '#0a1216', .6), '#000000', cd, 9);
  const deep = blend(c.ac, '#000000', .82);
  return { gr, og: '#ffffff', cd, ik, mu: until(blend(ik, cd, .3), ik, cd, 5), ln: blend(cd, ik, .16), ac: c.ac, ai: contrast(deep, c.ac) >= 4.5 ? deep : contrast('#ffffff', c.ac) >= 4.5 ? '#ffffff' : '#000000', h1: blend(gr, '#ffffff', .55), h2: blend(gr, '#ffffff', .24), h3: gr };
};
const IC={
 note:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/></svg>',
 play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.500v15a1 1 0 0 0 1.500.9l12-7.500a1 1 0 0 0 0-1.800l-12-7.500A1 1 0 0 0 7 4.500z"/></svg>',
 pause:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.500"/><rect x="14" y="4" width="5" height="16" rx="1.500"/></svg>',
 tick:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>',
 less:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
 more:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>',
 photo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.500" cy="9.500" r="1.500"/><path d="M4 18l6-6 4 4 2-2 4 4"/></svg>',
 cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="13" height="12" rx="3"/><path d="M15 11l7-4v10l-7-4z"/></svg>',
 bulb:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.500 14.500c-.6.6-.9 1.200-1 2h-5c-.1-.8-.4-1.400-1-2z"/></svg>',
 plug:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/></svg>',
 sun:'<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="9" fill="#ffd45c"/><path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.500 3.500M28.500 28.500L32 32M32 8l-3.500 3.500M11.500 28.500L8 32" stroke="#ffd45c" stroke-width="3" stroke-linecap="round"/></svg>',
 sunNight:'<svg viewBox="0 0 40 40"><path d="M25 5a15 15 0 1 0 10 22A13 13 0 0 1 25 5z" fill="#f4f1dc"/></svg>',
 cloudNight:'<svg viewBox="0 0 40 40"><path d="M27 4a9 9 0 1 0 9 13 9 9 0 0 1-9-13z" fill="#f4f1dc"/><path d="M11 34a7 7 0 0 1 0-14 9 9 0 0 1 17-1 7.500 7.500 0 0 1 1 15z" fill="#fff"/></svg>',
 cloud:'<svg viewBox="0 0 40 40"><circle cx="26" cy="14" r="7" fill="#ffd45c"/><path d="M11 32a7 7 0 0 1 0-14 9 9 0 0 1 17-1 7.500 7.500 0 0 1 1 15z" fill="#fff"/></svg>',
 gray:'<svg viewBox="0 0 40 40"><path d="M11 32a7 7 0 0 1 0-14 9 9 0 0 1 17-1 7.500 7.500 0 0 1 1 15z" fill="#fff"/></svg>',
 fog:'<svg viewBox="0 0 40 40"><path d="M6 12h22M12 20h22M6 28h26" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
 wind:'<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round"><path d="M4 15h20a5 5 0 1 0-5-5M4 22h27a5 5 0 1 1-5 5M4 29h13"/></svg>',
 storm:'<svg viewBox="0 0 40 40"><path d="M11 25a7 7 0 0 1 0-14 9 9 0 0 1 17-1 7.500 7.500 0 0 1 1 15z" fill="#fff"/><path d="M22 20l-8 11h6l-3 8 10-12h-6l4-7z" fill="#ffd45c"/></svg>',
 snow:'<svg viewBox="0 0 40 40" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M20 5v30M7 12.500l26 15M33 12.500l-26 15M15 7l5 5 5-5M15 33l5-5 5 5"/></svg>',
 tornado:'<svg viewBox="0 0 40 40" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M6 8h28M10 15h20M14 22h13M17 29h7M20 36h1"/></svg>',
 hurricane:'<svg viewBox="0 0 40 40"><path d="M31 3C17 3 8 10 8 20c0 6 4 11 10 12-3 3-6 4-9 5 14 0 23-7 23-17 0-6-4-11-10-12 3-3 6-4 9-5z" fill="#fff"/><circle cx="20" cy="20" r="5" fill="#c4161c"/></svg>',
 rain:'<svg viewBox="0 0 40 40"><path d="M11 26a7 7 0 0 1 0-14 9 9 0 0 1 17-1 7.500 7.500 0 0 1 1 15z" fill="#fff"/><path d="M13 30l-2 6M21 30l-2 6M29 30l-2 6" stroke="#9fdcf2" stroke-width="3" stroke-linecap="round"/></svg>'};
const HTML = `
<div id="view"><div id="size"><div id="wall" lang="en" data-look="coast">
  <div id="sup"></div>
  <section id="scene" aria-label="Clock and weather"><canvas id="sky" width="410" height="900" aria-hidden="true"></canvas><div id="clock"></div><div id="alert" role="alert" hidden></div><div id="wx"></div><button id="grow" aria-label="Show weather full screen"></button><div id="fc" hidden></div></section>
  <section id="main">
    <div id="cal"><header><h2 id="fam"></h2><div id="legend"></div><button id="gear" aria-label="Settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="6.500"/><circle cx="12" cy="12" r="2.200"/><path d="M12 2v3.500M12 18.500V22M2 12h3.500M18.500 12H22M4.930 4.930L7.400 7.400M16.600 16.600l2.470 2.470M4.930 19.070L7.400 16.600M16.600 7.400l2.470-2.470"/></svg></button></header><div id="days"></div></div>
    <div id="side"><button id="pics" aria-label="Show photos full screen"><div class="frames"></div><span hidden></span></button><div id="home"></div><div id="play" role="group" aria-label="Now playing"></div><div id="todo" role="group" aria-label="To-do"></div></div><div id="row"><div id="cams" role="group" aria-label="Cameras"></div></div>
    <div id="set" role="dialog" aria-label="Settings" hidden></div>
  </section>
  <button id="show" hidden aria-label="Back to the wall"><div class="frames"></div><div class="info"><b></b><span></span><i></i></div></button>
  <div id="live" hidden></div><div id="flash"></div><div id="net" role="status"></div>
  <button id="sleep" hidden aria-label="Wake the screen"></button>
</div></div></div>
<div id="phone"><div id="psup"></div><h1>Family wall settings</h1><p class="note">Changes show on the wall right away.</p><div id="ph"></div></div><dialog id="news" aria-labelledby="newsh"></dialog>`;

/* ---------- Small helpers ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');   // makes names and event titles safe to show
const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/* ---------- Holiday colors ----------
   on(date) says whether that date is the holiday. bg, ac and card work like custom colors.
   To add a holiday, copy a line. Moving holidays are worked out, except Lunar New Year, which is listed until 2040. */
const md = (m, ...days) => d => d.getMonth() === m - 1 && days.includes(d.getDate());
const easter = d => { const y = d.getFullYear(), a = y % 19, b = y / 100 | 0, c = y % 100, e = (19 * a + b - (b >> 2) - ((b - ((b + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30, f = (32 + 2 * (b % 4) + 2 * (c >> 2) - e - c % 4) % 7, g = e + f - 7 * ((a + 11 * e + 22 * f) / 451 | 0) + 114; return d.getMonth() + 1 === (g / 31 | 0) && d.getDate() === g % 31 + 1; };
/* Reads a date in another calendar, which browsers have built in */
const calendars = {}, inCalendar = (name, month, day) => d => { try { const f = calendars[name] ||= new Intl.DateTimeFormat('en-u-ca-' + name, { timeZone: 'UTC', month: name === 'hebrew' ? 'long' : 'numeric', day: 'numeric' }), p = Object.fromEntries(f.formatToParts(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)).map(x => [x.type, x.value])); return f.resolvedOptions().calendar === name && p.month === month && p.day === day; } catch (e) { return false; } };
/* Lunar New Year, 2026 to 2040, as month and day. Browsers can be a day off, so these are listed. */
const LUNAR = [217, 206, 126, 213, 203, 123, 211, 131, 219, 208, 128, 215, 204, 124, 212];
const kislev25 = inCalendar('hebrew', 'Kislev', '25');
export const HOLIDAYS = {
  newyear: { n: 'New Year', on: d => md(12, 31)(d) || md(1, 1)(d), bg: '#1c2340', ac: '#ffd24a', card: 'dark' },
  lunar: { n: 'Lunar New Year', on: d => LUNAR[d.getFullYear() - 2026] === (d.getMonth() + 1) * 100 + d.getDate(), bg: '#9b1c1f', ac: '#ffd24a', card: 'light' },
  valentine: { n: 'Valentine’s Day', on: md(2, 14), bg: '#8a2b52', ac: '#ff8fb3', card: 'light' },
  patrick: { n: 'St. Patrick’s Day', on: md(3, 17), bg: '#1f6b3a', ac: '#ffc94d', card: 'light' },
  eid: { n: 'Eid al-Fitr', on: inCalendar('islamic-umalqura', '10', '1'), bg: '#14614f', ac: '#e9c46a', card: 'light' },
  easter: { n: 'Easter', on: easter, bg: '#6a4c93', ac: '#ffd166', card: 'light' },
  memorial: { n: 'Memorial Day', on: d => d.getMonth() === 4 && d.getDay() === 1 && d.getDate() > 24, bg: '#1d3a6e', ac: '#e5484d', card: 'light' },
  juneteenth: { n: 'Juneteenth', on: md(6, 19), bg: '#8c1f28', ac: '#ffc94d', card: 'light' },
  july4: { n: 'Independence Day', on: md(7, 4), bg: '#1d3a6e', ac: '#e5484d', card: 'light' },
  halloween: { n: 'Halloween', on: md(10, 31), bg: '#3a1d4d', ac: '#ff8a1f', card: 'dark' },
  veterans: { n: 'Veterans Day', on: md(11, 11), bg: '#1d3a6e', ac: '#e5484d', card: 'light' },
  thanksgiving: { n: 'Thanksgiving', on: d => d.getMonth() === 10 && d.getDay() === 4 && d.getDate() > 21 && d.getDate() < 29, bg: '#7a4a1e', ac: '#ffb03b', card: 'light' },
  christmas: { n: 'Christmas', on: md(12, 24, 25), bg: '#1d5a38', ac: '#e5484d', card: 'light' },
  hanukkah: { n: 'Hanukkah', on: d => [0, 1, 2, 3, 4, 5, 6, 7].some(k => kislev25(new Date(d.getFullYear(), d.getMonth(), d.getDate() - k, 12))), bg: '#1d4e89', ac: '#cfd8e6', card: 'light' },
};
/* The holiday on this date, or null */
export const holidayFor = (date, s) => s.holidays && Object.keys(HOLIDAYS).find(h => !s.holOff.includes(h) && HOLIDAYS[h].on(date)) || null;

/* Keeps only saved choices that make sense, so one damaged value can never stop the wall from drawing */
const tidy = raw => {
  const s = structuredClone(DEFAULTS), r = raw && typeof raw === 'object' ? raw : {}, plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
  for (const [k, d] of Object.entries(DEFAULTS)) {
    const v = r[k];
    if (k === 'custom') { if (plain(v) && HEX.test(v.bg) && HEX.test(v.ac)) s.custom = { bg: v.bg, ac: v.ac, card: v.card === 'dark' ? 'dark' : 'light' }; }
    else if (k === 'layout') s.layout = tidyLayout(v);
    else if (k === 'sizes') s.sizes = tidySizes(v);
    else if (OPT[k] || k === 'look') { if (typeof v === 'string' && Object.hasOwn(OPT[k] || LOOKS, v)) s[k] = v; }
    else if (Array.isArray(d)) { if (Array.isArray(v)) s[k] = v.filter(x => typeof x === 'string'); }
    else if (k === 'panels') { if (plain(v)) for (const p in d) if (typeof v[p] === 'boolean') s.panels[p] = v[p]; }
    else if (k === 'people') { if (plain(v)) for (const [id, x] of Object.entries(v)) if (plain(x)) s.people[id] = { ...(typeof x.n === 'string' && { n: x.n }), ...(/^#[0-9a-f]{6}$/i.test(x.c) && { c: x.c }) }; }
    else if (typeof d === 'number') { if (Number.isInteger(v) && v >= 0 && v < 24) s[k] = v; }
    else if (typeof v === typeof d) s[k] = v;
  }
  if (s.look === 'custom' && !s.custom) s.look = DEFAULTS.look;
  if (r.camView === undefined && r.panels?.cameras === false) s.camView = 'off';   // saved before 0.3.2, when cameras were only on or off
  return s;
};
/* Changes part of the page only when it really is different */
const put = (el, html) => { if (el.shownHtml !== html) { el.innerHTML = html; el.shownHtml = html; } };

export function createWall(host, api, mode = 'wall') {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  let held = 0, owed = false;              // a finger is down, and a redraw is waiting for it to lift
  root.innerHTML = `<style>${CSS}</style>${HTML}`;
  const $ = i => root.getElementById(i);
  $('view').hidden = mode !== 'wall'; $('phone').hidden = mode !== 'phone';

  let S = structuredClone(DEFAULTS), D = EMPTY, locked = false, gone = false;
  let filter = new Set();                  // people hidden by tapping their name
  let tab = 'look', open = false, before = '', idle = 0;
  let pad = null;                          // PIN pad: {mode:'enter'|'new', digits, msg} or null
  let overlay = null;                      // {type:'cam', id, busy} | {type:'all'} | {type:'day', date} | {type:'todo'} | {type:'play'} | {type:'news'} or null
  let full = false, fullTimer = 0, takeover = null, seenAlert = null, wasFull = false;   // wasFull: someone had opened the weather before the alert did
  let showing = false, touched = Date.now();   // is the slideshow filling the screen, and when was the wall last touched
  let awakeUntil = 0, lastDay = new Date().getDate();

  /* ---------- Which colors to use right now ---------- */
  let memo = ['', null];                   // today's answer, so it is only worked out once
  const holiday = () => {
    if (HOLIDAYS[host.previewDay]) return S.holidays ? host.previewDay : null;
    const now = new Date(), key = [now.toDateString(), S.holidays, S.holOff].join();
    if (memo[0] !== key) memo = [key, holidayFor(now, S)];
    return memo[1];
  };

  /* How many Hanukkah candles to light: one more each night, starting at 5 PM */
  const candles = () => { const d = new Date(); let k = 0; while (k < 8 && !kislev25(new Date(d.getFullYear(), d.getMonth(), d.getDate() - k, 12))) k++; return k > 7 ? 8 : Math.min(8, k + (d.getHours() > 16 ? 2 : 1)); };

  /* ---------- Clock and dates ---------- */
  const clockText = d => { const h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'); return S.clock === 'h24' ? [`${h}:${m}`, ''] : [`${h % 12 || 12}:${m}`, h < 12 ? 'AM' : 'PM']; };
  const at = d => clockText(d).join(' ').trim();
  const ago = d => { if (!d) return ''; const now = new Date(); if (now - d < 90000) return 'Just now'; if (same(d, now)) return at(d); if (same(d, addDays(now, -1))) return `Yesterday ${at(d)}`; return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  const night = () => { if (!S.sleep || Date.now() < awakeUntil || open || overlay || D.alert?.scene) return false; const h = new Date().getHours(); return S.from > S.to ? h >= S.from || h < S.to : h >= S.from && h < S.to; };
  const tick = () => {
    if (mode !== 'wall') return;
    const now = new Date(), [a, b] = clockText(now);
    $('clock').innerHTML = `<b class="${a.length > 4 ? 'long' : ''}">${a}${b ? `<small>${b}</small>` : ''}</b><span>${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>`;
    $('sleep').innerHTML = `${a}<small>Tap to wake</small>`;
    $('sleep').hidden = !(night() || host.previewNight);
    popNews(now);
    slides(now);
    if (now.getDate() !== lastDay) { lastDay = now.getDate(); draw(); }          // move "Today" at midnight
  };

  /* ---------- What's new after an update ----------
     Pops up until someone taps Got it. The wall is always on, so the page also goes away when nobody has touched
     the wall for two minutes (see wake), and comes back at the next touch. It waits for three quiet seconds, so
     it never gets in the way of someone who is tapping. Alerts, the night screen and settings come first. */
  let newsDone = '';                       // the version whose notes were just closed here, before Home Assistant has answered
  const newsDue = () => api.newsRead && newsDone !== D.running && D.news?.due.length ? D.news.due : null;
  const newsHtml = due => newsPopup(due, D.news.at, api.update ? 'Updates' : 'What’s new');
  const popNews = now => {
    const quiet = now - touched;
    if (!newsDue() || quiet < 3000 || quiet > 110000 || held || overlay || open || full || showing || D.alert || !$('sleep').hidden) return;
    overlay = { type: 'news' }; drawOverlay(); wake(); root.querySelector('#live [data-act=newsok]')?.focus({ preventScroll: true });
  };
  const closeNews = () => { newsDone = D.running; api.newsRead().catch(() => {}); if (mode === 'wall') { overlay = null; drawOverlay(); } else $('news').close(); };   // if it was not saved, it shows once more after the next reload
  /* The same on a phone, over the settings */
  const phoneNews = () => {
    const box = $('news'), due = newsDue();
    if (!due) { if (box.open) box.close(); return; }
    putKeep(box, newsHtml(due)); if (!box.open) { box.showModal(); box.querySelector('[data-act=newsok]').focus({ preventScroll: true }); }
  };

  /* ---------- Photo slideshow ----------
     The photos show in a card. When nobody has touched the wall for a while they fill the screen, until the
     next touch. A weather alert, the night screen, settings and an open camera always come first. */
  const show = mode === 'wall' && api.photo ? createShow(api.photo) : null;
  const pictures = () => S.panels.photos || S.photoIdle !== 'off' ? D.photos?.ids || [] : [];
  const showOff = () => { if (showing) { showing = false; $('show').hidden = true; } };
  const slides = now => {
    if (!show) return;
    const ids = pictures(), blocked = !ids.length || !!D.alert || !!takeover || open || !!overlay || !$('sleep').hidden;
    if (blocked) showOff();
    else if (!showing && !full && S.photoIdle !== 'off' && now - touched > seconds(S.photoIdle) * 1000) showing = true;
    $('show').hidden = !showing;
    if (showing) {
      const [a, b] = clockText(now), e = nextEvent(D.events, now, filter), box = $('show').querySelector('.info');
      put(box.children[0], `${a}${b ? `<small>${b}</small>` : ''}`);
      put(box.children[1], `${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${D.wx ? ` · ${esc(D.wx.t)}°` : ''}`);
      put(box.children[2], e ? `<em style="--c:${esc(people().find(p => p.id === e.p)?.color || '#446')}"></em>${same(e.start, now) ? '' : 'Tomorrow '}${at(e.start)}, ${esc(e.title)}` : '');
    }
    // Load nothing while no one can see it
    const card = $('pics'), hidden = card.hidden || full || !!overlay || !$('sleep').hidden;
    show.tick(showing ? $('show').firstChild : hidden ? null : card.firstChild, ids, seconds(S.photoEvery));
  };

  /* ---------- The animated weather ---------- */
  const scene = mode === 'wall' ? createScene({ canvas: $('sky'), wall: $('wall'), clock: $('clock'), flash: $('flash') },
    () => ({ cond: takeover || D.cond, phase: D.phase, fx: S.fx, scene: holiday() || S.scene, candles: candles(), moon: moonPhase(new Date()), south: D.south, mph: D.mph, season: S.seasons && !holiday() ? D.season : null, paused: showing || !$('sleep').hidden || (!full && !!overlay) })) : null;
  const grow = on => { clearTimeout(fullTimer); if (!scene || (full === on && !takeover)) return; if (!on) takeover = null; full = on; $('wall').classList.toggle('full', on); $('grow').setAttribute('aria-label', on ? 'Back to calendar' : 'Show weather full screen'); drawForecast(true); scene.refresh(); scene.size(on ? 1600 : 410); };
  const alarm = () => {                    // a new severe alert takes over the screen for nine seconds
    const a = D.alert;
    if (takeover && a?.scene !== takeover) takeover = a?.scene || null;             // the storm ended or changed: show the real weather at once
    if (!a) { seenAlert = null; return; }
    showOff();                             // an alert is never hidden behind photos
    if (a.id === seenAlert) return; seenAlert = a.id;
    if (!a.scene) return;
    awakeUntil = Date.now() + 600000;      // wake a sleeping screen for ten minutes
    if (!S.takeover) return;
    if (open) closeSet(); overlay = null; drawOverlay(); if (!takeover) wasFull = full; takeover = a.scene; full = false; grow(true);
    fullTimer = setTimeout(() => { if (wasFull) { takeover = null; drawForecast(true); scene.refresh(); } else grow(false); }, 9000);   // then back to how the screen was
  };

  /* The next 24 hours and 10 days, while the weather fills the screen. A storm that has just taken over the screen keeps it to itself.
     fresh: it was just opened, so the hours start at now again. */
  const drawForecast = fresh => {
    const el = $('fc'), w = D.wx, on = full && !takeover && S.panels.weather && !!w && (w.days.length > 0 || w.hours?.length > 0);
    el.hidden = !on; $('wall').classList.toggle('fcon', on); if (!on) return;
    const hours = w.hours || [], days = w.days, range = bars(days), deg = v => v == null ? '–' : `${esc(v)}°`;
    const hourName = d => S.clock === 'h24' ? `${d.getHours()}:00` : `${d.getHours() % 12 || 12} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
    putKeep(el, `${hours.length ? `<section class="fch"><h3>Next ${hours.length} hours</h3><div id="hours" data-keep role="list" aria-label="Hourly forecast">${hours.map((h, i) => `<div role="listitem"><span>${h.at <= new Date() ? 'Now' : hourName(h.at)}</span>${IC[h.ic] || IC.cloud}<b>${deg(h.temp)}</b><small>${esc(wet(h, w.rainUnit))}</small></div>`).join('')}</div></section>` : ''}
      ${days.length ? `<section class="fcd"><h3>Next ${days.length} days</h3><div role="list" aria-label="Daily forecast">${days.map((d, i) => `<div role="listitem"><b>${esc(d.label)}</b><span>${d.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>${IC[d.ic] || IC.cloud}<small>${esc(wet(d, w.rainUnit))}</small><i>${deg(d.lo)}</i><u>${range[i] ? `<s style="--a:${range[i].from.toFixed(1)}%;--b:${(100 - range[i].to).toFixed(1)}%"></s>` : ''}</u><b>${deg(d.hi)}</b></div>`).join('')}</div></section>` : ''}
      <p><span>Tap anywhere to go back</span>${[...hours, ...days].some(x => x.more) ? '<span>Longer forecast: MET Norway, CC BY 4.0</span>' : ''}</p>`);
    if (fresh && $('hours')) $('hours').scrollLeft = 0;
  };

  /* ---------- Data after the homeowner's choices are applied ---------- */
  const people = () => D.people.map(p => ({ ...p, name: S.people[p.id]?.n || p.name, color: S.people[p.id]?.c || p.color }));
  const shown = id => !S.hidden.includes(id);
  const cams = () => D.cams.filter(c => shown(c.id));
  const favs = () => { const c = cams(), f = S.favs.map(id => c.find(x => x.id === id)).filter(Boolean); return f.length ? f.slice(0, 3) : c.slice(0, 3); };
  /* Lights and outlets that are not hidden, room by room */
  const lightRooms = () => D.rooms.map(r => ({ ...r, items: r.items.filter(d => shown(d.id)) })).filter(r => r.items.length);
  /* Which of the cards that can be moved have something to show, and where each one sits. The Layout page draws its picture from the same answer. */
  const cardsOn = () => ({ pics: S.panels.photos && !!D.photos && !!api.photo, home: S.panels.home && lightRooms().length > 0, play: S.panels.music && D.pods.some(p => shown(p.id)), todo: S.panels.todo && todos().length > 0, cams: S.camView !== 'off' && favs().length > 0 });
  /* The cards that can have a size. The slim camera button cannot. */
  const sizable = list => list.filter(c => c !== 'cams' || S.camView === 'tiles');
  const places = () => arrange(S.layout, cardsOn(), S.camView === 'tiles');
  const dayEvents = d => { const a = addDays(d, 0), b = addDays(d, 1); return D.events.filter(e => !filter.has(e.p) && e.start < b && (e.end > a || (+e.end === +e.start && e.start >= a))).sort((x, y) => y.all - x.all || x.start - y.start); };

  /* ---------- Draw the wall ---------- */
  /* cut adds a flat edge where an event goes on past the days shown: ' cutl', ' cutr' or both */
  const evLook = (e, ps, cut) => `${!e.all && e.end < new Date() ? ' past' : ''}${cut}" style="--c:${esc(ps.find(p => p.id === e.p)?.color || '#446')}`;
  const cuts = (before, after) => (before ? ' cutl' : '') + (after ? ' cutr' : '');
  const evHtml = (e, d, ps, cut = '') => `<div class="ev${evLook(e, ps, cut)}"><small>${e.all ? 'All day' : e.start < addDays(d, 0) ? 'Continues' : at(e.start)}</small>${esc(e.title)}</div>`;
  /* An event over several days: one bar across all of them. Taps go through to the day underneath. */
  const barHtml = (b, ps) => `<div class="bar${evLook(b.e, ps, cuts(b.before, b.after))};grid-column:${b.from + 1}/${b.to + 2};grid-row:${b.lane + 1}">${b.e.all || b.before ? '' : `<small>${at(b.e.start)}</small> `}${esc(b.e.title)}</div>`;
  const camHtml = (c, big) => `<button class="cam" data-cam="${esc(c.id)}" aria-label="Open ${esc(c.name)} camera">${c.src ? `<img src="${esc(c.src)}" alt="">` : c.art || '<div class="none">No picture yet</div>'}<span>${esc(c.name)}${c.when ? `<small>${ago(c.when)}</small>` : ''}</span></button>`;
  /* One song on the HomePod card. The volume number is filled in afterward, so a tap on it never reloads the cover. */
  const songHtml = r => { const ids = esc(r.ids.join()), where = esc(r.rooms.join(', ')), title = esc(r.title || 'Playing'); return `<div class="song"><div class="art">${IC.note}${r.art ? `<img src="${esc(r.art)}" alt="">` : ''}</div><div class="what"><b>${title}</b>${r.by ? `<span>${esc(r.by)}</span>` : ''}<small>${r.playing ? '' : 'Paused, '}${where}</small></div>
    ${r.canPlay || r.canVolume ? `<div class="keysm">${r.canPlay ? `<button class="go" data-music="${ids}" data-play="${r.playing ? 0 : 1}" aria-label="${r.playing ? 'Pause' : 'Play'} ${title}, ${where}">${r.playing ? IC.pause : IC.play}</button>` : ''}${r.canVolume ? `<button data-vol="${ids}" data-up="0" aria-label="Quieter, ${where}">${IC.less}</button><output aria-label="Volume, ${where}"></output><button data-vol="${ids}" data-up="1" aria-label="Louder, ${where}">${IC.more}</button>` : ''}</div>` : ''}</div>`; };
  /* The HomePod card. It is hidden when there is no HomePod, or when the card is switched off. */
  const drawMusic = () => {
    const el = $('play'), pods = D.pods.filter(p => shown(p.id)), on = S.panels.music && pods.length > 0; el.hidden = !on; if (!on) return;
    putSongs(el, pods);
  };
  /* Every song, or a line that says why there is none. The card and the big view both use this. */
  const putSongs = (el, pods, wrap = html => html) => {
    const rows = nowPlaying(pods), away = pods.every(p => p.state === 'unavailable');
    putKeep(el, wrap(rows.map(songHtml).join('') || `<div class="song quiet"><div class="art">${IC.note}</div><div class="what"><b>${away ? 'HomePod is offline' : 'Nothing playing'}</b>${away ? '' : '<small>HomePod</small>'}</div></div>`, rows.length));
    el.querySelectorAll('.song').forEach((x, i) => { const out = x.querySelector('output'), v = rows[i]?.volume; if (out) out.textContent = v == null ? 'Volume' : `${v}%`; });
  };
  /* The to-do lists with the homeowner's names and colors. A list named after a person gets that person's color. */
  const allTodos = () => { const ps = people(); return D.todos.map(t => { const name = S.people[t.id]?.n || t.name; return { ...t, name, color: S.people[t.id]?.c || personFor(name, ps)?.color || t.color }; }); };
  const todos = () => allTodos().filter(t => shown(t.id));
  /* One to-do. A tap anywhere on it ticks it off, and another tap brings it back. */
  const todoHtml = (t, x) => { const d = x.done ? null : dueText(x.due, new Date(), at); return `<button class="td${x.done ? ' done' : ''}" role="checkbox" aria-checked="${x.done}" data-todo="${esc(t.id)}" data-key="${esc(x.key)}"${t.canTick ? '' : ' disabled'}><i>${x.done ? IC.tick : ''}</i><span>${esc(x.text)}${d ? `<small${d.late ? ' class="late"' : ''}>${d.late ? 'Late: ' : ''}${esc(d.text)}</small>` : ''}</span></button>`; };
  const todoNone = t => `<p>${!t.ok ? 'Not available right now' : t.loading ? 'Loading…' : t.items.length ? 'All done!' : 'Nothing to do'}</p>`;
  const todoList = (t, items) => `<section style="--c:${esc(t.color)}"><h3><span>${esc(t.name)}</span>${left(t) ? `<b aria-label="${left(t)} left">${left(t)}</b>` : ''}</h3>${items.map(x => todoHtml(t, x)).join('') || todoNone(t)}</section>`;
  /* Changes a part that scrolls without losing its place */
  const putKeep = (el, html) => { const y = [...el.querySelectorAll('[data-keep]')].map(x => [x.scrollTop, x.scrollLeft]); put(el, html); el.querySelectorAll('[data-keep]').forEach((x, i) => { if (y[i]) [x.scrollTop, x.scrollLeft] = y[i]; }); };
  /* The to-do card. It is hidden when no list is chosen in setup, or when the card is switched off. */
  const drawTodo = () => {
    const el = $('todo'), list = todos(), on = S.panels.todo && list.length > 0; el.hidden = !on; if (!on) return;
    putKeep(el, `<button class="tdh" data-act="todos" aria-label="To-do, show every list">To-do<span>See all</span></button><div class="tds" data-keep>${list.map(t => todoList(t, onCard(t))).join('')}</div>`);
  };
  const drawWall = () => {
    const w = $('wall'), pn = S.panels, now = new Date();
    w.dataset.look = S.look; const party = HOLIDAYS[holiday()], own = party ? customLook(party) : S.look === 'custom' && customLook(S.custom);
    for (const k of ['gr', 'og', 'cd', 'ik', 'mu', 'ln', 'ac', 'ai', 'h1', 'h2', 'h3']) own ? w.style.setProperty('--' + k, own[k]) : w.style.removeProperty('--' + k);
    w.classList.toggle('big', S.text === 'large'); w.classList.toggle('flip', S.side === 'right');
    scene.refresh(); tick();
    // Weather numbers and alerts. Alerts always show, even when the weather panel is off.
    $('wx').hidden = !pn.weather;
    put($('wx'), D.wx ? `<div class="now"><b>${esc(D.wx.t)}°</b><span>${esc(D.wx.text)}${D.wx.hi != null ? `<br>High ${esc(D.wx.hi)}°${D.wx.lo != null ? `, low ${esc(D.wx.lo)}°` : ''}` : D.wx.lo != null ? `<br>Low ${esc(D.wx.lo)}°` : ''}</span></div><div class="days">${D.wx.days.slice(0, 5).map(x => `<div>${esc(x.label)}${IC[x.ic] || IC.cloud}${esc(x.hi ?? '–')}° <i>${x.lo != null ? esc(x.lo) + '°' : ''}</i></div>`).join('')}</div>` : '<div class="now"><span>Weather is not available right now</span></div>');
    drawForecast();
    $('alert').hidden = !D.alert;
    if (D.alert) put($('alert'), `${esc(D.alert.title)}<span>${esc(D.alert.sub)}</span>`);
    $('net').textContent = !D.online ? 'Reconnecting…' : !D.calOk ? 'A calendar is not answering. Trying again soon.' : !D.alertsOk ? 'Storm alerts are offline. Use your phone or weather radio.' : '';
    // Calendar
    const ps = people(), n = S.view === 'week' ? 7 : 2, big = S.text === 'large', box = $('days');
    $('fam').textContent = S.title || 'Calendar';
    put($('legend'), ps.map(p => `<button class="who${filter.has(p.id) ? ' off' : ''}" data-who="${esc(p.id)}" aria-pressed="${!filter.has(p.id)}" style="--c:${esc(p.color)}"><span>${esc(p.name)}</span></button>`).join(''));
    box.className = n === 7 ? '' : 'agenda';
    box.style.gridTemplateColumns = n === 7 ? 'minmax(0,1.35fr) repeat(6,minmax(0,1fr))' : 'repeat(2,minmax(0,1fr))';
    // Events over several days are bars across the top. Everything else goes inside its own day.
    const days = Array.from({ length: n }, (_, i) => { const d = addDays(now, i); return { d, start: addDays(d, 0), end: addDays(d, 1), list: dayEvents(d) }; });
    const { bars, lanes } = spanBars(days), inBar = new Set(bars.map(b => b.e));
    put(box, days.map(({ d, start, end, list }, i) => {
      const all = list.filter(e => !inBar.has(e)), left = all.filter(e => e.all || e.end >= now), over = all.filter(e => !left.includes(e));
      const ev = [...over.slice(0, Math.max(0, 14 - left.length)), ...left.slice(0, 14)].sort((a, b) => all.indexOf(a) - all.indexOf(b));      // what is still to come goes first
      const cut = e => lateNight(e) ? '' : cuts(!i && e.start < start, i === n - 1 && e.end > end);
      return `<button class="day${i ? '' : ' today'}" data-day="${i}" style="grid-area:1/${i + 1}"><h3>${i ? d.toLocaleDateString('en-US', { weekday: n === 7 ? 'short' : 'long' }) : 'Today'}<b>${d.getDate()}</b></h3>${lanes[i] ? `<div class="lanes" style="--k:${lanes[i]}"></div>` : ''}${ev.map(e => evHtml(e, d, ps, cut(e))).join('')}<div class="more" data-extra="${all.length - ev.length}" hidden></div></button>`;
    }).join('') + (bars.length ? `<div class="spans">${bars.map(b => barHtml(b, ps)).join('')}</div>` : ''));
    // Put each card in its area, in the chosen order. A card is only moved when its place really changed.
    const on = cardsOn(), { col, row, strip } = places(), main = $('main'), side = $('side'), under = $('row');
    for (const [area, cards] of [[side, col], [under, row]]) cards.forEach((c, i) => { if (area.children[i] !== $(c)) area.insertBefore($(c), area.children[i] || null); });
    const column = col.length > 0 && !strip, has = c => col.includes(c), bar = S.camView === 'button';       // bar: one slim button instead of camera pictures
    const slim = row.every(c => c === 'play' || (c === 'cams' && bar));        // only music or the camera button: the row can be low
    side.hidden = !col.length; under.hidden = !row.length;
    main.classList.toggle('nohome', !column); main.classList.toggle('left', column && S.column === 'left');
    side.classList.toggle('strip', strip); under.classList.toggle('slim', slim); under.classList.toggle('one', row.length === 1);
    side.classList.toggle('tune', col.join() === 'play' && !strip);           // music alone in the column fills it
    side.classList.toggle('both', has('home') && has('todo'));                 // two long lists share the height
    side.classList.toggle('crowd', col.length > 2 && row.length > 0);          // three cards in the shorter column
    side.classList.toggle('loose', !has('home') && !has('todo'));              // no list to fill the height, so another card grows
    // Card sizes. An area where every card is Medium keeps the rules above. The low row and the music strip have their own look for each size.
    const parts = { col: strip ? null : divide('col', sizable(col), S.sizes), row: slim ? null : divide('row', sizable(row), S.sizes) }, size = c => sizeOf(S.sizes, c);
    for (const c in CARDS) { $(c).dataset.sz = size(c); $(c).style.setProperty('--part', (parts.col?.part[c] ?? parts.row?.part[c] ?? 1).toFixed(3)); }
    side.classList.toggle('sized', !!parts.col); under.classList.toggle('sized', !!parts.row);
    side.classList.toggle('hug', has('home') && has('todo') && size('home') !== 'l' && size('todo') !== 's');   // a short list of lights leaves the rest to the to-dos
    main.style.setProperty('--side', `${parts.col?.span || 300}px`); main.style.setProperty('--row', `${parts.row?.span || 212}px`);
    // Lights and outlets
    const rooms = lightRooms(), y = $('rooms')?.scrollTop || 0, x = $('rooms')?.scrollLeft || 0;
    $('home').hidden = !on.home;
    put($('home'), rooms.length ? `<div id="rooms">${rooms.map(r => `<h3>${esc(r.name)}</h3>${r.items.map(d => `<button class="dev${d.on ? ' on' : ''}${d.ok ? '' : ' gone'}" data-dev="${esc(d.id)}" aria-pressed="${d.on}"${d.ok ? '' : ' disabled'}>${IC[d.icon]}<span>${esc(d.name)}</span><i>${d.ok ? d.on ? 'On' : 'Off' : 'Offline'}</i></button>`).join('')}`).join('')}</div><button id="off">All off</button>` : '');
    if ($('rooms')) { $('rooms').scrollTop = y; $('rooms').scrollLeft = x; }
    // The photo card
    $('pics').hidden = !on.pics;
    if (on.pics) { const say = $('pics').lastChild, none = !D.photos.ids.length; say.hidden = !none; if (none) say.textContent = D.photos.problem ? 'Photos are not available. See Settings, then Photos.' : D.photos.busy ? 'Getting your photos…' : 'No photos in the album yet'; }
    drawTodo(); drawMusic();
    // Favorite cameras, plus a button when there are more. Two pictures instead of three when the row is shared by three cards.
    // With chosen sizes, as many pictures as fit without getting tiny: the row is about 1100 pixels wide.
    const inRow = row.includes('cams'), fit = size('cams') === 's' ? 1 : inRow && parts.row ? Math.max(1, Math.min(3, Math.floor((parts.row.part.cams * 1100 - 110) / 170))) : inRow && row.length > 2 ? 2 : 3;
    const f = favs().slice(0, fit), more = cams().length > f.length, narrow = size('cams') === 's' || row.length > 2;
    $('cams').hidden = !on.cams; $('cams').classList.toggle('bar', bar);
    $('cams').style.gridTemplateColumns = bar || (!inRow && size('cams') !== 's') ? 'minmax(0,1fr)' : `repeat(${f.length || 1},minmax(0,1fr))${more ? !inRow ? ' 96px' : narrow ? ' 110px' : ' 150px' : ''}`;
    put($('cams'), bar ? `<button class="allc" data-act="allcams">${IC.cam}Show cameras</button>` : f.map(c => camHtml(c)).join('') + (more ? `<button class="allc" data-act="allcams">All ${cams().length} cameras</button>` : ''));
    drawBar();                             // before measuring, because the bar makes the calendar shorter
    const layout = [$('wall').className, box.shownHtml, big, column, row, slim, JSON.stringify(S.sizes), (strip || slim) && on.play && $('play').shownHtml].join('|');
    if (box.fitted !== layout) { box.fitted = layout; fitDays(box); }
    drawOverlay(); sheet();
  };
  /* Show as many events as really fit in each day. Events that are over go first, then the latest ones. */
  const fitDays = box => { for (const day of box.querySelectorAll('.day')) {
    const ev = [...day.querySelectorAll('.ev')], more = day.querySelector('.more'), past = ev.filter(x => x.classList.contains('past')), extra = +more.dataset.extra; let out = extra;
    for (const x of ev) x.hidden = false; more.hidden = !extra;
    const over = () => day.scrollHeight > day.clientHeight + 1, say = () => { more.hidden = !out; more.textContent = out > extra + past.length || extra ? `+${out} more` : `+${out} earlier`; }; say();
    for (const x of [...past, ...ev.filter(x => !past.includes(x)).reverse()]) { if (!over()) break; x.hidden = true; out++; say(); }
  } };
  document.fonts?.ready.then(() => { if (!gone && mode === 'wall') { $('days').fitted = ''; draw(); } });

  /* ---------- Things that open over the wall ---------- */
  const drawOverlay = () => {
    if (overlay?.type !== 'cam') api.watch?.(null);
    const el = $('live'); el.hidden = !overlay; if (!['todo', 'play', 'news'].includes(overlay?.type)) el.shownHtml = null; if (!overlay) { el.innerHTML = ''; return; }
    const close = '<button id="shut">Close</button>';
    if (overlay.type === 'cam') { const c = D.cams.find(x => x.id === overlay.id); if (!c) { overlay = null; return drawOverlay(); } el.innerHTML = `${camHtml(c)}${overlay.busy ? `<div class="busy" role="status">${esc(overlay.busy)}</div>` : ''}${close}`; }
    else if (overlay.type === 'all') { const c = cams(), k = c.length > 4 ? (c.length > 9 ? 4 : 3) : 2, rows = Math.ceil(c.length / k); el.innerHTML = `<div class="grid" style="--n:${k};--h:${Math.min(380, Math.floor((760 - 18 * (rows - 1)) / rows))}px">${c.map(x => camHtml(x)).join('')}</div>${close}`; }
    else if (overlay.type === 'news') { const due = newsDue(); if (!due) { overlay = null; return drawOverlay(); } putKeep(el, `<div class="sheet newsp" role="dialog" aria-labelledby="newsh">${newsHtml(due)}</div>`); return; }
    else if (overlay.type === 'todo') { const list = todos(); if (!list.length) { overlay = null; return drawOverlay(); }
      putKeep(el, `<div class="sheet todos"><h2>To-do</h2><div class="cols" data-keep>${list.map(t => `<div data-keep>${todoList(t, onPage(t))}</div>`).join('')}</div><p class="empty">To add something, open Family wall on a phone, or To-do lists in the Home Assistant app.</p></div>${close}`); return; }
    else if (overlay.type === 'play') { const pods = D.pods.filter(p => shown(p.id)); if (!S.panels.music || !pods.length) { overlay = null; return drawOverlay(); }
      putSongs(el, pods, (html, n) => `<div class="sheet nowp${n > 1 ? ' many' : ''}" role="group" aria-label="Now playing" data-keep>${html}</div>${close}`); return; }   // one song is drawn very large, several share the space
    else { const d = addDays(new Date(), overlay.day), ev = dayEvents(d), ps = people(); el.innerHTML = `<div class="sheet"><h2>${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</h2>${ev.map(e => evHtml(e, d, ps)).join('') || '<p class="empty">Nothing planned</p>'}</div>${close}`; }
  };
  const openCam = async id => {
    const from = overlay?.type === 'all'; api.watch?.(id); overlay = { type: 'cam', id, from }; const mine = overlay, c = D.cams.find(x => x.id === id);
    if (c?.still) overlay.busy = 'Getting a new picture…';
    drawOverlay(); $('shut').focus({ preventScroll: true });
    if (!c?.still) return;
    let msg = '';
    try { msg = await api.snapshot(id) || ''; } catch (e) { msg = 'No new picture. Showing the last one.'; }
    if (overlay === mine && !gone) { mine.busy = msg; drawOverlay(); if (msg) setTimeout(() => { if (overlay === mine) { mine.busy = ''; drawOverlay(); } }, 5000); }
  };

  /* ---------- Settings pages. Written once, used on the wall and on phones ---------- */
  const seg = (k, o) => `<div class="row">${Object.entries(o).map(([v, t]) => `<button class="b" data-set="${k}" data-v="${v}" aria-pressed="${S[k] === v}">${t}</button>`).join('')}</div>`;
  const grp = (t, h, note = '') => `<div class="grp">${t ? `<h3>${t}</h3>` : ''}${h}${note ? `<p>${note}</p>` : ''}</div>`;
  const sw = (attr, on, t, sub = '') => `<button role="switch" aria-checked="${on}" ${attr}><span>${esc(t)}${sub ? ` <small>${esc(sub)}</small>` : ''}</span></button>`;
  const hr = h => S.clock === 'h24' ? `${h}:00` : `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`;
  const hours = (k, t, a, b) => `<label class="f">${t}<select class="in" id="in-${k}" data-in="${k}">${Array.from({ length: b - a + 1 }, (_, i) => `<option value="${a + i}"${S[k] === a + i ? ' selected' : ''}>${hr(a + i)}</option>`).join('')}</select></label>`;
  const padHtml = () => `<div class="pin"><h2>${pad.mode === 'new' ? 'Choose a 4-digit PIN' : 'Enter your PIN'}</h2><div class="dots" aria-label="${pad.digits.length} of 4 digits entered">${[0, 1, 2, 3].map(i => `<i class="${i < pad.digits.length ? 'on' : ''}"></i>`).join('')}</div><p role="status">${esc(pad.msg || api.pinHint || '')}</p><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button class="t" data-act="padcancel">Cancel</button><button data-k="0">0</button><button class="t" data-k="x">Delete</button></div></div>`;
  /* One color: ready-made swatches, two sliders that work well by touch, and the device's own picker */
  const tone = (k, t) => { const c = S.custom[k], [H, , l] = toHsl(c), lo = k === 'bg' ? 8 : 35, hi = k === 'bg' ? 40 : 80; return grp(t, `<div class="sws">${SWATCH[k].map((x, i) => `<button class="swa" data-cust="${k}" data-v="${x}" aria-label="${t} color ${i + 1}" aria-pressed="${x === c}" style="--c:${x}"></button>`).join('')}<input type="color" id="in-x${k}" data-tone="${k}:x" aria-label="Exact ${t.toLowerCase()} color" value="${c}"></div>
    <label class="f">Color<input type="range" class="hue" id="in-h${k}" data-tone="${k}:h" min="0" max="359" value="${Math.round(H)}"></label><label class="f">Brightness<input type="range" id="in-l${k}" data-tone="${k}:l" min="${lo}" max="${hi}" value="${Math.round(l * 100)}"></label>`); };
  const custom = () => S.look !== 'custom' ? '' : `<div class="cust">${tone('bg', 'Background')}${tone('ac', 'Highlight')}${grp('Panels', `<div class="row">${[['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => `<button class="b" data-cust="card" data-v="${v}" aria-pressed="${S.custom.card === v}">${t}</button>`).join('')}</div>`, 'Very bright backgrounds are darkened a little so the weather stays readable.')}</div>`;
  let pickHols = false;                    // is the list of holidays open?
  /* One sentence about what the plants are doing, for the seasons switch */
  const CHANGES = ['hills', 'peaks', 'forest', 'prairie', 'bayou'], plantsNow = () => {
    const y = D.season; if (!S.seasons) return 'The plants look like summer all year.';
    if (!CHANGES.includes(S.scene)) return `${OPT.scene[S.scene]} looks the same all year, as it does in real life. Hills, Mountains, Forest, Prairie and Bayou change.`;
    return 'Trees and grass follow the real temperatures in your area, not the calendar.' + (!y ? '' : ` Right now: ${y.leaf < .1 ? 'the trees are bare' : y.bloom > .4 ? 'the trees are in blossom' : y.leaf < .9 && y.young > 0 ? 'new leaves are opening' : y.turn > .75 ? 'fall color is at its peak' : y.turn > .15 ? 'the leaves are turning' : 'the trees are green'}.`);
  };
  /* ---------- The Layout page ----------
     A small picture of the wall. Tap a card to pick it up, then tap one of the dashed spots to put it there,
     or choose a size. The picture shows a new size right away, without the dashed spots so it looks like the wall will,
     and the wall changes when the size is kept.
     picked: the card in hand. trial: the size being tried for it, or null. moved: the card that was just put down. laySay: what happened, in words. layBack: how it was before. */
  let picked = null, trial = null, moved = null, laySay = '', layBack = null;
  const NAMES = { ...CARDS, clock: 'Clock and weather', cal: 'Calendar' }, ICONS = { pics: IC.photo, home: IC.bulb, play: IC.note, todo: IC.tick, cams: IC.cam, clock: '', cal: '' };
  const THEM = c => ['pics', 'home', 'cams'].includes(c) ? 'them' : 'it';
  const layoutPage = () => {
    if (Object.hasOwn(CARDS, picked || '') && !cardsOn()[picked]) picked = trial = null;       // it was switched off somewhere else meanwhile
    const now = places(), column = now.col.length > 0 && !now.strip, movable = Object.hasOwn(CARDS, picked || ''), can = movable && !trial ? choices(now, picked) : { spots: { col: [], row: [] }, swaps: [] };
    // The sizes to show in the picture: the saved ones, and the one being tried. A resized area is divided the way the wall will do it.
    const sizes = trial ? resize(S.sizes, picked, trial) : S.sizes, low = now.row.every(c => !sizable([c]).length || c === 'play');
    const parts = { col: now.strip ? null : divide('col', sizable(now.col), sizes), row: low ? null : divide('row', sizable(now.row), sizes) };
    const grow = c => { const p = parts.col?.part[c] ?? parts.row?.part[c]; return p ? ` style="flex-grow:${(p * 10).toFixed(2)}"` : ''; }, much = k => parts[k] ? ` z${parts[k].size}` : '';
    // One card in the picture. While another card is being moved, a card in a full area offers to trade places.
    const card = c => { const trade = can.swaps.includes(c), state = c === picked ? ' up' : trade ? ' trade' : c === moved ? ' new' : '';
      return `<button class="mc${state}"${grow(c)} data-card="${c}" ${trade ? `data-trade="1" aria-label="Swap ${NAMES[picked]} with ${NAMES[c]}"` : `aria-pressed="${c === picked}"`}>${ICONS[c]}<span>${c === 'clock' && mode === 'phone' ? 'Clock' : NAMES[c]}${trade ? '<small>Swap</small>' : ''}</span></button>`; };
    const spot = (to, label) => `<button class="spot" data-spot="${to}" aria-label="${label}">Here</button>`;
    // The cards of one area, with the free spots between them
    const area = (k, cards) => { let n = 0, html = '', others = cards.filter(c => c !== picked).length; const gap = () => { if (can.spots[k].includes(n)) html += spot(`${k}:${n}`, `Put ${NAMES[picked]} ${k === 'col' ? 'beside' : 'under'} the calendar, place ${n + 1} of ${others + 1}`); };
      for (const c of cards) if (c === picked) html += card(c); else { gap(); html += card(c); n++; } gap(); return html; };
    // The clock and the calendar only change sides
    const flip = (who, k) => picked === who ? spot(k, `Put the ${NAMES[who].toLowerCase()} on the ${S[k] === (k === 'side' ? 'left' : 'right') ? 'right' : 'left'}`) : '';
    const strip = `<div class="mstrip">${card('clock')}</div>`, clockTo = flip('clock', 'side'), side = area('col', now.strip ? [] : now.col), under = area('row', now.row);
    const colHtml = side ? `<div class="mcol${much('col')}">${side}</div>` : '', calHtml = `<div class="mcal">${card('cal')}</div>`, calTo = column ? flip('cal', 'column') : '', sides = S.column === 'left' ? [calTo, colHtml, calHtml] : [calHtml, colHtml, calTo];
    const mid = `<div class="mmain"><div class="mtop">${sides.join('')}</div>${now.strip ? `<div class="mrow">${card('play')}</div>` : ''}${under ? `<div class="mrow${much('row')}">${under}</div>` : ''}</div>`;
    const canSize = movable && sizable([picked]).length > 0;
    const say = !picked ? laySay || 'Tap the card you want to move or resize.' : picked === 'cal' && !column ? 'The calendar fills the space the other cards leave free. Move the other cards instead.'
      : trial ? `This is <b>${NAMES[picked]}</b> in <b>${SIZES[trial]}</b>. The wall changes when you tap Keep this size.`
      : `<b>${NAMES[picked]}</b>: tap a dashed spot to move ${THEM(picked)} there${can.swaps.length ? ', or a card marked Swap to trade places' : ''}.${canSize ? ' Or choose a size below.' : movable ? ' The camera button has only one size.' : ''}`;
    // The three sizes, for the card in hand
    const sizeRow = canSize ? `<div class="msize" role="group" aria-label="Size of ${NAMES[picked]}"><b>Size</b>${Object.entries(SIZES).map(([v, t]) => `<button class="b" data-size="${v}" aria-pressed="${sizeOf(sizes, picked) === v}">${t}</button>`).join('')}</div>` : '';
    const off = Object.entries(cardsOn()).filter(([, v]) => !v).map(([c]) => CARDS[c]), own = S.layout || Object.keys(S.sizes).length || S.side !== DEFAULTS.side || S.column !== DEFAULTS.column;
    return grp('Choose where the cards sit and how big they are', `<p class="msay" role="status">${say}</p><div class="map" role="group" aria-label="Picture of the wall">${S.side === 'right' ? clockTo + mid + strip : strip + mid + clockTo}</div>${sizeRow}
      <div class="row">${trial ? '<button class="b go" data-act="laysize">Keep this size</button>' : ''}${picked ? '<button class="b" data-act="laycancel">Cancel</button>' : layBack ? '<button class="b" data-act="layback">Undo this change</button>' : ''}${own && !picked ? '<button class="b" data-act="laystd">Use the standard layout</button>' : ''}</div>`,
      off.length ? `Not on the wall now: ${off.join(', ')}. Cards show here once they are set up and switched on.` : 'One Large card also makes the cards next to it wider or taller. The calendar uses the space that is left.');
  };
  /* Saves a new layout, and says what changed */
  const lay = (next, card, say) => { layBack = { layout: S.layout, sizes: S.sizes, side: S.side, column: S.column }; Object.assign(S, trial ? { sizes: resize(S.sizes, picked, trial) } : {}, next); picked = trial = null; moved = card; laySay = say; change(); };
  const layDone = () => { picked = trial = moved = layBack = null; laySay = ''; };        // forget the last move when the page is left
  const PAGES = {
    look: ['Appearance', () => grp('Holiday themes', `<div class="list">${sw('data-bool="holidays"', S.holidays, 'Use holiday themes')}</div>${S.holidays ? `<button class="b" data-act="hols" aria-expanded="${pickHols}">${pickHols ? 'Hide the list' : 'Choose holidays'}</button>${pickHols ? `<div class="list">${Object.entries(HOLIDAYS).map(([k, x]) => sw(`data-hol="${k}"`, !S.holOff.includes(k), x.n)).join('')}</div>` : ''}` : ''}`, holiday() ? `The ${HOLIDAYS[holiday()].n} theme is showing. Your own colors and scene come back when it is over, or when you switch this off.` : 'Each holiday brings its own colors and scene for the day. The weather still shows.') + grp('Colors', `<div class="row">${Object.entries(LOOKS).map(([k, v]) => { if (k === 'custom') v = ['Custom', S.custom?.bg || '#8a2b52', S.custom?.ac || '#6ea8ff']; return `<button class="b sw" data-set="look" data-v="${k}" aria-pressed="${S.look === k}" style="--a:${v[1]};--z2:${v[2]}">${v[0]}</button>`; }).join('')}</div>`) + custom() + grp('Scene', seg('scene', OPT.scene)) + grp('Seasons', `<div class="list">${sw('data-bool="seasons"', S.seasons, 'Follow the seasons')}</div>`, plantsNow()) + grp('Text size', seg('text', OPT.text)) + grp('Clock', seg('clock', OPT.clock))],
    layout: ['Layout', () => layoutPage()],
    cal: ['Calendar', () => grp('Title', `<input class="in" id="in-title" data-in="title" aria-label="Calendar title" maxlength="28" value="${esc(S.title)}">`) + grp('Show', seg('view', OPT.view)) + grp('People', people().map((p, i) => `<div class="per"><input type="color" id="in-c${i}" data-in="c" data-p="${esc(p.id)}" aria-label="Color for ${esc(p.name)}" value="${esc(p.color)}"><input class="in" id="in-n${i}" data-in="n" data-p="${esc(p.id)}" aria-label="Name of person ${i + 1}" maxlength="12" value="${esc(p.name)}"></div>`).join(''), 'Events are added and changed in Apple or Google Calendar as usual.')],
    home: ['Devices', () => { const f = favs().map(c => c.id); return grp('Panels', `<div class="list">${Object.entries(PANELS).filter(([k]) => (k !== 'music' || D.pods.length) && (k !== 'todo' || D.todos.length)).map(([k, t]) => sw(`data-panel="${k}"`, S.panels[k], t)).join('')}</div>`) + (D.pods.length > 1 && S.panels.music ? grp('HomePods to include', `<div class="list">${D.pods.map(p => sw(`data-hide="${esc(p.id)}"`, shown(p.id), p.name)).join('')}</div>`, 'The card shows what these are playing.') : '') + (D.todos.length && S.panels.todo ? grp('To-do lists', allTodos().map((t, i) => `<div class="per"><input type="color" id="in-tc${i}" data-in="c" data-p="${esc(t.id)}" aria-label="Color for ${esc(t.name)}" value="${esc(t.color)}"><input class="in" id="in-tn${i}" data-in="n" data-p="${esc(t.id)}" aria-label="Name of list ${i + 1}" maxlength="20" value="${esc(t.name)}"></div>`).join('') + (D.todos.length > 1 ? `<div class="list">${allTodos().map(t => sw(`data-hide="${esc(t.id)}"`, shown(t.id), t.name)).join('')}</div>` : ''), 'Hiding a list here keeps everything on it.') : '') + (D.cams.length ? grp('Cameras on the main screen', seg('camView', OPT.camView), 'Button only shows a Show cameras button. Tap it to see them all.') : '') + (D.rooms.length ? grp('Lights and outlets on the wall', `<div class="list">${D.rooms.map(r => r.items.map(d => sw(`data-hide="${esc(d.id)}"`, shown(d.id), d.name, r.name)).join('')).join('')}</div>`, 'Hiding something here only removes its button. It still works.') + grp('Rooms', api.openSetup ? '<button class="b" data-act="rooms">Change rooms</button>' : '', api.openSetup ? 'Pick a room under each light, or add a new room.' : 'To move a light to another room, open Family wall on a phone signed in as the owner, then Devices, then Change rooms. The code under Setup opens it.') : '') + (D.cams.length ? (S.camView === 'tiles' ? grp('Favorite cameras', `<div class="row">${cams().map(c => `<button class="b" data-fav="${esc(c.id)}" aria-pressed="${f.includes(c.id)}">${esc(c.name)}</button>`).join('')}</div>`, 'Up to three show under the calendar. The rest are under All cameras.') : '') + grp('Which cameras to include', `<div class="list">${D.cams.map(c => sw(`data-hide="${esc(c.id)}"`, shown(c.id), c.name)).join('')}</div>`, 'Hidden cameras keep working in their own app.') : ''); }],
    pics: ['Photos', () => { const a = D.photos, n = a?.ids.length;
      const change = api.openSetup ? `<button class="b" data-act="pics">${a ? 'Change the album' : 'Connect an album'}</button>` : '';
      if (!a) return grp('Photo slideshow', change, api.openSetup ? 'Shows the photos of an album on the wall.' : 'To show the photos of an album, open Family wall on a phone signed in as the owner, then Photos.');
      return grp('On the main screen', `<div class="list">${sw('data-panel="photos"', S.panels.photos, 'Show the photo card')}</div>`, 'Tap the card to fill the screen with photos.') + grp('Fill the screen when nobody has touched the wall for', seg('photoIdle', OPT.photoIdle), 'Touch the screen to go back. Storm alerts and the night screen come first.') + grp('Change the photo every', seg('photoEvery', OPT.photoEvery)) + grp('Check for new photos', seg('photoCheck', OPT.photoCheck), api.openSetup ? 'To check right away, choose Change the album, then Look for new photos now.' : '') + grp('Album', change, `${a.title ? `${esc(a.title)}: ` : ''}${n} ${n === 1 ? 'photo' : 'photos'} on the wall. ${a.problem ? esc(a.problem) : a.busy ? 'Getting more now.' : `New ones appear within about ${S.photoCheck === 'day' ? 'a day' : 'an hour'}.`}`); }],
    wx: ['Weather', () => grp('Animation', seg('fx', OPT.fx), 'Calm slows the motion and removes lightning flashes.') + grp('Severe weather', `<div class="list">${sw('data-bool="takeover"', S.takeover, 'Fill the screen when an alert starts')}</div>`, 'Red alert boxes always show. Keep phone alerts and a weather radio too, because this screen can miss a warning.')],
    sleep: ['Sleep', () => grp('Night screen', `<div class="list">${sw('data-bool="sleep"', S.sleep, 'Dim the screen at night')}</div>`) + (S.sleep ? `<div class="per2">${hours('from', 'Dim at', 18, 23)}${hours('to', 'Brighten at', 4, 10)}</div>` : '') + grp('', '', 'Touch the screen at any time to wake it.')],
    lock: ['Lock and reset', () => pad?.mode === 'new' ? padHtml() : grp('Settings PIN', `<div class="list">${sw('data-act="lock"', locked, 'Ask for a PIN on the wall')}</div>`, 'This keeps children and guests out of settings. Lights and the calendar still work without it.') + grp('Start over', '<button class="b" data-act="reset">Reset display settings</button>', 'Puts back the original look and layout. Calendars, lights and cameras stay connected.') + grp('Factory reset', api.openSetup ? '<button class="b" data-act="factory">Factory reset…</button>' : '', api.openSetup ? 'Erases the whole setup, for a new family or a fresh start. You choose what to erase on the next page.' : 'To erase everything, open Family wall on a phone signed in as the owner, then Lock and reset. The code under Setup opens it.')],
  };
  /* To-dos on a phone, where there is a keyboard: tick them off and add new ones. The wall has its own card. */
  let todoSay = '';                        // how the last try went, when it went wrong
  const todoPage = () => todos().map(t => `<div class="tdp"><div data-list="${esc(t.id)}">${todoList(t, onPage(t))}</div>${t.canAdd ? `<form data-todo-add="${esc(t.id)}"><input class="in" id="add-${esc(t.id)}" name="text" aria-label="Add to ${esc(t.name)}" placeholder="Add to ${esc(t.name)}" maxlength="200" autocomplete="off" enterkeyhint="done"><button class="b go" type="submit">Add</button></form>` : ''}</div>`).join('') + `<p class="bad" id="tdsay" role="alert"${todoSay ? '' : ' hidden'}>${esc(todoSay)}</p>`;
  const sayTodo = text => { todoSay = text; const el = $('tdsay'); if (el) { el.textContent = text; el.hidden = !text; } if (mode === 'wall' && text) $('net').textContent = text; };
  const onSubmit = async e => {
    const list = e.target.dataset.todoAdd; if (!list) return; e.preventDefault();
    const box = e.target.elements.text, text = box.value.trim(); if (!text) return;
    box.value = ''; box.focus(); sayTodo('');   // the box stays ready for the next one
    try { await api.addTodo(list, text); } catch (err) { const now = $(`add-${list}`); if (now && !now.value) now.value = text; sayTodo('That was not added. Check the connection and try again.'); }
  };
  /* A code that opens Family Wall on a phone. Only useful on the wall itself. */
  const code = () => { const to = mode === 'wall' && api.phoneLink?.(); return to ? grp('Open on a phone', qrSvg(to, 'Code that opens Family Wall on a phone'), 'Scan it with a phone on the home Wi-Fi, then sign in to Home Assistant.') : ''; };
  /* Setup. The owner sees every step with what is chosen now, and a tap opens that step. It comes first for them. */
  const steps = () => `<div class="steps">${api.setupSteps().map(x => `<button data-setup-step="${esc(x.step)}"><span>${esc(x.name)}<small>${esc(x.text)}</small></span></button>`).join('')}</div>`;
  if (api.openSetup) { const rest = { ...PAGES }; for (const k in PAGES) delete PAGES[k]; Object.assign(PAGES, { setup: ['Setup', () => grp('Change your setup', steps(), 'Tap one to change it. Nothing else is erased.') + code()] }, rest); }
  else if (api.setupHint) PAGES.setup = ['Setup', () => code() + grp('Change your setup', '', esc(api.setupHint))];
  /* ---------- Updates, for the owner only ----------
     job is what was just tapped ('check', 'install' or 'restart') and note is how it went */
  let job = '', note = '', away = false;  // away: the restart has begun
  const updates = () => {
    const u = D.update || {}, now = `<p>This home runs version ${esc(u.running)}.</p>`;
    const button = (act, text, main) => `<button class="b${main ? ' go' : ''}" data-act="${act}"${job || u.busy ? ' disabled' : ''}>${text}</button>`;
    const say = `<p role="status">${esc(job === 'restart' ? 'Restarting. This takes a minute or two, and the wall comes back by itself.' : job === 'check' ? 'Checking…' : job === 'install' || u.busy ? 'Downloading…' : note)}</p>`;
    if (!u.linked) return grp('Updates are not set up yet', `${now}<ol><li>In Home Assistant, open Settings, then Marketplace.</li><li>Choose Add from link and enter <b>noxas3/family-wall</b>. The first time, it asks you to sign in to GitHub.</li><li>Open Family Wall there and download it. Your setup is kept.</li></ol>`, 'After that, new versions show up on this page.');
    if (u.waiting) return grp(`Version ${esc(u.waiting)} is downloaded`, now + button('uprestart', 'Restart to finish', true) + say, 'Lights and other devices keep working, but Home Assistant is away for a minute or two.');
    if (u.offered) return grp(`Version ${esc(u.offered)} is ready`, now + button('upinstall', 'Update', true) + say, 'Your calendars, cameras, lights and colors are kept.');
    return grp(u.reachable ? 'Family Wall is up to date' : 'GitHub cannot be reached right now', now + (u.repo ? button('upcheck', 'Check for updates') : '') + say, 'Home Assistant also checks by itself about every two days.');
  };
  /* Every version so far. The owner has it under the update button, everyone else on a page of its own. */
  if (api.update) PAGES.updates = ['Updates', () => updates() + newsPage(D.running)];
  else PAGES.news = ['What’s new', () => newsPage(D.running)];
  /* ---------- Support access ----------
     supBusy: waiting for Home Assistant. supNote: how the last tap went. supSure: Stop was tapped once. */
  let supBusy = false, supNote = '', supSure = false, supTimer = 0;
  if (api.support) PAGES.support = ['Support', () => loginList(D.logins, { owner: D.owner, busy: supBusy }) + supportPage(D.support, at, { mine: D.support?.mine, setup: !!api.openSetup, sure: supSure, busy: supBusy, note: esc(supNote) })];
  /* The banner covers the top of the wall, even over a camera, the weather or the night screen */
  const drawBar = () => { const el = $(mode === 'wall' ? 'sup' : 'psup'), one = supportBar(D.support, at, supSure), two = loginBar(D.logins, { owner: D.owner, details: mode === 'wall' && !D.owner, busy: supBusy });
    put(el, one + two); $('wall').classList.toggle('sup', !!(one || two)); $('wall').classList.toggle('sup2', !!(one && two)); };
  const doSupport = async hours => {
    if (supBusy) return; clearTimeout(supTimer);
    if (!hours && !supSure) { supSure = true; supTimer = setTimeout(() => { supSure = false; draw(); }, 6000); return draw(); }   // stopping takes two taps, so a stray touch cannot do it
    supSure = false; supBusy = true; supNote = ''; draw();
    try { await api.support(hours); }
    catch (e) {
      if (e?.code === 'pin_needed') pad = { mode: 'enter', digits: '', msg: 'Enter your PIN again, then choose a time.' };   // it was entered more than ten minutes ago
      else if (!hours && D.support?.mine) supNote = 'You are signed out.';                    // support just ended its own session
      else { supNote = 'That did not work. Try again.'; if (!open) $('net').textContent = 'Support access was not changed. Try again.'; }
    }
    supBusy = false; draw();
  };
  /* The owner keeps a new login, or switches it off */
  const doLogin = async (id, keep) => {
    if (supBusy) return; supBusy = true; supNote = ''; draw();
    try { await api.login(id, keep); } catch (e) { supNote = 'That did not work. Try again.'; if (!open) $('net').textContent = 'The login was not changed. Try again.'; }
    supBusy = false; draw();
  };
  /* Run one of the update buttons and say how it went */
  const doUpdate = async what => {
    if (job) return; job = what; note = ''; draw();
    try {
      await api.update[what]();
      if (what === 'check') note = 'Checked just now.';
      if (what === 'restart') return;                  // the page reloads itself once Home Assistant is back
    } catch (e) {
      // A restart cuts the connection before it can answer, and that is not a failure
      if (what === 'restart' && (!D.online || e === 3 || e?.code === 3)) return;
      note = `That did not work. ${e?.message || 'Try again in a few minutes.'}`;
    }
    job = ''; draw();
  };
  const typing = el => el.contains(root.activeElement) && root.activeElement.matches('input,select');
  const sheet = () => {
    const el = $('set'); el.hidden = !open; if (!open || typing(el)) return;
    const y = el.querySelector('.body')?.scrollTop || 0;
    if (pad?.mode === 'enter') { el.innerHTML = padHtml(); return; }
    el.innerHTML = `<nav role="tablist"><h2>Settings</h2>${Object.entries(PAGES).map(([k, p]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${p[0]}</button>`).join('')}</nav><div class="body">${PAGES[tab][1]()}</div><div class="foot"><span>Changes save as you make them.</span><button class="b" data-act="undo">Undo changes</button><button class="b go" data-act="close">Done</button></div>`;
    el.querySelector('.body').scrollTop = y;
  };
  const phone = () => {
    $('phone').classList.toggle('big', S.text === 'large');
    drawBar(); const el = $('ph'), pages = [...(S.panels.todo && todos().length ? [['todo', ['To-do', todoPage]]] : []), ...Object.entries(PAGES)];
    if (typing(el)) {                      // leave the text box and the keyboard alone, but let someone adding to-dos see the list grow
      if (root.activeElement.matches('[data-todo-add] input')) for (const t of todos()) { const x = [...el.querySelectorAll('[data-list]')].find(x => x.dataset.list === t.id); if (x) put(x, todoList(t, onPage(t))); }
      return;
    }
    const words = [...el.querySelectorAll('[data-todo-add] input')].map(x => [x.id, x.value]).filter(x => x[1]);   // half-typed to-dos
    const o = Object.fromEntries([...el.children].map(d => [d.dataset.page, d.open])), first = !el.children.length;
    el.innerHTML = pages.map(([k, p], i) => `<details data-page="${k}"${(first ? !i : o[k] ?? k === 'todo') ? ' open' : ''}><summary>${p[0]}</summary>${p[1]()}</details>`).join('');
    for (const [id, v] of words) if ($(id)) $(id).value = v;
    phoneNews();
  };
  const draw = () => { if (gone) return; if (held) { owed = true; return; } mode === 'wall' ? drawWall() : phone(); };

  /* Saving waits a moment, so typing a name sends one update and not one per letter */
  let saveTimer = 0, saving = false;
  const change = () => { draw(); saving = true; clearTimeout(saveTimer); saveTimer = setTimeout(async () => { try { await api.save(structuredClone(S)); } catch (e) { $('net').textContent = 'That change was not saved. Try again.'; } saving = false; }, 400); };
  const openSet = (at = 'look') => { grow(false); open = true; before = JSON.stringify(S); pad = locked ? { mode: 'enter', digits: '' } : null; tab = at; supNote = ''; sheet(); wake(); };
  const closeSet = () => { open = false; pickHols = false; layDone(); pad = null; clearTimeout(idle); root.activeElement?.blur?.(); sheet(); };
  const wake = () => { awakeUntil = Math.max(awakeUntil, Date.now() + 120000); clearTimeout(idle); if (open || overlay) idle = setTimeout(() => { overlay = null; drawOverlay(); if (open) closeSet(); }, 120000); };   // closes after two quiet minutes

  /* ---------- Taps ----------
     Redrawing under a finger would throw the tap away, so redraws wait until it lifts (two seconds at most) */
  const down = e => { touched = Date.now(); if (e.target.matches?.('input,select')) return;       // sliders show their effect while they move
    clearTimeout(held); held = setTimeout(lift, 2000); };
  const up = () => { if (held) { clearTimeout(held); held = setTimeout(lift, 60); } };       // the click arrives just after the finger lifts
  const lift = () => { clearTimeout(held); held = 0; if (owed) { owed = false; draw(); } };
  const press = async k => {
    if (!pad || pad.wait) return; pad.msg = '';
    pad.digits = k === 'x' ? pad.digits.slice(0, -1) : (pad.digits + k).slice(0, 4);
    if (pad.digits.length === 4) {
      const mine = pad; mine.wait = true; draw();
      try {
        if (mine.mode === 'new') { await api.setPin(mine.digits); pad = null; }
        else { const r = await api.checkPin(mine.digits); if (r.ok) pad = null; else pad = { mode: 'enter', digits: '', msg: r.wait ? 'Too many tries. Wait 30 seconds.' : 'That PIN did not match. Try again.' }; }
      } catch (e) { pad = { mode: mine.mode, digits: '', msg: 'Could not reach Home Assistant. Try again.' }; }
    }
    draw();
  };
  const onClick = e => {
    clearTimeout(held); held = 0;          // the tap has arrived, so drawing can go on
    setTimeout(lift);
    touched = Date.now(); const asleep = !$('sleep').hidden; wake();
    // A tap beside the buttons in the to-do or HomePod card opens that card large. The volume number does not, because it sits between two buttons.
    const t = e.target.closest('button') || (e.target.closest('#hours') && $('grow')) || (!e.target.closest('output') && e.target.closest('#todo,#play')); if (!t || t.closest('[data-todo-add]')) return;      // onSubmit handles the Add button
    if (asleep && !t.closest('.supbar')) { host.previewNight = false; tick(); return; }                    // the first touch only wakes the screen
    const d = t.dataset, area = t.closest('#set') ? '#set ' : t.closest('#ph') ? '#ph ' : '', back = q => root.querySelector(area + q)?.focus({ preventScroll: true });
    if (showing) { showOff(); scene.refresh(); return; }                                                   // the first touch only brings the wall back
    if (root.activeElement?.matches('input,select')) root.activeElement.blur();       // so the page can redraw after a slider or text box was used
    if (d.login) doLogin(d.login, d.keep === '1');
    else if (d.act === 'logins') openSet('support');
    else if (d.sup) { const bar = !!t.closest('.supbar'); doSupport(+d.sup); if (bar) root.querySelector('.supbar button')?.focus({ preventScroll: true }); else back(`[data-sup="${d.sup}"]`); }
    else if (d.hol) { S.holOff = S.holOff.includes(d.hol) ? S.holOff.filter(x => x !== d.hol) : [...S.holOff, d.hol]; change(); back(`[data-hol="${d.hol}"]`); }
    else if (d.cust) { S.custom = { ...S.custom, [d.cust]: d.v }; change(); back(`[data-cust="${d.cust}"][data-v="${d.v}"]`); }
    else if (d.set) { if (d.v === 'custom' && !S.custom) S.custom = { bg: LOOKS[S.look][1], ac: LOOKS[S.look][2], card: ['dusk', 'night'].includes(S.look) ? 'dark' : 'light' };   // start from the current colors
      S[d.set] = d.v; if (d.set === 'photoEvery') show?.hurry(seconds(d.v)); change(); back(`[data-set="${d.set}"][data-v="${d.v}"]`);
      if (d.set === 'text') root.activeElement?.scrollIntoView({ block: 'nearest' }); }   // the page just grew or shrank, so keep the button in view
    else if (d.card) {
      if (d.trade) { const next = swap(places(), picked, d.card), a = picked; lay({ layout: keep(next, S.layout) }, a, `${NAMES[a]} and ${NAMES[d.card]} traded places.`); back(`[data-card="${a}"]`); }
      else { picked = picked === d.card ? null : d.card; trial = null; moved = null; draw(); back(`[data-card="${d.card}"]`); }       // a second tap puts it back down
    }
    else if (d.spot) {
      const card = picked, [area, n] = d.spot.split(':');
      if (area === 'side' || area === 'column') { const to = S[area] === 'left' ? 'right' : 'left'; lay({ [area]: to }, card, card === 'clock' ? `The clock and weather are now on the ${to}.` : `The calendar is now on the ${S.column} of the other cards.`); }
      else { const next = move(places(), card, area, +n); lay({ layout: keep(next, S.layout) }, card, describe(next, card)); }
      back(`[data-card="${card}"]`);
    }
    else if (d.act === 'laycancel') { const c = picked; picked = trial = null; draw(); back(`[data-card="${c}"]`); }
    else if (d.act === 'layback') { Object.assign(S, layBack); layDone(); laySay = 'The last move was undone.'; change(); }
    else if (d.size) { trial = sizeOf(S.sizes, picked) === d.size ? null : d.size; draw(); back(`[data-size="${d.size}"]`); }      // the size it already has: nothing to keep
    else if (d.act === 'laysize') { const c = picked, s = trial; lay({}, c, `${NAMES[c]} ${THEM(c) === 'them' ? 'are' : 'is'} now ${SIZES[s]}.`); back(`[data-card="${c}"]`); }
    else if (d.act === 'laystd') lay({ layout: null, sizes: {}, side: DEFAULTS.side, column: DEFAULTS.column }, null, 'This is the standard layout.');
    else if (d.panel) { S.panels = { ...S.panels, [d.panel]: !S.panels[d.panel] }; change(); back(`[data-panel="${d.panel}"]`); }
    else if (d.hide) { S.hidden = shown(d.hide) ? [...S.hidden, d.hide] : S.hidden.filter(x => x !== d.hide); change(); back(`[data-hide="${CSSesc(d.hide)}"]`); }
    else if (d.fav) { const f = favs().map(c => c.id); S.favs = f.includes(d.fav) ? (f.length > 1 ? f.filter(x => x !== d.fav) : f) : [...f, d.fav].slice(-3); change(); back(`[data-fav="${CSSesc(d.fav)}"]`); }
    else if (d.bool) { S[d.bool] = !S[d.bool]; change(); back(`[data-bool="${d.bool}"]`); }
    else if (d.tab) { tab = d.tab; pad = null; layDone(); root.activeElement?.blur(); $('set').querySelector('.body').scrollTop = 0; sheet(); back(`[data-tab="${tab}"]`); }
    else if (d.k) press(d.k);
    else if (d.act === 'padcancel') { if (pad?.mode === 'enter') closeSet(); else { pad = null; draw(); } }
    else if (d.act === 'lock') { if (locked) tell(api.setPin(null)); else { pad = { mode: 'new', digits: '' }; draw(); } }
    else if (d.act === 'hols') { pickHols = !pickHols; draw(); back('[data-act=hols]'); }
    else if (d.setupStep) { if (open) closeSet(); api.openSetup(d.setupStep); }
    else if (d.act === 'setup' || d.act === 'factory' || d.act === 'rooms' || d.act === 'pics' || d.act === 'support') { if (open) closeSet(); api.openSetup({ factory: 'reset', rooms: 'dev', pics: 'pics', support: 'sup' }[d.act]); }
    else if (d.act?.startsWith('up')) doUpdate(d.act.slice(2));       // upcheck, upinstall, uprestart
    else if (d.act === 'newsok') closeNews();
    else if (d.act === 'close') closeSet();
    else if (d.act === 'undo') { S = { ...structuredClone(DEFAULTS), ...JSON.parse(before) }; layDone(); change(); }
    else if (d.act === 'reset') { if (d.sure) { S = structuredClone(DEFAULTS); filter = new Set(); layDone(); change(); } else { d.sure = 1; t.textContent = 'Tap again to reset'; } }
    else if (d.todo) {
      const key = d.key, where = t.closest('#live') ? '#live ' : t.closest('#todo') ? '#todo ' : area; sayTodo('');
      api.tick(d.todo, key, t.getAttribute('aria-checked') !== 'true').catch(() => sayTodo('That was not saved. Try again in a moment.'));
      root.querySelector(`${where}[data-todo="${CSSesc(d.todo)}"][data-key="${CSSesc(key)}"]`)?.focus({ preventScroll: true });
    }
    else if (d.act === 'todos' || t.id === 'todo' || t.id === 'play') { overlay = { type: t.id === 'play' ? 'play' : 'todo' }; drawOverlay(); $('shut')?.focus({ preventScroll: true }); }
    else if (d.act === 'allcams') { const c = cams(); if (c.length === 1) openCam(c[0].id); else { overlay = { type: 'all' }; drawOverlay(); $('shut')?.focus({ preventScroll: true }); } }
    else if (t.id === 'pics') { if (pictures().length && !D.alert) { grow(false); showing = true; tick(); } }
    else if (t.id === 'gear') openSet();
    else if (d.music) tell(api.music(d.music.split(','), d.play === '1'));
    else if (d.vol) tell(api.volume(d.vol.split(','), d.up === '1'));
    else if (d.dev) tell(api.toggle(d.dev));
    else if (d.who) { filter.has(d.who) ? filter.delete(d.who) : filter.add(d.who); draw(); }
    else if (d.day) { overlay = { type: 'day', day: +d.day }; drawOverlay(); }
    else if (d.cam) { if (overlay?.type !== 'cam') openCam(d.cam); }
    else if (t.id === 'grow') { if (open) closeSet(); if (overlay) { overlay = null; drawOverlay(); } grow(!full); }   // the weather needs the whole screen
    else if (t.id === 'shut') { overlay = overlay?.from ? { type: 'all' } : null; drawOverlay(); }
    else if (t.id === 'off') tell(api.allOff(D.rooms.flatMap(r => r.items).filter(x => x.on && shown(x.id)).map(x => x.id)));
    wake();
  };
  const tell = job => job?.catch?.(() => { $('net').textContent = 'That did not work. Try again in a moment.'; });
  const CSSesc = s => s.replace(/["\\]/g, '\\$&');
  const onInput = e => {
    touched = Date.now();
    if (e.target.dataset.tone) {
      const [k, part] = e.target.dataset.tone.split(':'), v = e.target.value, c = S.custom?.[k]; if (!c) return; wake(); let [H, s, l] = toHsl(c);
      if (part === 'h') { H = +v; s = Math.max(s, .45); l = Math.min(.8, Math.max(.12, l)); } if (part === 'l') l = v / 100;
      S.custom = { ...S.custom, [k]: part === 'x' ? v : fromHsl(H, s, l) }; return change();
    }
    const { in: k, p } = e.target.dataset, v = e.target.value; if (!k) return; wake(); if (p) S.people = { ...S.people, [p]: { ...S.people[p], [k]: v } }; else S[k] = k === 'title' ? v : +v; change(); };
  const onError = e => { if (e.target.matches?.('.art img')) e.target.remove(); };           // a cover that cannot load leaves the music note
  root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('submit', onSubmit); root.addEventListener('error', onError, true);
  root.addEventListener('focusout', () => setTimeout(() => { if (gone) return; if (held) owed = true; else mode === 'wall' ? sheet() : phone(); }));
  $('news').addEventListener('cancel', e => { e.preventDefault(); closeNews(); });        // the Back button or Esc counts as Got it
  root.addEventListener('pointerdown', down); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);

  /* ---------- Fit the 1600 x 900 design to whatever screen it is on ---------- */
  const fit = () => { const v = $('view'), k = Math.min(v.clientWidth / 1600, v.clientHeight / 900) || .1; $('wall').style.transform = `scale(${k})`; $('wall').style.left = `${(v.clientWidth - 1600 * k) / 2}px`; $('wall').style.top = `${(v.clientHeight - 900 * k) / 2}px`; };
  const ro = new ResizeObserver(fit); if (mode === 'wall') { ro.observe($('view')); scene.start(); }
  const timer = setInterval(tick, 1000);

  return {
    /* Hand over fresh data. Settings from elsewhere are ignored while a change here is still being saved. */
    update(data, settings, isLocked) { D = { ...EMPTY, ...data }; if (settings && !saving) S = tidy(settings); locked = !!isLocked; if (job === 'restart') { if (!D.online) away = true; else if (away) { job = ''; away = false; } } if (scene) alarm(); draw(); },
    openSettings: () => openSet(),
    destroy() { gone = true; ro.disconnect(); clearInterval(timer); clearTimeout(idle); clearTimeout(fullTimer); clearTimeout(supTimer); scene?.stop(); show?.stop(); root.removeEventListener('click', onClick); root.removeEventListener('input', onInput); root.removeEventListener('submit', onSubmit); root.removeEventListener('error', onError, true); clearTimeout(held); root.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); },
  };
}
export { COND };
