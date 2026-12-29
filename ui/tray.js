// The main window's page: accounts, the active account's tabs, Google's apps.
const $ = (id) => document.getElementById(id)

const ICONS = {
  gmail: '<rect x="2.5" y="4" width="13" height="10" rx="2"/><path d="m3 5.5 6 4.5 6-4.5"/>',
  calendar: '<rect x="3" y="4" width="12" height="11" rx="2"/><path d="M3 7.5h12M6.25 2.5v3M11.75 2.5v3"/>',
  meet: '<rect x="2" y="5" width="9.5" height="8" rx="2"/><path d="m11.5 8.2 4-2.2v6l-4-2.2"/>',
  drive: '<path d="M7 3h4l5 8.5-2 3.5H4l-2-3.5zM7 3l5 8.5M11 3l-5 8.5M2 11.5h14" />',
  docs: '<path d="M4 4a1.5 1.5 0 0 1 1.5-1.5h5L14 6v8a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 4 14zM6.5 8h5M6.5 10.5h5M6.5 13H9"/>',
  sheets: '<rect x="3" y="3" width="12" height="12" rx="2"/><path d="M3 7h12M3 11h12M7.5 7v8"/>',
  slides: '<rect x="2.5" y="3.5" width="13" height="9" rx="1.5"/><path d="M9 12.5V15M6.5 15.5h5M7.8 6.2v3.6l3-1.8z"/>',
  close: '<path d="m4.5 4.5 9 9M13.5 4.5l-9 9"/>',
}
const APPS = { calendar: 'Calendar', meet: 'Meet', drive: 'Drive', docs: 'Docs', sheets: 'Sheets', slides: 'Slides' }

/** An element with the given class, attributes and children. */
function el(tag, className = '', attributes = {}, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  node.append(...children)
  return node
}

function icon(name) {
  const holder = document.createElement('template')
  holder.innerHTML = `<svg viewBox="0 0 18 18" aria-hidden="true">${ICONS[name]}</svg>`
  return holder.content.firstChild
}

function press(node, action) {
  node.addEventListener('click', action)
  return node
}

let isCompact = false

/** In the compact rail a name shows beside its button: the app draws it, above the mail. */
function named(node, text) {
  node.addEventListener('mouseenter', () => {
    if (!isCompact) return
    const box = node.getBoundingClientRect()
    tray.showName(text, box.top + box.height / 2)
  })
  node.addEventListener('mouseleave', tray.hideName)
  return node
}

function count(account) {
  if (account.authError) {
    return el('span', 'count alert', { title: 'The session expired' }, isCompact ? '!' : 'Sign in')
  }
  return account.unread ? el('span', 'count', {}, account.unread > 99 ? '99+' : `${account.unread}`) : ''
}

function accountRow(account, position) {
  const label = account.email ?? account.name
  const [name, domain] = account.email ? account.email.split('@') : [account.name, 'Waiting for sign-in']
  const face = el('span', 'face', { style: `--color:${account.color}` }, label[0].toUpperCase())
  if (account.photoUrl) {
    const photo = el('img', '', { src: account.photoUrl, alt: '', referrerpolicy: 'no-referrer' })
    photo.addEventListener('error', () => photo.remove()) // the initial is underneath
    face.append(photo)
  }
  const row = el('button', account.active ? 'account on' : 'account', { 'aria-label': `${label}, ${account.unread} unread` },
    face, el('span', 'who', {}, el('strong', '', {}, name), el('small', '', {}, domain)), count(account))
  if (account.active) row.setAttribute('aria-current', 'true')
  if (!isCompact) row.title = position < 9 ? `${label} (⌘${position + 1})` : label
  row.addEventListener('contextmenu', () => tray.accountMenu(account.id))
  return named(press(row, () => tray.selectAccount(account.id)), label)
}

