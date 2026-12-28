# GTray

[![Downloads](https://img.shields.io/github/downloads/MatiasSanchezCabrera/gtray/total?label=downloads)](https://github.com/MatiasSanchezCabrera/gtray/releases)
[![Latest release](https://img.shields.io/github/v/release/MatiasSanchezCabrera/gtray?label=latest)](https://github.com/MatiasSanchezCabrera/gtray/releases/latest)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue)](./LICENSE)

All your Gmail inboxes in a single macOS app, with the web experience intact
and your unread count always visible in the Dock.

GTray is not a mail client: it is a lightweight wrapper around
`mail.google.com`. Each account lives in its own isolated session (log in once
and it sticks), you switch inboxes with `⌘1…⌘9`, and the Dock badge adds up
the unread mail of every account even when the window is closed.

**Download:** [Releases](https://github.com/MatiasSanchezCabrera/gtray/releases/latest) ·
**Website:** [gtray.app](https://gtray.app) ·
**Support:** [Ko-fi](https://ko-fi.com/gtray)

> Requires macOS 15+ on Apple Silicon. Written in
> [Blood](https://github.com/anomalyco/blood) on top of the system's own WebKit,
> so the app is under 3 MB. There is no Windows version.

## Why

GTray is built around three simple principles:

1. I don't want to check my inbox from a browser tab.
2. Gmail's web experience is just fine — no need to reinvent it.
3. I want to know which account needs my attention at a glance, straight
   from the Dock.

## Why you can trust it

An app that asks you to log into your Gmail deserves skepticism. That's why
GTray is open source and downloads come only from GitHub Releases (built by
GitHub Actions from this code, with published checksums):

- **Your sessions never leave your Mac.** Each account uses an isolated
  WebKit data store on your disk, just like a browser profile. There are no
  GTray servers; there is no telemetry.
- **No OAuth, no API permissions.** Counters are read from Gmail's Atom feed
  (`mail.google.com/mail/feed/atom`) with your own cookies. GTray never sees
  your password: the login happens on Google's real page.
- **Auditable.** All the code is in this repo, and every request the app itself
  makes goes to Google — with one exception you control: a daily update check
  fetches `gtray.app/version.json` (a plain GET, no identifiers, no cookies).
  Turn it off in **GTray → Check for Updates Automatically**.

## Features

- Several Gmail accounts in one window, instant switching between inboxes.
- Unread counter in the Dock, updated the moment you read or archive.
- Real browser behavior: external links open in your default browser, Compose
  gets its own window, downloads go to ~/Downloads.
- Closing the window doesn't quit the app: it keeps counting in the
  background (`⌘Q` to quit).

### Shortcuts

`⌘1…⌘9` switch inbox · `⌘N` add account · `⌘R` reload · `⌘F` find on page ·
`⌘+`/`⌘−`/`⌘0` zoom · two-finger swipe navigates history

## Development

Requires an Apple Silicon Mac, the Command Line Tools
(`xcode-select --install`) and Blood 0.0.26:

```sh
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
```

```sh
blood check src                       # types, ownership, effects
blood test src/                       # unit tests
blood run gtray.bundle.main           # builds and signs build/GTray.app
open build/GTray.app
blood run gtray.bundle.main -- --dmg  # also build/GTray-arm64.dmg
```

Coming from the Electron version (0.6 and earlier): this app keeps its data in
its own folder, so you sign in to each account once more. Both can be installed
and open at the same time.

Architecture, decisions and non-obvious details: [`CLAUDE.md`](./CLAUDE.md).
Pending improvements: [`BACKLOG.md`](./BACKLOG.md).

Releases are published with the [`release.yml`](./.github/workflows/release.yml)
workflow: pushing a `v*` tag makes GitHub Actions test, build and package the
`.dmg` (signed and notarized if the repo has the certificates configured), and
upload it to the Release with its checksums.

## A note on Google login

Google blocks embedded browsers at login. GTray runs the same WebKit engine as
Safari and presents itself as the Safari version of your Mac (see
`src/views.blood`). This is the most fragile part of the project: if Google
hardens its detection, it may break until the app is updated. If Google blocks
the embedded sign-in, GTray offers an experimental fallback: it opens a real
Google Chrome window with a fresh throwaway profile for you to sign in, then
brings that session into the app. Everything stays on your machine — no servers
involved.

## Support

If GTray makes your day a little easier, consider
[supporting its development with a beer 🍺](https://ko-fi.com/gtray).
It keeps the updates coming.

## License

[GPL-3.0](./LICENSE). You may use, study, modify and redistribute the code;
any redistribution must keep this same license and publish its source code.
