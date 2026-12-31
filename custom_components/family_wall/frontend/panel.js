/* ================= CONNECTS THE WALL TO HOME ASSISTANT =================
   Home Assistant creates <family-wall-panel> and keeps its "hass" property up to date.
   This file turns that into the plain data that wall.js draws. */
import { createWall } from './wall.js';
import { createSetup } from './setup.js';
import { qrSvg } from './qr.js';
import { readUpdate } from './update.js';
import { findHomePods, nextVolume } from './music.js';
import { LINGER, readList, settle } from './todo.js';
import { unread } from './news.js';
import { supportBar, loginBar } from './support.js';
import { CSS } from './styles.js';
import { canGive, dayList, hourList, units } from './forecast.js';
import { HomeDate as Date, setZone, zoneName, zoneNow } from './zone.js';   // dates and times in the home's time zone

/* Home Assistant's weather names on the left, our scenes on the right */
const SCENE = { sunny:'clear', 'clear-night':'clear', partlycloudy:'partly', cloudy:'cloudy', exceptional:'cloudy', fog:'fog', rainy:'rain', pouring:'rain', hail:'rain', lightning:'storm', 'lightning-rainy':'storm', snowy:'snow', 'snowy-rainy':'snow', windy:'wind', 'windy-variant':'wind' };
const WORDS = { sunny:'Sunny', 'clear-night':'Clear', partlycloudy:'Partly cloudy', cloudy:'Cloudy', exceptional:'Unusual weather', fog:'Fog', rainy:'Rain', pouring:'Heavy rain', hail:'Hail', lightning:'Thunderstorms', 'lightning-rainy':'Thunderstorms', snowy:'Snow', 'snowy-rainy':'Wintry mix', windy:'Windy', 'windy-variant':'Windy' };
const ICON = { clear:'sun', partly:'cloud', cloudy:'gray', fog:'fog', rain:'rain', storm:'storm', snow:'snow', wind:'wind' };
const COLORS = ['#a8325a', '#1b68ad', '#7a45ab', '#23734a', '#a1500f', '#5b6170', '#0f7178', '#8a3b2e'];
const SNAP_GAP = 60000;                    // ask a battery camera for a new picture at most once a minute
/* Cameras on the home network can be asked for pictures often. Cloud brands and battery cameras cannot. */
const LOCAL = new Set(['reolink', 'unifiprotect', 'tplink', 'onvif', 'amcrest', 'axis', 'foscam', 'hikvision', 'generic', 'mjpeg']);
const wait = ms => new Promise(r => setTimeout(r, ms));

class FamilyWallPanel extends HTMLElement {
  constructor() {
    super();
    this.events = []; this.forecast = []; this.hourly = []; this.outlook = []; this.pics = {}; this.asked = {}; this.taps = {}; this.volumes = {}; this.lists = {}; this.ticks = {}; this.server = null; this.sig = '';
  }
  get hass() { return this._hass; }
  get setup() { return this.server.setup; }
  set hass(h) { this._hass = h; this.begin(); this.soon(); }
  connectedCallback() { this.alive = true; this.begin(); }
  disconnectedCallback() {
    this.alive = false; this.running = false; this.sig = ''; this.mode = '';
    if (this.back) this._hass.connection.removeEventListener('ready', this.back);
    for (const k of Object.keys(this.links || {})) this.unfollow(k);
    clearTimeout(this.again); clearTimeout(this.settle); clearTimeout(this.lingering); this.lists = {}; this.ticks = {};
    clearInterval(this.timer); clearInterval(this.watching); clearTimeout(this.pending); this.pending = 0; this.ro?.disconnect(); this.wall?.destroy(); this.page?.destroy(); this.wall = this.page = null; this.server = null;
  }

