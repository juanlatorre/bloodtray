# BloodTray — Backlog

Living list of future improvements. The user feeds it; the order is not a fixed
priority until agreed. For architecture and how the app works, see `CLAUDE.md`.

## Pending / ideas

- **Improve the logo** — the current icon (envelope on a tray, raster) is fine,
  but it can be iterated on.
- **Intel build (only if someone asks)** — Blood builds for Apple Silicon only
  on macOS, so this waits on the compiler.
- **Windows and Linux** — the logic without Cocoa (`CLAUDE.md` lists it) is
  portable; the window, web views and menus would have to be written again on
  each system's own web engine.
- **Find on page inside frames** — `ui/find.js` searches the main page only.
- _(add whatever comes up here)_

## Done (summary)

- Multi-account Gmail wrapper with Dock counters (no OAuth, Atom feed).
- Rewritten in Blood on the system's WebKit (0.7.0); before that, Electron.
- Forked from GTray and renamed to BloodTray.
- Light/native redesign: top row with traffic lights, white sidebar.
- Real profile photos, custom icon, packaged as a `.app`.
- Near-instant counter updates when reading mail.
