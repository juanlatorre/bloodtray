# BloodTray

[![License](https://img.shields.io/badge/license-GPL--3.0-blue)](./LICENSE)

> Based on **[GTray](https://github.com/MatiasSanchezCabrera/gtray)** by
> [Matías Sánchez Cabrera](https://github.com/MatiasSanchezCabrera): the idea and
> the original app are his. Rewritten in
> [Blood](https://github.com/anomalyco/blood) and redesigned. See
> [Credits](#credits).

All your Gmail inboxes in a single macOS app, with the web experience intact
and your unread count always visible in the Dock.

BloodTray is not a mail client: it is a lightweight wrapper around
`mail.google.com`. Each account lives in its own isolated session (log in once
and it sticks), you switch inboxes with `⌘1…⌘9`, and the Dock badge adds up
the unread mail of every account even when the window is closed.

Requires macOS 15+ on Apple Silicon. It runs on the system's own WebKit, so the
app is under 3 MB. For Windows, or a version that has been in use for longer, get
the original [GTray](https://gtray.app).

There are no releases to download yet: [build it from source](#development).

## Why you can trust it

An app that asks you to log into your Gmail deserves skepticism. That's why
BloodTray is open source:

- **Your sessions never leave your Mac.** Each account uses an isolated
  WebKit data store on your disk, just like a browser profile. There are no
  BloodTray servers; there is no telemetry.
- **No OAuth, no API permissions.** Counters are read from Gmail's Atom feed
  (`mail.google.com/mail/feed/atom`) with your own cookies. BloodTray never sees
  your password: the login happens on Google's real page.
- **Auditable.** All the code is in this repo, and every request the app itself
  makes goes to Google — with one exception you control: a daily update check
  fetches `version.json` from this repo's latest release on GitHub (a plain GET,
  no identifiers, no cookies).
  Turn it off in **BloodTray → Check for Updates Automatically**.

## Features

- Several Gmail accounts in one window, instant switching between inboxes.
- One sidebar for accounts, their open tabs and the Google apps. Fold it to show
  only faces and leave more room for the mail.
- Unread counter in the Dock, updated the moment you read or archive.
- Real browser behavior: external links open in your default browser, Compose
  gets its own window, downloads go to ~/Downloads.
- Closing the window doesn't quit the app: it keeps counting in the
  background (`⌘Q` to quit).

### Shortcuts

`⌘1…⌘9` switch inbox · `⌘N` add account · `⌘R` reload · `⌘F` find on page ·
`⌘+`/`⌘−`/`⌘0` zoom · `⌃⌘S` fold
the sidebar · two-finger swipe navigates history

## Development

Requires an Apple Silicon Mac, the Command Line Tools
(`xcode-select --install`) and Blood 0.0.26:

```sh
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
```

```sh
blood check src                              # types, ownership, effects
blood test src/                              # unit tests
blood run bloodtray.bundle.main            # builds and signs build/BloodTray.app
open build/BloodTray.app
blood run bloodtray.bundle.main -- --dmg   # also build/BloodTray-arm64.dmg
```

Coming from GTray: BloodTray keeps its data in its own folder, so you sign in to
each account once more. Both can be installed and open at the same time.

Architecture, decisions and non-obvious details: [`CLAUDE.md`](./CLAUDE.md).
Pending improvements: [`BACKLOG.md`](./BACKLOG.md).

Releases are published with the [`release.yml`](./.github/workflows/release.yml)
workflow: pushing a `v*` tag makes GitHub Actions test, build and package the
`.dmg` (signed and notarized if the repo has the certificates configured), and
upload it to the Release with its checksums.

## A note on Google login

Google blocks embedded browsers at login. BloodTray runs the same WebKit engine as
Safari and presents itself as the Safari version of your Mac (see
`src/views.blood`). This is the most fragile part of the project: if Google
hardens its detection, it may break until the app is updated. If Google blocks
the embedded sign-in, BloodTray offers an experimental fallback: it opens a real
Google Chrome window with a fresh throwaway profile for you to sign in, then
brings that session into the app. Everything stays on your machine — no servers
involved.

## Credits

- **[GTray](https://github.com/MatiasSanchezCabrera/gtray)**, by Matías Sánchez
  Cabrera: the original app. The concept and the features come from it, and much
  of the logic here (counters, sign-in fallback, where links open) was ported
  from its TypeScript. This repo keeps its commit history.
- **[Blood](https://github.com/anomalyco/blood)**, by anomalyco: the language
  it is written in, and the `objc` package it uses to talk to macOS.

### What changed from GTray

Started from GTray 0.6.0 and modified in December 2026:

- The Electron/TypeScript code was replaced by a native macOS app in Blood, on
  WebKit instead of Chromium. The rewrite was done with Claude.
- New interface and new icon: one sidebar for accounts, tabs and Google apps.
- Renamed to BloodTray, with its own app identifier, data folder and update check.
- Removed the Windows build, the gtray.app website and the donation button.

BloodTray is an independent project. It is not endorsed by or affiliated with
GTray's author, and it is not affiliated with Google. Gmail and the other Google
product names and logos are trademarks of Google LLC. Please report problems with
this version here, not to GTray.

## License

[GPL-3.0](./LICENSE), the same license as GTray. You may use, study, modify and
redistribute the code; any redistribution must keep this same license and publish
its source code. The original work is copyright of Matías Sánchez Cabrera.
