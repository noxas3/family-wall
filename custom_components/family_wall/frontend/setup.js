/* ================= SETUP PAGE FOR THE OWNER =================
   Walks the owner through calendars, cameras, lights, weather and the wall's login.
   Signing in to Apple and to camera brands is handled by signin.js. Google links are checked by gcal.js. */
import { CSS } from './styles.js';
import { HomeDate, zoneList, zoneName } from './zone.js';
import { createSignin, CALENDARS, CAMERA_BRANDS } from './signin.js';
import { readGoogleLink } from './gcal.js';

const STEPS = [['cal', 'Calendars'], ['cam', 'Cameras'], ['dev', 'Lights'], ['todo', 'To-do'], ['wx', 'Weather'], ['tz', 'Time zone'], ['pics', 'Photos'], ['wall', 'Wall login'], ['sup', 'Support'], ['end', 'Finish']];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const wait = ms => new Promise(r => setTimeout(r, ms));

const STYLE = `
:host{background:var(--pg)}
#setup{max-width:680px;margin:0 auto;padding:22px 18px 60px;min-height:100%}
h1{font-size:30px;line-height:1.1;margin:0 0 16px;letter-spacing:-.02em}h2{font-size:24px;line-height:1.15;margin:26px 0 6px;letter-spacing:-.01em}h3{font-size:17px;margin:22px 0 8px}
#setup p{margin:0 0 12px;color:var(--pm);max-width:62ch}
#steps{display:flex;gap:6px;overflow-x:auto;padding:3px}#steps button{flex:none;min-height:40px;border:0;border-radius:99px;padding:0 14px;background:light-dark(#e6f0f2,#17323a);font-weight:600;font-size:15px}
#steps button[aria-current=step]{background:var(--pa);color:var(--pt)}#steps .ok::after{content:" ✓"}
form,.box{border:2px solid var(--pl);border-radius:16px;padding:16px;margin:14px 0;display:grid;gap:12px}form h3,.box h3{margin:0}#setup .box p{margin:0}
form ol,.box ol{margin:0;padding-left:22px;color:var(--pm)}form li,.box li{margin-bottom:4px}a{color:var(--pa);font-weight:600}
label.t{display:grid;gap:4px;font-weight:600}label.t small{font-weight:400;color:var(--pm)}label.tick{display:flex;gap:10px;align-items:center;min-height:44px;font-weight:600}label.tick input{width:22px;height:22px}
.linkb{display:inline-grid;place-items:center;text-decoration:none}.puzzle{max-width:100%;min-height:60px;background:#fff;border-radius:8px;image-rendering:auto}details.more{margin:0;border:0;padding:0}details.more summary{font-size:16px;padding:8px 0}details.more label{margin-bottom:10px}
.bad,.good{border-radius:12px;padding:10px 14px;font-weight:600}.bad{background:light-dark(#fde4e1,#4a1f1b)}.good{background:light-dark(#dff2e6,#173d28)}
.list .item{border-top:1px solid var(--pl)}.item select{width:auto;max-width:100%;margin:0 0 10px}
.nav{display:flex;gap:10px;margin-top:28px}.nav .go{margin-left:auto}
.code{font-size:32px;font-weight:700;letter-spacing:.08em;user-select:all}#setup .box .code{color:inherit}
.danger{background:#b3261e;color:#fff;border-color:#b3261e;margin-top:20px}
.b[disabled]{opacity:.55;cursor:default}`;

