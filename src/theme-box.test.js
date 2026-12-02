'use strict';

/**
 * Feature 036: a theme styles what is inside a component, never its box. A rule whose selector
 * ends at a component's own element (`.gallery`, `.gallery.pair`, `.hero--panel`) may not set
 * its width or its side margins: the layout decides them, per screen.
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { COMPONENTS } = require('./components');

const THEMES = path.join(__dirname, '..', 'themes');
const NAMES = Object.keys(COMPONENTS);

/** The rules of a stylesheet, flattened out of @media and @container: [{ selector, body }]. */
function rulesOf(css) {
  const out = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const walk = (s) => {
    let depth = 0;
    let start = 0;
    let head = '';
    for (let i = 0; i < s.length; i += 1) {
      if (s[i] === '{') {
        if (depth === 0) {
          head = s.slice(start, i).trim();
          start = i + 1;
        }
        depth += 1;
      } else if (s[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          const body = s.slice(start, i);
          if (head.startsWith('@')) walk(body);
          else out.push({ selector: head, body });
          start = i + 1;
        }
      }
    }
  };
  walk(text);
  return out;
}

const componentIn = (part) => (part.match(/\.([a-z][a-z0-9-]*)/g) || []).some((c) => NAMES.includes(c.slice(1).replace(/--.*/, '')) && !['container', 'fragment'].includes(c.slice(1)));

// the last part of a selector names a component's own element (not a part of another component)
const ownElement = (selector) => {
  const parts = selector.split(/[\s>+~]+/).filter(Boolean);
  const last = parts.pop() || '';
  if (parts.some(componentIn)) return null;
  const m = /^\.([a-z][a-z0-9-]*?)(?:--[a-z0-9-]+)?((?:\.[a-z0-9-]+)*)(?::{1,2}[a-z-]+(?:\([^)]*\))?)*$/.exec(last);
  return m && NAMES.includes(m[1]) && !last.includes('__') && !/::(before|after)/.test(last) ? m[1] : null;
};

/** A declaration that changes the box: a width, or a side margin that is auto or negative. */
function boxDeclarations(body) {
  const found = [];
  for (const decl of body.split(';')) {
    const [prop, ...rest] = decl.split(':');
    const name = (prop || '').trim();
    const value = rest.join(':').trim();
    if (!name || !value) continue;
    if (/^(max-|min-)?(width|inline-size)$/.test(name) && !/^(100%|auto|none|0)$/.test(value)) found.push(`${name}: ${value}`);
    const sides = name === 'margin' ? value.split(/\s+(?![^(]*\))/).filter((_, i, all) => (all.length === 1 ? true : all.length < 4 ? i === 1 : i === 1 || i === 3)) : /^margin-(inline|left|right)(-start|-end)?$/.test(name) ? [value] : [];
    if (sides.some((v) => v === 'auto' || /^-|calc\(\s*-|calc\([^)]*\s-\s*50vw/.test(v) || /50vw/.test(v))) found.push(`${name}: ${value}`);
  }
  return found;
}

test('themes: a style never changes a component\'s box; its width and side margins are the layout\'s', () => {
  const problems = [];
  for (const theme of fs.readdirSync(THEMES)) {
    const dir = path.join(THEMES, theme, 'css');
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.css'))) {
      for (const { selector, body } of rulesOf(fs.readFileSync(path.join(dir, file), 'utf8'))) {
        const own = selector.split(',').map((s) => s.trim()).filter(ownElement);
        if (!own.length) continue;
        const box = boxDeclarations(body);
        if (box.length) problems.push(`${theme}/${file}: ${own.join(', ')} { ${box.join('; ')} }`);
      }
    }
  }
  assert.deepStrictEqual(problems, []);
});

module.exports = { rulesOf, ownElement, boxDeclarations };

test('themes: what the check reads as a component\'s box, and what not', () => {
  assert.strictEqual(ownElement('.gallery.pair'), 'gallery');
  assert.strictEqual(ownElement('main .hero--panel'), 'hero');
  assert.strictEqual(ownElement('.search--compact .button'), null, 'a part of another component');
  assert.strictEqual(ownElement('.gallery__item'), null);
  assert.strictEqual(ownElement('.lead::before'), null);
  assert.deepStrictEqual(boxDeclarations('max-width: 40rem; margin: 0 auto; width: 100%; margin-inline: calc(50% - 50vw); color: red'), ['max-width: 40rem', 'margin: 0 auto', 'margin-inline: calc(50% - 50vw)']);
  assert.deepStrictEqual(rulesOf('@media (min-width: 1px) { .a { b: c } } .d { e: f }').map((r) => r.selector), ['.a', '.d']);
});
