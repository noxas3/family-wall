/* Checks how the Updates page reads the Marketplace. Run: node tests/test_update.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Load the file as a module without needing any setup
const code = readFileSync(new URL('../custom_components/family_wall/frontend/update.js', import.meta.url));
const { readUpdate } = await import('data:text/javascript;base64,' + code.toString('base64'));

/* A pretend Home Assistant with one update in it */
const home = (state, attributes, platform = 'marketplace') => ({
  states: { 'update.wall': { state, attributes: { entity_picture: '/api/brands/integration/family_wall/icon.png', ...attributes } } },
  entities: { 'update.wall': { platform, device_id: 'd1' } },
  devices: { d1: { identifiers: [['marketplace', '42']] } },
});

// Up to date
let u = readUpdate(home('off', { installed_version: 'v0.5.0', latest_version: 'v0.5.0' }), '0.5.0');
assert.deepEqual([u.linked, u.waiting, u.offered, u.repo, u.reachable], [true, '', '', '42', true]);
// A new version is offered
u = readUpdate(home('on', { installed_version: 'v0.5.0', latest_version: 'v0.6.0' }), '0.5.0');
assert.deepEqual([u.waiting, u.offered], ['', '0.6.0']);
// Downloaded, and waiting for a restart
u = readUpdate(home('off', { installed_version: 'v0.6.0', latest_version: 'v0.6.0' }), '0.5.0');
assert.equal(u.waiting, '0.6.0');
// Downloading, and GitHub out of reach
assert.equal(readUpdate(home('on', { in_progress: true }), '0.5.0').busy, true);
assert.equal(readUpdate(home('unavailable', {}), '0.5.0').reachable, false);
// Found by its GitHub address when there is no icon
u = readUpdate(home('off', { entity_picture: null, release_url: 'https://github.com/noxas3/family-wall/releases/tag/v0.5.0' }), '0.5.0');
assert.equal(u.linked, true);
// A similar name, or an update from something other than the Marketplace, is not ours
u = readUpdate(home('off', { entity_picture: null, release_url: 'https://github.com/noxas3/family-wall-old/releases' }), '0.5.0');
assert.equal(u.linked, false);
assert.equal(readUpdate(home('off', {}, 'demo'), '0.5.0').linked, false);
// Installed from a single change instead of a release: never asks for a restart
assert.equal(readUpdate(home('off', { installed_version: 'a1b2c3d' }), '0.5.0').waiting, '');
console.log('updates: all checks passed');
