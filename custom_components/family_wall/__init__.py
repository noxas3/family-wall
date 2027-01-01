"""Family Wall: a touchscreen calendar and smart home panel for Home Assistant.

What this file does:
  1. Adds the wall screen to Home Assistant as a panel. Everything else is set up there.
  2. Saves two things in Home Assistant's own storage, so they survive restarts and are
     part of every backup: the setup (which calendars, cameras and lights to show) and
     the homeowner's choices (colors, names, layout).
  3. Checks the National Weather Service for alerts at the home's location.
  4. Reads daily temperatures for the home's area from NOAA's regional climate centers, so
     the trees and grass on the wall match the season outside. See season.py.
  5. Switches the installer's own login on and off, when the household says so. See support.py.
  6. Notices new logins, and keeps those made during support access off. See logins.py.
  7. Keeps small copies of the photos in an iCloud shared album or in Google Photos albums,
     for the slideshow. See photos.py and google_photos.py.
  8. Asks Google for calendar changes every ten minutes, because Home Assistant would only
     look once a day.
  9. Remembers who has read what changed in an update. See news.py.
  10. Asks MET Norway for a longer forecast when Home Assistant's stops short. See forecast.py.

Apple and Blink passwords never come through this file. The setup page hands them
straight to Home Assistant's own CalDAV and Blink integrations. Google Calendar's private
links go to its Remote Calendar integration the same way. Google passwords are only ever
entered on Google's own page.
"""

from __future__ import annotations

import asyncio
from datetime import date, timedelta
import hashlib
import json
import logging
from pathlib import Path
import secrets
import shutil
import time
from typing import Any

import aiohttp
from aiohttp import web

try:  # Newer Home Assistant versions
    import probatio as vol
except ImportError:  # Older versions
    import voluptuous as vol

from homeassistant.auth import EVENT_USER_ADDED, EVENT_USER_REMOVED, EVENT_USER_UPDATED
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import HomeAssistantView, StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.network import NoURLAvailableError, get_url
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .alerts import parse_alerts
from .forecast import Outlook
from .google_app import read_app
from .google_photos import Google, Login
from .logins import HELD, OFF, LoginError, Logins
from .news import News
from .photos import PhotoError, Photos
from .season import plants
from .support import HOURS, Support, SupportError

_LOGGER = logging.getLogger(__name__)

DOMAIN = "family_wall"
VERSION = "0.18.0"  # Keep the same as manifest.json. The tests check this.
NWS_URL = "https://api.weather.gov/alerts/active"
POINT_URL = "https://api.weather.gov/points"  # Names the town nearest to the home
ALERT_EVERY = timedelta(seconds=60)
TEMPS_URL = "https://data.rcc-acis.org/GridData"  # Free, no account. Mainland US only.
SEASON_EVERY = timedelta(hours=6)
# The HAOSKiosk add-on takes commands here, only from this same machine
KIOSK_URL = "http://127.0.0.1:8080"
KIOSK_WAITS = (6, 10, 15, 30, 60, 120, 300)  # Seconds between tries to wake it
ALERT_STALE = 600  # Seconds without a good check before the wall says alerts are offline
MAX_SETTINGS = 20_000  # Characters. Stops a bug or a bad client from filling storage.

PANEL = "family-wall"

# What the setup page may save. Anything else is refused.
SETUP_SCHEMA = vol.Schema(
    {
        vol.Optional("done", default=False): bool,
        vol.Optional("calendars", default=[]): [cv.entity_id],
        vol.Optional("weather", default=None): vol.Any(None, cv.entity_id),
        vol.Optional("alerts", default=True): bool,
        # Such as "America/Chicago". Left out while the wall follows Home Assistant's time zone.
        vol.Optional("time_zone"): cv.string,
        # The non-admin login used by the wall. It gets the full-screen view.
        vol.Optional("wall_user", default=None): vol.Any(None, cv.string),
        # Lights, outlets and cameras switched on or off in the setup page
        vol.Optional("shown", default=[]): [cv.entity_id],
        vol.Optional("removed", default=[]): [cv.entity_id],
        # Accounts connected from the setup page, so a factory reset knows which are its own
        vol.Optional("accounts", default=[]): [cv.string],
    }
)

