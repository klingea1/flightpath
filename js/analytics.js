// Counts visits and a few actions with Google Analytics, on the live site only.
//
// A deck link carries a whole deck after the "#", and Google's script would
// read the full address by default. So it is always given a cleaned one, and
// events are bare names with no data attached. Keep "Enhanced measurement"
// off for this stream in GA: it reads addresses by itself.

export const MEASUREMENT_ID = 'G-C9E8BWZ3PB';
const LIVE_HOST = 'klingea1.github.io';
const EVENTS = new Set(['deck_made', 'demo_opened', 'shared_deck_opened', 'share_card', 'share_cards', 'share_link']);

// The page's address without the deck, keeping only campaign (utm_) tags.
export function cleanUrl(loc) {
  const kept = [...new URLSearchParams(loc.search)].filter(([k]) => k.startsWith('utm_'));
  const query = new URLSearchParams(kept).toString();
  return `${loc.origin}${loc.pathname}${query ? `?${query}` : ''}`;
}

// Returns track(name). If Google is blocked, calls just pile up unread.
export function createAnalytics(win, doc) {
  if (win.location.hostname !== LIVE_HOST) return () => {};
  win.dataLayer = win.dataLayer || [];
  // Google's script only reads `arguments` objects, not arrays.
  function gtag() { win.dataLayer.push(arguments); }
  gtag('consent', 'default', {
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted',
  });
  // Order matters: this tag sends its page view as soon as it sees 'js', before
  // it reads config, so the clean address must already be set by then.
  gtag('set', {
    page_location: cleanUrl(win.location),
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  gtag('js', new Date());
  gtag('config', MEASUREMENT_ID);
  const script = doc.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  doc.head.append(script);
  return (name) => { if (EVENTS.has(name)) gtag('event', name); };
}
