import {
  app,
  BrowserWindow,
  clipboard,
  Menu,
  MenuItemConstructorOptions,
  Notification,
  Session,
  session,
  shell,
  WebContents,
  WebContentsView,
} from 'electron'
import * as fs from 'fs'
import * as path from 'path'

const GMAIL_PRELOAD = path.join(__dirname, 'gmail-preload.js')

export const SIDEBAR_WIDTH = 72
export const TOP_BAR_HEIGHT = 52

const GMAIL_URL = 'https://mail.google.com/mail/u/0/'

// Meet refuses to start calls under the Firefox disguise (even with a current
// version): Google can see server-side that the network fingerprint is
// Chromium's, not Firefox's. Gmail tolerates the mismatch; Meet doesn't.
// App windows (Calendar, Meet, Drive) never run a login flow — the session
// cookies are already there — so they skip the disguise entirely and present
// as the Chrome build they really are, matching the engine.
const CHROME_PLATFORM =
  process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64' : 'Macintosh; Intel Mac OS X 10_15_7'
const CHROME_UA =
  `Mozilla/5.0 (${CHROME_PLATFORM}) AppleWebKit/537.36 (KHTML, like Gecko) ` +
  `Chrome/${process.versions.chrome.split('.')[0]}.0.0.0 Safari/537.36`

function isMeetHost(url: string): boolean {
  try {
    return new URL(url).hostname === 'meet.google.com'
  } catch {
    return false
  }
}

// Domains a GTray window may navigate to in place (Gmail + Google's login
// flow, which bounces through youtube/gstatic for cookie sync). Navigation
// anywhere else opens in the default browser. This governs navigation only;
// which links may open a new GTray window is the stricter isSessionPopup.
function isGoogleHost(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return (
      /(^|\.)google\.[a-z]+(\.[a-z]+)?$/.test(host) ||
      /(^|\.)(youtube|googleusercontent|gstatic)\.com$/.test(host)
    )
  } catch {
    return false
  }
}

// Popups that must stay inside GTray because they need the account's session
// cookies: Gmail's own windows (compose pop-out, print, show original),
// attachment viewers on googleusercontent, Calendar, and login popups. Meet
// gets its own real-Chrome window (see isMeetHost). Links to anything else —
// including other Google products like Drive or YouTube — open in the
// default browser.
function isSessionPopup(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return (
      host === 'mail.google.com' ||
      host === 'calendar.google.com' ||
      host === 'accounts.google.com' ||
      /(^|\.)googleusercontent\.com$/.test(host)
    )
  } catch {
    return false
  }
}

// Gmail wraps many email links in Google's redirector
// (https://www.google.com/url?q=<target>). Route on the real target:
// otherwise the redirector counts as a Google URL, opens a GTray window,
// and only then bounces to the default browser.
function unwrapRedirect(url: string): string {
  try {
    const u = new URL(url)
    if (u.pathname === '/url' && isGoogleHost(url)) {
      return u.searchParams.get('q') ?? u.searchParams.get('url') ?? url
    }
  } catch {
    // not a URL; fall through
  }
  return url
}

function dedupPath(dir: string, filename: string): string {
  const ext = path.extname(filename)
  const base = path.basename(filename, ext)
  let candidate = path.join(dir, filename)
  for (let i = 1; fs.existsSync(candidate); i++) {
    candidate = path.join(dir, `${base} (${i})${ext}`)
  }
  return candidate
}

const configuredSessions = new WeakSet<Session>()

