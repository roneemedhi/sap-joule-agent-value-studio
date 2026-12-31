import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// Regression: factory CSP is script-src 'self' with no 'unsafe-inline'.
// Any inline <script> body or inline event handler is silently blocked live,
// even though it runs in local file:// / no-CSP test harnesses.
test('no inline scripts or handlers (CSP script-src self)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    assert.match(m[1], /\bsrc=/, 'script tag must load an external file');
    assert.equal(m[2].trim(), '', 'inline script body would be blocked by CSP');
  }
  assert.doesNotMatch(html, /\son(?:click|input|change|submit|load)=/i);
  assert.doesNotMatch(html, /href\s*=\s*["']javascript:/i);
  assert.ok(existsSync(new URL('../assets/theme.js', import.meta.url)), 'assets/theme.js exists');
  assert.ok(existsSync(new URL('../assets/app.js', import.meta.url)), 'assets/app.js exists');
  assert.ok(existsSync(new URL('../assets/logic.js', import.meta.url)), 'assets/logic.js exists');
  // Theme bootstrap must run before the stylesheet to avoid a flash of the
  // wrong theme, and app code must not emit inline style attributes.
  assert.ok(html.indexOf('assets/theme.js') < html.indexOf('assets/styles.css'), 'theme.js loads before styles.css');
  const app = readFileSync(new URL('../assets/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /style\s*=\s*["'`]/, 'no inline style attributes in generated markup');
  assert.doesNotMatch(html, /\sstyle\s*=/i, 'no inline style attributes in index.html');
});