/* p is the panel: it supplies hass, the saved setup, and close() */
export function createSetup(host, p) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${CSS}${STYLE}</style><div id="setup"><h1></h1><div id="steps" role="group" aria-label="Setup steps"></div><div id="page"></div></div>`;
  const $ = i => root.getElementById(i);
  let step = p.setupStart || 'cal', accounts = null, drop = new Set(), sure = false, busy = '', bad = '', good = '', users = null, find = '', calFrom = 'caldav', gone = false, told = '';
  const h = () => p.hass, S = () => p.setup;

  /* ---------- Reading Home Assistant ---------- */
  const name = id => h().states[id]?.attributes.friendly_name || id;
  const ids = dom => Object.keys(h().states).filter(i => dom.includes(i.split('.')[0]) && !h().entities[i]?.hidden && !h().entities[i]?.entity_category).sort((a, b) => name(a).localeCompare(name(b), 'en', { numeric: true }));
  const from = brand => ids(CALENDARS.includes(brand) ? ['calendar'] : ['camera']).filter(i => h().entities[i]?.platform === brand);
  const wallUsers = () => users.filter(u => u.is_active && !u.group_ids.includes('system-admin'));   // the wall never gets an administrator
  let known = {};                          // what each brand had before connecting, to spot what is new
  const areaOf = i => { const e = h().entities[i]; return e?.area_id || h().devices[e?.device_id]?.area_id || ''; };
  const done = { cal: () => S().calendars.length, cam: () => ids(['camera']).some(p.isShown), dev: () => ids(['light', 'switch', 'fan', 'input_boolean']).some(p.isShown), todo: () => ids(['todo']).some(p.isShown), wx: () => !!S().weather, tz: () => true, pics: () => !!p.photos(), wall: () => !!S().wall_user, sup: () => !!p.support()?.user, end: () => S().done };

  /* ---------- Saving ---------- */
  const save = async part => { bad = ''; try { await p.saveSetup({ ...S(), ...part }); } catch (e) { bad = 'That was not saved. Check the connection to Home Assistant and try again.'; } draw(); };
  const choose = (id, on) => save({ shown: on ? [...new Set([...S().shown, id])] : S().shown.filter(x => x !== id), removed: on ? S().removed.filter(x => x !== id) : [...new Set([...S().removed, id])] });

  /* New calendars and cameras take a few seconds to appear. Switch them on for the owner. */
  const arrived = async (brand, account) => {
    if (account) await save({ accounts: [...new Set([...S().accounts || [], account])] });   // remembered for a factory reset
    const old = known[brand] || []; let fresh = [];
    for (let i = 0; i < 30 && !gone; i++) { await wait(1000); const now = from(brand).filter(x => !old.includes(x)); if (now.length && now.length === fresh.length) break; fresh = now; }
    if (!fresh.length) return 'Connected. Nothing has arrived yet, so check back here in a few minutes.';
    if (CALENDARS.includes(brand)) await save({ calendars: [...S().calendars, ...fresh] });
    else await save({ shown: [...new Set([...S().shown, ...fresh])], removed: S().removed.filter(x => !fresh.includes(x)) });
    return `Connected. ${fresh.length === 1 ? '1 new one is' : fresh.length + ' new ones are'} switched on above.`;
  };
  const link = createSignin(h, () => draw(), arrived);

  /* ---------- Pieces of the page ---------- */
  const sw = (kind, id, on, sub = '') => `<button role="switch" aria-checked="${on}" data-${kind}="${esc(id)}"><span>${esc(name(id))}${sub ? ` <small>${esc(sub)}</small>` : ''}</span></button>`;
  const field = (label, n, type, more = '') => `<label class="t">${label}<input class="in" id="f-${n}" name="${n}" type="${type}" ${more}></label>`;
  const send = (kind, text, wait = busy === kind, doing = 'Connecting…') => `<button class="b go" type="submit" ${wait ? 'disabled' : ''}>${wait ? doing : text}</button>`;
  // The town near the home's location, so a wrong one is noticed before the first storm
  let place = null, placeAt = '';
  const loadPlace = async () => {
    const k = h().config, at = `${k.latitude},${k.longitude}`; if (at === placeAt && place?.covered != null) return;
    placeAt = at; place = null; let found = { covered: null };
    try { found = await h().callWS({ type: 'family_wall/place' }); } catch (e) { /* offline: the numbers are shown instead */ }
    if (at !== placeAt) return; place = found; if (step === 'wx' || step === 'end') draw();
  };
  const placeHtml = () => { const k = h().config, spot = `${Number(k.latitude).toFixed(2)}, ${Number(k.longitude).toFixed(2)}`;
    return `<p>${!place ? 'Looking up the nearest town…' : place.town ? `This home is near <b>${esc(place.town)}</b>. Weather and storm alerts are for that area.` : place.covered === false ? `The National Weather Service does not cover this home's location (${spot}), so storm alerts will not work. If the home is in the United States, the location is wrong.` : `This home's location is ${spot}. The town name could not be looked up.`} <a href="/config/general" data-go>Change location</a></p>`; };
  /* Google: one private link per calendar. No Google password or developer account is needed. */
  const googleForm = () => `<form data-gcal-new><h3>Connect a Google calendar</h3><p>Do this once for each calendar, on a computer. Google’s phone app does not show the link.</p><ol><li>Open <a href="https://calendar.google.com/calendar/r/settings" target="_blank" rel="noopener">Google Calendar settings</a> and sign in.</li><li>On the left, under Settings for my calendars, choose the calendar, then Integrate calendar.</li><li>Copy the link under <b>Secret address in iCal format</b> and paste it here.</li></ol>
      ${field('Name on the wall', 'gname', 'text', 'required maxlength="30" autocomplete="off" placeholder="Emma"')}${field('Secret address', 'glink', 'text', 'required autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"')}<p>Keep this link private, because anyone who has it can read the calendar. If a work or school account does not show it, its administrator has switched it off.</p>${send('remote_calendar', 'Connect calendar', link.busy && link.brand === 'remote_calendar')}</form>`;
  /* Signing in to Google Photos. The password is only entered on Google's own page. goog holds what Home
     Assistant last said: login (the sign-in going on now) and albums (where to change the albums later). */
  let goog = {}, asking = false;
  const googleOn = () => ['code', 'albums'].includes(goog.login?.state);
  const googleBox = connected => { const l = goog.login, open = (url, text) => `<a class="b linkb" href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`, stop = '<button class="b" data-google="google_stop">Cancel</button>';
    if (l?.state === 'code') return `<div class="box"><h3>Sign in with Google</h3><ol><li>Open Google's page on this device, or go to <b>${esc(l.url.replace(/^https:\/\/(www\.)?/, ''))}</b> on another one.</li><li>Enter this code there and sign in.</li><li>Come back to this page.</li></ol><p class="code" aria-label="Code">${esc(l.code)}</p><div class="row">${open(l.url, "Open Google's page")}${stop}</div><p role="status">Waiting for you to sign in…</p></div>`;
    if (l?.state === 'albums') return `<div class="box"><h3>Choose the albums</h3><p>You are signed in. Now choose which albums this wall may show, then come back to this page. Everyone who can see the wall will see these photos.</p><div class="row">${open(l.url, 'Choose albums at Google')}${stop}</div><p role="status">Waiting for you to choose…</p></div>`;
    return `<div class="box"><h3>${connected ? 'Use another Google account' : 'Connect Google Photos'}</h3><p>Sign in on Google's own page and choose the albums there. Family Wall only sees those albums, and new photos in them appear by themselves.</p>${l?.state === 'failed' ? `<p class="bad">${esc(l.problem)}</p>` : ''}<div class="row"><button class="b go" data-google="google"${busy === 'google' ? ' disabled' : ''}>${busy === 'google' ? 'Asking Google…' : 'Sign in with Google'}</button></div></div>`; };
  /* Ask how the sign-in is going, every few seconds while this step is open */
  const watchGoogle = async () => {
    if (asking || !p.canGoogle()) return; asking = true;
    while (!gone && step === 'pics') {
      const before = JSON.stringify(goog);
      try { goog = await p.albumDo('google_status'); } catch (e) { if (!googleOn()) goog = {}; /* offline for a moment: ask again */ }
      if (goog.login?.state === 'done') { good = 'Connected. The photos are on their way to the wall.'; bad = ''; await p.albumDo('google_stop').catch(() => {}); goog = {}; draw(); continue; }   // once more, for the address where albums are changed
      if (JSON.stringify(goog) !== before && step === 'pics') draw();
      if (!googleOn()) break;
      await wait(3000);
    }
    asking = false;
  };
  const googleDo = async what => {
    if (busy) return; busy = 'google'; bad = good = ''; draw();
    try { goog = { ...goog, login: (await p.albumDo(what)).login }; } catch (e) { goog = { ...goog, login: null }; bad = e?.code === 'not_connected' ? e.message : 'That did not work. Check the connection to Home Assistant and try again.'; }
    busy = ''; draw(); watchGoogle();
  };
  const PAGE = {
    cal: () => { const c = ids(['calendar']); return `<h2>Whose calendars should show?</h2><p>Connect each person’s calendar. Apple and Google can be mixed.</p>
      ${c.length ? `<div class="list">${c.map(i => sw('cal', i, S().calendars.includes(i))).join('')}</div>` : ''}
      <h3>Connect a calendar from</h3><div class="row" role="group" aria-label="Calendar from">${[['caldav', 'Apple'], ['remote_calendar', 'Google']].map(([k, t]) => `<button class="b" data-cal-from="${k}" aria-pressed="${calFrom === k}">${t}</button>`).join('')}</div>
      ${calFrom === 'remote_calendar' ? googleForm() : `<form data-brand="caldav"><h3>Connect an Apple account</h3><p>Do this once per account. Shared calendars come along with it.</p><ol><li>Open <a href="https://account.apple.com" target="_blank" rel="noopener">account.apple.com</a> and sign in.</li><li>Go to Sign-In and Security, then App-Specific Passwords.</li><li>Make one named Family Wall and enter it here.</li></ol>
      ${field('Apple Account email', 'username', 'email', 'required autocomplete="off" autocapitalize="none"')}${field('App-specific password', 'password', 'password', 'required autocomplete="off" placeholder="xxxx-xxxx-xxxx-xxxx"')}${send('caldav', 'Connect calendars', link.busy && link.brand === 'caldav')}</form>`}`; },
    cam: () => { const c = ids(['camera']); return `<h2>Which cameras should show?</h2>
      ${c.length ? `<div class="list">${c.map(i => sw('dev', i, p.isShown(i))).join('')}</div>` : '<p>Pick a brand to connect. No cameras? Skip this step.</p>'}
      ${link.brand && !CALENDARS.includes(link.brand) ? link.html() : link.picker()}`; },
    dev: () => { const all = ids(['light', 'switch', 'fan', 'input_boolean']), f = find.toLowerCase(), c = all.filter(i => !f || name(i).toLowerCase().includes(f) || h().areas[areaOf(i)]?.name.toLowerCase().includes(f)), rooms = Object.values(h().areas).sort((a, b) => a.name.localeCompare(b.name)); return `<h2>Which lights and outlets should show?</h2><p>Leave off anything that should never be switched off by accident, such as a freezer.</p>
      ${all.length > 10 ? `<label class="t">Find a light or room<input class="in" id="f-find" data-find type="search" value="${esc(find)}"></label>` : ''}
      <div class="list" id="devs">${c.map(i => { const on = p.isShown(i), a = areaOf(i); return `<div class="item">${sw('dev', i, on, h().areas[a]?.name || '')}${on ? `<select class="in" id="room-${esc(i)}" data-room="${esc(i)}" aria-label="Room for ${esc(name(i))}"><option value="">No room</option>${rooms.map(r => `<option value="${esc(r.area_id)}"${r.area_id === a ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select>` : ''}</div>`; }).join('') || `<p>${all.length ? 'Nothing matches.' : 'No lights or outlets are connected yet.'}</p>`}</div>
      <form data-room-new><h3>Add a room</h3>${field('Room name', 'room', 'text', 'required maxlength="30"')}<button class="b" type="submit">Add room</button></form>
      <h3>Connecting a new brand of switch</h3><p>Every brand signs in differently, so Home Assistant handles this part. Come back here afterward.</p><a class="b" style="display:inline-grid;place-items:center;text-decoration:none" href="/config/integrations/dashboard" data-go>Add a device in Home Assistant</a>`; },
    /* Optional: to-do lists. Home Assistant keeps them, so its phone app can add to them too. */
    todo: () => { const c = ids(['todo']); return `<h2>Whose to-dos should show?</h2><p>This is optional. Make a list for each person, or one for the whole family. Anyone at the wall can tick things off, and no card shows until a list is switched on here.</p>
      ${c.length ? `<div class="list">${c.map(i => sw('dev', i, p.isShown(i))).join('')}</div>` : ''}
      <form data-todo-new><h3>Make a list</h3>${field('Name', 'todo', 'text', 'required maxlength="30" autocomplete="off" placeholder="Emma"')}<p>Use a name from the calendar and the list gets that person’s color.</p>${send('todo', 'Make list', busy === 'todo', 'Making it…')}</form>
      <h3>Adding to-dos</h3><p>On a phone, open Family wall and choose To-do, or open To-do lists in the Home Assistant app.</p>`; },
    wx: () => { const c = ids(['weather']), k = h().config; return `<h2>Weather</h2>
      ${c.length ? `<label class="t">Forecast<select class="in" id="f-weather" data-weather><option value="">None</option>${c.map(i => `<option value="${esc(i)}"${S().weather === i ? ' selected' : ''}>${esc(name(i))}</option>`).join('')}</select></label>` : '<p>No forecast is connected. In Home Assistant, add the Meteorologisk institutt (Met.no) integration.</p>'}
      <h3>Severe weather</h3><div class="list"><button role="switch" aria-checked="${S().alerts}" data-alerts><span>Show National Weather Service alerts <small>United States only</small></span></button></div>
      <h3>Is this the right home?</h3>${placeHtml()}<p>This is not a warning system. Keep phone alerts and a weather radio.</p>`; },
    /* Nothing has to be chosen here: without a choice the wall follows Home Assistant */
    tz: () => { const mine = S().time_zone || '', { us, other } = zoneList(mine), opt = z => `<option value="${esc(z)}"${mine === z ? ' selected' : ''}>${esc(zoneName(z))}</option>`; return `<h2>Time zone</h2><p>The wall’s clock, calendar times and night hours use this, whatever the screen’s own clock is set to.</p>
      <label class="t">Time zone for the wall<select class="in" id="f-tz" data-tz><option value="">Same as Home Assistant: ${esc(zoneName(h().config.time_zone))}</option><optgroup label="United States">${us.map(opt).join('')}</optgroup><optgroup label="Everywhere">${other.map(opt).join('')}</optgroup></select></label>
      <p>The wall now shows <b>${esc(new HomeDate().toLocaleString('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' }))}</b>. If only the minutes are wrong, check the clock on the screen’s own computer.</p>`; },
    /* Optional: the photo slideshow. An iCloud link is sent once and never shown again, because it opens the album. */
    pics: () => { const a = p.photos(), n = a?.ids.length, google = a?.from === 'google', can = p.canGoogle(); return `<h2>Photo slideshow</h2><p>This is optional. The wall can show the photos of ${can ? 'Google Photos albums or an iCloud shared album' : 'an iCloud shared album'}, and fill the screen with them when nobody is using it.</p>
      ${a ? `<div class="box"><h3>${esc(a.title || (google ? 'Google Photos' : 'Album connected'))}</h3><p>${n} ${n === 1 ? 'photo is' : 'photos are'} on the wall. ${a.problem ? '' : a.busy ? 'Getting more now.' : `New ones appear within about ${a.daily ? 'a day' : 'an hour'}. Change how often under Settings, then Photos.`}</p>${a.problem ? `<p class="bad">${esc(a.problem)}</p>` : ''}<div class="row"><button class="b" data-album="check"${a.busy ? ' disabled' : ''}>Look for new photos now</button>${google && goog.albums ? `<a class="b linkb" href="${esc(goog.albums)}" target="_blank" rel="noopener">Choose albums at Google</a>` : ''}<button class="b" data-album="forget">${sure ? 'Tap again to disconnect' : 'Disconnect'}</button></div><p>Disconnecting deletes the copies stored in this home${google ? ' and signs this wall out of Google Photos. Your photos stay in Google' : '. Nothing changes in iCloud'}.</p></div>` : ''}
      ${can ? googleBox(google) : ''}
      <form data-album-new><h3>${a && !google ? 'Use another iCloud album' : 'Connect an iCloud album'}</h3><ol><li>On an iPhone, open Photos and make a shared album just for the wall.</li><li>In the album's sharing options, choose Anyone with the Link. Older iPhones call this Public Website.</li><li>Copy the link and paste it here.</li></ol>
      ${field('Album link', 'link', 'url', 'required autocomplete="off" autocapitalize="none" placeholder="https://photos.icloud.com/shared/album/…"')}<p><b>Anyone who gets this link can see the album</b>, so only put photos in it that you would not mind a stranger seeing. Videos are left out, and the wall shows the newest 300 photos.</p>${send('album', 'Connect album')}</form>`; },
    wall: () => `<h2>The wall's own login</h2><p>The wall signs in as its own user, so nobody can change Home Assistant from it.</p>
      ${users === null ? '<p>Loading…</p>' : `${wallUsers().length ? `<label class="t">Login for the wall<select class="in" id="f-user" data-user><option value="">Not chosen</option>${wallUsers().map(u => `<option value="${esc(u.id)}"${S().wall_user === u.id ? ' selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label>` : ''}
      <form data-new-user><h3>Create a login</h3>${field('User name', 'username', 'text', 'required value="wall" autocomplete="off" autocapitalize="none"')}${field('Password', 'password', 'password', 'required minlength="8" autocomplete="new-password"')}<p>Write this down. You will enter it once in the wall's kiosk add-on.</p>${send('user', 'Create login')}</form>`}`,
    /* Optional: a login for the person who installed the wall. Only the household can switch it on. */
    sup: () => { const s = p.support() || {}, mine = users?.find(u => u.id === s.user); return `<h2>A login for support</h2><p>This is optional. It lets the person who installed the wall sign in and fix things, but only when someone at home allows it under Settings, then Support.</p>
      ${s.mine ? '<p>You are signed in as support, so only the owner can change this.</p>' : `${users === null ? '<p>Loading…</p>' : s.user ? `<div class="box"><h3>${esc(mine?.name || 'Support login')}</h3><p>${s.until ? 'Access is on right now.' : 'Access is off, so this login does not work until someone at home allows it.'}</p><button class="b" data-support-none>Stop using this login</button></div>` : `<form data-new-user="support"><h3>Create the support login</h3>${field('User name', 'username', 'text', 'required value="support" autocomplete="off" autocapitalize="none"')}${field('Password', 'password', 'password', 'required minlength="12" autocomplete="new-password"')}<p>At least 12 characters, and a different one for every home. Support needs it to sign in.</p>${send('user', 'Create login')}</form>`}
      <div class="box"><h3>Who has the owner login?</h3><p>The switch only controls the support login. Home Assistant does not let the owner login be switched off, so it should belong to the homeowner and nobody else.</p></div>`}`; },
    end: () => { const n = i => i.length, cams = ids(['camera']).filter(p.isShown), devs = ids(['light', 'switch', 'fan', 'input_boolean']).filter(p.isShown), row = (t, v, s) => `<div class="list"><button data-step="${s}"><span>${t} <small>${v}</small></span></button></div>`; return `<h2>${S().done ? 'Everything is saved' : 'Ready to go'}</h2><p>You can come back and change any of this under Family wall, then Setup.</p>
      <ul>${[[`${n(S().calendars)} calendars`, n(S().calendars)], [`${n(cams)} cameras`, 1], [`${n(devs)} lights and outlets`, 1], ...(done.todo() ? [[`${n(ids(['todo']).filter(p.isShown))} to-do lists`, 1]] : []), [S().weather ? 'Weather forecast on' : 'No weather forecast', 1], [zoneName(S().time_zone || h().config.time_zone), 1], [S().wall_user ? 'Wall login chosen' : 'No wall login yet. The wall needs one to run by itself.', 1]].map(x => `<li>${esc(x[0])}</li>`).join('')}</ul>${placeHtml()}${n(S().calendars) ? '' : '<p class="bad">Choose at least one calendar first.</p>'}<h3>Starting over?</h3><button class="b" data-step="reset">Factory reset…</button>`; },
  };
  /* ---------- Factory reset ---------- */
  const WALL_BRANDS = [...CALENDARS, 'local_todo', ...Object.keys(CAMERA_BRANDS)];
  const loadAccounts = async () => {
    try { accounts = (await h().callWS({ type: 'config_entries/get' })).filter(a => WALL_BRANDS.includes(a.domain)); } catch (e) { accounts = []; bad = 'Could not read the list of connected accounts.'; }
    drop = new Set(accounts.filter(a => (S().accounts || []).includes(a.entry_id)).map(a => a.entry_id)); draw();   // accounts connected some other way start switched off
  };
  PAGE.reset = () => `<h2>Factory reset</h2><p>Use this to hand the wall to another family, or to start over. It cannot be undone.</p>
    <h3>This erases</h3><ul><li>Which calendars, cameras, lights and weather to show, and the time zone</li><li>Colors, names, layout and the settings PIN</li><li>The slideshow’s photos in this home. The albums in iCloud or Google stay.</li></ul>
    <h3>Accounts and lists to remove</h3>${accounts === null ? '<p>Loading…</p>' : accounts.length ? `<div class="list">${accounts.map(a => `<button role="switch" aria-checked="${drop.has(a.entry_id)}" data-account="${esc(a.entry_id)}"><span>${esc(a.title)} <small>${esc(CALENDARS.includes(a.domain) ? 'Calendar' : a.domain === 'local_todo' ? 'To-do list, with everything on it' : CAMERA_BRANDS[a.domain]?.name || a.domain)}</small></span></button>`).join('')}</div><p>These are removed from all of Home Assistant, not only the wall. Accounts connected outside this setup start switched off.</p>` : '<p>No accounts or to-do lists are connected.</p>'}
    <h3>This stays</h3><ul><li>Home Assistant, its lights, rooms and automations</li><li>The wall’s login, so the screen starts again after the next setup</li><li>The support login, switched off</li></ul>
    <button class="b danger" data-erase ${busy || accounts === null ? 'disabled' : ''}>${busy === 'reset' ? 'Erasing…' : sure ? 'Tap again to erase' : 'Erase and start over'}</button>`;
  const erase = async () => {
    if (!sure) { sure = true; draw(); setTimeout(() => { if (sure && busy !== 'reset') { sure = false; draw(); } }, 6000); return; }
    sure = false; busy = 'reset'; bad = good = ''; draw(); const stuck = [];
    for (const id of drop) try { await h().callApi('DELETE', 'config/config_entries/entry/' + id); } catch (e) { stuck.push(accounts.find(a => a.entry_id === id)?.title); }
    busy = '';
    if (stuck.length) { await loadAccounts(); bad = `Nothing else was erased, because Home Assistant could not disconnect ${stuck.join(' and ')}. Try again, or switch it off here to keep it.`; return draw(); }
    try { await p.factoryReset(); await wait(300); known = {}; go('cal'); good = 'Everything is erased. You can set up the wall again here.'; } catch (e) { bad = 'The setup was not erased. Check the connection and try again.'; }
    draw();
  };
  const draw = () => {
    if (gone) return; const m = link.message, tab = CALENDARS.includes(link.brand) ? 'cal' : 'cam', showBad = bad || (step === tab ? m.bad : ''), showGood = good || (step === tab || step === 'cam' && !link.brand ? m.good : '');
    // Keep anything half-typed, except when a form was just sent
    const keep = Object.fromEntries([...root.querySelectorAll('#page input:not([type=checkbox])')].filter(i => i.id && !i.dataset.clear && i.value).map(i => [i.id, i.value])), at = root.activeElement?.id, i = STEPS.findIndex(s => s[0] === step);
    root.querySelector('h1').textContent = S().done ? 'Change your setup' : 'Set up your family wall';
    $('steps').innerHTML = STEPS.map(([k, t]) => `<button data-step="${k}" class="${done[k]() ? 'ok' : ''}" ${k === step ? 'aria-current="step"' : ''}>${t}</button>`).join('');
    $('page').innerHTML = `${PAGE[step]()}${showBad ? `<p class="bad" role="alert">${esc(showBad)}</p>` : ''}${showGood ? `<p class="good" role="status">${esc(showGood)}</p>` : ''}<div class="nav">${step === 'reset' ? '<button class="b" data-step="end">Cancel</button>' : i ? '<button class="b" data-move="-1">Back</button>' : ''}${step === 'reset' ? '' : step === 'end' ? `<button class="b go" data-finish ${S().calendars.length ? '' : 'disabled'}>${S().done ? 'Done' : 'Finish setup'}</button>` : S().done ? '<button class="b" data-move="1">Next</button><button class="b go" data-close>Done</button>' : '<button class="b go" data-move="1">Next</button>'}</div>`;   // once setup is finished, every step can be closed
    for (const [k, v] of Object.entries(keep)) { const el = $(k); if (el && !el.dataset.find) el.value = v; }
    if (at) $(at)?.focus({ preventScroll: true });
    if ((showBad || showGood) && (showBad + showGood) !== told) root.querySelector('#page .bad[role], #page .good')?.scrollIntoView({ block: 'center' });
    told = showBad + showGood;
  };
  const go = s => { step = s; sure = false; bad = good = ''; if (link.busy) link.clear(); else link.cancel(); users = accounts = null; draw(); host.scrollTop = 0; load(); };
  /* Fetch what a step needs, whether it was reached with Next or opened directly from settings */
  const load = () => { if (step === 'wall' || step === 'sup') loadUsers(); if (step === 'wx' || step === 'end') loadPlace(); if (step === 'reset') loadAccounts(); if (step === 'pics') watchGoogle(); };
  const loadUsers = async () => { try { users = (await h().callWS({ type: 'config/auth/list' })).filter(u => !u.system_generated && !u.is_owner); } catch (e) { users = []; bad = 'Could not read the list of logins.'; } draw(); };

  /* Makes a to-do list that lives in Home Assistant, and switches it on for the wall */
  const makeList = async title => {
    if (busy || !title) return; busy = 'todo'; bad = good = ''; draw(); const post = (id, data) => h().callApi('POST', 'config/config_entries/flow' + id, data);
    try {
      const form = await post('', { handler: 'local_todo', show_advanced_options: false }), r = await post('/' + form.flow_id, { todo_list_name: title });
      if (r.type === 'abort') bad = 'There is already a list with that name. Switch it on above, or choose another name.';
      else if (r.type !== 'create_entry') throw r;
      else {
        const entry = r.result.entry_id; let id = null;       // the list itself arrives a moment later
        for (let i = 0; i < 20 && !gone && !(id && h().states[id]); i++) { await wait(300); id = (await h().callWS({ type: 'config/entity_registry/list' })).find(e => e.config_entry_id === entry)?.entity_id; }
        await p.saveSetup({ ...S(), accounts: [...new Set([...S().accounts || [], entry])], ...(id && { shown: [...new Set([...S().shown, id])], removed: S().removed.filter(x => x !== id) }) });   // remembered for a factory reset
        if ($('f-todo')) { $('f-todo').value = ''; }
        good = id ? `${title} is on the wall. Make another, or press Next.` : `${title} was made. Switch it on here once it appears.`;
      }
    } catch (e) { bad = 'That list could not be made. Check the connection to Home Assistant and try again.'; }
    busy = ''; draw();
  };

  /* ---------- Taps, choices and forms ---------- */
  const onClick = e => {
    const away = e.target.closest('a[data-go]');
    if (away) { e.preventDefault(); history.pushState(null, '', away.getAttribute('href')); dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); return; }
    const t = e.target.closest('button'); if (!t || t.type === 'submit' && t.form) return; const d = t.dataset, on = t.getAttribute('aria-checked') !== 'true';
    if (d.brandPick) { known[d.brandPick] = from(d.brandPick); link.start(d.brandPick); }
    else if (d.calFrom) { calFrom = d.calFrom; bad = good = ''; if (!link.busy) link.cancel(); draw(); }
    else if ('brandCancel' in d) { link.cancel(); draw(); }
    else if ('erase' in d) { if (busy !== 'reset') erase(); }
    else if (d.account) { on ? drop.add(d.account) : drop.delete(d.account); sure = false; draw(); }
    else if (d.menu) link.pick(d.menu);
    else if (d.step) go(d.step);
    else if (d.move) go(STEPS[STEPS.findIndex(s => s[0] === step) + +d.move][0]);
    else if (d.cal) save({ calendars: on ? [...S().calendars, d.cal] : S().calendars.filter(x => x !== d.cal) });
    else if (d.dev) choose(d.dev, on);
    else if (d.album) albumDo(d.album);
    else if (d.google) googleDo(d.google);
    else if ('alerts' in d) save({ alerts: on });
    else if ('supportNone' in d) p.saveSupportLogin(null).then(() => { good = 'That login is switched off for good. You can delete it in Home Assistant under Settings, then People.'; bad = ''; draw(); }).catch(() => { bad = 'That was not saved. Try again.'; draw(); });
    else if ('finish' in d) p.saveSetup({ ...S(), done: true }).then(() => p.closeSetup()).catch(() => { bad = 'That was not saved. Try again.'; draw(); });
    else if ('close' in d) p.closeSetup();
  };
  /* Look for new photos, or disconnect the album. Disconnecting takes two taps. */
  const albumDo = async what => {
    if (busy) return; bad = good = '';
    if (what === 'forget' && !sure) { sure = true; draw(); setTimeout(() => { if (sure && step === 'pics') { sure = false; draw(); } }, 6000); return; }
    sure = false; busy = 'albumdo';
    try { await p.albumDo(what); good = what === 'forget' ? 'Disconnected. The photos are deleted from this home.' : 'Looking now. New photos appear in a minute or two.'; } catch (e) { bad = 'That did not work. Try again.'; }
    busy = ''; draw();
  };
  const onChange = async e => {
    const { room, weather, user, tz } = e.target.dataset, v = e.target.value;
    if (weather !== undefined) save({ weather: v || null });
    else if (tz !== undefined) save({ time_zone: v || undefined });     // left out when the wall follows Home Assistant
    else if (user !== undefined) save({ wall_user: v || null });
    else if (room) {                       // rooms belong to the device when there is one
      const dev = h().entities[room]?.device_id; bad = '';
      try { await h().callWS(dev ? { type: 'config/device_registry/update', device_id: dev, area_id: v || null } : { type: 'config/entity_registry/update', entity_id: room, area_id: v || null }); await wait(400); } catch (err) { bad = 'Home Assistant could not move that one to a room.'; }
      draw();
    }
  };
  const onInput = e => { if ('find' in e.target.dataset) { find = e.target.value; draw(); const f = $('f-find'); f.value = find; f.focus(); f.setSelectionRange(find.length, find.length); } };
  const onSubmit = async e => {
    e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), t = s => String(s || '').trim();
    if (f.dataset.brand && f.dataset.brand !== 'caldav') return link.submit(f);
    f.querySelectorAll('input[type=password]').forEach(i => { i.value = ''; i.dataset.clear = 1; });   // secrets leave the page as soon as they are sent
    if (f.dataset.brand) { if (!link.busy) { known.caldav = from('caldav'); link.apple(t(v.username), t(v.password)); } }
    else if ('gcalNew' in f.dataset) {
      if (link.busy) return; const { url, problem } = readGoogleLink(v.glink); bad = good = ''; link.clear();
      if (problem) { bad = problem; return draw(); }
      known.remote_calendar = from('remote_calendar'); await link.google(t(v.gname), url);
      if (link.message.good) { for (const i of ['f-gname', 'f-glink']) if ($(i)) $(i).value = ''; }   // ready for the next calendar, and the private link leaves the page
    }
    else if ('albumNew' in f.dataset) {
      if (busy) return; busy = 'album'; bad = good = ''; draw();
      try { const { count } = await p.albumDo('connect', t(v.link)); good = count ? `Connected. ${count} ${count === 1 ? 'photo' : 'photos'} found, and they are on their way to the wall.` : 'Connected, but the album has no photos yet. Add some and they will appear.'; const i = $('f-link'); if (i) i.dataset.clear = 1; }
      catch (err) { bad = err?.code === 'not_connected' ? err.message : 'That did not work. Check the connection to Home Assistant and try again.'; }
      busy = ''; draw();
    }
    else if ('roomNew' in f.dataset) { bad = good = ''; try { await h().callWS({ type: 'config/area_registry/create', name: t(v.room) }); f.room.dataset.clear = 1; await wait(400); good = `${t(v.room)} added. Choose it for a light above.`; } catch (err) { bad = 'That room could not be added. It may already exist.'; } draw(); }
    else if ('todoNew' in f.dataset) makeList(t(v.todo));
    else if ('newUser' in f.dataset) {
      if (busy) return; busy = 'user'; bad = good = ''; draw(); let id; const support = f.dataset.newUser === 'support';
      try {
        id = (await h().callWS({ type: 'config/auth/create', name: t(v.username), group_ids: [support ? 'system-admin' : 'system-users'], local_only: !support })).user.id;
        await h().callWS({ type: 'config/auth_provider/homeassistant/create', user_id: id, username: t(v.username).toLowerCase(), password: v.password });
        if (support) { await p.saveSupportLogin(id); good = 'Support login created. It stays off until someone at home allows it.'; }   // it signs in from outside the home, so it is not limited to the home network
        else { await p.saveSetup({ ...S(), wall_user: id }); good = 'Login created. It only works on the home network and cannot change Home Assistant.'; }
      } catch (err) { if (id) h().callWS({ type: 'config/auth/delete', user_id: id }).catch(() => {}); bad = 'That login could not be created. The name may already be in use.'; }
      busy = ''; loadUsers();
    }
  };
  const on = [['click', onClick], ['change', onChange], ['input', onInput], ['submit', onSubmit]]; on.forEach(([k, f]) => root.addEventListener(k, f));
  draw(); load();
  let seen = '';
  return {
    /* Redraw when lights, cameras or calendars come or go, but not while someone is typing or picking */
    refresh() { const now = JSON.stringify([ids(['calendar', 'camera', 'light', 'switch', 'fan', 'input_boolean', 'weather', 'todo']).map(i => name(i) + areaOf(i)), Object.keys(h().areas), h().config.time_zone, S(), p.support(), p.photos(), p.canGoogle()]); if (now === seen) return; seen = now; if (!busy && !link.busy && !root.activeElement?.matches('input,select')) draw(); },
    destroy() { gone = true; link.cancel(); on.forEach(([k, f]) => root.removeEventListener(k, f)); },
  };
}
