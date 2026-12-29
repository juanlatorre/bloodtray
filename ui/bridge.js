// How the app's own pages talk to it. Requests go out through one WebKit message handler, and the
// app calls window.bloodtray(name, value) to push state. Loaded before each page's script.
const { tray, settings, findbar } = (() => {
  const send = (op, more) => window.webkit?.messageHandlers.bloodtray.postMessage(JSON.stringify({ op, ...more }))
  const listeners = {}
  const listen = (name) => (listener) => {
    listeners[name] = listener
    send('ready', { text: name }) // the app answers with the current state
  }
  window.bloodtray = (name, value) => listeners[name]?.(value)

  // WebKit's own menu (Reload, Back…) makes no sense here
  document.addEventListener('contextmenu', (event) => event.preventDefault())

  return {
    // The main window (index.html)
    tray: {
      onState: listen('state'),
      onRail: (listener) => void (listeners.rail = listener),
      addAccount: () => send('add-account'),
      selectAccount: (id) => send('select-account', { id }),
      accountMenu: (id) => send('account-menu', { id }),
      showName: (text, y) => send('show-name', { text, y }),
      hideName: () => send('hide-name'),
      appsMenu: (x, y) => send('apps-menu', { x, y }),
      openSettings: () => send('open-settings'),
      selectTab: (id) => send('select-tab', { id }),
      closeTab: (id) => send('close-tab', { id }),
      openUpdate: () => send('update-open'),
      dismissUpdate: () => send('update-dismiss'),
      toggleCompact: () => send('toggle-compact'),
      dragRail: (x, on) => send('drag-rail', { x, on }),
      dragWindow: () => send('drag-window'),
      zoomWindow: () => send('zoom-window'),
    },
    // settings.html
    settings: {
      onState: listen('settings-state'),
      reportIssue: () => send('report-issue'),
      fit: (y) => send('fit-settings', { y }),
      setNotifications: (on) => send('set-notifications', { on }),
      setAccountNotify: (id, on) => send('set-account-notify', { id, on }),
      testNotification: () => send('test-notification'),
      toggleCompact: () => send('toggle-compact'),
      setUpdateCheck: (on) => send('set-update-check', { on }),
    },
    // findbar.html
    findbar: {
      search: (text) => send('find-query', { text }),
      step: (isForward) => send('find-step', { on: isForward }),
      close: () => send('find-close'),
      onCount: listen('find-count'),
      onFocus: listen('find-focus'),
    },
  }
})()
