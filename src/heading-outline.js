'use strict';

/**
 * Headings follow the page's outline: components choose their own levels
 * (a list's titles are h3), so a page can skip from h1 to h3. A heading goes at
 * most one level below the heading it falls under; headings written at the same
 * level stay at the same level.
 */

function outlineHeadings(html) {
  const stack = []; // { written, level } of the headings the next one may fall under
  let open = 0;
  return html.replace(/<(\/?)h([1-6])\b/g, (tag, closing, digit) => {
    if (closing) return `</h${open}`;
    const written = Number(digit);
    while (stack.length && stack[stack.length - 1].written >= written) stack.pop();
    const parent = stack[stack.length - 1];
    open = parent ? Math.min(written, parent.level + 1) : written;
    stack.push({ written, level: open });
    return `<h${open}`;
  });
}

module.exports = { outlineHeadings };
