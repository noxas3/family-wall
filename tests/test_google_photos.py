"""Checks signing in to Google Photos and reading albums, with a pretend Google. Run: python3 tests/test_google_photos.py"""
import asyncio
import importlib
import io
import json
from pathlib import Path
import sys
import tempfile
import types

from PIL import Image

# Load the files as part of a package, without the one file that needs Home Assistant
package = types.ModuleType("wall")
package.__path__ = [str(Path(__file__).parents[1] / "custom_components/family_wall")]
sys.modules["wall"] = package
P = importlib.import_module("wall.photos")
G = importlib.import_module("wall.google_photos")
A = importlib.import_module("wall.google_app")

OLD = "https://www.icloud.com/sharedalbum/#B0aTESTTESTTEST"


class Reply:
    def __init__(self, status=200, data=None, body=b""):
        self.status, self.data, self.body = status, data, body
        self.content_length, self.content = len(body), self

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return False

    async def json(self, content_type=None):
        if self.data is None:
            raise ValueError("not JSON")
        return self.data

    async def iter_chunked(self, size):
        for i in range(0, len(self.body), size):
            yield self.body[i : i + size]


class FakeGoogle:
    """Behaves like Google's documentation says. The test changes its fields to play the family."""

    def __init__(self):
        self.signed_in, self.device, self.albums, self.calls = False, None, {}, []
        self.scope, self.token_error, self.down = G.SCOPE, None, False
        self.endless = False  # Keep offering another page, as Google says it may

    def request(self, method, url, allow_redirects=True, params=None, json=None, data=None, headers=None):
        assert not allow_redirects
        self.calls.append((method, url, params))
        if self.down:
            return Reply(503)
        if url == G.CODE_URL:
            self.state = json["state"]
            return Reply(200, {"device_code": "DC", "user_code": "ABCD-EFGH", "verification_url": "https://www.google.com/device", "expires_in": 1800, "interval": 5})
        if url == G.TOKEN_URL:
            if self.token_error:
                return Reply(400, {"error": self.token_error})
            if data["grant_type"] == "refresh_token":
                assert data["refresh_token"] == "KEY"
                return Reply(200, {"access_token": "PASS", "expires_in": 3599})
            if not self.signed_in:
                return Reply(428, {"error": "authorization_pending"})
            return Reply(200, {"access_token": "PASS", "refresh_token": "KEY", "expires_in": 3599, "scope": self.scope})
        if url == G.REVOKE_URL:
            assert data == {"token": "KEY"}
            return Reply(200, {})
        assert headers == {"Authorization": "Bearer PASS"}
        path = url.removeprefix(G.API + "/")
        if path == "devices":
            self.device = {"id": "DEV", "settingsUri": "https://photos.google.com/device/DEV", "pollingConfig": {"pollInterval": "5s"}}
        if path.startswith("devices"):
            if not self.device:
                return Reply(404, {"error": {"status": "NOT_FOUND"}})
            seen = {**self.device, "mediaSourcesSet": bool(self.albums), "mediaSources": [{"id": i, "displayName": n} for i, (n, _) in self.albums.items()]}
            if method == "DELETE":
                self.device = None
            return Reply(200, seen)
        assert path == "mediaItems" and params["deviceId"] == "DEV"
        items = self.albums[params["mediaSourceId"]][1] if "mediaSourceId" in params else self.albums["highlights"][1]
        start = int(params.get("pageToken") or 0)
        more = start + 100 < len(items) or self.endless
        return Reply(200, {"mediaItems": items[start : start + 100] or items[:100], **({"nextPageToken": str(start + 100)} if more else {})})

    def get(self, url, allow_redirects=True, headers=None):
        assert not allow_redirects and headers == {"Authorization": "Bearer PASS"}
        assert url.endswith("=w1600-h1600")
        out = io.BytesIO()
        Image.new("RGB", (1600, 1200), "teal").save(out, "PNG")
        return Reply(200, body=out.getvalue())


def item(name, when, kind="image/jpeg", host="lh3.googleusercontent.com"):
    return {"id": name, "createTime": f"2026-01-01T00:{when // 60:02}:{when % 60:02}Z", "mediaFile": {"mimeType": kind, "baseUrl": f"https://{host}/{name}"}}


SAVED = {"refresh": "KEY", "device": "DEV"}


def google():
    fake = FakeGoogle()
    fake.device = {"id": "DEV"}
    return fake, G.Google(lambda: fake, ("ID", "SECRET"))


async def problem(job):
    try:
        await job
    except P.PhotoError as err:
        return str(err)
    return None


async def test_album():
    fake, g = google()
    fake.albums = {"a": ("Family", [item("one", 1), item("film", 9, "video/mp4")]), "b": ("Trip", [item("two", 2), item("one", 1)])}
    title, photos = await g.album(SAVED)
    assert title == "Family, Trip"
    assert [p.key for p in photos] == ["google:two", "google:one"]  # Newest first, once each, no videos
    assert "PASS" not in repr(photos[0])
    # No albums chosen: nothing shows. Google itself has gone quiet: not the same thing.
    fake.albums = {}
    assert await g.album(SAVED) == ("", [])
    fake.down = True
    assert await problem(g.album(SAVED)) == P.GOOGLE_AWAY
    fake.down = False
    # Google's own pick is asked for without a name
    fake.albums = {"highlights": ("Highlights", [item("best", 3)])}
    assert len((await g.album(SAVED))[1]) == 1 and "mediaSourceId" not in fake.calls[-1][2]
    # Never more questions than Google allows in a day, also when it keeps offering more
    for endless, size in ((False, 5000), (True, 150)):
        fake.albums, fake.endless, fake.calls = {str(n): (str(n), [item(f"{n}-{i}", i) for i in range(size)]) for n in range(3)}, endless, []
        await g.album(SAVED)
        asked = [c for c in fake.calls if c[1].endswith("/mediaItems")]
        assert len(asked) <= G.PAGES and G.PAGES * 24 < 240
        assert {c[2]["mediaSourceId"] for c in asked} == {"0", "1", "2"}
    # The family removed the wall, or took the sign-in back
    fake.device = None
    try:
        await g.album(SAVED)
        raise AssertionError
    except P.Removed:
        pass
    g._pass, fake.token_error = None, "invalid_grant"
    assert await problem(g.album(SAVED)) == G.EXPIRED


