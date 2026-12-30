/* ================= PHOTO SLIDESHOW =================
   Shows the photos of the family's shared album, in the card and over the whole screen.
   Only one photo (two during a fade) is ever kept in memory, so a small computer can run it all day.
   Home Assistant downloads the photos and makes them small. See photos.py. */

import { HomeDate as Date } from './zone.js';   // dates and times in the home's time zone

/* ---------- Which photo is next ----------
   Goes through all photos in a random order before any of them comes back. */
export function createOrder(random = Math.random) {
  let queue = [], last = null;
  return {
    next(ids) {
      const here = new Set(ids); queue = queue.filter(id => here.has(id));          // forget photos taken out of the album
      if (!queue.length) {
        queue = [...ids];
        for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }
        if (queue.length > 1 && queue[0] === last) queue.push(queue.shift());       // never the same photo twice in a row
      }
      return last = queue.shift() ?? null;
    },
  };
}

/* ---------- The next event, for the line under the clock ----------
   The next one with a time, today or tomorrow. Events already going on are left out. */
export function nextEvent(events, now = new Date(), hidden = new Set()) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
  return events.filter(e => !e.all && !hidden.has(e.p) && e.start > now && e.start < end).sort((a, b) => a.start - b.start)[0] || null;
}

/* ---------- The slideshow itself ----------
   load(id) gives a photo's address in memory, or fails.
   tick(target, ids, seconds) is called every second. target is the element to show photos in,
   or null when nobody can see them, and then nothing is loaded. */
export function createShow(load) {
  const order = createOrder();
  let now = null;                          // the photo on screen: {id, url}
  let place = null, due = 0, busy = false, gone = false;

  /* Fade a photo in, then remove the one below it */
  const show = (el, url) => {
    const img = new Image(); img.alt = ''; img.src = url;
    return img.decode().then(() => {
      if (gone || place !== el) return;
      const old = [...el.children];
      // Wide photos fill the space. In a wide space, tall ones are shown whole, so no heads are cut off.
      img.className = el.clientWidth > el.clientHeight && img.naturalWidth < img.naturalHeight * 1.2 ? 'whole' : '';
      el.append(img); requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('lit')));
      setTimeout(() => old.forEach(x => x.remove()), 1300);
    });
  };
  const drop = url => url && setTimeout(() => URL.revokeObjectURL(url), 3000);       // after the fade

  const step = async (ids, seconds) => {
    busy = true; const id = order.next(ids); let url = '';
    try { url = await load(id); if (gone) return drop(url); await show(place, url); drop(now?.url); now = { id, url }; due = Date.now() + seconds * 1000; }
    catch (e) { drop(url); due = Date.now() + 5000; }                               // skip it, and go on with another soon
    finally { busy = false; }
  };
  return {
    tick(el, ids, seconds) {
      if (gone || busy) return;
      if (now && !ids.includes(now.id)) { drop(now.url); now = null; due = 0; place?.replaceChildren(); }   // it was taken out of the album
      if (el !== place) {                  // moved between the card and the whole screen
        const before = place; place = el;
        setTimeout(() => { if (before !== place) before?.replaceChildren(); }, 1000);
        if (el && now) { busy = true; const url = now.url; show(el, url).catch(() => { due = 0; }).finally(() => { busy = false; }); return; }
      }
      if (el && ids.length && Date.now() >= due && (ids.length > 1 || !now)) return step(ids, seconds);
    },
    /* Show the next photo no later than this many seconds from now, after the speed was changed */
    hurry(seconds) { due = Math.min(due, Date.now() + seconds * 1000); },
    stop() { gone = true; if (now) URL.revokeObjectURL(now.url); },
  };
}
