'use strict';

/**
 * Lists of items by their typed fields (specs/037-content-types): a page list
 * (`list-pages`) names a model and may sort and filter its items by a field. The
 * values come from each detail page's summary (`item.fields`, plain JSON).
 *
 *   sort   | start            nearest first; `-start` latest first
 *   filter | start >= today   =, !=, >=, <=, >, <; `today` is the day of the build
 *
 * A list filtered by a date against `today` also carries the items whose day has not come
 * yet, hidden: a browser script (list-dated.client.js) shows the list as of the visitor's
 * day, so it keeps up without a new build.
 */

const FILTER = /^\s*([a-z][a-z0-9_-]*)\s*(>=|<=|!=|=|>|<)\s*(.*?)\s*$/i;
const YES = ['yes', 'true', 'sim', '1'];

/** "start >= today" -> { field, op, value } or null */
function parseFilter(written) {
  const m = String(written || '').match(FILTER);
  return m ? { field: m[1].toLowerCase(), op: m[2], value: m[3] } : null;
}

/** A field's value made comparable: numbers as numbers, the rest as lowercase text. */
function comparable(field, value) {
  if (value === null || value === undefined || value === '') return null;
  if (field.type === 'number') return Number(value);
  if (field.type === 'boolean') return value === true || YES.includes(String(value).toLowerCase()) ? 1 : 0;
  return String(value).toLowerCase();
}

/** What a filter's right side means for a field: `today` as the build's day (and its start, for a date and time). */
function wantedOf(field, written, today) {
  if (String(written).toLowerCase() === 'today') return field.type === 'datetime' ? `${today}t00:00` : today;
  return comparable(field, written);
}

const TESTS = {
  '=': (c) => c === 0,
  '!=': (c) => c !== 0,
  '>=': (c) => c >= 0,
  '<=': (c) => c <= 0,
  '>': (c) => c > 0,
  '<': (c) => c < 0,
};

const compare = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true }));

/** filterBy(field, filter, today) -> (summary) => whether it passes; a list of tags passes when one of them is the value */
function filterBy(field, filter, today) {
  const wanted = wantedOf(field, filter.value, today);
  const test = TESTS[filter.op];
  return (summary) => {
    const raw = summary.item?.fields?.[field.name];
    if (field.type === 'tags') {
      const has = (raw || []).some((t) => String(t).toLowerCase() === wanted);
      return filter.op === '!=' ? !has : filter.op === '=' ? has : false;
    }
    const value = comparable(field, raw);
    if (value === null || wanted === null) return filter.op === '!=' ? value !== wanted : false;
    return test(compare(value, wanted));
  };
}

/** sortBy(field, descending) -> a comparison of summaries; items without the value go last */
function sortBy(field, descending) {
  return (a, b) => {
    const x = comparable(field, a.item?.fields?.[field.name]);
    const y = comparable(field, b.item?.fields?.[field.name]);
    if (x === null || y === null) return (x === null) - (y === null) || a.path.localeCompare(b.path);
    return (descending ? -1 : 1) * compare(x, y) || a.path.localeCompare(b.path);
  };
}

/** datedFilter(field, filter) -> whether a list's filter compares a date with `today` (the list changes by itself) */
function datedFilter(field, filter) {
  return Boolean(field && filter && ['date', 'datetime'].includes(field.type) && String(filter.value).toLowerCase() === 'today');
}

/**
 * laterBy(field, today) -> (summary) => whether its day is after the build's: an item that fails
 * a dated filter now may pass it on that day (an event shown in a past list once it is over)
 */
function laterBy(field, today) {
  return (summary) => {
    const value = comparable(field, summary.item?.fields?.[field.name]);
    return value !== null && value.slice(0, 10) > today;
  };
}

/** Whether a summary is a complete item of a model, in a group folder (and the folders under it) when one is given. */
function inGroup(summary, model, folder) {
  const item = summary.item;
  // another site's model is `site:name`, listed by its name
  if (!item || !item.valid || item.model.split(':').pop() !== model) return false;
  if (!folder) return true;
  const group = folder.replace(/^\/+|\/+$/g, '').toLowerCase();
  return item.folder === group || item.folder.startsWith(`${group}/`);
}

module.exports = { parseFilter, filterBy, sortBy, inGroup, datedFilter, laterBy };
