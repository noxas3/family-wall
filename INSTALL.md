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
A page then pops up with what's new, once on the wall and once on each phone. **Family wall > Updates**
lists every version so far.

Home Assistant looks for new versions of Family Wall about every two days. **Check for updates**
looks right away. Updates also appear under Settings in Home Assistant.

**To go back to an older version:** open Family Wall in the Marketplace, choose to download it
again, and pick the version. Before going back to a version older than 0.12.0, set Setup > Time zone to
**Same as Home Assistant**, because older versions cannot read that choice.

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
later under Settings > Setup. It opens a page with three choices: the app, the phone's
browser, or getting the app. The phone must be on the home Wi-Fi. If the code stops working, the
Pi's address probably changed, so give the Pi a fixed address in the router.

The app stays signed in, so after the first time only step 4 is needed. A computer's browser
works too, at the same address.

| Login | Who uses it | What it can do |
| --- | --- | --- |
| Owner | You or the homeowner, on a phone | Setup, accounts, factory reset and all settings |
| Family member (optional, a normal Home Assistant user) | Anyone else, on a phone | Colors, layout and other settings |
| Wall | Only the wall screen | Shows the wall |
| Support (optional) | The installer, only while the home allows it | Everything in Home Assistant |

## Set up (in the panel)

Sign in as the owner on a phone or computer and choose **Family wall** from the menu. It walks
through:

1. **Calendars:** connect each Apple account with an app-specific password, and each Google
   calendar with its private link. See Google Calendar below.
2. **Cameras:** pick a brand and sign in. See the list below.
3. **Lights:** switch on what should appear, and pick a room for each.
4. **Weather:** choose the forecast and storm alerts, and check that the town shown is right.
5. **Time zone:** starts on Home Assistant's. Pick another if the clock on the wall is wrong.
6. **Wall login:** create the wall's own user.
7. **Support (optional):** create a login for the installer. See Support access below.
8. **Finish.** The wall screen starts by itself.

To change anything later, open **Family wall** as the owner. **Setup** is at the top and lists every
step with what is chosen now. Tap one to change it, then **Done**. Nothing else is erased.

## Google Calendar

Apple and Google calendars can be mixed. Google needs one link for each calendar, copied on a computer:

1. Open Google Calendar's settings, and choose the calendar under **Settings for my calendars**.
2. Choose **Integrate calendar**, and copy the link under **Secret address in iCal format**.
3. Open Family wall as the owner, then **Setup > Calendars > Google**. Give it a name and paste the link.

- **Anyone who has the link can read that calendar.** If it gets out, press **Reset** next to it in
  Google, which makes a new link and stops the old one.
- **After a reset**, the wall says a calendar is not answering. In Home Assistant, open **Settings >
  Devices & services > Remote Calendar**, choose **Reconfigure** for that calendar, and paste the new link.
- The wall only reads calendars. Add and change events in Google Calendar as usual. Home Assistant asks
  Google for changes every ten minutes and the wall reads them every fifteen, so allow about half an hour.
- **No secret address?** Some work and school accounts have it switched off by their administrator.
- Home Assistant stores the link, so it is also in its backups. Factory reset removes it.

## Seasons

Forest, Hills, Mountains, Prairie and Bayou follow the plants outside. Home Assistant reads daily
average temperatures for the home's area from NOAA's regional climate centers (rcc-acis.org), free
and without an account. It sends the location rounded to about half a mile. The service covers the
mainland United States. Elsewhere, or if it is down, the wall uses rough normal temperatures for
the latitude. To turn this off: Settings > Appearance > Follow the seasons.

The rules and their numbers are in `season.py`. They fit a typical mix of leafy trees, so expect
them to be off by a week or two from any one tree.

## Forecast

Tap the clock and weather to fill the screen with the next 24 hours and 10 days. The forecast chosen in
setup goes first. When it has fewer than ten days or no hours, Home Assistant gets the rest from MET
Norway (api.met.no), free and without an account. It sends the location rounded to about half a mile.
Very early in the morning the tenth day may be missing until the next forecast is out.

