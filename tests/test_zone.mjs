/* Checks that times follow the home's time zone, not the screen's. Run: node tests/test_zone.mjs */
import assert from 'node:assert/strict';
process.env.TZ = 'America/New_York';       // the screen is set to Eastern, as on a wall that showed the wrong hour
const { HomeDate, setZone, zoneList, zoneName, zoneNow } = await import('../custom_components/family_wall/frontend/zone.js');
const { dueText } = await import('../custom_components/family_wall/frontend/todo.js');

/* Every way the wall reads a date must match a normal Date on a computer that really is in that zone */
const read = d => [d.getFullYear(), d.getMonth(), d.getDate(), d.getDay(), d.getHours(), d.getMinutes(), d.getTimezoneOffset(), d.toDateString(), d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), d.toLocaleDateString('en-US')].join();
for (const z of ['America/Chicago', 'America/Phoenix', 'Asia/Kolkata', 'Australia/Lord_Howe', 'UTC']) {
  process.env.TZ = z; setZone(z);
  const start = Date.UTC(2026, 0, 1);
  for (let i = 0; i < 365 * 24 * 2; i++) {               // every half hour of a year, both clock changes included
    const ms = start + i * 1800000, real = new Date(ms); assert.equal(read(new HomeDate(ms)), read(real), `${z} ${ms}`);
    const parts = [real.getFullYear(), real.getMonth(), real.getDate(), i % 24, 30];
    assert.equal(+new HomeDate(...parts), +new Date(...parts), `${z} ${parts}`);
  }
  const a = new HomeDate(start + 5e9), b = new Date(start + 5e9);
  a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); assert.equal(+a, +b);
  a.setDate(a.getDate() + 60); b.setDate(b.getDate() + 60); assert.equal(+a, +b);   // over the spring clock change
  assert.equal(+new HomeDate('2026-07-04T18:00:00'), +new Date('2026-07-04T18:00:00'));
}

// The home's zone wins over the screen's, and a name this browser does not know is passed over
process.env.TZ = 'America/New_York';
assert.equal(setZone(undefined, 'America/Chicago'), true);
assert.equal(new HomeDate('2026-12-30T14:43:00Z').getHours(), 8);
assert.equal(setZone('America/Chicago', 'UTC'), false);                             // nothing changed
setZone('Mars/Base', 'America/Denver'); assert.equal(zoneNow(), 'America/Denver');
setZone(); assert.equal(zoneNow(), 'America/New_York');                             // the screen's own, as a last resort
assert.ok(isNaN(new HomeDate('nonsense').getHours()));

// A to-do due at 11:30 PM Central is still today there, though it is already tomorrow in Eastern
setZone('America/Chicago');
assert.equal(dueText('2026-12-31T05:30:00+00:00', new HomeDate('2026-12-31T00:00:00Z')).text, 'Today 11:30 PM');

const { us, other } = zoneList('US/Central');
assert.ok(us.includes('America/Chicago') && other.includes('US/Central') && other.includes('Europe/London'));
assert.equal(zoneName('America/Chicago'), 'Central time (Chicago)');
console.log('zone: all checks passed');
