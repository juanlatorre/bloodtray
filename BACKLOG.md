# BloodTray — Backlog

Living list of future improvements. The user feeds it; the order is not a fixed
priority until agreed. For architecture and how the app works, see `CLAUDE.md`.

## Pending / ideas

- **Intel build (only if someone asks)** — Blood builds for Apple Silicon only
  on macOS, so this waits on the compiler.
- **Windows and Linux** — the logic without Cocoa (`CLAUDE.md` lists it) is
  portable; the window, web views and menus would have to be written again on
  each system's own web engine.
- **Passkeys, the rest of it** — creating one, and USB security keys. Today it
  only signs in with a passkey of a phone.
- **Find on page inside frames** — `ui/find.js` searches the main page only.
- _(add whatever comes up here)_

## Done (summary)

- Multi-account Gmail wrapper with Dock counters (no OAuth, Atom feed).
- Rewritten in Blood on the system's WebKit (0.7.0); before that, Electron.
- Renamed from GTray to BloodTray.
- Sign in with a phone's passkey, and a sidebar that resizes (0.8.0).
- Updates install themselves (0.9.0).
- Redesign: one rail for accounts, tabs and apps, foldable; new icon.
- Real profile photos, custom icon, packaged as a `.app`.
- Near-instant counter updates when reading mail.