## Move and resize the cards

On the wall or a phone, open Settings > **Layout**. It shows a small picture of the wall.

1. Tap the card you want to move. It is filled in with color.
2. Tap a dashed spot marked **Here**. If that area is full, tap a card marked **Swap** to trade places.

To change a card's size, tap it, choose **Small**, **Medium** or **Large** below the picture, look at the
picture, then tap **Keep this size**. Medium is the standard size.

- A Large card also makes the cards next to it wider or taller, and the calendar gets smaller. When every
  card in an area is Small, the calendar gets bigger.
- Small music leaves out the cover, and small cameras show one picture. A camera button has only one size.
- Photos, lights, music, to-dos and cameras go beside the calendar or under it. Up to three fit under it.
  Beside it, three fit, or four when nothing is under the calendar.
- Tap the calendar, or the clock and weather, to move it to the other side. The calendar always takes
  the space that is left.
- **Undo this change** takes back the last change, and **Use the standard layout** puts everything back.
- Only cards that are set up and switched on are in the picture.

## Support access

This lets the home decide when the installer can sign in to its Home Assistant.

**Set it up once, during the install:**

1. Signed in as the owner, open Family wall > Support > **Set up a support login**. Use a different
   password for every home. The login stays off until someone at home allows it.
2. Give the **owner** login to the homeowner, and do not keep a copy. Home Assistant does not let
   the owner login be switched off, so the switch cannot stop someone who has it.
3. If support should work from outside the home, the home also needs a remote connection. This
   switch does not make one, and does not depend on which one you choose.

**When help is needed:** on the wall, open Settings > Support and choose 1 hour, 1 day or 7 days. If
settings has a PIN, it is needed here too. The owner can do the same on a phone.

| Banner on the wall | What it means |
| --- | --- |
| None | Access is off. The support password does not work |
| Dark | Access is on, but support has not signed in |
| Yellow with stripes | Support is signed in. It appears within a few seconds |

The yellow banner stays until support signs out or access ends, even if support only closed the
page, because they could still come back. **Stop access** on the banner takes two taps and no PIN. It
signs support out right away. When the time is up the same thing happens by itself.

**What the switch cannot do**

- Support is an administrator while access is on. A new login they make stays off until the owner
  approves it (see New logins), but they could still change a login that was already there, or
  tamper with Family Wall itself. If you are unsure, check Settings > People in Home Assistant
  afterward.
- It controls Home Assistant's own sign-in. An add-on page that is already open, such as a terminal,
  can stay open for a while after access ends. Other ways in, such as SSH or a remote connection
  that reaches the whole computer, are not covered.
- It needs Family Wall to be running. If Family Wall is disabled or removed, the login is closed.

## New logins

Family Wall watches for logins added to Home Assistant, and shows a blue notice on the wall.

| When it was made | What happens | What the owner can do |
| --- | --- | --- |
| During support access | Switched off right away | Approve it, or keep it off |
| At any other time | It works | Keep it, or switch it off |

The owner decides on a phone, in the notice at the top of Family wall or under **Support**. Nobody
else can, not even another administrator. The notice stays until then.

- This also applies to a login the owner makes while support access is on: approve it afterward.
- A login that is off here has to be approved here. If it is enabled in Home Assistant's own
  settings, Family Wall switches it off again.
- Logins that were there before this version, the wall and support logins made in setup, and the
  ones Home Assistant makes for its own apps are left alone.
- It is a strong safeguard, not a lock. Someone with full control of Home Assistant could turn
  Family Wall off.

## Factory reset

Signed in as the owner on a phone: Family wall > Lock and reset > Factory reset. It erases the
setup, colors, names and PIN, and disconnects the accounts you leave switched on in its list.
Home Assistant, its lights and rooms, and the wall's login stay. The support login stays too, switched off. A forgotten PIN does not need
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

## HomePod

The Now playing card appears by itself when a HomePod is in Home Assistant, and there is nothing to
switch on in Family Wall. Home Assistant usually finds a HomePod on the home network and offers it
under **Settings > Devices & services**, as **Apple TV**. An Apple TV alone does not bring up the card.

