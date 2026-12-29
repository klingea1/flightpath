import { parseEbirdExport } from './parse.js';
import { reportYear, defaultYear } from './years.js';
import { isZip, csvFromZip } from './unzip.js';
import { availableYears, computeYear } from './stats.js';
import { pickPersona, PERSONAS } from './persona.js';
import { buildCards, formatDuration, CARD_W, CARD_H } from './slides.js';
import { buildPlaces } from './places.js';
import { mountMap } from './mapcard.js';
import { pack, unpack, deckHash, decodeDeck, hashPayload } from './share.js';
import { initEffects } from './fx/index.js';
import { SHARE_LIMIT, defaultSelection, atLimit, countLabel, actionLabel } from './picker.js';
import { createAnalytics } from './analytics.js';

const $ = (id) => document.getElementById(id);
const track = createAnalytics(window, document);
// shared: the deck came from someone's link rather than a file.
const state = { rows: null, year: null, index: 0, cards: [], shared: false, packed: null };

$('year-label').textContent = reportYear();

function showError(msg) {
  $('error').textContent = msg;
  $('error').hidden = !msg;
}

function load(text, event = 'deck_made') {
  try {
    state.rows = parseEbirdExport(text);
  } catch (e) {
    showError(e.message);
    return;
  }
  showError('');
  const years = availableYears(state.rows);
  $('year').innerHTML = years.map((y) => `<option>${y}</option>`).join('');
  $('year-picker').hidden = years.length < 2;
  state.year = defaultYear(years);
  $('year').value = state.year;
  const stats = computeYear(state.rows, state.year);
  // The egg hatches first (unless effects are off), then the deck appears.
  fx.hatch(stats, () => {
    // Show the deck first so fit() can measure the stage.
    $('upload').hidden = true;
    $('deck').hidden = false;
    render(stats);
    track(event);
    // Focus lands on Next, so keyboard users can start paging right away.
    $('next').focus();
  });
}

// ?persona=<id> previews a specific persona card, for design work.
function personaFor(stats) {
  const picked = pickPersona(stats);
  const forced = new URLSearchParams(location.search).get('persona');
  const p = PERSONAS.find((x) => x.id === forced);
  if (!p) return picked;
  return { id: p.id, name: p.name, blurb: p.blurb(stats), evidence: picked.evidence };
}

function render(stats = computeYear(state.rows, state.year)) {
  // The deck is built from its packed form, the same one a share link
  // carries, so a link always shows exactly the cards seen here.
  state.packed = pack(stats, buildPlaces(stats.lists), personaFor(stats));
  renderDeck(unpack(state.packed));
}

function renderDeck({ stats, places, persona }) {
  state.year = stats.year;
  state.stats = stats;
  state.places = places;
  state.persona = persona;
  const html = buildCards(stats, persona, places);
  $('stage').innerHTML = html.map((h) => `<div class="card-frame">${h}</div>`).join('');
  state.cards = [...$('stage').querySelectorAll('.card-frame')];
  allImages = null;
  $('progress').innerHTML = state.cards.map(() => '<span></span>').join('');
  state.index = 0;
  $('deck-title').textContent = state.shared ? `A ${state.year} Flight Path, shared with you` : `Your ${state.year} Flight Path`;
  show();
  fit();
}