  /* ---------- Start once Home Assistant has given us everything ---------- */
  begin() {
    if (this.running || !this.alive || !this._hass) return;
    this.running = true;
    if (!document.getElementById('family-wall-font')) {   // the font file sits beside this one, so no internet is needed
      const s = document.createElement('style'); s.id = 'family-wall-font';
      s.textContent = `@font-face{font-family:Figtree;font-weight:300 900;src:url(${new URL('figtree.woff2', import.meta.url)}) format('woff2')}`;
      document.head.append(s);
    }
    this.style.cssText = 'display:block;height:100vh;height:100dvh;overflow:auto';
    this.follow('main', m => this.news(m), { type: 'family_wall/subscribe' });
    this.back = () => { for (const k in this.links) this.follow(k, ...this.links[k].ask); this.loadEvents(); };   // Home Assistant restarted
    this._hass.connection.addEventListener('ready', this.back);
    this.ro = new ResizeObserver(() => this.layout()); this.ro.observe(this);
    // iCloud slows down or blocks accounts that ask too often, so check calendars every 15 minutes
    let n = 0; this.timer = setInterval(() => { if (++n % 3 === 0) this.loadEvents(); this.push();
      // The wall never sleeps, so once a night it reloads itself to free up memory
      if (n > 24 && this.mode === 'wall' && this._hass.user.id === this.server?.setup.wall_user && new Date().getHours() === 3 && this._hass.connected) location.reload();
    }, 300000);
  }

  /* Listen for live updates. After a power cut Home Assistant can answer before everything
     in it has started, so keep trying every five seconds until it works */
  follow(k, fn, msg) {
    this.links ||= {}; this.unfollow(k);
    const l = this.links[k] = { ask: [fn, msg] };
    const go = () => this._hass.connection.subscribeMessage(m => { if (this.links[k] === l) fn(m); }, msg, { resubscribe: false })
      .then(stop => { if (this.links[k] === l) l.stop = stop; else stop().catch(() => {}); })
      .catch(() => { if (this.links[k] === l) l.timer = setTimeout(go, 5000); });
    go();
  }
  unfollow(k) { const l = this.links?.[k]; if (!l) return; delete this.links[k]; clearTimeout(l.timer); try { l.stop?.()?.catch?.(() => {}); } catch (e) { /* already disconnected */ } }

  /* ---------- The server sent new settings, setup or alerts ---------- */
  news(m) {
    // After an update this page is still running the old code, so load the new one. Tried once per version.
    const mine = /\/family_wall\/([^/]+)\//.exec(import.meta.url)?.[1];
    if (m.version && mine && m.version !== mine) { let tried = m.version; try { tried = sessionStorage.familyWall; sessionStorage.familyWall = m.version; } catch (e) { /* storage is off */ } if (tried !== m.version) return location.reload(); }
    const was = this.server?.setup; this.server = m; const now = m.setup, moved = this.useZone();
    if (moved || String(was?.calendars) !== String(now.calendars)) { this.events = this.events.filter(e => now.calendars.includes(e.p)); this.loadEvents(); }
    if (was?.weather !== now.weather) {    // follow a different forecast
      this.unfollow('forecast'); this.unfollow('hourly'); this.forecast = []; this.hourly = []; this.outlook = []; this.askedOutlook = 0; this.gives = null;
    }
    this.layout(); this.push();
  }

