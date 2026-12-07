# Stretch Desk

A desk-break timer for macOS. Schedules work intervals, then takes over your screen with a guided routine — stretches, strength, movement, or meditation — so you actually take the break. Routines are personalised by an onboarding profile and built on the fly from an expert-tagged exercise library.

**Current version:** `1.0.0` — universal Apple Silicon + Intel binary, unsigned.

---

## What it does

Pick a category. Hit Start. Work for your chosen duration. A configurable number of seconds before the break (default 10s), a small countdown pill appears in the corner of your active monitor with a chime. When the work timer hits zero, a screen-covering overlay opens with a guided routine — auto-advancing through named, timed steps and showing a full description for each exercise. When the routine ends, hit Done; the main timer comes back.

The break overlay is **deliberately not macOS native fullscreen** — that creates a new Space and triggers a system feedback sound when summoned mid-Mission-Control. Instead it's a borderless, always-on-top window sized to the active monitor. Trade-off: the macOS menu bar stays visible at the top.

## UI / UX shell

Tabs in nav order: **Profile · Timer · Progress · Friends · Settings** — a top bar on desktop-sized windows, a bottom tab bar on phone-sized ones.

- **Profile** ([src/routes/Profile.tsx](src/routes/Profile.tsx)) — the personalisation layer. Edit workout space, skill level, areas of focus, lie-down access, and equipment. "Re-take onboarding" re-opens the wizard pre-filled; nothing changes until you save.
- **Timer** ([src/routes/Timer.tsx](src/routes/Timer.tsx)) — progress ring around the countdown, category cards, Start/Stop, **Break now** (an on-demand break without waiting for the timer), and today's progress toward the daily goal. **Hidden while a break overlay is up**, so the 10-second anti-skip lockout can't be bypassed by clicking Stop on the still-visible timer.
- **Progress** ([src/routes/Progress.tsx](src/routes/Progress.tsx)) — the health-tracking dashboard, all derived from the persisted break history by [stats.ts](src/features/timer/stats.ts): daily-goal ring, current/best streak, minutes moved per day (last 7 days), **body coverage** (which body areas your breaks actually worked, with a nudge when a focus area has been neglected), the **post-break check-in trend** (how your body feels, this week vs last), break mix, and recent activity.
- **Friends** ([src/routes/Friends.tsx](src/routes/Friends.tsx)) — a Strava-style weekly leaderboard with no backend. You copy a **share code** (display name + headline totals only — never the break history or profile), a friend pastes it, and you both appear ranked by minutes, breaks, or streak. Codes are validated as untrusted input and flagged "out of date" after 7 days. Logic lives in [share.ts](src/features/social/share.ts); the `Snapshot` shape is what a sync server would hand out later, so the UI doesn't change when cloud sync lands.
- **Settings** ([src/routes/Settings.tsx](src/routes/Settings.tsx)) — preset buttons for work duration (15/25/45/60/90 min), break duration (5/7/10/15 min), pre-break warning lead time (Off/5s/10s/30s), and daily goal (2/4/6/8 breaks); an **Auto-start next work session** toggle; a **Launch at login** toggle (desktop only, via `tauri-plugin-autostart`); **Reset progress**; and an **About** panel with the app version.
- **Onboarding** ([src/routes/Onboarding.tsx](src/routes/Onboarding.tsx)) — 4-step first-launch wizard: workout space (+ lie-down toggle) → skill level → areas of focus → equipment. Skippable with safe defaults. Re-runnable any time from the Profile tab. Routed at `/onboarding`; redirected to from `/` if `profile.onboardingComplete === false`.
- **Warning pill** ([src/routes/Warning.tsx](src/routes/Warning.tsx)) — 240×72 always-on-top window in the top-right of the cursor's monitor. Counts down with a one-shot chime synthesised from a pre-rendered `AudioBuffer` (no scheduled audio events, immune to the AudioContext suspend/resume bugs that plagued earlier versions in Mission Control).
- **Break overlay** ([src/routes/BreakOverlay.tsx](src/routes/BreakOverlay.tsx)) — covers the active monitor. Header shows category emoji + title (and routine sub-name for legacy categories). Step counter + thin progress bar. Big step name, a **demonstration media frame**, left-aligned scrollable description, large per-step countdown, "Next exercise →" affordance. Auto-advances on step timer expiry. "Routine complete" state when all steps done. Done button locked for the first 10 seconds; Skip button confirms before dismissing. Done vs Skip is now reported back through `finish_break` so the store can log the break honestly (only completed breaks count toward streaks).

  The **media frame** is the funded-content slot: each `RoutineStep` carries an optional `media` path resolved from [src/content/media.ts](src/content/media.ts) (keyed by movement name). When a step has produced media it renders the image/looping video; until then it shows a designed placeholder. Dropping in real content is a data edit to `media.ts`, no code change.

- **Menu-bar tray** ([src-tauri/src/lib.rs](src-tauri/src/lib.rs)) — Stretch Desk lives in the macOS menu bar. Closing the main window hides it to the tray instead of quitting, so the work/break timer keeps running in the background. Left-click the tray icon to reopen; the tray menu offers Open / Quit.

