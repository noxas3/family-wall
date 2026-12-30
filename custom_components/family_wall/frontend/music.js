/* ================= WHAT THE HOMEPODS ARE PLAYING =================
   Finds the HomePods in Home Assistant and works out what the "Now playing" card shows.
   Home Assistant adds a HomePod through its Apple TV connection, so the device model is what
   tells a HomePod from an Apple TV. */

const PAUSED_FOR = 30 * 60000;             // a paused song leaves the card after 30 minutes
/* Home Assistant adds these numbers together to say which buttons a speaker supports */
const CAN = { pause: 1, setVolume: 4, stepVolume: 1024, play: 16384 };

/* Every HomePod in this Home Assistant. An empty list means the card is not shown at all. */
export function findHomePods(h) {
  return Object.keys(h.states).filter(id => {
    const e = h.entities[id];
    return id.startsWith('media_player.') && e && !e.hidden && /homepod|^AudioAccessory/i.test(h.devices[e.device_id]?.model || '');
  }).map(id => {
    const s = h.states[id], a = s.attributes, e = h.entities[id], can = a.supported_features || 0, name = a.friendly_name || id.split('.')[1].replace(/_/g, ' ');
    return {
      id, name, state: s.state, since: +new Date(s.last_changed),
      // "Kitchen" says enough on the card, so leave out the word HomePod when there is no room
      room: h.areas[e.area_id || h.devices[e.device_id].area_id]?.name || name.replace(/\s*homepod.*$/i, '') || name,
      title: a.media_title || '', by: a.media_artist || a.media_album_name || a.app_name || '', art: a.entity_picture || '',
      volume: a.volume_level == null ? null : Math.round(a.volume_level * 100),
      canPlay: !!(can & CAN.play && can & CAN.pause), canVolume: !!(can & (CAN.setVolume | CAN.stepVolume)),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}

/* One row for each song: playing first, then paused. Speakers playing the same song share a row.
   An idle HomePod can still report its last song, so only "playing" and "paused" count. */
export function nowPlaying(pods, now = Date.now()) {
  const rows = new Map();
  for (const p of pods) {
    const playing = p.state === 'playing';
    if (!playing && !(p.state === 'paused' && p.title && now - p.since < PAUSED_FOR)) continue;
    const key = p.title ? JSON.stringify([playing, p.title, p.by]) : p.id, r = rows.get(key);
    if (!r) { rows.set(key, { ...p, playing, ids: [p.id], rooms: [p.room] }); continue; }
    r.ids.push(p.id); if (!r.rooms.includes(p.room)) r.rooms.push(p.room);
    r.art ||= p.art; r.volume ??= p.volume; r.canPlay ||= p.canPlay; r.canVolume ||= p.canVolume;
  }
  return [...rows.values()].sort((a, b) => b.playing - a.playing);
}

/* The next volume up or down, in steps of 5 from 0 to 100 */
export const nextVolume = (v, up) => Math.max(0, Math.min(100, up ? (Math.floor(v / 5) + 1) * 5 : (Math.ceil(v / 5) - 1) * 5));
