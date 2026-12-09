# Galopia

Tunisia's equestrian events, live. Galopia follows endurance rides, show jumping and racing: a federation calendar, live vet-gate timing with heart rates and positions on the course, results, rider and horse profiles, and (later) a marketplace for horses.

Languages: English, French and Arabic (right to left). Dark and light themes.

> **Status:** set-up only. The repository, tools and local services are in place; no features are built yet. See [Build stages](#build-stages).

## Design

The approved design is the **Kairouan Broadcast** direction: live sport on TV, with timing graphics woven from a Kairouan carpet.

- [`docs/DESIGN.md`](docs/DESIGN.md): the design system (colours, type, components, Arabic rules).
- [`docs/prototype/`](docs/prototype/): the clickable prototype every screen is built from. Serve it with `python3 -m http.server -d docs/prototype 8765` and open http://localhost:8765.
- [`docs/PRODUCT.md`](docs/PRODUCT.md): who it is for and what it must do.
- [`docs/decisions.md`](docs/decisions.md): every product and technical decision so far. Read this before changing direction.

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

The first admin: sign up in the app, then run `pnpm db:grant-admin you@example.com` (or a `+216` number). Admins give the organiser role from **Admin** in the account menu; organisers manage their events from **Organiser area**.

Tests (Docker services must be up):

- `pnpm test`: unit tests.
- `pnpm test:api`: the API over HTTP against a real Postgres database, `galopia_test`, emptied for each test file.
- `pnpm test:e2e`: the browser tests (Playwright). They start the API and the web app themselves, on a database of their own, `galopia_e2e`, seeded with the sample events.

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

1. **Foundations:** database, sign-in (Google, email, phone code), three languages, themes, shadcn styled to the design.
2. **Data:** calendar, rider and horse profiles, organiser area, CSV entry-list import.
3. **Live endurance:** officials' offline app with countdown timers, the timing engine, live updates, the live event page.
4. **Results:** show-jumping and racing results, follows, notifications.
5. **Hardening:** end-to-end tests, performance, accessibility, launch checklist.

Hosting is undecided (DigitalOcean, AWS or Azure); nothing in the code is tied to one provider.

## Contributing

Work on a branch and open a pull request. CI checks formatting, lint, types, tests and the build on every pull request.