  /* Listen to the forecasts that the chosen weather service has. Which ones is only known once Home
     Assistant has started that service, so this is checked each time something changes. */
  followWeather() {
    const id = this.setup.weather, w = id && this._hass.states[id]; if (!w || (this.gives && w.state === 'unavailable')) return;
    const can = canGive(w.attributes.supported_features || 0), key = JSON.stringify([id, can]); if (key === this.gives) return;
    this.gives = key; this.unfollow('forecast'); this.unfollow('hourly'); this.forecast = []; this.hourly = [];
    this.waiting = !!can.days;             // the first answer is on its way
    const ask = type => ({ type: 'weather/subscribe_forecast', forecast_type: type, entity_id: id });
    if (can.days) this.follow('forecast', f => { this.forecast = f.forecast || []; this.waiting = false; this.push(); }, ask(can.days));
    if (can.hours) this.follow('hourly', f => { this.hourly = f.forecast || []; this.push(); }, ask('hourly'));
  }
  /* Get the longer forecast, but only when this one has fewer than ten days or no hours. Once an hour, or after ten minutes if it failed. */
  loadOutlook(short) {
    if (!short || this.waiting || !this.gives || this.mode !== 'wall' || Date.now() < (this.askedOutlook || 0)) return;
    this.askedOutlook = Date.now() + 600000; const id = this.setup.weather;
    this._hass.callWS({ type: 'family_wall/outlook' }).then(r => {
      if (id !== this.setup?.weather || !r.steps.length) return;
      this.outlook = r.steps; this.askedOutlook = Date.now() + 3600000; this.push();
    }).catch(() => { /* asked again in ten minutes */ });
  }

  /* The time zone chosen in setup, or else Home Assistant's own. Whole-day events begin at the
     home's midnight, so after a change the calendars are read again. Returns true after a change. */
  useZone() {
    if (!setZone(this.setup.time_zone, this._hass.config.time_zone)) return false;
    this.events = []; this.sig = ''; return true;
  }

  /* ---------- Decide what this person on this screen should see ---------- */
  layout() {
    if (!this.server || !this.alive) return;
    const u = this._hass.user, su = this.setup, kiosk = !!su.wall_user && u?.id === su.wall_user;
    const mode = u?.is_admin && (!su.done || this.setupOpen) ? 'setup' : !su.done ? 'wait' : kiosk || this.clientWidth >= 900 ? 'wall' : 'phone';
    // The wall login covers the whole screen, including Home Assistant's own menu
    this.style.cssText = kiosk ? 'display:block;position:fixed;inset:0;z-index:9999;background:#000;overflow:auto' : 'display:block;height:100vh;height:100dvh;overflow:auto';
    if (mode === this.mode) return;
    this.mode = mode; this.wall?.destroy(); this.page?.destroy(); this.wall = this.page = null; this.sig = '';
    if (mode === 'setup') this.page = createSetup(this, this);
    else if (mode === 'wait') { const r = this.shadowRoot || this.attachShadow({ mode: 'open' }); const link = this.server.phone_link; r.innerHTML = `<style>${CSS}#sup{position:fixed;inset:0 0 auto;z-index:1}.qr{width:min(42vmin,460px);height:auto;border-radius:3vmin;margin:3.5vmin auto 2.5vmin;display:block}</style><div id="sup"></div><div style="height:100%;display:grid;place-content:center;text-align:center;padding:24px;box-sizing:border-box;background:#0b5f73;color:#fff;font:500 clamp(18px,2.8vmin,32px)/1.4 Figtree,system-ui,sans-serif"><h1 style="font-size:clamp(34px,6.5vmin,76px);line-height:1.1;margin:0 0 14px">Almost ready</h1><p style="margin:0;max-width:30em">${link ? 'Scan this with a phone on the home Wi-Fi to finish setup. Sign in as the owner.' : 'On a phone, open the Home Assistant app as the owner and choose Family wall to finish setup.'} This screen will start by itself.</p>${link ? `${qrSvg(link, 'Code that opens Family Wall on a phone')}<p style="margin:0">Or open the Home Assistant app and choose Family wall from the menu.</p>` : ''}</div>`; }
    else { this.wall = createWall(this, this.api(), mode); }
    this.push();
  }
  /* Who support is and whether they are signed in. mine: this page is open on support's own login */
  support() { const s = this.server.support; return s ? { ...s, mine: !!s.user && s.user === this._hass.user?.id } : null; }
  saveSupportLogin(user_id) { return this._hass.callWS({ type: 'family_wall/support_login', user_id }); }
  /* Which version is running, and what the Marketplace offers */
  updateInfo() { return readUpdate(this._hass, this.server.version); }
  saveSetup(setup) { this.server = { ...this.server, setup }; return this._hass.callWS({ type: 'family_wall/setup', setup }); }
  /* The slideshow's album. action: connect (with a link), check, forget, or one of the google ones in __init__.py */
  photos() { return this.server.photos; }
  canGoogle() { return !!this.server.google; }
  albumDo(action, link) { return this._hass.callWS({ type: 'family_wall/photos', action, ...(link && { link }) }); }
  factoryReset() { return this._hass.callWS({ type: 'family_wall/factory_reset' }); }
  closeSetup() { this.setupOpen = false; this.layout(); }

