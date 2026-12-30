/* Checks which Google Calendar links setup accepts. Run: node tests/test_gcal.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Load the file as a module without needing any setup
const code = readFileSync(new URL('../custom_components/family_wall/frontend/gcal.js', import.meta.url));
const { readGoogleLink } = await import('data:text/javascript;base64,' + code.toString('base64'));

const good = 'https://calendar.google.com/calendar/ical/emma%40gmail.com/private-0123abc/basic.ics';
// The right link, also with stray spaces or in the forms calendar apps use
for (const link of [good, `  ${good}\n`, good.replace('https:', 'webcal:'), good.replace('https:', 'http:')])
  assert.deepEqual(readGoogleLink(link), { url: good });
// A calendar shared with everyone has "public" in its link
assert.ok(readGoogleLink('https://calendar.google.com/calendar/ical/x%40group.calendar.google.com/public/basic.ics').url);

// The other links on the same Google page, which cannot work
for (const link of [
  'https://calendar.google.com/calendar/u/0?cid=ZW1tYQ',
  'https://calendar.google.com/calendar/embed?src=emma%40gmail.com&ctz=America%2FChicago',
]) assert.match(readGoogleLink(link).problem, /different Google Calendar link/);
// Other sites, including look-alikes
for (const link of ['https://example.com/a.ics', 'https://calendar.google.com.example.com/calendar/ical/a/b/basic.ics'])
  assert.match(readGoogleLink(link).problem, /not from Google Calendar/);
// Not links
for (const link of ['', undefined, 'emma@gmail.com', 'javascript:alert(1)']) assert.match(readGoogleLink(link).problem, /not a link/);

console.log('Google Calendar links: all checks passed');
