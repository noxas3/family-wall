"""Checks how shared albums are read and stored, with a pretend Apple. Run: python3 tests/test_photos.py"""
import asyncio
import io
from pathlib import Path
import sys
import tempfile

from PIL import Image

sys.path.insert(0, str(Path(__file__).parents[1] / "custom_components/family_wall"))
import photos as P  # noqa: E402

OLD = "https://www.icloud.com/sharedalbum/#B0aTESTTESTTEST"
NEW = "https://photos.icloud.com/shared/album/0aTESTtestTESTtestTESTtest"


def picture(width, height, turn=1):
    """A JPEG that says where it was taken, as phone photos do. turn: how the phone was held."""
    exif = Image.Exif()
    exif[0x0112] = turn
    exif[0x010E] = "SECRET-PLACE"
    out = io.BytesIO()
    Image.new("RGB", (width, height), "teal").save(out, "JPEG", exif=exif)
    return out.getvalue()


class Reply:
    def __init__(self, status=200, data=None, headers=None, body=b""):
        self.status, self.data, self.headers, self.body = status, data, headers or {}, body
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


class Apple:
    """Answers like Apple's servers. post and get are functions the test supplies."""

    def __init__(self, post, get=None):
        self._post, self._get, self.asked = post, get, []

    def post(self, url, json=None, params=None, allow_redirects=True):
        assert not allow_redirects  # A redirect could lead away from Apple
        self.asked.append(url)
        return self._post(url, json, params)

    def get(self, url, allow_redirects=True, headers=None):
        assert not allow_redirects
        self.asked.append(url)
        return self._get(url)


async def problem(job):
    """The message shown to the homeowner, or None if it worked."""
    try:
        await job
    except P.PhotoError as err:
        return str(err)
    return None


def test_links():
    assert P.read_link(f" {OLD} ") == ("old", "B0aTESTTESTTEST")
    assert P.read_link(NEW) == ("new", "0aTESTtestTESTtestTESTtest")
    for bad in ("", "hello", "https://evil.example/shared/album/0123456789abcdef", "http://photos.icloud.com/shared/album/0123456789abcdef"):
        try:
            P.read_link(bad)
        except P.PhotoError:
            continue
        raise AssertionError(bad)
    # Only Apple is ever contacted, whatever an answer says
    for bad in ("https://icloud.com.evil.example/x", "https://192.168.1.1/", "http://a.icloud.com/", "https://evilicloud.com/"):
        try:
            P._apple(bad)
        except P.PhotoError:
            continue
        raise AssertionError(bad)


def test_best():
    # The smallest that fills the wall, or the largest there is
    assert P._best([(4000, "big", ""), (2048, "ok", ""), (342, "tiny", "")])[0] == "ok"
    assert P._best([(1024, "mid", ""), (342, "tiny", "")])[0] == "mid"
    assert P._best([]) is None


async def test_old():
    size = lambda c, w, h: {"checksum": c, "width": str(w), "height": str(h), "fileSize": "9"}  # noqa: E731
    stream = {"streamName": "Wall", "photos": [
        {"photoGuid": "one", "dateCreated": "2026-01-01T00:00:00Z", "derivatives": {"342": size("c1s", 342, 256), "2049": size("c1", 2049, 1536)}},
        {"photoGuid": "two", "dateCreated": "2026-02-01T00:00:00Z", "derivatives": {"1200": size("c2", 900, 1200)}},
        {"photoGuid": "film", "mediaAssetType": "video", "dateCreated": "2026-03-01T00:00:00Z", "derivatives": {"720p": size("v", 1280, 720)}},
    ]}

    def post(url, body, _params):
        if "p36-" in url:  # 0a in the link means server 36, which points to another one
            return Reply(330, {"X-Apple-MMe-Host": "p99-sharedstreams.icloud.com"}, {"X-Apple-MMe-Host": "p99-sharedstreams.icloud.com"})
        if url.endswith("/webstream"):
            return Reply(200, stream)
        assert body == {"photoGuids": ["two", "one"]}
        return Reply(200, {"items": {c: {"url_location": "cvws.icloud-content.com", "url_path": f"/{c}"} for c in ("c1s", "c1", "c2")}})

    title, got = await P.Reader(Apple(post)).album(OLD)
    assert title == "Wall"
    assert [(p.key, p.url) for p in got] == [("c2", "https://cvws.icloud-content.com/c2"), ("c1", "https://cvws.icloud-content.com/c1")]
    assert await problem(P.Reader(Apple(lambda *_: Reply(404))).album(OLD)) == P.GONE
    assert await problem(P.Reader(Apple(lambda *_: Reply(503))).album(OLD)) == P.AWAY
    assert await problem(P.Reader(Apple(lambda *_: Reply(200, {"photos": [{}]}))).album(OLD)) in (None, P.ODD)
    # An answer that points outside Apple is refused
    evil = Reply(330, {}, {"X-Apple-MMe-Host": "evil.example"})
    assert await problem(P.Reader(Apple(lambda *_: evil)).album(OLD)) == P.ODD


