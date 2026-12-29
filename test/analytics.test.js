import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MEASUREMENT_ID, cleanUrl, createAnalytics } from '../js/analytics.js';

const at = (href) => new URL(href);
const LIVE = 'https://klingea1.github.io/flightpath/';

function fakePage(href) {
  const scripts = [];
  const win = { location: at(href) };
  const doc = { createElement: () => ({}), head: { append: (s) => scripts.push(s) } };
  return { win, doc, scripts, calls: () => (win.dataLayer || []).map((a) => [...a]) };
}

test('cleanUrl drops the deck and keeps only utm tags', () => {
  assert.equal(cleanUrl(at(`${LIVE}#deck=SECRET`)), LIVE);
  assert.equal(cleanUrl(at(`${LIVE}?persona=dawn&utm_source=discord&fx=off#deck=SECRET`)), `${LIVE}?utm_source=discord`);
});

test('off the live site nothing loads and track does nothing', () => {
  const p = fakePage('http://localhost:8000/#deck=SECRET');
  createAnalytics(p.win, p.doc)('deck_made');
  assert.equal(p.scripts.length, 0);
  assert.equal(p.win.dataLayer, undefined);
});

test('the live site loads the tag with a clean address and no ad features', () => {
  const p = fakePage(`${LIVE}?utm_source=discord#deck=SECRET`);
  createAnalytics(p.win, p.doc);
  assert.equal(p.scripts[0].src, `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`);
  const calls = p.calls();
  const consent = calls.find((c) => c[0] === 'consent')[2];
  assert.equal(consent.ad_storage, 'denied');
  // The tag sends its page view the moment it sees 'js', so the clean address
  // has to be set before that, and nothing may send a second page view.
  const names = calls.map((c) => c[0]);
  assert.ok(names.indexOf('set') < names.indexOf('js'));
  const set = calls.find((c) => c[0] === 'set');
  assert.equal(set[1].page_location, `${LIVE}?utm_source=discord`);
  assert.equal(set[1].allow_google_signals, false);
  assert.deepEqual(calls.at(-1), ['config', MEASUREMENT_ID]);
  assert.ok(!names.includes('event'));
  assert.ok(!JSON.stringify(calls).includes('SECRET'));
});

test('track sends a known event name and nothing else', () => {
  const p = fakePage(LIVE);
  const track = createAnalytics(p.win, p.doc);
  track('deck_made');
  assert.deepEqual(p.calls().at(-1), ['event', 'deck_made']);
  const before = p.calls().length;
  track('Northern Cardinal');
  assert.equal(p.calls().length, before);
});
