// Rules for the "Share cards…" picker on the last card.
// Phones' share sheets (and Discord) take at most 10 files at once.
export const SHARE_LIMIT = 10;

// Cards ticked when the picker opens: all of them if they fit, otherwise the
// cover, the cards right after it, and the summary (always the last card).
export function defaultSelection(count, limit) {
  const all = Array.from({ length: count }, (_, i) => i);
  if (count <= limit) return all;
  return [...all.slice(0, limit - 1), count - 1];
}

export function atLimit(selected, limit) {
  const n = selected instanceof Set ? selected.size : selected.length;
  return n >= limit;
}

export function countLabel(n, limit) {
  return Number.isFinite(limit) ? `${n} of ${limit} selected` : `${n} selected`;
}

export function actionLabel(n, share) {
  return `${share ? 'Share' : 'Download'} ${n} ${n === 1 ? 'card' : 'cards'}`;
}
