'use strict';

/**
 * CSS for one component, written by site admins in Drive
 * (`conf/components/<name>.css`). Drive is not trusted to style the whole page,
 * so the file is checked rather than rewritten: every selector must start with
 * the component's class, nothing may load a resource, and only `@media`,
 * `@container` and `@supports` blocks are allowed.
 */

const { slugify } = require('./doc-content');

/** "Price Box.css" -> "price-box"; null when not a component stylesheet */
function cssKey(fileName) {
  const m = String(fileName).match(/^([^.]+)\.css$/i);
  return (m && slugify(m[1])) || null;
}

const FORBIDDEN = [/url\s*\(/i, /expression\s*\(/i, /\\/, /</, /javascript\s*:/i];
const GROUPS = /^@(media|container|supports)\b/i;

/** Statements of one level: [{ prelude, body }] for blocks, or { error }. */
function blocksOf(css) {
  const out = [];
  let depth = 0;
  let start = 0;
  let prelude = '';
  for (let i = 0; i < css.length; i += 1) {
    if (css[i] === '{') {
      if (depth === 0) {
        prelude = css.slice(start, i).trim();
        start = i + 1;
      }
      depth += 1;
    } else if (css[i] === '}') {
      depth -= 1;
      if (depth < 0) return { error: 'unbalanced' };
      if (depth === 0) {
        out.push({ prelude, body: css.slice(start, i) });
        start = i + 1;
      }
    }
  }
  if (depth !== 0) return { error: 'unbalanced' };
  const rest = css.slice(start).trim();
  if (rest) return { error: rest.startsWith('@') ? rest.split(/[\s;]/)[0] : 'unbalanced' };
  return { blocks: out };
}

/** The first problem of one level of rules, or null. */
function problem(css, scope) {
  const { blocks, error } = blocksOf(css);
  if (error) return error;
  for (const { prelude, body } of blocks) {
    if (prelude.startsWith('@')) {
      if (!GROUPS.test(prelude)) return prelude.split(/\s/)[0];
      const inner = problem(body, scope);
      if (inner) return inner;
      continue;
    }
    const outside = prelude.split(',').map((s) => s.trim()).find((s) => !scope.test(s));
    if (outside !== undefined) return outside;
    if (body.includes('{')) return 'nested rule';
  }
  return null;
}

/** checkComponentCss(name, source) -> { css } or { reason } */
function checkComponentCss(name, source) {
  const css = String(source).replace(/\/\*[\s\S]*?\*\//g, '').trim();
  const forbidden = FORBIDDEN.map((re) => css.match(re)).find(Boolean);
  if (forbidden) return { reason: forbidden[0].replace(/\s+/g, '').toLowerCase() };
  // `.name` alone, or followed by a combinator, a pseudo-class, an attribute, another
  // class on the same element, or the BEM `__part` / `--variant` of this component
  const scope = new RegExp(`^\\.${name}(?:$|[\\s.:\\[>+~]|__|--)`);
  const reason = problem(css, scope);
  return reason ? { reason } : { css };
}

module.exports = { cssKey, checkComponentCss };