All settings, profile, history and friends persist via Zustand's `persist` middleware (`localStorage`, key `stretch-desk:timer-v1`, version 3). Whatever is in storage is validated field-by-field on every launch (`sanitizePersisted`), so an older or corrupted blob can never put the app in a state the UI can't represent. In-flight session state (phase, deadline) is deliberately not persisted — resuming a half-elapsed work cycle from yesterday would be wrong.

The work timer is **wall-clock based** (a stored deadline, not a tick counter), so it stays accurate when the hidden window's timers are throttled. If the deadline is found more than two minutes in the past — the Mac was asleep — a fresh work interval starts instead of firing a break the moment you sit back down.

After a break, Done leads to a one-tap **check-in** ("How does your body feel?"). Breaks are credited with the time actually spent, not the scheduled length.

## Content & personalisation

The exercise library is the product moat. Hand-authored, clinically grounded, expertly tagged.

- **Source of truth:** [stretch_desk_movements_v2.xlsx](stretch_desk_movements_v2.xlsx), a 7-sheet workbook with 130 stretches + 128 strengthening movements across 13 clinical complexes.
- **Per-item metadata:** Area of Body, Primary Target Muscle, Other Target Muscles, Duration, Repetitions, Hold (s), Movement Skill Level (beginner/intermediate/advanced/pro), Can Be Completed (Seated / Standing / Seated or standing / Lying down), Additional Equipment, and a full authored **Description** that becomes the on-screen instruction during a break.
- **Conversion:** [scripts/build-library.py](scripts/build-library.py) reads the xlsx and emits [src/content/library.ts](src/content/library.ts) — a fully typed module with `STRETCH_LIBRARY: LibraryItem[]` and `STRENGTHEN_LIBRARY: LibraryItem[]`. Re-run after every spreadsheet edit: `python3 scripts/build-library.py`.

The **profile** model drives selection:

| Field | Type | Purpose |
| --- | --- | --- |
| `areasOfFocus` | `UserBodyArea[]` | Pick from Neck, Shoulders, Chest, Back, Hips, Legs, Arms. Each user area maps to one or more clinical complexes ([USER_AREA_TO_CLINICAL](src/content/library.ts)). |
| `skillLevel` | `beginner / intermediate / advanced / pro` | Cumulative ceiling — selecting Advanced includes beginner + intermediate + advanced items. |
| `workspace` | `seated / standing-ok` | Seated-only workspaces exclude standing items. |
| `canLieDown` | `boolean` | Required for any `Lying down` exercise. Defaults off. |
| `equipment` | `string[]` | One or more of: towel, tennis-ball, resistance-band, foam-roller, yoga-mat, weights. "None" leaves the array empty and serves bodyweight-only content. |

The **routine builder** ([src/features/timer/routineBuilder.ts](src/features/timer/routineBuilder.ts)) is a pure function `buildRoutine(profile, category, targetSeconds) → BuiltRoutine`. It:

