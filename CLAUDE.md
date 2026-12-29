# BloodTray

macOS app that **wraps Gmail web**: several Gmail inboxes in one window, with
the web experience intact and unread counters always visible in the Dock.
Based on [GTray](https://github.com/MatiasSanchezCabrera/gtray) by Matías
Sánchez Cabrera, rewritten from Electron to Blood and then redesigned. The idea
and much of the logic come from there: keep the credits in `README.md`.

Not a mail client of its own: it is a wrapper around `mail.google.com` with an
account sidebar. Each inbox keeps its session isolated.

## Stack

- **[Blood](https://github.com/anomalyco/blood) 0.0.26**, one native binary that
  drives AppKit and WebKit through Blood's `objc` package, plus its `cbor`
  package. No other dependencies. macOS 15+ on Apple Silicon only.
- The app's own pages (sidebar, find bar, settings) are hand-written
  HTML/CSS/JS in `ui/`, with no build step.
- Needs the Command Line Tools for linking and signing; no Xcode.

## Commands

```sh
blood check src                       # types, ownership, effects
blood test src/                       # unit tests
blood run bloodtray.main                   # run from source (no notifications: those need the .app)
blood run bloodtray.bundle.main            # build and sign build/BloodTray.app
blood run bloodtray.bundle.main -- --dmg   # also the .dmg and the .zip of a release
build/BloodTray.app/Contents/MacOS/BloodTray --smoke # start, print SMOKE_OK, quit
bin/ci                                # all of the above on a pushed commit, then gh signoff
bin/release                           # bin/ci, then publish the version in package.blood
```

CI and releases run on this Mac, not in GitHub Actions: hosted Macs queue for
longer than the whole build takes. Push, run `bin/ci`, and raise the version
before `bin/release`, which makes the `v*` tag itself.

Releases are signed with the Developer ID of InshaLabs SpA and notarized with the
`bloodtray` keychain profile of `notarytool`; `bin/release` says how to make it.
Any other build is signed for this Mac only.

The version lives in `package.blood` and in `VERSION` (`src/shell.blood`); a
test fails if they differ.

### Running a test copy beside your real one

Every copy with the same data folder is the same app: a second one brings the
first to the front and exits. These variables isolate a test copy:

| Variable | Replaces |
|---|---|
| `BLOODTRAY_USER_DATA` | `~/Library/Application Support/BloodTray` (config, lock, logs) |
| `BLOODTRAY_UI` | the `ui/` folder |
| `BLOODTRAY_DOWNLOADS` | `~/Downloads` |
| `BLOODTRAY_INBOX_URL`, `BLOODTRAY_FEED_URL`, `BLOODTRAY_UPDATE_URL` | Gmail, its feed and `version.json`, to test against a local server |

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
  install.blood   downloads, checks and installs a new version
  menu.blood      menu bar, account and Google apps menus, right-click menu, print
  overlays.blood  rail page, tooltip, find bar, settings
  dialogs.blood   sheets, JavaScript alerts, file picker
  passkey.blood   signing in with a phone's passkey: QR sheet, Bluetooth, tunnel
  chrome.blood    Chrome sign-in fallback (the process and the steps)
  hub.blood       every callback Cocoa makes, on one delegate class
  mac.blood       bindings to AppKit, WebKit, Foundation, UserNotifications
  bundle.blood    packages build/BloodTray.app and the .dmg
  -- no Cocoa below this line, covered by the *_tests.blood files --
  state.blood     config + counters + tabs, and what the sidebar shows
  config.blood    config.json
  feed.blood      Atom feed -> unread count, account email, newest mail
  route.blood     where a link goes
  tabs.blood      the tab strip of an account
  updates.blood   version.json: what is newer, where it is, whether it arrived whole
  hybrid.blood    the bytes of that passkey protocol (CTAP 2.2 hybrid)
  imports.blood   reading and decrypting Chrome's cookies
  journal.blood   log of imported sessions
ui/               the app's pages, plus the scripts injected into web pages
  theme.css               colors and type shared by every page
  index.html, tray.*      the rail and the welcome sheet
  bridge.js               what the pages can ask the app to do
assets/           icon.svg and the icon.icns made from it
bin/
  ci                      check, tests, .app/.dmg/.zip, smoke run -> gh signoff
  release                 bin/ci, notarization, checksums, version.json -> GitHub Release
```

### How it works (non-obvious parts)

- **Per-account sessions:** each inbox uses
  `WKWebsiteDataStore dataStoreForIdentifier:` with the account's UUID, an
  isolated browser profile. Log in once; it persists. The inbox on screen
  loads first and the others right after it, so that switching is instant without
  slowing the launch down.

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
  Google's block, BloodTray offers to launch a REAL Chrome with a fresh throwaway
  profile (`chrome.blood`); the user signs in there and the Google session
  cookies are imported into the account's data store (validated first). All
  local. Durability of imported sessions is tracked by `journal.blood`
  (`import-experiment.json`, no cookie values; File → Show Import Experiment
  Log).

- **Passkeys:** WKWebView only offers them to apps with an entitlement Apple gives
  to browsers, so the app is its own client. `ui/mail-page.js` replaces
  `navigator.credentials.get` in the page; the request reaches
  `passkey.blood` through DOM events and `ui/mail-watch.js`, because the page
  must not see the app's message handler. The app shows a QR code, finds the
  phone that read it by its Bluetooth advert, opens a WebSocket to the phone's
  tunnel server and asks for the signature over Noise. The origin comes from
  WebKit (`WKFrameInfo`), never from the page. Main frame only; autofill
  (`conditional`) is left to WebKit; no creation, no USB keys. macOS kills a
  process that uses Bluetooth without `NSBluetoothAlwaysUsageDescription`, so it
  only scans from the `.app`.

- **Updates:** two seconds after launch, and once a day, `version.json` is read. A
  newer version's `.zip` is fetched into `update/<version>/` of the data folder
  and taken only if its SHA-256, code signature, bundle id and version are right.
  Then `renamex_np` swaps it with the running app in one step, on **Restart to
  update** or on quit, and the old one is deleted at the next launch. It is the
  whole app, not a delta: the `.zip` is 0.8 MB. If anything fails, or the app runs from a
  disk image, the sidebar offers the `.dmg` as before. The files carry no
  quarantine flag, so macOS does not ask to approve each version.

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

- **Window layout:** the window is a dark red tray and the mail is a white sheet
  resting in it, 8px from the edges with rounded corners. One rail on the left
  holds the traffic lights, the accounts, the tabs of the active account and,
  at the foot, the Google apps (a native menu, `show_apps_menu`) and Settings. Its edge drags (`railWidth` in
  `config.json`, 232px at first), and it folds to 84px with faces only
  (`compact`, ⌃⌘S or dragging it narrow). The limits are in `config.blood`.
  `RAIL_COMPACT` and `EDGE` in `window.blood` must match `ui/tray.css`.

- **Overlays:** the rail page fills the window and the mail views sit above it,
  so what floats over the mail needs a view of its own. Each web view costs a
  process (about 10 MB and part of the launch): the name tooltip is plain Cocoa
  and the find bar is made at the first ⌘F. Per-account page zoom persists in
  `config.json` (`zoomLevel`, steps of 20%).

- **Icon:** `assets/icon.svg` is the source of `assets/icon.icns`. See
  `assets/README.md`.

## Conventions

- **Everything in English**: code comments, commit messages, UI copy and docs.
- Logic that needs no Cocoa goes in a module without Cocoa, with tests beside it.
- Colors live in `ui/theme.css`, light and dark. The window (`color_window`) and
  the tooltip (`tip_colors`) repeat a few. Check both when a page changes,
  with the rail wide and folded.
- UI/icon changes: verify visually before committing (render + Read of the
  image for the icon; the user reviews the window).
- Backlog of future improvements in `BACKLOG.md`.