PHOTOS_EVERY = timedelta(minutes=10)  # photos.py decides if it is really time to look
GOOGLE_EVERY = timedelta(minutes=10)  # How often Google calendars are read again
SUPPORT_EVERY = timedelta(seconds=2)  # How soon the banner notices support signing in
UNLOCK_FOR = 600  # Seconds the wall may change the PIN after it was entered


class Wall:
    """Everything the wall remembers while Home Assistant is running."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store: Store[dict[str, Any]] = Store(hass, 1, DOMAIN)
        self.setup: dict[str, Any] = SETUP_SCHEMA({})
        self.settings: dict[str, Any] = {}
        self.pin: dict[str, str] | None = None
        self.alerts: list[dict[str, Any]] = []
        self.alerts_on = False
        self.last_good = 0.0
        self.listeners: set[Any] = set()
        self.misses = 0
        self.wait_until = 0.0
        self.pin_lock = asyncio.Lock()  # PIN tries are handled one at a time
        self.unlocked: dict[str | None, float] = {}  # Logins that entered the PIN, and until when
        self.stop_timer: Any = None
        self.season: dict[str, Any] | None = None  # What the plants are doing
        self.temps_store: Store[dict[str, Any]] = Store(hass, 1, f"{DOMAIN}_temps")
        self._last_sent: str | None = None
        self.screens: set[Any] = set()  # Open pages signed in as the wall
        self.waking: asyncio.Task[None] | None = None
        self.support = Support(hass.auth, self.save)
        self.logins = Logins(hass.auth, self.save)
        self.news = News(VERSION)
        self.outlook = Outlook(
            lambda: async_get_clientsession(hass),
            f"family_wall/{VERSION} github.com/noxas3/family-wall",  # MET Norway asks for a website
        )
        self.photos = Photos(
            Path(hass.config.path(".cache", DOMAIN, "photos")),
            lambda: async_get_clientsession(hass),
            hass.async_add_executor_job,
            self.save,
            self.tell,
            lambda: self.settings.get("photoCheck") == "day",  # Chosen in Settings > Photos
        )

        self.google_login: Login | None = None  # A sign-in that is going on in setup

    async def load(self) -> None:
        app = await self.hass.async_add_executor_job(read_app, Path(self.hass.config.config_dir))
        if app:
            self.photos.reader = Google(lambda: async_get_clientsession(self.hass), app)
        saved = await self.store.async_load() or {}
        self.setup = SETUP_SCHEMA(saved.get("setup") or {})
        self.settings = saved.get("settings") or {}
        self.pin = saved.get("pin")
        self.support.load(saved.get("support"))
        self.logins.load(saved.get("logins"))
        self.photos.load(saved.get("photos"))
        if self.news.load(saved.get("news"), dt_util.utcnow().isoformat()):
            await self.save()  # Remember the day of the update

    async def save(self) -> None:
        await self.store.async_save(
            {
                "setup": self.setup,
                "settings": self.settings,
                "pin": self.pin,
                "support": self.support.saved(),
                "logins": self.logins.saved(),
                "photos": self.photos.saved(),
                "news": self.news.saved(),
            }
        )

    def snapshot(self) -> dict[str, Any]:
        """What each open screen needs to know. Never includes the PIN, the album link or a sign-in key."""
        return {
            "setup": self.setup,
            "settings": self.settings,
            "locked": self.pin is not None,
            "alerts": self.alerts,
            "phone_link": self.phone_link(),
            "season": self.season,
            "support": self.support.view(),
            "logins": self.logins.view(),
            "photos": self.photos.view(),
            "news": self.news.view(),
            "google": self.photos.reader is not None,  # Is signing in to Google Photos possible yet?
            "version": VERSION,  # Lets an open screen notice an update and reload itself
            "alerts_ok": not self.alerts_on
            or time.monotonic() - self.last_good < ALERT_STALE,
        }

    async def check_photos(self, _now: Any = None) -> None:
        """Look for new photos in the shared album, if the chosen hour or day has passed."""
        await self.photos.check()

    async def check_calendars(self, _now: Any = None) -> None:
        """Read the chosen Google calendars again, so changes reach the wall the same day.

        Home Assistant's Remote Calendar looks once a day by itself. Apple calendars are
        left out, because they are already read fresh each time a screen asks.
        """
        registry = er.async_get(self.hass)
        ids = [
            i
            for i in self.setup["calendars"]
            if (entry := registry.async_get(i)) and entry.platform == "remote_calendar"
        ]
        if ids:
            await self.hass.services.async_call(
                "homeassistant", "update_entity", {"entity_id": ids}, blocking=True
            )

    async def start_google(self) -> None:
        """Begin a new Google sign-in. Raises PhotoError if Google says no."""
        if not self.photos.reader:
            raise PhotoError("Google Photos is not available yet.")
        self.stop_google()
        login = Login(self.photos.reader, self._google_done)
        await login.start()
        self.google_login = login
        self.hass.async_create_background_task(login.run(), "family_wall_google")

    @callback
    def stop_google(self) -> None:
        """Give up on a sign-in that is going on. It notices within a few seconds."""
        if self.google_login:
            self.google_login.stopped = True
            self.google_login = None

    async def _google_done(self, saved: dict[str, Any]) -> None:
        """Someone signed in and chose albums, so fetch their photos."""
        await self.photos.use_google(saved)
        self.hass.async_create_background_task(self.check_photos(), "family_wall_photos")

    @callback
    def watch_kiosk(self) -> None:
        """Make sure the wall's screen comes up.

        The kiosk opens its page once and then waits ten minutes to try again. If it
        starts before Home Assistant is ready, or refreshes during a restart, it would
        sit on an error page. So when the wall is not connected, ask it to open again.
        """
        if self.waking is None or self.waking.done():
            self.waking = self.hass.async_create_background_task(
                self._wake_kiosk(), "family_wall_kiosk"
            )

    async def _wake_kiosk(self) -> None:
        web = async_get_clientsession(self.hass)
        for wait in KIOSK_WAITS:
            await asyncio.sleep(wait)
            if self.screens or not self.setup["wall_user"]:
                return
            try:
                async with asyncio.timeout(5):
                    # Only a kiosk answers this, so nothing else on this port is touched
                    reply = await web.get(f"{KIOSK_URL}/is_display_on")
                    if reply.status != 200 or "display_on" not in await reply.text():
                        return
                    await web.post(f"{KIOSK_URL}/launch_url", json={})
                _LOGGER.debug("The wall was not connected, so the kiosk was asked to reopen it")
                await asyncio.sleep(8)
                if not self.screens:  # Reopening was not enough, so also refresh
                    async with asyncio.timeout(5):
                        await web.post(f"{KIOSK_URL}/refresh_browser", json={})
            except (TimeoutError, aiohttp.ClientError, UnicodeDecodeError):
                continue  # No kiosk here, or it has not started yet

    async def check_support(self, _now: Any = None) -> None:
        """End support access on time, and show or hide the banner and the login notice."""
        # Logins first: one made just before access ends still counts as made during it
        logins = await self.logins.check(self.support.until is not None)
        if await self.support.check() or logins:
            self.tell()

    @callback
    def login_added(self, event: Event) -> None:
        """Home Assistant made a login. Act now instead of at the next regular check."""
        self.logins.added(event.data["user_id"], self.support.until is not None)
        self.login_changed(event)

    @callback
    def login_changed(self, _event: Event) -> None:
        """A login was changed or deleted, so make sure the held ones are still off."""
        self.hass.async_create_task(self.check_support(), "family_wall_logins")

    def phone_link(self) -> str | None:
        """The address a phone on the home network can open, for the QR code."""
        try:
            home = get_url(self.hass, allow_external=False, allow_cloud=False)
        except NoURLAvailableError:
            return None
        return f"{home}/{DOMAIN}/open"

    @callback
    def tell(self) -> None:
        """Send the latest state to every open screen, if anything changed."""
        data = self.snapshot()
        packed = json.dumps(data, sort_keys=True)
        if packed == self._last_sent:
            return
        self._last_sent = packed
        for send in list(self.listeners):
            send(data)

    @callback
    def start_alerts(self) -> None:
        """Turn the weather alert checks on or off to match the setup."""
        want = self.setup["done"] and self.setup["alerts"]
        if want == self.alerts_on:
            return
        self.alerts_on = want
        if want:
            self.last_good = time.monotonic()  # Allow time for the first check
            self.stop_timer = async_track_time_interval(
                self.hass, self.check_alerts, ALERT_EVERY
            )
            self.hass.async_create_background_task(
                self.check_alerts(), "family_wall_alerts"
            )
        else:
            self.stop()

    @callback
    def stop(self) -> None:
        """Stop checking for alerts."""
        self.alerts_on, self.alerts = False, []
        if self.stop_timer:
            self.stop_timer()
            self.stop_timer = None

    async def check_season(self, _now: Any = None) -> None:
        """Update the daily temperatures, then work out what the plants are doing."""
        if not self.setup["done"]:
            return
        config, today = self.hass.config, dt_util.now().date()
        lat, lon = config.latitude, config.longitude
        place = f"{lon:.2f},{lat:.2f}"  # About half a mile, so not the exact address
        saved = await self.temps_store.async_load() or {}
        temps = saved.get("temps", {}) if saved.get("place") == place else {}
        yesterday = today - timedelta(days=1)
        if yesterday.isoformat() not in temps:
            # The first time this asks for 13 months, afterward only for the last few days
            start = today - timedelta(days=400)
            if temps:
                start = max(start, date.fromisoformat(max(temps)) - timedelta(days=3))
            query = {
                "loc": place,
                "sdate": start.isoformat(),
                "edate": yesterday.isoformat(),
                "grid": "1",
                "elems": "avgt",
            }
            try:
                async with asyncio.timeout(30):
                    reply = await async_get_clientsession(self.hass).get(
                        TEMPS_URL, params={"params": json.dumps(query)}
                    )
                    reply.raise_for_status()
                    feed = await reply.json(content_type=None)
                for day, value in feed.get("data", []):
                    if isinstance(value, int | float) and -90 < value < 140:
                        temps[date.fromisoformat(day).isoformat()] = round(
                            (value - 32) / 1.8, 1
                        )
                oldest = (today - timedelta(days=400)).isoformat()
                temps = {d: v for d, v in temps.items() if d >= oldest}
                await self.temps_store.async_save({"place": place, "temps": temps})
            except (TimeoutError, aiohttp.ClientError, ValueError, TypeError, AttributeError) as err:
                # Fine without it: missing days use normal temperatures for this latitude
                _LOGGER.debug("Daily temperatures not available: %s", err)
        self.season = plants(
            {date.fromisoformat(d): v for d, v in temps.items()}, lat, today
        )
        self.tell()

    async def check_alerts(self, _now: Any = None) -> None:
        """Ask the National Weather Service what is active at this home."""
        config = self.hass.config
        try:
            async with asyncio.timeout(20):
                reply = await async_get_clientsession(self.hass).get(
                    NWS_URL,
                    params={"point": f"{config.latitude:.4f},{config.longitude:.4f}"},
                    headers={
                        "User-Agent": f"family_wall/{VERSION} (Home Assistant)",
                        "Accept": "application/geo+json",
                    },
                )
                reply.raise_for_status()
                feed = await reply.json(content_type=None)
            self.alerts = parse_alerts(feed, dt_util.utcnow())
            self.last_good = time.monotonic()
        except (TimeoutError, aiohttp.ClientError, ValueError, AttributeError) as err:
            # Keep the last alerts, but drop any that have since ended.
            _LOGGER.debug("Weather alert check failed: %s", err)
            now = dt_util.utcnow()
            self.alerts = [
                a
                for a in self.alerts
                if not a["until"] or dt_util.parse_datetime(a["until"]) > now
            ]
        self.tell()


def _hash(pin: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", pin.encode(), salt.encode(), 100_000).hex()


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Start the wall."""
    wall = Wall(hass)
    await wall.load()
    await wall.logins.check(wall.support.until is not None)
    await wall.support.check(starting=True)  # Before anything else, so "off" holds from the start

    base = f"/{DOMAIN}/{VERSION}"  # New address each version, so screens load new code
    if DOMAIN not in hass.data:  # These can only be added once per restart
        for command in (
            ws_subscribe, ws_save, ws_setup, ws_place, ws_pin, ws_reset,
            ws_support, ws_support_login, ws_login, ws_photos, ws_news,
            ws_outlook,
        ):
            websocket_api.async_register_command(hass, command)
        hass.http.register_view(PhotoView())
        files = Path(__file__).parent / "frontend"
        await hass.http.async_register_static_paths(
            [
                StaticPathConfig(base, str(files), False),
                # Where the QR code leads. The address stays the same in every version.
                StaticPathConfig(f"/{DOMAIN}/open", str(files / "open.html"), False),
            ]
        )
    hass.data[DOMAIN] = wall

    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL,
        webcomponent_name="family-wall-panel",
        sidebar_title="Family wall",
        sidebar_icon="mdi:calendar-heart",
        module_url=f"{base}/panel.js",
        require_admin=False,
    )
    wall.start_alerts()
    wall.watch_kiosk()
    entry.async_on_unload(
        async_track_time_interval(hass, wall.check_season, SEASON_EVERY)
    )
    entry.async_on_unload(
        async_track_time_interval(hass, wall.check_support, SUPPORT_EVERY)
    )
    entry.async_on_unload(
        async_track_time_interval(hass, wall.check_photos, PHOTOS_EVERY)
    )
    entry.async_on_unload(
        async_track_time_interval(hass, wall.check_calendars, GOOGLE_EVERY)
    )
    entry.async_create_background_task(hass, wall.check_photos(), "family_wall_photos")
    entry.async_on_unload(hass.bus.async_listen(EVENT_USER_ADDED, wall.login_added))
    for event in (EVENT_USER_UPDATED, EVENT_USER_REMOVED):
        entry.async_on_unload(hass.bus.async_listen(event, wall.login_changed))
    entry.async_create_background_task(hass, wall.check_season(), "family_wall_season")
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Stop the wall and take it out of the menu."""
    wall: Wall = hass.data[DOMAIN]
    wall.stop()
    wall.stop_google()
    if wall.waking:
        wall.waking.cancel()
    frontend.async_remove_panel(hass, PANEL)
    await wall.logins.check(wall.support.until is not None)
    await wall.support.suspend()  # Nothing would end the access on time without Family Wall
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Forget the setup and choices when the owner deletes Family Wall."""
    if wall := hass.data.get(DOMAIN):
        await wall.photos.forget()  # Also signs out of Google Photos
    await Store(hass, 1, DOMAIN).async_remove()
    await Store(hass, 1, f"{DOMAIN}_temps").async_remove()
    await hass.async_add_executor_job(
        shutil.rmtree, hass.config.path(".cache", DOMAIN), True
    )


