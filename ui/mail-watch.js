// Runs beside every page in a world of its own: the page sees neither this nor the app's message
// handler.
;(() => {
  const post = (message) =>
    window.webkit.messageHandlers.bloodtrayPage.postMessage(JSON.stringify(message))
  document.addEventListener('bloodtray-print', () => post({ op: 'print' }))
  // Requests for a passkey, from mail-page.js
  document.addEventListener('bloodtray-passkey', (event) => post({ op: 'passkey', text: event.detail }))
  document.addEventListener('bloodtray-passkey-cancel', (event) => post({ op: 'passkey-cancel', text: event.detail }))
  // What the pointer is on, for the app's additions to WebKit's right-click menu
  window.addEventListener(
    'contextmenu',
    (event) => {
      const path = event.composedPath()
      const link = path.find((node) => node instanceof HTMLAnchorElement && node.href)
      const image = path.find((node) => node instanceof HTMLImageElement)
      post({ op: 'context', link: link?.href ?? '', image: image?.currentSrc ?? '' })
    },
    { capture: true },
  )
})()
