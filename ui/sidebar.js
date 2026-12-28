const accountsEl = document.getElementById('accounts')
const tabsEl = document.getElementById('tabs')
const emptyEl = document.getElementById('empty-state')
const updateEl = document.getElementById('update')
const updateGoEl = document.getElementById('update-go')

document.getElementById('add').addEventListener('click', () => window.tray.add())
document.getElementById('donate').addEventListener('click', () => window.tray.donate())
document.getElementById('update-close').addEventListener('click', () => window.tray.updateDismiss())
updateGoEl.addEventListener('click', () => window.tray.updateOpen())

const appButtons = ['calendar', 'meet', 'drive', 'docs', 'sheets', 'slides'].map((app) => {
  const button = document.getElementById(`open-${app}`)
  button.addEventListener('click', () => window.tray.openApp(app))
  return button
})

// The bars move the window, except on their buttons; a double click zooms it
for (const bar of [document.getElementById('topbar'), document.getElementById('sidebar')]) {
  bar.addEventListener('mousedown', (event) => {
    if (event.button !== 0 || event.target.closest('button, #update')) return
    event.preventDefault()
    if (event.detail === 2) window.tray.zoomWindow()
    else if (event.detail === 1) window.tray.dragWindow()
  })
}

window.tray.onState((state) => {
  updateEl.classList.toggle('hidden', !state.update)
  if (state.update) {
    updateGoEl.textContent = `Update to ${state.update.version}`
    updateGoEl.title = `BloodTray ${state.update.version} is available — download or see the release notes`
  }

  accountsEl.textContent = ''
  for (const account of state.accounts) accountsEl.appendChild(avatar(account))

  const active = state.accounts.find((a) => a.active)
  renderTabs(active ? (active.email ?? active.name) : '', state.tabs)
  emptyEl.style.display = state.accounts.length ? 'none' : 'flex'
  // App shortcuts only make sense with an account to open them for
  for (const button of appButtons) button.classList.toggle('hidden', !active)
})

function avatar(account) {
  const button = document.createElement('button')
  button.className = 'avatar' + (account.active ? ' active' : '')
  button.style.setProperty('--color', account.color)
  button.setAttribute('aria-label', account.email ?? account.name)
  button.textContent = (account.email ?? account.name).charAt(0).toUpperCase()
  if (account.photoUrl) {
    const img = document.createElement('img')
    img.className = 'avatar-img'
    img.referrerPolicy = 'no-referrer'
    img.src = account.photoUrl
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
  button.addEventListener('contextmenu', () => window.tray.accountMenu(account.id))
  // Instant identification on hover: a floating tooltip next to the avatar (a DOM tooltip would be
  // covered by the Gmail view, and the built-in title one is too slow)
  button.addEventListener('mouseenter', () => {
    const rect = button.getBoundingClientRect()
    window.tray.accountTooltip({
      text: account.email ?? account.name,
      y: rect.top + rect.height / 2,
    })
  })
  button.addEventListener('mouseleave', () => window.tray.accountTooltip(null))
  return button
}

const TAB_LABELS = {
  gmail: 'Gmail',
  calendar: 'Calendar',
  meet: 'Meet',
  drive: 'Drive',
  docs: 'Docs',
  sheets: 'Sheets',
  slides: 'Slides',
}

function renderTabs(accountTitle, tabs) {
  tabsEl.textContent = ''
  // Only the inbox open: plain account title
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
    // Document tabs carry the page title; the inbox and app home pages have fixed labels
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
