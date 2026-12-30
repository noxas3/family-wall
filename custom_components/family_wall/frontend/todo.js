/* ================= THE FAMILY'S TO-DO LISTS =================
   Home Assistant keeps the lists. This file turns them into the plain data the wall draws, and
   holds the small rules: what is late, what stays on the card, and which color a list gets. */

import { HomeDate as Date } from './zone.js';   // dates and times in the home's time zone

export const LINGER = 8000;                // a to-do that was just ticked stays on the card this long, so it can be undone
/* Home Assistant adds these numbers together to say what a list allows */
const CAN = { add: 1, tick: 4 };

const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/* "2027-01-05" is a day here at home, not in London. Anything longer also has a time. */
const readDue = s => { if (!s) return null; const only = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s), d = only ? new Date(+only[1], only[2] - 1, +only[3]) : new Date(s); return isNaN(d) ? null : { at: d, day: !!only }; };

/* When a to-do is due, in a word or two. late: the time has passed. Without a date it returns null. */
export function dueText(due, now = new Date(), clock = d => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })) {
  const d = readDue(due); if (!d) return null;
  const days = Math.round((midnight(d.at) - midnight(now)) / 864e5), time = d.day ? '' : ` ${clock(d.at)}`;
  const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday' : days > 1 && days < 7 ? d.at.toLocaleDateString('en-US', { weekday: 'long' }) : d.at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return { text: day + time, late: days < 0 || (!d.day && d.at < now) };
}

/* One list, ready to draw.
   items is what Home Assistant sent. ticks holds taps from this screen as {key: {done, at}}, because a
   list kept online can take a few seconds to answer. Finished to-dos stay until midnight, then leave
   the wall. They are not deleted from the list. */
export function readList(id, state, items, ticks = {}, now = new Date()) {
  const can = state.attributes.supported_features || 0, ok = state.state !== 'unavailable', today = midnight(now);
  return {
    id, ok, name: state.attributes.friendly_name || id.split('.')[1].replace(/_/g, ' '), canAdd: ok && !!(can & CAN.add), canTick: ok && !!(can & CAN.tick),
    loading: ok && !items,
    items: (items || []).map(x => {
      const key = x.uid || x.summary || '', tap = ticks[key], done = tap ? tap.done : x.status === 'completed', when = tap?.done ? new Date(tap.at) : x.completed ? new Date(x.completed) : null;
      return { key, text: (x.summary || '').trim(), due: x.due || null, done, today: done && !!when && when >= today, fresh: !!tap?.done && now - tap.at < LINGER };
    }).filter(x => x.text && (!x.done || x.today)).map(({ today, ...x }) => x),
  };
}

/* Forgets taps that are settled. A tap rules until the list agrees with it or 15 seconds pass. After that
   any other answer is a real change, such as someone unticking it on a phone, so the list wins. */
export function settle(ticks, items, now = new Date()) {
  for (const [key, tap] of Object.entries(ticks)) {
    const x = items?.find(i => (i.uid || i.summary) === key), agrees = x && (x.status === 'completed') === tap.done;
    if (agrees) tap.seen = true;
    if (items && !x || !agrees && (tap.seen || now - tap.at > 15000) || tap.at < +midnight(now)) delete ticks[key];
  }
}

/* What the small card shows: everything still to do, plus what was ticked a moment ago, in the list's own order */
export const onCard = list => list.items.filter(x => !x.done || x.fresh);
/* What the full page shows: still to do first, then what was finished today */
export const onPage = list => [...list.items.filter(x => !x.done), ...list.items.filter(x => x.done)];
export const left = list => list.items.filter(x => !x.done).length;

/* A list named after someone on the calendar gets that person's color */
export const personFor = (name, people) => people.find(p => p.name.trim().toLowerCase() === name.trim().toLowerCase());
