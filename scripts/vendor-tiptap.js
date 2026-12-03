'use strict';

/**
 * npm run vendor:tiptap
 *
 * The rich text editor of the author interface (feature 081): Tiptap and the parts of ProseMirror it
 * needs, bundled into one browser file, author/tiptap.js (global SeedPageTiptap). The file is kept in
 * the repository so `npm start` needs no build step; run this again after changing the versions of
 * the @tiptap packages in package.json (src/tiptap-bundle.test.js checks they match).
 */

const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const { bundleHeader, TIPTAP_PACKAGES } = require('../src/tiptap-bundle');

const ENTRY = `
export { Editor } from '@tiptap/core';
export { default as Document } from '@tiptap/extension-document';
export { default as Paragraph } from '@tiptap/extension-paragraph';
export { default as Text } from '@tiptap/extension-text';
export { default as Bold } from '@tiptap/extension-bold';
export { default as Italic } from '@tiptap/extension-italic';
export { default as Link } from '@tiptap/extension-link';
export { default as Heading } from '@tiptap/extension-heading';
export { BulletList, ListItem } from '@tiptap/extension-list';
export { UndoRedo } from '@tiptap/extensions';
`;

async function main() {
  const root = path.join(__dirname, '..');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const out = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: root, loader: 'js' },
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'SeedPageTiptap',
    legalComments: 'none',
    write: false,
  });
  const file = path.join(root, 'author', 'tiptap.js');
  fs.writeFileSync(file, `${bundleHeader(pkg.devDependencies)}\n${out.outputFiles[0].text}`);
  console.log(`${path.relative(root, file)}: ${TIPTAP_PACKAGES.length} packages, ${Math.round(fs.statSync(file).size / 1024)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
