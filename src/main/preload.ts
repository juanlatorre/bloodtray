import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('tray', {
  onState: (callback: (state: unknown) => void) => {
    ipcRenderer.on('state', (_event, state) => callback(state))
  },
  select: (id: string) => ipcRenderer.send('select-account', id),
  add: () => ipcRenderer.send('add-account'),
  accountMenu: (id: string) => ipcRenderer.send('account-menu', id),
  accountTooltip: (payload: { text: string; y: number } | null) =>
    ipcRenderer.send('account-tooltip', payload),
  donate: () => ipcRenderer.send('donate'),
  openApp: (app: string) => ipcRenderer.send('open-app', app),
  selectTab: (tab: string) => ipcRenderer.send('select-tab', tab),
  closeTab: (tab: string) => ipcRenderer.send('close-tab', tab),
  updateOpen: () => ipcRenderer.send('update-open'),
  updateDismiss: () => ipcRenderer.send('update-dismiss'),
})

// API for the settings window (settings.html)
contextBridge.exposeInMainWorld('settings', {
  onState: (callback: (state: unknown) => void) => {
    ipcRenderer.on('settings-state', (_event, state) => callback(state))
  },
  setNotifications: (on: boolean) => ipcRenderer.send('set-notifications', on),
  setAccountNotify: (id: string, on: boolean) => ipcRenderer.send('set-account-notify', id, on),
  testNotification: () => ipcRenderer.send('test-notification'),
})

// API for the find-on-page bar (findbar.html, a small focusable child window)
contextBridge.exposeInMainWorld('findbar', {
  query: (text: string) => ipcRenderer.send('find-query', text),
  step: (forward: boolean) => ipcRenderer.send('find-step', forward),
  close: () => ipcRenderer.send('find-close'),
  onCount: (callback: (count: { active: number; total: number } | null) => void) => {
    ipcRenderer.on('find-count', (_event, count) => callback(count))
  },
  onFocus: (callback: () => void) => {
    ipcRenderer.on('find-focus', () => callback())
  },
})
