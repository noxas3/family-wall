/* ================= MORE HOLIDAY SCENES =================
   One moving drawing for each holiday that is not already in scene.js. holidays.js says when each one shows.

   LAND_COLORS gives each scene its hills: far, middle, near, and the color of its plants.
   festivalScenes(kit) gives the drawings. kit holds the brushes from scene.js, so the weather, the wind and
   the light of the day work here too. Every drawing gets:
     t    seconds, so anything that uses t moves
     c    the weather now, with wind, snow, rain and dark
     n    the scene's hill colors, already adjusted to the light
     w    the wind now, 0 to 1
     big  true when the weather fills the screen, false for the narrow strip beside the calendar

   The strip is 410 wide and the full screen 1600. The hills start near y = 480 and the ground people see is
   near y = 600, so most things stand there and reach up to about y = 300.
   On the full screen the clock is at the top left and the forecast covers everything from x = 600, so the main
   thing in each scene stands below the clock, about a fifth of the way across, and no taller than y = 320. */
export const LAND_COLORS = {
  // Federal
  mlk: ['#a9b7cf', '#7fa08a', '#4f86a0', '#3c6b4c'], presidents: ['#a5bfae', '#77a777', '#548f5c', '#2f6340'],
  labor: ['#8fa6b8', '#6d8798', '#8a7356', '#4a5d4a'], columbus: ['#d3a15c', '#3f8a9c', '#2c6d84', '#8a4a24'],
  // Christian
  epiphany: ['#c99a6a', '#dcb07a', '#c08f58', '#4a6a48'], ashwed: ['#a79bb8', '#85789c', '#665a7c', '#453c58'],
  palm: ['#dcc08a', '#cfa968', '#b58e50', '#3f7f46'], maundy: ['#8a6a72', '#6b4a54', '#53363f', '#3a252c'],
  goodfriday: ['#8d7480', '#6b5560', '#4d3b45', '#2f232a'], ascension: ['#a8cbb0', '#7cb389', '#58986a', '#37714a'],
  pentecost: ['#d9a07a', '#c1764f', '#a25438', '#6b2f22'], allsaints: ['#8f9cb5', '#66758f', '#4c5b6f', '#2f3c4c'],
  advent: ['#cfd8ea', '#e6ecf6', '#d6dfee', '#2a5a44'],
  // Jewish
  tubishvat: ['#b9d3a0', '#8fbb72', '#6aa055', '#3d7340'], purim: ['#c3a2d6', '#a077bd', '#7d559c', '#4f2f6b'],
  passover: ['#dcbf8a', '#3f93b8', '#d8b67c', '#2f6f4a'], shavuot: ['#b7c79a', '#8fae78', '#6f9a5c', '#3f6f42'],
  tishabav: ['#a59c92', '#857c75', '#665f5c', '#45403f'], roshhashanah: ['#d9b279', '#a9b266', '#7f9a4d', '#4a6f35'],
  yomkippur: ['#c3cedb', '#a3b3c6', '#8496ad', '#5b6c82'], sukkot: ['#c9bd74', '#a3a355', '#7f8a42', '#4c6330'],
  simchat: ['#a9b9dc', '#7f95c6', '#5d76ac', '#33497e'],
  // Muslim
  isra: ['#8f93c0', '#6a6ea3', '#4f5487', '#2f3361'], ramadan: ['#a08fc4', '#7a68a6', '#5b4a88', '#372a5c'],
  qadr: ['#7d8cb8', '#58679a', '#40507f', '#273357'], arafah: ['#dcb98a', '#cda06a', '#b5864f', '#6f6a3c'],
  adha: ['#a6cfae', '#75b283', '#549a66', '#2f6b47'], islamicny: ['#d2ae84', '#c0925f', '#a47748', '#4c6b46'],
  ashura: ['#8793a0', '#5f7080', '#435666', '#2b3946'], mawlid: ['#a5cfae', '#6fae80', '#468f5d', '#22603a'],
  // Pagan
  imbolc: ['#cfdccf', '#dfe9e2', '#c9dacb', '#4f7f5c'], ostara: ['#bcd99a', '#93c473', '#74ac58', '#477f3a'],
  beltane: ['#a8d08c', '#7dba67', '#5ca14d', '#376f35'], litha: ['#d9c56c', '#a9b858', '#7f9f47', '#4a7436'],
  lughnasadh: ['#dfc07a', '#e0b352', '#cf9a3a', '#8a6424'], mabon: ['#cf9a5c', '#b9743c', '#97552b', '#5a3420'],
  samhain: ['#7d6a8f', '#5a4a6b', '#423450', '#251b30'], yule: ['#cddbe0', '#e4edf0', '#d2e0e4', '#1f5a44'],
};

