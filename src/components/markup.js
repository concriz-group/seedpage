'use strict';

/** Class attribute of a component root: its name plus its variants. */
/** `name name--variant variant`: the plain variant class stays for one release (spec 004). */
const classList = (base, variants = []) => [base, ...variants.flatMap((v) => [`${base}--${v}`, v])].join(' ');
const classAttr = (base, variants = []) => `class="${classList(base, variants)}"`;

const escapeAttr = (s) => String(s || '').replace(/"/g, '&quot;');

module.exports = { classAttr, classList, escapeAttr };
