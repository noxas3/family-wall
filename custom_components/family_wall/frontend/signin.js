/* ================= CONNECTING ACCOUNTS =================
   Each brand asks for different things: a password, a code, a picture puzzle, an address.
   Home Assistant already knows every brand's steps, so this file shows whatever step it
   asks for next. To offer another brand, add one line to CAMERA_BRANDS.

   Passwords are sent once to Home Assistant, cleared from the page, and never saved here. */

/* domain  = the integration's name inside Home Assistant
   note    = what to expect on the wall
   before  = shown above the form
   install = set when the brand needs a community integration first
   away    = set when setup cannot be done here; the text says why */
export const CAMERA_BRANDS = {
  blink: { name: 'Blink', note: 'Shows the latest picture. Tapping one takes a new picture.' },
  ring: { name: 'Ring', note: 'Shows a picture from the last recording. This needs a Ring subscription.' },
  eufy_home_security: { name: 'eufy', note: 'Shows the picture from the last detection.',
    before: 'Use a second eufy account that your home is shared with. If this one is also signed in on a phone, eufy signs one of them out. Check the password first, because failed tries can lock the account for 24 hours.',
    install: ['In Home Assistant, open Settings, then Marketplace. On older versions this is called HACS.', 'Search for “Anker eufy Home Security” and download it.', 'Restart Home Assistant, then come back here.'],
    warn: 'This connection is made by volunteers, not by eufy, so a eufy change can break it.' },
  reolink: { name: 'Reolink', note: 'Works without the internet. Plug-in models update every few seconds.', before: 'Connect each camera, or one Reolink hub or recorder. Its address is in the Reolink app under network information.' },
  unifiprotect: { name: 'UniFi Protect', note: 'Works without the internet. Connects every camera at once.', before: 'Use a local user made on the UniFi console, not a Ubiquiti cloud account. If you are not sure which to choose, pick the first one.' },
  tplink: { name: 'Tapo or Kasa', note: 'Works on the home network.', before: 'Leave the address blank to search the home network. Connect one camera at a time.' },
  onvif: { name: 'Other local camera', note: 'For cameras that support ONVIF, a common standard.' },
  nest: { name: 'Google Nest', away: 'Google makes each home register as a developer first, which takes several extra steps. Home Assistant walks through them.' },
  arlo: { name: 'Arlo', away: 'Home Assistant has no official Arlo connection, and we have not tested the community ones.', none: true },
  wyze: { name: 'Wyze', away: 'Home Assistant has no official Wyze connection. The community ones need extra software that we have not tested.', none: true },
};
/* Plain wording for the errors people hit most. Anything else uses Home Assistant's own wording. */
const PROBLEMS = {
  caldav: { invalid_auth: 'Apple did not accept that. Check the email, and use an app-specific password instead of your normal one.', cannot_connect: 'Could not reach Apple. Check the internet connection and try again.' },
  remote_calendar: { already_configured: 'A calendar with that name or link is already connected. If it is not in the list above, or its link changed, see Google Calendar in the install guide.', forbidden: 'Google refused that link. It may have been reset, so copy the newest one.', cannot_connect: 'Google did not accept that link. Copy it again, and check the internet connection.', timeout_connect: 'Google took too long to answer. Try again in a moment.', invalid_ics_file: 'Home Assistant could not read that calendar. Check that the link is the “Secret address in iCal format”.' },
  blink: { invalid_auth: 'Blink did not accept that. Check it in the Blink app before trying again, because repeated tries can lock the account.', invalid_access_token: 'The code was not accepted. Start again to get a new one.', cannot_connect: 'Could not reach Blink. Wait a few minutes and try again.', unknown: 'Could not reach Blink. Check the internet connection, then try again.' },
  ring: { invalid_auth: 'Ring did not accept that. Check it in the Ring app, then try again.', unknown: 'Could not reach Ring. Check the internet connection and try again.' },
  onvif: { onvif_error: 'Could not talk to that camera. Check the address and port, and that ONVIF is switched on in the camera’s own app.', auth_failed: 'The camera did not accept that user name or password. Some cameras need a separate ONVIF user, made in their own app.', no_onvif_service: 'Something answered, but it is not an ONVIF camera. Check the address and port.', no_h264: 'This camera does not send video in a format Home Assistant can use. Try switching it to H264 in its own app.' },
  eufy_home_security: { invalid_auth: 'eufy did not accept that. Check it in the eufy app before trying again, because failed tries can lock the account for 24 hours.', invalid_captcha: 'Those characters did not match. Try the new picture.', invalid_verify_code: 'That code was not accepted. Use the newest one from eufy’s email.', login_limited: 'eufy is refusing sign-ins for now. Stop and wait a day, because each try restarts the wait.' },
};
/* These two have their own forms on the Calendars step, so the camera step leaves them out */
export const CALENDARS = ['caldav', 'remote_calendar'];
const COMMON = { invalid_auth: 'Those sign-in details were not accepted. Check them and try again.', cannot_connect: 'Could not reach it. Check the address, and that it is switched on and on the home network, then try again.', no_devices_found: 'Nothing was found on the home network. Start again and enter the address.', timeout: 'It took too long to answer. Try again in a moment.', unknown: 'That did not go through. Check the internet connection and what you typed, then try again.' };
const CODE_WRONG = 'That code was not accepted. Check it and try again.';
const OFFLINE = 'Home Assistant is not answering. Check that this device is on the home network, then try again.';
const ANY = 'Something went wrong. Wait a minute and try again.';
const LABELS = { username: 'Email', email: 'Email', password: 'Password', host: 'Address, such as 192.168.1.50', pin: 'Code', '2fa': 'Code', verify_code: 'Code', api_key: 'API key' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const pretty = s => String(s).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());

