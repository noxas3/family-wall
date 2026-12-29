"""Checks what happens to new logins. Run: python3 tests/test_logins.py"""
import asyncio
from pathlib import Path
import sys
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).parents[1] / "custom_components/family_wall"))
from logins import HELD, NEW, OFF, LoginError, Logins  # noqa: E402


class People:
    """A pretend Home Assistant login list."""

    def __init__(self, *names):
        self.all = {}
        for name in names:
            self.add(name)

    def add(self, name, system=False):
        self.all[name] = SimpleNamespace(
            id=name, name=name, is_active=True, is_owner=name == "owner",
            system_generated=system, groups=[SimpleNamespace(id="system-admin")],
        )
        return self.all[name]

    async def async_get_users(self):
        return list(self.all.values())

    async def async_get_user(self, user_id):
        return self.all.get(user_id)

    async def async_activate_user(self, user):
        user.is_active = True

    async def async_deactivate_user(self, user):
        assert not user.is_owner
        user.is_active = False


async def refused(job):
    """True if the request was turned down."""
    try:
        await job
    except LoginError:
        return True
    return False


async def main():
    people, disk = People("owner", "wall", "support"), {}

    async def save():
        disk.update(logins.saved())

    logins = Logins(people, save)
    # Everyone who is there at the first start is fine
    assert not await logins.check(False) and logins.view() == []
    assert disk["known"] == ["owner", "support", "wall"]

    # Made at another time: keeps working, and the wall is told once
    gran = people.add("gran")
    logins.added("gran", False)
    assert await logins.check(False) and not await logins.check(False)
    assert gran.is_active and logins.view()[0]["state"] == NEW and logins.view()[0]["admin"]
    await logins.decide("gran", True)
    assert gran.is_active and logins.view() == [] and "gran" in disk["known"]
    # Later support access does not touch a login that was kept
    await logins.check(True)
    assert gran.is_active

    # Made during support access: closed, even if access ended before the check ran
    spare = people.add("spare")
    logins.added("spare", True)
    assert await logins.check(False)
    assert not spare.is_active and disk["watched"] == {"spare": HELD}
    # Enabled in Home Assistant instead: closed again
    spare.is_active = True
    await logins.check(False)
    assert not spare.is_active
    # Made without an announcement, for example while Family Wall was starting
    quiet = people.add("quiet")
    await logins.check(True)
    assert not quiet.is_active

    # A restart remembers both
    logins = Logins(people, save)
    logins.load(dict(disk))
    spare.is_active = True
    await logins.check(False)
    assert not spare.is_active and [x["state"] for x in logins.view()] == [HELD, HELD]

    # The owner approves one and keeps the other off, then changes their mind
    await logins.decide("spare", True)
    assert spare.is_active
    await logins.decide("quiet", False)
    assert not quiet.is_active and disk["watched"] == {"quiet": OFF}
    await logins.decide("quiet", True)
    assert quiet.is_active and disk["watched"] == {}
    # Only logins that are waiting can be decided
    assert await refused(logins.decide("quiet", False))
    assert await refused(logins.decide("nobody", True))

    # Logins of Home Assistant's own apps are left alone
    app = people.add("app", system=True)
    logins.added("app", True)
    assert not await logins.check(True) and app.is_active
    # A deleted login is forgotten
    people.add("brief")
    assert await logins.check(False)
    del people.all["brief"]
    assert await logins.check(False) and logins.view() == [] and disk["watched"] == {}
    print("logins: all checks passed")


asyncio.run(main())
