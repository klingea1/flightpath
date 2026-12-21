# Share Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace "Share all N cards" with a picker dialog that shares up to 10 chosen cards.

**Architecture:** Selection rules live in a pure module `js/picker.js` (unit-tested). `app.js` builds a native `<dialog>` from the PNGs `prepareAll()` already renders and shares/downloads the ticked files.

**Tech Stack:** Plain HTML + ES modules, `node --test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-20-share-picker-design.md`

## Global Constraints

- Share-mode limit: `SHARE_LIMIT = 10`. Download/copy modes: no limit.
- Button label on the last card: "Share cards…" (share mode) / "Download cards…" (otherwise).
- Counter: "7 of 10 selected" (share mode) / "7 selected" (otherwise).
- Primary button: "Share 7 cards" / "Download 7 cards" ("1 card" singular); while images render: "Getting cards ready…", disabled; disabled at 0 selected.
- File names unchanged: `fileName(i)` → `flight-path-<year>-NN.png`.
- Dialog lives outside `.card` and the stage. Relative paths only. No new dependencies.

## Review Focus

- Deck of exactly 10 or fewer cards: all ticked, no box disabled (Task 1 test).
- Deck of 11+: cover, next 8, and the last card ticked; never more than 10 (Task 1 test).
- Unticking at the limit re-enables the unticked boxes (Task 1 `atLimit` test).
- Download/copy mode: no limit, all ticked by default (Task 1 test with `limit = Infinity`).
- Reopening the dialog after a year change: thumbnails and ticks reflect the new deck, not the old one (Task 2 manual check; `allImages` is reset where the deck is rebuilt).

---

### Task 1: Selection rules

**Files:**
- Create: `js/picker.js`
- Test: `test/picker.test.js`

**Interfaces:**
- Produces:
  - `export const SHARE_LIMIT = 10`
  - `defaultSelection(count: number, limit: number) -> number[]` — sorted card indexes ticked on open.
  - `atLimit(selected: Set<number>|number[], limit: number) -> boolean`
  - `countLabel(n: number, limit: number) -> string` — counter text.
  - `actionLabel(n: number, share: boolean) -> string` — primary button text.

- [ ] **Step 1: Write the failing tests** in `test/picker.test.js`:

```js
test('small decks tick every card', () => {
  assert.deepEqual(defaultSelection(7, 10), [0,1,2,3,4,5,6]);
  assert.deepEqual(defaultSelection(10, 10), [0,1,2,3,4,5,6,7,8,9]);
});
test('big decks tick cover, next 8, and the summary', () => {
  assert.deepEqual(defaultSelection(15, 10), [0,1,2,3,4,5,6,7,8,14]);
});
test('no limit ticks everything', () => {
  assert.equal(defaultSelection(15, Infinity).length, 15);
});
test('atLimit', () => {
  assert.equal(atLimit(new Set([0,1,2,3,4,5,6,7,8,9]), 10), true);
  assert.equal(atLimit([0,1], 10), false);
  assert.equal(atLimit([0,1,2], Infinity), false);
});
test('labels', () => {
  assert.equal(countLabel(7, 10), '7 of 10 selected');
  assert.equal(countLabel(7, Infinity), '7 selected');
  assert.equal(actionLabel(7, true), 'Share 7 cards');
  assert.equal(actionLabel(1, false), 'Download 1 card');
});
```

- [ ] **Step 2: Run** `node --test test/picker.test.js` — expect FAIL (module not found).
- [ ] **Step 3: Implement** the four exports in `js/picker.js`. `defaultSelection`: if `count <= limit` all indexes; else `0..limit-2` plus `count-1`.
- [ ] **Step 4: Run** `npm test` — expect all PASS.
- [ ] **Step 5: Commit** `Add share picker selection rules`.

### Task 2: Picker dialog

**Files:**
- Modify: `index.html` (add `<dialog id="picker">` after `#deck`), `js/app.js` (`updateShareAll`, replace `shareAll`, wire dialog), `css/style.css` (dialog styles near `#share-all`), `README.md` (Share all section, if it describes it).

**Interfaces:**
- Consumes: Task 1 exports; existing `prepareAll() -> Promise<File[]>`, `fileName(i)`, `shareMode`, `state`.

Markup (exact copy):

```html
<dialog id="picker" aria-labelledby="picker-title">
  <form method="dialog">
    <h2 id="picker-title">Pick cards to share</h2>
    <p id="picker-count" aria-live="polite"></p>
    <div id="picker-grid" class="picker-grid"></div>
    <div class="picker-actions">
      <button value="cancel" class="link-button">Cancel</button>
      <button id="picker-go" type="button" disabled>Getting cards ready…</button>
    </div>
  </form>
</dialog>
```

Title is "Pick cards to download" when not in share mode.

- [ ] **Step 1:** `updateShareAll` sets label to "Share cards…" / "Download cards…" (keeps the `prepareAll()` warm-up).
- [ ] **Step 2:** `openPicker()` on `#share-all` click: fills `#picker-grid` with one `<label class="picker-item">` per card containing `<input type="checkbox" value="i">`, an `<img alt="">` and visually-hidden text "Card i+1 of n"; ticks `defaultSelection(n, limit)` where `limit = shareMode === 'share' ? SHARE_LIMIT : Infinity`; `showModal()`. Then awaits `prepareAll()`, sets each `img.src` to an object URL of its file (revoke on dialog `close`), and enables `#picker-go`. On `change`, update counter, disable unticked boxes when `atLimit`, and set `#picker-go` text/disabled via `actionLabel`.
- [ ] **Step 3:** `#picker-go` click: `files = (await prepareAll()).filter(ticked)` (already resolved, so the tap keeps its activation); share mode → `navigator.share({ files, title })`, close on success or `AbortError`; any other error or non-share mode → the existing spaced download loop, then close. Remove the "Ready, tap again" branch from share-all (keep the single-card one).
- [ ] **Step 4:** Reset `allImages = null` wherever the deck is rebuilt (year change / start over) if not already done — check where `state.cards` is reassigned.
- [ ] **Step 5:** CSS: dialog on `var(--panel)`, `color: var(--ink)`, max-width 560px, `::backdrop` dimmed; grid 3 columns at 375px, 4 above 520px; thumbnails 4:5 (`aspect-ratio: 1080/1350`); ticked items get a 3px `var(--accent)` outline; disabled items `opacity: .4`; `#picker-go` styled like `#share-all`; visible `:focus-visible` rings.
- [ ] **Step 6: Verify** `npm test` passes; `npm start`, load demo data at 375px and desktop width, go to last card, open picker: thumbnails appear, counter and limit behave, Esc/Cancel close, Download downloads only ticked files; change year and reopen (Review Focus 5). Run `node tools/check-cards.mjs <scratch>/cards` to confirm cards unchanged.
- [ ] **Step 7: Commit** `Pick which cards to share from the last card`.