  /* The support banner on the "Almost ready" page, which has no wall behind it yet */
  waitBar() {
    const el = this.shadowRoot.getElementById('sup'), time = d => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), html = supportBar(this.support(), time) + loginBar(this.server.logins, {});
    if (!el || el.shownHtml === html) return; el.shownHtml = html; el.innerHTML = html;
    const stop = el.querySelector('[data-sup]'); if (!stop) return;
    stop.onclick = () => {                 // two taps, as on the wall
      if (!stop.sure) { stop.sure = true; stop.textContent = 'Tap again to stop'; setTimeout(() => { stop.sure = false; stop.textContent = 'Stop access'; }, 6000); return; }
      this.api().support(0).catch(() => { stop.textContent = 'Not stopped. Try again'; });
    };
  }

  /* ---------- What the wall can ask Home Assistant to do ---------- */
  api() {
    const call = (...a) => this._hass.callService(...a), admin = this._hass.user?.is_admin;
    return {
      openSetup: admin ? start => { this.setupStart = start; this.setupOpen = true; this.layout(); } : undefined,
      // What is chosen in each setup step now, for the owner's list on the Setup page
      setupSteps: admin ? () => {
        const su = this.setup, items = this.labeled(), name = id => this._hass.states[id]?.attributes.friendly_name || id;
        const count = (list, one, many) => list.length ? `${list.length} ${list.length === 1 ? one : many}` : 'None chosen';
        return [
          { step: 'cal', name: 'Calendars', text: su.calendars.map(name).join(', ') || 'None chosen' },
          { step: 'cam', name: 'Cameras', text: count(items.filter(x => x.dom === 'camera'), 'camera', 'cameras') },
          { step: 'dev', name: 'Lights, outlets and rooms', text: count(items.filter(x => x.dom !== 'camera'), 'light or outlet', 'lights and outlets') },
          { step: 'todo', name: 'To-do lists', text: this.todoIds().map(name).join(', ') || 'None chosen' },
          { step: 'wx', name: 'Weather and storm alerts', text: `${su.weather ? name(su.weather) : 'No forecast'}, alerts ${su.alerts ? 'on' : 'off'}` },
          { step: 'tz', name: 'Time zone', text: su.time_zone ? zoneName(su.time_zone) : `Same as Home Assistant: ${zoneName(this._hass.config.time_zone)}` },
          { step: 'pics', name: 'Photo slideshow', text: this.server.photos ? this.server.photos.title || 'Album connected' : 'No album' },
          { step: 'wall', name: 'Wall login', text: su.wall_user ? 'Chosen' : 'Not chosen' },
          { step: 'sup', name: 'Support login', text: this.server.support?.user ? 'Chosen' : 'Not chosen' },
        ];
      } : undefined,
      setupHint: 'To change the calendars, cameras, lights, weather, time zone or wall login, open Family wall on a phone signed in as the owner. Setup is at the top.',
      phoneLink: () => this.server.phone_link,
      // Updates come from GitHub through Home Assistant's Marketplace. Owner only.
      update: admin ? {
        check: () => this._hass.callWS({ type: 'marketplace/repository/refresh', repository: this.updateInfo().repo }),
        install: () => call('update', 'install', { entity_id: this.updateInfo().entity }),
        restart: () => call('homeassistant', 'restart'),
      } : undefined,
      // Lets support in for some hours, or signs them out with 0
      support: hours => this._hass.callWS({ type: 'family_wall/support', hours }),
      // Keeps a new login, or switches it off. Home Assistant's owner only.
      login: (user_id, keep) => this._hass.callWS({ type: 'family_wall/login', user_id, keep }),
      // This person has read what's new
      newsRead: () => this._hass.callWS({ type: 'family_wall/news_read' }),
      save: settings => this._hass.callWS({ type: 'family_wall/save', settings }),
      toggle: id => call('homeassistant', 'toggle', { entity_id: id }),
      allOff: ids => ids.length ? call('homeassistant', 'turn_off', { entity_id: ids }) : null,
      // One slideshow photo, kept in memory. Only signed-in screens can fetch it.
      photo: async id => { const r = await this._hass.fetchWithAuth('/api/family_wall/photo/' + id, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('No photo'); return URL.createObjectURL(await r.blob()); },
      // The HomePod card. ids: every speaker that plays this song.
      music: (ids, play) => call('media_player', play ? 'media_play' : 'media_pause', { entity_id: ids }),
      volume: (ids, up) => this.changeVolume(ids, up),
      // The to-do card. key: the to-do's id, or its text when the list gives no ids
      tick: (list, key, done) => this.tick(list, key, done),
      addTodo: (list, text) => call('todo', 'add_item', { entity_id: list, item: text }),
      checkPin: pin => this._hass.callWS({ type: 'family_wall/pin', action: 'check', pin }),
      setPin: pin => this._hass.callWS(pin ? { type: 'family_wall/pin', action: 'set', pin } : { type: 'family_wall/pin', action: 'clear' }),
      // Opening a camera: take a new picture where the brand allows it
      snapshot: async id => {
        if (Date.now() - (this.asked[id] || 0) < SNAP_GAP) return 'This picture is less than a minute old';
        const brand = this._hass.entities[id]?.platform, old = this.stamp(id); this.asked[id] = Date.now();
        if (brand === 'blink') await call('blink', 'trigger_camera', { entity_id: id });
        else if (!LOCAL.has(brand)) return 'This is the latest picture';
        for (let i = 0; i < 3; i++) {      // a camera needs a few seconds to wake, take and send it
          if (brand === 'blink') { await wait(5000); await call('homeassistant', 'update_entity', { entity_id: id }); await wait(500); }
          else { await wait(1500); this.taps[id] = (this.taps[id] || 0) + 1; await this.picture(id); }
          if (this.stamp(id) !== old) return '';
        }
        return 'No new picture yet. Showing the last one.';
      },
      // While a plugged-in local camera is open full size, fetch a picture every second
      watch: id => { clearInterval(this.watching); this.watched = id; if (id && !this.sleepy(id)) this.watching = setInterval(() => this.picture(id), 1000); },
    };
  }

  /* ---------- HomePods ----------
     A HomePod takes a moment to report its new volume. Until then the wall shows the volume it asked
     for, so quick taps add up. volumes holds that as {level, until}. */
  homePods() {
    return findHomePods(this._hass).map(p => { const v = this.volumes[p.id]; return { ...p, volume: v && Date.now() < v.until ? v.level : p.volume, art: p.art && this._hass.hassUrl(p.art) }; });
  }
  async changeVolume(ids, up) {
    const jobs = this.homePods().filter(p => ids.includes(p.id) && p.canVolume).map(p => {
      if (p.volume == null) return this._hass.callService('media_player', up ? 'volume_up' : 'volume_down', { entity_id: p.id });   // it has not said how loud it is
      const level = nextVolume(p.volume, up); this.volumes[p.id] = { level, until: Date.now() + 3000 };
      return this._hass.callService('media_player', 'volume_set', { entity_id: p.id, volume_level: level / 100 });
    });
    this.push(); clearTimeout(this.settle); this.settle = setTimeout(() => this.push(), 3100);   // then show what the speaker says
    try { await Promise.all(jobs); } catch (e) { for (const id of ids) delete this.volumes[id]; this.push(); throw e; }
  }

  /* ---------- To-do lists ----------
     Home Assistant sends each list when it is opened and again after every change, from any phone or
     screen. lists holds what it sent, by list. ticks holds taps from this screen, see readList in todo.js. */
  todoIds() { return Object.keys(this._hass.states).filter(id => id.startsWith('todo.') && this.isShown(id)); }
  todos() {
    const st = this._hass.states, ids = this.todoIds(), live = ids.filter(id => st[id].state !== 'unavailable');
    // Follow each chosen list. One that went away is dropped, and followed again once it is back.
    for (const k of Object.keys(this.links || {})) if (k.startsWith('todo.') && !live.includes(k)) { this.unfollow(k); delete this.lists[k]; }
    // Home Assistant can restart one list without saying so. Then its count no longer matches what was sent, so ask again, once per change.
    for (const id of live) if (this.lists[id] && +st[id].state !== this.lists[id].filter(x => x.status !== 'completed').length && this.asked[id] !== st[id].last_changed) { this.asked[id] = st[id].last_changed; this.unfollow(id); }
    for (const id of live) if (!this.links[id]) this.follow(id, m => { this.lists[id] = m.items || []; this.push(); }, { type: 'todo/item/subscribe', entity_id: id });
    return ids.map(id => { settle(this.ticks[id] ||= {}, this.lists[id]); return readList(id, st[id], this.lists[id], this.ticks[id]); }).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  }
  async tick(id, key, done) {
    const mine = (this.ticks[id] ||= {})[key] = { done, at: Date.now() };      // show it at once
    this.push(); clearTimeout(this.lingering); this.lingering = setTimeout(() => this.push(), LINGER + 100);
    try { await this._hass.callService('todo', 'update_item', { entity_id: id, item: key, status: done ? 'completed' : 'needs_action' }); }
    catch (e) { if (this.ticks[id]?.[key] === mine) delete this.ticks[id][key]; this.push(); throw e; }
  }

  /* ---------- Calendars ---------- */
  async loadEvents() {
    if (!this.server) return;
    const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(a); b.setDate(b.getDate() + 8);
    const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };   // all-day dates are local, not UTC
    let missed = false; const zone = zoneNow();
    const lists = await Promise.all(this.setup.calendars.map(async id => {
      try {
        const got = await this._hass.callApi('GET', `calendars/${id}?start=${encodeURIComponent(a.toISOString())}&end=${encodeURIComponent(b.toISOString())}`);
        // A Google calendar that stops answering still hands out its old events, so look at its state too
        if (this._hass.entities[id]?.platform === 'remote_calendar' && this._hass.states[id]?.state === 'unavailable') missed = true;
        return got.map(e => { const all = !!e.start.date; return { p: id, title: e.summary || 'Busy', all, start: all ? day(e.start.date) : new Date(e.start.dateTime), end: all ? day(e.end.date) : new Date(e.end.dateTime) }; });
      } catch (err) { missed = true; return this.events.filter(e => e.p === id); }    // keep the last good events if a calendar cannot be reached
    }));
    if (zone !== zoneNow()) return;            // the time zone changed meanwhile, and a newer read is on its way
    // A calendar that did not answer is tried again after 20 seconds, then waits twice as long each time, up to 15 minutes
    clearTimeout(this.again); this.tries = missed ? (this.tries || 0) + 1 : 0;
    if (missed && this.alive) this.again = setTimeout(() => this.loadEvents(), Math.min(900, 20 * 2 ** (this.tries - 1)) * 1000);
    this.events = lists.flat(); this.sig = ''; this.push();
  }

  /* ---------- Lights, outlets and cameras chosen in setup.
     A device labeled "Wall Display" in Home Assistant is included too, unless setup switched it off ---------- */
  isShown = id => {
    const su = this.setup, h = this._hass, e = h.entities[id], L = 'wall_display';
    if (su.removed.includes(id)) return false;
    return su.shown.includes(id) || !!e?.labels?.includes(L) || !!(h.devices[e?.device_id]?.labels?.includes(L) && !e.entity_category && !e.hidden);
  };
  labeled() {
    const h = this._hass;
    return Object.keys(h.states).filter(id => /^(light|switch|fan|input_boolean|camera)\./.test(id) && this.isShown(id)).map(id => {
      const e = h.entities[id] || {}, area = h.areas[e.area_id || h.devices[e.device_id]?.area_id]?.name || 'Other';
      return { id, dom: id.split('.')[0], e, s: h.states[id], area };
    });
  }
  name(x) { return (x.s.attributes.friendly_name?.trim() || x.id.split('.')[1].replace(/_/g, ' ')).replace(new RegExp(`^${x.area.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+(?=\\S)`, 'i'), '').replace(/ (fluent|last recording|live view|live stream)$/i, '').replace(/^./, c => c.toUpperCase()); }

  /* ---------- Camera pictures. Loaded in the background, then swapped in, so tiles never flash ---------- */
  /* True for cloud brands and battery cameras: they are never asked for pictures on a timer */
  sleepy(id) {
    const h = this._hass, e = h.entities[id]; if (!LOCAL.has(e?.platform)) return true;
    return !!e.device_id && Object.entries(h.entities).some(([k, x]) => x.device_id === e.device_id && h.states[k]?.attributes.device_class === 'battery');
  }
  /* Changes whenever there is a new picture to fetch */
  stamp(id) {
    const a = this._hass.states[id]?.attributes || {};
    if (!this.sleepy(id)) return Math.floor(Date.now() / (this.watched === id ? 1000 : 10000));
    return a.thumbnail || a.image_updated || a.last_video_id || 'tap' + (this.taps[id] || 0);
  }
  async picture(id) {
    const s = this._hass.states[id], key = String(this.stamp(id)), p = this.pics[id] ||= {};
    if (p.key === key || p.busy || !s?.attributes.entity_picture || Date.now() < (p.retry || 0)) return;
    p.busy = true;
    try {
      const r = await fetch(this._hass.hassUrl(s.attributes.entity_picture), { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw 0;
      const url = URL.createObjectURL(await r.blob()), old = p.url; p.url = url; p.key = key; if (old) setTimeout(() => URL.revokeObjectURL(old), 5000);
    } catch (e) { p.retry = Date.now() + 30000; }
    p.busy = false; this.push();
  }

  /* ---------- Gather everything and redraw only when something the wall shows has changed ---------- */
  soon() { if (!this.pending) this.pending = setTimeout(() => { this.pending = 0; this.push(); }, 150); }
  push() {
    if (this.server && this.useZone()) this.loadEvents();      // Home Assistant's own time zone was changed
    if (this.page) return this.page.refresh();
    if (this.mode === 'wait' && this.server) return this.waitBar();
    if (!this.wall || !this.server) return;
    this.followWeather();
    const h = this._hass, st = h.states, items = this.labeled(), rooms = {};
    for (const x of items.filter(x => x.dom !== 'camera')) (rooms[x.area] ||= []).push({ id: x.id, name: this.name(x), icon: x.dom === 'light' ? 'bulb' : 'plug', on: x.s.state === 'on', ok: x.s.state !== 'unavailable' });
    const cams = items.filter(x => x.dom === 'camera').map(x => { this.picture(x.id); const t = x.s.attributes, ts = /[?&]ts=(\d{10})/.exec(t.thumbnail || ''), when = ts ? new Date(ts[1] * 1000) : t.triggered_at || t.image_updated ? new Date(t.triggered_at || t.image_updated) : null; return { id: x.id, name: this.name(x), src: this.pics[x.id]?.url, when: when && !isNaN(when) ? when : null, still: this.sleepy(x.id) }; }).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    const w = st[this.setup.weather], a = w?.attributes, good = w && !['unavailable', 'unknown'].includes(w.state), r = v => v == null ? null : Math.round(v);
    // The next 24 hours and 10 days, for when the weather fills the screen. The card itself shows the first five days.
    const now = new Date(), sun = st['sun.sun']?.attributes, u = units(a?.temperature_unit, a?.precipitation_unit), icon = (c, dark) => { const i = ICON[SCENE[c]] || 'cloud'; return dark && (i === 'sun' || i === 'cloud') ? `${i}Night` : i; };
    const hours = hourList(this.hourly, this.outlook, now, u, sun?.next_rising ? { rise: new Date(sun.next_rising), set: new Date(sun.next_setting) } : null).map(x => ({ ...x, ic: icon(x.condition, x.night), temp: r(x.temp) }));
    const days = dayList(this.forecast, this.outlook, now, u).map(x => ({ ...x, ic: icon(x.condition), hi: r(x.hi), lo: r(x.lo), label: x.date.toDateString() === now.toDateString() ? 'Today' : x.date.toLocaleDateString('en-US', { weekday: 'short' }) }));
    this.loadOutlook(!!good && (!hours.some(x => !x.more) || days.filter(x => !x.more).length < 10));
    const elev = sun?.elevation ?? 30;
    const al = this.server.alerts[0], until = al?.until && new Date(al.until);
    // Hurricane warnings start long before the wind does. Show the hurricane only once it is really blowing.
    const mph = (a?.wind_speed ?? 0) * ({ 'km/h': .621, 'm/s': 2.237, kn: 1.151, 'ft/s': .682 }[a?.wind_speed_unit] ?? 1);
    let cond = good ? SCENE[w.state] || 'partly' : 'partly';
    if (al?.scene === 'hurricane' ? mph >= 39 : al?.scene) cond = al.scene;
    const data = {
      cond, phase: elev < -6 ? 'night' : elev < 8 ? 'sunset' : 'day',
      wx: good ? { t: r(a.temperature), text: WORDS[w.state] || w.state, ...(days[0]?.label === 'Today' && { hi: days[0].hi, lo: days[0].lo }), days, hours, rainUnit: a.precipitation_unit || 'mm' } : null,
      alert: al ? { id: al.id, title: al.event, scene: al.scene, sub: [al.instruction, until && `Until ${until.toLocaleString('en-US', { hour: 'numeric', minute: '2-digit', ...(until - Date.now() > 72e6 ? { weekday: 'short' } : {}) })}`].filter(Boolean).join('. ') } : null,
      update: h.user?.is_admin ? this.updateInfo() : null,
      support: this.support(), logins: this.server.logins || [], owner: !!h.user?.is_owner,
      // What changed since this person last looked. Support is only visiting, so it is not told.
      running: this.server.version, news: this.support()?.mine ? null : { at: this.server.news?.at, due: unread(this.server.news, this.server.version, h.user?.id) },
      season: this.server.season || null, mph: a?.wind_speed == null ? null : Math.round(mph),
      calOk: !this.tries, alertsOk: this.server.alerts_ok, online: h.connected, south: h.config.latitude < 0,
      people: this.setup.calendars.map((id, i) => ({ id, name: st[id]?.attributes.friendly_name || id.split('.')[1], color: COLORS[i % COLORS.length] })),
      events: this.events, cams, pods: this.homePods(), photos: this.server.photos || null,
      todos: this.todos().map((t, i) => ({ ...t, color: COLORS[(i + 2) % COLORS.length] })),
      rooms: Object.entries(rooms).sort(([a], [b]) => (a === 'Other') - (b === 'Other') || a.localeCompare(b)).map(([name, items]) => ({ name, items: items.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })) })),
    };
    const sig = JSON.stringify([data, this.server.settings, this.server.locked, Math.floor(Date.now() / 300000)]);
    if (sig === this.sig) return; this.sig = sig;
    this.wall.update(data, this.server.settings, this.server.locked);
  }
}
if (!customElements.get('family-wall-panel')) customElements.define('family-wall-panel', FamilyWallPanel);
