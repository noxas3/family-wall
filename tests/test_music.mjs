/* Checks which speakers and songs the "Now playing" card shows. Run: node tests/test_music.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Load the file as a module without needing any setup
const code = readFileSync(new URL('../custom_components/family_wall/frontend/music.js', import.meta.url));
const { findHomePods, nowPlaying, nextVolume } = await import('data:text/javascript;base64,' + code.toString('base64'));

const NOW = Date.parse('2027-01-05T18:00:00Z'), ago = min => new Date(NOW - min * 60000).toISOString();
/* A small pretend Home Assistant. Each speaker is [model, state, attributes, minutes since it changed, room] */
const home = list => {
  const h = { states: {}, entities: {}, devices: {}, areas: { kitchen: { name: 'Kitchen' }, den: { name: 'Den' } } };
  for (const [key, [model, state, attributes = {}, min = 1, area_id = null]] of Object.entries(list)) {
    const id = 'media_player.' + key;
    h.states[id] = { state, last_changed: ago(min), attributes: { friendly_name: key.replace(/_/g, ' '), supported_features: 448439, ...attributes } };
    h.entities[id] = { device_id: key }; h.devices[key] = { model, area_id };
  }
  return h;
};
const song = { media_title: 'Song', media_artist: 'Singer', volume_level: .485 };
const show = list => nowPlaying(findHomePods(home(list)), NOW);

// With no HomePod there is nothing to show, even while an Apple TV or another speaker plays
assert.deepEqual(findHomePods(home({ tv: ['Apple TV 4K (gen 2)', 'playing', song], other: ['Sonos One', 'playing', song] })), []);
// Every HomePod model counts, and so does one too new for Home Assistant to have a name for
assert.equal(findHomePods(home({ a: ['HomePod', 'off'], b: ['HomePod Mini', 'off'], c: ['HomePod (gen 2)', 'off'], d: ['AudioAccessory9,1', 'off'] })).length, 4);
// A speaker hidden in Home Assistant, or one with no device, is left out
const h = home({ a: ['HomePod', 'off'], b: ['HomePod', 'off'] }); h.entities['media_player.a'].hidden = true; h.entities['media_player.b'].device_id = null;
assert.deepEqual(findHomePods(h), []);

// The room is used when there is one, and otherwise the name without "HomePod mini 2"
let r = show({ x: ['HomePod Mini', 'playing', song, 1, 'kitchen'], Living_Room_HomePod_mini_2: ['HomePod Mini', 'playing', { ...song, media_title: 'Other' }] });
assert.deepEqual(r.map(x => x.rooms[0]).sort(), ['Kitchen', 'Living Room']);
assert.equal(r[0].volume, 49);
// An idle HomePod still reports its last song. It is not playing.
assert.deepEqual(show({ x: ['HomePod Mini', 'idle', song], y: ['HomePod Mini', 'unavailable'] }), []);
// A paused song stays for half an hour, after the ones that are playing
r = show({ a: ['HomePod Mini', 'paused', song, 10], b: ['HomePod Mini', 'playing', { media_title: 'Other' }], c: ['HomePod Mini', 'paused', { media_title: 'Old' }, 45] });
assert.deepEqual(r.map(x => [x.title, x.playing]), [['Other', true], ['Song', false]]);
// Two speakers with the same song share one row, and its buttons work on both
r = show({ a: ['HomePod', 'playing', song, 1, 'den'], b: ['HomePod', 'playing', { ...song, entity_picture: '/art' }, 1, 'kitchen'], c: ['HomePod', 'playing', song, 1, 'den'] });
assert.equal(r.length, 1); assert.deepEqual(r[0].rooms, ['Den', 'Kitchen']); assert.equal(r[0].ids.length, 3); assert.equal(r[0].art, '/art');
// Speakers that report no title are never merged
assert.equal(show({ a: ['HomePod', 'playing'], b: ['HomePod', 'playing'] }).length, 2);
// Buttons only appear when the speaker supports them
r = show({ a: ['HomePod', 'playing', { ...song, supported_features: 0 }] }); assert.equal(r[0].canPlay || r[0].canVolume, false);

// Volume moves to the next step of 5 and stays between 0 and 100
assert.deepEqual([[49, true], [49, false], [50, true], [50, false], [100, true], [98, true], [0, false], [3, false]].map(x => nextVolume(...x)), [50, 45, 55, 45, 100, 100, 0, 0]);
console.log('music: all checks passed');
