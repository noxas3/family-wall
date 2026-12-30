/* ================= GOOGLE CALENDAR LINKS =================
   Google gives every calendar a private link, called "Secret address in iCal format".
   Whoever has it can read that calendar, so it is sent once to Home Assistant's own Remote
   Calendar integration and is never saved or shown by Family Wall.

   People often copy one of the other links on the same Google page. This file spots that,
   so the setup page can say which link to copy instead of only "it did not work". */

/* Returns { url } when the link can be used, or { problem } with what to do about it */
export function readGoogleLink(text) {
  let link = null;
  try { link = new URL(String(text || '').trim().replace(/^webcal:/i, 'https:')); } catch (e) { /* not a link at all */ }
  if (!link || !/^https?:$/.test(link.protocol)) return { problem: 'That is not a link. Copy the whole “Secret address in iCal format” from Google Calendar. It starts with https.' };
  if (!/^(calendar|www)\.google\.com$/.test(link.hostname)) return { problem: 'That link is not from Google Calendar. The right one starts with https://calendar.google.com/calendar/ical/' };
  if (!/^\/calendar\/ical\/[^/]+\/[^/]+\/[^/]+\.ics$/.test(link.pathname)) return { problem: 'That is a different Google Calendar link. Copy the one named “Secret address in iCal format”. It ends in .ics' };
  link.protocol = 'https:';                // never fetch a private calendar without encryption
  return { url: link.href };
}