1. Picks the source — stretch library, strength library, or a hardcoded legacy routine for Move/Meditate (see below).
2. Filters by skill ≤ profile, by workspace/lie-down context, and by equipment availability. The filter is strict: if nothing matches, the routine is empty and the overlay says so, rather than falling back to exercises the profile rules out. (Tests assert every profile combination yields a routine with today's library.) Equipment text is parsed as alternatives ("X or Y"), "optional" gear never blocks an exercise, household items (chair, wall, step) are always allowed, and gear the profile can't express (pull-up bar, stability ball) is hidden.
3. Scores each candidate: items whose clinical area is in the user's focus set weight ×4, others ×1. With no focus selected, scoring is uniform — a full-body sample.
4. Weighted-random samples without replacement until accumulated duration meets the target.
5. Returns ordered `RoutineStep[]` with name, durationSeconds, and the authored description as the on-screen instruction.

**Legacy routines** ([src/content/legacyRoutines.ts](src/content/legacyRoutines.ts)) cover the two categories the library doesn't: Move (Water run / Floor lap / Fresh air / Stairs) and Meditate (Box breathing / Body scan / 5-4-3-2-1 grounding / Single-point focus). One is picked at random per break.

## Tech stack

- **Tauri 2** (Rust desktop shell, three webviews: `main`, `break`, `warning`)
- **React 19** + **TypeScript** + **Vite 7**
- **Zustand 5** with `persist` middleware
- **react-router-dom 7** with `HashRouter` for in-webview navigation
- **Tailwind CSS 3** with a custom dark palette
- **Web Audio API** for the chime
- **openpyxl** (Python) for the spreadsheet → TypeScript build step

Window lifecycle is coordinated from Rust ([src-tauri/src/lib.rs](src-tauri/src/lib.rs)): the break and warning webviews are summoned via `invoke` calls from the main webview's timer store, and dismissed via Tauri events back to main. The break overlay picks its target monitor based on the cursor's current position; the main window is hidden during a break and restored when the overlay closes.

## iOS app (primary distribution)

Stretch Desk ships to the App Store as an iPhone app (iPad support is planned alongside video content): the same web build wrapped in a native shell with [Capacitor](https://capacitorjs.com) (project in [ios/](ios/), config in [capacitor.config.ts](capacitor.config.ts)).

```bash
npm run ios                # build the web app and sync it into the Xcode project
npm run ios:open           # …then open Xcode (Run ▶ for simulator/device, Product → Archive to upload)
```

What the native shell adds, all behind [src/platform.ts](src/platform.ts):

- **Break reminders as local notifications.** iOS suspends timers in the background, so pressing Start schedules a notification for the end of the work interval. Tapping it opens straight into the break. Coming back within an hour of a missed reminder still starts the break; after that the timer just resets.
- **Durable storage.** Settings, history and friends are saved to UserDefaults (`@capacitor/preferences`) rather than the webview's `localStorage`, which iOS can evict.
- **Screen stays on during a break**, with a chime and haptic tap on each step change.

Submission steps, listing copy and review notes are in [docs/app-store.md](docs/app-store.md).

## Web & desktop

Everything host-specific goes through [src/platform.ts](src/platform.ts). Outside Tauri the same code runs as a plain web app: the break takes over the page instead of opening an overlay window, the pre-break warning is an in-app banner, and desktop-only settings are hidden. `npm run build` produces an installable PWA in `dist/` (manifest, icons, offline service worker) — host it on any static host and "Add to Home Screen" on a phone. This is the cheapest route to a mobile offshoot; note that a phone browser suspends timers in the background, so on mobile the product is on-demand guided breaks ("Break now") plus tracking and friends, not a background scheduler. Scheduled reminders on mobile need the native build (Tauri 2 iOS/Android or similar) with local notifications.

## Tests

```bash
npm test                   # vitest — 63 tests
npm run check              # typecheck + tests
```

[tests/](tests/) covers the timer state machine (late ticks, sleep, clock changes, duplicate events), stats (streaks across DST/month/year boundaries, corrupt records), the routine builder (every profile combination against its constraints), equipment matching, share-code validation, and persisted-state repair.

## Build & distribute

```bash
npm install
npm run tauri dev          # local dev
npm run dist               # universal aarch64 + x86_64 .dmg + .app
```

To regenerate the exercise library after editing the spreadsheet:

```bash
pip3 install openpyxl      # one-time
python3 scripts/build-library.py
```

Distribution artifact: `src-tauri/target/universal-apple-darwin/release/bundle/dmg/stretch-desk_<version>_universal.dmg`.

Currently **unsigned** — testers will hit Gatekeeper on first launch and need to either right-click → Open or run `xattr -dr com.apple.quarantine /Applications/stretch-desk.app`. Releases live at [github.com/teeksONE/stretch-desk/releases](https://github.com/teeksONE/stretch-desk/releases).

## License

Proprietary. See [LICENSE](LICENSE). Source is viewable on GitHub for reference and discussion; no rights are granted to copy, modify, redistribute, or commercialise.

## Known limitations

- macOS menu bar visible at the top of the break overlay (intentional — see above).
- Unsigned: Gatekeeper warning on first launch on any clean machine (fixed by Apple Developer enrollment + notarisation — post-funding).
- macOS only: no Windows or Linux build yet.
- No true idle detection yet: sleep is handled (see above), but a break can still fire while you're away from an awake machine.
- Friends comparison is snapshot-based: numbers update only when a friend sends a fresh code. Live feeds, kudos and automatic sync need accounts and a server (v3.0).
- Health tracking is self-contained (breaks, minutes, body coverage, check-ins). Apple Health / Google Health Connect integration needs the native mobile build.
- Exercise **media** is not yet produced: every movement has a full authored text description and a designed placeholder frame, but no photo/video demo. Producing that visual library is the funded work — the slot is already built (see below).
- Move and Meditate categories use a small set of legacy hardcoded routines; only Stretch and Strength are library-driven.

## Roadmap

**v1.0 (current) — Polished single-user product.** Streak / breaks / minutes-moved tracking on Profile, menu-bar tray with close-to-tray, launch-at-login, About panel, the demonstration media slot, and a full authored text library for every Stretch/Strength movement. The app is feature-complete and demo-ready for a single user.

**v1.1 — Frictionless install + updates.** Apple Developer Program enrollment, code signing + notarisation (no Gatekeeper warning), and an auto-updater. Idle detection so breaks don't fire when you're away.

**v2.0 — Video instructions.** The funded release: professionally produced video demonstrations for the 258-movement library, wired into [media.ts](src/content/media.ts). The slot is already built — each break step renders its video the moment the entry exists, no code change. This is the primary investment ask: funding turns "read the instructions" into "watch and follow along."

**v2.x — Windows.** Tauri `--target x86_64-pc-windows-msvc`, separate Authenticode signing.

**v3.0 — B2B SaaS.** Auth, cloud sync, org/team layer, admin web UI, billing, SSO, calendar integration, privacy posture. The cut at which this is sellable to companies.
