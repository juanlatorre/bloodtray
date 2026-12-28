// How BloodTray's own pages talk to the app: requests go out through one WebKit message handler, and
// the app calls window.bloodtray(name, value) to push state. Loaded before each page's script.
;(() => {
  const post = (op, args = {}) =>
    window.webkit?.messageHandlers.bloodtray.postMessage(JSON.stringify({ op, ...args }))
  const listeners = {}
  const on = (name) => (callback) => {
    listeners[name] = callback
    post('ready', { text: name }) // the app answers with the current state
  }
  window.bloodtray = (name, value) => listeners[name]?.(value)

  // Sidebar and top row (index.html)
  window.tray = {
    onState: on('state'),
    select: (id) => post('select-account', { id }),
    add: () => post('add-account'),
    accountMenu: (id) => post('account-menu', { id }),
    accountTooltip: (tip) => (tip ? post('account-tooltip', tip) : post('account-tooltip-hide')),
    donate: () => post('donate'),
    openApp: (app) => post('open-app', { id: app }),
    selectTab: (tab) => post('select-tab', { id: tab }),
    closeTab: (tab) => post('close-tab', { id: tab }),
    updateOpen: () => post('update-open'),
    updateDismiss: () => post('update-dismiss'),
    dragWindow: () => post('drag-window'),
    zoomWindow: () => post('zoom-window'),
  }

  // Settings window (settings.html)
  window.settings = {
    onState: on('settings-state'),
    setNotifications: (on) => post('set-notifications', { on }),
    setAccountNotify: (id, on) => post('set-account-notify', { id, on }),
    testNotification: () => post('test-notification'),
  }

  // Find-on-page bar (findbar.html)
  window.findbar = {
    query: (text) => post('find-query', { text }),
    step: (forward) => post('find-step', { on: forward }),
    close: () => post('find-close'),
    onCount: on('find-count'),
    onFocus: on('find-focus'),
  }

  // WebKit's own menu (Reload, Back…) makes no sense on the app's chrome
  window.addEventListener('contextmenu', (event) => event.preventDefault())
})()
