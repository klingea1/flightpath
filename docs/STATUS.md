# Status: 2026-12-20

## Where things stand
- `main`: PRs #1–#17 merged and deployed. #17 replaced "Share all" on the last card with a picker of up to 10 cards: Android's share sheet refuses more than 10 files, so Share all was stuck on "Ready, tap again".
- Earlier work: the hatch, flock, scenes and sounds; the Summary connecting the dots; the place-free top-birds quip; the dawn chorus only at dawn.
- No open branches.
- r1 in the scratch regression scripts is timing-flaky on a loaded machine. One unreproduced run of the fade-zone check showed bright birds inside the card's right edge; watch for it.

## Next step
- The owner tries Share cards… on the phone (not yet tested on a real Android device). Act on what they report.

## Waiting on the user
- From `HANDOFF.md`: Muscovy Duck counting, December beta testers.

## Open items
- Picker minors from the final review (in PR #17): overlapping opens during a pending render can leak one set of thumbnail URLs; unused `const n` in `updateShareAll`.
- The picker's fixes were checked by scripted browser runs. There's no DOM test harness, so CI doesn't cover them.
- Design critique P2s (card alignment, shared palette) are still open. axe has no script; run it by hand (now including the picker dialog).

## Left running
- Nothing.