@websocket_api.websocket_command({vol.Required("type"): "family_wall/subscribe"})
@callback
def ws_subscribe(hass, connection, msg) -> None:
    """Send the current state now, then again whenever it changes."""
    wall: Wall = hass.data[DOMAIN]

    @callback
    def send(data: dict[str, Any]) -> None:
        connection.send_message(websocket_api.event_message(msg["id"], data))

    wall.listeners.add(send)
    is_wall = connection.user.id == wall.setup["wall_user"]
    if is_wall:
        wall.screens.add(send)

    @callback
    def gone() -> None:
        wall.listeners.discard(send)
        wall.screens.discard(send)
        if is_wall and not wall.screens and not hass.is_stopping:
            wall.watch_kiosk()

    connection.subscriptions[msg["id"]] = gone
    connection.send_result(msg["id"])
    send(wall.snapshot())


@websocket_api.websocket_command(
    {vol.Required("type"): "family_wall/save", vol.Required("settings"): dict}
)
@websocket_api.async_response
async def ws_save(hass, connection, msg) -> None:
    """Save the homeowner's choices and update every open screen."""
    if len(json.dumps(msg["settings"])) > MAX_SETTINGS:
        connection.send_error(msg["id"], "too_large", "Settings are too large")
        return
    wall: Wall = hass.data[DOMAIN]
    wall.settings = msg["settings"]
    await wall.save()
    wall.tell()
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {vol.Required("type"): "family_wall/setup", vol.Required("setup"): dict}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_setup(hass, connection, msg) -> None:
    """Save which calendars, cameras, lights and login to use. Owner only."""
    try:
        setup = SETUP_SCHEMA(msg["setup"])
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_format", str(err))
        return
    wall: Wall = hass.data[DOMAIN]
    if setup["done"] and not wall.setup["done"]:
        wall.news.fresh()  # A new home has no update to read about
    wall.setup = setup
    await wall.save()
    if setup["wall_user"] and connection.user.is_owner:
        await wall.logins.expect(setup["wall_user"])  # The owner just made or chose it here
    wall.start_alerts()
    if wall.season is None:
        hass.async_create_background_task(wall.check_season(), "family_wall_season")
    wall.tell()
    connection.send_result(msg["id"])


