# Security Policy

**ZenGarden is no longer maintained (December 2026).** No version gets security fixes anymore, and 2.1.3
is the last release. The Electron and Chromium inside it will not be updated.

## Security Architecture

ZenGarden is a **local-first, cross-platform application** with a fully offline architecture:

- ✅ **No server-side code** - No backend vulnerabilities or network attack surface
- ✅ **No network requests** - No data transmission, no telemetry, no tracking
- ✅ **Local-only storage** - JSON files in a folder the user chose, with atomic writes (write to `.tmp`, then `rename`)
- ✅ **Electron hardening** - `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, narrow typed preload bridge
- ✅ **Content Security Policy** - `default-src 'self'` with no `unsafe-eval`; `object-src`, `frame-src`, `base-uri` and `form-action` all denied
- ✅ **Navigation containment** - External links open in the system browser; in-app navigation off the app origin is blocked
- ✅ **Deny-all permissions** - Every web permission request is refused at the session level
- ✅ **No credentials** - There is no account, password, session or recovery code, so there is no secret to steal, forge or replay
- ✅ **Owner-only files** - Files the app creates are written `0600`; the vault folder keeps the permissions the user gave it
- ✅ **No renderer-supplied paths** - The vault changes only through the OS folder dialog; no IPC channel accepts a path from the renderer
- ✅ **Input validation** - Every IPC argument is parsed against a Zod schema in the main process before use
- ✅ **Session-free** - Nothing is cached between runs but the vault's location; web storage is cleared on window creation and at quit
- ✅ **Open source** - Fully auditable code

## Data Privacy

All user data is stored locally, in a vault folder:

- **Desktop:** wherever the user pointed the app; only its location is remembered, in `state.json` under the app's config directory
- **Android:** `Documents/ZenGarden/` — a fixed, user-visible folder, because the files hold nothing but the journal

Your meditation data, emotions, and journal entries never leave your device.

## Reporting a Vulnerability

There is nobody to fix a report, so please don't send one. If you maintain a fork, publish your own
contact for security reports.

## Supported Versions

None.

## Security Best Practices for Users

- Use 2.1.3, the last release, or a fork that is still maintained
- Put the vault somewhere only your OS account can read
- Regularly back up the vault folder
- Only download from official releases
- Use OS-level disk encryption if your journal entries are sensitive
