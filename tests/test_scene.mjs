/* Checks that the Christmas tree's lights and star stay on it as it bends in the wind. Run: node tests/test_scene.mjs */
import assert from 'node:assert/strict';

/* A pretend canvas. It draws nothing, but remembers every filled shape: its color, corners and dots */
const shapes = []; let path;
const canvas = () => {
  const cx = {
    beginPath() { path = { pts: [], dots: [] }; }, moveTo(x, y) { path?.pts.push([x, y]); }, lineTo(x, y) { path?.pts.push([x, y]); },
    ellipse(x, y, r) { path?.dots.push([x, y, r]); }, fill() { shapes.push({ color: cx.fillStyle, ...path }); },
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
  };
  for (const k of ['arc', 'stroke', 'fillRect', 'drawImage', 'save', 'restore', 'translate', 'rotate', 'scale', 'rect', 'clip', 'quadraticCurveTo', 'bezierCurveTo']) cx[k] = () => {};
  return { getContext: () => cx };
};
// The few browser features the scene needs
let frame;
globalThis.document = { createElement: canvas, hidden: false };
globalThis.matchMedia = () => ({ matches: false });
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#5f9a78' });
globalThis.requestAnimationFrame = f => { frame = f; return 1; };
globalThis.cancelAnimationFrame = () => {};
const { createScene, COND } = await import('../custom_components/family_wall/frontend/scene.js');

const BULBS = ['#ff5a4f', '#ffd24a', '#5fe08a', '#5ab8ff'], STAR = '#ffd84a';
const mid = (pts, i) => pts.reduce((s, p) => s + p[i], 0) / pts.length;
/* How far a point is outside a shape. 0 means it is inside */
const outside = ([x, y], pts) => {
  let inside = false, near = Infinity;
  pts.forEach(([ax, ay], i) => {
    const [bx, by] = pts[(i + 1) % pts.length], k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    if (ay > y !== by > y && x < ax + (y - ay) / (by - ay) * (bx - ax)) inside = !inside;
    near = Math.min(near, Math.hypot(x - ax - k * (bx - ax), y - ay - k * (by - ay)));
  });
  return inside ? 0 : near;
};

for (const width of [410, 1600]) for (const cond of Object.keys(COND)) for (const mph of [null, 0, 20, 45, 75]) {
  const scene = createScene({ canvas: canvas(), wall: {}, clock: { style: {} }, flash: { style: {} } }, () => ({ cond, mph, phase: 'day', fx: 'full', scene: 'christmas' }));
  scene.size(width); scene.refresh(); scene.start();
  for (let i = 1; i <= 40; i++) {                                    // 10 seconds of weather, gusts included
    shapes.length = 0; frame(i * 250);
    const at = shapes.findIndex(s => s.color === STAR), star = shapes[at], where = `${cond}, ${mph ?? 'usual'} mph, ${width} wide`;
    // The big tree is the last evergreen (18 corners or more, no dots) drawn before its star
    const tree = shapes.slice(0, at).findLast(s => s.pts.length > 16 && !s.dots.length).pts, tip = tree.reduce((a, b) => b[1] < a[1] ? b : a);
    const big = width > 900 ? 235 : 178, bulbs = shapes.slice(0, at).filter(s => BULBS.includes(s.color)).flatMap(s => s.dots).filter(d => Math.abs(d[2] - (big * .017 + 1)) < .01);
    assert.equal(bulbs.length, 20, where);
    // A bulb may hang over the edge of a branch, but only by about its own size
    for (const b of bulbs) assert.ok(outside(b, tree) < b[2] * 1.5, `${where}: a light is ${outside(b, tree).toFixed(1)} off the tree`);
    assert.ok(Math.hypot(mid(star.pts, 0) - tip[0], mid(star.pts, 1) - tip[1]) < 1, `${where}: the star is off the top`);
  }
  scene.stop();
}
console.log('scene: all checks passed');
