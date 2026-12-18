# Galopia

Tunisia's equestrian events, live. Galopia follows endurance rides, show jumping and racing: a federation calendar, live vet-gate timing with heart rates and positions on the course, results, rider and horse profiles, and (later) a marketplace for horses.

Languages: English, French and Arabic (right to left). Dark and light themes.

> **Status:** stages 1 to 4 are built, apart from Google sign-in ([#7](https://github.com/NadimJebali/galopia/issues/7)), and so is the home page. Next is launch hardening ([#25](https://github.com/NadimJebali/galopia/issues/25)). See [Build stages](#build-stages).

## Features

What Galopia does today. The reasons behind each rule are in [`docs/decisions.md`](docs/decisions.md).

### For everyone

- **Three languages and two themes:**
  - English, French and Arabic (right to left), with locale addresses (`/en`, `/fr`, `/ar`) and Western digits in every language.
  - Dark (the default) and light themes.
- **Home page:**
  - leads with the live endurance ride: its figures, the carpet track and leader, and the top eight of the timing, all updating live; or, with nothing live, the next event;
  - Coming up: the next five weeks' events, filtered by discipline;
  - signed in, the horses you follow, with their place in the live ride or their next event;
  - the latest results with their winners.
- **Events calendar:**
  - upcoming events by month;
  - past events with each one's winner;
  - filters for discipline, governorate and status (live, entries open), kept in the address so a filtered list can be shared.
- **Event pages:** an event's programme, entries and endurance course. Depending on its disciplines, it also has:
  - a **live** tab for endurance;
  - a **results** tab for endurance and show jumping;
  - a **race card** and a **result** for racing.
- **Live endurance:**
  - standings that update without refreshing (Server-Sent Events), with position, distance, ride time, gap, speed and last heart rate;
  - the carpet course track, a leader banner, and arrows for places gained or lost;
  - each horse's gates, with heart-rate and speed charts that are also given as tables.
- **Results:**
  - **Endurance:** final placings, and the reason each horse is out, in words with its FEI code.
  - **Show jumping:** FEI Table A against the clock with one jump-off, with penalties worked out from the rounds.
  - **Racing:** the finishing order with distances behind and times, a finishing-ladder picture, and race cards with silks, draw, weight and form.
  - There is no betting, odds or prices anywhere.
- **Rider and horse profiles:**
  - a profile for each rider and horse, with its history of results;
  - horses and riders lists with search and filters, shown 30 at a time with "Show more".
- **Accounts:**
  - sign up and sign in with an email and password (with password reset by email) or a phone number and texted code;
  - signing in returns you to the page that asked for it.
- **Follows and My Galopia:**
  - follow events, horses and riders;
  - My Galopia lists everything you follow;
  - the calendar's **Following** option shows the events you follow and those where a followed horse or rider is entered.
- **Notifications:**
  - news of what you follow: a horse passing a vet gate, being out, or finishing, and results when a competition closes, or corrected after it reopens;
  - a bell in the header with the unread count;
  - a notifications page;
  - four switches on My Galopia to choose what you hear about.

### For organisers

- **Events:** create and edit events with their competitions in programme order.
- **Endurance course and rules:**
  - loops, checkpoints and vet gates;
  - the heart-rate limit, presentation times, rests, and an optional speed cap and time limit;
  - defaults from the FEI Endurance Rules, with suggested rests.
- **Entry lists:**
  - add entries one by one, or import a CSV of up to 500 rows;
  - the import checks every row before saving anything, and matches riders and horses to existing profiles by FEI, licence or passport number, or by name and club.
- **Officials:** invite officials by mobile number to a gate; they accept after signing in with that number.
- **Running a competition:** start it on the day and close it when the results are final. Closing freezes the results into profiles and the calendar.
- **Show jumping:** the course (fences, optional arena plan, time allowed), a random start order you can adjust, and rounds entered as they happen.
- **Racing:** the race card (silks, draw, weights, ratings, going) and the result in finishing order.
- **Corrections and history:**
  - correct any gate record while a competition is live, with a note;
  - every change to an event is logged with who made it, when, and the values before and after;
  - change history is shown 100 changes at a time.

### For officials

- **An installable app that works offline**, at `/officials`:
  - records are queued on the phone and sent when signal returns, each counted once;
  - the official clock is corrected for the phone's own clock.
- **At the gate:**
  - one-tap Arrived and Departed;
  - presentation with heart rate, and pass or out with the FEI reason;
  - re-inspection after a slow recovery.
- **Timers:**
  - a presentation countdown and a rest countdown for each horse;
  - a false start is refused;
  - an overview of the gate sorted by the nearest deadline.
- **Corrections:** officials retime, change or remove their own records, even offline.

### For admins

- Find accounts and give or remove the organiser role.
- Reopen a closed competition to correct it. Closing it again makes the results anew.

### Sample data

- `pnpm db:seed` loads sample events dated around the day it runs, labelled as sample data:
  - a live endurance ride in Tozeur;
  - a closed endurance ride in Kairouan with results;
  - the La Soukra show-jumping class;
  - the Ksar Saïd races;
  - 27 horses and 24 riders.

## Design

The approved design is the **Kairouan Broadcast** direction: live sport on TV, with timing graphics woven from a Kairouan carpet.

- [`docs/DESIGN.md`](docs/DESIGN.md): the design system (colours, type, components, Arabic rules).
- [`docs/prototype/`](docs/prototype/): the clickable prototype every screen is built from, online at https://nadimjebali.github.io/galopia/ (published from main on each change). Locally, serve it with `python3 -m http.server -d docs/prototype 8765` and open http://localhost:8765.
- [`docs/PRODUCT.md`](docs/PRODUCT.md): who it is for and what it must do.
- [`docs/decisions.md`](docs/decisions.md): every product and technical decision so far. Read this before changing direction.
- [`docs/launch-checklist.md`](docs/launch-checklist.md): what to choose and do before the first real event, with the federation demo script.
- [`docs/accessibility.md`](docs/accessibility.md): what the accessibility tests check, the conventions, and the screen-reader check done by hand.

## Stack

| Part                       | Tools                                                                             |
| -------------------------- | --------------------------------------------------------------------------------- |
| Web (`apps/web`)           | Next.js 16 (App Router), React 19, Tailwind v4, shadcn/ui (Radix, RTL), next-intl |
| API (`apps/api`)           | NestJS 12, Better Auth, OpenAPI, Server-Sent Events for live timing               |
| Database (`packages/db`)   | PostgreSQL 16, Prisma 7                                                           |
| Shared (`packages/shared`) | TypeScript types and zod schemas used by web and API                              |
| Monorepo                   | pnpm workspaces, Turborepo                                                        |
| Local services             | Docker Compose: Postgres, Mailpit (email), SeaweedFS (S3-compatible storage)      |
| Tests                      | Vitest, Supertest, Playwright                                                     |

## Run it locally

You need Node 22 or newer, pnpm (`npm install -g pnpm`) and Docker.

```bash
cp .env.example .env        # local settings; the defaults match docker-compose.yml
                            # then set BETTER_AUTH_SECRET: openssl rand -base64 32
pnpm install
pnpm services:up            # Postgres, Mailpit, SeaweedFS
pnpm db:migrate             # create the tables
pnpm db:seed                # sample events dated around today, with riders, horses and the Tozeur entries
pnpm dev                    # web on :3000, API on :3001
```

| What                  | Where                                                    |
| --------------------- | -------------------------------------------------------- |
| Web app               | http://localhost:3000                                    |
| API health check      | http://localhost:3001/health                             |
| API docs (OpenAPI)    | http://localhost:3001/docs                               |
| Email inbox (Mailpit) | http://localhost:8025 (password-reset emails land here)  |
| Phone sign-in codes   | printed in the API's terminal, as `[SMS] To +216…` lines |
| Storage (S3 API)      | http://localhost:8333, bucket `galopia`                  |
| Database              | `postgresql://galopia:galopia@localhost:5432/galopia`    |

Other commands from the root: `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm format`, `pnpm services:down`. Database: `pnpm db:migrate`, `pnpm db:seed` and `pnpm --filter @galopia/db studio`.

To try each role locally, `pnpm db:demo-accounts` makes one account per role: `fan@galopia.local`, `rider@`, `owner@`, `organiser@`, `official@` and `admin@galopia.local`, all with the password `123456789` (run it again to reset them; it refuses to run in production). The first admin: sign up in the app, then run `pnpm db:grant-admin you@example.com` (or a `+216` number). Admins give the organiser role from **Admin** in the account menu; organisers manage their events from **Organiser area**.

Tests (Docker services must be up):

- `pnpm test`: unit tests.
- `pnpm test:api`: the API over HTTP against a real Postgres database, `galopia_test`, emptied for each test file.
- `pnpm test:e2e`: the browser tests (Playwright). They start the API and the web app themselves, on a database of their own, `galopia_e2e`, seeded with the sample events.
- `pnpm test:perf`: the performance budgets (Lighthouse, see `docs/decisions.md`), on the same servers and database as the browser tests. Run it after `pnpm build`, with `CI=1` locally to measure the built app; the reports land in `apps/web/lighthouse-reports/`.

After changing an API endpoint, run `pnpm api:generate`. It rewrites `apps/api/openapi.json` and the web app's typed client, `apps/web/src/lib/api/schema.ts`, and CI fails if they are out of date. The web app calls the API only through that client; a lint rule blocks a bare `fetch`.

## Repository layout

```
apps/
  web/        Next.js site and, later, the officials' offline app
  api/        NestJS API: business rules, sign-in, live timing
packages/
  db/         Prisma schema, migrations, generated client
  shared/     types and validation shared by web and API
docs/         design system, prototype, product brief, decisions
infra/        local service configuration
```

## Build stages

1. **Foundations:** database, sign-in (email, phone code; Google still to come), three languages, themes, shadcn styled to the design.
2. **Data:** calendar, rider and horse profiles, organiser area, CSV entry-list import.
3. **Live endurance:** officials' offline app with countdown timers, the timing engine, live updates, the live event page.
4. **Results:** show-jumping and racing results, follows, notifications.
5. **Hardening:** end-to-end tests, performance, accessibility, launch checklist.

Hosting is undecided (DigitalOcean, AWS or Azure); nothing in the code is tied to one provider.

## Contributing

Work on a branch and open a pull request. CI checks formatting, lint, types, tests and the build on every pull request.
