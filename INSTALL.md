# Family Wall: install guide

Tested on Home Assistant 2026.12 with sample lights and weather, and stand-ins for Apple
Calendar, Blink, eufy, the alert feed and the Marketplace. It has not run on a Raspberry Pi, or
with any real camera or real Apple or National Weather Service service yet.

## Install (once per home)

1. Make a Home Assistant backup, and update to 2026.12 or later.
2. In Home Assistant, open **Settings > Marketplace** and choose **Add from link**.
3. Enter `noxas3/family-wall`. The first time, it asks you to sign in to GitHub. A free account
   is enough, and it only gets to see public information.
4. Open **Family Wall** in the Marketplace, download it, and restart Home Assistant if it asks.
5. Settings > Devices & services > Add integration > **Family Wall** > Submit.

**Already copied the files in by hand?** Do steps 1 to 4. The download replaces the files, and your
setup, colors and PIN are kept.

**Without the Marketplace:** copy the `family_wall` folder into `custom_components` in Home
Assistant's config folder, restart, then do step 5. You then have to copy in each new version too.

## Updates

As the owner, open **Family wall > Updates** on a phone. Tap **Update**, then **Restart to
finish**. The wall comes back by itself on the new version, with everything kept.

Home Assistant looks for new versions of Family Wall about every two days. **Check for updates**
looks right away. Updates also appear under Settings in Home Assistant.

**To go back to an older version:** open Family Wall in the Marketplace, choose to download it
again, and pick the version.

If you tried version 0.1, delete the `family_wall:` lines from configuration.yaml first.

## Open Family Wall on a phone

There is no separate Family Wall app or account. It is a page inside Home Assistant's free app.

1. Install **Home Assistant** from the App Store or Google Play.
2. With the phone on the home's Wi-Fi, open the app and connect to the server it finds. If it
   finds none, enter `http://homeassistant.local:8123`.
3. Sign in with the **owner** login. That is the user name and password made when Home Assistant
   was first started, not an Apple or Blink login, and not the wall's login.
4. Open the menu (the three lines at the top left) and tap **Family wall**.

**Quicker way:** scan the QR code on the wall. It is on the "Almost ready" page before setup, and
later under Settings > Add or connect. It opens a page with three choices: the app, the phone's
browser, or getting the app. The phone must be on the home Wi-Fi. If the code stops working, the
Pi's address probably changed, so give the Pi a fixed address in the router.

The app stays signed in, so after the first time only step 4 is needed. A computer's browser
works too, at the same address.

| Login | Who uses it | What it can do |
| --- | --- | --- |
| Owner | You or the homeowner, on a phone | Setup, accounts, factory reset and all settings |
| Family member (optional, a normal Home Assistant user) | Anyone else, on a phone | Colors, layout and other settings |
| Wall | Only the wall screen | Shows the wall |

## Set up (in the panel)

Sign in as the owner on a phone or computer and choose **Family wall** from the menu. It walks
through:

1. **Calendars:** connect each Apple account with an app-specific password.
2. **Cameras:** pick a brand and sign in. See the list below.
3. **Lights:** switch on what should appear, and pick a room for each.
4. **Weather:** choose the forecast and storm alerts, and check that the town shown is right.
5. **Wall login:** create the wall's own user.
6. **Finish.** The wall screen starts by itself.

To change anything later: Family wall > Add or connect > Open setup.

## Seasons

Forest, Hills, Mountains, Prairie and Bayou follow the plants outside. Home Assistant reads daily
average temperatures for the home's area from NOAA's regional climate centers (rcc-acis.org), free
and without an account. It sends the location rounded to about half a mile. The service covers the
mainland United States. Elsewhere, or if it is down, the wall uses rough normal temperatures for
the latitude. To turn this off: Settings > Appearance > Follow the seasons.

The rules and their numbers are in `season.py`. They fit a typical mix of leafy trees, so expect
them to be off by a week or two from any one tree.

## Factory reset

Signed in as the owner on a phone: Family wall > Lock and reset > Factory reset. It erases the
setup, colors, names and PIN, and disconnects the accounts you leave switched on in its list.
Home Assistant, its lights and rooms, and the wall's login stay. A forgotten PIN does not need
this: the owner can switch the PIN off on the same page.

To hand the hardware to another family, also erase Home Assistant itself, because its owner
login, home location, backups and other devices are not part of the wall.

## Camera brands

| Brand | How it connects | On the wall |
| --- | --- | --- |
| Blink | Sign in here | Latest picture. A tap takes a new one |
| Ring | Sign in here | Picture from the last recording. Needs a Ring subscription |
| eufy | One community download first, then sign in here | Picture from the last detection |
| Reolink | Sign in here, on the home network | New picture every 10 seconds, every second when opened |
| UniFi Protect | Sign in here, on the home network | Same as Reolink |
| Tapo or Kasa | Sign in here, one camera at a time | Same as Reolink |
| Other local camera | ONVIF, on the home network | Same as Reolink |
| Google Nest | Finish in Home Assistant | Depends on the model |
| Arlo, Wyze | Not supported yet | |

Battery cameras are never asked for pictures on a timer, whatever the brand.

**eufy:** search for "Anker eufy Home Security" in Home Assistant's Marketplace (called HACS on
older versions), download it and restart. Use a second eufy account that the home is shared
with. Volunteers maintain it, so a eufy change can break it.

To offer another brand, add one line to `CAMERA_BRANDS` in `frontend/signin.js`.

## Start the wall screen

Install the HAOSKiosk add-on. Enter the wall login, and set the dashboard to `family-wall`.
Leave its remote control on its usual port (8080), with no token.

If the screen is ready before Home Assistant, it shows an error page or "404: Not Found" at first.
That is normal. Once Home Assistant and Family Wall are running, they tell the screen to open the
wall. In testing that took under a minute.

Set the add-on's Browser Refresh to 3600 (once an hour). It is only a backup now, and a short one
can interrupt someone who is using the settings. If you change the remote control port or add a
token, the wake-up cannot reach the screen and this refresh is what brings the wall back.

## Good to know

- **Passwords** go straight to Home Assistant's own Apple and camera connections. Family Wall
  does not save them. Home Assistant does, and they are in its backups, so keep backups safe.
- **Setup is owner-only.** The wall's login cannot add accounts or devices.
- **Cameras** show pictures, not smooth video. Blink takes a new one at most once a minute per
  camera, to save batteries.
- **Weather alerts** are checked every minute. If checks fail for 10 minutes, the wall says
  so. This is not a warning system: keep phone alerts and a weather radio.
- **Hurricane warnings** can come a day or more early. The red box shows at once. The storm
  scene stays on only when the wind reaches 39 mph.
- **The PIN** keeps children and guests out of settings. It is not strong security.
- **Labels still work.** Any device labeled `Wall Display` appears without opening setup.
- **To remove it**, delete Family Wall in Devices & services, then delete the folder.