async def test_login():
    slept = []

    async def nap(seconds):
        slept.append(seconds)
        await real_sleep(0)
        if len(slept) == 2:
            fake.signed_in = True
        if len(slept) == 5:
            fake.albums = {"a": ("Family", [])}

    real_sleep, asyncio.sleep = asyncio.sleep, nap
    got = []

    async def finish(saved):
        got.append(saved)

    try:
        fake = FakeGoogle()
        g = G.Google(lambda: fake, ("ID", "SECRET"))
        login = G.Login(g, finish)
        await login.start()
        assert login.view() == {"state": "code", "url": "https://www.google.com/device", "code": "ABCD-EFGH", "problem": ""}
        assert json.loads(fake.state)["requestId"] == login._request
        await login.run()
        assert login.state == "done" and got == [SAVED] and login.url.startswith("https://photos.google.com/")
        assert "KEY" not in str(login.view())

        # Someone unticks the permission, says no, or cancels: nothing is connected
        for change, state, text in (
            (lambda: setattr(fake, "scope", "openid"), "failed", G.REFUSED),
            (lambda: setattr(fake, "token_error", "access_denied"), "failed", G.REFUSED),
            (lambda: setattr(fake, "token_error", "expired_token"), "failed", G.TOO_SLOW),
            (lambda: setattr(login, "stopped", True), "code", ""),
        ):
            fake, got[:] = FakeGoogle(), []
            fake.signed_in = True
            login = G.Login(G.Google(lambda: fake, ("ID", "SECRET")), finish)
            await login.start()
            change()
            await login.run()
            assert (login.state, login.problem, got) == (state, text, []), text

        # Cancelling while choosing albums takes the wall out of Google again
        fake, slept[:] = FakeGoogle(), [0] * 9
        fake.signed_in = True
        login = G.Login(G.Google(lambda: fake, ("ID", "SECRET")), finish)
        await login.start()
        job = asyncio.ensure_future(login.run())
        while login.state != "albums":
            await real_sleep(0)
        login.stopped = True
        await job
        assert fake.device is None and fake.calls[-1][1] == G.REVOKE_URL and not got
    finally:
        asyncio.sleep = real_sleep
    # A page that is not Google's is never offered to the owner
    for bad in ("javascript:alert(1)", "http://www.google.com/device", "https://google.com.evil.example/", None):
        try:
            G._page(bad)
        except P.PhotoError:
            continue
        raise AssertionError(bad)


async def test_store():
    fake, g = google()
    fake.albums = {"a": ("Family", [item("one", 1), item("two", 2), item("bad", 3, host="evil.example")])}

    async def run(work, *args):
        return work(*args)

    async def save():
        pass

    async def icloud(_self, _link):
        return "iCloud", []

    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp) / "photos"
        store = P.Photos(folder, lambda: fake, run, save, lambda: None)
        store.reader = g
        await store.use_google(dict(SAVED))
        await store.check(100)
        assert len(store.ids) == 2 and store.title == "Family" and store.view()["from"] == "google"  # Not from evil.example
        assert "KEY" not in str(store.view()) and "DEV" not in str(store.view())
        # A restart keeps everything
        again = P.Photos(folder, lambda: fake, run, save, lambda: None)
        again.load(json.loads(json.dumps(store.saved())))
        assert again.google == SAVED and again.ids == store.ids
        # The family takes the sign-in back: the photos stay, and the owner is told
        g._pass, fake.token_error = None, "invalid_grant"
        store.look_soon()
        await store.check(200)
        assert len(store.ids) == 2 and store.problem == G.EXPIRED
        # The family removes the wall in Google Photos: every copy goes
        fake.token_error, fake.device = None, None
        store.look_soon()
        await store.check(300)
        assert store.ids == [] and not folder.exists() and store.problem == G.LEFT
        # Changing to an iCloud album signs out of Google, and so does disconnecting
        for leave in (lambda: store.connect(OLD), store.forget):
            fake.device = {"id": "DEV"}
            await store.use_google(dict(SAVED))
            real, P.Reader.album = P.Reader.album, icloud
            await leave()
            P.Reader.album = real
            assert fake.device is None and fake.calls[-1][1] == G.REVOKE_URL and store.google is None


def test_app():
    with tempfile.TemporaryDirectory() as tmp:
        shipped = (A.CLIENT_ID, A.CLIENT_SECRET) if A.CLIENT_ID and A.CLIENT_SECRET else None
        assert A.read_app(Path(tmp)) == shipped
        file = Path(tmp) / A.TEST_FILE
        file.write_text('{"client_id": "x", "client_secret": "y"}')
        assert A.read_app(Path(tmp)) == ("x", "y")
        file.write_text("not JSON")
        assert A.read_app(Path(tmp)) == shipped


test_app()
asyncio.run(test_album())
asyncio.run(test_login())
asyncio.run(test_store())
print("google photos: all checks passed")
