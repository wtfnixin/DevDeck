# Changelog

All notable changes to **DevDeck** (Windows Desktop Agent & Android App) are documented in this file.

## Unreleased

### Added
- **Multi-Screen Virtual Stream Deck (Desktop + Mobile)**
  - Create, rename, delete, and drag-reorder deck screens (`Pages`) directly from the Desktop Agent sidebar.
  - Real-time Socket.IO sync (`deck:screens:get` / `deck:screens:updated`) updates the mobile app instantly.
  - System controls (`Volume Up`, `Volume Down`, `Toggle Silent`, `Brightness Up`, `Brightness Down`) can now be added, moved, or customized on any deck screen.
- **Redesigned Deck Builder Studio (Desktop)**
  - PhoneDeck-style 2-column layout with a connected device card, live 4×2 mini-thumbnail `Pages` sidebar, dashed `+ New Page` button, and realistic landscape phone bezel preview.
  - Merged `Deck Apps` into the Deck Builder bottom dock (`Apps | Websites | Workflows | System Controls`) with search, `+ Add .exe`, and `PC Apps` browser.
  - Minimal white SVG icons for system controls and Electron-safe modals replacing native `prompt()`/`confirm()` dialogs.
- **Single-Finger Long-Press Quick Actions (Mobile)**
  - Removed the top-right Edit (`✎`) button and edit mode on the mobile Stream Deck page.
  - Long-press populated keys for `Trigger Action`, `Remove from this Screen`, or `Delete Permanently`; long-press empty slots to create a new action targeting that exact screen and slot.

### Performance & Reliability
- **Fixed High RAM Usage (2 GB+ Spikes) in Desktop Agent**
  - `ClipboardService` now uses Electron's native `clipboard.readText()` / `writeText()` inside the packaged app (zero PowerShell spawns, 0 MB child-process overhead).
  - Standalone Node fallback now enforces an overlap guard (`isPolling`), slower interval (`2500 ms`), `timeout: 5000`, `maxBuffer: 1 MB`, and clean process termination in `stopPolling()`.
  - Capped stored and broadcast clipboard entries at **64 KB** to prevent history/Socket.IO memory bloat.
- **Faster, Low-Memory App Icon Loading**
  - Added a persistent SQLite `icon_cache` table keyed by executable path + `mtime_ms` so unchanged icons load instantly on restart with zero PowerShell spawns.
  - Replaced per-app synchronous `execSync` extraction with async batched `spawn()` (`launcher:extract-discovered-icons`) and reduced extracted icons from `128×128` to `64×64` (~4× smaller in memory and over Socket.IO).
  - Added optimistic instant UI updates when dragging, swapping, or clicking apps onto deck slots.
- **Cleaner App Discovery**
  - Filtered Windows/Office background services and helper utilities from the Deck Builder dock and deduplicated entries by path and name.
