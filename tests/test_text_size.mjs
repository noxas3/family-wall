/* Checks that the Text size setting reaches the text people read. Run: node tests/test_text_size.mjs
   Large once changed only events and lights, which the settings page covers, so tapping it seemed to do nothing. */
import assert from 'node:assert/strict';
import { CSS } from '../custom_components/family_wall/frontend/styles.js';

/* Every font-size written for one selector, such as ".ev" */
const sizes = sel => [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(([, s]) => s.replace(/\/\*[\s\S]*?\*\//g, '').trim() === sel)
  .flatMap(([, , body]) => [...body.matchAll(/font-size:([^;]+)/g)].map(m => m[1]));

// Large is clearly bigger than Normal
const large = +/#wall\.big\{--z:([\d.]+)\}/.exec(CSS)[1];
assert.ok(large >= 1.2, `Large is only ${large} times Normal, which is hard to notice`);

// Each part of the wall follows the setting
for (const sel of ['#clock span', '#wx .now span', '#wx .days', '#alert', '.who', '.day h3', '.day h3 b', '.ev', '#home h3', '#wall .dev', '.cam span', '.td', '#wall #set nav button']) {
  const found = sizes(sel);
  assert.ok(found.length, `${sel} has no text size`);
  assert.ok(found.every(x => x.includes('var(--z')), `${sel} ignores the Text size setting: ${found}`);
}

// The settings pages grow too, on the wall and on a phone, so the choice can be seen while making it
assert.match(CSS, /#wall\.big #set \.body\{zoom:1\.\d+\}/);
assert.match(CSS, /#phone\.big\{zoom:1\.\d+\}/);
console.log('Text size: all good');