@websocket_api.websocket_command({vol.Required("type"): "family_wall/place"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_place(hass, connection, msg) -> None:
    """Name the town nearest to this home, so a wrong location is easy to spot.

    Storm alerts and the forecast use Home Assistant's own location. The answer is
    a town, or covered: False when the National Weather Service has no such place.
    """
    lat, lon = hass.config.latitude, hass.config.longitude
    town, covered = None, None  # None means the service could not be asked
    try:
        async with asyncio.timeout(15):
            reply = await async_get_clientsession(hass).get(
                f"{POINT_URL}/{lat:.2f},{lon:.2f}",
                headers={"User-Agent": f"family_wall/{VERSION} (Home Assistant)"},
            )
            if reply.status == 404:
                covered = False
            else:
                reply.raise_for_status()
                near = (await reply.json(content_type=None))["properties"][
                    "relativeLocation"
                ]["properties"]
                town, covered = f"{near['city']}, {near['state']}", True
    except (TimeoutError, aiohttp.ClientError, ValueError, TypeError, KeyError) as err:
        _LOGGER.debug("Could not look up the nearest town: %s", err)
    connection.send_result(msg["id"], {"town": town, "covered": covered})


@websocket_api.websocket_command({vol.Required("type"): "family_wall/outlook"})
@websocket_api.async_response
async def ws_outlook(hass, connection, msg) -> None:
    """The longer forecast for the home. An empty list when it is not available."""
    wall: Wall = hass.data[DOMAIN]
    config, steps = hass.config, []
    if wall.setup["weather"]:  # Without a forecast on the wall, nobody needs to know where it is
        steps = await wall.outlook.get(config.latitude, config.longitude)
    connection.send_result(msg["id"], {"steps": steps})


@websocket_api.websocket_command({vol.Required("type"): "family_wall/factory_reset"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_reset(hass, connection, msg) -> None:
    """Forget the setup, choices, PIN and photos. Owner only.

    The wall's own login is kept, so the screen shows a waiting page and starts
    again by itself after the next setup. The support login is kept too, switched off.
    """
    wall: Wall = hass.data[DOMAIN]
    await wall.logins.check(wall.support.until is not None)
    await wall.support.stop()
    wall.stop_google()
    await wall.photos.forget()  # The next family must never see these
    async with wall.pin_lock:
        wall.setup = SETUP_SCHEMA({"wall_user": wall.setup["wall_user"]})
        wall.settings, wall.pin = {}, None
        wall.misses, wall.wait_until, wall.unlocked = 0, 0.0, {}
        await wall.save()
    wall.start_alerts()  # Setup is no longer done, so this stops the checks
    wall.tell()
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): "family_wall/pin",
        vol.Required("action"): vol.In(["check", "set", "clear"]),
        vol.Optional("pin"): cv.matches_regex(r"^\d{4}$"),
    }
)
@websocket_api.async_response
async def ws_pin(hass, connection, msg) -> None:
    """Check, set or clear the settings PIN.

    The PIN keeps children and guests out of the settings page. It is not strong
    security: anyone with an admin login can still change everything.
    """
    wall: Wall = hass.data[DOMAIN]
    # One at a time, so many guesses sent together cannot slip past the counter
    async with wall.pin_lock:
        await _pin(hass, connection, msg, wall)


async def _pin(hass, connection, msg, wall: Wall) -> None:
    """Do the work of ws_pin."""
    action, pin = msg["action"], msg.get("pin", "")
    if action == "check":
        if time.monotonic() < wall.wait_until:
            connection.send_result(msg["id"], {"ok": False, "wait": True})
            return
        ok = wall.pin is None
        if wall.pin and pin:
            tried = await hass.async_add_executor_job(_hash, pin, wall.pin["salt"])
            ok = secrets.compare_digest(tried, wall.pin["hash"])
        wall.misses = 0 if ok else wall.misses + 1
        if wall.misses >= 5:  # Pause for 30 seconds after five wrong tries
            wall.misses, wall.wait_until = 0, time.monotonic() + 30
        if ok:
            wall.unlocked[connection.refresh_token_id] = time.monotonic() + UNLOCK_FOR
        connection.send_result(msg["id"], {"ok": ok})
        return
    # The wall login must have entered the current PIN before it can change it
    on_wall = connection.user.id == wall.setup["wall_user"]
    unlocked = time.monotonic() < wall.unlocked.get(connection.refresh_token_id, 0)
    if wall.pin and on_wall and not unlocked:
        connection.send_error(msg["id"], "unauthorized", "Enter the PIN first")
        return
    if action == "set":
        if not pin:
            connection.send_error(msg["id"], "invalid_format", "A PIN is needed")
            return
        salt = secrets.token_hex(16)
        wall.pin = {
            "salt": salt,
            "hash": await hass.async_add_executor_job(_hash, pin, salt),
        }
    else:
        wall.pin = None
    # A new PIN has to be entered again, except on the screen that just chose it
    wall.unlocked = {connection.refresh_token_id: time.monotonic() + UNLOCK_FOR}
    await wall.save()
    wall.tell()
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "family_wall/support",
        # How long to let support in. 0 signs them out and keeps them out.
        vol.Required("hours"): vol.In([0, *HOURS]),
    }
)
@websocket_api.async_response
async def ws_support(hass, connection, msg) -> None:
    """Let support in, or keep them out.

    Anyone in the home can stop access at once, without a PIN. Allowing it from the wall
    needs the PIN if there is one, and support can never give itself more time.
    """
    wall: Wall = hass.data[DOMAIN]
    hours = msg["hours"]
    if hours:
        if connection.user.id == wall.support.user_id:
            connection.send_error(msg["id"], "unauthorized", "Only the household can allow this")
            return
        on_wall = connection.user.id == wall.setup["wall_user"]
        unlocked = time.monotonic() < wall.unlocked.get(connection.refresh_token_id, 0)
        if wall.pin and on_wall and not unlocked:
            connection.send_error(msg["id"], "pin_needed", "Enter the PIN first")
            return
    try:
        if not hours:  # Catch a login that support made a moment ago
            await wall.logins.check(wall.support.until is not None)
        await (wall.support.allow(hours) if hours else wall.support.stop())
    except SupportError as err:
        connection.send_error(msg["id"], "not_allowed", str(err))
        return
    wall.tell()
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): "family_wall/support_login",
        vol.Required("user_id"): vol.Any(None, cv.string),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_support_login(hass, connection, msg) -> None:
    """Choose which login belongs to support. Owner only, and never support itself."""
    wall: Wall = hass.data[DOMAIN]
    try:
        if msg["user_id"] and connection.user.is_owner:
            await wall.logins.expect(msg["user_id"])  # The owner just made it in setup
        elif wall.logins.watched.get(msg["user_id"]) in (HELD, OFF):
            raise SupportError("The owner has to approve that login first")
        await wall.support.choose(
            msg["user_id"], connection.user.id, wall.setup["wall_user"]
        )
    except SupportError as err:
        connection.send_error(msg["id"], "not_allowed", str(err))
        return
    wall.tell()
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): "family_wall/login",
        vol.Required("user_id"): cv.string,
        vol.Required("keep"): bool,
    }
)
@websocket_api.async_response
async def ws_login(hass, connection, msg) -> None:
    """Keep a new login, or switch it off. Only Home Assistant's owner can decide.

    Other administrators are refused too, because support is one of them.
    """
    if not connection.user.is_owner:
        connection.send_error(msg["id"], "unauthorized", "Only the owner can decide this")
        return
    wall: Wall = hass.data[DOMAIN]
    try:
        await wall.logins.decide(msg["user_id"], msg["keep"])
    except LoginError as err:
        connection.send_error(msg["id"], "not_allowed", str(err))
        return
    wall.tell()
    connection.send_result(msg["id"])


