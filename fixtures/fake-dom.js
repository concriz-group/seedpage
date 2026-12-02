'use strict';

/**
 * A minimal DOM for testing component browser scripts without a dependency:
 * elements with attributes, classes, children, events and simple selectors
 * (.class, [attr], tag, and comma lists), shadow roots, replaceChildren and removeChild.
 */

function matches(el, selector) {
  return selector.split(',').some((part) => {
    const s = part.trim();
    if (s.startsWith('.')) return el.classList.contains(s.slice(1));
    if (s.startsWith('[')) return el.hasAttribute(s.slice(1, -1).split('=')[0]);
    return el.tagName === s.toUpperCase();
  });
}

function createElement(tag, document) {
  const attrs = new Map();
  const classes = new Set();
  const listeners = {};
  const el = {
    tagName: tag.toUpperCase(),
    ownerDocument: document,
    children: [],
    parentNode: null,
    textContent: '',
    get hidden() {
      return attrs.has('hidden');
    },
    set hidden(v) {
      if (v) attrs.set('hidden', '');
      else attrs.delete('hidden');
    },
    get id() {
      return attrs.get('id') || '';
    },
    set id(v) {
      attrs.set('id', v);
    },
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
      toggle: (c, on) => {
        const want = on === undefined ? !classes.has(c) : on;
        if (want) classes.add(c);
        else classes.delete(c);
        return want;
      },
    },
    setAttribute: (k, v) => {
      if (k === 'class') String(v).split(' ').filter(Boolean).forEach((c) => classes.add(c));
      else attrs.set(k, String(v));
    },
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    hasAttribute: (k) => attrs.has(k),
    removeAttribute: (k) => attrs.delete(k),
    appendChild(child) {
      child.parentNode = el;
      el.children.push(child);
      return child;
    },
    replaceChildren(...nodes) {
      el.children.forEach((c) => (c.parentNode = null));
      el.children = [];
      nodes.forEach((n) => el.appendChild(n));
    },
    attachShadow() {
      const root = createElement('#shadow-root', document);
      root.host = el;
      return root;
    },
    removeChild(child) {
      el.children = el.children.filter((c) => c !== child);
      child.parentNode = null;
      return child;
    },
    insertBefore(child, ref) {
      child.parentNode = el;
      const i = el.children.indexOf(ref);
      el.children.splice(i < 0 ? el.children.length : i, 0, child);
      return child;
    },
    addEventListener: (type, fn) => {
      (listeners[type] = listeners[type] || []).push(fn);
    },
    dispatch(type, event = {}) {
      const e = { target: el, key: undefined, preventDefault() {}, ...event };
      (listeners[type] || []).forEach((fn) => fn(e));
      if (el.parentNode && event.bubbles !== false) el.parentNode.dispatch(type, { ...e, bubbles: true });
    },
    click() {
      el.dispatch('click');
    },
    focus() {
      document.activeElement = el;
    },
    closest(selector) {
      for (let n = el; n; n = n.parentNode) if (n.tagName && matches(n, selector)) return n;
      return null;
    },
    querySelectorAll(selector) {
      const out = [];
      const walk = (n) =>
        n.children.forEach((c) => {
          if (matches(c, selector)) out.push(c);
          walk(c);
        });
      walk(el);
      return out;
    },
    querySelector(selector) {
      return el.querySelectorAll(selector)[0] || null;
    },
  };
  return el;
}

function createDocument() {
  const document = { activeElement: null };
  document.createElement = (tag) => createElement(tag, document);
  document.body = document.createElement('body');
  return document;
}

/** h(document, tag, { class, ...attrs }, ...children) builds a tree quickly. */
function h(document, tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') el.textContent = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  children.forEach((c) => el.appendChild(c));
  return el;
}

module.exports = { createDocument, h };