const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const fx = initEffects({ search: location.search, reduceMotion });
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// Counts marked numbers up from zero. Each run gets a token, so a newer run
// or a save (which clears the token) stops the old one.
function countUp(card) {
  const token = {};
  card.countToken = token;
  const targets = [
    ...[...card.querySelectorAll('[data-count]')].map((el) => {
      el.dataset.final ??= el.textContent;
      const n = Number(el.dataset.final.replace(/,/g, ''));
      return { el, ms: 1000, text: (t) => Math.round(n * t).toLocaleString('en-US') };
    }),
    ...[...card.querySelectorAll('[data-count-minutes]')].map((el) => {
      el.dataset.final ??= el.textContent;
      const n = Number(el.dataset.countMinutes);
      return { el, ms: 1500, text: (t) => formatDuration(Math.round(n * t)) };
    }),
  ];
  if (!targets.length) return;
  const start = performance.now();
  const tick = (now) => {
    if (card.countToken !== token) return;
    let running = false;
    for (const x of targets) {
      const t = Math.min(1, (now - start) / x.ms);
      x.el.textContent = t < 1 ? x.text(easeOut(t)) : x.el.dataset.final;
      running ||= t < 1;
    }
    if (running) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Plays a card's entrance from the top.
function enter(frame, direction) {
  const card = frame.querySelector('.card');
  frame.classList.remove('enter-next', 'enter-prev');
  card.classList.remove('play', 'still');
  void card.offsetWidth; // restart CSS animations
  if (direction) frame.classList.add(direction);
  card.classList.add('play');
  if (!reduceMotion) countUp(card);
  prepareImage(frame);
}

// Jumps a card to its finished state, for saving.
function settle(card) {
  card.classList.add('still');
  card.countToken = null;
  for (const el of card.querySelectorAll('[data-final]')) el.textContent = el.dataset.final;
}

function show(direction = null) {
  // Leaving the map mid-tour lands it, so it's on its final frame when you return.
  state.cards.forEach((c, i) => { if (i !== state.index && c.mapCtl?.running) c.mapCtl.skip(); });
  state.cards.forEach((c, i) => c.classList.toggle('active', i === state.index));
  enter(state.cards[state.index], direction);
  const frame = state.cards[state.index];
  fx.onCard(frame, frame.querySelector('.card').classList[1].replace('card-', ''), state.stats, state.persona);
  state.cards[state.index].mapCtl?.refresh();
  [...$('progress').children].forEach((b, i) => b.classList.toggle('done', i <= state.index));
  // A focused button that becomes disabled would drop keyboard focus.
  const focused = document.activeElement;
  $('prev').disabled = state.index === 0;
  $('next').disabled = state.index === state.cards.length - 1;
  if (focused?.disabled) $('share').focus();
  mountActiveMap();
  updateReplay();
  updateShareAll();
  announce();
}

// Tells screen readers which card is showing and what it says, using each
// number's final value rather than one caught mid count-up.
function announce() {
  const card = state.cards[state.index].querySelector('.card');
  let text = card.dataset.announce;
  if (!text) {
    const copy = card.cloneNode(true);
    for (const el of copy.querySelectorAll('[data-final]')) el.textContent = el.dataset.final;
    for (const el of copy.querySelectorAll('[aria-hidden="true"], .card-foot')) el.remove();
    // Join text pieces with spaces: tiles and lines are separate boxes.
    const parts = [];
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) parts.push(walker.currentNode.textContent);
    text = parts.join(' ');
  }
  $('announce').textContent = `Card ${state.index + 1} of ${state.cards.length}. ${text.replace(/\s+/g, ' ').trim()}`;
}

// The map loads its outlines the first time its card is shown, then plays.
// frame.mapReady lets sharing wait for it.
function mountActiveMap() {
  const frame = state.cards[state.index];
  const card = frame.querySelector('.card-map');
  if (!card || frame.mapReady) return;
  frame.mapReady = mountMap(card, state.places, state.stats)
    .then((ctl) => {
      frame.mapCtl = ctl;
      playMap(ctl);
      return ctl;
    })
    .catch((e) => {
      console.error(e);
      card.querySelector('.map-host').textContent = "The map couldn't load.";
    });
}

function playMap(ctl) {
  $('replay').hidden = true;
  ctl.play().then(() => updateReplay());
}

// Replay shows on the map card once its flight has finished.
function updateReplay() {
  const ctl = state.cards[state.index]?.mapCtl;
  $('replay').hidden = !ctl || ctl.running;
}

function go(delta) {
  const next = Math.max(0, Math.min(state.cards.length - 1, state.index + delta));
  if (next === state.index) return;
  state.index = next;
  show(delta > 0 ? 'enter-next' : 'enter-prev');
}

// Scales the fixed-size cards to fit the stage.
function fit() {
  const stage = $('stage');
  const scale = Math.min(stage.clientWidth / CARD_W, stage.clientHeight / CARD_H);
  stage.style.setProperty('--scale', scale);
}

// Sharing. Phones get the share sheet, where Discord shows up. Desktop share
// sheets rarely offer Discord, so desktop copies the image for pasting
// instead. Download is always there as a fallback.
const SAMPLE_FILE = new File([''], 'card.png', { type: 'image/png' });
const canShareFiles = Boolean(navigator.canShare?.({ files: [SAMPLE_FILE] }));
const canCopyImage = typeof ClipboardItem !== 'undefined' && Boolean(navigator.clipboard?.write);
const touchFirst = window.matchMedia?.('(pointer: coarse)').matches;
const shareMode = canShareFiles && (touchFirst || !canCopyImage) ? 'share' : canCopyImage ? 'copy' : 'download';
const SHARE_LABEL = { share: 'Share', copy: 'Copy image', download: 'Save image' }[shareMode];

// Renders a card's finished state to a PNG once, and reuses it. Browsers
// only allow sharing right after a tap, so images are made ahead of time
// (see prepareImage) and the tap shares one that's ready.
let fontCss = null;
function cardImage(frame) {
  frame.png ??= (async () => {
    const ctl = await frame.mapReady;
    if (ctl?.running) await ctl.skip();
    const card = frame.querySelector('.card');
    // The capture copies computed styles, so the murmuration's hidden number
    // must be back first, and must not hide again until the capture is done.
    frame.capturing = true;
    fx.settleForSave(frame);
    settle(card);
    // A card that isn't showing is laid out off-screen while it's captured.
    const offstage = !frame.classList.contains('active');
    if (offstage) frame.classList.add('offstage');
    try {
      // Embedding the web fonts is the slow part of a render; do it once.
      fontCss ??= window.htmlToImage.getFontEmbedCSS(card);
      const fontEmbedCSS = await fontCss;
      return await window.htmlToImage.toBlob(card, { width: CARD_W, height: CARD_H, pixelRatio: 1, fontEmbedCSS });
    } finally {
      frame.capturing = false;
      if (offstage) frame.classList.remove('offstage');
    }
  })();
  frame.png.catch(() => { frame.png = null; });
  return frame.png;
}

// Once a card's entrance (or the map's flight) has finished, render its image
// in the background so Share is instant.
function prepareImage(frame) {
  // The map card waits for its flight to land. mapReady is set later in the
  // same show(), hence the microtask.
  const ready = frame.querySelector('.card-map')
    ? Promise.resolve().then(() => frame.mapReady).then((ctl) => ctl?.done)
    : new Promise((r) => setTimeout(r, 1800));
  ready.then(() => {
    if (state.cards[state.index] === frame) cardImage(frame).catch(() => {});
  });
}

function fileName(index = state.index) {
  return `flight-path-${state.year}-${String(index + 1).padStart(2, '0')}.png`;
}

// Share all: offered on the last card, once the whole deck has been seen.
// Reaching that card renders every card's image in the background, one at a
// time, so the tap can share them all right away.
let allImages = null;
function prepareAll() {
  allImages ??= (async () => {
    const blobs = [];
    for (const frame of state.cards) blobs.push(await cardImage(frame));
    return blobs.map((b, i) => new File([b], fileName(i), { type: 'image/png' }));
  })();
  allImages.catch(() => { allImages = null; });
  return allImages;
}

function updateShareAll() {
  const last = state.index === state.cards.length - 1;
  const changed = $('share-all').hidden === last;
  $('share-all').hidden = !last;
  // The button takes room from the stage, so the card rescales to fit.
  if (changed) fit();
  if (!last) return;
  const n = state.cards.length;
  $('share-all').textContent = shareMode === 'share' ? 'Share cards…' : 'Download cards…';
  prepareAll();
}

// The picker: choose which cards to send. Share sheets (and Discord) take at
// most 10 files, so share mode caps the ticks there. The share button waits
// for every image, so the tap that shares never has to wait on a render.
const pickerLimit = shareMode === 'share' ? SHARE_LIMIT : Infinity;
let pickerUrls = [];
let pickerReady = false;

function pickedIndexes() {
  return [...$('picker-grid').querySelectorAll('input:checked')].map((box) => Number(box.value));
}

function updatePicker() {
  const picked = pickedIndexes();
  const full = atLimit(picked, pickerLimit);
  for (const box of $('picker-grid').querySelectorAll('input')) {
    box.disabled = full && !box.checked;
    box.closest('.picker-item').classList.toggle('disabled', box.disabled);
  }
  $('picker-count').textContent = countLabel(picked.length, pickerLimit);
  const go = $('picker-go');
  if (!pickerReady) return;
  go.textContent = actionLabel(picked.length, shareMode === 'share');
  go.disabled = picked.length === 0;
}

async function openPicker() {
  const n = state.cards.length;
  const ticked = new Set(defaultSelection(n, pickerLimit));
  $('picker-title').textContent = shareMode === 'share' ? 'Pick cards to share' : 'Pick cards to download';
  const grid = $('picker-grid');
  grid.replaceChildren(...state.cards.map((_, i) => {
    const item = document.createElement('label');
    item.className = 'picker-item';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = i;
    box.checked = ticked.has(i);
    const img = document.createElement('img');
    img.alt = '';
    const name = document.createElement('span');
    name.className = 'sr-only';
    name.textContent = `Card ${i + 1} of ${n}`;
    item.append(box, img, name);
    return item;
  }));
  const go = $('picker-go');
  go.disabled = true;
  go.textContent = 'Getting cards ready\u2026';
  pickerReady = false;
  updatePicker();
  $('picker').showModal();
  grid.querySelector('input')?.focus();
  try {
    const files = await prepareAll();
    if (!$('picker').open) return;
    pickerUrls = files.map((f) => URL.createObjectURL(f));
    grid.querySelectorAll('img').forEach((img, i) => { img.src = pickerUrls[i]; });
    pickerReady = true;
    updatePicker();
  } catch (e) {
    console.error(e);
    go.textContent = "Sorry, the cards couldn't be made";
  }
}

async function sharePicked() {
  // Off until this share or download is over, before anything awaits: a
  // second tap would start a second share (and fall through to downloads).
  const go = $('picker-go');
  if (go.disabled) return;
  go.disabled = true;
  const picked = pickedIndexes();
  const files = (await prepareAll()).filter((_, i) => picked.includes(i));
  if (shareMode === 'share') {
    try {
      await navigator.share({ files, title: `My ${state.year} Flight Path` });
      track('share_cards');
      $('picker').close();
      return;
    } catch (e) {
      // Closed the share sheet (keep the picks), or a share already running.
      if (e.name === 'AbortError' || e.name === 'InvalidStateError') {
        go.disabled = false;
        return;
      }
      console.error(e);
    }
  }
  // Desktop, or a share that failed: one download per card, spaced out so
  // browsers don't drop any.
  for (const f of files) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    await new Promise((r) => setTimeout(r, 250));
  }
  track('share_cards');
  $('picker').close();
  $('share-all').textContent = 'Downloaded. Drag them into Discord';
  setTimeout(updateShareAll, 3000);
}

