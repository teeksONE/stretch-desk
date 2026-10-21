# Stretch Desk

A desk-break timer for macOS. Schedules work intervals, then takes over your screen with a guided routine — stretches, strength, movement, or meditation — so you actually take the break. Routines are personalised by an onboarding profile and built on the fly from an expert-tagged exercise library.

**Current version:** `1.0.0` — universal Apple Silicon + Intel binary, unsigned.

---

## What it does

Pick a category. Hit Start. Work for your chosen duration. A configurable number of seconds before the break (default 10s), a small countdown pill appears in the corner of your active monitor with a chime. When the work timer hits zero, a screen-covering overlay opens with a guided routine — auto-advancing through named, timed steps and showing a full description for each exercise. When the routine ends, hit Done; the main timer comes back.

The break overlay is **deliberately not macOS native fullscreen** — that creates a new Space and triggers a system feedback sound when summoned mid-Mission-Control. Instead it's a borderless, always-on-top window sized to the active monitor. Trade-off: the macOS menu bar stays visible at the top.

## UI / UX shell

Tabs in nav order: **Profile · Timer · Settings**.

- **Profile** ([src/routes/Profile.tsx](src/routes/Profile.tsx)) — the personalisation layer plus a **progress dashboard** (day streak, breaks this week, lifetime breaks taken, total minutes moved — derived from the persisted break history by [stats.ts](src/features/timer/stats.ts)). Edit workout space, skill level, areas of focus, lie-down access, and equipment. Re-take onboarding link at the top.
- **Timer** ([src/routes/Timer.tsx](src/routes/Timer.tsx)) — small main window. Category buttons, work/break duration summary, Start/Stop. **Hidden while a break overlay is up**, so the 10-second anti-skip lockout can't be bypassed by clicking Stop on the still-visible timer.
- **Settings** ([src/routes/Settings.tsx](src/routes/Settings.tsx)) — preset buttons for work duration (15/25/45/60/90 min), break duration (5/7/10/15 min), and pre-break warning lead time (Off/5s/10s/30s), plus a **Launch at login** toggle (via `tauri-plugin-autostart`) and an **About** panel with the app version.
- **Onboarding** ([src/routes/Onboarding.tsx](src/routes/Onboarding.tsx)) — 4-step first-launch wizard: workout space (+ lie-down toggle) → skill level → areas of focus → equipment. Skippable with safe defaults. Re-runnable any time from the Profile tab. Routed at `/onboarding`; redirected to from `/` if `profile.onboardingComplete === false`.
- **Warning pill** ([src/routes/Warning.tsx](src/routes/Warning.tsx)) — 240×72 always-on-top window in the top-right of the cursor's monitor. Counts down with a one-shot chime synthesised from a pre-rendered `AudioBuffer` (no scheduled audio events, immune to the AudioContext suspend/resume bugs that plagued earlier versions in Mission Control).
- **Break overlay** ([src/routes/BreakOverlay.tsx](src/routes/BreakOverlay.tsx)) — covers the active monitor. Header shows category emoji + title (and routine sub-name for legacy categories). Step counter + thin progress bar. Big step name, a **demonstration media frame**, left-aligned scrollable description, large per-step countdown, "Next exercise →" affordance. Auto-advances on step timer expiry. "Routine complete" state when all steps done. Done button locked for the first 10 seconds; Skip button confirms before dismissing. Done vs Skip is now reported back through `finish_break` so the store can log the break honestly (only completed breaks count toward streaks).

  The **media frame** is the funded-content slot: each `RoutineStep` carries an optional `media` path resolved from [src/content/media.ts](src/content/media.ts) (keyed by movement name). When a step has produced media it renders the image/looping video; until then it shows a designed placeholder. Dropping in real content is a data edit to `media.ts`, no code change.

- **Menu-bar tray** ([src-tauri/src/lib.rs](src-tauri/src/lib.rs)) — Stretch Desk lives in the macOS menu bar. Closing the main window hides it to the tray instead of quitting, so the work/break timer keeps running in the background. Left-click the tray icon to reopen; the tray menu offers Open / Quit.

All settings and profile state persist via Zustand's `persist` middleware (`localStorage`, key `stretch-desk:timer-v1`, version 1). In-flight session state (phase, secondsRemaining) is deliberately not persisted — resuming a half-elapsed work cycle from yesterday would be wrong.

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
| `equipment` | `string[]` | One or more of: towel, tennis-ball, resistance-band, foam-roller, yoga-mat. "None" leaves the array empty and serves bodyweight-only content. |

The **routine builder** ([src/features/timer/routineBuilder.ts](src/features/timer/routineBuilder.ts)) is a pure function `buildRoutine(profile, category, targetSeconds) → BuiltRoutine`. It:

1. Picks the source — stretch library, strength library, or a hardcoded legacy routine for Move/Meditate (see below).
2. Filters by skill ≤ profile, by workspace/lie-down context, and by equipment availability.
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
- No idle detection yet (a break can fire while you're away from the machine).
- Exercise **media** is not yet produced: every movement has a full authored text description and a designed placeholder frame, but no photo/video demo. Producing that visual library is the funded work — the slot is already built (see below).
- Move and Meditate categories use a small set of legacy hardcoded routines; only Stretch and Strength are library-driven.

## Roadmap

**v1.0 (current) — Polished single-user product.** Streak / breaks / minutes-moved tracking on Profile, menu-bar tray with close-to-tray, launch-at-login, About panel, the demonstration media slot, and a full authored text library for every Stretch/Strength movement. The app is feature-complete and demo-ready for a single user.

**v1.1 — Frictionless install + updates.** Apple Developer Program enrollment, code signing + notarisation (no Gatekeeper warning), and an auto-updater. Idle detection so breaks don't fire when you're away.

**v2.0 — Video instructions.** The funded release: professionally produced video demonstrations for the 258-movement library, wired into [media.ts](src/content/media.ts). The slot is already built — each break step renders its video the moment the entry exists, no code change. This is the primary investment ask: funding turns "read the instructions" into "watch and follow along."

**v2.x — Windows.** Tauri `--target x86_64-pc-windows-msvc`, separate Authenticode signing.

**v3.0 — B2B SaaS.** Auth, cloud sync, org/team layer, admin web UI, billing, SSO, calendar integration, privacy posture. The cut at which this is sellable to companies.