def file(size, key, side, kind="public.jpeg"):
    return {
        f"res{size}Res": {"value": {"downloadURL": f"https://cvws.icloud-content.com/{key}/${{f}}?e=1", "fileChecksum": key}},
        f"res{size}FileType": {"value": kind}, f"res{size}Width": {"value": side}, f"res{size}Height": {"value": 100},
    }


async def test_new():
    master = lambda n, **f: {"recordType": "CPLMaster", "recordName": n, "fields": f}  # noqa: E731
    asset = lambda n, when, **f: {"recordType": "CPLAsset", "recordName": "a" + n, "fields": {"masterRef": {"value": {"recordName": n}}, "assetDate": {"value": when}, **f}}  # noqa: E731
    pages = [
        {"continuationMarker": "more", "records": [
            master("m1", **file("JPEGMed", "k1m", 1024), **file("JPEGFull", "k1", 4032), **file("Original", "k1o", 4032, "public.heic")), asset("m1", 1),
            master("m2", **file("Original", "k2", 3000)), asset("m2", 3, **file("JPEGFull", "k2edit", 3000)),
        ]},
        {"records": [
            master("m3", itemType={"value": "com.apple.quicktime-movie"}, **file("JPEGMed", "k3", 1024)), asset("m3", 9),
            master("m4", **file("Original", "k4", 3000, "public.heic")), asset("m4", 8),  # No JPEG at all
            asset("gone", 7),  # Its picture is missing
        ]},
    ]

    def post(url, body, params):
        if url.endswith("/public/records/resolve"):
            assert body == {"shortGUIDs": [{"value": "0aTESTtestTESTtestTESTtest"}]}
            return Reply(200, {"results": [{"zoneID": {"zoneName": "SharedCollection-1"}, "share": {"fields": {"cloudkit.title": {"value": "Trip"}}},
                                            "anonymousPublicAccess": {"token": "PASS", "databasePartition": "https://p71-ckdatabasews.icloud.com:443"}}]})
        assert url.startswith("https://p71-ckdatabasews.icloud.com/database/1/") and params == {"publicAccessAuthToken": "PASS"}
        return Reply(200, pages[1 if body.get("continuationMarker") else 0])

    title, got = await P.Reader(Apple(post)).album(NEW)
    assert title == "Trip"
    # Newest first, the edited version if there is one, and no videos
    assert [p.key for p in got] == ["k2edit", "k1"]
    assert got[1].url == "https://cvws.icloud-content.com/k1/photo.jpg?e=1"
    private = Reply(200, {"results": [{"zoneID": {}, "requireAppleLogin": True}]})
    assert await problem(P.Reader(Apple(lambda *_: private)).album(NEW)) == P.GONE