function tabRow(tab, activeId) {
  const isInbox = tab.app === 'gmail'
  const label = isInbox ? 'Inbox' : (tab.title ?? APPS[tab.app])
  const open = named(press(el('button', 'open', { 'aria-label': label }, icon(tab.app), el('span', '', {}, label)), () => tray.selectTab(tab.id)), label)
  if (!isCompact) open.title = label
  const row = el('div', tab.id === activeId ? 'tab on' : 'tab', {}, open)
  if (!isInbox) {
    row.classList.add('closable')
    row.append(press(el('button', 'close', { title: `Close ${label}`, 'aria-label': `Close ${label}` }, icon('close')), () => tray.closeTab(tab.id)))
  }
  return row
}

function setWidth(width) {
  document.documentElement.style.setProperty('--wide', `${width}px`)
}

let drawn = ''

tray.onState((state) => {
  // The state comes with every poll: drawing the same again would drop a hover or a pressed button
  const key = JSON.stringify(state)
  if (key === drawn) return
  drawn = key

  isCompact = state.compact
  tray.hideName()
  document.documentElement.classList.toggle('compact', isCompact)
  setWidth(state.rail)
  $('fold').title = isCompact ? 'Show names (⌃⌘S)' : 'Show faces only (⌃⌘S)'

  const list = $('accounts')
  const scrolled = list.scrollTop
  list.replaceChildren(...state.accounts.flatMap((account, i) => {
    const row = accountRow(account, i)
    if (!account.active || !state.tabs || state.tabs.open.length < 2) return [row]
    return [row, el('div', 'tabs', {}, ...state.tabs.open.map((tab) => tabRow(tab, state.tabs.active)))]
  }))
  list.scrollTop = scrolled

  const hasAccounts = state.accounts.length > 0
  document.documentElement.classList.toggle('empty', !hasAccounts)
  $('welcome').hidden = hasAccounts
  $('update').hidden = !state.update
  if (state.update) {
    const { version, ready } = state.update
    $('update').querySelector('strong').textContent = `BloodTray ${version} is ${ready ? 'ready' : 'out'}`
    $('update').querySelector('small').textContent = ready ? 'Restart to update' : 'See what’s new or download it'
  }
})

for (const [app, name] of Object.entries(APPS)) {
  const label = `Google ${name}`
  $('apps').append(named(press(el('button', '', { title: label, 'aria-label': label }, icon(app)), () => tray.openApp(app)), label))
}
press($('add'), tray.addAccount)
press($('first'), tray.addAccount)
press($('fold'), tray.toggleCompact)
press($('update').querySelector('.go'), tray.openUpdate)
press($('update').querySelector('.close'), tray.dismissUpdate).append(icon('close'))

// The rail's edge: drag it to size the rail, past the names to keep only the faces; a double click
// goes back to the usual width
const USUAL = 232
const grip = $('grip')
tray.onRail(setWidth)
grip.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return
  // Held by where it was grabbed, so that the edge does not jump under the pointer
  const offset = grip.getBoundingClientRect().right - event.clientX
  let x = null
  let frame = 0
  const move = (moved) => {
    x = moved.clientX + offset
    frame ||= requestAnimationFrame(() => {
      frame = 0
      tray.dragRail(x, false)
    })
  }
  const drop = () => {
    cancelAnimationFrame(frame)
    grip.classList.remove('held')
    grip.removeEventListener('pointermove', move)
    if (x !== null) tray.dragRail(x, true)
  }
  grip.setPointerCapture(event.pointerId)
  grip.classList.add('held')
  grip.addEventListener('pointermove', move)
  grip.addEventListener('lostpointercapture', drop, { once: true })
})
grip.addEventListener('dblclick', () => tray.dragRail(USUAL, true))

// The tray moves the window wherever there is no button; a double click zooms it
document.addEventListener('mousedown', (event) => {
  if (event.button !== 0 || event.target.closest('button, #grip')) return
  event.preventDefault()
  if (event.detail === 1) tray.dragWindow()
  else if (event.detail === 2) tray.zoomWindow()
})