function configureSession(ses: Session): void {
  if (configuredSessions.has(ses)) return
  configuredSessions.add(ses)
  // Attachments go straight to ~/Downloads, like a browser. On success the
  // Dock's Downloads stack bounces (Chrome-style); failures get a notification.
  ses.on('will-download', (_event, item) => {
    const savePath = dedupPath(app.getPath('downloads'), item.getFilename())
    item.setSavePath(savePath)
    item.once('done', (_doneEvent, state) => {
      if (state === 'completed') {
        app.dock?.downloadFinished(savePath)
      } else if (state === 'interrupted' && Notification.isSupported()) {
        new Notification({
          title: 'Download failed',
          body: path.basename(savePath),
        }).show()
      }
    })
  })
  // The global UA is Firefox (see main.ts), but Chromium still sends Sec-CH-UA
  // client hints that reveal "Chromium" and expose the real engine to Google's
  // login. Firefox sends no client hints, so we strip them on Google hosts to
  // keep the headers consistent with the UA.
  ses.webRequest.onBeforeSendHeaders({ urls: ['https://*.google.com/*'] }, (details, callback) => {
    const headers = details.requestHeaders
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase().startsWith('sec-ch-')) delete headers[key]
    }
    callback({ requestHeaders: headers })
  })
}

// Electron shows no right-click menu by default. For a mail client that is
// almost a bug: composing without spelling suggestions or copy/paste. Built
// from the context-menu params, so it only offers what applies.
function attachContextMenu(wc: WebContents): void {
  wc.on('context-menu', (_event, params) => {
    const items: MenuItemConstructorOptions[] = []

    for (const suggestion of params.dictionarySuggestions) {
      items.push({ label: suggestion, click: () => wc.replaceMisspelling(suggestion) })
    }
    if (params.misspelledWord) {
      items.push({
        label: 'Add to Dictionary',
        click: () => wc.session.addWordToSpellCheckerDictionary(params.misspelledWord),
      })
      items.push({ type: 'separator' })
    }

    if (params.linkURL) {
      items.push({
        label: 'Open Link in Browser',
        click: () => void shell.openExternal(params.linkURL),
      })
      items.push({ label: 'Copy Link', click: () => clipboard.writeText(params.linkURL) })
      items.push({ type: 'separator' })
    }

    if (params.mediaType === 'image' && params.srcURL) {
      items.push({ label: 'Copy Image', click: () => wc.copyImageAt(params.x, params.y) })
      // Saved via the session's will-download handler (straight to ~/Downloads)
      items.push({ label: 'Save Image', click: () => wc.downloadURL(params.srcURL) })
      items.push({ type: 'separator' })
    }

    if (params.selectionText && !params.isEditable && process.platform === 'darwin') {
      items.push({
        label: `Look Up “${params.selectionText.slice(0, 30)}${params.selectionText.length > 30 ? '…' : ''}”`,
        click: () => wc.showDefinitionForSelection(),
      })
      items.push({ type: 'separator' })
    }

    const edits: MenuItemConstructorOptions[] = []
    if (params.editFlags.canCut) edits.push({ role: 'cut' })
    if (params.editFlags.canCopy) edits.push({ role: 'copy' })
    if (params.editFlags.canPaste) {
      edits.push({ role: 'paste' })
      edits.push({ role: 'pasteAndMatchStyle' })
    }
    if (params.editFlags.canSelectAll) edits.push({ role: 'selectAll' })
    if (edits.length) items.push(...edits)

    // Trim a trailing separator left by a skipped section
    while (items.length && items[items.length - 1].type === 'separator') items.pop()
    if (items.length) Menu.buildFromTemplate(items).popup()
  })
}

