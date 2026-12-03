'use strict';

/**
 * Rules of the documentation's annotated screenshots (scripts/docs-shots.js): the list of
 * screens is checked, and each screen's numbered marks are placed on the corners of the
 * parts they point at, kept inside the picture and apart from each other.
 */

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ACTIONS = ['click', 'fill', 'hover', 'wait', 'gone', 'scroll', 'press'];
// where a screen is: a site's console (the author demo) or the list of sites (SeedPage started on sample sites)
const APPS = ['console', 'hub'];

function actionErrors(action, at) {
  const kinds = ACTIONS.filter((k) => k in (action || {}));
  if (kinds.length !== 1) return [`${at}: one of ${ACTIONS.join(', ')}`];
  if (kinds[0] === 'fill' && typeof action.value !== 'string') return [`${at}: fill needs a value`];
  return [];
}

/** checkScreens(list) -> messages; empty when every screen can be taken. */
function checkScreens(list) {
  if (!Array.isArray(list)) return ['the screens are a list'];
  const seen = new Set();
  return list.flatMap((s, i) => {
    const at = `screen ${s?.id || i + 1}`;
    const errors = [];
    if (!ID.test(s?.id || '')) errors.push(`${at}: id is lowercase words joined by dashes`);
    else if (seen.has(s.id)) errors.push(`${at}: id used twice`);
    seen.add(s?.id);
    if (s?.app !== undefined && !APPS.includes(s.app)) errors.push(`${at}: app is one of ${APPS.join(', ')}`);
    if (s?.starter !== undefined && !ID.test(s.starter)) errors.push(`${at}: starter is the folder name of a starter site`);
    else if (s?.starter !== undefined && (s.app || 'console') !== 'console') errors.push(`${at}: starter is only for console screens`);
    if (typeof s?.path !== 'string' || !s.path.startsWith('/')) errors.push(`${at}: path starts with /`);
    const answers = s?.answers;
    if (answers !== undefined && (!answers || typeof answers !== 'object' || Array.isArray(answers) || !Object.keys(answers).every((k) => k.startsWith('/seedpage/api/')))) errors.push(`${at}: answers maps service paths (/seedpage/api/...) to the JSON they answer`);
    const streams = s?.streams;
    if (streams !== undefined && (!streams || typeof streams !== 'object' || Array.isArray(streams) || !Object.entries(streams).every(([k, v]) => k.startsWith('/seedpage/api/') && Array.isArray(v)))) errors.push(`${at}: streams maps service paths (/seedpage/api/...) to the events they send`);
    if (s?.height !== undefined && !(Number.isInteger(s.height) && s.height >= 400 && s.height <= 2400)) errors.push(`${at}: height is a whole number of pixels from 400 to 2400`);
    (s?.actions || []).forEach((a, j) => errors.push(...actionErrors(a, `${at} action ${j + 1}`)));
    if (!Array.isArray(s?.marks)) errors.push(`${at}: marks is a list`);
    else s.marks.forEach((m, j) => { if (!m?.selector || !m?.name) errors.push(`${at} mark ${j + 1}: selector and name`); });
    return errors;
  });
}

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * placeMarks(boxes, viewport, size) -> [{ number, x, y }]: the top left of each badge,
 * on its part's top left corner, inside the viewport, moved right past earlier badges.
 * A part that is not on screen (null box, or outside the window) gets no badge but keeps its number.
 */
function placeMarks(boxes, { width, height }, size = 26) {
  const placed = [];
  boxes.forEach((box, i) => {
    if (!box || box.x >= width || box.y >= height || box.y + (box.height || 0) < 0) return;
    let x = clamp(box.x - size / 2, 0, width - size);
    const y = clamp(box.y - size / 2, 0, height - size);
    while (placed.some((p) => Math.abs(p.x - x) < size && Math.abs(p.y - y) < size) && x + size <= width - size) x += size;
    placed.push({ number: i + 1, x, y });
  });
  return placed;
}

/** What a screenshot's page needs to know: its marks in order, and which were not shown. */
function shotRecord(screen, placed) {
  const shown = new Set(placed.map((p) => p.number));
  return {
    id: screen.id,
    marks: screen.marks.map((m, i) => ({ number: i + 1, name: m.name, selector: m.selector, shown: shown.has(i + 1) })),
  };
}

module.exports = { checkScreens, placeMarks, shotRecord, APPS };