function flash(text) {
  const btn = $('share');
  btn.textContent = text;
  clearTimeout(flash.timer);
  flash.timer = setTimeout(() => { btn.textContent = SHARE_LABEL; }, 2400);
}

async function downloadCard() {
  try {
    const blob = await cardImage(state.cards[state.index]);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName();
    a.click();
    track('share_card');
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } catch (e) {
    console.error(e);
    alert("Sorry, that card couldn't be saved as an image. A screenshot works too.");
  }
}

async function shareCard() {
  const frame = state.cards[state.index];
  if (shareMode === 'share') {
    try {
      const blob = await cardImage(frame);
      await navigator.share({ files: [new File([blob], fileName(), { type: 'image/png' })], title: `My ${state.year} Flight Path` });
      track('share_card');
    } catch (e) {
      if (e.name === 'AbortError') return; // closed the share sheet
      // The tap "expired" while the image was still being made. It's ready now.
      if (e.name === 'NotAllowedError') return flash('Ready, tap again');
      console.error(e);
      downloadCard();
    }
  } else if (shareMode === 'copy') {
    try {
      // Handing ClipboardItem the pending image keeps the click's permission.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': cardImage(frame) })]);
      track('share_card');
      flash('Copied! Paste in Discord');
    } catch (e) {
      console.error(e);
      downloadCard();
    }
  } else {
    downloadCard();
  }
}