/* getHass() gives the live Home Assistant object. changed() redraws. done(brand) runs once connected. */
export function createSignin(getHass, changed, done) {
  let brand = null, step = null, busy = false, bad = '', good = '', missing = false, run = 0;
  const h = getHass, post = (id, data) => h().callApi('POST', 'config/config_entries/flow' + (id ? '/' + id : ''), data);
  const drop = s => s?.flow_id && !['create_entry', 'abort'].includes(s.type) && h().callApi('DELETE', 'config/config_entries/flow/' + s.flow_id).catch(() => {});
  const words = (path, fill) => { const t = h().localize?.(`component.${brand}.config.${path}`, fill); return t || ''; };
  const plain = t => t.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*`#]/g, '').trim();   // Home Assistant's text uses Markdown
  const isCode = n => /pin|2fa|code|otp|mfa/i.test(n), secret = f => /password|secret|api_key|token/i.test(f.name) || f.selector?.text?.type === 'password';

  /* ---------- Moving through the steps ---------- */
  const problem = r => { const list = Object.values(r.errors || {}); if (!list.length) return ''; const e = list[0], fields = r.data_schema || [];
    if (e === 'invalid_auth' && fields.length && fields.every(f => isCode(f.name))) return CODE_WRONG;
    return PROBLEMS[brand]?.[e] || COMMON[e] || plain(words(`error.${e}`, r.description_placeholders || {})) || ANY; };
  const take = async (r, mine) => {
    if (mine !== run) { drop(r); return; }
    step = r; bad = problem(r);
    if (r.type === 'create_entry') { step = null; const b = brand; good = await done(b, r.result?.entry_id); if (mine === run) { busy = false; if (!CALENDARS.includes(b)) brand = null; } }
    else if (r.type === 'abort') { step = null; if (/already_configured/.test(r.reason) && !PROBLEMS[brand]?.[r.reason]) good = 'That one is already connected.'; else bad = PROBLEMS[brand]?.[r.reason] || COMMON[r.reason] || plain(words(`abort.${r.reason}`, r.description_placeholders || {})) || ANY; }
    busy = false; changed();
  };
  const send = async (id, data) => {
    const mine = run; busy = true; bad = good = ''; changed();
    try { await take(await post(id, data), mine); }
    catch (e) { if (mine !== run) return; busy = false; if (/unknown.?flow|404/i.test(JSON.stringify(e?.body || e?.status_code || ''))) { step = null; bad = 'That sign-in timed out. Start again.'; } else bad = h().connected === false || e instanceof TypeError ? OFFLINE : ANY; changed(); }
  };
  const api = {
    get brand() { return brand; }, get busy() { return busy; }, get message() { return { bad, good }; },
    /* Choose a brand and fetch its first step */
    async start(b) {
      api.cancel(); brand = b; const mine = run; if (CAMERA_BRANDS[b]?.away) return changed();
      busy = true; changed();
      try { await h().callWS({ type: 'manifest/get', integration: b }); } catch (e) { if (mine === run) { busy = false; missing = true; changed(); } return; }
      try { await h().loadBackendTranslation?.('config', b); } catch (e) { /* the built-in labels are used instead */ }
      if (mine === run) await send(null, { handler: b, show_advanced_options: false });
    },
    cancel() { run++; drop(step); brand = null; step = null; busy = false; bad = good = ''; missing = false; },
    clear() { bad = good = ''; },
    pick(option) { if (!busy && step) send(step.flow_id, { next_step_id: option }); },
    /* Send the form. Returns after the answer has been shown. */
    submit(form) {
      if (busy || !step) return; const data = {}, v = new FormData(form);
      for (const f of step.data_schema || []) {
        const kind = f.type === 'boolean' || f.selector?.boolean ? 'bool' : /integer|float/.test(f.type) || f.selector?.number ? 'num' : 'text', raw = v.get(f.name);
        if (kind === 'bool') { if (form.elements[f.name]) data[f.name] = raw === 'on'; else if (f.default !== undefined) data[f.name] = f.default; continue; }
        const t = secret(f) ? String(raw || '') : String(raw || '').trim();
        if (!t) { if (f.required && f.default !== undefined) data[f.name] = f.default; continue; }
        data[f.name] = kind === 'num' ? +t : t;
      }
      form.querySelectorAll('[data-secret]').forEach(i => { i.value = ''; i.dataset.clear = 1; });
      return send(step.flow_id, data);
    },
    /* Apple uses its own simpler form, so the two answers are passed in directly */
    apple(username, password) {
      const bare = password.replace(/[\s-]/g, ''); if (/^[a-z]{16}$/i.test(bare)) password = bare.toLowerCase().match(/.{4}/g).join('-');   // spaces or missing dashes are fine
      return api.calendar('caldav', { url: 'https://caldav.icloud.com/', username, password, verify_ssl: true });
    },
    /* Google needs no account: its private link is handed to Home Assistant's Remote Calendar */
    google: (name, url) => api.calendar('remote_calendar', { calendar_name: name, url, verify_ssl: true }),
    /* Start a calendar connection and answer its first question right away */
    async calendar(kind, answers) {
      api.cancel(); brand = kind; const mine = run; busy = true; changed();
      try { const first = await post(null, { handler: kind, show_advanced_options: false }); if (mine !== run) return drop(first); step = first; } catch (e) { busy = false; bad = h().connected === false || e instanceof TypeError ? OFFLINE : ANY; return changed(); }
      await send(step.flow_id, answers);
      if (step) { const s = step; drop(s); step = null; }           // a failed try starts fresh next time
    },

    /* ---------- Drawing ---------- */
    picker: () => `<h3>Connect cameras</h3><div class="row" role="group" aria-label="Camera brands">${Object.entries(CAMERA_BRANDS).map(([k, b]) => `<button class="b" data-brand-pick="${k}">${esc(b.name)}</button>`).join('')}</div>`,
    html() {
      const b = CAMERA_BRANDS[brand], head = `<h3>Connect ${esc(b.name)}</h3>${b.note ? `<p>${esc(b.note)}</p>` : ''}`, back = `<button class="b" type="button" data-brand-cancel>Choose another brand</button>`, dash = '/config/integrations/dashboard';
      const box = x => `<div class="box">${head}${x}</div>`, link = (t, to) => `<a class="b linkb" href="${to}" data-go>${t}</a>`;
      if (b.away) return box(`<p>${esc(b.away)}</p><div class="row">${b.none ? '' : link('Continue in Home Assistant', `${dash}/add?domain=${brand}`)}${back}</div>`);
      if (missing) return box(b.install ? `${b.warn ? `<p>${esc(b.warn)}</p>` : ''}<p>It needs one extra download first:</p><ol>${b.install.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="row"><button class="b go" type="button" data-brand-pick="${brand}">I've done this</button>${back}</div>` : `<p>This version of Home Assistant does not include ${esc(b.name)}.</p>${back}`);
      if (!step) return box(`<p>${busy ? 'One moment…' : ''}</p><div class="row">${busy ? '' : `<button class="b go" type="button" data-brand-pick="${brand}">Start again</button>`}${back}</div>`);
      const fill = step.description_placeholders || {}, id = step.step_id, first = !step.last_step && /^(user|init)$/.test(id), text = brand === 'blink' && id === '2fa' ? 'If Blink sent a code by text or email, enter it. If it sent an email asking to allow access, approve that and leave this blank.' : first ? b.before || '' : plain(words(`step.${id}.description`, fill));
      if (step.type === 'menu') { const m = step.menu_options, o = Array.isArray(m) ? m.map(k => [k, words(`step.${id}.menu_options.${k}`) || pretty(k)]) : Object.entries(m); return box(`<p>${esc(text)}</p><div class="row">${o.map(([k, t]) => `<button class="b go" type="button" data-menu="${esc(k)}">${esc(t)}</button>`).join('')}${back}</div>`); }
      if (step.type !== 'form') return box(`<p>${esc(b.name)} needs a step that only Home Assistant's own page can show.</p><div class="row">${link('Continue in Home Assistant', dash)}${back}</div>`);
      // A picture puzzle arrives inside the step's text. Only a plain embedded picture is ever shown.
      const pic = Object.values(fill).find(x => /^data:image\/(png|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(x));
      const fields = (step.data_schema || []).filter(f => f.type !== 'constant' && !f.selector?.constant && f.type !== 'expandable'), must = fields.filter(f => f.required && f.default === undefined), main = (must.length ? fields.filter(f => f.required && !(f.default !== undefined && !must.includes(f) && /port|verify|https|ssl/i.test(f.name))) : fields).sort((a, b) => (b.name === 'host') - (a.name === 'host')), extra = fields.filter(f => !main.includes(f));
      return `<form data-brand="${brand}" class="box">${head}${b.warn && first ? `<p>${esc(b.warn)}</p>` : ''}${text ? `<p>${esc(text)}</p>` : ''}${pic ? `<img class="puzzle" src="${pic}" alt="Picture puzzle from ${esc(b.name)}">` : ''}${main.map(field).join('')}${extra.length ? `<details class="more"><summary>More options</summary>${extra.map(field).join('')}</details>` : ''}<div class="row"><button class="b go" type="submit" ${busy ? 'disabled' : ''}>${busy ? 'Connecting…' : first ? 'Connect' : 'Continue'}</button>${back}</div></form>`;
    },
  };
  const field = f => {
    const id = 'x-' + f.name, key = `step.${step.step_id}.data.${f.name}`, label = (f.name === 'host' && LABELS.host) || (/captcha/i.test(f.name) && (f.type === 'boolean' || f.selector?.boolean ? 'Give me a different picture' : 'Characters in the picture')) || (f.name === 'username' && /^(blink|ring)$/.test(brand) && 'Email') || plain(words(key)) || LABELS[f.name] || pretty(f.name), sel = f.selector || {}, now = f.description?.suggested_value ?? f.default ?? '', req = f.required ? 'required' : '';
    if (f.type === 'boolean' || sel.boolean) return `<label class="tick"><input type="checkbox" id="${id}" name="${esc(f.name)}" ${now === true ? 'checked' : ''}> ${esc(label)}</label>`;
    let opts = f.options || sel.select?.options; if (opts && !Array.isArray(opts)) opts = Object.entries(opts);
    if (opts) return `<label class="t">${esc(label)}<select class="in" id="${id}" name="${esc(f.name)}" ${req}>${f.required ? '' : '<option value=""></option>'}${opts.map(o => { const [v, t] = Array.isArray(o) ? o : typeof o === 'object' ? [o.value, o.label] : [o, o]; return `<option value="${esc(v)}"${v === now ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
    const num = /integer|float/.test(f.type) || sel.number, hide = secret(f), code = isCode(f.name) && !hide, mail = /email/i.test(label + f.name) && !hide;
    const hint = sel.country ? 'Two letters, such as US. Leave blank to use this home’s country.' : '';
    return `<label class="t">${esc(label)}<input class="in" id="${id}" name="${esc(f.name)}" type="${hide ? 'password' : num ? 'number' : mail ? 'email' : 'text'}" ${req} ${hide || code ? 'data-secret' : ''} autocomplete="${code ? 'one-time-code' : 'off'}" autocapitalize="none" spellcheck="false" ${num && f.valueMin !== undefined ? `min="${+f.valueMin}"` : ''} value="${hide ? '' : esc(now)}" ${sel.country ? 'maxlength="2" pattern="[A-Za-z]{2}"' : ''}>${hint ? `<small>${hint}</small>` : ''}</label>`;
  };
  return api;
}
