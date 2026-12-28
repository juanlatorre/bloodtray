# GTray

macOS app that **wraps Gmail web**: several Gmail inboxes in one window, with
the web experience intact and unread counters always visible in the Dock.
Personal use; open source, with possible future monetization as a mini-app.

Not a mail client of its own: it is a wrapper around `mail.google.com` with an
account sidebar. Each inbox keeps its session isolated.

## Stack

- **[Blood](https://github.com/anomalyco/blood) 0.0.26**, one native binary that
  drives AppKit and WebKit through Blood's `objc` package. No other
  dependencies. macOS 15+ on Apple Silicon only.
- The app's own pages (sidebar, tooltip, find bar, settings) are hand-written
  HTML/CSS/JS in `ui/`, with no build step.
- Needs the Command Line Tools for linking and signing; no Xcode.

## Commands

```sh
blood check src                       # types, ownership, effects
blood test src/                       # unit tests
blood run gtray.main                  # run from source (no notifications: those need the .app)
blood run gtray.bundle.main           # build and sign build/GTray.app
blood run gtray.bundle.main -- --dmg  # also build/GTray-arm64.dmg
build/GTray.app/Contents/MacOS/GTray --smoke   # start, print SMOKE_OK, quit
```

The version lives in `package.blood` and in `VERSION` (`src/shell.blood`); a
test fails if they differ.

### Running a test copy beside your real one

Every copy with the same data folder is the same app: a second one brings the
first to the front and exits. These variables isolate a test copy:

| Variable | Replaces |
|---|---|
| `GTRAY_USER_DATA` | `~/Library/Application Support/GTray-Blood` (config, lock, logs) |
| `GTRAY_UI` | the `ui/` folder |
| `GTRAY_DOWNLOADS` | `~/Downloads` |
| `GTRAY_INBOX_URL`, `GTRAY_FEED_URL`, `GTRAY_UPDATE_URL` | Gmail, its feed and `version.json`, to test against a local server |

Web sessions are not in that folder: WebKit keeps them per app, under
`~/Library/WebKit`, keyed by account id.

## Architecture

```
src/
  main.blood      entry point, single-instance lock
  shell.blood     the running app: shared state, accounts, sidebar requests, timers
  window.blood    launch, main window, traffic lights, close/hide, quit
  views.blood     web views: tabs, popups, links, permissions, downloads, zoom, photos
  mail.blood      feed polling, notifications, update check
  menu.blood      menu bar, account menu, right-click menu, print
  overlays.blood  sidebar page, tooltip, find bar, settings
  dialogs.blood   sheets, JavaScript alerts, file picker
  chrome.blood    Chrome sign-in fallback (the process and the steps)
  hub.blood       every callback Cocoa makes, on one delegate class
  mac.blood       bindings to AppKit, WebKit, Foundation, UserNotifications
  bundle.blood    packages build/GTray.app and the .dmg
  -- no Cocoa below this line, covered by the *_tests.blood files --
  state.blood     config + counters + tabs, and what the sidebar shows
  config.blood    config.json
  feed.blood      Atom feed -> unread count, account email, newest mail
  route.blood     where a link goes
  tabs.blood      the tab strip of an account
  updates.blood   version.json comparison
  imports.blood   reading and decrypting Chrome's cookies
  journal.blood   log of imported sessions
ui/               the app's pages, plus the scripts injected into web pages
scripts/whiten-icon.cjs   generates assets/icon.png from the source (see assets/README.md)
landing/                  gtray.app website (static HTML/CSS/JS, no build step)
.github/workflows/
  release.yml             v* tag -> test, .dmg, checksums -> GitHub Release
                          (signs/notarizes only if the Apple secrets exist)
  pages.yml               deploys landing/ to GitHub Pages on push to main
```

### How it works (non-obvious parts)

- **Per-account sessions:** each inbox uses
  `WKWebsiteDataStore dataStoreForIdentifier:` with the account's UUID, an
  isolated browser profile. Log in once; it persists. All accounts load at
  startup so switching between them is instant.

- **Counters without OAuth:** the Atom feed
  (`mail.google.com/mail/feed/atom`) is fetched with each session's cookies and
  `<fullcount>` is read. No Gmail API, no Google Cloud Console.
  - Background polling every 60s (5s for freshly added accounts, until the
    login and its email are detected).
  - **Near-instant updates:** when the Gmail tab title changes (read/archive),
    that account's feed is polled right away (800ms debounce).

- **Google login (critical and fragile):** Google blocks embedded browsers
  ("This browser or app may not be secure"). The engine is the system's WebKit,
  so there is nothing to disguise beyond the user agent, which carries the
  Safari version of this Mac. If Google hardens its detection, `views.blood` is
  the place to reinforce.

- **Chrome sign-in fallback (experimental):** when the embedded login hits
  Google's block, GTray offers to launch a REAL Chrome with a fresh throwaway
  profile (`chrome.blood`); the user signs in there and the Google session
  cookies are imported into the account's data store (validated first). All
  local. Durability of imported sessions is tracked by `journal.blood`
  (`import-experiment.json`, no cookie values; File → Show Import Experiment
  Log).

- **Memory across the Cocoa boundary:** what `alloc`, `new` or `copy` answers is
  released by hand; completion handlers that outlive their callback are kept
  with `keep_block`. Every handler must be answered exactly once, also on the
  paths where the user cancels: WebKit raises otherwise.

- **Shared state:** callbacks reach the app's state only through `look` (read)
  and `edit` (change) in `shell.blood`. Don't call Cocoa inside them: it can
  call back into the app while the state is borrowed.

- **Browser behavior:** links in emails → default browser (Google's
  `google.com/url?q=` redirector is unwrapped first; see `route.blood`); Gmail
  popups (Compose, print), Meet and login popups → own window; Calendar, Drive
  and documents → tabs of the active account; downloads → ~/Downloads; closing
  the window hides it and the app keeps counting in the background (⌘Q quits).

- **Profile photos:** read from the logged-in Gmail page
  (no OAuth), cached in config, with a colored-initial fallback.

- **Window layout:** full-width 52px top row (light gray) hosting the macOS
  traffic lights; 72px white sidebar below it; the web view takes the
  rest. The `SIDEBAR` / `TOP_BAR` constants in `shell.blood` must match
  `ui/sidebar.css`.

- **Overlays are their own web views:** the tooltip and the find bar are small
  web views placed above the mail view, because the sidebar page is below it.
  Per-account page zoom persists in `config.json` (`zoomLevel`, steps of 20%).

- **Icon:** raster (not vector). Source in `assets/icon-source.png`; processed
  with `scripts/whiten-icon.cjs` (rounded crop + black→white if needed) which
  generates the icns/png. See `assets/README.md`.

- **Landing assets are copies:** `landing/icon.png` is a copy of
  `assets/icon-512.png` and `landing/lexend.woff2` a copy of the sidebar font.
  If the app icon or font ever changes, re-copy them by hand or the website
  drifts out of sync.

- **Landing is bilingual:** `landing/es/index.html` (gtray.app/es) is a
  translated copy of `landing/index.html` — same markup/CSS, texts in neutral
  Latin American Spanish. Any copy or design change to one page must be
  replicated in the other. Both declare `hreflang` and link to each other from
  the header. The same applies to the legal pages: `privacy.html` and
  `terms.html` exist in both languages (gtray.app/privacy, /terms, /es/privacy,
  /es/terms — GitHub Pages serves them extensionless) and each EN/ES pair must
  stay in sync. The privacy policy's update-check description must match the
  README's.

## Conventions

- **Everything in English**: code comments, commit messages, UI copy and docs.
  Commits end with `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- Logic that needs no Cocoa goes in a module without Cocoa, with tests beside it.
- The pages in `ui/` were designed in Chromium and must keep that look in WebKit:
  name the font of every button (WebKit's default is another one), and check
  emoji and the dashed ring on both a Retina and a regular display.
- UI/icon changes: verify visually before committing (render + Read of the
  image for the icon; the user reviews the window).
- Backlog of future improvements in `BACKLOG.md`.
