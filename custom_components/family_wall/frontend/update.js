/* ================= FINDS OUT IF THERE IS A NEW VERSION =================
   Home Assistant's Marketplace watches Family Wall's GitHub page and downloads new versions.
   This file only reads what the Marketplace says, so the Updates page can show it. */

const REPO = 'github.com/noxas3/family-wall/';      // where Family Wall is published
const plain = v => String(v || '').replace(/^v/, ''); // "v0.5.0" and "0.5.0" are the same version
const isVersion = v => /^\d+\.\d+/.test(v);          // false for the code of a single change, like "a1b2c3d"

/* hass     Home Assistant's own data
   running  the version of Family Wall that is running right now
   Gives back:
     linked     true when the Marketplace manages Family Wall in this home
     waiting    a downloaded version that starts after a restart, or ''
     offered    a newer version that can be downloaded, or ''
     busy       true while downloading
     reachable  false when the Marketplace could not reach GitHub
     entity     the update's name in Home Assistant
     repo       the number the Marketplace knows Family Wall by */
export function readUpdate(hass, running) {
  // Only look at updates made by the Marketplace, then find ours by its GitHub address or its icon
  const entity = Object.keys(hass.states).find(id => {
    if (!id.startsWith('update.') || hass.entities[id]?.platform !== 'marketplace') return false;
    const a = hass.states[id].attributes;
    return `${a.release_url || ''}/`.toLowerCase().includes(REPO) || /\/integration\/family_wall\//.test(a.entity_picture || '');
  });
  const none = { running, linked: false, waiting: '', offered: '', busy: false, reachable: false, entity: null, repo: null };
  if (!entity) return none;
  const state = hass.states[entity], a = state.attributes;
  const device = hass.devices[hass.entities[entity].device_id];
  const repo = device?.identifiers?.find(([owner]) => owner === 'marketplace')?.[1] || null;
  const onDisk = plain(a.installed_version), latest = plain(a.latest_version);
  return {
    running, linked: true, entity, repo,
    // The files changed but Home Assistant still runs the old ones
    waiting: isVersion(onDisk) && onDisk !== plain(running) ? onDisk : '',
    offered: state.state === 'on' ? latest : '',
    busy: !!a.in_progress,
    reachable: state.state !== 'unavailable',
  };
}