export function festivalScenes(kit) {
  const { cx, R, mix, ridge, ry, dot, line, glow, shade, snowy, paintIn, lit, strung, pennant, lantern, banner, falling, hillside, front, tulips, oak, pine, palm, grass, usflag, shine, bunny, star5 } = kit;
  const RWB = ['#d63a45', '#ffffff', '#2f56a8'];

  /* ---------- Small helpers ---------- */
  const ground = (x, big) => ry(x, 600, 14, big ? 250 : 104, 3.4);                 // the height of the near hill at x
  const sway = (t, i) => Math.sin(t + kit.air * 5 + i);                            // -1 to 1, quicker in the wind
  const box = (col, x, y, w, h) => { cx.fillStyle = col; cx.fillRect(x, y, w, h); };
  const blob = (col, x, y, a, b = a) => { cx.fillStyle = col; cx.beginPath(); dot(x, y, a, b); cx.fill(); };
  const shape = (col, pts) => { cx.fillStyle = col; cx.beginPath(); pts.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.closePath(); cx.fill(); };
  const stroke = (col, width, pts) => { line(col, width); cx.beginPath(); pts.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.stroke(); };
  /* Draws something at its own size around 0, 0 and puts it at x, y. s makes it larger, turn rotates it. */
  const at = (x, y, s, draw, turn = 0) => { cx.save(); cx.translate(x, y); cx.rotate(turn); cx.scale(s, s); draw(); cx.restore(); };
  /* The same, standing on the near hill. f is how far across the screen, 0 to 1 */
  const stand = (f, big, s, draw, down = 12) => { const x = f * kit.W; at(x, ground(x, big) + down, s, draw); };
  /* Trees spread over the middle hill. draw(x, y, i) draws one. */
  const grove = (count, big, draw) => { for (let i = 0; i < count; i++) { const x = (i + .15 + R[i + 4] * .7) / count * kit.W; draw(x, ry(x, 546, 20, big ? 260 : 110, 2.1) + 4, i); } };
  /* A cheap soft light, for places with many small lamps. Each color is drawn once as a small picture and then reused. */
  const lights = {}, halo = (x, y, r, col) => {
    const pic = lights[col] ||= (() => { const o = document.createElement('canvas'); o.width = o.height = 64; const q = o.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00'); q.fillStyle = g; q.fillRect(0, 0, 64, 64); return o; })();
    cx.drawImage(pic, x - r, y - r, r * 2, r * 2);
  };
  /* Stars and moons are pale at night, and a deeper gold by day so they stand out from the clouds */
  const gleam = c => lit(c) ? '#fff3cc' : '#e9ac22';
  /* A few leaves around one point: [angle, angle, ...] */
  const leaves = (col, x, y, far, a, b, angles) => { cx.fillStyle = col; for (const k of angles) { cx.beginPath(); cx.ellipse(x + Math.cos(k) * far, y + Math.sin(k) * far * .5, a, b, k, 0, 7); cx.fill(); } };

  /* A flame standing on x, y. h is its height */
  const flame = (x, y, h, t, w, i = 0) => {
    const tip = x + (Math.sin(t * 8 + i * 2) * .08 + w * .3 * Math.sin(t * 5 + i)) * h;
    for (const [col, k] of [['#ff9a2e', 1], ['#ffe08a', .58]]) { const r = h * .26 * k; cx.fillStyle = col; cx.beginPath(); cx.moveTo(x - r * .7, y); cx.quadraticCurveTo(x - r * 1.6, y - h * .4 * k, x + (tip - x) * k, y - h * k); cx.quadraticCurveTo(x + r * 1.6, y - h * .4 * k, x + r * .7, y); cx.quadraticCurveTo(x, y + r * .7, x - r * .7, y); cx.fill(); }
  };
  /* A candle standing on x, y */
  const candle = (x, y, h, r, col, t, w, c, i = 0, on = true) => { box(paintIn(col, c), x - r, y - h, r * 2, h); if (!on) return; if (lit(c)) halo(x, y - h - r * 2, r * 7, '#ffcf6a'); flame(x, y - h - 1, r * 4.4, t, w, i); };
  /* A wood fire with sparks. s is its size */
  const bonfire = (x, y, s, t, w, c) => {
    glow(x, y - s * .5, s * (1.9 + Math.sin(t * 6) * .08), '#ff9a3d', lit(c) ? .55 : .3);
    for (const [a, b] of [[-.55, .5], [.55, -.5], [-.3, .62]]) stroke(paintIn('#5a3a26', c), s * .13, [[x + a * s, y], [x + b * s, y - s * .26]]);
    for (let i = 0; i < 6; i++) flame(x + (i - 2.5) * s * .15, y - s * .08, s * (.62 + (i % 2 ? .18 : .5) * (1 - Math.abs(i - 2.5) * .22) + Math.sin(t * 7 + i * 2.1) * .07), t, w, i);
    cx.fillStyle = '#ffd27a';
    for (let i = 0; i < 9; i++) { const k = (t * (.35 + R[i] * .3) + R[i + 9]) % 1; cx.globalAlpha = 1 - k; cx.beginPath(); dot(x + Math.sin(t * 2 + i * 3) * s * .25 + k * k * w * s * 2 + (R[i + 30] - .5) * s * .5, y - s * .7 - k * s * 1.5, s * .022 + .6); cx.fill(); } cx.globalAlpha = 1;
  };
  /* A flying bird, seen from the side. flap moves its wings */
  const bird = (x, y, s, t, i, col) => { const f = Math.sin(t * 6 + i * 2); for (const [d, k] of [[2.2, mix(col, '#35506b', .5)], [0, col]]) { const X = x + d * .4, Y = y + d; cx.fillStyle = k; cx.beginPath(); cx.ellipse(X, Y, s * .5, s * .14, -.12, 0, 7); cx.fill(); cx.beginPath(); dot(X + s * .5, Y - s * .12, s * .11); cx.fill(); shape(k, [[X - s * .35, Y], [X - s * .85, Y - s * .12], [X - s * .8, Y + s * .15]]);
    for (const q of [0, .16]) { cx.beginPath(); cx.moveTo(X + s * .24, Y); cx.quadraticCurveTo(X + s * (.16 - q), Y - s * .62 * f, X - s * (.18 + q), Y - s * (1 - q) * f); cx.quadraticCurveTo(X - s * (.1 + q), Y - s * .4 * f, X - s * .2, Y); cx.fill(); } } };
  /* A few birds that cross the sky, over and over. They stay away in storms. */
  const flock = (count, t, w, c, s, col, top = 300, room = 120) => { if (w > .7 || c.bolt) return; const z = kit.W + 160; for (let i = 0; i < count; i++) bird((R[i + 71] * z + t * (16 + R[i] * 14)) % z - 80, top + R[i + 76] * room + Math.sin(t * .8 + i * 2) * 14, s * (.8 + R[i + 2] * .5), t, i, paintIn(col, c)); };
  /* Twinkling stars that belong to the holiday, so they show by day too */
  const twinkles = (count, t, c, top = 250, room = 190) => { const col = gleam(c); for (let i = 0; i < count; i++) { const k = .45 + .55 * Math.sin(t * (1 + R[i]) + i * 2), r = (4 + R[i + 5] * 5) * (.7 + k * .4); cx.globalAlpha = .3 + .6 * Math.abs(k); const x = R[i + 330] * kit.W, y = top + R[i + 360] * room; shape(col, [[x, y - r * 1.6], [x + r * .3, y - r * .3], [x + r * 1.1, y], [x + r * .3, y + r * .3], [x, y + r * 1.6], [x - r * .3, y + r * .3], [x - r * 1.1, y], [x - r * .3, y - r * .3]]); } cx.globalAlpha = 1; };
  const confetti = (count, t, w, cols, c) => falling(t, count, w, cols.map(k => paintIn(k, c)), i => cx.rect(-4, -2.5 - i % 3, 8, 5 + i % 3 * 2));
  /* Small lights that rise slowly and fade */
  const rising = (count, t, w, col, r = 3) => { for (let i = 0; i < count; i++) { const k = (t * (.05 + R[i] * .05) + R[i + 17]) % 1; cx.globalAlpha = Math.sin(k * 3.14) * .9; const x = R[i + 410] * kit.W + Math.sin(t * .7 + i) * 16 + k * w * 120, y = 610 - k * 320; halo(x, y, r * 4, col); blob('#fff8e0', x, y, r); } cx.globalAlpha = 1; };
  /* Soft beams of light fanning out from x, y and fading at the end */
  const beams = (x, y, count, len, t, col, a = .16, from = .5, to = 2.64) => { const fade = cx.createRadialGradient(x, y, len * .15, x, y, len * .98); fade.addColorStop(0, col); fade.addColorStop(1, col + '00'); cx.fillStyle = fade; for (let i = 0; i < count; i++) { const g = from + (i + .5) / count * (to - from) + Math.sin(t * .15 + i) * .03, q = (to - from) / count * .28; cx.globalAlpha = a * (.65 + .35 * Math.sin(t * .8 + i * 1.7)); cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + Math.cos(g - q) * len, y + Math.sin(g - q) * len); cx.lineTo(x + Math.cos(g + q) * len, y + Math.sin(g + q) * len); cx.fill(); } cx.globalAlpha = 1; };
  /* Small flowers on short stems along the near hill. head(x, y, i) draws the flower. */
  const flowers = (count, big, t, w, c, h, head, stem = '#4b8a4a') => { for (let i = 0; i < count; i++) { const x = (i + R[i + 88]) / count * kit.W, y = ground(x, big) + 8 + R[i + 61] * 12, H = h * (.75 + R[i + 90] * .5), b = sway(t, i) * (1.5 + w * 8) + w * w * 12; line(paintIn(stem, c), 2.4); cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x, y - H * .6, x + b, y - H); cx.stroke(); head(x + b, y - H, i); } };
  const daisy = (cols, r, c, heart = '#ffd24a') => (x, y, i) => { cx.fillStyle = paintIn(cols[i % cols.length], c); cx.beginPath(); for (let k = 0; k < 5; k++) dot(x + Math.cos(k * 1.257 + i) * r, y + Math.sin(k * 1.257 + i) * r, r * .72); cx.fill(); blob(paintIn(heart, c), x, y, r * .6); };
  const butterfly = (x, y, s, t, i, col, c) => { const f = .25 + .75 * Math.abs(Math.sin(t * 7 + i * 2)); cx.fillStyle = paintIn(col, c); cx.beginPath(); for (const k of [-1, 1]) { cx.ellipse(x + k * s * .5 * f, y - s * .25, s * .5 * f, s * .5, 0, 0, 7); cx.ellipse(x + k * s * .38 * f, y + s * .4, s * .36 * f, s * .36, 0, 0, 7); } cx.fill(); box(paintIn('#4a3a34', c), x - s * .06, y - s * .5, s * .12, s); };

  /* A plain cross standing on 0, 0 */
  const cross = (h, col) => { box(col, -h * .05, -h, h * .1, h + 8); box(col, -h * .27, -h * .74, h * .54, h * .1); };
  /* The thin moon that stands on domes and hangs from strings */
  const crescent = (x, y, r, col) => { cx.fillStyle = col; cx.beginPath(); cx.arc(x, y, r, .896, 5.387); cx.arc(x + r * .45, y, r * .8, -1.35, 1.35, true); cx.fill(); };
  /* A dome on a square building, and a tower. s and h are their sizes; 0, 0 is the middle of the bottom. */
  const dome = (x, y, s, col, top, c) => {
    box(col, x - s * .55, y - s * .5, s * 1.1, s * .6);
    cx.fillStyle = top; cx.beginPath(); cx.moveTo(x - s * .44, y - s * .49); cx.bezierCurveTo(x - s * .6, y - s * .95, x - s * .1, y - s * 1, x, y - s * 1.22); cx.bezierCurveTo(x + s * .1, y - s * 1, x + s * .6, y - s * .95, x + s * .44, y - s * .49); cx.fill();
    box('#e6c15a', x - s * .012, y - s * 1.36, s * .024, s * .18); crescent(x, y - s * 1.42, s * .07, '#e6c15a');
    cx.fillStyle = lit(c) ? '#ffd98a' : mix(col, '#ffffff', .4); for (const q of [-.38, -.13, .13, .38]) { cx.beginPath(); cx.moveTo(x + (q - .07) * s, y); cx.lineTo(x + (q - .07) * s, y - s * .2); cx.quadraticCurveTo(x + q * s, y - s * .38, x + (q + .07) * s, y - s * .2); cx.lineTo(x + (q + .07) * s, y); cx.fill(); }
  };
  const tower = (x, y, h, col, top) => { box(col, x - h * .05, y - h, h * .1, h + 8); box(col, x - h * .08, y - h * .74, h * .16, h * .04); cx.fillStyle = top; cx.beginPath(); cx.moveTo(x - h * .065, y - h); cx.quadraticCurveTo(x - h * .04, y - h * 1.1, x, y - h * 1.2); cx.quadraticCurveTo(x + h * .04, y - h * 1.1, x + h * .065, y - h); cx.fill(); };
  const mosque = (x, y, s, col, top, c) => { for (const k of [-.85, .85]) tower(x + k * s, y, s * 1.45, shade(col, .12), top); dome(x, y, s, col, top, c); };
  /* Hanging decorations for banner() and strung(): moons and stars, each swinging by itself */
  const moons = (cols, s, w, t, c) => (x, y, i) => at(x, y, 1, () => { const col = paintIn(cols[i % cols.length], c); line(col, 1.5); cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(0, s * .7); cx.stroke(); if (lit(c)) halo(0, s * 1.2, s * 1.3, col); i % 2 ? crescent(0, s * 1.25, s * .6, col) : star5(0, s * 1.2, s * .6, col); }, sway(t * 1.2, i) * (.08 + w * .35));
  /* A tall lantern with a flickering light inside. 0, 0 is where it hangs. */
  const fanous = (s, col, t, c, i) => { const gold = paintIn('#d9a83f', c); line(gold, s * .03); cx.beginPath(); cx.arc(0, s * .1, s * .08, 0, 7); cx.stroke(); if (lit(c)) halo(0, s * .7, s * .85, '#ffc860');
    shape(gold, [[0, s * .16], [s * .26, s * .42], [-s * .26, s * .42]]); shape(paintIn(col, c), [[-s * .26, s * .44], [s * .26, s * .44], [s * .2, s], [-s * .2, s]]); cx.globalAlpha = .75 + .25 * Math.sin(t * 6 + i); shape('#ffe6a0', [[-s * .13, s * .5], [s * .13, s * .5], [s * .1, s * .94], [-s * .1, s * .94]]); cx.globalAlpha = 1;
    box(gold, -s * .025, s * .46, s * .05, s * .52); box(gold, -s * .25, s * .99, s * .5, s * .08); shape(gold, [[-s * .16, s * 1.07], [s * .16, s * 1.07], [0, s * 1.22]]); };
  /* A scroll on two rollers, 0, 0 is the middle of the bottom */
  const scroll = (s, cover, c) => { const wood = paintIn('#8a5a2e', c), gold = paintIn('#e6c15a', c); for (const k of [-1, 1]) { box(wood, k * s * .2 - s * .03, -s * 1.28, s * .06, s * 1.4); blob(gold, k * s * .2, -s * 1.28, s * .06); blob(gold, k * s * .2, s * .1, s * .05); } cx.fillStyle = paintIn(cover, c); cx.beginPath(); cx.moveTo(-s * .34, 0); cx.lineTo(-s * .34, -s); cx.quadraticCurveTo(0, -s * 1.16, s * .34, -s); cx.lineTo(s * .34, 0); cx.fill(); box(gold, -s * .34, -s * .14, s * .68, s * .05); box(gold, -s * .34, -s * .92, s * .68, s * .05); };
  /* Two triangles that make a six-pointed star */
  const star6 = (x, y, r, col, width) => { for (const k of [0, Math.PI]) { line(col, width); cx.beginPath(); for (let i = 0; i < 3; i++) cx.lineTo(x + Math.sin(k + i * 2.094) * r, y - Math.cos(k + i * 2.094) * r); cx.closePath(); cx.stroke(); } };
  /* A standing stone */
  const stone = (x, y, a, h, col, lean = 0) => { cx.fillStyle = col; cx.beginPath(); cx.moveTo(x - a, y + 8); cx.lineTo(x - a * .85 + lean, y - h * .94); cx.quadraticCurveTo(x + lean, y - h * 1.06, x + a * .8 + lean, y - h * .9); cx.lineTo(x + a, y + 8); cx.fill(); };
  /* A sheep that grazes: its head goes down and up */
  const sheep = (s, t, i, c) => { const g = Math.max(0, Math.sin(t * .6 + i * 2)), dark = paintIn('#4a3f3a', c); cx.fillStyle = dark; for (const x of [-.28, -.14, .16, .3]) cx.fillRect(x * s, -s * .26, s * .07, s * .28); cx.fillStyle = paintIn('#fbf7ee', c); cx.beginPath(); for (const [a, b, r] of [[-.3, .48, .2], [-.1, .58, .24], [.14, .56, .23], [.3, .46, .18], [0, .4, .26]]) dot(a * s, -b * s, r * s); cx.fill(); at(s * .48, -s * (.62 - g * .3), 1, () => { blob(dark, 0, 0, s * .15, s * .11); blob(dark, -s * .1, -s * .07, s * .07, s * .035); blob('#fff', s * .03, -s * .03, s * .022); }, .3 + g * .7); };
  /* A camel with a rider's saddle, walking. 0, 0 is the ground under it. */
  const camel = (s, t, i, col, cloth) => { const q = t * 2.2 + i * 1.3; cx.lineCap = 'round'; for (const [x, p] of [[-.3, 0], [-.2, 3.14], [.2, 1.57], [.3, 4.71]]) stroke(col, s * .07, [[x * s, -s * .5], [x * s + Math.sin(q + p) * s * .06, -s * .25], [x * s + Math.sin(q + p) * s * .13, 0]]);
    cx.fillStyle = col; cx.beginPath(); dot(0, -s * .6, s * .4, s * .17); dot(-s * .02, -s * .78, s * .16, s * .16); cx.fill(); line(col, s * .1); cx.beginPath(); cx.moveTo(s * .32, -s * .62); cx.quadraticCurveTo(s * .52, -s * .5, s * .54, -s * .92); cx.stroke(); blob(col, s * .62, -s * .96, s * .13, s * .065);
    shape(cloth, [[-s * .17, -s * .9], [s * .13, -s * .9], [s * .18, -s * .55], [-s * .22, -s * .55]]); };
  /* A bowl or basket heaped with round fruit */
  const basket = (s, cols, c) => { cx.beginPath(); for (let i = 0; i < 9; i++) blob(paintIn(cols[i % cols.length], c), (i % 5 - 2) * s * .2 + (i > 4 ? s * .1 : 0), -s * (.52 + (i > 4 ? .17 : 0)), s * .14); cx.fillStyle = paintIn('#a8743a', c); cx.beginPath(); cx.moveTo(-s * .56, -s * .46); cx.lineTo(s * .56, -s * .46); cx.quadraticCurveTo(s * .46, 0, s * .32, 0); cx.lineTo(-s * .32, 0); cx.quadraticCurveTo(-s * .46, 0, -s * .56, -s * .46); cx.fill(); line(paintIn('#7d5226', c), s * .035); cx.beginPath(); for (const q of [.16, .3]) { cx.moveTo(-s * .46, -s * q); cx.lineTo(s * .46, -s * q); } cx.stroke(); };

  return {
    /* ================= FEDERAL ================= */
    // Doves over the Washington Monument and its long pool
    mlk(t, c, n, w, big) {
      ridge(snowy(n[0], .5), 500, 10, big ? 230 : 96, .5); grove(big ? 20 : 8, big, (x, y, i) => oak(x, y - 18, 56 + R[i] * 22, w, t, snowy(i % 3 ? n[3] : paintIn('#f3b6cc', c), .4), shade(n[3], .5)));
      ridge(snowy(n[1], .5), 552, 6, 200, 1);
      const x = kit.W * (big ? .19 : .56), s = big ? 1.2 : 1.1, white = paintIn('#f6f3ea', c);
      at(x, 556, s, () => { shape(white, [[-15, 8], [-10, -192], [10, -192], [15, 8]]); shape(shade(white, .14), [[2, 8], [2, -192], [10, -192], [15, 8]]); shape(white, [[-10, -192], [0, -212], [10, -192]]); });
      // The pool, with the monument's reflection trembling in it
      shape(mix(n[2], '#ffffff', .12), [[x - 60 * s, 562], [x + 60 * s, 562], [x + 150 * s, 660], [x - 150 * s, 660]]); cx.globalAlpha = .4; for (let i = 0; i < 9; i++) box(white, x - 11 * s + Math.sin(t * 1.6 + i) * 4, 566 + i * 9, 22 * s, 6); cx.globalAlpha = 1;
      flock(big ? 9 : 4, t, w, c, big ? 34 : 27, '#ffffff', 270, 130);
    },
    // The Capitol with flags and bunting
    presidents(t, c, n, w, big) {
      hillside(n, big); const x = kit.W * (big ? .17 : .5), y = 582, s = big ? 1.25 : 1.02, a = paintIn('#f7f4ec', c), b = shade(a, .16), win = lit(c) ? '#ffdf9a' : shade(a, .42);
      grove(big ? 14 : 5, big, (X, Y, i) => oak(X, Y, 62 + R[i] * 24, w, t, snowy(n[3], .4), shade(n[3], .5)));
      at(x, y, s, () => {
        box(a, -150, -58, 300, 70); box(b, -150, -64, 300, 7); for (let i = 0; i < 15; i++) if (i < 5 || i > 9) box(win, -142 + i * 19.6, -44, 9, 26);
        box(a, -48, -74, 96, 86); shape(b, [[-56, -74], [0, -100], [56, -74]]); for (let i = 0; i < 6; i++) box(b, -42 + i * 16, -70, 6, 70);
        box(a, -36, -124, 72, 36); for (let i = 0; i < 7; i++) box(b, -32 + i * 10, -120, 4, 28); box(b, -40, -128, 80, 6);
        cx.fillStyle = a; cx.beginPath(); cx.moveTo(-33, -128); cx.bezierCurveTo(-32, -166, -12, -182, 0, -184); cx.bezierCurveTo(12, -182, 32, -166, 33, -128); cx.fill(); line(b, 2); cx.beginPath(); for (const k of [-.55, 0, .55]) { cx.moveTo(k * 50, -130); cx.quadraticCurveTo(k * 44, -166, 0, -184); } cx.stroke(); box(a, -6, -200, 12, 18); box(b, -1.5, -214, 3, 16);
      });
      front(n, big); for (const f of big ? [.87, .99, .35, .47] : [.13, .87]) usflag(f * kit.W, ground(f * kit.W, big) + 6, big ? 170 : 132, w, t, c);
      for (let i = 0; i < (big ? 8 : 2); i++) { const W = kit.W / (big ? 8 : 2); strung(i * W, 606, (i + 1) * W, 606, 14, big ? 9 : 8, pennant(RWB, big ? 22 : 19, w, t, c), c); }
    },
    // A skyline being built: cranes turn and lift, and a welder's sparks fall
    labor(t, c, n, w, big) {
      const k = big ? 18 : 7; for (let i = 0; i < k; i++) { const b = kit.W / k, h = 90 + R[i + 3] * 110; box(n[0], i * b - 2, 560 - h, b * 1.02, h + 20); cx.fillStyle = lit(c) ? '#ffe09a' : mix(n[0], '#ffffff', .3); for (let u = 1; u * 15 < b - 6; u++) for (let v = 1; v * 19 < h - 8; v++) if (R[(i * 41 + u * 13 + v * 31) % 2000] > .5) cx.fillRect(i * b + u * 15 - 5, 560 - h + v * 19 - 6, 6, 9); }
      ridge(snowy(n[1], .5), 562, 6, big ? 260 : 110, 2);
      (big ? [[.1, 1.05, 0], [.28, 1.05, 2], [.82, 1.05, 4]] : [[.5, 1, 0]]).forEach(([f, s, p], j) => at(f * kit.W, 606, s, () => {
        // The frame of a new tower
        const steel = paintIn('#b5523a', c), yellow = paintIn('#f2b233', c); line(steel, 5); cx.beginPath(); for (let i = 0; i < 4; i++) { cx.moveTo(20 + i * 34, 10); cx.lineTo(20 + i * 34, -150 + i * 12); } for (let i = 0; i < 5; i++) { cx.moveTo(20, -i * 34 + 4); cx.lineTo(122, -i * 34 + 4); } cx.stroke();
        // The crane: its arm turns, which looks like getting longer and shorter from the side, and its load goes up and down
        line(yellow, 4); cx.beginPath(); cx.moveTo(-52, 10); cx.lineTo(-52, -236); cx.moveTo(-38, 10); cx.lineTo(-38, -236); for (let i = 0; i < 8; i++) { cx.moveTo(-52, 4 - i * 30); cx.lineTo(-38, -26 - i * 30); } cx.stroke();
        const reach = 138 * Math.cos(Math.sin(t * .22 + p) * .9), load = -130 + Math.sin(t * .4 + p) * 52; line(yellow, 5); cx.beginPath(); cx.moveTo(-45 - reach * .42, -236); cx.lineTo(-45 + reach, -236); cx.moveTo(-45 - reach * .42, -236); cx.lineTo(-45, -266); cx.lineTo(-45 + reach, -236); cx.stroke(); box(paintIn('#6b7680', c), -45 - reach * .42 - 8, -238, 20, 24);
        const X = -45 + reach * .84, swing = sway(t, j) * (2 + w * 16); line(paintIn('#39434a', c), 1.8); cx.beginPath(); cx.moveTo(X, -236); cx.lineTo(X + swing, load); cx.stroke(); stroke(steel, 6, [[X + swing - 24, load + 4], [X + swing + 24, load + 4]]);
        // Welding
        if (Math.sin(t * 1.3 + p) > -.2) { const fx = 88, fy = -98; halo(fx, fy, 20 + Math.sin(t * 30) * 5, '#bfe6ff'); cx.fillStyle = '#ffe08a'; for (let i = 0; i < 10; i++) { const a = (t * 1.6 + R[i]) % 1; cx.globalAlpha = 1 - a; cx.fillRect(fx + (R[i + 7] - .5) * 70 * a, fy + a * a * 92, 3, 3); } cx.globalAlpha = 1; }
      }));
      front(n, big);
    },
    // An autumn shore: a tall ship far out, and a canoe close by
    columbus(t, c, n, w, big) {
      ridge(snowy(n[0], .5), 500, 16, big ? 260 : 90, .9); const sea = t * .5 + kit.air * 2, A = 3 + w * w * 20; ridge(n[1], 520, A, big ? 150 : 82, .4, -sea); shine(536, big ? 9 : 3, t);
      const cloth = paintIn('#f8f1de', c), wood = paintIn('#6b4427', c), z = kit.W + 260, sx = (kit.W * .3 + t * 5) % z - 130, roll = Math.sin(sea * 1.1) * (.02 + w * .1);
      at(sx, 530 + Math.sin(sea) * A * .5, big ? 1.3 : .95, () => { shape(wood, [[-62, -14], [-48, -18], [-44, -30], [-60, -32]]); shape(wood, [[-60, -18], [58, -14], [66, -22], [46, 10], [-46, 10]]); for (const [x, h] of [[-32, 84], [2, 104], [34, 78]]) { box(wood, x - 2, -h - 14, 4, h); const puff = 9 + w * 9 + Math.sin(t + x) * 2; for (const [a, b, q] of [[.3, .62, 17], [.66, .96, 13]]) { cx.fillStyle = cloth; cx.beginPath(); cx.moveTo(x - q, -h * b - 14); cx.lineTo(x + q * .8, -h * b - 14); cx.quadraticCurveTo(x + q + puff, -h * (a + b) / 2 - 14, x + q, -h * a - 14); cx.lineTo(x - q * 1.1, -h * a - 14); cx.quadraticCurveTo(x - q + puff, -h * (a + b) / 2 - 14, x - q, -h * b - 14); cx.fill(); } } }, roll);
      ridge(n[2], 582, A, big ? 170 : 92, 2, -sea * 1.2); shine(598, big ? 9 : 3, t, .2);
      const cx0 = kit.W * (big ? .27 : .62) + Math.sin(t * .12) * 40; at(cx0, 594 + Math.sin(sea * 1.2 + 2) * A * .5, big ? 1.5 : 1.1, () => { cx.fillStyle = paintIn('#b9743a', c); cx.beginPath(); cx.moveTo(-58, -16); cx.quadraticCurveTo(-50, 8, -20, 9); cx.lineTo(20, 9); cx.quadraticCurveTo(50, 8, 58, -16); cx.quadraticCurveTo(0, 2, -58, -16); cx.fill(); stroke(paintIn('#f0d9a8', c), 2.5, [[-44, -3], [-30, 2], [-16, -1], [0, 4], [16, -1], [30, 2], [44, -3]]); }, Math.sin(sea) * .04);
      const leaf = ['#c8502a', '#e09a2f', '#b0392a']; for (const q of [0, 1]) blob(snowy(paintIn('#8a9a4a', c), .5), q * kit.W, 634, big ? 260 : 74, big ? 52 : 48);   // the two banks the trees stand on
      for (const f of big ? [.03, .1, .9, .97] : [.02, .97]) oak(f * kit.W, 640, big ? 190 : 150, w, t, snowy(paintIn(leaf[f * 100 % 3 | 0], c), .4), paintIn('#4f3424', c)); if (!c.snow) falling(t, big ? 20 : 8, w, leaf.map(k => paintIn(k, c)), () => cx.ellipse(0, 0, 7, 4, 0, 0, 7)); flock(big ? 4 : 2, t, w, c, 24, '#5a4a42', 280, 70);
    },

    /* ================= CHRISTIAN ================= */
    // Three camels crossing the dunes under a bright star
    epiphany(t, c, n, w, big) {
      const sx = kit.W * (big ? .31 : .76), sy = big ? 372 : 312, r = (big ? 30 : 22) * (1 + Math.sin(t * 2) * .08); glow(sx, sy, r * 4, '#ffe08a', .8); for (const [a, b] of [[1, 2.6], [2.1, 1]]) shape(lit(c) ? '#fff6cf' : '#f0b429', [[sx, sy - r * b], [sx + r * .2, sy - r * .2], [sx + r * a * .8, sy], [sx + r * .2, sy + r * .2], [sx, sy + r * b * 1.25], [sx - r * .2, sy + r * .2], [sx - r * a * .8, sy], [sx - r * .2, sy - r * .2]]);
      ridge(snowy(n[0], .5), 500, 24, big ? 260 : 120, .6); at(kit.W * (big ? .39 : .86), 520, big ? 1.2 : .8, () => { for (const [x, s] of [[-40, 34], [0, 44], [42, 30]]) { box(shade(n[0], .25), x - s / 2, -s, s, s + 10); blob(shade(n[0], .25), x, -s, s * .36); if (lit(c)) box('#ffd98a', x - 4, -s * .6, 8, 11); } });
      ridge(snowy(n[1], .5), 556, 20, big ? 280 : 130, 2.4); const s = big ? 108 : 72, z = kit.W + s * 5, lead = (t * (big ? 13 : 9) + kit.W * .75) % z - s;
      ['#a33a4a', '#3a5fa3', '#3f8a5a'].forEach((k, i) => { const x = lead - i * s * 1.35; at(x, ry(x, 590, 16, big ? 300 : 140, 1.1) + 4, 1, () => camel(s, t, i, paintIn('#6a4a33', c), paintIn(k, c))); }); ridge(snowy(n[2], .5), 590, 16, big ? 300 : 140, 1.1);
      for (const f of big ? [.59, .03, .48] : [.06]) palm(f * kit.W, 626, big ? 150 : 110, w, t, shade(n[3], .1));
    },
    // A plain cross on quiet hills, with a bowl of embers and drifting ash
    ashwed(t, c, n, w, big) {
      hillside(n, big); front(n, big); stand(big ? .19 : .6, big, big ? 1.5 : 1.1, () => cross(165, paintIn('#4a3a34', c)));
      stand(big ? .09 : .28, big, big ? 1.5 : 1.15, () => { glow(0, -40, 74, '#ff9a5a', .7); for (let i = 0; i < 7; i++) { cx.globalAlpha = .6 + .4 * Math.sin(t * 2.5 + i * 1.9); blob(i % 2 ? '#ff8a4a' : '#e2572f', -24 + i * 8, -37 - i % 3 * 3, 6); } cx.globalAlpha = 1; cx.fillStyle = paintIn('#7a6a72', c); cx.beginPath(); cx.moveTo(-40, -36); cx.quadraticCurveTo(-30, 0, 0, 0); cx.quadraticCurveTo(30, 0, 40, -36); cx.fill(); });
      // Ash, rising slowly
      for (let i = 0; i < (big ? 50 : 20); i++) { const k = (t * (.03 + R[i] * .04) + R[i + 17]) % 1; cx.globalAlpha = Math.sin(k * 3.14) * .7; blob(i % 3 ? '#d9d2de' : '#8f8698', R[i + 410] * kit.W + Math.sin(t * .6 + i) * 20 + k * w * 160, 620 - k * 340, 2 + R[i + 3] * 2.4); } cx.globalAlpha = 1;
    },
    // A road to the city gate, lined with waving palms
    palm(t, c, n, w, big) {
      ridge(snowy(n[0], .5), 500, 12, big ? 260 : 110, .5); const x = kit.W * (big ? .19 : .5), s = big ? 1.5 : 1, wall = paintIn('#e9d2a2', c), dark = shade(wall, .2);
      at(x, 556, s, () => { box(wall, -190, -62, 380, 76); for (let i = 0; i < 16; i++) box(wall, -190 + i * 24, -74, 14, 14); for (const k of [-1, 1]) { box(dark, k * 52 - 21, -112, 42, 126); for (let i = 0; i < 3; i++) box(dark, k * 52 - 21 + i * 16, -122, 10, 12); } box(wall, -32, -92, 64, 106); cx.fillStyle = lit(c) ? '#ffd98a' : mix(n[0], '#ffffff', .45); cx.beginPath(); cx.moveTo(-20, 14); cx.lineTo(-20, -42); cx.arc(0, -42, 20, Math.PI, 0); cx.lineTo(20, 14); cx.fill(); });
      ridge(snowy(n[1], .5), 558, 8, 220, 1.4); shape(mix(n[1], '#fff2d0', .5), [[x - 20 * s, 566], [x + 20 * s, 566], [x + 110 * s, 670], [x - 110 * s, 670]]);
      for (const f of big ? [.83, .95, .05, .33, .43, .51] : [.1, .9]) palm(f * kit.W, 622, (big ? 190 : 168) * (.85 + R[f * 50 | 0] * .25), w, t, shade(n[3], .05));
      // Palm branches, waved to and fro beside the road
      for (let i = 0; i < (big ? 12 : 6); i++) { const side = i % 2 ? 1 : -1, d = (i >> 1) / (big ? 5 : 2), X = x + side * (52 + d * 76) * s, Y = 588 + d * 48; at(X, Y, .8 + d * .5, () => { const g = paintIn(i % 3 ? '#5aa04e' : '#7cba58', c); line(g, 4); cx.beginPath(); cx.moveTo(0, 20); cx.lineTo(0, -58); cx.stroke(); cx.lineWidth = 3.5; cx.beginPath(); for (let j = 0; j < 7; j++) for (const k of [-1, 1]) { cx.moveTo(0, -4 - j * 8); cx.lineTo(k * (21 - j * 2), -18 - j * 8); } cx.stroke(); }, Math.sin(t * 2.4 + i * .8) * .3); }
    },
    // Bread and a cup on a table, by candlelight
    maundy(t, c, n, w, big) {
      hillside(n, big); const x = kit.W * (big ? .19 : .5), s = big ? 1.1 : 1.06;
      at(x, 626, s, () => {
        // Three arches of an upper room, with the evening outside
        const wall = paintIn('#a98468', c); box(wall, -182, -264, 364, 270); for (const k of [-1, 0, 1]) { cx.fillStyle = paintIn('#42507f', c); cx.beginPath(); cx.moveTo(k * 112 - 40, -84); cx.lineTo(k * 112 - 40, -190); cx.arc(k * 112, -190, 40, Math.PI, 0); cx.lineTo(k * 112 + 40, -84); cx.fill(); cx.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { cx.globalAlpha = .5 + .5 * Math.sin(t * 1.4 + i * 2 + k); cx.fillRect(k * 112 - 30 + R[i + 5 + k * 9 + 9] * 60, -212 + R[i + 30 + k * 7 + 7] * 90, 2.6, 2.6); } cx.globalAlpha = 1; }
        box(shade(wall, .22), -190, -272, 380, 12);
        // The table
        box(paintIn('#f2e9da', c), -172, -84, 344, 32); box(paintIn('#8a5434', c), -172, -52, 344, 58); cx.globalAlpha = .5; for (let i = 0; i < 12; i++) box(shade('#f2e9da', .2), -166 + i * 30, -66, 2, 14); cx.globalAlpha = 1;
        const gold = paintIn('#e2b84c', c); glow(0, -112, 74, '#ffd98a', .5); cx.fillStyle = gold; cx.beginPath(); cx.moveTo(-22, -146); cx.quadraticCurveTo(-20, -112, 0, -110); cx.quadraticCurveTo(20, -112, 22, -146); cx.fill(); blob(paintIn('#7a1f33', c), 0, -146, 22, 5); box(gold, -4, -112, 8, 22); blob(gold, 0, -88, 18, 5);
        cx.fillStyle = paintIn('#c98a4a', c); cx.beginPath(); cx.ellipse(66, -94, 34, 15, 0, 0, 7); cx.fill(); line(paintIn('#e8bd80', c), 3); cx.beginPath(); for (const k of [-14, 0, 14]) { cx.moveTo(62 + k, -104); cx.lineTo(70 + k, -94); } cx.stroke();
        for (const [X, h] of [[-142, 44], [-112, 60], [-76, 38], [126, 56], [152, 38]]) candle(X, -84, h, 6, '#fbf3df', t, w * .2, c, X);
      });
    },
    // Three crosses on a hill, and light breaking slowly through
    goodfriday(t, c, n, w, big) {
      const x = kit.W * (big ? .19 : .55); beams(x, big ? 250 : 200, 7, 460, t, '#ffe2b8', .13, .7, 2.44); ridge(snowy(n[0], .4), 500, 14, big ? 260 : 110, .5);
      cx.fillStyle = snowy(n[1], .4); cx.beginPath(); cx.moveTo(x - (big ? 480 : 260), 640); cx.quadraticCurveTo(x - 120, 500, x, 498); cx.quadraticCurveTo(x + 130, 500, x + (big ? 480 : 260), 640); cx.fill();
      const wood = paintIn('#35272a', c), s = big ? 1.15 : 1; for (const [d, h, y] of [[-92, 112, 520], [92, 112, 520], [0, 160, 504]]) at(x + d * s, y, s, () => cross(h, wood));
      // A long cloth that moves in the wind
      cx.strokeStyle = paintIn('#e9dfd6', c); cx.lineWidth = 9 * s; cx.lineCap = 'round'; cx.beginPath(); for (const k of [-1, 1]) { cx.moveTo(x, 504 - 112 * s); cx.quadraticCurveTo(x + k * 26 * s, 504 - 94 * s, x + k * 34 * s + sway(t, k) * (3 + w * 14), 504 - 58 * s); } cx.stroke(); front(n, big);
    },
    // Clouds opening, with light and doves
    ascension(t, c, n, w, big) {
      const x = kit.W * (big ? .19 : .52), y = big ? 372 : 300; glow(x, y, big ? 260 : 170, '#fff4c8', .8); beams(x, y, 11, 420, t, '#fff3c0', .3, .15, 2.99);
      cx.fillStyle = paintIn('#ffffff', c); for (const side of [-1, 1]) { const open = (big ? 120 : 74) + Math.sin(t * .3) * 10; cx.globalAlpha = .93; cx.beginPath(); for (let i = 0; i < 7; i++) dot(x + side * (open + i * (big ? 44 : 27)), y + Math.sin(i * 1.7 + side) * 13 + 8, (big ? 46 : 30) * (1 - i * .05), (big ? 32 : 22)); cx.fill(); } cx.globalAlpha = 1;
      hillside(n, big); grove(big ? 13 : 5, big, (X, Y, i) => oak(X, Y, 62 + R[i] * 30, w, t, snowy(n[3], .4), shade(n[3], .5))); front(n, big); flowers(big ? 46 : 15, big, t, w, c, 22, daisy(['#ffffff', '#ffe08a'], 5, c));
      // Doves that circle upward into the light
      for (let i = 0; i < (big ? 6 : 4); i++) { const k = (t * .045 + i / (big ? 6 : 4)) % 1, a = k * 7 + i; cx.globalAlpha = Math.min(1, (1 - k) * 4, k * 6); bird(x + Math.cos(a) * (1 - k) * (big ? 250 : 130), 570 - k * (570 - y), (big ? 34 : 26) * (1 - k * .5), t, i, paintIn('#ffffff', c)); } cx.globalAlpha = 1;
    },
    // A dove, a rushing wind and small flames coming down
    pentecost(t, c, n, w, big) {
      const x = kit.W * (big ? .19 : .52), y = (big ? 400 : 330) + Math.sin(t * .9) * 8, s = big ? 92 : 64; glow(x, y, s * 2.6, '#ffe3a0', .8); beams(x, y, 9, 380, t, '#ffd98a', .2, .3, 2.84); hillside(n, big); front(n, big);
      // The wind, in long curls
      cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.lineWidth = 3; cx.lineCap = 'round'; cx.beginPath(); for (let i = 0; i < (big ? 9 : 4); i++) { const z = kit.W + 300, X = (R[i + 21] * z + t * (70 + R[i] * 50)) % z - 200, Y = 400 + R[i + 25] * 170; cx.moveTo(X, Y); cx.bezierCurveTo(X + 50, Y - 22, X + 90, Y + 20, X + 140, Y - 4); } cx.stroke();
      const f = Math.sin(t * 2.4) * .22, white = paintIn('#ffffff', c); cx.fillStyle = white; for (const k of [-1, 1]) { cx.beginPath(); cx.moveTo(x + k * s * .1, y - s * .05); cx.quadraticCurveTo(x + k * s * .55, y - s * (.7 + f), x + k * s * 1.15, y - s * (.35 + f * 1.6)); cx.quadraticCurveTo(x + k * s * .85, y + s * .1, x + k * s * .12, y + s * .22); cx.fill(); } cx.beginPath(); cx.ellipse(x, y + s * .1, s * .16, s * .4, 0, 0, 7); dot(x, y + s * .5, s * .13); cx.moveTo(x, y - s * .15); cx.lineTo(x - s * .24, y - s * .5); cx.lineTo(x + s * .24, y - s * .5); cx.fill(); shape('#f0a92e', [[x - 4, y + s * .6], [x + 4, y + s * .6], [x, y + s * .74]]);
      for (let i = 0; i < (big ? 18 : 8); i++) { const k = (t * (.09 + R[i] * .04) + R[i + 8]) % 1, X = (i + .5 + (R[i + 12] - .5) * .5) / (big ? 18 : 8) * kit.W, Y = 430 + k * 180; cx.globalAlpha = Math.min(1, k * 5, (1 - k) * 5); halo(X, Y - 12, 24, '#ffb03b'); flame(X, Y, 32, t, w * .5, i); } cx.globalAlpha = 1;
    },
    // A chapel, and a hillside full of candles
    allsaints(t, c, n, w, big) {
      hillside(n, big); const x = kit.W * (big ? .23 : .68), s = big ? 1.25 : 1.05, wall = paintIn('#d9d5cd', c);
      at(x, 560, s, () => { const roof = paintIn('#5b4a55', c), win = lit(c) ? '#ffd27a' : paintIn('#6f8ba8', c); box(wall, -30, -60, 92, 70); shape(roof, [[-36, -58], [16, -100], [68, -58]]); box(wall, -66, -112, 40, 122); shape(roof, [[-72, -110], [-46, -166], [-20, -110]]); at(-46, -164, 1, () => cross(28, roof)); for (const k of [-8, 20, 46]) { cx.fillStyle = win; cx.beginPath(); cx.moveTo(k - 7, -12); cx.lineTo(k - 7, -34); cx.arc(k, -34, 7, Math.PI, 0); cx.lineTo(k + 7, -12); cx.fill(); } blob(win, -46, -84, 9); });
      pine(kit.W * (big ? .37 : .93), 572, big ? 150 : 110, w, t, snowy(paintIn('#2f4f45', c), .3)); pine(kit.W * (big ? .11 : .4), 566, big ? 120 : 84, w, t, snowy(paintIn('#35574c', c), .3)); front(n, big);
      for (let r = 0; r < 3; r++) for (let i = 0; i < (big ? 20 : 7); i++) { const X = (i + .25 + R[i + r * 20] * .5) / (big ? 20 : 7) * kit.W, k = .75 + r * .2; candle(X, ground(X, big) - 6 + r * 20, (16 + R[i + r * 9] * 13) * k, 4.5 * k, ['#f7f0e0', '#e8c9a0', '#d98b7a'][(i + r) % 3], t, w * .5, c, i + r * 5); }
    },
    // A wreath with its first candle lit, and snow on the hills
    advent(t, c, n, w, big) {
      ridge(paintIn(n[0], c), 484, 20, big ? 230 : 96, .5); grove(big ? 20 : 8, big, (x, y, i) => pine(x, y - 30, 64 + R[i] * 36, w, t, paintIn('#4f8a78', c))); ridge(paintIn(n[1], c), 548, 16, big ? 260 : 110, 2.1); ridge(paintIn(n[2], c), 602, 12, big ? 250 : 104, 3.4);
      stand(big ? .17 : .5, big, big ? 1.65 : 1.12, () => { const green = paintIn('#2c6b48', c);
        [['#5b3a8c', -84, 62], ['#5b3a8c', -28, 78], ['#e39ab8', 28, 78], ['#5b3a8c', 84, 62]].forEach(([col, x, h], i) => candle(x, -28, h, 9, col, t, w * .5, c, i, i === 0));
        for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; blob(i % 3 ? green : shade(green, .25), Math.cos(a) * 118, -20 + Math.sin(a) * 17, 17, 12); } for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + .2; blob(paintIn(i % 4 ? '#d6323a' : '#e6b84a', c), Math.cos(a) * 118, -23 + Math.sin(a) * 18, 5); }
        const red = paintIn('#c02a3a', c); shape(red, [[0, -4], [-34, -20], [-30, 10]]); shape(red, [[0, -4], [34, -20], [30, 10]]); blob(shade(red, .2), 0, -4, 8);
      }, 20);
      falling(t, big ? 40 : 14, w, ['#ffffff'], i => dot(0, 0, 2 + R[i] * 2.5));
    },

    /* ================= JEWISH ================= */
    // The new year of the trees: almond blossom, and a young tree that grows
    tubishvat(t, c, n, w, big) {
      hillside(n, big); grove(big ? 9 : 4, big, (x, y, i) => oak(x, y, 118 + R[i] * 40, w, t, snowy(paintIn(i % 2 ? '#fbd5e1' : '#ffffff', c), .3), paintIn('#6a4a3a', c))); front(n, big);
      // Each little tree grows from the ground, stands a while in leaf with fruit, and starts again
      const trees = big ? [.87, .03, .19, .35, .48] : [.26, .74]; trees.forEach((f, i) => stand(f, big, big ? 1.45 : 1.15, () => { const k = (t / 16 + i * .37) % 1, g = Math.min(1, k * 2.2), fade = Math.min(1, (1 - k) * 8), h = 100 * g, b = sway(t, i) * (2 + w * 12) * g; cx.globalAlpha = fade; blob(paintIn('#6b4a30', c), 0, 2, 26, 7); line(paintIn('#7a5636', c), 3 + g * 5); cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(0, -h * .5, b, -h); cx.stroke();
        for (let j = 0; j < 7; j++) { const q = .35 + j * .1; if (g < q * .8) continue; const r = Math.min(1, (g - q * .8) * 5) * 19, X = b * q + (j % 2 ? 1 : -1) * (26 - j * 2) * g, Y = -h * q - 6; blob(paintIn(j % 3 ? '#4f9a48' : '#6fb357', c), X, Y, r, r * .72); if (g > .95) blob(paintIn(['#f0a02e', '#d6382f', '#8a3f8c'][j % 3], c), X + 4, Y + 5, 5); } cx.globalAlpha = 1; }));
      flowers(big ? 40 : 12, big, t, w, c, 16, daisy(['#e8485a', '#ffffff'], 4, c)); if (!c.snow) falling(t, big ? 26 : 9, w, ['#ffffff', '#fbd5e1'].map(k => paintIn(k, c)), () => cx.ellipse(0, 0, 5, 3.2, 0, 0, 7));
    },
    // A costume party: masks, noisemakers, pastries and confetti
    purim(t, c, n, w, big) {
      hillside(n, big); banner(t, c, w, big, ['#ffd24a', '#ff6fa8', '#5fd0e0', '#7fd06a'], pennant, big ? 26 : 23); front(n, big);
      (big ? [[.89, '#e84a7a'], [.13, '#3fa0d8'], [.37, '#f0a92e']] : [[.5, '#e84a7a']]).forEach(([f, col], i) => stand(f, big, big ? 1.35 : 1.25, () => at(0, -78 + Math.sin(t * 1.6 + i) * 6, 1, () => { // A feathered mask that bobs about
        for (let j = -3; j <= 3; j++) { cx.fillStyle = paintIn(['#ffd24a', '#7fd06a', '#5fd0e0', '#ff8fc0'][(j + 3) % 4], c); cx.beginPath(); cx.ellipse(j * 15, -44 + Math.abs(j) * 4, 9, 34, j * .2 + Math.sin(t * 2 + j) * .05, 0, 7); cx.fill(); } cx.fillStyle = paintIn(col, c); cx.beginPath(); cx.moveTo(0, -14); cx.bezierCurveTo(30, -38, 74, -30, 70, 0); cx.bezierCurveTo(64, 32, 22, 28, 0, 10); cx.bezierCurveTo(-22, 28, -64, 32, -70, 0); cx.bezierCurveTo(-74, -30, -30, -38, 0, -14); cx.fill(); for (const k of [-1, 1]) { cx.fillStyle = shade(col, .8); cx.beginPath(); cx.ellipse(k * 33, 0, 15, 8, k * -.2, 0, 7); cx.fill(); } cx.fillStyle = '#fff3c0'; cx.beginPath(); for (let j = 0; j < 9; j++) dot((j - 4) * 14, -22 + Math.abs(j - 4) * 1.5 + (j === 4 ? 8 : 0), 2.4); cx.fill(); stroke(paintIn('#e6c15a', c), 5, [[66, 6], [80, 78]]); }, Math.sin(t * 1.1 + i) * .09)));
      (big ? [.78, .01, .25, .48] : [.14, .88]).forEach((f, i) => stand(f, big, big ? 1.2 : 1, () => { // A noisemaker that spins round its handle
        const wood = paintIn('#a8703a', c); box(wood, -4, -58, 8, 62); at(0, -58, 1, () => { const k = Math.cos(t * 7 + i); box(paintIn(['#3fa0d8', '#e84a7a'][i % 2], c), k > 0 ? 0 : 46 * k, -13, Math.max(12, Math.abs(46 * k)), 26); blob(wood, 0, 0, 8); }); }));
      (big ? [.83, .07, .31] : [.34, .68]).forEach(f => stand(f, big, big ? 1.2 : 1, () => { shape(paintIn('#dca45a', c), [[0, -34], [22, 2], [-22, 2]]); blob(paintIn('#5a2340', c), 0, -11, 8); }, 22)); confetti(big ? 70 : 24, t, w, ['#ffd24a', '#ff6fa8', '#5fd0e0', '#7fd06a', '#ffffff'], c);
    },
    // The sea standing open, with a dry path through it
    passover(t, c, n, w, big) {
      ridge(snowy(n[0], .4), 496, 20, big ? 260 : 120, .7); const x = kit.W * (big ? .19 : .5), sand = snowy(paintIn('#e6c98e', c), .3), far = big ? 40 : 24, near = big ? 210 : 112, top = big ? 318 : 346;
      shape(sand, [[x - far, 520], [x + far, 520], [x + near, 670], [x - near, 670]]); ridge(sand, 640, 4, 200, 1);
      for (const side of [-1, 1]) { const edge = side < 0 ? 0 : kit.W, sea = paintIn('#2f86ad', c), lean = y => x + side * (far + (near - far) * ((y - 500) / 170));
        // The wall of water, with a curling edge that never falls
        cx.fillStyle = sea; cx.beginPath(); cx.moveTo(edge, 660); cx.lineTo(edge, top + 16); const steps = 12; for (let i = 0; i <= steps; i++) { const X = edge + (lean(500) - edge) * i / steps; cx.lineTo(X, top + 16 + Math.sin(i * 1.1 - t * 1.6) * 8 - i * 1.2); } cx.quadraticCurveTo(lean(500) - side * 18, 430, lean(520), 520); cx.lineTo(lean(660), 660); cx.fill();
        cx.save(); cx.clip(); for (let j = 0; j < (big ? 15 : 9); j++) { const X = edge + (lean(560) - edge) * (j + .5) / (big ? 15 : 9); line(j % 2 ? 'rgba(255,255,255,.28)' : 'rgba(10,60,90,.22)', big ? 9 : 6); cx.beginPath(); for (let y = top; y < 670; y += 26) cx.lineTo(X + Math.sin(y * .03 + j - t * 2.2) * 8, y); cx.stroke(); }
        // Fish swimming inside it
        for (let i = 0; i < (big ? 5 : 2); i++) { const span = Math.abs(lean(560) - edge), q = (t * (.02 + R[i] * .015) + R[i + 40]) % 1, X = edge - side * (q * (span + 60) - 30), Y = top + 80 + R[i + 44 + side] * 150; shape(paintIn(['#ffb35c', '#ffe08a', '#f58a6a'][i % 3], c), [[X - side * 15, Y], [X, Y - 8], [X + side * 11, Y], [X + side * 21, Y - 8], [X + side * 21, Y + 8], [X + side * 11, Y], [X, Y + 8]]); } cx.restore();
        line(paintIn('#f4fcff', c), big ? 8 : 6); cx.beginPath(); for (let i = 0; i <= steps; i++) { const X = edge + (lean(500) - edge) * i / steps; cx.lineTo(X, top + 16 + Math.sin(i * 1.1 - t * 1.6) * 8 - i * 1.2); } cx.stroke(); cx.fillStyle = '#fff'; for (let i = 0; i < (big ? 14 : 7); i++) { const k = (t * (.5 + R[i] * .3) + R[i + 6]) % 1; cx.globalAlpha = 1 - k; cx.beginPath(); dot(lean(500) + side * R[i + 50] * 70 - side * k * 26, top + 6 - Math.sin(k * 3.14) * 30 + k * 60, 3.4); cx.fill(); } cx.globalAlpha = 1; }
      // Footprints that appear one after another along the path
      for (let i = 0; i < 9; i++) { const q = i / 9, y = 650 - q * 120, s = 1 - q * .68; cx.globalAlpha = Math.max(0, Math.min(1, ((t * 1.2) % 14) - i)) * .5; blob('#8a6a3a', x + (i % 2 ? 11 : -11) * s, y, 6.5 * s, 9 * s); } cx.globalAlpha = 1;
    },
    // A mountain in flower, with two stone tablets
    shavuot(t, c, n, w, big) {
      ridge(snowy(n[0], .5), 506, 14, big ? 230 : 96, .5); const x = kit.W * (big ? .19 : .5), h = big ? 185 : 190, r = big ? 330 : 230, top = 580 - h; glow(x, top - 10, big ? 210 : 140, '#fff0b8', .65); beams(x, top, 12, big ? 200 : 170, t, '#fff0b8', .24, 3.3, 6.12);
      shape(snowy(n[1], .5), [[x - r, 640], [x - r * .62, 560 - h * .2], [x - r * .36, 574 - h * .62], [x - r * .14, top + 4], [x + r * .13, top], [x + r * .38, 570 - h * .55], [x + r * .66, 566 - h * .22], [x + r, 640]]); cx.fillStyle = paintIn('#5f8f50', c); cx.beginPath(); for (let i = 0; i < 44; i++) { const k = R[i + 9], X = (R[i + 55] - .5) * 2 * r * (.16 + k * .7); dot(x + X, top + 30 + k * (h + 10), 12, 8); } cx.fill();
      for (let i = 0; i < 52; i++) { const k = R[i + 130], X = (R[i + 190] - .5) * 2 * r * (.13 + k * .72), open = .6 + .4 * Math.sin(t * .9 + i); blob(paintIn(['#ff9ab8', '#ffffff', '#ffd24a', '#c98be0'][i % 4], c), x + X, top + 26 + k * (h + 8), 4.6 * open + 1.6); }
      at(x, top + 8, big ? 1.2 : 1.15, () => { const a = paintIn('#e9e4d8', c); for (const k of [-1, 1]) { cx.fillStyle = k < 0 ? a : shade(a, .08); cx.beginPath(); cx.moveTo(k * 20 - 18, 0); cx.lineTo(k * 20 - 18, -46); cx.arc(k * 20, -46, 18, Math.PI, 0); cx.lineTo(k * 20 + 18, 0); cx.fill(); for (let i = 0; i < 5; i++) box(shade(a, .45), k * 20 - 10, -48 + i * 9, 20, 3); } }); front(n, big);
      grass(606, 14, big ? 250 : 104, 3.4, 30, big ? 12 : 10, w, t, paintIn('#d9b04a', c)); flowers(big ? 54 : 17, big, t, w, c, 26, daisy(['#ff9ab8', '#ffffff', '#c98be0'], 6, c));
    },
    // The old stones of the Western Wall, with candles on the ground. Kept quiet, for a day of mourning
    tishabav(t, c, n, w, big) {
      ridge(n[0], 500, 10, 200, .5); const a = paintIn('#cdb991', c), rows = 7, rh = big ? 40 : 34, top = 606 - rows * rh; box(shade(a, .45), 0, top, kit.W, rows * rh + 20); for (let r = 0; r < rows; r++) { const bw = (big ? 118 : 86) * (1 - r * .03); for (let i = -1; i * bw < kit.W + bw; i++) box(mix(a, R[(i + 2) * 7 + r * 31] > .5 ? '#a8946c' : '#e2d2ae', R[(i + 3) * 5 + r * 17] * .4), i * bw + (r % 2 ? bw / 2 : 0) + 2, top + (rows - 1 - r) * rh + 2, bw - 4, rh - 4); }
      // Plants that grow between the stones, and folded notes
      for (let i = 0; i < (big ? 9 : 3); i++) { const X = (i + R[i + 7]) / (big ? 9 : 3) * kit.W, Y = top + rh * (1 + i % 3); line(paintIn('#6f7f4a', c), 3); cx.beginPath(); for (let j = -3; j < 4; j++) { cx.moveTo(X, Y); cx.quadraticCurveTo(X + j * 6, Y + 2, X + j * 9 + sway(t, i) * (1 + w * 7), Y + 20 - Math.abs(j) * 3); } cx.stroke(); } for (let i = 0; i < (big ? 26 : 9); i++) box(paintIn('#f7f2e4', c), R[i + 250] * kit.W, top + rh * (4 + i % 3) - 2, 9, 4);
      front(n, big); for (let i = 0; i < (big ? 16 : 6); i++) { const X = (i + .5 + (R[i + 3] - .5) * .5) / (big ? 16 : 6) * kit.W; candle(X, ground(X, big) + 12 + i % 2 * 12, 12 + R[i] * 8, 7, '#ece4d2', t, w * .4, c, i); } flock(big ? 3 : 1, t * .5, w, c, 20, '#8f8678', 270, 50);
    },
    // Apples, a pomegranate and dripping honey for a sweet year
    roshhashanah(t, c, n, w, big) {
      hillside(n, big); grove(big ? 11 : 4, big, (x, y, i) => { const h = 116 + R[i] * 34; oak(x, y, h, w, t, snowy(paintIn('#5f9a45', c), .4), paintIn('#6a4a30', c)); cx.fillStyle = paintIn('#d6382f', c); cx.beginPath(); for (let j = 0; j < 7; j++) dot(x + (R[i * 7 + j] - .5) * h * .58, y - h * (.5 + R[i * 7 + j + 90] * .34), 4.6); cx.fill(); }); front(n, big);
      stand(big ? .17 : .5, big, big ? 1.25 : 1.12, () => {
        const red = paintIn('#d6382f', c), honey = paintIn('#f0a51e', c); const apple = (x, y, r) => { cx.fillStyle = red; cx.beginPath(); dot(x - r * .38, y - r, r * .72, r); dot(x + r * .38, y - r, r * .72, r); cx.fill(); stroke(paintIn('#5a3a22', c), 3, [[x, y - r * 1.75], [x + 4, y - r * 2.3]]); cx.fillStyle = paintIn('#5f9a45', c); cx.beginPath(); cx.ellipse(x + 13, y - r * 2.15, 10, 5, -.4, 0, 7); cx.fill(); cx.globalAlpha = .4; blob('#fff', x - r * .55, y - r * 1.35, r * .16, r * .28); cx.globalAlpha = 1; };
        apple(-104, 0, 31); cx.fillStyle = paintIn('#b3263a', c); cx.beginPath(); dot(106, -30, 32, 31); cx.fill(); shape(paintIn('#b3263a', c), [[94, -56], [90, -76], [100, -68], [106, -78], [112, -68], [122, -76], [118, -56]]); for (let i = 0; i < 8; i++) blob(paintIn('#ff7f90', c), 96 + i % 3 * 10, -42 + (i / 3 | 0) * 11, 4);
        // The honey jar, and the dipper above it
        cx.fillStyle = honey; cx.beginPath(); cx.moveTo(-38, -78); cx.bezierCurveTo(-66, -60, -60, 0, -36, 0); cx.lineTo(36, 0); cx.bezierCurveTo(60, 0, 66, -60, 38, -78); cx.fill(); cx.globalAlpha = .35; blob('#fff', -32, -42, 7, 20); cx.globalAlpha = 1; box(paintIn('#ffe0a0', c), -42, -86, 84, 11);
        const y = -168 + Math.sin(t * .7) * 7; at(0, y, 1, () => { const wood = paintIn('#b07a40', c); box(wood, -4, -62, 8, 66); for (let i = 0; i < 5; i++) { const r = [13, 18, 20, 18, 12][i]; blob(i % 2 ? honey : wood, 0, 4 + i * 9, r, 5.5); } }); const end = y + 46; cx.fillStyle = honey; cx.beginPath(); cx.moveTo(-9, end - 4); cx.quadraticCurveTo(-2, end + 14, -2.4 + Math.sin(t * 2) * .8, -82); cx.lineTo(2.4 + Math.sin(t * 2) * .8, -82); cx.quadraticCurveTo(2, end + 14, 9, end - 4); cx.fill(); const q = (t * .6) % 1; blob(honey, 0, end + (-86 - end) * q * q, 5, 7);
      });
      for (let i = 0; i < (big ? 6 : 3); i++) { const X = kit.W * (big ? .17 : .5) + Math.sin(t * (.6 + R[i] * .4) + i * 2) * (big ? 240 : 130), Y = 430 + Math.cos(t * .9 + i * 2.4) * 46; blob('rgba(255,255,255,.7)', X, Y - 6, 7, 4 + Math.sin(t * 30 + i) * 2); blob(paintIn('#f2c230', c), X, Y, 8, 5.5); box('#3a2a18', X - 2, Y - 5, 3, 10); }
    },
    // Open gates with a steady light, and white candles
    yomkippur(t, c, n, w, big) {
      hillside(n, big); const x = kit.W * (big ? .19 : .5), s = big ? 1.05 : 1.04, a = paintIn('#f4efe2', c), g = .75 + .25 * Math.sin(t * .5);
      at(x, 606, s, () => { glow(0, -120, 210, '#fff6d6', .8 * g); cx.fillStyle = a; cx.beginPath(); cx.moveTo(-112, 10); cx.lineTo(-112, -170); cx.arc(0, -170, 112, Math.PI, 0); cx.lineTo(112, 10); cx.fill(); cx.fillStyle = '#fffbe8'; cx.beginPath(); cx.moveTo(-74, 10); cx.lineTo(-74, -166); cx.arc(0, -166, 74, Math.PI, 0); cx.lineTo(74, 10); cx.fill(); beams(0, -150, 9, 210, t, '#ffe7a0', .42, .35, 2.79);
        // The two doors, standing open
        for (const k of [-1, 1]) { shape(paintIn('#b98a4a', c), [[k * 74, 10], [k * 74, -168], [k * 118, -190], [k * 118, 30]]); line(paintIn('#8a6230', c), 3); cx.beginPath(); for (const q of [.25, .5, .75]) { cx.moveTo(k * 74, 10 - 178 * q); cx.lineTo(k * 118, 30 - 220 * q); } cx.stroke(); } star6(0, -252, 17, paintIn('#c9a24a', c), 4); });
      front(n, big); for (const f of big ? [.87, .95, .43, .50] : [.07, .93]) stand(f, big, big ? 1.5 : 1.15, () => candle(0, 0, 58, 8, '#ffffff', t, w * .5, c, f * 9), 16); rising(big ? 26 : 10, t, w, '#fff0b8', 2.6);
    },
    // A sukkah with a leafy roof, and fruit swinging under it
    sukkot(t, c, n, w, big) {
      hillside(n, big); grove(big ? 13 : 5, big, (x, y, i) => oak(x, y, 90 + R[i] * 36, w, t, snowy(paintIn(i % 2 ? '#a89a3c' : '#7d9440', c), .4), paintIn('#5a4028', c))); front(n, big);
      stand(big ? .18 : .5, big, big ? 1.35 : 1.08, () => { const wood = paintIn('#9a6a3a', c); glow(0, -100, 150, '#ffd98a', lit(c) ? .55 : .2);
        box(paintIn('#f6ead0', c), -140, -168, 280, 170); for (let i = 0; i < 7; i++) { cx.globalAlpha = .55; box(paintIn(['#d98b5a', '#7fae8a', '#e6b84a'][i % 3], c), -136 + i * 40, -168, 14, 170); } cx.globalAlpha = 1; for (const k of [-140, 140]) box(wood, k - 5, -182, 10, 190); box(wood, -148, -182, 296, 10);
        // The table inside, with the four kinds on it
        box(paintIn('#8a5434', c), -80, -54, 160, 9); box(paintIn('#8a5434', c), -70, -46, 8, 48); box(paintIn('#8a5434', c), 62, -46, 8, 48); blob(paintIn('#f2d22e', c), 32, -66, 15, 11); blob(paintIn('#f2d22e', c), 47, -67, 4, 3); for (let i = -2; i < 3; i++) stroke(paintIn(i ? '#4f9a48' : '#8fbf4a', c), i ? 4 : 6, [[-24 + i * 3, -56], [-24 + i * 9 + sway(t, i) * 2, i ? -98 - i % 2 * 8 : -128]]);
        for (let i = 0; i < 9; i++) at(-120 + i * 30, -172, 1, () => { line(paintIn('#6b5a3a', c), 1.6); cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(0, 22 + i % 3 * 9); cx.stroke(); const y = 30 + i % 3 * 9; if (i % 3 === 1) { cx.fillStyle = paintIn('#7a3f9c', c); cx.beginPath(); for (let j = 0; j < 6; j++) dot((j < 3 ? j - 1 : j < 5 ? j - 3.5 : 0) * 7, y - 4 + (j < 3 ? 0 : j < 5 ? 7 : 14), 4.6); cx.fill(); } else blob(paintIn(i % 3 ? '#f0a02e' : '#c9333a', c), 0, y, 9); }, sway(t * 1.3, i) * (.09 + w * .4));
        // The roof of branches
        for (let i = 0; i < 34; i++) { cx.fillStyle = paintIn(['#4f8a3e', '#6ba04a', '#3f7436'][i % 3], c); cx.beginPath(); cx.ellipse(-156 + i * 9.5, -188 - R[i] * 11, 24, 6.5, (R[i + 9] - .5) * 1.1 + sway(t, i) * (.03 + w * .15), 0, 7); cx.fill(); } });
    },
    // Torah scrolls that sway as if dancing, with flags
    simchat(t, c, n, w, big) {
      hillside(n, big); banner(t, c, w, big, ['#3f6fd0', '#ffffff', '#ffd24a'], pennant, big ? 25 : 22); front(n, big);
      (big ? [[.87, '#7a2f8c'], [.06, '#b3263a'], [.19, '#2f5fb0'], [.32, '#2f8a5a']] : [[.2, '#7a2f8c'], [.5, '#2f5fb0'], [.8, '#b3263a']]).forEach(([f, col], i) => { const hop = Math.abs(Math.sin(t * 2.2 + i * 1.1)) * 16; stand(f, big, big ? 1.35 : 1, () => at(0, -12 - hop, 1, () => { scroll(104, col, c); star6(0, -56, 18, paintIn('#ffe08a', c), 4); const gold = paintIn('#f0c84a', c); shape(gold, [[-34, -112], [-40, -146], [-20, -130], [0, -154], [20, -130], [40, -146], [34, -112]]); for (const k of [-40, 0, 40]) blob(gold, k, k ? -148 : -156, 5); }, Math.sin(t * 2.2 + i * 1.1) * .16)); });
      confetti(big ? 54 : 18, t, w, ['#ffd24a', '#ffffff', '#7fb0ff', '#ff8fa8'], c);
    },

    /* ================= MUSLIM ================= */
    // The Dome of the Rock, with a path of stars that climbs the sky
    isra(t, c, n, w, big) {
      const x = kit.W * (big ? .13 : .42), s = big ? 160 : 138; for (let i = 0; i < (big ? 70 : 36); i++) { const k = (i / (big ? 70 : 36) + t * .03) % 1, X = x + Math.sin(k * 2.6) * kit.W * (big ? .26 : .42), Y = 470 - k * 230, r = 2 + (1 - k) * 4 * (.6 + R[i] * .6); cx.globalAlpha = Math.min(1, k * 8, (1 - k) * 4) * (.6 + .4 * Math.sin(t * 4 + i)); halo(X + (R[i + 9] - .5) * 34 * (1 - k * .5), Y, r * 3.4, '#ffd76a'); blob(gleam(c), X + (R[i + 9] - .5) * 34 * (1 - k * .5), Y, r); } cx.globalAlpha = 1;
      twinkles(big ? 26 : 9, t, c); ridge(n[0], 510, 12, big ? 230 : 96, .5); const wall = paintIn('#5f86b5', c), stone = paintIn('#e9dcc0', c);
      at(x, 570, s / 100, () => { box(stone, -96, -14, 192, 26); box(wall, -74, -58, 148, 46); shape(stone, [[-80, -58], [80, -58], [74, -66], [-74, -66]]); for (let i = 0; i < 7; i++) { cx.fillStyle = lit(c) ? '#ffe0a0' : shade(wall, .4); cx.beginPath(); cx.moveTo(-64 + i * 20, -16); cx.lineTo(-64 + i * 20, -36); cx.arc(-58 + i * 20, -36, 6, Math.PI, 0); cx.lineTo(-52 + i * 20, -16); cx.fill(); } box(wall, -36, -84, 72, 20); const gold = paintIn('#eebc3c', c); cx.fillStyle = gold; cx.beginPath(); cx.moveTo(-38, -84); cx.bezierCurveTo(-46, -128, -14, -142, 0, -146); cx.bezierCurveTo(14, -142, 46, -128, 38, -84); cx.fill(); cx.globalAlpha = .4 + .2 * Math.sin(t); blob('#fff8d8', -16, -114, 6, 16); cx.globalAlpha = 1; box(gold, -1, -158, 2, 14); crescent(0, -162, 6, gold); });
      hillsideFront(n, big); for (const f of big ? [.83, .89, .39, .46] : [.84, .95]) pine(f * kit.W, ground(f * kit.W, big) + 10, big ? 130 : 96, w, t, snowy(paintIn('#2f4a4a', c), .3));
    },
    // Lanterns and moons swinging over a mosque, as the month of fasting begins
    ramadan(t, c, n, w, big) {
      ridge(snowy(n[0], .4), 496, 14, big ? 230 : 96, .5); mosque(kit.W * (big ? .21 : .52), 580, big ? 150 : 104, paintIn('#c9b6e6', c), paintIn('#5fb8a8', c), c); ridge(snowy(n[1], .4), 576, 12, big ? 260 : 110, 2.1);
      banner(t, c, w, big, ['#ffe08a', '#ffffff'], moons, big ? 26 : 20); front(n, big);
      (big ? [[.87, '#c2453f', 1.5], [.99, '#3f8fb0', 1.15], [.37, '#8a4fb0', 1.35], [.48, '#3f9a6a', 1.1]] : [[.16, '#c2453f', 1.05], [.86, '#3f8fb0', 1.15]]).forEach(([f, col, s], i) => stand(f, big, s, () => { const pole = paintIn('#5a4a6b', c); line(pole, 6); cx.beginPath(); cx.moveTo(-34, 0); cx.lineTo(-34, -142); cx.quadraticCurveTo(-34, -164, -8, -164); cx.lineTo(0, -160); cx.stroke(); at(0, -160, 1, () => fanous(84, col, t, c, i), sway(t, i) * (.06 + w * .3)); }));
    },
    // A still night, with light coming down over an open book
    qadr(t, c, n, w, big) {
      const x = kit.W * (big ? .19 : .5); beams(x, 130, 9, 520, t, '#fff0b8', .2, .95, 2.19); twinkles(big ? 30 : 11, t, c, 240, 200); ridge(n[0], 498, 12, big ? 230 : 96, .5); for (const f of big ? [.89, .45] : [.12, .9]) mosque(f * kit.W, 560, big ? 82 : 54, paintIn('#6f80b8', c), paintIn('#a8b6e0', c), c); ridge(snowy(n[1], .4), 556, 14, big ? 260 : 110, 2.1); front(n, big);
      stand(big ? .19 : .5, big, big ? 1.55 : 1.2, () => { glow(0, -84, 130, '#ffeeb0', .7); const wood = paintIn('#8a5a2e', c); stroke(wood, 9, [[-46, 0], [40, -62]]); stroke(wood, 9, [[46, 0], [-40, -62]]); for (const k of [-1, 1]) { cx.fillStyle = paintIn('#1f6b4a', c); cx.beginPath(); cx.moveTo(0, -56); cx.quadraticCurveTo(k * 36, -84, k * 74, -76); cx.lineTo(k * 74, -84); cx.lineTo(0, -66); cx.fill(); cx.fillStyle = '#fffaea'; cx.beginPath(); cx.moveTo(0, -62); cx.quadraticCurveTo(k * 34, -92, k * 70, -82); cx.lineTo(k * 62, -116); cx.quadraticCurveTo(k * 32, -120, 0, -96); cx.fill(); cx.globalAlpha = .55; line('#8a7a5a', 2); cx.beginPath(); for (let i = 0; i < 4; i++) { cx.moveTo(k * 10, -74 - i * 7); cx.quadraticCurveTo(k * 32, -93 - i * 7, k * 58, -90 - i * 7); } cx.stroke(); cx.globalAlpha = 1; } });
      // Lights that float down
      for (let i = 0; i < (big ? 40 : 18); i++) { const k = (t * (.03 + R[i] * .03) + R[i + 17]) % 1, X = R[i + 440] * kit.W + Math.sin(t * .5 + i) * 14, Y = 250 + k * 350; cx.globalAlpha = Math.sin(k * 3.14); halo(X, Y, 11, '#ffeeb0'); blob('#fffbe6', X, Y, 2.4); } cx.globalAlpha = 1;
    },
    // Mount Arafat with its white pillar, and the pilgrims' tents
    arafah(t, c, n, w, big) {
      ridge(snowy(n[0], .3), 506, 18, big ? 260 : 120, .6); const x = kit.W * (big ? .19 : .52), r = big ? 320 : 215, top = big ? 392 : 404; glow(x, top - 20, big ? 230 : 150, '#fff0c0', .55); beams(x, top - 10, 12, big ? 230 : 160, t, '#fff0c0', .2, 3.3, 6.12);
      cx.fillStyle = snowy(n[1], .3); cx.beginPath(); cx.moveTo(x - r, 620); for (let i = 1; i < 16; i++) { const k = i / 16; cx.lineTo(x - r + k * 2 * r, 620 - Math.sin(k * 3.1416) * (620 - top) + (R[i + 30] - .5) * 16); } cx.lineTo(x + r, 620); cx.fill(); cx.fillStyle = shade(n[1], .16); cx.beginPath(); for (let i = 0; i < 26; i++) { const k = R[i + 8], X = (R[i + 50] - .5) * 2 * r * .8; dot(x + X, 612 - k * (1 - Math.abs(X) / r) * (600 - top), 11, 6); } cx.fill(); box(paintIn('#ffffff', c), x - (big ? 7 : 5), top - (big ? 58 : 44), big ? 14 : 10, big ? 66 : 52);
      // Rows of tents whose cloth moves in the wind
      for (let r2 = 0; r2 < 3; r2++) { const k = (big ? 15 : 6) - r2, W = kit.W / k, y = 578 + r2 * 24; for (let i = -1; i <= k; i++) { const X = (i + .5 + (r2 % 2) * .5) * W, h = (26 + r2 * 9) * (big ? 1.3 : 1), b = sway(t, i + r2) * (1 + w * 7); shape(paintIn('#fffdf6', c), [[X - W * .47, y + 14], [X + b, y - h], [X + W * .47, y + 14]]); shape(paintIn('#ddd3bd', c), [[X + b, y - h], [X + W * .47, y + 14], [X + W * .16, y + 14]]); shape(lit(c) ? '#ffd98a' : paintIn('#a89472', c), [[X - W * .13, y + 14], [X - W * .02 + b * .4, y - h * .34], [X + W * .09, y + 14]]); } } flock(big ? 7 : 3, t, w, c, 20, '#ffffff', 280, 80);
    },
    // Sheep on a green hill, a mosque and lanterns
    adha(t, c, n, w, big) {
      ridge(snowy(n[0], .5), 494, 16, big ? 230 : 96, .5); mosque(kit.W * (big ? .23 : .6), 566, big ? 140 : 96, paintIn('#f0e6cf', c), paintIn('#2f9a78', c), c); ridge(snowy(n[1], .5), 560, 16, big ? 260 : 110, 2.1); banner(t, c, w, big, ['#f2c14e', '#e8735a', '#5fc0a8'], lantern, big ? 22 : 19); front(n, big);
      (big ? [.83, .93, .05, .15, .29, .41, .50] : [.16, .5, .82]).forEach((f, i) => stand(f + Math.sin(t * .09 + i * 2) * .025, big, 1, () => { if (i % 2) cx.scale(-1, 1); sheep(big ? 82 + R[i] * 26 : 72 + R[i] * 20, t, i, c); }, 14 + i % 3 * 8)); flowers(big ? 40 : 12, big, t, w, c, 14, daisy(['#ffffff', '#ffe08a'], 3.6, c));
    },
    // A new year: a thin moon rising over dunes and palms, with camels on their way
    islamicny(t, c, n, w, big) {
      const k = (Math.sin(t * .1) + 1) / 2, x = kit.W * (big ? .25 : .66), y = (big ? 440 : 372) - k * 54, r = big ? 62 : 44; glow(x, y, r * 2.6, '#fff0c0', .6); at(x, y, 1, () => crescent(0, 0, r, gleam(c)), -.5); star5(x + r * .5, y - r * .05, r * .3, gleam(c)); twinkles(big ? 24 : 9, t, c, 240, 170);
      ridge(snowy(n[0], .3), 506, 22, big ? 260 : 120, .6); ridge(snowy(n[1], .3), 556, 20, big ? 290 : 135, 2.3); const s = big ? 86 : 56, z = kit.W + s * 7, lead = (t * (big ? 11 : 8) + kit.W * .8) % z - s; for (let i = 0; i < 5; i++) { const X = lead - i * s * 1.3; at(X, ry(X, 592, 16, big ? 300 : 140, 1.1) + 4, 1, () => camel(s, t, i, paintIn('#5f4632', c), paintIn(['#c2453f', '#3f8fb0', '#e0a63a'][i % 3], c))); } ridge(snowy(n[2], .3), 592, 16, big ? 300 : 140, 1.1);
      for (const [f, h] of big ? [[.57, 170], [.83, 140], [.88, 180], [.43, 190], [.49, 150]] : [[.08, 150], [.17, 116], [.95, 130]]) palm(f * kit.W, 628, h, w, t, shade(n[3], .15));
    },
    // Small lamps drifting on still, dark water. Kept quiet, for a day of fasting and remembrance
    ashura(t, c, n, w, big) {
      ridge(snowy(n[0], .3), 492, 16, big ? 230 : 96, .5); for (const f of big ? [.87, .23] : [.24]) mosque(f * kit.W, 528, big ? 86 : 58, shade(n[0], .3), shade(n[0], .45), c); const A = 1.5 + w * w * 14; ridge(n[1], 530, A, big ? 170 : 90, .4, -(t * .25 + kit.air)); shine(548, big ? 8 : 3, t * .5, .14); ridge(n[2], 590, A, big ? 190 : 100, 2, -(t * .3 + kit.air)); 
      for (let i = 0; i < (big ? 20 : 9); i++) { const z = kit.W + 100, d = R[i + 15], X = (i / (big ? 20 : 9) * z + t * (3 + d * 3) + kit.air * 20) % z - 50, Y = 536 + d * 92 + Math.sin(t * .8 + i) * 2, s = .55 + d * .75; halo(X, Y - 12 * s, 40 * s, '#ffc46b'); cx.globalAlpha = .28 + .1 * Math.sin(t * 3 + i); blob('#ffcf80', X, Y + 20 * s, 7 * s, 22 * s); cx.globalAlpha = 1; shape(paintIn('#6a4a30', c), [[X - 20 * s, Y], [X + 20 * s, Y], [X + 13 * s, Y + 9 * s], [X - 13 * s, Y + 9 * s]]); shape('#ffe3a8', [[X - 12 * s, Y], [X - 10 * s, Y - 24 * s], [X + 10 * s, Y - 24 * s], [X + 12 * s, Y]]); flame(X, Y - 3 * s, 16 * s, t, 0, i); }
    },
    // A green dome, strings of lights and falling rose petals
    mawlid(t, c, n, w, big) {
      ridge(snowy(n[0], .5), 494, 14, big ? 230 : 96, .5); const x = kit.W * (big ? .19 : .5), s = big ? 155 : 138; mosque(x, 584, s, paintIn('#f6efdc', c), paintIn('#2f9a58', c), c);
      // Lights from tower to tower, and along the edges, that run one after another
      const bulb = (X, Y, i) => { const on = (Math.floor(t * 3) + i) % 4 > 0, col = ['#ffe08a', '#7fe0a0', '#ffffff'][i % 3]; cx.globalAlpha = on ? 1 : .35; if (on && lit(c)) halo(X, Y + 4, 13, col); blob(col, X, Y + 4, big ? 4.4 : 3.4); cx.globalAlpha = 1; }; for (const k of [-1, 1]) { strung(x, 584 - s * 1.22, x + k * s * .85, 584 - s * 1.4, 26, 10, bulb, c); const end = k < 0 ? -10 : kit.W + 10; strung(x + k * s * .85, 584 - s * 1.4, end, 500, big ? 50 : 24, big ? 24 : 7, bulb, c); } for (let i = 0; i < 14; i++) bulb(x + (i / 13 - .5) * s * 1.1, 584 - s * .56, i);
      ridge(snowy(n[1], .5), 582, 10, big ? 260 : 110, 2.1); front(n, big); flowers(big ? 54 : 18, big, t, w, c, 24, (X, Y, i) => { const col = ['#e8485a', '#ff9ab0', '#ffffff'][i % 3]; blob(paintIn(col, c), X, Y, 8); blob(paintIn(shade(col, .2), c), X + 1, Y, 4.4); blob(paintIn(col, c), X + 1, Y - .6, 2.4); }); if (!c.snow) falling(t, big ? 34 : 12, w, ['#e8485a', '#ff9ab0', '#ffc6d2'].map(k => paintIn(k, c)), () => cx.ellipse(0, 0, 6.5, 4, 0, 0, 7));
    },

    /* ================= PAGAN ================= */
    // Snowdrops opening through the last snow, and candles for the returning light
    imbolc(t, c, n, w, big) {
      ridge(paintIn(n[0], c), 486, 20, big ? 230 : 96, .5); grove(big ? 11 : 4, big, (x, y, i) => { const h = 110 + R[i] * 34, b = sway(t, i) * (2 + w * 10); line(paintIn('#6b5a50', c), h * .06); cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x, y - h * .4, x + b * .6, y - h * .6); cx.stroke(); cx.lineWidth = h * .025; cx.beginPath(); for (const [q, a, e] of [[.3, -.28, .26], [.36, .28, .24], [.46, -.2, .32], [.5, .2, .32], [.56, 0, .36]]) { cx.moveTo(x + b * q, y - h * q); cx.quadraticCurveTo(x + b * q + a * h * .5, y - h * (q + e * .4), x + b + a * h, y - h * (q + e)); } cx.stroke(); }); ridge(paintIn(n[1], c), 546, 18, big ? 260 : 110, 2.1); ridge(paintIn(n[2], c), 600, 14, big ? 250 : 104, 3.4);
      cx.fillStyle = paintIn('#7fa877', c); for (let i = 0; i < (big ? 12 : 4); i++) { const X = (i + R[i + 6]) / (big ? 12 : 4) * kit.W; cx.beginPath(); dot(X, ground(X, big) + 24, 44 + R[i] * 30, 9); cx.fill(); }
      (big ? [[.89, 54], [.93, 76], [.97, 46], [.25, 62], [.29, 84], [.33, 52]] : [[.4, 56], [.5, 80], [.6, 48]]).forEach(([f, h], i) => stand(f, big, big ? 1.3 : 1.1, () => candle(0, 0, h, 9, ['#fffaf0', '#f3d9a0', '#ffffff'][i % 3], t, w * .6, c, i), 14));
      for (let i = 0; i < (big ? 40 : 13); i++) { const X = (i + .2 + R[i + 33] * .6) / (big ? 40 : 13) * kit.W, y = ground(X, big) + 20 + i % 3 * 7, h = 34 + R[i] * 18, b = sway(t, i) * (2 + w * 9) + 7, open = .5 + .5 * Math.sin(t * .6 + i); line(paintIn('#4f8a52', c), 3.4); cx.beginPath(); cx.moveTo(X, y); cx.quadraticCurveTo(X - 2, y - h, X + b, y - h); cx.quadraticCurveTo(X + b + 6, y - h, X + b + 6, y - h + 7); cx.stroke(); cx.fillStyle = paintIn('#ffffff', c); cx.beginPath(); for (const k of [-1, 0, 1]) cx.ellipse(X + b + 6 + k * (2 + open * 3.4), y - h + 15, 3.8, 9, -k * (.15 + open * .4), 0, 7); cx.fill(); blob(paintIn('#6fb35a', c), X + b + 6, y - h + 7, 3.4, 3); cx.fillStyle = paintIn('#5f9a5a', c); cx.beginPath(); cx.ellipse(X - 5, y - 9, 3, 13, -.3, 0, 7); cx.ellipse(X + 5, y - 9, 3, 13, .3, 0, 7); cx.fill(); }
    },
    // The first day of spring: hares, butterflies, a nest and crocuses
    ostara(t, c, n, w, big) {
      const x = kit.W * (big ? .21 : .6); beams(x, 486, 13, big ? 420 : 250, t, '#fff0a8', .22, 3.2, 6.22); hillside(n, big); grove(big ? 10 : 4, big, (X, y, i) => oak(X, y, 100 + R[i] * 30, w, t, snowy(paintIn(['#bfe07a', '#fbd0df', '#a8d468'][i % 3], c), .4), paintIn('#6a4f3a', c))); tulips(big ? 70 : 22, 604, 14, big ? 250 : 104, 3.4, ['#a97be0', '#ffd24a', '#ffffff', '#c9a5f0'], w, t, c); front(n, big);
      stand(big ? .13 : .46, big, big ? 1.5 : 1.15, () => { const tw = paintIn('#8a6238', c); [['#9ad7ff', -24], ['#ffe08a', 0], ['#ffb0c8', 24]].forEach(([col, X], i) => at(X, -14, 1, () => { cx.fillStyle = paintIn(col, c); cx.beginPath(); cx.ellipse(0, -14, 14, 19, 0, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.55)'; cx.beginPath(); for (let j = 0; j < 4; j++) dot(-7 + j * 5, -20 + j % 2 * 11, 2.2); cx.fill(); }, Math.sin(t * 5 + i) * .1 * Math.max(0, Math.sin(t * .7 + i * 2)))); cx.fillStyle = tw; cx.beginPath(); cx.moveTo(-54, -24); cx.quadraticCurveTo(0, -4, 54, -24); cx.quadraticCurveTo(44, 8, 0, 8); cx.quadraticCurveTo(-44, 8, -54, -24); cx.fill(); line(shade(tw, .3), 2.4); cx.beginPath(); for (let i = 0; i < 8; i++) { cx.moveTo(-48 + i * 11, -18 + i % 2 * 6); cx.lineTo(-30 + i * 9, 2 - i % 3 * 5); } cx.stroke(); }, 18);
      for (const [f, p] of big ? [[.87, 0], [.33, 2], [.45, 4]] : [[.14, 0], [.82, 2.5]]) bunny(f * kit.W, ground(f * kit.W, big) + 14, big ? 50 : 40, t, p, c, '#b98a5e'); if (w < .6 && !c.rain && !c.snow) for (let i = 0; i < (big ? 10 : 5); i++) butterfly(R[i + 81] * kit.W + Math.sin(t * .5 + i * 2) * 54, 440 + R[i + 85] * 110 + Math.sin(t * 1.3 + i) * 22, big ? 17 : 14, t, i, ['#ffb03b', '#7fb8ff', '#ff8fb8', '#ffffff'][i % 4], c);
    },
    // A maypole whose ribbons wind round it, and bonfires on the hill
    beltane(t, c, n, w, big) {
      hillside(n, big); for (const f of big ? [.87, .47] : [.14, .9]) bonfire(f * kit.W, ry(f * kit.W, 544, 20, big ? 260 : 110, 2.1) + 8, big ? 52 : 38, t, w, c); grove(big ? 9 : 3, big, (x, y, i) => oak(x, y, 92 + R[i] * 26, w, t, snowy(paintIn(i % 2 ? '#ffffff' : '#8fc76a', c), .4), paintIn('#5f4632', c))); front(n, big);
      stand(big ? .18 : .5, big, big ? 1.15 : 1.08, () => { const H = 226, cols = ['#e8485a', '#ffd24a', '#4f9be0', '#ffffff', '#8fd06a', '#c98be0'], spin = t * .55;
        const ribbon = i => { const a = spin + i / 12 * 6.283, X = Math.cos(a) * 124, Y = Math.sin(a) * 15; line(paintIn(cols[i % 6], c), 4.5); cx.beginPath(); cx.moveTo(0, -H); cx.quadraticCurveTo(X * .62 + Math.sin(t * 2 + i) * 5, -H * .62, X, -22 + Y); cx.stroke(); blob(paintIn(cols[i % 6], c), X, -18 + Y, 7); }, behind = i => Math.sin(spin + i / 12 * 6.283) < 0;
        for (let i = 0; i < 12; i++) if (behind(i)) ribbon(i); box(paintIn('#d9b98a', c), -6, -H, 12, H + 8); for (let i = 0; i < 9; i++) stroke(paintIn(cols[i % 6], c), 5, [[-6, -H + 20 + i * 12], [6, -H + 12 + i * 12]]); for (let i = 0; i < 12; i++) if (!behind(i)) ribbon(i);
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + spin; blob(paintIn(i % 2 ? '#ff8fb0' : '#5fae4e', c), Math.cos(a) * 30, -H + Math.sin(a) * 8, 9); } }, 18);
      flowers(big ? 56 : 18, big, t, w, c, 22, daisy(['#ff8fb0', '#ffffff', '#ffd24a'], 5.4, c));
    },
    // The longest day: a great sun wheel behind a ring of stones, and sunflowers
    litha(t, c, n, w, big) {
      const x = kit.W * (big ? .19 : .52), y = big ? 440 : 456, r = big ? 96 : 66; glow(x, y, r * 3, '#ffe27a', .75); at(x, y, 1, () => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, L = r * (i % 2 ? 1.5 : 1.9) + Math.sin(t * 2 + i) * 5; shape(i % 2 ? '#ffb733' : '#ffd24a', [[Math.cos(a - .11) * r * 1.12, Math.sin(a - .11) * r * 1.12], [Math.cos(a) * L, Math.sin(a) * L], [Math.cos(a + .11) * r * 1.12, Math.sin(a + .11) * r * 1.12]]); } blob('#ffe88a', 0, 0, r); line('#f2a92e', r * .07); cx.beginPath(); cx.arc(0, 0, r * .7, 0, 7); for (let i = 0; i < 4; i++) { const a = i / 4 * 3.1416; cx.moveTo(Math.cos(a) * r * .7, Math.sin(a) * r * .7); cx.lineTo(-Math.cos(a) * r * .7, -Math.sin(a) * r * .7); } cx.stroke(); }, t * .12);
      hillside(n, big); const grey = paintIn('#8f9490', c), s = big ? 1.5 : 1; at(x, 584, s, () => { for (const [X, h] of [[-132, 84], [-84, 96], [-34, 104], [34, 104], [84, 96], [132, 84]]) stone(X, 0, 12, h, shade(grey, Math.abs(X) / 600), 0); for (const [X, h] of [[-108, 92], [0, 106], [108, 92]]) box(shade(grey, .12), X - 42, -h - 10, 84, 15); }); front(n, big);
      for (let i = 0; i < (big ? 15 : 6); i++) { const X = (i + .25 + R[i + 2] * .5) / (big ? 15 : 6) * kit.W, Y = ground(X, big) + 26, h = (big ? 92 : 72) + R[i] * 28, b = sway(t, i) * (2 + w * 13); line(paintIn('#4f8a3a', c), 5); cx.beginPath(); cx.moveTo(X, Y); cx.quadraticCurveTo(X, Y - h * .6, X + b, Y - h); cx.stroke(); cx.fillStyle = paintIn('#5f9a45', c); cx.beginPath(); cx.ellipse(X - 11, Y - h * .42, 13, 6, .5, 0, 7); cx.ellipse(X + 11, Y - h * .55, 13, 6, -.5, 0, 7); cx.fill(); cx.fillStyle = paintIn('#ffc62e', c); cx.beginPath(); for (let j = 0; j < 12; j++) { const a = j / 12 * 6.283; cx.ellipse(X + b + Math.cos(a) * 16, Y - h + Math.sin(a) * 16, 9, 4.6, a, 0, 7); } cx.fill(); blob(paintIn('#6b4020', c), X + b, Y - h, 11); }
    },
    // The first harvest: waves through the wheat, sheaves and fresh bread
    lughnasadh(t, c, n, w, big) {
      const L = big ? 260 : 120; ridge(snowy(n[0], .4), 492, 14, big ? 260 : 110, .5); grove(big ? 8 : 3, big, (x, y, i) => oak(x, y - 24, 74 + R[i] * 24, w, t, snowy(paintIn('#6f8f45', c), .4), paintIn('#5a4028', c)));
      // Ears of wheat in three rows. A slow wave runs through each.
      for (let r = 0; r < 3; r++) { const y0 = 548 + r * 30, step = big ? 21 : 14, col = [n[1], mix(n[1], n[2], .5), n[2]][r]; line(snowy(col, .4), 3); cx.beginPath(); const tips = []; for (let x = -12, i = r * 50; x < kit.W + 12; x += step, i++) { const y = ry(x, y0, 9, L, r * 1.4) + 6, h = 42 + r * 8 + R[i % 900] * 12, b = (Math.sin(t * 1.3 + kit.air * 5 - x * .016 + r) * (.14 + w * .2) + w * .6) * h; cx.moveTo(x, y); cx.quadraticCurveTo(x + b * .25, y - h * .6, x + b, y - h); tips.push([x + b, y - h, b / h]); } cx.stroke(); cx.fillStyle = snowy(paintIn('#f6cf6a', c), .4); cx.beginPath(); for (const [x, y, a] of tips) cx.ellipse(x, y - 5, 3.8, 11, a, 0, 7); cx.fill(); ridge(snowy(col, .4), y0, 9, L, r * 1.4); } front(n, big);
      for (const f of big ? [.89, .03, .37, .48] : [.16, .86]) stand(f, big, big ? 1.35 : 1.15, () => { const a = paintIn('#e2b350', c); for (let i = -6; i <= 6; i++) { const b = i * 6.5 + sway(t, i) * (1 + w * 4); line(i % 2 ? a : shade(a, .14), 5); cx.beginPath(); cx.moveTo(i * 4.5, 2); cx.quadraticCurveTo(i * 1.5, -40, b, -92); cx.stroke(); cx.fillStyle = paintIn('#f6cf6a', c); cx.beginPath(); cx.ellipse(b, -98, 4.6, 13, i * .07, 0, 7); cx.fill(); } box(paintIn('#b5502e', c), -14, -50, 28, 9); }, 16);
      stand(big ? .20 : .51, big, big ? 1.55 : 1.25, () => { const crust = paintIn('#c27f38', c); box(paintIn('#8a5a34', c), -66, -8, 132, 12); cx.fillStyle = crust; cx.beginPath(); cx.ellipse(0, -28, 50, 24, 0, 0, 7); cx.fill(); line(paintIn('#f0c98a', c), 5); cx.beginPath(); for (const k of [-24, 0, 24]) { cx.moveTo(k - 7, -46 + Math.abs(k) * .18); cx.quadraticCurveTo(k + 7, -36, k + 2, -20); } cx.stroke(); cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.lineWidth = 3.4; for (const k of [-18, 4, 24]) { cx.beginPath(); for (let j = 0; j < 6; j++) cx.lineTo(k + Math.sin(t * 1.6 + j * .9 + k) * 5, -58 - j * 9); cx.stroke(); } }, 20);
    },
    // The fall equinox: an orchard, falling apples and full baskets
    mabon(t, c, n, w, big) {
      hillside(n, big); const f = ['#c8502a', '#e0982f', '#a83a28']; grove(big ? 12 : 4, big, (x, y, i) => oak(x, y, 94 + R[i] * 30, w, t, snowy(paintIn(f[i % 3], c), .4), paintIn('#4f3424', c))); front(n, big);
      (big ? [.95, .37] : [.3]).forEach((q, j) => { const x = q * kit.W, y = ground(x, big) + 10, h = big ? 260 : 212; oak(x, y, h, w, t, snowy(paintIn('#8a9a3a', c), .4), paintIn('#5f3f28', c)); for (let i = 0; i < 12; i++) { const X = x + (R[i + j * 20 + 5] - .5) * h * .66, Y = y - h * (.46 + R[i + j * 20 + 35] * .4), k = (t * .12 + R[i + 7]) % 1, drop = i % 3 || k < .55 ? 0 : Math.min(1, (k - .55) * 5) ** 2, land = y + 4 - Y; cx.globalAlpha = drop >= 1 ? Math.max(0, 1 - (k - .75) * 5) : i % 3 || k > .12 ? 1 : k * 8; blob(paintIn(i % 4 ? '#d6322f' : '#e8a02e', c), X, Y + drop * land, big ? 9 : 7.5); } cx.globalAlpha = 1; });
      (big ? [.11, .23, .48] : [.72]).forEach((q, i) => stand(q, big, 1, () => basket((big ? 92 : 82) - i * 8, [['#d6322f', '#e8a02e', '#7a3f8c'], ['#8fb04a', '#d6322f', '#f0c84a'], ['#7a3f8c', '#e8a02e']][i], c), 20)); if (!c.snow) falling(t, big ? 34 : 12, w, f.map(k => paintIn(k, c)), () => cx.ellipse(0, 0, 8, 4.6, 0, 0, 7));
    },
    // A fire between standing stones, and small lights rising for those who came before
    samhain(t, c, n, w, big) {
      hillside(n, big); const grey = paintIn('#6a6572', c); for (const [f, h, l] of big ? [[.89, 120, -6], [.97, 150, 4], [.05, 130, 0], [.31, 138, -4], [.39, 156, 6], [.47, 118, 0]] : [[.1, 104, -5], [.25, 126, 4], [.78, 130, -3], [.92, 104, 5]]) { const x = f * kit.W; stone(x, ry(x, 580, 14, big ? 250 : 104, 3) + 4, big ? 23 : 17, h, shade(grey, R[h % 50] * .25), l); }
      front(n, big); stand(big ? .18 : .52, big, 1, () => bonfire(0, 0, big ? 132 : 92, t, w, c), 14);
      // Mist that creeps along the ground
      for (let i = 0; i < (big ? 7 : 3); i++) { const z = kit.W + 360; cx.globalAlpha = .13; blob('#e6dcf0', (R[i + 60] * z + t * (7 + R[i] * 6)) % z - 180, 578 + i % 3 * 16, 130, 16); } cx.globalAlpha = 1;
      for (const f of big ? [.93, .09, .29, .43] : [.24, .84]) stand(f, big, big ? 1.1 : .95, () => { const a = paintIn('#d9cfa8', c); cx.fillStyle = a; cx.beginPath(); cx.ellipse(0, -19, 21, 22, 0, 0, 7); cx.fill(); stroke(paintIn('#7f8a4a', c), 5, [[0, -40], [4, -49]]); cx.fillStyle = '#ffb347'; cx.globalAlpha = .8 + .2 * Math.sin(t * 7 + f * 30); cx.beginPath(); dot(-7, -23, 4, 5); dot(7, -23, 4, 5); cx.fill(); cx.fillRect(-9, -13, 18, 4); cx.globalAlpha = 1; }, 20); rising(big ? 34 : 14, t, w, '#a8d8ff', 2.8);
    },
    // The longest night: a great log fire, evergreens with candles, and the sun coming back
    yule(t, c, n, w, big) {
      const x = kit.W * (big ? .19 : .5), k = (Math.sin(t * .12) + 1) / 2; glow(x, 500 - k * 20, big ? 260 : 170, '#ffd27a', .35 + k * .35); blob('#ffdf8a', x, 506 - k * 40, big ? 62 : 44); beams(x, 506 - k * 40, 11, big ? 340 : 210, t, '#ffe0a0', .12 + k * .14, 3.25, 6.17); ridge(paintIn(n[0], c), 490, 18, big ? 230 : 96, .5); ridge(paintIn(n[1], c), 546, 16, big ? 260 : 110, 2.1);
      // Each tree carries candles that lean with it in the wind
      (big ? [[.87, 190], [.97, 140], [.37, 170], [.47, 210]] : [[.13, 170], [.88, 184]]).forEach(([f, h], i) => { const X = f * kit.W, Y = ground(X, big) + 8, b = kit.pineLean(X, h, w, t); pine(X, Y, h, w, t, snowy(paintIn('#1f5f46', c), .25)); for (let j = 0; j < 9; j++) { const q = .16 + (j % 5) * .15, px = X + (j % 2 ? 1 : -1) * h * .2 * (1 - q) * (j > 4 ? .3 : 1) + b * q * q, py = Y - h * q; halo(px, py - 8, 13, '#ffd27a'); box('#fff6e0', px - 2, py - 7, 4, 8); flame(px, py - 7, 9, t, w * .5, j + i); } }); ridge(paintIn(n[2], c), 602, 12, big ? 250 : 104, 3.4);
      stand(big ? .18 : .51, big, big ? 1.5 : 1.12, () => { glow(0, -50, 150, '#ff9a3d', .6); for (let i = 0; i < 7; i++) flame(-54 + i * 18, -38, 62 + (i % 2 ? 24 : 0) - Math.abs(i - 3) * 7 + Math.sin(t * 7 + i * 2) * 6, t, w, i); const bark = paintIn('#6b4630', c); cx.fillStyle = bark; cx.beginPath(); cx.rect(-92, -46, 184, 44); cx.ellipse(-92, -24, 12, 22, 0, 0, 7); cx.fill(); cx.fillStyle = paintIn('#d9a86a', c); cx.beginPath(); cx.ellipse(92, -24, 13, 22, 0, 0, 7); cx.fill(); line(paintIn('#a8743a', c), 2.4); cx.beginPath(); cx.ellipse(92, -24, 7, 13, 0, 0, 7); cx.stroke(); line(shade(bark, .35), 3); cx.beginPath(); for (const q of [-34, -22, -12]) { cx.moveTo(-80, q); cx.lineTo(-10 + q, q + 2); cx.moveTo(14, q - 2); cx.lineTo(74, q); } cx.stroke();
        // Holly on the log
        leaves(paintIn('#2f7a48', c), 0, -46, 21, 18, 8, [-.35, .35, 2.8, 3.5]); for (const [a, b] of [[-6, -44], [6, -43], [0, -51]]) blob(paintIn('#d6323a', c), a, b, 6); for (let i = 0; i < 10; i++) { const q = (t * (.35 + R[i] * .3) + R[i + 9]) % 1; cx.globalAlpha = 1 - q; blob('#ffd27a', (R[i + 3] - .5) * 120 + Math.sin(t * 2 + i) * 12, -90 - q * 120, 2.4); } cx.globalAlpha = 1; }, 22);
    },
  };
  /* The middle and near hills only, for scenes that draw their own far hill */
  function hillsideFront(n, big) { ridge(snowy(n[1], .5), 572, 10, big ? 260 : 110, 2.1); front(n, big); }
}
