# Changelog

All notable changes to Zenith are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). APKs and IPAs are
attached to each [GitHub Release](https://github.com/apurvamukherjee/Zenith-Own-the-peak/releases).

## [Unreleased]

### Added
- **Your own anime character** (`/character`). Twelve hairstyles, eyes, faces, outfits, gear, auras, colours and ten places to stand, saved on your device. It greets you on Home with a line about your day, trains beside you on Train, celebrates records and finished workouts, and is on your share pictures.
- **It grows the way you train.** Six body parts graded E to S from your lifetime sets, and the ones you train are the ones that get bigger. Each of the 20 levels opens something new to wear.
- **An anime opening** over the start of the app (about a second once a day, shorter after that, and a tap skips it), and a small you who runs while anything loads, from before the app's own code has arrived.
- First launch starts with picking a character, who then asks the setup questions.
- **A target for every set.** Zenith reads your last workouts and says what to put on the bar, and why: one step up when you hit the top of the range, the same again when you didn't, a reset when you've been stuck for three workouts.
- **Plates and warm-ups.** The plates for each side of the bar, drawn, plus a warm-up ramp to your working weight. Set your bar, plates and dumbbell steps in Settings → Training.
- **Swap, add, remove.** Swap a taken machine for a match, add an exercise or an extra set, for today only or in the plan.
- **Ready check.** Two taps before you start (soreness, energy) plus last night's sleep ease or hold today's targets.
- **Training blocks.** Four to eight weeks with an easy week at the end, set from the planner.
- **Past workouts** (`/history`): every session with its sets, editable, deletable with undo, and shareable.
- **Share card.** A finished workout as a picture, made on your phone.
- **Effort and notes.** Rate a set while you rest, keep a note per exercise and per workout.
- **Works with no signal.** The app now opens offline, and a new version waits for you to tap Update.
- Rest ends with a sound (three ticks and a bell), the screen stays on while you train, and the countdown survives a reload.
- **Quick log lives in the dock.** The bolt sits beside the tabs on every screen: water in one tap, then meals, sleep, spending, a note and more, plus search, which phones had no way to open.
- App version at the bottom of Settings.
- ESLint in CI, tests for dates, and tests that a database and a backup from the last release open intact.

### Fixed
- Bodyweight lifts couldn't be logged at 0 kg. They now count your own weight plus whatever you add.
- Drop sets were left out of volume.
- A workout that ran past midnight split in two.
- Home counted skipped sets as still to do.
- The first set was pre-filled with the reps from your last, tired set.
- Logging your bodyweight twice in a day failed.
- Deleting a day in the planner took one tap and couldn't be undone.
- Switching plans blanked the names of old workouts.
- Pinch zoom was blocked.
- The app's own Reduce motion switch didn't reach every animation.
- Nutrition and the weekly review ignored the protein target from Settings and used 1.8 g per kg instead. They now follow the target you set.
- Bodyweight sets logged before this version counted only the added weight. They now use the bodyweight you had logged at the time.
- Opening Tasks asked for your location even with no place-based task.
- Small and low-contrast text: nothing in the app is under 11px now, and the light theme's red, gold and green are dark enough to read.
- Buttons on the Home tiles, time pickers and list menus work properly with a screen reader.
- Search only listed the first 40 exercises. It has all of them, and opens straight to that exercise's progress.

### Changed
- **Train rebuilt.** The set you're on fills the screen with one big Log button, the rest is a list, and a rev counter fills as you go. Focus is the same thing with everything else gone.
- **Planner rebuilt.** Days fold away, exercises drag to reorder.
- **Progress rebuilt** around one question per section: am I stronger, what are my records, what have I trained.
- **Home** puts today's training right under the summit, and hides the "Up next" deck when nothing is pressing.
- **Calendar** days fill up with their score, so a month reads at a glance.
- Train uses both halves of a laptop screen.
- The back button and the tracker chips share one row, and page titles scroll away with the page.
- Pages open without waiting for the last one to fade out, and the other tabs load in the background.
- "This week" in Stats is now called "Last 7 days", which is what it always showed.
- **The whole app is drawn like an anime.** Ink lines round every panel, flat cel shading, speed lines and starbursts, an indigo night theme and a printed-page day theme, a kanji stamp for each screen, and impact frames for records and level-ups.
- Tighter gutters, spacing, rows, dock and inputs so more fits on one screen, with bigger condensed numbers.
- Fonts: Dela Gothic One for titles, M PLUS 1 for text and Archivo for numbers, all served by the app. The old title-card fonts stay in `public/fonts/` for the cinematic.
- Your avatar is your character's face until you set a photo.

### Removed
- **Winter Arc.** The event is over: its page, cards, reminders, badges, calendar layer and leaderboard board are gone. The days you logged stay in the database and in backups, and the XP they earned still counts.
- `CHANGES.md`, a stale note about one old patch. This file is the changelog.

## [1.5.0] - 2026-11-04

### Added
- Signed APK releases from GitHub Actions: pushing a `v*.*.*` tag builds, signs, verifies and publishes the APK ([docs/RELEASING.md](docs/RELEASING.md)).
- MIT `LICENSE`, `CONTRIBUTING.md`, issue forms and a CI workflow (typecheck, tests, build).
- `npm test` script.
- A 52 s 1080p cinematic walkthrough (`docs/cinematic.mp4`) with an original synthesized soundtrack, plus `scripts/cinematic/` to re-record it from the live app.
- PR flags are re-derived when a set is deleted, edited or restored.

### Changed
- README rewritten for the current app: cinematic preview and download link, 15 new screenshots, and the Winter Arc, Spending, Habits, Tasks, Reward Vault and Leaderboard modules. Counts corrected (100 badges, 148 exercises, 21 screens).
- Startup bundle 777 kB → 499 kB: the Convex cloud layer only loads when it's configured.
- Coach-mark tips sit next to what they explain and stay dismissed; the quick-log button tucks into an edge tab while scrolling.
- README opens with a one-line description, install command and live link, and its privacy section mentions Vercel Web Analytics on the hosted web version.

### Fixed
- Dismissed coach-mark tips no longer come back on every visit.
- Two fast first-set taps can't create duplicate workout sessions.
- Water pace no longer says "Way behind" when you're a couple hundred ml short right after waking.
- Focus timer keeps real time when the phone is locked.

## [1.4.0] - 2026-10-26

### Added
- Winter Arc (Nov 1 → Dec 31): a daily 61-day drill with debt, reserves, Exam Mode, weekly bosses, a festival Gauntlet and a Wrapped recap.
- Drill formats: EMOM, 20s/10s intervals and ladders, with a built-in timer.
- Arc page with a frost map of all 61 days, chapters, winter badges and a "How it works" explainer.
- Body map: muscles light up as you log sets; weekly volume per muscle in the Planner; muscle heat in Progress; custom exercises with their muscles.

### Fixed
- "Complete full day" no longer freezes the app.
- The arc card loads on rest days, and the vow, boss and Wrapped sheets stay open.

## [1.3.4] - 2026-10-22

### Added
- Set table with an edit sheet and swipe-to-delete; rest dock above the bottom nav.
- Reorder, skip or add exercises for today, and pair any two into a superset mid-workout.
- Session summary card at the end of a workout.
- First iOS build of this version (unsigned IPA).

### Changed
- Backup screen shows the last backup date and previews a restore before replacing anything.
- Zenith asks Android to keep its storage persistent on every launch.

## [1.3.3] - 2026-10-18

### Changed
- Redesigned Today's Summit card on Home and a cleaner 7-day week strip.
- Summit dial and sleep clock scale with screen size.

### Fixed
- Sleep clock labels no longer overlap; Tasks grid fits small phones; tier names readable in light mode.

## [1.3.2] - 2026-10-18

### Fixed
- Pages scroll when the swipe starts on a card, not only in the gaps.
- XP is granted once per day instead of on every launch.
- The leaderboard shows the weekly discipline average.
- Dates between midnight and 5:30 AM no longer slip back to yesterday.
- All-day event export end dates; restoring a non-backup file now errors instead of wiping data.

## [1.3.1] - 2026-10-14

### Fixed
- Screens no longer draw under the status bar on Android 15+.

## [1.3.0] - 2026-10-14

### Changed
- Redesign across every screen.

### Fixed
- Export buttons open the native share sheet on Android (they did nothing before).
- Cloud auto-backup runs whenever you're signed in and no longer re-uploads in a loop.

## [1.0.1] - 2026-10-14

### Fixed
- Notifications and haptics now work in the Android app.

## [1.0.0] - 2026-10-13

### Added
- First Android build with native reminders and a rest-timer notification.

[Unreleased]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/compare/v1.5.0...HEAD
[1.5.0]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/compare/v1.3.4...v1.4.0
[1.3.4]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/compare/v1.3.3...v1.3.4
[1.3.3]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/compare/v1.3.2...v1.3.3
[1.3.2]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/compare/v1.0.1...v1.3.0
[1.0.1]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/apurvamukherjee/Zenith-Own-the-peak/releases/tag/v1.0.0