// Accepts the zip eBird emails or the CSV inside it.
// Big exports take a few seconds on a phone, so the drop zone says so.
function setBusy(busy) {
  $('drop').classList.toggle('busy', busy);
  fx.wobble(busy ? 2 : 0);
  $('drop').querySelector('strong').textContent = busy ? 'Reading your checklists\u2026' : 'Drop your eBird zip here';
  $('drop').querySelector('span').textContent = busy ? 'Big exports can take a few seconds.' : 'or tap to choose it. The CSV inside works too.';
}

async function readFile(file) {
  // While the egg hatches, a second file waits its turn (drop it again after).
  if (!file || fx.busy) return;
  showError('');
  setBusy(true);
  // Let the busy message paint before the heavy work starts.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = isZip(bytes) ? await csvFromZip(bytes) : new TextDecoder('utf-8').decode(bytes);
    load(text);
  } catch (e) {
    showError(e.message || "That file couldn't be read.");
  } finally {
    setBusy(false);
  }
}

$('file').addEventListener('change', (e) => { fx.unlock(); readFile(e.target.files[0]); });
$('drop').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); }
});
$('drop').addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.add('over'); fx.wobble(1); });
$('drop').addEventListener('dragleave', () => { $('drop').classList.remove('over'); fx.wobble(0); });
$('drop').addEventListener('pointerenter', () => fx.wobble(1));
$('drop').addEventListener('pointerleave', () => { if (!$('drop').classList.contains('busy')) fx.wobble(0); });
$('drop').addEventListener('drop', (e) => {
  e.preventDefault();
  fx.unlock();
  $('drop').classList.remove('over');
  readFile(e.dataTransfer.files[0]);
});
$('demo').addEventListener('click', async () => {
  if (fx.busy) return;
  fx.unlock();
  const res = await fetch('samples/demo.csv');
  load(await res.text(), 'demo_opened');
});
// Share this deck: a link that rebuilds these cards. Phones get the share
// sheet; elsewhere the link is copied.
async function deckLink() {
  return `${location.origin}${location.pathname}${await deckHash(state.packed)}`;
}

