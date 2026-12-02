'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');
const { scheduleDays } = require('./schedule');

const text = (t) => ({ kind: 'richtext', text: t, html: `<p>${t}</p>` });
const row = (...values) => values.map((v) => (v ? text(v) : { kind: 'empty' }));

test('schedule: classes grouped by day in the order the days first appear; rows without a class go', () => {
  const days = scheduleDays([row('Monday', '07:30', 'Yoga'), row('Wednesday', '19:00', 'Meditation'), row('Monday', '18:30', 'Pilates'), row('Friday', '08:00', '')]);
  assert.deepStrictEqual(days.map((d) => [d.id, d.name, d.items.map((i) => i.name)]), [['monday', 'Monday', ['Yoga', 'Pilates']], ['wednesday', 'Wednesday', ['Meditation']]]);
});

test('schedule: renders each day with its classes, detail, tag and booking link', () => {
  const book = { kind: 'link', href: 'https://wa.me/1?text=x', text: 'Book' };
  const html = renderBlock({ type: 'schedule', variants: [], rows: [[...row('Monday', '07:30', 'Yoga', 'With Ana', 'All levels'), book]] }, {});
  assert.match(html, /<section class="schedule__day" id="monday">\s*<h3 class="schedule__name">Monday<\/h3>/);
  assert.match(html, /<li class="schedule__item"><span class="schedule__time">07:30<\/span><span class="schedule__class">Yoga<\/span><span class="schedule__detail">With Ana<\/span><span class="schedule__tag">All levels<\/span><a class="schedule__book" href="https:\/\/wa.me\/1\?text=x">Book<\/a><\/li>/);
});

test('schedule: what a class lacks is left out; nothing to show renders nothing', () => {
  const html = renderBlock({ type: 'schedule', variants: [], rows: [row('', '', 'Open studio')] }, {});
  assert.match(html, /id="day-1"/);
  assert.doesNotMatch(html, /schedule__(name|time|detail|tag|book)/);
  assert.strictEqual(renderBlock({ type: 'schedule', variants: [], rows: [] }, {}), '');
});
