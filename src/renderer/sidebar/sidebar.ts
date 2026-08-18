interface AccountState {
  id: string
  name: string
  email: string | null
  color: string
  photoUrl: string | null
  unread: number
  authError: boolean
  active: boolean
  pending: boolean
}

type AppId = 'calendar' | 'meet' | 'drive' | 'docs' | 'sheets' | 'slides'

interface TabInfo {
  id: string
  app: 'gmail' | AppId
  // Document tabs carry the page title; gmail/app-home tabs use TAB_LABELS
  title: string | null
}

interface State {
  accounts: AccountState[]
  update: { version: string } | null
  tabs: { open: TabInfo[]; active: string } | null
}

interface TrayApi {
  onState: (callback: (state: State) => void) => void
  select: (id: string) => void
  add: () => void
  accountMenu: (id: string) => void
  accountTooltip: (payload: { text: string; y: number } | null) => void
  donate: () => void
  openApp: (app: AppId) => void
  selectTab: (tab: string) => void
  closeTab: (tab: string) => void
  updateOpen: () => void
  updateDismiss: () => void
}

declare global {
  interface Window {
    tray: TrayApi
  }
}

const accountsEl = document.getElementById('accounts') as HTMLElement
const tabsEl = document.getElementById('tabs') as HTMLElement
const emptyEl = document.getElementById('empty-state') as HTMLElement
const addEl = document.getElementById('add') as HTMLElement

addEl.addEventListener('click', () => window.tray.add())

const donateEl = document.getElementById('donate') as HTMLElement
donateEl.addEventListener('click', () => window.tray.donate())

const appButtons: [AppId, HTMLElement][] = (
  ['calendar', 'meet', 'drive', 'docs', 'sheets', 'slides'] as const
).map((app) => [app, document.getElementById(`open-${app}`) as HTMLElement])
for (const [app, button] of appButtons) {
  button.addEventListener('click', () => window.tray.openApp(app))
}

const updateEl = document.getElementById('update') as HTMLElement
const updateGoEl = document.getElementById('update-go') as HTMLElement
const updateCloseEl = document.getElementById('update-close') as HTMLElement
updateGoEl.addEventListener('click', () => window.tray.updateOpen())
updateCloseEl.addEventListener('click', () => window.tray.updateDismiss())

window.tray.onState((state) => {
  updateEl.classList.toggle('hidden', !state.update)
  if (state.update) {
    updateGoEl.textContent = `Update to ${state.update.version}`
    updateGoEl.title = `GTray ${state.update.version} is available — download or see the release notes`
  }

  accountsEl.textContent = ''
  for (const account of state.accounts) {
    const button = document.createElement('button')
    button.className = 'avatar' + (account.active ? ' active' : '')
    button.style.setProperty('--color', account.color)

    const initial = (account.email ?? account.name).charAt(0).toUpperCase()
    button.textContent = initial
    if (account.photoUrl) {
      const img = document.createElement('img')
      img.className = 'avatar-img'
      img.src = account.photoUrl
      img.referrerPolicy = 'no-referrer'
      // If the photo fails to load, the initial underneath stays visible
      img.addEventListener('error', () => img.remove())
      button.appendChild(img)
    }

    if (account.authError) {
      const warn = document.createElement('span')
      warn.className = 'warn'
      warn.title = 'Session expired: click to sign in again'
      button.appendChild(warn)
    } else if (account.unread > 0) {
      const badge = document.createElement('span')
      badge.className = 'badge'
      badge.textContent = account.unread > 99 ? '99+' : String(account.unread)
      button.appendChild(badge)
    }

    button.addEventListener('click', () => window.tray.select(account.id))
    button.addEventListener('contextmenu', (event) => {
      event.preventDefault()
      window.tray.accountMenu(account.id)
    })
    // Instant identification on hover: a native floating tooltip next to the
    // avatar (a DOM tooltip would be covered by the Gmail view, and the
    // built-in title one is too slow)
    button.addEventListener('mouseenter', () => {
      const rect = button.getBoundingClientRect()
      window.tray.accountTooltip({
        text: account.email ?? account.name,
        y: rect.top + rect.height / 2,
      })
    })
    button.addEventListener('mouseleave', () => window.tray.accountTooltip(null))
    accountsEl.appendChild(button)
  }

  const active = state.accounts.find((a) => a.active)
  renderTabs(active ? (active.email ?? active.name) : '', state.tabs)
  emptyEl.style.display = state.accounts.length ? 'none' : 'flex'
  // App shortcuts only make sense with an account to open them for
  for (const [, button] of appButtons) button.classList.toggle('hidden', !active)
})

const TAB_LABELS: Record<'gmail' | AppId, string> = {
  gmail: 'Gmail',
  calendar: 'Calendar',
  meet: 'Meet',
  drive: 'Drive',
  docs: 'Docs',
  sheets: 'Sheets',
  slides: 'Slides',
}

function renderTabs(accountTitle: string, tabs: State['tabs']): void {
  tabsEl.textContent = ''
  // Only the inbox open: plain account title, like before tabs existed
  if (!tabs || tabs.open.length <= 1) {
    const title = document.createElement('span')
    title.className = 'title'
    title.textContent = accountTitle
    tabsEl.appendChild(title)
    return
  }
  for (const tab of tabs.open) {
    const button = document.createElement('button')
    button.className = 'tab' + (tab.id === tabs.active ? ' active' : '')
    if (tab.app !== 'gmail') {
      const icon = document.createElement('img')
      icon.src = `${tab.app}.svg`
      icon.alt = ''
      button.appendChild(icon)
    }
    const text = tab.app === 'gmail' ? accountTitle : (tab.title ?? TAB_LABELS[tab.app])
    const label = document.createElement('span')
    label.className = 'label'
    label.textContent = text
    button.appendChild(label)
    button.title = text
    button.addEventListener('click', () => window.tray.selectTab(tab.id))
    if (tab.id !== 'gmail') {
      const close = document.createElement('span')
      close.className = 'close'
      close.textContent = '✕'
      close.title = `Close ${text}`
      close.addEventListener('click', (event) => {
        event.stopPropagation()
        window.tray.closeTab(tab.id)
      })
      button.appendChild(close)
    }
    tabsEl.appendChild(button)
  }
}

export {}
