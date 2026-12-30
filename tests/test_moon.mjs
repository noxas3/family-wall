/* Checks the moon's phase against known dates. Run: node tests/test_moon.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Load the file as a module without needing any setup
const code = readFileSync(new URL('../custom_components/family_wall/frontend/moon.js', import.meta.url));
const { moonPhase } = await import('data:text/javascript;base64,' + code.toString('base64'));
const at = s => moonPhase(new Date(s)), HOUR = 3600000;

// The worked example in Meeus' book: 67.86% lit
assert.ok(Math.abs(at('1992-04-12T00:00:00Z').lit - .6786) < .002);
// Eclipses only happen at an exact new moon (of the sun) or full moon (of the moon)
for (const s of ['2024-04-08T18:21:00Z', '2026-08-12T17:46:00Z', '2027-08-02T10:07:00Z']) assert.ok(at(s).lit < .002, s);
for (const s of ['2025-03-14T06:59:00Z', '2026-03-03T11:34:00Z']) assert.ok(at(s).lit > .998, s);
// It grows after a new moon and shrinks after a full moon
const later = (s, days) => moonPhase(new Date(+new Date(s) + days * 24 * HOUR));
assert.equal(later('2026-08-12T17:46:00Z', 5).waxing, true);
assert.equal(later('2026-03-03T11:34:00Z', 5).waxing, false);
// About half lit a week after new
assert.ok(Math.abs(later('2026-08-12T17:46:00Z', 7.4).lit - .5) < .1);
console.log('moon: all checks passed');
