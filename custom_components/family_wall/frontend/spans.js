/* ================= EVENTS THAT LAST SEVERAL DAYS =================
   Decides which events are drawn as one bar across the days, and on which line each bar goes.
   It only works with plain data, so tests/test_spans.mjs can check it without a screen.

   days      the days on the wall in order: [{start: Date, end: Date, list: [events that day]}]
   maxLanes  the most lines of bars. Any more get no bar, and are drawn inside each of their days.
   Gives back:
     bars    [{e: event, from, to: first and last day number, lane: line number,
               before, after: true when it began earlier or goes on later than the wall shows}]
     lanes   for each day, how many lines to leave free for bars */
import { HomeDate as Date } from './zone.js';   // dates and times in the home's time zone

export function spanBars(days, maxLanes = 4) {
  const seen = new Map();                  // event -> its first and last day on the wall
  days.forEach((d, i) => d.list.forEach(e => { const s = seen.get(e); if (s) s.to = i; else seen.set(e, { e, from: i, to: i }); }));
  const bars = [...seen.values()].filter(b => b.to > b.from && !lateNight(b.e))
    .map(b => ({ ...b, before: b.e.start < days[b.from].start, after: b.e.end > days[b.to].end }))
    .sort((a, b) => a.from - b.from || a.e.start - b.e.start || b.to - a.to);
  const busy = [], lanes = days.map(() => 0);   // busy: the last day taken on each line
  const placed = [];
  for (const b of bars) {
    let lane = 0; while (busy[lane] >= b.from) lane++;                      // the first line that is free
    if (lane >= maxLanes) continue;
    busy[lane] = b.to; placed.push({ ...b, lane });
    for (let i = b.from; i <= b.to; i++) lanes[i] = Math.max(lanes[i], lane + 1);
  }
  return { bars: placed, lanes };
}

/* A party that ends at 1 AM belongs to its evening. It is not a two-day event. */
export function lateNight(e) {
  const s = e.start; return !e.all && e.end <= new Date(s.getFullYear(), s.getMonth(), s.getDate() + 1, 6);
}