function flashLink(text) {
  const btn = $('share-link');
  btn.textContent = text;
  clearTimeout(flashLink.timer);
  flashLink.timer = setTimeout(() => { btn.textContent = 'Share deck'; }, 4000);
}

async function shareLink() {
  const url = await deckLink();
  try {
    if (touchFirst && navigator.share) {
      await navigator.share({ url, title: `My ${state.year} Flight Path` });
      track('share_link');
      return;
    }
    await navigator.clipboard.writeText(url);
    track('share_link');
    flashLink('Link copied. Anyone with it can see these cards');
  } catch (e) {
    if (e.name === 'AbortError') return;
    console.error(e);
    flashLink("Couldn't copy the link");
  }
}

// Opens a deck from a link's #deck=… part, if it has one.
async function openSharedDeck() {
  const payload = hashPayload(location.hash);
  if (!payload) return;
  try {
    state.packed = await decodeDeck(payload);
    const deck = unpack(state.packed);
    state.shared = true;
    $('back').innerHTML = '&larr; Make your own';
    $('shared-note').hidden = false;
    $('year-picker').hidden = true;
    // With effects on, a shared deck opens on "tap the egg" first.
    if (fx.needsGate) await fx.gate(deck.stats);
    await fx.hatch(deck.stats, () => {
      $('upload').hidden = true;
      $('gate').hidden = true;
      $('deck').hidden = false;
      renderDeck(deck);
      track('shared_deck_opened');
      $('next').focus();
    });
  } catch (e) {
    console.error(e);
    showError("That deck link didn't open. It may have been cut off when it was copied. Ask for it again, or make your own below.");
  }
}

$('share-link').addEventListener('click', shareLink);
$('back').addEventListener('click', () => {
  if (state.shared) {
    // Leaving a shared deck drops the link, so a reload lands on the upload page.
    history.replaceState(null, '', location.pathname + location.search);
    state.shared = false;
    $('back').innerHTML = '&larr; Start over';
    $('shared-note').hidden = true;
  }
  $('deck').hidden = true;
  $('upload').hidden = false;
  // After the upload screen shows, so the new egg can measure its nest.
  fx.resetForUpload();
  $('file').value = '';
  $('drop').focus();
});
$('year').addEventListener('change', (e) => {
  state.year = Number(e.target.value);
  render();
  fx.resizeFlock(state.stats.species);
});
$('prev').addEventListener('click', () => go(-1));
$('next').addEventListener('click', () => go(1));
$('share').textContent = SHARE_LABEL;
$('download').hidden = shareMode === 'download';
$('share').addEventListener('click', shareCard);
$('download').addEventListener('click', downloadCard);
$('share-all').addEventListener('click', openPicker);
$('picker-grid').addEventListener('change', updatePicker);
$('picker-go').addEventListener('click', sharePicked);
$('picker-cancel').addEventListener('click', () => $('picker').close());
$('picker').addEventListener('close', () => {
  pickerUrls.forEach((u) => URL.revokeObjectURL(u));
  pickerUrls = [];
});
$('replay').addEventListener('click', () => {
  const ctl = state.cards[state.index].mapCtl;
  if (ctl) playMap(ctl);
});
$('stage').addEventListener('click', (e) => {
  // A tap during the flight skips to its end instead of leaving the card.
  const ctl = state.cards[state.index].mapCtl;
  if (ctl?.running) { ctl.skip(); return; }
  const r = $('stage').getBoundingClientRect();
  go(e.clientX - r.left < r.width / 3 ? -1 : 1);
});
document.addEventListener('keydown', (e) => {
  if ($('deck').hidden || $('picker').open) return;
  if (e.key === 'ArrowRight') go(1);
  if (e.key === 'ArrowLeft') go(-1);
});
window.addEventListener('resize', () => { fit(); fx.onResize(); });
openSharedDeck();