export function wireGmailContents(wc: WebContents, chrome = false, popup = false): void {
  attachContextMenu(wc)
  wc.setWindowOpenHandler(({ url }) => {
    const target = unwrapRedirect(url)
    // Meet links (from Gmail or Calendar) can't run under the Firefox
    // disguise: give them a real-Chrome window instead of a regular popup
    if (!chrome && isMeetHost(target)) {
      openAppWindow(wc.session, target)
      return { action: 'deny' }
    }
    // Gmail popups (Compose, print) and login popups → own window
    if (target === 'about:blank' || isSessionPopup(target)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 1000,
          height: 720,
          title: 'GTray',
          // Login popups need the Firefox disguise too; popups of Chrome
          // windows keep Chromium's real fingerprints, like their parent
          webPreferences: chrome
            ? {}
            : {
                preload: GMAIL_PRELOAD,
                contextIsolation: false,
                nodeIntegration: false,
                sandbox: false,
              },
        },
      }
    }
    void shell.openExternal(target)
    return { action: 'deny' }
  })
  wc.on('did-create-window', (child) => {
    if (chrome) child.webContents.setUserAgent(CHROME_UA)
    wireGmailContents(child.webContents, chrome, true)
  })
  wc.on('will-navigate', (event, url) => {
    if (!isGoogleHost(url)) {
      event.preventDefault()
      void shell.openExternal(unwrapRedirect(url))
      // An about:blank popup that ends up here was just a vehicle for an
      // external link (window.open + location = url): nothing was ever
      // rendered in it, so close it instead of leaving an empty window
      if (popup && (wc.getURL() === '' || wc.getURL() === 'about:blank')) {
        BrowserWindow.fromWebContents(wc)?.close()
      }
    }
  })
}

// Standalone window for a Google app, signed in via the account's session
// cookies, presenting as real Chrome (no Firefox disguise, no fingerprint
// hiding). See CHROME_UA above for why.
export function openAppWindow(ses: Session, url: string): BrowserWindow {
  configureSession(ses)
  const win = new BrowserWindow({
    width: 1100,
    height: 760,
    title: 'GTray',
    webPreferences: { session: ses },
  })
  win.webContents.setUserAgent(CHROME_UA)
  wireGmailContents(win.webContents, true)
  void win.loadURL(url)
  return win
}

export type TabId = 'gmail' | 'calendar' | 'meet' | 'drive'

export class ViewManager {
  // Per account: its open tabs. 'gmail' always exists; app tabs are created
  // on demand and closable. Tabs are ephemeral (not persisted across runs).
  private tabs = new Map<string, Map<TabId, WebContentsView>>()
  private activeTab = new Map<string, TabId>()
  private activeId: string | null = null

  constructor(private win: BrowserWindow) {
    win.on('resize', () => this.layout())
  }

  sessionFor(id: string): Session {
    return session.fromPartition(`persist:account-${id}`)
  }

  create(id: string, onActivity: () => void, onLoginBlock?: (id: string) => void): WebContentsView {
    const ses = this.sessionFor(id)
    configureSession(ses)
    const view = new WebContentsView({
      webPreferences: {
        session: ses,
        // The preload must run in the main world to hide Chromium's
        // fingerprints BEFORE the page reads them. nodeIntegration stays false,
        // so Gmail can't touch Node even though they share the world.
        preload: GMAIL_PRELOAD,
        contextIsolation: false,
        nodeIntegration: false,
        sandbox: false,
      },
    })
    wireGmailContents(view.webContents)
    view.webContents.on('page-title-updated', onActivity)

    // EXPERIMENT: detect Google's "This browser or app may not be secure" block
    // on the embedded login so the app can offer the Chrome-import fallback.
    // Google renders that message client-side AFTER the load finishes, so we
    // poll the page text for a few seconds rather than checking once. Best-effort
    // (English text); the manual menu item is the real backstop.
    if (onLoginBlock) {
      let notified = false
      const check = (tries: number): void => {
        if (notified || view.webContents.isDestroyed()) return
        if (!view.webContents.getURL().includes('accounts.google.com')) return
        view.webContents
          .executeJavaScript(`(((document.body && document.body.innerText) || '').toLowerCase().includes('may not be secure'))`)
          .then((hit: unknown) => {
            if (hit === true) {
              notified = true
              onLoginBlock(id)
            } else if (tries > 0) {
              setTimeout(() => check(tries - 1), 800)
            }
          })
          .catch(() => {
            if (tries > 0) setTimeout(() => check(tries - 1), 800)
          })
      }
      view.webContents.on('did-finish-load', () => check(6)) // ~5s of polling
    }

    void view.webContents.loadURL(GMAIL_URL)
    view.setVisible(false)
    this.win.contentView.addChildView(view)
    this.tabs.set(id, new Map([['gmail', view]]))
    this.activeTab.set(id, 'gmail')
    return view
  }