@websocket_api.websocket_command({vol.Required("type"): "family_wall/news_read"})
@websocket_api.async_response
async def ws_news(hass, connection, msg) -> None:
    """The person on this screen has read what's new, so do not show it to them again."""
    wall: Wall = hass.data[DOMAIN]
    wall.news.read(connection.user.id)
    await wall.save()
    wall.tell()
    connection.send_result(msg["id"])


class PhotoView(HomeAssistantView):
    """Hands one slideshow photo to a screen that is signed in to Home Assistant."""

    url = "/api/family_wall/photo/{photo_id}"
    name = "api:family_wall:photo"

    async def get(self, request: web.Request, photo_id: str) -> web.StreamResponse:
        """Send the photo. Only names in the album's list are accepted, so no other file can be read."""
        wall: Wall = request.app["hass"].data[DOMAIN]
        path = wall.photos.path(photo_id)
        if path is None or not await wall.hass.async_add_executor_job(path.is_file):
            return web.Response(status=404)
        return web.FileResponse(
            path, headers={"Content-Type": "image/jpeg", "Cache-Control": "private, no-store"}
        )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "family_wall/photos",
        vol.Required("action"): vol.In(["connect", "check", "forget", "google", "google_status", "google_stop"]),
        vol.Optional("link"): vol.All(cv.string, vol.Length(max=300)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_photos(hass, connection, msg) -> None:
    """Choose the album for the slideshow, look for new photos now, or stop using it.

    google starts a sign-in, google_status says how it is going and google_stop gives up on it.
    """
    wall: Wall = hass.data[DOMAIN]
    count = None
    if msg["action"].startswith("google"):
        try:
            if msg["action"] == "google":
                await wall.start_google()
            elif msg["action"] == "google_stop":
                wall.stop_google()
            login = wall.google_login.view() if wall.google_login else None
            # Where to change the albums later. Only asked for when nobody is signing in.
            albums = ""
            if not login and msg["action"] == "google_status" and wall.photos.google and wall.photos.reader:
                albums = (await wall.photos.reader.device(wall.photos.google)).get("settingsUri") or ""
        except PhotoError as err:
            connection.send_error(msg["id"], "not_connected", str(err))
            return
        connection.send_result(msg["id"], {"login": login, "albums": albums})
        return
    if msg["action"] in ("forget", "connect"):
        wall.stop_google()  # The owner chose something else
    if msg["action"] == "forget":
        await wall.photos.forget()
    else:
        try:
            if msg["action"] == "connect":
                count = await wall.photos.connect(msg.get("link", ""))
        except PhotoError as err:
            connection.send_error(msg["id"], "not_connected", str(err))
            return
        wall.photos.look_soon()
        hass.async_create_background_task(wall.check_photos(), "family_wall_photos")
    connection.send_result(msg["id"], {"count": count})
