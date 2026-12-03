'use strict';

/** The bundled rich text editor's header (scripts/vendor-tiptap.js): what it holds, at which versions, under which licence. */

const TIPTAP_PACKAGES = ['@tiptap/core', '@tiptap/pm', '@tiptap/extension-document', '@tiptap/extension-paragraph', '@tiptap/extension-text', '@tiptap/extension-bold', '@tiptap/extension-italic', '@tiptap/extension-link', '@tiptap/extension-heading', '@tiptap/extension-list', '@tiptap/extensions'];

/** bundleHeader(devDependencies) -> the comment author/tiptap.js starts with */
function bundleHeader(devDependencies) {
  const versions = TIPTAP_PACKAGES.map((name) => ` * ${name} ${devDependencies[name]}`).join('\n');
  return `/*!\n * The rich text editor of SeedPage's author interface, made by npm run vendor:tiptap. Do not edit.\n${versions}\n * Tiptap (https://tiptap.dev) and ProseMirror (https://prosemirror.net), MIT licence;\n * linkifyjs, MIT licence. Only the author interface loads it, never a published page.\n */`;
}

module.exports = { bundleHeader, TIPTAP_PACKAGES };
