// Runs in the page itself, before its scripts. WebKit ignores window.print() inside an app, so it
// is handed to the app (mail-watch.js listens). A frame can't be printed on its own: it opens as a
// window, where it can.
if (location.hostname !== 'accounts.google.com') {
  window.print =
    window === window.top
      ? () => void document.dispatchEvent(new Event('bloodtray-print'))
      : () => void window.open(location.href)
}
