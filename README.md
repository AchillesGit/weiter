# Weiter

A personal workout companion built with React, TypeScript, Vite and Supabase.

Track the first set, move through a rolling four-day plan, time your rests and see weight and repetition trends together. Includes local persistence, JSON backups and explicit cloud synchronization with revision checks.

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

To install on iPhone, open the deployed HTTPS address in Safari, use **Share → Add to Home Screen**, then open the installed app and sign in. Enable rest notifications under **Mehr**. Background notifications require permission and connectivity; Focus and device settings affect alerts. This is a web push reminder, not a guaranteed native alarm.

## Backend

The configured Supabase project supplies the private plan, authenticated state storage and a server-side push dispatcher. The frontend contains only a publishable API key and a public VAPID key. Private credentials remain in Supabase Vault. RLS and a signup restriction protect the personal account.

Files under `supabase/` document the backend design. Personal addresses are replaced with `owner@example.invalid`; configure them before reusing this schema. Do not blindly reapply these SQL files to an existing project. No workflow in this repository changes the database or deploys backend functions.

Before moving to another hostname, update Supabase Auth's Site URL and redirect allowlist to the exact HTTPS address, including `/weiter/`. Database data stays private; the login page and application source are public.

## Current scope

- First-set recording with last values per plan position.
- Three-set workflow, 90/120-second rests, +30 seconds, defer and skip.
- Workout resume, rolling training days and activity history.
- Weight and repetition charts; historical undated weeks remain distinct from real workout dates.
- Private historical training phases from `training_seed.archive`: previous five-day split, exercise substitutions and repetitions-only entries. Matching positions precede the current four-day phase; archive-only exercises stay selectable. This read-only archive never changes the active plan or invents workout dates.
- Local storage, JSON backup, manual cloud synchronization.
- Web push subscriptions, private alarm queue and authenticated server dispatcher.

Cloud login and push delivery should be verified on a real iPhone after installing the PWA. Full plan editing and multi-user support are outside version 0.1.
