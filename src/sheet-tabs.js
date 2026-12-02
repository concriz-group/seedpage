'use strict';

/** The two shapes of a configuration Sheet's tab: `key | value` pairs and records under a header row. */

const text = (cell) => String(cell ?? '').trim();

/** keyValues(rows) -> { key: value } from a `key | value` tab; the header row and blank keys are skipped. */
function keyValues(rows = []) {
  const out = {};
  for (const row of rows.slice(1)) {
    const key = text(row[0]).toLowerCase();
    if (key) out[key] = text(row[1]);
  }
  return out;
}

/** records(rows) -> [{ column: value }] under the tab's header row; blank rows are skipped. */
function records(rows = []) {
  if (rows.length < 2) return [];
  const [header, ...body] = rows;
  const keys = header.map((cell) => text(cell).toLowerCase());
  return body.filter((row) => row.some((cell) => text(cell))).map((row) => Object.fromEntries(keys.map((key, i) => [key, text(row[i])])));
}

/** A comma separated cell as a list. */
const list = (value) => text(value).split(',').map((v) => v.trim()).filter(Boolean);

/** Whether a cell says yes. */
const isYes = (value) => ['yes', 'true', 'x', '1'].includes(text(value).toLowerCase());

module.exports = { keyValues, records, list, isYes, text };
