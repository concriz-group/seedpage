'use strict';

/**
 * The checker of a page Doc's containers (docs/design/core-model.md §9): each
 * problem with where it is in the Doc and the fixes the editor may choose. Nothing
 * is repaired by itself; a fix is applied only when someone picks it (author-write.js).
 */

const { parseDocBlocks } = require('./doc-blocks');
const { splitContainers } = require('./containers');

/** The fixes offered for a problem: [{ kind, name? }] */
function fixesFor(warning, { editable, marked }) {
  switch (warning.code) {
    case 'missing_container_marker':
      return [{ kind: 'insert-marker', name: warning.container }];
    case 'content_outside_container':
      // the first container's marker goes before that content, moved there when it is already further down
      if (!editable.length) return [];
      return [{ kind: marked.includes(editable[0]) ? 'move-marker-before' : 'insert-marker-before', name: editable[0] }];
    case 'unknown_container':
      return [...editable.filter((name) => !marked.includes(name)).map((name) => ({ kind: 'rename', name })), { kind: 'remove' }];
    case 'unclosed_container':
      return [{ kind: 'close', name: warning.container }];
    case 'unexpected_closing_marker':
    case 'closing_marker_in_simple_mode':
    case 'nested_container_in_simple_mode':
    case 'duplicate_container_marker':
      return [{ kind: 'remove' }];
    default:
      return [];
  }
}

/**
 * checkDoc(doc, { editable, mode, componentTypes }) -> [{ code, params, start, end, text, fixes }]
 * start/end: where the block is in the Doc (null for a missing marker); text: what it says.
 */
function checkDoc(doc, { editable, mode, componentTypes, root = null }) {
  const { blocks } = parseDocBlocks(doc);
  const { markers, warnings } = splitContainers(blocks, { editable, mode, componentTypes, root });
  const marked = Object.keys(markers);
  return warnings.map((w) => {
    const block = 'at' in w ? blocks[w.at] : null;
    const { code, at, ...params } = w;
    return {
      code,
      params,
      start: block ? block.start : null,
      end: block ? block.end : null,
      text: block ? block.label || block.html?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || block.type : null,
      fixes: fixesFor(w, { editable, marked }),
    };
  });
}

module.exports = { checkDoc };
