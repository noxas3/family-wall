/* ================= WHAT'S NEW =================
   After an update a page pops up with what changed, until someone taps "Got it". The same notes, for every
   version so far, stay in settings. news.py remembers who has read what. This file picks the notes and draws them.

   The notes come from notes.js, which scripts/whats_new.py makes from CHANGELOG.md. */
import { NOTES } from './notes.js';
import { HomeDate as Date } from './zone.js';   // dates in the home's time zone

/* Is version a newer than version b? 0.10.0 is newer than 0.9.0, and 0.6.0 is newer than its early version 0.6.0b1. */
const parts = v => { const [main, early] = String(v).split('b'); return [...main.split('.').map(Number), early === undefined ? Infinity : +early]; };
export const newer = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

/* The notes this person has not read yet, newest first.
     news      {since, at, seen} from news.py
     running   the version that is running now
     user      this person's login id */
export function unread(news, running, user, notes = NOTES) {
  if (!news?.at) return [];                                  // this home has never been updated
  const from = news.seen?.[user] ?? news.since;              // the last version this person knows
  return notes.filter(n => from ? newer(n.version, from) && !newer(n.version, running) : n.version === running);
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');   // makes text safe to show
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');                            // **bold** in the changelog
const day = d => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const list = n => `<ul>${n.items.map(x => `<li>${rich(x)}</li>`).join('')}</ul>`;

/* The page that pops up. where: the name of the settings page that shows all of this again */
export function newsPopup(due, at, where) {
  return `<h2 id="newsh">What’s new</h2><div class="newsb" data-keep tabindex="0" role="group" aria-labelledby="newsh"><p>Family Wall was updated on ${day(new Date(at))}. Here is what changed${due.length > 1 ? ` in ${due.length} versions` : ''}.</p>${due.map(n => `<h3>Version ${esc(n.version)}</h3>${list(n)}`).join('')}</div><div class="newsf"><span>You can read this again in settings, under ${esc(where)}.</span><button class="b go" data-act="newsok">Got it</button></div>`;
}

/* Every version so far, for the settings page. The dates are days without a time, so they are written at noon. */
export const newsPage = (running, notes = NOTES) => `<div class="news">${notes.filter(n => !running || !newer(n.version, running)).map(n => `<div class="grp"><h3>Version ${esc(n.version)}${n.date ? `<small>${day(new Date(n.date + 'T12:00:00'))}</small>` : ''}</h3>${list(n)}</div>`).join('')}</div>`;
