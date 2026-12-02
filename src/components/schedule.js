'use strict';

/**
 * Schedule: a weekly timetable. Each row is a class, written in the Doc or read from a
 * collection (`source | classes`, see data-sources.js): its day, time, name, a detail (who
 * teaches it, how long it takes), a tag (level, room) and, if there is one, a link to book it.
 * Classes are grouped by day in the order the days first appear, and kept in their row order.
 */

const { slugify } = require('../doc-content');
const { renderTemplate } = require('./render-template');

const textOf = (cell) => String(cell?.text || '').trim();
const hrefOf = (cell) => (cell?.kind === 'link' && cell.href ? cell.href : '');

/** scheduleDays(rows) -> [{ id, name, items: [{ time, name, detail, tag, href, label }] }] */
function scheduleDays(rows) {
  const days = [];
  for (const row of rows || []) {
    const [day, time, name, detail, tag] = [0, 1, 2, 3, 4].map((i) => textOf(row[i]));
    if (!name) continue;
    let current = days.find((d) => d.name === day);
    if (!current) {
      current = { id: slugify(day) || `day-${days.length + 1}`, name: day, items: [] };
      days.push(current);
    }
    current.items.push({ time, name, detail, tag, href: hrefOf(row[5]), label: textOf(row[5]) });
  }
  return days;
}

const render = (b, { templates } = {}) => {
  const days = scheduleDays(b.rows);
  if (!days.length) return '';
  return renderTemplate(b, 'schedule', { days }, templates);
};

const css = `
.schedule { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); gap: var(--space); margin: var(--space-lg) 0; }
.schedule__name { margin: 0 0 0.5rem; font-size: 1rem; text-transform: uppercase; letter-spacing: 0.06em; }
.schedule__list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.schedule__item { padding: 0.75rem; border: 1px solid var(--color-line); border-radius: var(--radius); }
.schedule__time { display: block; font-variant-numeric: tabular-nums; font-weight: 700; }
.schedule__class { display: block; font-weight: 600; }
.schedule__detail { display: block; color: var(--color-muted); font-size: 0.9rem; }
.schedule__tag { display: inline-block; margin-top: 0.35rem; padding: 0.1em 0.55em; border-radius: 999px; background: var(--color-surface); font-size: 0.75rem; font-weight: 700; }
.schedule__book { display: inline-block; margin-top: 0.35rem; font-size: 0.85rem; font-weight: 700; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'lists',
  form: 'items',
  fields: [
    { name: 'day', kind: 'text', required: true },
    { name: 'time', kind: 'text' },
    { name: 'name', kind: 'text', required: true },
    { name: 'text', kind: 'text' },
    { name: 'tags', kind: 'text' },
    { name: 'link', kind: 'link' },
    { name: 'source', kind: 'option' },
    { name: 'filter', kind: 'option' },
  ],
  variants: [],
  example: [
    ['Monday', '07:30', 'Morning yoga', 'With Ana · 60 min', 'All levels'],
    ['Monday', '18:30', 'Pilates', 'With Leo · 50 min', 'Beginners'],
    ['Wednesday', '19:00', 'Meditation', 'With Ana · 30 min', ''],
  ],
};

module.exports = { name: 'schedule', editor, render, css, scheduleDays };
