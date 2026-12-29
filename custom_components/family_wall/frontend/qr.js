/* ================= QR CODES =================
   Turns a short web address (up to 106 characters) into a QR code drawn as SVG.
   Made here on the wall, so the address is never sent to an outside service. */

/* For each size: [error-check bytes per block, blocks, total bytes, where the small square goes] */
const SIZE = [[10, 1, 26, 0], [16, 1, 44, 18], [26, 1, 70, 22], [18, 2, 100, 26], [24, 2, 134, 30], [16, 4, 172, 34]];

/* Error-check bytes let a phone read the code even when part of it is hidden */
const times = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) r = (r << 1) ^ ((r >> 7) * 285) ^ ((b >> i & 1) * a); return r; };
const checks = (data, n) => {
  let g = [...Array(n - 1).fill(0), 1], root = 1;
  for (let i = 0; i < n; i++, root = times(root, 2)) for (let j = 0; j < n; j++) g[j] = times(g[j], root) ^ (g[j + 1] || 0);
  const r = Array(n).fill(0); for (const b of data) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => r[i] ^= times(c, f)); } return r;
};

/* The eight standard patterns that break up large blank areas */
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

/* Returns rows of true and false, or null when the text is too long */
export function qrGrid(text) {
  const bytes = [...new TextEncoder().encode(text)], v = SIZE.findIndex(([e, b, t]) => bytes.length + 2 <= t - e * b); if (v < 0) return null;
  const [ec, blocks, total, spot] = SIZE[v], room = total - ec * blocks, n = 21 + v * 4;
  // The message: "bytes follow", the length, the text, then filler
  let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map(b => b.toString(2).padStart(8, '0')).join('') + '0000';
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0').slice(0, room * 8); const data = bits.match(/.{8}/g).map(b => parseInt(b, 2)); for (let i = 0; data.length < room; i++) data.push(i % 2 ? 17 : 236);
  // Split into blocks, add the error-check bytes, and weave the blocks together
  const parts = [], base = Math.floor(room / blocks), longer = room % blocks; for (let i = 0, at = 0; i < blocks; i++) { const len = base + (i >= blocks - longer ? 1 : 0); parts.push(data.slice(at, at += len)); }
  const tail = parts.map(p => checks(p, ec)), all = []; for (let i = 0; i <= base; i++) for (const p of parts) if (i < p.length) all.push(p[i]); for (let i = 0; i < ec; i++) for (const p of tail) all.push(p[i]);

  const make = m => {
    const g = Array.from({ length: n }, () => Array(n).fill(false)), used = Array.from({ length: n }, () => Array(n).fill(false)), put = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { g[y][x] = !!on; used[y][x] = true; } };
    for (let i = 0; i < n; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); }                           // dotted lines
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); put(cx + dx, cy + dy, d !== 2 && d !== 4); }   // three corner squares
    if (spot) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) put(spot + dx, spot + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    // Two copies of the format: medium error checking and which pattern was used
    let r = m; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const f = (m << 10 | r) ^ 0x5412, bit = i => f >> i & 1;
    for (let i = 0; i < 6; i++) put(8, i, bit(i)); put(8, 7, bit(6)); put(8, 8, bit(7)); put(7, 8, bit(8)); for (let i = 9; i < 15; i++) put(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) put(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) put(8, n - 15 + i, bit(i)); put(8, n - 8, 1);
    // The message winds up and down in columns two wide, from the right
    let i = 0; for (let right = n - 1; right > 0; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = right - j, y = (right + 1 & 2) === 0 ? n - 1 - k : k; if (used[y][x]) continue; const on = i < all.length * 8 && all[i >> 3] >> (7 - (i & 7)) & 1; i++; g[y][x] = !!on !== (MASK[m](x, y) === 0); } }
    return g;
  };
  // Keep the pattern that is easiest to scan: few long runs, few solid squares, and an even mix
  const score = g => { let s = 0, dark = 0; const line = a => { let run = 0, last = null; for (const c of a) { if (c === last) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { run = 1; last = c; } } const t = a.map(Number).join(''); s += 40 * ((t.match(/(?=10111010000)/g) || []).length + (t.match(/(?=00001011101)/g) || []).length); };
    for (let y = 0; y < n; y++) { line(g[y]); line(g.map(r => r[y])); for (let x = 0; x < n; x++) { dark += g[y][x]; if (x && y && g[y][x] === g[y - 1][x] && g[y][x] === g[y][x - 1] && g[y][x] === g[y - 1][x - 1]) s += 3; } } return s + Math.floor(Math.abs(dark / n / n - .5) * 20) * 10; };
  return MASK.map((_, m) => make(m)).map(g => [score(g), g]).sort((a, b) => a[0] - b[0])[0][1];
}

/* The code as a picture, always black on white with a clear border so any phone can read it */
export function qrSvg(text, label = 'QR code') {
  const g = qrGrid(text); if (!g) return ''; const n = g.length + 8;
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${label}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${g.map((r, y) => r.map((c, x) => c ? `M${x + 4} ${y + 4}h1v1h-1z` : '').join('')).join('')}"/></svg>`;
}
