'use strict';

/**
 * Publishes theme files: content-hashed names (immutable caching, stable
 * across builds), integrity values, CSS wrapped in its cascade layer and its
 * url() references rewritten to the published names, relative to the
 * stylesheet so the bytes (and their integrity) work under any base path.
 */

const crypto = require('crypto');
const path = require('path');
const { ThemeError, safeRelative } = require('./theme-manifest');
const { fallbackFaces, headingWeight } = require('./font-fallbacks');

const LAYER_OF_SCOPE = { global: 'base', optional: 'base', templates: 'templates', blocks: 'blocks' };
const URL_RE = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;

function createPublisher() {
  const files = [];
  const byHash = new Map();
  return {
    files,
    add(prefix, rel, content) {
      const digest = crypto.createHash('sha256').update(content);
      const hex = digest.copy().digest('hex').slice(0, 10);
      const integrity = `sha256-${digest.digest('base64')}`;
      const ext = path.posix.extname(rel);
      const key = `${hex}${ext}`;
      if (byHash.has(key)) return byHash.get(key);
      const published = { path: `${prefix}/${rel.slice(0, -ext.length || undefined)}-${hex}${ext}`, integrity };
      byHash.set(key, published);
      files.push({ ...published, content, binary: true });
      return published;
    },
  };
}

/** publishFiles(prefix, [{ key, rel, bytes }]) -> { files, byEntry } */
function publishFiles(prefix, entries) {
  const publisher = createPublisher();
  const byEntry = {};
  for (const { key, rel, bytes } of entries) byEntry[key] = publisher.add(prefix, rel, bytes);
  return { files: publisher.files, byEntry };
}

function rewriteCss(css, cssRel, theme, publishRef) {
  if (/@import\b/.test(css)) throw new ThemeError('css_import', { theme, src: cssRel });
  return css.replace(URL_RE, (whole, quote, ref) => {
    if (/^data:/i.test(ref)) return whole;
    const [target, suffix = ''] = ref.split(/(?=[?#])/);
    const rel = safeRelative(target, cssRel, theme);
    return `url(${quote}${publishRef(rel)}${suffix}${quote})`;
  });
}

/** publishTheme(resolvedTheme) -> { files, byEntry, fingerprint } */
function publishTheme(theme) {
  const publisher = createPublisher();
  const byEntry = {};
  const bytesOf = (origin, rel) => {
    const buf = theme.files.get(`${origin}/${rel}`);
    if (!buf) throw new ThemeError('missing_file', { theme: origin, src: rel });
    return buf;
  };
  const publishRaw = (origin, rel) => publisher.add(`/assets/theme/${origin}`, rel, bytesOf(origin, rel)).path;

  for (const font of theme.fonts) {
    byEntry[`fonts:${font.id}`] = publisher.add(`/assets/theme/${font.theme}`, font.src, bytesOf(font.theme, font.src));
  }
  const fontFamilies = [];
  const heading = headingWeight(theme.styles.map((s) => bytesOf(s.theme, s.src).toString('utf8')).join('\n'));
  for (const style of theme.styles) {
    const sheetDir = path.posix.dirname(`/assets/theme/${style.theme}/${style.src}`);
    const source = bytesOf(style.theme, style.src).toString('utf8');
    const css = rewriteCss(source, style.src, style.theme, (rel) =>
      path.posix.relative(sheetDir, publishRaw(style.theme, rel))
    );
    // each font declared here gets a local fallback sized like it (font-fallbacks.js)
    const fallbacks = fallbackFaces(source, (src) => theme.files.get(`${style.theme}/${safeRelative(src, style.src, style.theme)}`), theme.tokens, { heading });
    fontFamilies.push(...fallbacks.families.filter((f) => !fontFamilies.includes(f)));
    const layered = Buffer.from(`@layer theme.${LAYER_OF_SCOPE[style.scope]} {\n${[css, fallbacks.css].filter(Boolean).join('\n')}\n}\n`);
    byEntry[`styles:${style.id}`] = publisher.add(`/assets/theme/${style.theme}`, style.src, layered);
  }
  for (const script of theme.scripts) {
    byEntry[`scripts:${script.id}`] = publisher.add(`/assets/theme/${script.theme}`, script.src, bytesOf(script.theme, script.src));
  }

  const fingerprint = crypto
    .createHash('sha256')
    .update(publisher.files.map((f) => f.path).sort().join('\n'))
    .digest('hex');
  return { files: publisher.files, byEntry, fingerprint, fontFamilies };
}

module.exports = { publishTheme, publishFiles };
