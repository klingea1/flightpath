import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHARE_LIMIT, defaultSelection, atLimit, countLabel, actionLabel } from '../js/picker.js';

test('share limit is 10', () => {
  assert.equal(SHARE_LIMIT, 10);
});

test('small decks tick every card', () => {
  assert.deepEqual(defaultSelection(7, 10), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(defaultSelection(10, 10), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('big decks tick cover, next 8, and the summary', () => {
  assert.deepEqual(defaultSelection(15, 10), [0, 1, 2, 3, 4, 5, 6, 7, 8, 14]);
  assert.deepEqual(defaultSelection(11, 10), [0, 1, 2, 3, 4, 5, 6, 7, 8, 10]);
});

test('no limit ticks everything', () => {
  assert.equal(defaultSelection(15, Infinity).length, 15);
});

test('atLimit', () => {
  assert.equal(atLimit(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), 10), true);
  assert.equal(atLimit([0, 1], 10), false);
  assert.equal(atLimit([0, 1, 2], Infinity), false);
});

test('labels', () => {
  assert.equal(countLabel(7, 10), '7 of 10 selected');
  assert.equal(countLabel(7, Infinity), '7 selected');
  assert.equal(actionLabel(7, true), 'Share 7 cards');
  assert.equal(actionLabel(1, false), 'Download 1 card');
});
