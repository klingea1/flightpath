# Share picker: choose which cards to share (short design)

Date: 2026-12-20. Approved in chat.

## Why
"Share all N cards" on the last card never works on Android when the deck has more than
10 cards: Chrome rejects a share of more than 10 files with `NotAllowedError`, which the
app reads as an expired tap and shows "Ready, tap again" forever. Discord also takes at
most 10 attachments per message. Rendering images inside the tap was the other cause of
that message.

## Goals
- The last-card button opens a picker where the user ticks which cards to share, max 10
  in share mode.
- Sharing from the picker always works on the first tap.
- Same picker on desktop (download / copy modes), with no limit there.

## Non-goals
- Sharing more than 10 in batches. Changing single-card Share or Download.

## Approaches
- **Picker dialog (chosen, user's call):** user decides what goes to Discord; fits both limits.
- Batches of 10: rejected by the user in favour of choosing.
- Download fallback on phones: loses the share sheet.

## Design
- Button label: "Share cards…" (share mode) or "Download cards…" (otherwise). Still only on
  the last card.
- Opens a native `<dialog>` (showModal): grid of card thumbnails, each a labelled checkbox
  ("Card 3 of 14"); thumbnails are the PNGs `prepareAll` already renders.
- Default ticks: all if the deck has ≤ 10; otherwise the cover, the next 8 cards in deck
  order, and the summary card (last).
- Counter "7 of 10 selected" (share mode) / "7 selected". At the limit, unticked boxes are
  disabled until one is unticked.
- Primary button "Share 7 cards" / "Download 7 cards", disabled at 0 selected and while
  images are still rendering ("Getting cards ready…"). Cancel and Esc close.
- Files keep deck numbering (`flight-path-2026-03.png`) so order survives.
- Share failure falls back as today (download); `NotAllowedError` no longer gets the
  "Ready, tap again" text since images are ready before the tap.

## Left to the builder
- Dialog styling within the existing palette; layout at ~375px (3-column grid) and wide.
- Selection logic as a small pure function with unit tests (`node --test`).
- Effects never inside `.card`; the dialog lives outside the stage.
