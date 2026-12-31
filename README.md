# Weiter

A personal workout companion built with React, TypeScript, Vite and Supabase.

Track the first set, move through a rolling four-day plan, time your rests and see weight and first-set volume trends together. Includes local persistence, JSON backups and automatic cloud synchronization with revision checks.

## Development

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5175/. The default view requires the personal Supabase account. In development only, `?demo=1` loads completely fabricated example data. Real workout history is not included in this repository or in the public build. Files matching `*.local.json` are private local files and must never be committed.

```sh
npm test
npm run build
```

## Hosting

GitHub Actions tests and builds `main`, then publishes only `dist/` to GitHub Pages. The deployment base is `/weiter/`. The manifest, service worker, notification links and authentication redirect respect this path. HTTPS is supplied by GitHub Pages. Never expose the development server publicly.

To install on iPhone, open the deployed HTTPS address in Safari and use **Share → Add to Home Screen**. Safari and an installed PWA have separate authentication storage. To set up the account once, sign in with the email link in Safari, then choose **Mehr → Passwort für die App** and set a password. Open the installed app and sign in directly with the same email and password; no browser redirect is involved. Sessions are persisted and refreshed by the Supabase client. Email-link sign-in remains available in the browser for initial setup and account recovery. Passwords are never stored in application backups or local training state.

Enable rest notifications under **Mehr**. Background notifications require permission and connectivity; Focus and device settings affect alerts. This is a web push reminder, not a guaranteed native alarm.

## Backend

The configured Supabase project supplies the private plan, authenticated state storage and a server-side push dispatcher. The frontend contains only a publishable API key and a public VAPID key. Private credentials remain in Supabase Vault. RLS and a signup restriction protect the personal account.

Files under `supabase/` document the backend design. Personal addresses are replaced with `owner@example.invalid`; configure them before reusing this schema. Do not blindly reapply these SQL files to an existing project. No workflow in this repository changes the database or deploys backend functions.

Before moving to another hostname, update Supabase Auth's Site URL and redirect allowlist to the exact HTTPS address, including `/weiter/`. Database data stays private; the login page and application source are public.

## Current scope

- First-set recording with last values per plan position.
- Three-set workflow, 90/120-second rests with a compact header timer.
- Workout resume, rolling training days and activity history. Active workouts can be discarded after confirmation; this removes only that workout and its timer, and keeps the selected day.
- History opens the active exercise and repetition range when entered during a workout. Exercise names appear once; range buttons select separate histories, merging matching positions only when the name, repetition range and weight convention agree.
- Weight and first-set volume charts with tappable values, repetitions and dates, an unlabeled observation axis and dismissible point details. No redundant entry list.
- Private historical training phases from `training_seed.archive`: previous five-day split, exercise substitutions and repetitions-only entries. Matching positions precede the current four-day phase; archive-only exercises stay selectable. This read-only archive never changes the active plan or invents workout dates.
- Local storage, JSON backup and automatic cloud synchronization after edits and completed workouts.
- Web push subscriptions, private alarm queue and authenticated server dispatcher.

Cloud login and push delivery should be verified on a real iPhone after installing the PWA. Full plan editing and multi-user support are outside version 0.1.

## Training flow and reminders

The exercise strip follows the active exercise; the session progress counts completed sets.
Logging the final open set automatically saves the workout and opens a summary. Previously skipped
exercises stay skipped. Early finish and discard remain available in the header menu.
The rest timer disappears at zero. History shows the latest 15 observations in one chart;
undated observations retain their phase/week label and use equal observation spacing.
Satzvolumen means recorded weight × repetitions of the **first set**, using the exercise's
existing weight convention (e.g. per dumbbell). Later sets have no recorded repetitions,
so neither a full workout volume nor an estimated value is displayed. The summary compares
first-set volume against the previous recorded observation. Activity defaults to the last
28 local calendar days and also supports individual months.

For the 10-minute inactivity push reminder, apply
`supabase/migrations/20261222_inactivity.sql` once to the existing project, then deploy the
updated `dispatch-rest-alarms` function before deploying the frontend. Keep the project's
existing private VAPID/contact configuration when deploying; the committed owner address
is a placeholder. Do not reapply the initial schema files. Update the existing cron job's
command from `supabase/schedule.sql` to check both queues, preserving its interval and
Vault configuration. Rest reminders cannot overwrite inactivity reminders.
An inactivity reminder is scheduled on workout start, reset by each logged set and deleted
on finish/discard. Browsing, changing exercises and extending rests do not reset it.
Delivery still depends on permission, connectivity and the existing server schedule.
The migration and function were deployed and database behavior verified on 2026-12-22.
Actual push delivery on an installed iPhone PWA with its screen locked remains untested.

Historical observations may include a date in YYYY-MM-DD format inferred from the
first appearance of a workout in Sheets revision snapshots. Keep the original phase,
day and week. Leave copied starting values, corrections and ambiguous dates undated.
The activity view counts one imported session per calendar day and gives completed
app workouts priority on overlapping days. Imports do not advance the current split.
Only matching dates are merged into existing local plan histories on login or restore.

## Compact training and cardio

The set indicators sit to the left of a small first-set volume sparkline containing the last
seven observations for the same exercise, repetition range and weight convention. The first recorded set of the active
workout appears immediately in that comparison; later set completions add no points. Missing weights leave gaps rather than estimated volumes.
The rest countdown and stop button remain visible in the header across tabs; the timer disappears
at zero. The history chart plots only weight and volume; repetitions appear in point details.

