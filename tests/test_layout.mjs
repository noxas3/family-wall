/* Checks that the calendar keeps its place while the weather fills the screen. Run: node tests/test_layout.mjs
   It once slid into the weather's narrow column, so events that arrived meanwhile were hidden behind "+2 more". */
import assert from 'node:assert/strict';
import { CSS } from '../custom_components/family_wall/frontend/styles.js';

/* The value of one property in the rule for exactly this selector */
const value = (sel, prop) => { for (const [, s, body] of CSS.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (s.trim() === sel) for (const line of body.split(';')) if (line.startsWith(prop + ':')) return line.slice(prop.length + 1); };

// The weather leaves its column to fill the screen, so the calendar has to be told to stay in the wide one
assert.equal(value('#wall.full #scene', 'position'), 'absolute');
const wide = cols => cols.split(' ').findIndex(c => c.startsWith('minmax')) + 1;
assert.equal(+value('#wall.full #main', 'grid-column'), wide(value('#wall', 'grid-template-columns')));
assert.equal(+value('#wall.full.flip #main', 'grid-column'), wide(value('#wall.flip', 'grid-template-columns')));
console.log('layout: all checks passed');
