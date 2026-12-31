/* ================= WHERE THE CARDS SIT =================
   Five cards can be moved. Each sits in one of two areas around the calendar:
     col   the column beside the calendar, from top to bottom
     row   the row under the calendar, from left to right
   The calendar takes the space that is left, so it is not in these lists.

   The saved choice is { col: [...], row: [...] } with all five cards in it, also the ones that are switched off,
   so a card comes back to its own place. Without a saved choice (null) the wall uses the standard layout. */

/* The cards, with the names people see */
export const CARDS = { pics: 'Photos', home: 'Lights', play: 'Music', todo: 'To-do', cams: 'Cameras' };

/* How many cards fit before they get too small to use. The column is shorter when there is a row under it. */
export const ROW_MAX = 3;
const colMax = row => row.length ? 3 : 4;
export const fits = ({ col, row }) => row.length <= ROW_MAX && col.length <= colMax(row);

/* Makes a saved layout safe to use: every card exactly once. Anything that is not a layout becomes null. */
export const tidyLayout = v => {
  if (!v || !Array.isArray(v.col) || !Array.isArray(v.row)) return null;
  const seen = new Set(), clean = list => list.filter(c => typeof c === 'string' && Object.hasOwn(CARDS, c) && !seen.has(c) && seen.add(c));
  const col = clean(v.col), row = clean(v.row);
  return { col: [...col, ...Object.keys(CARDS).filter(c => !seen.has(c))], row };   // a card this layout has never heard of goes in the column
};

/* Where each card is drawn right now.
     saved   the saved layout, or null for the standard one
     on      which cards have something to show, such as { home: true, cams: true }
     tiles   are the cameras shown as pictures (true) or as one slim button (false)
   strip is true when the music card is alone in the standard layout. It is then a strip under the calendar. */
export const arrange = (saved, on, tiles) => {
  if (!saved) {
    const beside = tiles && on.cams;       // photos sit next to the camera pictures when there are any
    const col = ['pics', 'home', 'play', 'todo'].filter(c => on[c] && !(c === 'pics' && beside));
    return { col, row: [beside && on.pics && 'pics', on.cams && 'cams'].filter(Boolean), strip: col.join() === 'play' };
  }
  const col = saved.col.filter(c => on[c]), row = saved.row.filter(c => on[c]);
  // A card that was switched on later can make an area too full. The last card then moves to the other area.
  while (row.length > ROW_MAX) col.push(row.pop());
  while (!fits({ col, row })) row.push(col.pop());
  return { col, row, strip: false };
};

/* The cards as two plain lists. The music strip counts as part of the row. */
const lists = now => now.strip ? { col: [], row: [...now.row, 'play'] } : { col: [...now.col], row: [...now.row] };

/* Puts one card in an area. at counts the places between the other cards there: 0 is before the first one. */
export const move = (now, card, area, at) => {
  const to = lists(now);
  for (const k of ['col', 'row']) to[k] = to[k].filter(c => c !== card);
  to[area].splice(at, 0, card);
  return to;
};
/* Lets two cards trade places */
export const swap = (now, a, b) => {
  const to = lists(now), turn = c => c === a ? b : c === b ? a : c;
  return { col: to.col.map(turn), row: to.row.map(turn) };
};

/* What the picked card can do: spots are the free places, and swaps are the cards in an area that is already full */
export const choices = (now, card) => {
  const all = lists(now), spots = { col: [], row: [] }, swaps = [];
  for (const area of ['col', 'row']) {
    const here = all[area].indexOf(card), others = all[area].filter(c => c !== card);
    if (!fits(move(now, card, area, 0))) { swaps.push(...others); continue; }
    const drawn = area === 'row' && now.strip ? others.filter(c => c !== 'play') : others;   // the strip is drawn on its own line
    for (let i = 0; i <= drawn.length; i++) if (i !== here) spots[area].push(i);             // its own place is not a choice
  }
  return { spots, swaps };
};

/* The lists to save after a change. Cards that are not showing now stay in the area they had. */
export const keep = (next, saved) => {
  const out = { col: [...next.col], row: [...next.row] }, old = saved || { col: ['pics', 'home', 'play', 'todo'], row: ['cams'] };
  for (const area of ['col', 'row']) old[area].forEach((c, i) => { if (!next.col.includes(c) && !next.row.includes(c)) out[area].splice(i, 0, c); });
  return out;
};

/* Says in words where a card is now, such as "Photos are now beside the calendar, above Lights." */
export const describe = ({ col, row }, card) => {
  const area = col.includes(card) ? col : row, i = area.indexOf(card), side = area === col;
  const near = area[i + 1] ? `, ${side ? 'above' : 'to the left of'} ${CARDS[area[i + 1]]}` : area[i - 1] ? `, ${side ? 'below' : 'to the right of'} ${CARDS[area[i - 1]]}` : '';
  return `${CARDS[card]} ${card === 'cams' || card === 'pics' || card === 'home' ? 'are' : 'is'} now ${side ? 'beside' : 'under'} the calendar${near}.`;
};
