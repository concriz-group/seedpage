'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { checkScreens, placeMarks, shotRecord } = require('./docs-shots');

const good = { id: 'console-pages', path: '/', actions: [{ click: '#nav-pages' }, { fill: '#filter', value: 'a' }], marks: [{ selector: '#new-page', name: 'create' }] };

test('checkScreens: a good list passes; each mistake is named with its screen', () => {
  assert.deepStrictEqual(checkScreens([good]), []);
  assert.deepStrictEqual(checkScreens({}), ['the screens are a list']);
  const errors = checkScreens([
    good,
    { ...good },
    { id: 'Bad Id', path: 'x', marks: 'no' },
    { id: 'two', path: '/', actions: [{ click: 'a', hover: 'b' }, { fill: 'a' }], marks: [{ selector: 'a' }] },
    null,
  ]);
  assert.deepStrictEqual(errors, [
    'screen console-pages: id used twice',
    'screen Bad Id: id is lowercase words joined by dashes',
    'screen Bad Id: path starts with /',
    'screen Bad Id: marks is a list',
    'screen two action 1: one of click, fill, hover, wait, gone, scroll, press',
    'screen two action 2: fill needs a value',
    'screen two mark 1: selector and name',
    'screen 5: id is lowercase words joined by dashes',
    'screen 5: path starts with /',
    'screen 5: marks is a list',
  ]);
});

test('placeMarks: on the corner, inside the picture, never on top of another', () => {
  const view = { width: 200, height: 100 };
  assert.deepStrictEqual(placeMarks([{ x: 50, y: 50 }], view, 20), [{ number: 1, x: 40, y: 40 }]);
  assert.deepStrictEqual(placeMarks([{ x: 0, y: 0 }, { x: 195, y: 99 }], view, 20), [{ number: 1, x: 0, y: 0 }, { number: 2, x: 180, y: 80 }]);
  assert.deepStrictEqual(placeMarks([{ x: 50, y: 50 }, { x: 52, y: 50 }, null, { x: 50, y: 51 }], view, 20), [
    { number: 1, x: 40, y: 40 },
    { number: 2, x: 62, y: 40 },
    { number: 4, x: 100, y: 41 },
  ]);
  assert.deepStrictEqual(placeMarks([{ x: 190, y: 10 }, { x: 190, y: 10 }], view), [{ number: 1, x: 174, y: 0 }, { number: 2, x: 174, y: 0 }]);
});

test('shotRecord: every mark in order, those not on screen marked as not shown', () => {
  const screen = { id: 'a', marks: [{ selector: '#x', name: 'x' }, { selector: '#y', name: 'y' }] };
  assert.deepStrictEqual(shotRecord(screen, [{ number: 2, x: 0, y: 0 }]), {
    id: 'a',
    marks: [{ number: 1, name: 'x', selector: '#x', shown: false }, { number: 2, name: 'y', selector: '#y', shown: true }],
  });
});

test('checkScreens: a screen may name its app, the console or the list of sites', () => {
  assert.deepStrictEqual(checkScreens([{ ...good, app: 'hub' }, { ...good, id: 'other', app: 'console' }]), []);
  assert.deepStrictEqual(checkScreens([{ ...good, app: 'wizard' }]), ['screen console-pages: app is one of console, hub']);
});

test('checkScreens: a console screen may open another starter site', () => {
  assert.deepStrictEqual(checkScreens([{ ...good, starter: 'ngo' }]), []);
  assert.deepStrictEqual(checkScreens([{ ...good, starter: 'No Such' }, { ...good, id: 'other', app: 'hub', starter: 'ngo' }]), ['screen console-pages: starter is the folder name of a starter site', 'screen other: starter is only for console screens']);
});

test('checkScreens: gone waits for a part to hide and scroll brings one to the top', () => {
  assert.deepStrictEqual(checkScreens([{ ...good, actions: [{ gone: '#previewing' }, { scroll: '#storage' }] }]), []);
});

test('placeMarks and checkScreens: a part outside the window has no badge; a screen may be taller', () => {
  assert.deepStrictEqual(placeMarks([{ x: 10, y: 120, height: 20 }, { x: 10, y: -40, height: 20 }, { x: 10, y: 50 }], { width: 200, height: 100 }, 20), [{ number: 3, x: 0, y: 40 }]);
  assert.deepStrictEqual(checkScreens([{ ...good, height: 1400 }]), []);
  assert.deepStrictEqual(checkScreens([{ ...good, height: 90 }]), ['screen console-pages: height is a whole number of pixels from 400 to 2400']);
});

test('checkScreens: a screen may answer service requests itself, for states the demo cannot reach', () => {
  assert.deepStrictEqual(checkScreens([{ ...good, answers: { '/seedpage/api/sync': { state: { ahead: 2 } } } }]), []);
  assert.deepStrictEqual(checkScreens([{ ...good, answers: { '/elsewhere': {} } }, { ...good, id: 'other', answers: [] }]), [
    'screen console-pages: answers maps service paths (/seedpage/api/...) to the JSON they answer',
    'screen other: answers maps service paths (/seedpage/api/...) to the JSON they answer',
  ]);
});

test('checkScreens: streams answer a service call with events, one JSON per line', () => {
  assert.deepStrictEqual(checkScreens([{ ...good, streams: { '/seedpage/api/publish': [{ type: 'step', code: 'building' }] } }]), []);
  assert.deepStrictEqual(checkScreens([{ ...good, streams: { '/seedpage/api/publish': {} } }, { ...good, id: 'other', streams: { '/elsewhere': [] } }]), [
    'screen console-pages: streams maps service paths (/seedpage/api/...) to the events they send',
    'screen other: streams maps service paths (/seedpage/api/...) to the events they send',
  ]);
});
