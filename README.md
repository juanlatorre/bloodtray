<div align="center">

<img src="docs/icon.png" width="112" alt="">

# BloodTray

**All your Gmail inboxes in one native Mac app. 1.6 MB.**

[![Release](https://img.shields.io/github/v/release/juanlatorre/bloodtray?color=8f1226)](https://github.com/juanlatorre/bloodtray/releases/latest)
[![macOS 15+](https://img.shields.io/badge/macOS-15%2B%20Apple%20Silicon-8f1226)](#install)
[![License](https://img.shields.io/badge/license-GPL--3.0-8f1226)](./LICENSE)

[**Download for Mac**](https://github.com/juanlatorre/bloodtray/releases/latest/download/BloodTray-arm64.dmg) · [Why trust it](#why-you-can-trust-it) · [Build it](#build-from-source) · [Credits](#credits)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.png">
  <img src="docs/light.png" width="880" alt="BloodTray with four accounts in a dark red sidebar and an inbox on the right">
</picture>

<sub>Shown with a sample inbox. In the app, that space is the real Gmail.</sub>

</div>

BloodTray puts the Gmail website in a Mac window with a sidebar for your
accounts. Sign in to each one once, switch with `⌘1` to `⌘9`, and see the unread
total of all of them in the Dock, even with the window closed.

It is written in [Blood](https://github.com/anomalyco/blood) on top of the
WebKit that already comes with macOS, so there is no browser inside the app. It
is based on [GTray](https://github.com/MatiasSanchezCabrera/gtray) by
[Matías Sánchez Cabrera](https://github.com/MatiasSanchezCabrera).

## Features

- **Every account side by side.** Each one has its own isolated session, and
  switching is instant.
- **Unread count in the Dock.** It updates right after you read or archive.
- **Google apps as tabs.** Calendar, Meet, Drive, Docs, Sheets and Slides are in
  one menu at the bottom of the sidebar, and open under the account they belong
  to.
- **Passkeys.** Scan a code with your iPhone or Android phone and sign in with
  the passkey you already have.
- **New mail notifications**, on or off for each account.
- **Updates itself.** A new version downloads in the background and goes in with
  one click, or the next time you quit.
- **Links go where you expect.** External links open in your default browser,
  Compose gets its own window, downloads go to `~/Downloads`.

Drag the edge of the sidebar to resize it, or fold it with `⌃⌘S` to keep only the
faces:

<img src="docs/folded.png" width="640" alt="BloodTray in dark mode with the sidebar folded to account initials">

| Shortcut | Action |
|---|---|
| `⌘1` to `⌘9` | Switch inbox |
| `⌘N` | Add an account |
| `⌘F` | Find on page |
| `⌘R` | Reload |
| `⌘+` `⌘−` `⌘0` | Zoom |
| `⌃⌘S` | Fold the sidebar |

## Install

1. Download [BloodTray-arm64.dmg](https://github.com/juanlatorre/bloodtray/releases/latest/download/BloodTray-arm64.dmg)
   and drag BloodTray to Applications.
2. Open it. macOS will say it can't verify the app, because this build is not
   notarized by Apple.
3. Go to **System Settings → Privacy & Security** and click **Open Anyway**. You
   only do this once.

If you would rather not run an unnotarized app, [build it yourself](#build-from-source).

It needs macOS 15 or later on Apple Silicon. For Windows, use the original
[GTray](https://gtray.app).

From 0.9.0 on, BloodTray updates itself. If you have an older version, download
the new one by hand one last time.

This is a young project, so expect rough edges. Please report what breaks with
**Help → Report an Issue…** in the app, or
[on GitHub](https://github.com/juanlatorre/bloodtray/issues/new?template=problem.yml).

## How it compares to GTray

| | GTray 0.6.0 (Electron) | BloodTray (Blood) |
|---|---:|---:|
| App size | 283 MB | **1.6 MB** |
| Launch to inbox | 0.48 s | **0.39 s** |
| Memory, 2 accounts | 178 MB | **112 MB** |
| CPU time, first 3 s | 1.01 s | **0.69 s** |
| Speedometer 3.1 (higher is better) | **50.8** | 43.5 |

The size is that of 0.8.0; the rest was measured on 0.7.0. Medians on one Mac
with a game running, using a local test inbox instead of Gmail. The real Gmail
uses more memory in both apps.

GTray wins on Speedometer because Chromium runs heavy web pages faster than the
system's WebKit. BloodTray scores the same as an empty WebKit window, so that gap
comes from the engine and not from the app.

## Why you can trust it

An app that asks you to sign in to Gmail deserves suspicion.

- **Your sessions stay on your Mac.** Each account has its own WebKit data store
  on disk, like a browser profile. There are no BloodTray servers and no
  telemetry.
- **It never handles your password.** You sign in on Google's own page. There is
  no OAuth app and no API permission to grant.
- **Unread counts come from Gmail's Atom feed**
  (`mail.google.com/mail/feed/atom`), read with your own session.
- **Updates come from this repo's releases.** BloodTray reads `version.json` when
  it opens and once a day, and downloads the new version if there is one, with no
  identifiers and no cookies. It installs only a file that matches the published
  SHA-256 and has an intact signature. Turn it off in **BloodTray → Update
  Automatically**.
- **A passkey on an iPhone** goes through Apple's relay, encrypted.

### Signing in with a passkey

When Google asks for your passkey, BloodTray shows a QR code. Scan it with the
phone that has the passkey, confirm there, and you are in. The phone and the Mac
need Bluetooth on, and macOS asks once if BloodTray may use it.

Your passkey never leaves the phone. BloodTray speaks the same protocol as the
browsers (FIDO's CTAP 2.2, hybrid transport), so what it gets is a signature that
only works for that one sign-in. It travels encrypted end to end through Google's
or Apple's relay, depending on your phone.

This is new in 0.8.0. It passes against an independent implementation of the
protocol, but phones vary: if yours does not work, please
[open an issue](https://github.com/juanlatorre/bloodtray/issues). Creating passkeys and USB security keys are not supported.

### About signing in to Google

Google blocks sign-in from embedded browsers. BloodTray uses the same engine as
Safari and presents itself as the Safari version on your Mac. This is the most
fragile part of the project: if Google tightens its checks, sign-in can break
until the app is updated.

If you get blocked, BloodTray offers an experimental way around it. It opens a
real Chrome window with a temporary profile, you sign in there, and the session
is copied into the app. All of it happens on your Mac.

## Build from source

You need an Apple Silicon Mac, the Command Line Tools
(`xcode-select --install`) and Blood 0.0.26:

```sh
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
```

Then:

```sh
git clone https://github.com/juanlatorre/bloodtray
cd bloodtray
blood run bloodtray.bundle.main   # builds and signs build/BloodTray.app
open build/BloodTray.app
```

Other useful commands:

```sh
blood check src                            # types, ownership, effects
blood test src/                            # unit tests
blood run bloodtray.bundle.main -- --dmg   # also the .dmg and the .zip
```

[`CLAUDE.md`](./CLAUDE.md) explains the architecture and the decisions behind it,
and [`BACKLOG.md`](./BACKLOG.md) lists what is pending. There is no hosted CI:
[`bin/ci`](./bin/ci) runs every check on your Mac and signs off the commit with
[gh-signoff](https://github.com/basecamp/gh-signoff), and
[`bin/release`](./bin/release) publishes the version in `package.blood`.

## Credits

- **[GTray](https://github.com/MatiasSanchezCabrera/gtray)** by Matías Sánchez
  Cabrera is the original app. The concept and the features come from it, and
  much of the logic here (counters, sign-in fallback, where links open) was
  ported from its TypeScript. This repo keeps its commit history.
- **[Blood](https://github.com/anomalyco/blood)** by anomalyco is the language
  BloodTray is written in, along with the `objc` package it uses to talk to
  macOS.

BloodTray started from GTray 0.6.0 and was modified in December 2026:

- The Electron and TypeScript code was replaced by a native macOS app in Blood.
  The rewrite was done with Claude.
- It has a new interface, icon and name, and its own app identifier, data folder
  and update channel. You can have both apps installed; you sign in again in
  BloodTray.
- The Windows build, the gtray.app website and the donation button were removed.

BloodTray is an independent project. It is not endorsed by or affiliated with
GTray's author or Google. Gmail and the other Google product names and logos are
trademarks of Google LLC. Please report problems with BloodTray here, not to
GTray.

## License

[GPL-3.0](./LICENSE), the same as GTray. You may use, study, change and
redistribute it, as long as you keep the license and publish your source. The
original work is copyright of Matías Sánchez Cabrera.