async def test_store():
    album = [P.Photo(k, f"https://cvws.icloud-content.com/{k}") for k in ("wide", "tall", "broken")]
    files = {"wide": picture(4000, 3000), "tall": picture(3000, 2000, turn=6), "broken": b"not a photo"}
    apple = Apple(None, lambda url: Reply(200, body=files[url.rsplit("/", 1)[1]]))
    now, told, answer, daily = [100.0], [], [None], [False]

    async def read(_self, _link):
        if answer[0]:
            raise P.PhotoError(answer[0])
        return "Wall", list(album)

    async def run(work, *args):
        return work(*args)

    async def save():
        pass

    real, P.Reader.album = P.Reader.album, read
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp) / "photos"
        store = P.Photos(folder, lambda: apple, run, save, lambda: told.append(1), lambda: daily[0])
        assert store.view() is None
        assert await store.connect(OLD) == 3
        await store.check(now[0])
        wide, tall = album[0].id, album[1].id
        assert store.ids == [wide, tall]
        with Image.open(store.path(wide)) as a, Image.open(store.path(tall)) as b:
            assert a.size == (1600, 1200)
            assert b.size == (1067, 1600)  # Turned upright
        assert b"SECRET-PLACE" not in store.path(wide).read_bytes()
        assert OLD not in str(store.view()) and "B0aTEST" not in str(store.view())
        assert store.path("../../secrets") is None

        # One photo failed, so it looks again after ten minutes and not before
        before = len(apple.asked)
        await store.check(now[0] + 599)
        assert len(apple.asked) == before
        # Then it only fetches what is missing, and deletes what left the album
        files["broken"] = picture(800, 600)
        album.pop(0)
        await store.check(now[0] + 601)
        assert apple.asked[before:] == ["https://cvws.icloud-content.com/broken"]
        assert store.ids == [tall, album[1].id] and {f.stem for f in folder.iterdir()} == set(store.ids)

        # Once a day waits a day, and changing back to every hour counts at once
        looks = []

        async def count(_self, _link):
            looks.append(1)
            return "Wall", list(album)

        P.Reader.album = count
        daily[0] = True
        start = now[0] + 601
        await store.check(start + P.DAY - 1)
        assert not looks and store.view()["daily"] is True
        await store.check(start + P.DAY)
        assert len(looks) == 1
        await store.check(start + P.DAY + P.HOUR)
        assert len(looks) == 1
        daily[0] = False
        await store.check(start + P.DAY + P.HOUR)
        assert len(looks) == 2
        # "Look now" does not wait, also when set to once a day
        daily[0] = True
        store.look_soon()
        await store.check(start + P.DAY + P.HOUR + 1)
        assert len(looks) == 3
        # A photo that never opens is tried a few times, and then waits for the next regular look
        files["bad"] = b"not a photo"
        album.append(P.Photo("bad", "https://cvws.icloud-content.com/bad"))
        store.look_soon()
        clock = start + 2 * P.DAY
        for _ in range(100):  # A little under 17 hours, asking every ten minutes as the wall does
            await store.check(clock)
            clock += 600
        assert len(looks) == 3 + 1 + P.RETRIES
        album.pop()
        store.look_soon()
        daily[0] = False
        P.Reader.album = read

        # Apple is away: the photos stay, and the owner is told
        answer[0] = P.AWAY
        await store.check(clock)
        assert store.view()["problem"] == P.TRYING and len(store.ids) == 2
        # A restart keeps them too
        again = P.Photos(folder, lambda: apple, run, save, lambda: None)
        again.load(store.saved())
        assert again.ids == store.ids and again.link == OLD
        # Disconnecting deletes every copy
        await store.forget()
        assert not folder.exists() and store.view() is None

        # Disconnecting in the middle of a download leaves nothing behind
        answer[0] = None

        def slow(url):
            store.link = None
            return Reply(200, body=files["wide"])

        apple._get = slow
        await store.connect(OLD)
        await store.check(clock + 9000)
        await store.forget()
        assert not folder.exists() and store.ids == []
    P.Reader.album = real


test_links()
test_best()
asyncio.run(test_old())
asyncio.run(test_new())
asyncio.run(test_store())
print("photos: all checks passed")
