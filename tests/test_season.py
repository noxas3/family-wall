"""Checks the plants against when things really happen in five very different places."""
from datetime import date, timedelta
import importlib.util, math, pathlib, random
p = pathlib.Path(__file__).parents[1] / "custom_components/family_wall/season.py"
s = importlib.util.spec_from_file_location("season", p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
F = {  # Monthly normal temperatures in F, approximate
 "Huntsville": (34.7, [43,47,54,62.5,71,78,81,80,75,64,52,45]), "Boston": (42.4, [30,32,38,49,58,68,74,73,66,55,45,36]),
 "Miami": (25.8, [69,71,73,77,80,83,84,84,83,80,75,72]), "Minneapolis": (45, [16,21,33,47,60,70,74,72,64,50,35,22]), "Melbourne": (-37.8, [69,69,66,60,55,51,50,51,54,58,62,65])}
def temps(n, seed=4):
    random.seed(seed); out = {}; d = date(2025, 1, 1); drift = 0
    while d < date(2027, 1, 1):
        x = d.month - 1 + (d.day - 15) / 30.4; i = math.floor(x); f = x - i; a = F[n][1]; drift = drift * .75 + random.gauss(0, 5)
        out[d] = ((a[i % 12] * (1 - f) + a[(i + 1) % 12] * f) + drift - 32) / 1.8; d += timedelta(1)
    return out
def year(n, seed=4):
    t = temps(n, seed); return [(d, m.plants(t, F[n][0], d)) for d in (date(2026, 1, 1) + timedelta(i) for i in range(0, 365, 2))]
def first(y, test, after=date(2026, 1, 1)): return next((d for d, x in y if d >= after and test(x)), None)
def middle(days):
    """The middle date of many simulated years, or None if it mostly never happens."""
    days = sorted(d for d in days if d); return days[len(days) // 2] if len(days) > 6 else None
if __name__ == "__main__":
    r = {}; jul = date(2026, 7, 1)
    for n in F:
        ys = [year(n, k) for k in range(12)]; look = lambda t, a=date(2026, 1, 1): middle([first(y, t, a) for y in ys])
        r[n] = dict(bloom=look(lambda x: x["bloom"] > .8), full=look(lambda x: x["leaf"] > .95 and x["young"] > 0), bugs=look(lambda x: x["bugs"]), turning=look(lambda x: x["turn"] > .15, jul), peak=look(lambda x: x["turn"] > .9, jul), bare=look(lambda x: x["leaf"] < .1, jul), lowest=min(x["leaf"] for y in ys for _, x in y))
        print(n, {k: v.strftime("%b %d") if isinstance(v, date) else v for k, v in r[n].items()})
    H = r["Huntsville"]; B = r["Boston"]
    assert date(2026, 3, 8) <= H["bloom"] <= date(2026, 4, 5) and date(2026, 4, 1) <= H["full"] <= date(2026, 4, 25)
    assert date(2026, 10, 28) <= H["peak"] <= date(2026, 11, 10) and date(2026, 11, 20) <= H["bare"] <= date(2026, 12, 10)
    assert date(2026, 5, 5) <= B["full"] <= date(2026, 6, 5) and date(2026, 10, 8) <= B["peak"] <= date(2026, 10, 28)
    assert r["Miami"]["lowest"] > .9 and r["Miami"]["peak"] is None          # never cold, so never bare
    assert m.plants({}, 34.7, date(2026, 1, 15))["leaf"] < .2 and m.plants({}, 34.7, date(2026, 7, 15))["leaf"] == 1   # sensible with no readings
    assert m.plants({}, -37.8, date(2026, 7, 15))["leaf"] < .5 < m.plants({}, -37.8, date(2026, 1, 15))["leaf"]        # seasons flip south of the equator
    print("seasons: all checks passed")