  // EXPERIMENT: after importing cookies into an account's partition, send its
  // view back to the Gmail inbox so it picks up the transplanted session.
  reload(id: string): void {
    void this.get(id)?.webContents.loadURL(GMAIL_URL)
  }

  get(id: string): WebContentsView | undefined {
    return this.tabs.get(id)?.get('gmail')
  }

  // The visible view: the active account's active tab
  active(): WebContentsView | undefined {
    if (!this.activeId) return undefined
    const tab = this.activeTab.get(this.activeId) ?? 'gmail'
    return this.tabs.get(this.activeId)?.get(tab)
  }

  openTabs(id: string): TabId[] {
    return Array.from(this.tabs.get(id)?.keys() ?? [])
  }

  activeTabOf(id: string): TabId {
    return this.activeTab.get(id) ?? 'gmail'
  }

  setActive(id: string | null): void {
    this.activeId = id
    this.refreshVisibility()
  }

  // Opens a Google app (Calendar, Meet, Drive) as a tab of the account,
  // presenting as real Chrome (no Firefox disguise — Meet refuses to start
  // calls under it, see CHROME_UA). Reselects the tab if it is already open.
  openTab(accountId: string, tab: TabId, url: string): void {
    const accountTabs = this.tabs.get(accountId)
    if (!accountTabs) return
    if (!accountTabs.has(tab)) {
      const view = new WebContentsView({
        webPreferences: { session: this.sessionFor(accountId) },
      })
      view.webContents.setUserAgent(CHROME_UA)
      wireGmailContents(view.webContents, true)
      void view.webContents.loadURL(url)
      view.setVisible(false)
      this.win.contentView.addChildView(view)
      accountTabs.set(tab, view)
    }
    this.activeTab.set(accountId, tab)
    this.refreshVisibility()
  }

  selectTab(accountId: string, tab: TabId): void {
    if (!this.tabs.get(accountId)?.has(tab)) return
    this.activeTab.set(accountId, tab)
    this.refreshVisibility()
  }

  // Closing a tab destroys its view (a Meet tab hangs up, like a browser tab)
  closeTab(accountId: string, tab: TabId): void {
    if (tab === 'gmail') return // the inbox is not closable
    const accountTabs = this.tabs.get(accountId)
    const view = accountTabs?.get(tab)
    if (!accountTabs || !view) return
    this.win.contentView.removeChildView(view)
    view.webContents.close()
    accountTabs.delete(tab)
    if (this.activeTab.get(accountId) === tab) this.activeTab.set(accountId, 'gmail')
    this.refreshVisibility()
  }

  private refreshVisibility(): void {
    for (const [accountId, accountTabs] of this.tabs) {
      const visibleTab = accountId === this.activeId ? this.activeTab.get(accountId) : null
      for (const [tabId, view] of accountTabs) view.setVisible(tabId === visibleTab)
    }
    this.layout()
    this.active()?.webContents.focus()
  }

  layout(): void {
    const view = this.active()
    if (!view) return
    const [width, height] = this.win.getContentSize()
    view.setBounds({
      x: SIDEBAR_WIDTH,
      y: TOP_BAR_HEIGHT,
      width: Math.max(0, width - SIDEBAR_WIDTH),
      height: Math.max(0, height - TOP_BAR_HEIGHT),
    })
  }

  destroy(id: string): void {
    const accountTabs = this.tabs.get(id)
    if (!accountTabs) return
    for (const view of accountTabs.values()) {
      this.win.contentView.removeChildView(view)
      view.webContents.close()
    }
    this.tabs.delete(id)
    this.activeTab.delete(id)
    if (this.activeId === id) this.activeId = null
  }
}
