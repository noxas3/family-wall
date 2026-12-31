/* Checks which notes pop up after an update. Run: node tests/test_news.mjs */
import assert from 'node:assert/strict';
import { newer, newsPage, newsPopup, unread } from '../custom_components/family_wall/frontend/news.js';
import { NOTES } from '../custom_components/family_wall/frontend/notes.js';

// Versions are compared as numbers, not as text
assert.ok(newer('0.10.0', '0.9.0')); assert.ok(!newer('0.9.0', '0.10.0')); assert.ok(!newer('0.9.0', '0.9.0'));
assert.ok(newer('0.6.0', '0.6.0b1')); assert.ok(newer('0.6.0b2', '0.6.0b1'));

const notes = ['0.16.0', '0.15.0', '0.14.0', '0.13.0'].map(version => ({ version, date: '2026-12-31', items: [`**New:** in ${version}`] }));
const due = (news, user = 'mom', running = '0.15.0') => unread(news, running, user, notes).map(n => n.version);
const at = '2026-12-31T18:00:00+00:00';
// Every version since the one this home had, but never one it does not run yet
assert.deepEqual(due({ since: '0.13.0', at, seen: {} }), ['0.15.0', '0.14.0']);
// Someone who read about an earlier version is told about everything after it, also over two updates
assert.deepEqual(due({ since: '0.14.0', at, seen: { mom: '0.13.0' } }), ['0.15.0', '0.14.0']);
// Got it counts for that person only
assert.deepEqual(due({ since: '0.14.0', at, seen: { mom: '0.15.0' } }), []);
assert.deepEqual(due({ since: '0.14.0', at, seen: { mom: '0.15.0' } }, 'dad'), ['0.15.0']);
// Not known where the home came from: the running version only
assert.deepEqual(due({ since: null, at, seen: {} }), ['0.15.0']);
// A new home, a home that went back to an older version, and a server that says nothing
assert.deepEqual(due({ since: '0.15.0', at: null, seen: {} }), []);
assert.deepEqual(due({ since: '0.16.0', at, seen: {} }), []);
assert.deepEqual(due(undefined), []);

// Bold text is kept, and anything that looks like code is only shown
const html = newsPopup([{ version: '1.0.0', items: ['**Big:** a <script> > b'] }], at, 'Updates');
assert.ok(html.includes('<b>Big:</b> a &#60;script&#62; &#62; b')); assert.ok(html.includes('December 31, 2026'));
// The page in settings has every real version, up to the one that is running
assert.equal(newsPage(NOTES[0].version).split('<h3>').length - 1, NOTES.length);
assert.equal(newsPage('0.5.0').split('<h3>').length - 1, 1);
console.log('news: all checks passed');
