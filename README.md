# Family Wall

A touchscreen family calendar and smart home wall for [Home Assistant](https://www.home-assistant.io/).

- **Calendars** from Apple and Google, with a color for each person
- **Weather scenes** that move with the real forecast, seasons and holidays
- **52 holidays** with their own moving scenes, switched on or off by category: federal, seasonal, Christian,
  Jewish, Muslim and pagan
- **Storm alerts** from the National Weather Service (United States)
- **Lights, outlets and cameras**, chosen in a simple setup on a phone
- **To-do lists** for each person, ticked off on the wall and added from a phone
- **Now playing** on a HomePod, with play, pause and volume
- **Photo slideshow** from an iCloud shared album, in a card or over the whole screen
- **Your own layout:** choose where each card sits, and how big it is, on a small picture of the wall
- **Updates** with one tap, and a page that shows what's new after each one
- **Support access** that the household switches on and off, with a banner while support is signed in
- **New login notices**, so nobody is added to the home without the owner knowing

## Install

Family Wall needs Home Assistant 2026.12 or later.

1. In Home Assistant, open **Settings > Marketplace > Add from link**.
2. Enter `noxas3/family-wall`, then download **Family Wall** and restart if asked.
3. Go to **Settings > Devices & services > Add integration** and choose **Family Wall**.
4. Open **Family wall** from the menu and follow the steps.

[INSTALL.md](INSTALL.md) covers the wall screen, camera brands, updates and factory reset.

Family Wall is not a warning system. Keep phone alerts and a weather radio.

## For the maintainer: publishing a new version

1. Change the version in `custom_components/family_wall/manifest.json` and in `__init__.py`.
2. Add a section for it at the top of `CHANGELOG.md`, with the date. It becomes the release notes and the
   What's new page that pops up in every home, so write it for families.
3. Run `python3 scripts/whats_new.py`, which copies the changelog into the page.
4. Push to `main`. GitHub runs the checks and, if they pass, publishes the release.

A version like `0.6.0b1` is published as an early version. Only homes that turned on early versions
for Family Wall in the Marketplace are offered it.

Do not attach a zip file to a release. The Marketplace downloads the code itself.

## Copyright

No open-source license is given. The Figtree font has its own license, in
`custom_components/family_wall/frontend/figtree-LICENSE.txt`.