- If the HomePod will not connect, open the **Home** app on an iPhone, go to **Home Settings >
  Speakers & TV**, and allow **Everyone** or **Anyone On the Same Network**.
- Speakers playing the same song share one row, and its buttons work on all of them.
- Tap the card anywhere beside its buttons to see the cover, the song and the buttons large.
- A paused song stays on the card for 30 minutes.
- Sound that an Apple TV plays through a HomePod belongs to the Apple TV, so it may not show.
- To switch the card off or leave out a HomePod: Settings > Devices, on the wall or a phone.

## Photo slideshow

This is optional. It shows the photos of one iCloud shared album, with no Apple Account sign-in.

1. On an iPhone, open **Photos** and make a shared album just for the wall.
2. In its sharing options, choose **Anyone with the Link**. Older iPhones call this **Public Website**.
3. Copy the link. Open Family wall as the owner, then **Setup > Photo slideshow**, and paste it.

- **Anyone who gets the link can see the album.** Only use photos the family would not mind a stranger
  seeing. Family Wall keeps the link in Home Assistant's storage, which is also in its backups, and never
  shows it on a screen.
- The newest 300 photos are copied to Home Assistant, about 75 MB, and made small enough for a Raspberry
  Pi 3 screen. Videos are left out. New and deleted photos follow within about an hour,
  or within a day if you choose **Once a day** in Settings > Photos.
- Apple offers no official way for apps to read a shared album, so a change by Apple can stop new photos
  from arriving. The wall then keeps the photos it has, and Settings > Photos says what is wrong.
- Upgrading an older album in iOS 27 can change its link. If photos stop arriving, connect the new link.
- To remove everything from the home: Setup > Photo slideshow > Disconnect. The album in iCloud stays.

### Google Photos (not available yet)

Setup > Photos offers **Sign in with Google** once Google has approved Family Wall. The owner signs in on
Google's own page and chooses the albums there. New photos in them follow by themselves.

- Only the chosen albums are read. Google leaves out some pictures by itself, such as screenshots.
- The sign-in key is kept in Home Assistant's storage, which is also in its backups. It is never shown on
  a screen, and it only opens the albums chosen for this wall.
- Disconnect, factory reset and deleting Family Wall all delete the copies and sign the wall out of Google.
- **To test it before the approval:**
  1. At [console.cloud.google.com](https://console.cloud.google.com), make a project and switch on the
     **Google Photos Ambient API** in its API library.
  2. Under **Google Auth Platform**, fill in the branding, choose **External**, and add your own Google
     account as a test user.
  3. Make a client of the type **TVs and Limited Input devices**.
  4. Put its two values in a file named `family_wall_google.json` in Home Assistant's config folder,
     then restart: `{"client_id": "...", "client_secret": "..."}`
  5. Google ends test sign-ins after 7 days, so sign in again after that. Never put this file on GitHub.

## To-do lists

The to-do card is optional and stays hidden until a list is switched on. Signed in as the owner on a
phone: Family wall > Setup > To-do lists. Make a list for each person, or one for the whole family.
A list with the same name as someone on the calendar gets that person's color.

- **To tick something off:** tap it on the wall. Tap it again to bring it back. It leaves the card
  after a few seconds, stays under **See all** until midnight, and is never deleted from the list.
- Tap empty space in the card, a list's name or **See all** to open every list large.
- **To add something:** on a phone, open Family wall and choose **To-do**, or open **To-do lists** in
  the Home Assistant app. That is also where to-dos are deleted, reordered or given a due date.
- To-do lists from other services in Home Assistant, such as Todoist, can be switched on here too.
- Anyone at the wall can tick things off, with or without a settings PIN.
- A to-do does not repeat by itself. An automation in Home Assistant can add one every day or week.
- To change a list's name on the wall or its color, or to hide it: Settings > Devices.
- Factory reset deletes the lists made here, with everything on them, unless they are switched off
  in its list.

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

- **Passwords and Google links** go straight to Home Assistant's own connections. Family Wall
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