Activity is a calendar with two summary cards: total sessions and weekly averages for strength
and all sport. Select a past or current day and use the inline **Cardio hinzufügen / entfernen**
action. There is no cardio form or session list. Green dots mark strength and blue dots mark
cardio; both can appear on one day. Strength days keep their green background. New cardio marks
store only an ID and local calendar date. Existing named/duration-based entries still load and
retain their metadata; removing a date removes its cardio entries together. Future dates cannot
be marked. Weekly averages use the selected period divided by seven. Cardio remains included in
local storage, backups and the automatic cloud synchronization without a database migration.

Historical split names are hidden; undated history details show only their original week.
Internal phase metadata remains for chronological ordering and import compatibility.
The month input fills the same width as the cards. The mobile viewport locks zoom, touch-action
allows scrolling without pinch zoom, and Safari gesture events are suppressed. Form controls
use mobile-safe font sizes to avoid automatic focus zoom.

The app icon is a flat lime dumbbell on the app’s dark green background. The original vector
is `public/icon.svg`; `scripts/render-icons.mjs` renders matching PNG assets for the header,
favicon, Apple touch icon, notifications and PWA manifest. A padded maskable asset keeps
the dumbbell inside the launcher safe area. The older illustration proposals remain in `design/`.
An existing iOS home-screen shortcut may need to be added again to refresh its saved icon.

The active exercise card has no defer or skip actions. Early finish and discard remain in the header menu.

## Automatic backup and private activity imports

Authenticated state changes are queued for cloud backup after a short debounce; completing a
workout flushes immediately. A single writer serializes revisions, retaining the newest state
while a previous request is in flight. Offline or failed requests keep the local state and retry
on reconnection, every ten seconds and when leaving the page. A completed-workout summary shows
whether the cloud has acknowledged the save. Without a connection, local persistence remains the
pending queue until the next successful retry or app launch.

Startup restores a real cloud backup on a fresh installation. Dirty local and independently
changed cloud states are never silently overwritten: revision conflicts stop automatic writes
and preserve both copies for the explicit synchronization control under **Mehr**. Browser-local
copies are retained before a deliberate cloud replacement. Cloud writes use compare-and-swap
on the existing revision column; no database schema or permissions change is required.

Private calendar imports and user-reported recovery dates can be staged in the existing
`training_state.data.activityImports` array. An import-only row (`activityImportOnly: true`,
no workouts) merges those dates into the local state without replacing workouts, timers or plan
progress. The marker contains only an ID, local date, kind and optional provenance/estimated flag;
it never creates fictional exercise performance. Completed local backups are recovered only for
reported strength dates and only when their original workout IDs are missing. Existing recorded
sessions take precedence over same-day markers. Imported cardio can be dismissed; its ID remains
in `dismissedActivityImports` so later loads do not restore an intentionally removed mark.
Calendar import data stays in the authenticated database and is never bundled in the public app.

## Synchronization recovery

The known tracking phone automatically keeps local workout progress when it contains
all cloud workouts and recorded sets. Lost upload responses are reconciled by comparing
snapshots before retrying; writes still use revision checks and run one at a time.
Before replacing a divergent older cloud snapshot, the app retains up to three copies
under the per-account `weiter-cloud-backups-*` browser storage key. New installations
restore the cloud state. Incomparable edits require an explicit choice under Mehr;
the confirmation uploads this device's state after retaining the cloud copy.
Ordinary successful saves are silent. A small warning appears after three consecutive failed attempts and
clears after recovery. Slow requests in flight do not count as failures; revision conflicts
remain immediately visible. Browser backups are local to that browser; JSON export remains
available for a separate backup.


## Focus blocks and mobile tracking

The first focus block is offered after the next tracked completion of day 4, so the existing
four-day training phase can finish its current cycle. This introductory rule is persisted once;
restoring or reopening does not recount old workouts. The offer can be postponed and remains
under **Mehr**. Subsequent base phases offer a block after eight cycles. Each regular cycle
requires a tracked completed session for each of days 1–4; repeating a day does not count twice.
Discarded and entirely untracked sessions do not count. A focus block lasts six cycles, then
returns to the original base plan. An early return under **Mehr** resets the base cycle counter.
Manual changes require no active workout and start at day 1.

The focus plan retains seven exercises and 21 sets per day for the existing three-set plan.
Day 3 shoulder press becomes cable lateral raise, day 3's second leg-extension position becomes
rope crunches, and day 4 triceps press-down becomes machine reverse fly. Replacement exercises
use 3 × 10–20 at 1–0 RIR and retain the original position's rest. Rows, both curl positions and
overhead triceps work remain. The existing lat pulldown comes first on days 1 and 3.
Base and focus plans, counters and per-workout exercise snapshots travel with local storage,
JSON exports and the existing cloud JSON state, without a schema migration. Replacement IDs
keep different exercises' performances separate. Completed sessions keep their own exercise
names and prescriptions after switching back. Recovery replays deterministic block counters
when reconciling an interrupted upload; unrelated plan edits still require conflict resolution.

The weight-increase hint includes a conservative Epley estimate for the existing +2.5 kg step,
without changing the entered load or reps. Zero-weight and invalid estimates are omitted.
The header pause control is a stop square and the workout menu closes on an outside pointer,
Escape or an action. The history chart selects the nearest observation from a tap anywhere
across the plot height and includes 44 px navigation controls. Scroll gestures do not select.

Validation: `npm test` includes block lifecycle, compatibility, history and sync recovery cases.
`npm run build` checks TypeScript and the production bundle. The optional
`scripts/check-mobile.mjs` uses Playwright and a local development server at port 5175 with
fabricated data at 320, 375 and 430 px. `scripts/check-sync.mjs` verifies the live synchronization hook with simulated failures and
recovery. All browser scripts accept `PLAYWRIGHT_MODULE` and
`CHROMIUM_PATH` to use an existing installation. These checks do not replace testing an installed
iPhone PWA's icon refresh and real touch behavior.
