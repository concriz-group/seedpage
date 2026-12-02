'use strict';

/**
 * Three-way merge of a site file's JSON (a page's list of components, a settings file's tabs),
 * for when two people changed one file: what only one side changed is taken, lists of things
 * of a file are merged item by item (a component by its id, a settings row by its key, a
 * collection's item by its first field),
 * and a thing both sides changed differently keeps our version and is reported, for the person
 * to keep one or the other (resolve).
 *
 *   mergeJson(base, ours, theirs) -> { value, conflicts: [{ at, ours, theirs }] }
 *   valueAt(value, at) / resolve(value, at, chosen) -> read or put back the thing at a conflict's place
 *
 * A place (`at`) is a list of steps: an object's key, or an item's identity in a list.
 */

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const GONE = undefined;

/** An item's identity in its list: its id, a row's first cell, a collection item's first field (a dish's name), or what it is; repeats numbered. */
function keysOf(list) {
  const seen = new Map();
  return list.map((item) => {
    const first = isObject(item) ? Object.values(item)[0] : undefined;
    const own = isObject(item) && item.id
      ? `id:${item.id}`
      : Array.isArray(item) && typeof item[0] === 'string' && item[0]
        ? `row:${item[0]}`
        : isObject(item) && !('p' in item) && typeof first === 'string' && first
          ? `first:${first}`
          : `is:${JSON.stringify(item)}`;
    const n = seen.get(own) || 0;
    seen.set(own, n + 1);
    return n ? `${own}#${n}` : own;
  });
}
const byKey = (list) => {
  const keys = keysOf(list);
  return new Map(keys.map((k, i) => [k, list[i]]));
};

function mergeJson(base, ours, theirs) {
  const conflicts = [];

  function merge(b, o, t, at) {
    if (same(o, t)) return o;
    if (same(b, o)) return t;
    if (same(b, t)) return o;
    if (isObject(o) && isObject(t)) return mergeObjects(isObject(b) ? b : {}, o, t, at);
    // a page's components, a settings tab's rows and a collection's items, item by item; a list inside one is one value
    if (Array.isArray(o) && Array.isArray(t) && at.length <= 1) return mergeLists(Array.isArray(b) ? b : [], o, t, at);
    conflicts.push({ at, ours: o, theirs: t });
    return o;
  }

  function mergeObjects(b, o, t, at) {
    const out = {};
    for (const key of new Set([...Object.keys(o), ...Object.keys(t)])) {
      const value = merge(b[key], o[key], t[key], [...at, key]);
      if (value !== GONE) out[key] = value;
    }
    return out;
  }

  // an item both changed is one conflict: the person keeps one whole component or row
  function mergeItem(b, o, t, at) {
    const before = conflicts.length;
    const value = merge(b, o, t, at);
    if (conflicts.length === before) return value;
    conflicts.splice(before, conflicts.length - before, { at, ours: o, theirs: t });
    return o;
  }

  function mergeLists(b, o, t, at) {
    const [bs, os, ts] = [byKey(b), byKey(o), byKey(t)];
    const [bk, ok, tk] = [keysOf(b), keysOf(o), keysOf(t)];
    const shared = (keys) => keys.filter((k) => bs.has(k) && os.has(k) && ts.has(k));
    // start from the side that reordered what all three have (ours when both did)
    const oursMoved = !same(shared(ok), shared(bk));
    const order = oursMoved ? [...ok] : [...tk];
    const place = (k, seq) => {
      const prev = seq.slice(0, seq.indexOf(k)).reverse().find((p) => order.includes(p));
      order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k);
    };
    for (const k of oursMoved ? tk : ok) if (!order.includes(k) && !bs.has(k)) place(k, oursMoved ? tk : ok);
    // removed by one side: gone if the other left it as it was; otherwise a conflict, ours kept
    for (const k of bk.filter((key) => os.has(key) !== ts.has(key))) {
      const left = os.has(k) ? os.get(k) : ts.get(k);
      if (same(left, bs.get(k))) {
        if (order.includes(k)) order.splice(order.indexOf(k), 1);
        continue;
      }
      conflicts.push({ at: [...at, k], ours: os.has(k) ? left : null, theirs: ts.has(k) ? left : null });
      if (os.has(k) && !order.includes(k)) place(k, ok);
      if (!os.has(k) && order.includes(k)) order.splice(order.indexOf(k), 1);
    }
    return order.map((k) => (os.has(k) && ts.has(k) ? mergeItem(bs.get(k), os.get(k), ts.get(k), [...at, k]) : os.has(k) ? os.get(k) : ts.get(k)));
  }

  const value = merge(base, ours, theirs, []);
  return { value, conflicts };
}

const stepInto = (value, step) => (Array.isArray(value) ? keysOf(value).indexOf(step) : step);

function valueAt(value, at) {
  return at.reduce((v, step) => (v === undefined || v === null ? undefined : v[stepInto(v, step)]), value);
}

/** The value with the thing at `at` replaced by the chosen version (null: removed). */
function resolve(value, at, chosen) {
  if (!at.length) return chosen;
  const [step, ...rest] = at;
  if (Array.isArray(value)) {
    const list = [...value];
    const i = stepInto(list, step);
    const next = resolve(i >= 0 ? list[i] : undefined, rest, chosen);
    if (i < 0) return next === null ? list : [...list, next];
    if (next === null && !rest.length) list.splice(i, 1);
    else list[i] = next;
    return list;
  }
  return { ...value, [step]: resolve(value?.[step], rest, chosen) };
}

module.exports = { mergeJson, valueAt, resolve };
