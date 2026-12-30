/* ================= SUPPORT ACCESS: THE BANNER AND ITS SETTINGS PAGE =================
   The household decides when their installer can sign in to Home Assistant. support.py does
   the real work of opening and closing that login. This file only draws what it reports.

   support   {user, until, signed_in} from Home Assistant:
     user       the login that belongs to support, or null when there is none yet
     until      when access ends, or null when it is off
     signed_in  true while support has a session
   Everything here gives back HTML. The buttons carry data-sup, which wall.js acts on:
     "0" stops access, and "1", "24" or "168" allow it for that many hours. */

import { HomeDate as Date } from './zone.js';   // dates and times in the home's time zone

/* The choices, in hours. support.py accepts only these. */
export const TIMES = { 1: '1 hour', 24: '1 day', 168: '7 days' };

/* "4:30 PM" today, or "Fri, 4:30 PM" on another day. time() writes a clock time the way the wall does. */
const when = (until, time) => { const d = new Date(until), day = d.toDateString() === new Date().toDateString() ? '' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + ', '; return day + time(d); };

/* The bar across the top. Nothing while access is off.
   sure is true after the first tap on Stop, because a second one is needed. */
export function supportBar(s, time, sure = false) {
  if (!s?.until && !s?.signed_in) return '';
  const end = s.until ? ` until ${when(s.until, time)}` : '';
  return `<div class="supbar${s.signed_in ? ' here' : ''}" role="status"><b>${s.signed_in ? 'Support is signed in to this home' : 'Support access is on'}</b><span>${s.signed_in ? `Allowed${end}` : `They can sign in${end}`}</span><button data-sup="0">${sure ? 'Tap again to stop' : 'Stop access'}</button></div>`;
}

/* The Support page in settings.
   mine   true when support is the one looking at this page
   setup  true for the owner, who can choose the support login
   note   how the last tap went */
export function supportPage(s, time, { mine, setup, sure, busy, note }) {
  const off = busy ? ' disabled' : '', say = `<p role="status">${busy ? 'One moment…' : note}</p>`;
  const change = setup && !mine ? '<div class="grp"><h3>Support login</h3><button class="b" data-act="support">Change the support login</button></div>' : '';
  if (!s?.user) return `<div class="grp"><h3>Allow support access</h3><p>No support login has been set up in this home, so there is nothing to allow.</p>${setup ? '<button class="b go" data-act="support">Set up a support login</button>' : '<p>The owner can add one on a phone, under Family wall, then Support.</p>'}</div>`;
  if (s.until || s.signed_in) return `<div class="grp"><h3>${s.signed_in ? 'Support is signed in now' : 'Support access is on'}</h3><p>${s.until ? `It is allowed until ${when(s.until, time)}, then ends by itself.` : ''} ${mine ? 'Stop access when you are finished. It signs you out.' : 'Stopping it signs support out right away.'}</p><button class="b go" data-sup="0"${off}>${sure ? 'Tap again to stop' : mine ? 'I am finished' : 'Stop access'}</button>${say}</div>${change}`;
  return `<div class="grp"><h3>Allow support access</h3><p>Access is off, so support cannot sign in. Choose how long to let them in.</p><div class="row">${Object.entries(TIMES).map(([h, t]) => `<button class="b" data-sup="${h}"${off}>${t}</button>`).join('')}</div>${say}<p>While it is on, support can see and change everything in Home Assistant, including calendars and cameras. A banner shows here the whole time.</p></div>${change}`;
}

/* ---------- New logins ----------
   logins   [{id, name, admin, state}] from logins.py:
     new    works, and the owner has not decided yet
     held   made during support access. Off until the owner approves it
     off    the owner switched it off
   The owner's buttons carry data-login and data-keep. Everyone else is told who can decide. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');   // a login can be called anything
const choice = (l, keep, text, cls, off) => `<button class="${cls}" data-login="${esc(l.id)}" data-keep="${keep}"${off}>${text}</button>`;
const choices = (l, off, cls = '') => l.state === 'new' ? choice(l, 1, 'Keep it', cls, off) + choice(l, 0, 'Switch it off', cls, off) : choice(l, 1, 'Approve', cls, off) + (l.state === 'held' ? choice(l, 0, 'Keep it off', cls, off) : '');

/* The bar across the top, for the first login that still needs a decision.
   owner     shows the buttons
   details   shows a button to the Support page, for the wall itself */
export function loginBar(logins, { owner, details, busy }) {
  const open = (logins || []).filter(l => l.state !== 'off'), l = open[0]; if (!l) return '';
  const more = open.length > 1 ? `, and ${open.length - 1} more` : '';
  const text = l.state === 'held' ? 'Made during support access. It is off until the owner approves it' : owner ? 'If you do not know it, switch it off' : 'The owner can keep it or switch it off';
  return `<div class="supbar login" role="status"><b>New login: ${esc(l.name)}${more}</b><span>${text}</span>${owner ? `<div class="two">${choices(l, busy ? ' disabled' : '')}</div>` : details ? '<button data-act="logins">Details</button>' : ''}</div>`;
}

/* The same logins on the Support page, with the ones that were switched off */
export function loginList(logins, { owner, busy }) {
  if (!logins?.length) return '';
  const say = { new: 'Added to this home. It works now.', held: 'Made during support access. It is off until the owner approves it.', off: 'Switched off by the owner.' };
  return `<div class="grp"><h3>New logins</h3>${logins.map(l => `<div class="newlogin"><p><b>${esc(l.name)}</b> ${say[l.state]}${l.admin ? ' It is an administrator, so it can change everything.' : ''}</p>${owner ? `<div class="row">${choices(l, busy ? ' disabled' : '', 'b')}</div>` : ''}</div>`).join('')}${owner ? '' : '<p>To decide, open Family wall on a phone signed in as the owner, then Support. The code under Setup opens it.</p>'}</div>`;
}
