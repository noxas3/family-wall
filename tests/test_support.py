"""Checks who support access lets in, and when. Run: python3 tests/test_support.py"""
import asyncio
from pathlib import Path
import sys
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).parents[1] / "custom_components/family_wall"))
from support import Support, SupportError  # noqa: E402


class Logins:
    """A pretend Home Assistant login list. Disabling one also ends its sessions."""

    def __init__(self):
        self.all = {
            name: SimpleNamespace(
                id=name, is_active=True, is_owner=name == "owner",
                system_generated=name == "system", refresh_tokens={},
            )
            for name in ("owner", "wall", "system", "helper", "other")
        }

    async def async_get_user(self, user_id):
        return self.all.get(user_id)

    async def async_activate_user(self, user):
        user.is_active = True

    async def async_deactivate_user(self, user):
        assert not user.is_owner
        user.is_active = False
        user.refresh_tokens.clear()


async def refused(job):
    """True if the request was turned down."""
    try:
        await job
    except SupportError:
        return True
    return False


async def main():
    logins, now, disk = Logins(), [1000.0], {}
    helper = logins.all["helper"]

    async def save():
        disk.update(support.saved())

    support = Support(logins, save, lambda: now[0])

    # Nothing to allow before a login is chosen
    assert await refused(support.allow(1))
    # The owner, the wall, the person asking, system logins and unknown ones are refused
    for name in ("owner", "wall", "other", "system", "nobody"):
        assert await refused(support.choose(name, "other", "wall")), name
    # A chosen login starts switched off
    await support.choose("helper", "owner", "wall")
    assert not helper.is_active and support.until is None and disk["user"] == "helper"

    # Allowed for an hour, but not signed in yet
    assert await refused(support.allow(5))
    await support.allow(1)
    assert helper.is_active and not support.signed_in
    # Signing in is noticed, and nothing is reported twice
    helper.refresh_tokens["a"] = 1
    assert await support.check() and support.signed_in
    assert not await support.check()
    # Support cannot swap the login for another one
    assert await refused(support.choose(None, "helper", "wall"))

    # A restart keeps the time that is left
    again = Support(logins, save, lambda: now[0])
    again.load(dict(disk))
    await again.check(starting=True)
    assert helper.is_active and again.signed_in and again.until == support.until

    # When the time is up, the login closes and its session ends
    now[0] += 3601
    assert await support.check()
    assert not helper.is_active and not helper.refresh_tokens and not support.signed_in
    assert disk["until"] is None
    # Opened from somewhere else while the switch is off: closed again
    helper.is_active = True
    await support.check()
    assert not helper.is_active

    # Stopping early signs support out
    await support.allow(24)
    helper.refresh_tokens["b"] = 1
    await support.stop()
    assert not helper.is_active and not helper.refresh_tokens and support.until is None
    # Disabled in Home Assistant while the switch is on: the switch follows
    await support.allow(24)
    helper.is_active = False
    assert await support.check() and support.until is None

    # Family Wall switched off and on again: closed in between, then back
    await support.allow(24)
    await support.suspend()
    assert not helper.is_active and support.until
    await support.check(starting=True)
    assert helper.is_active
    # Another login takes over: both are closed
    await support.choose("other", "owner", "wall")
    assert not helper.is_active and not logins.all["other"].is_active
    # The login was deleted in Home Assistant
    del logins.all["other"]
    assert await support.check() and support.user_id is None
    print("support: all checks passed")


asyncio.run(main())
