import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Overlap fix regression: the 3D value-stations walkthrough was removed
// entirely (a ranked list does not need 3D exploration, and its orbit
// station labels overlapped at every tested width). Guard against it, or
// any fixed-position overlay, creeping back in.
test('no walkthrough, orbit or station markup or code remains', () => {
  for (const f of ['index.html', 'assets/app.js', 'assets/styles.css']) {
    const src = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /walkthrough|orbit|station|hotspot/i, f);
  }
});

test('no fixed-position overlay can cover content', () => {
  const css = readFileSync(new URL('../assets/styles.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /position\s*:\s*fixed/i);
});
