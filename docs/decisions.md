# Decisions

Settled with the product owner on 7 Dec 2026, before any feature code. Change a decision here first, then in code.

## Product and scope

- **Goal for v1:** one organiser can run live timing at one real endurance event. That event is the demo for the Tunisian equestrian federation, which is not a partner yet.
- **Team and timeline:** the product owner with Claude writing most of the code; a working v1 in about 8–10 weeks.
- **In v1:** sign-in, events calendar, live endurance, final results for endurance, show jumping and racing, rider and horse profiles with history, following horses/riders/events, EN/FR/AR (Arabic right to left), light and dark themes, and a small organiser area.
- **v2:** marketplace with listings and buyer–seller chat, live show-jumping and racing scoring, GPS layer, profile claiming.
- **Later:** admin console, iPhone and Android apps.
- **No betting anywhere.** The marketplace only connects buyers and sellers; no money moves through Galopia.

## Architecture

- One pnpm + Turborepo monorepo, TypeScript everywhere.
  - `apps/web`: Next.js (App Router), pages only, server-rendered.
  - `apps/api`: NestJS, the only place business rules live, so the mobile app reuses it.
  - `packages/db`: Prisma schema and migrations, PostgreSQL.
  - `packages/shared`: types and zod schemas shared by web and API.
- The web and mobile apps call the API through a typed client generated from its OpenAPI description (`@nestjs/swagger` + `openapi-typescript`).
- Live updates reach fans as Server-Sent Events from the API. Redis pub/sub is added only if more than one API instance ever runs.
- Each competition streams at `GET /competitions/:id/stream`: its standings on connect, then the whole standings again at every change, each with a growing number (a timestamp, so numbers keep growing across restarts). A client coming back with the number it last saw (`Last-Event-ID`) gets the latest standings if anything changed, or nothing until something does: whole standings mean nothing can be missed, and nothing is sent twice. Standings are a few kilobytes per horse field, so sending them whole is simpler than diffs for now.
- The API recomputes a watched competition once per change, for all its watchers: after records are stored, when it starts or closes, and when a presentation time runs out (the timing engine says when). Identical standings aren't sent. Nothing is computed for a competition nobody watches.
- The browser only talks to the web app: `/api/competitions/:id/stream` forwards the stream, as `/api/auth` does sign-in. The live tab renders the standings as they are, then follows the stream until the competition closes; a dropped connection shows a quiet "Reconnecting…" while the browser retries, and a refused one is opened again after 5 seconds.

## Hosting

- **Local only for now.** `docker compose up` runs Postgres 16, Mailpit (email inbox) and SeaweedFS (S3-compatible photo storage).
- Production host is undecided (DigitalOcean, AWS or Azure). No code may depend on one provider: files go through our own `Storage` module (S3 API), email through our own `Mailer` module (SMTP).
- Error tracking (Sentry or self-hosted GlitchTip) is added at the first deployment, before real users. Until then, readable logs via `nestjs-pino`.
- Uptime checks use the web app's `/api/health`: 200 when the API answers its `/health` within 5 seconds, 503 otherwise, never cached. The API itself won't be reachable from the internet.
- Email gives up on a mail server after 10 seconds to connect, 5 for its greeting and 30 of silence (Nodemailer's defaults are minutes), and logs the failure without the address.
- What remains to choose and do before launch (host, backups, SMS, email, domain, secrets, the first admin, sample data, uptime checks, the federation demo) is in `docs/launch-checklist.md`, with options and a recommendation for each; those choices are open.
- MinIO was planned for local storage, but its Docker images are no longer published; SeaweedFS replaces it with the same S3 API.

## Sign-in

- **Better Auth**, running inside the API and storing its tables in our Postgres through Prisma.
- v1 methods: Google, email + password, phone number with an SMS code. Apple sign-in arrives with the iPhone app (it needs a paid Apple Developer account, and Apple requires it there once Google is offered).
- Locally, phone codes are printed in the API terminal. The SMS provider is chosen at deployment, with per-number rate limits to control cost.
- Phone codes: six digits, valid five minutes, three tries each. Each number can receive 3 codes per 15 minutes and each client address can ask for 10 per hour; the counts live in Postgres (`PhoneCodeRequest`), so they hold across restarts and several API instances. Every text goes through the API's `SmsService`; adding the provider changes that one class.
- **Deployment requirement:** the per-address limit trusts the last `X-Forwarded-For` entry the web app receives. In production a reverse proxy or load balancer in front of the web app must set or append that header, and the API must not be reachable from the internet except through the web app.
- Roles: fan, rider, owner, organiser, official, admin. Everyone is a fan; the others are added to it, stored on the user as one comma-separated `role` value (`fan,organiser`) that sign-up and profile forms can never set. Admins grant and remove roles one at a time (`PUT`/`DELETE /admin/users/:id/roles/:role`); the first admin is made with `pnpm db:grant-admin`. For trying the app locally, `pnpm db:demo-accounts` makes one account per role (`<role>@galopia.local`, password `123456789`); since that password is public, it refuses to run when `NODE_ENV` is `production`, and production is never set up with it.
- Organisers manage only their own events (`/organiser/events`): every call checks the role, and an event that isn't theirs answers 404. An event lists its competitions in programme order; the first sets the event's discipline in the calendar, and the calendar's level and distance line is built from them.

- Public event pages (`/events/{slug}`) stream, so a slug that doesn't exist shows the not-found page with `noindex` but keeps HTTP status 200. A true 404 would need Proxy to call the API before every event page; not worth it for now.

## Languages and design

- `next-intl` with locale-prefixed URLs (`/en`, `/fr`, `/ar`); `dir="rtl"` for Arabic. Interface text in message files; translatable data stored as `{ en, fr, ar }`.
- Western digits (0–9) in every language.
- **shadcn/ui** (Radix, RTL enabled) on Tailwind v4, themed from `docs/DESIGN.md`: shadcn's CSS variables take the Kairouan Broadcast values for dark (default) and light. `next-themes` for the theme switch. Saira, Saira Condensed, Noto Kufi Arabic and IBM Plex Sans Arabic self-hosted via `next/font`.
- Use logical spacing classes (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), never left/right.
- Sport-specific visuals (carpet course track, timing board, gate markers, position markers, arena plan) are custom components matching `docs/prototype/`.
- The chosen logo is **C · Condensed wordmark**: GALOPIA with a horseshoe as the O. Logos never mirror in Arabic.

## Endurance

- A competition (for example CEI 2* 120 km) has loops; loops have gates (checkpoints and vet gates) at set distances. Each rider–horse pair has a bib.
- Each gate entry records arrival, presentation to the vets, heart rate, pass or out (with a reason code), compulsory rest and departure.
- Rules (heart-rate limit, times to present, rest per loop, optional speed cap and time limit) are **settings on each competition**, defaulting to the FEI Endurance Rules; national (CEN) rides change them as their schedule says.
- Course model: a competition's loops are numbered by position and must add up to its distance. Every loop but the last ends at a vet gate (stored as a gate tied to the loop, so renumbering keeps its entries); the last ends at the finish, with no rest. Checkpoints sit between gates, never on one or past the finish. Only endurance competitions have a course.
- **Defaults from the FEI Endurance Rules** (12th edition, updated 1 January 2026; `apps/api/src/course/course.rules.ts`): heart-rate limit 64 bpm at every star level (816.6.1); present within 15 minutes at a vet gate and 20 at the final inspection; no speed cap or time limit unless the competition sets one. The course editor suggests each loop's rest from its distance (816.8): 30 minutes under 30 km, a minute per km from 30 km, at most 60; and warns, without blocking, when a 2*, 3* or championship ride has no rest of 50 minutes or more. **The product owner confirmed these defaults as they are on 14 December 2026.**
- Entries are stored as an append-only log; rankings, gaps and average speeds are computed from it, so corrections are possible and audited.
- **Officials' app** (offline-first web app, installable from `/{locale}/officials`):
  - built without `serwist` or `dexie`, planned at first: a gate's queue is a few hundred small records, which `localStorage` holds and keeps through a restart, and the app needs only two caching rules, so `public/sw.js` is written by hand (officials' pages network-first, `/_next/static` cache-first; each page asks it to keep itself, the start page and the files it loaded);
  - the phone also keeps the gate's latest state from the server and draws its own records on top (`src/lib/officials/gate-queue.ts`), since a page reloaded with no signal comes from the cache and can be hours old;
  - entries are queued on the phone and sent when signal returns (at once, every 15 seconds and when the connection comes back, in batches of up to 500), each with a unique ID so a resend is counted once;
  - times are in corrected official time (the phone's clock offset is measured at each sync), the official clock is shown on screen, and hand-typed times are allowed but marked;
  - one-tap **Arrived** and **Departed** stamps;
  - per horse, a **presentation countdown** (amber in the last 2 minutes, red when overdue, with vibration) and a **rest countdown** ending in "can leave at hh:mm:ss", shown under the horse's name so they stay on a phone's screen; both run on the corrected official clock, with or without signal;
  - **Departed** before the rest is over is refused as a false start ("False start: out at hh:mm:ss"), rather than warned about; a typed time after the out time is accepted;
  - a recovery over 10 minutes at a vet gate means a **re-inspection** before leaving, recorded as its own record (`REINSPECTION`, pass or out with an FEI reason); out at re-inspection is out at that gate, and the phone asks for it before Departed;
  - an overview of all horses at the gate, sorted by the nearest deadline.

## Show jumping

- **Rules from the FEI Jumping Rules** (28th edition; read in the Equestrian Australia 2026 rulebook, which follows it). v1 judges every class under **Table A against the clock with one jump-off** (art. 220.2.1.2). Other tables and formats wait until a federation class needs them.
- **Penalties are worked out, never typed** (`apps/api/src/jumping/ranking.ts`): 4 for each fence knocked down (a water jump fault counts as one), 4 for the first disobedience, 1 for each second commenced over the time allowed (art. 217.1). A fall, a second disobedience, or a time over twice the time allowed (the time limit, art. 253) eliminates. The organiser enters what happened: the fences knocked, whether there was a refusal, and the time to the hundredth, or the round as eliminated (with a reason), retired or withdrawn.
- **Placings:** pairs equal on penalties for first place after round 1 jump off, when there are at least two; they are placed by jump-off penalties then time, and those eliminated or retired in the jump-off are equal last of it (art. 245). Everyone else follows, by round-1 penalties then time. Equal penalties and time share a place. A pair eliminated, retired or withdrawn in round 1, or still to ride, has no place.
- **The course:** the time allowed for round 1 and the jump-off, the arena's size, and the fences in the order jumped, each with a number (such as 9a), a type (vertical, oxer, triple bar, water) and whether it is in the jump-off. The plan, where each fence stands and which way it faces, is optional: fences are dragged on it or moved with the arrow keys. A fence knocked in a round can't be removed, and a closed class's course can't change.
- **Start order:** drawn at random in the browser with one button, then adjusted by hand and saved; the jump-off keeps the same order among those in it.
- **When:** rounds are entered while the class is live, appear on the event's Results tab as entered, and are frozen into results when it closes, which put the placing in the horse's and rider's histories and name the calendar's winner. Entering, correcting and taking back a round is logged in the event's history; after closing, an admin reopens it (ticket 18). No prize money.
- **The sample La Soukra Grand Prix** is the prototype's class with three changes: riders are unique in a class, so Karim's second horse, Hannibal, is ridden by Anis; Salma rides a new sample show jumper, Warda, in place of the endurance mare Layla; and Sahbi's time is 82.80 s (one time penalty), so the penalties follow the rules.

## Racing

- **Flat racing, for the record only.** Race cards, results and form; **no odds, no prices, no betting** anywhere. Every race page carries a note saying so, and a browser test scans the racing pages in English, French and Arabic for betting words outside that note.
- **The race card:** the race's distance (m) and going (heavy, soft, good to soft, good, good to firm, firm; no prize fund), and for each runner its number, silks, horse, jockey (the entry's rider), trainer, draw, weight (kg, in halves) and an optional rating. Silks are a colour, a pattern (plain, hoop, sash, quarters, stripes) and a second colour, stored on the entry and drawn from a named palette so they can be read aloud ("Silks: red, cream hoop"). The draw is made at random in the browser with one button, then changed by hand; draws are unique in a race. A closed race's card can't change.
- **Form** is the horse's last four races on Galopia, most recent first: its place, or P pulled up, F fell, U unseated rider, B brought down, R refused to race, D disqualified. Races it didn't run, and races not yet closed, are left out. "—" when there are none.
- **The result** (`apps/api/src/racing/racing.ts`): the organiser arranges the runners in the order they finished. Each finisher after the winner has its distance behind the horse in front: dead heat (which shares that horse's place), nose, short head, head, short neck, neck, lengths in quarters (up to 30), or distance. The winner's time is required, the others' are optional, and none can beat the winner's. A runner that didn't finish has its reason (pulled up, fell, unseated, brought down, refused, disqualified) and no place; non-runners are separate and out of the form. The public result shows the finishing ladder (each finisher set back from the post by the lengths it was beaten) and the table with distances and times.
- **When:** the result is entered and corrected while the race is live, shown as not yet final, and becomes final when the race closes, which puts it in the horses' form, the horse's and rider's histories, and names the calendar's winner. Entering, correcting and taking back a result is logged in the event's history; after closing, an admin reopens it (ticket 18), which keeps the result but makes it no longer final.
- **The sample Ksar Saïd races:** the Prix d'Automne (closed, eight days before the seed runs) is the prototype's six-horse result, won by Antar in 2:14.6; the Prix de Carthage (six days after) is a ten-runner card. They bring seven sample horses and seven jockeys (27 horses and 24 riders in all).

## Follows

- **Signed-in accounts follow events, horses and riders** with the Follow toggle on each page (heart; filled with ink once followed). A signed-out visitor's Follow goes to sign-in and back to the page, where they press it again: nothing is followed behind their back. The toggle changes once the follow is saved.
- **My Galopia** (`/account`, first in the account menu) lists what the account follows: events (upcoming and live soonest first, then finished, newest first), horses and riders (by name in the page's language), each with Unfollow. Ticket 22 adds notification settings there.
- **The calendar's Following option** (signed-in visitors, Upcoming tab, with the discipline and governorate filters) shows the events followed and those where a followed horse or rider is entered and not withdrawn, each saying why ("Antar is entered", "You follow this event").
- **No follower counts** in v1. An account follows at most 500 things. One `Follow` table points at exactly one event, horse or rider (the database checks it); follows go with the account or the thing followed.

## Notifications

- A horse's moments (passed a vet gate, out with the reason, finished with the place) go to the followers of the horse or its rider in that ride, one notification per moment however many of them a person follows. They are found by comparing the standings after every change (records, corrections, start, close, reopen) and on the clock when a presentation time may run out, whether or not anyone watches the ride. Each moment is claimed in the database (`HorseMoment`), so it is sent once per horse; a correction that makes a new moment sends it, and earlier notifications are left as they were. A slow recovery counts as passed only once the vets pass the re-inspection. Horses still riding at the close are told of by the results, not one by one.
- Closing a competition, in any discipline, publishes its results to the followers of the event and of the horses and riders in them, with their placings; closing again after a reopening sends "Results corrected". Provisional live results send nothing. Each close is announced once (`Competition.resultsNotifiedAt`).
- Notifications are stored as facts and worded in the reader's language when shown. Each account keeps the latest 200 from the last 90 days. The bell shows the unread count ("9+" above nine), asked again on each page and every minute while the tab is in view. Showing the list reads what it shows: the browser marks it read once the page is on screen, never the server while drawing it, so a prefetch or a crawler reads nothing. New ones are still marked on that visit. Four switches on My Galopia, all on at first, choose what is sent. No push, SMS or email yet.
- Times are stored to the millisecond, as the API shows them, so "read up to" this notification is exact.

## Home page

- The home page leads with what is live. The stage belongs to a live endurance ride: the one in the event that began first, and within it the longest ride. Other rides under way are linked under it as "Also live" (three at most). A live show-jumping or racing event gets no stage, since its live scoring is v2; it shows in Coming up with a Live chip.
- The stage shows the event, the ride's class and distance, venue and start, the time of day, four figures (the leader, the leader's average speed, how many are riding, on hold or out, and the next vet gate after the leader), the carpet track with its leader banner, "Open live timing", Follow event and "Updated … ago". Beside it is the top eight of the timing: position, horse and rider, km, gate heart rate and gap. The stage, the table and the horses followed share one live stream.
- With no ride live, the page leads with the next event that has entries open or start lists out: its discipline, venue, first start ("in 5 days"), how many are entered, Open event and Follow event. No track or table, since nothing is timed yet.
- Coming up shows up to seven events over the next five weeks, the live one included. The discipline buttons filter them in the page, so the stage isn't reloaded. Events show how many are entered (withdrawn entries left out).
- Signed in, a Following panel lists up to four followed horses. Each shows its place and gap if it is in the ride on the stage, otherwise its next event (its soonest entry, not withdrawn, in a competition not yet over), otherwise "No upcoming events". Signed out, there is no panel.
- Latest results are the four most recent finished events of the past year, each with its winner. The prototype's Marketplace panel waits for the marketplace (v2).

## Accessibility

- The target is WCAG 2.2 AA on every page, in both themes and all three languages. How it is checked, and the conventions below in detail, are in [`accessibility.md`](accessibility.md).
- Every page opens with a "Skip to content" link. The layout owns the one `<main>` landmark, so no page can leave it out.
- An address with no page gets a not-found page in the visitor's language, inside the site's header (status 404). An unknown event, horse or rider is found out after its page has begun streaming, so it keeps status 200 and is marked `noindex` (Next.js's documented behaviour); checking first would hold every such page back until its data arrives.
- A button that stays on screen while it saves is `aria-disabled`, not `disabled`, so the keyboard focus stays on it.
- Inline confirmations and editors take the focus when they open (on their warning, so it is read before the confirm button can be pressed) and give it back to their button when cancelled.
- The course track estimates where horses are from when the standings were read (`serverTime`, sent with them), both on the server and in the browser's first render; the page's own clock takes over after that. Tags then stay where they were drawn as the page comes alive, rather than jumping across the track, so an early tap lands on its horse and the layout doesn't shift.
- The screen-reader check with Orca is done by hand before a release, from the script in `accessibility.md`.

## Performance

- Budgets, checked in CI (the `performance` job, `pnpm test:perf`): largest contentful paint ≤ 2.5 s, total blocking time ≤ 300 ms, cumulative layout shift ≤ 0.1, JavaScript ≤ 200 kB gzipped per page, on home, the calendar, an event's live tab, a horse's page and the officials' gate. The job fails over the load, layout-shift and JavaScript budgets, and warns over the blocking-time one: on CI's shared runners it swung from 150 to 660 ms for the same code, even with the CPU calibrated, so it is checked on a steady machine before each release (launch checklist). The Lighthouse reports are kept as a run artifact for 7 days, never on Lighthouse's public report storage.
- Lighthouse's mobile preset (a mid-range phone over slow 4G) with real throttling (`devtools`), the median of three runs. Lighthouse's default only estimates slow 4G, and the estimate charges a streamed page's heading for every script loaded before it: 3.7–4.6 s for pages that a slowed browser paints in about 2 s.
- The CPU is slowed by a factor calibrated to the machine measuring, so every machine emulates the same mid-tier phone (benchmark index 450): about 3× on a CI runner, 7–8× on a fast desktop. Lighthouse's fixed 4× is meant for a desktop of 1,500–2,000, so it gave a slower phone in CI than on a developer's machine (Lighthouse's docs/throttling.md).
- The browser receives only the messages its client components use (`i18n/client-messages.tsx`): a shared set on every page, and each private area (sign-in, organiser, officials, admin) adds its own in its layout. Sending all of them cost every page 43 kB of JSON, which also slowed it coming alive.
- Every page preloads the Latin fonts only; Latin-extended and Arabic faces load when text needs them.
- The header reads the session with a plain request (`lib/api/browser-session.ts`), not Better Auth's client, and the account menu is a disclosure (a button showing links) rather than a menu widget: the two cost every page 40 kB. Links to the sign-in page aren't prefetched, as its code (Better Auth's client, the code boxes) would cost every visitor 30 kB.
- The live tab's charts are drawn with plain elements rather than a chart library (109 kB).
- A page keeps its layout as it comes alive: what only the browser knows (the gate's waiting records, the course track's clock) takes a place the server keeps for it.

## Data

- Profiles are created from organiser CSV entry-list imports and matched on passport or FEI number to avoid duplicates. Riders and owners claim them in v2.
- Matching: a rider is found by FEI ID or federation licence, a horse by FEI ID or passport. Without a match by number, the same normalised name (accents, case and punctuation ignored) in the same club is the same rider or horse. A row whose numbers point to two different profiles, or to a profile holding a different number, is rejected. A matched profile gains any number it lacked and moves to the row's club.
- Entry list import (CSV, UTF-8; commas, semicolons or tabs; up to 500 rows): checking lists every row's problems and saves nothing. Importing is all or nothing, in one transaction, and only once no row has a problem; the organiser fixes the file and checks it again. Rows are added to the entries already there.
- Within a competition, bibs, riders and horses are each unique. Bibs are optional, so they can be drawn after the list is in. A withdrawn entry keeps its bib and stays listed. To change an entry's rider or horse, withdraw it and add a new one: editing names there would silently create or rename profiles (profile corrections are ticket 18).
- Sample riders, horses and clubs are seeded with fixed ids and updated in place, because organisers' imports can match them.
- History shows results recorded on Galopia, plus an optional CSV import of past results.
- Rider and horse profiles (v1) are public pages built from entries. A horse's rider is the rider of its latest entry, and its discipline is set by its first entry. Breed, sex, colour, foaling year, owner and region come from the seed only for now: the entry list CSV does not carry them yet. Results, statistics and charts on profiles wait for the timing work. "For sale" waits for the marketplace; following is ticket 21 (below).
- The horses and riders lists keep their filters in the address, so a filtered list can be shared. Names are sorted as they read in the page's language. The lists come 30 at a time with "Show more" (ticket 21b): the API sorts each page by name as it reads in the page's language (`Intl.Collator`, ties by id), reading only ids and names to sort, then loads the page in full; a rider's disciplines and entries are counted in the database. An event's change history shows the latest 100 changes, then older ones, ordered by moment then id because changes made together share a moment. The horse age bands (4–7, 8–11, 12 and over) count from the foaling year.
- Officials (v1): the organiser invites a mobile number to one gate of a competition (one gate per number per competition; a gate can have several officials). The API texts the number a link to `/officials`; whoever signs in with that number sees the invitation and accepts. Access to a competition and gate comes only from an accepted assignment, checked on every call. Accepting adds the `official` role, which only shows the menu link; removing an official's last assignment takes it away. A gate counts as covered once one official has accepted. Removing a gate from the course removes its officials. The invitation text is in English for now, like the sign-in code.
- Live timing (v1): officials record at their gate (arrival; at vet gates and the finish, presentation with heart rate and the result, Pass or Out with the FEI reason; departure at vet gates). Each record has a client-made id, so sending it again is harmless: the same id with the same content comes back `duplicate`, with different content `rejected`. Records are only ever added; the latest of each kind for a horse at a gate counts (by official time, then arrival at the server). The FEI allows one more presentation at a vet gate and none at the final inspection (816.6): a presentation beyond that is refused (`presentationLimit`), and the gate page offers "Presented again" only to a horse over the limit with one left. Corrections are new records too (below).
- Standings come from the records whenever they're asked for, under each competition's own rules (heart-rate limit, presentation time, and each loop's rest). At a vet gate or the finish a horse must be presented within the presentation time of its arrival, at or under the limit, and pass the vets. Presented late or not at all once its time is up: disqualified, late presentation (DSQ-LP). Over the limit with no presentation left, or once its time is up: failed to qualify, metabolic (FTQ-ME); at the final inspection that is at once. A loop ridden faster than the competition's maximum speed: FTQ-SP at its vet gate or the finish. A ride time over the competition's time limit: FTQ-OT at the finish. The vets can also put a horse out with any FEI code (Annex 3): FTQ with its reason (GA, ME, GA+ME, MI, SI-MUSCU, SI-META, CI, SP, OT, FTC), RET, or DSQ with its sub-reason (LP, HA, HYPO, UW, HNP). The app shows each in words with its code beside it. A horse that took more than 10 minutes to recover at a vet gate is flagged for re-inspection in the hold (816.6.5); recording that re-inspection comes with ticket 17. A horse finishes when it passes the vets at the finish; until then it is at the final vet check.
- The compulsory rest runs from presentation for the loop's rest time; the horse is on hold until it leaves. Ride time is the time from the start to the last arrival, less the rests taken, so recovery and a late departure count as riding. Horses rank by distance, then by arrival at that point; the gap is to the leader's arrival at the same gate. Each loop's speed runs from the loop's start (the start, or the end of the rest before it) to the arrival.
- Leaving before the rest is over is a false start for the FEI (807.4): the rider goes back and crosses again, or is disqualified. Ticket 17 makes the gate page refuse "Departed" before the out time; disqualifying stays the officials' call. The FEI sets no general minimum or maximum speed, only caps for some riders and horses (16 km/h for novices and young horses, 18 for restricted pairs), so the cap is one optional value per competition. One heart-rate limit per competition, though the FEI lets the Ground Jury lower it for a loop; per-loop limits wait for an organiser to need them.
- Competitions are scheduled, live or closed. The organiser starts a competition on the day (ride times count from that moment, and officials can record only while it is live) and closes it when results are final. Closing freezes the standings into results: finishers are placed, horses still on the course did not complete (FTC), and horses that never reached a gate have no result. The event is live from its first start, and finished once all its competitions are closed. A closed competition's course and rules can't change. Results appear on horse and rider profiles, and the calendar's results name each event's winner (the winner of the first competition in its programme with results).
- Selecting a horse on the live tab opens its gates, with heart-rate and speed charts (drawn with SVG and CSS, see Performance) whose values are also in the panel's table and in each chart's label.
- For now, times are the phone's own clock when the official taps (offset 0); clock sync and working offline come with ticket 16, timers with ticket 17. The seed times the sample rides (`packages/db/prisma/sample-timing.json`): the past Kairouan ride is closed with final results, written by the seed and checked against the timing engine by the seed test; the Tozeur ride is live, its records timed back from when the seed runs and cut at that moment, so it shows horses riding, on hold and out just after seeding, and stands still after. The records are signed by a sample timekeeper account that has no way to sign in.
- **Corrections** (ticket 18): a correction is a new gate record that supersedes one earlier record of the same horse and kind, which is kept. A record is superseded once at most (the database enforces it), so corrections form a chain and only its last counts; a void correction cancels its record. Officials correct their own records at their own gate, in the same batches as new records, so a correction made with no signal is queued and sent like any other: the gate page lists the official's records that count for a horse, and each can be retimed (times), changed (heart rate) or removed; a removed result is recorded again through the usual buttons. Organisers correct any record of their competition, with an optional note, on its "Gate records" page, which lists every record with the corrections around it. Both only while the competition is live.
- **Change history** (ticket 18): every change to an event, its course and rules, its entries, a gate record's corrections, and a competition's start, close (with the results it froze) and reopening is logged with who, when, and the values before and after, in the same transaction as the change. A new gate record isn't logged there: records are already kept, append-only, with who recorded them and when. Organisers read their event's history, newest first.
- **Reopening** (ticket 18): only an admin reopens a closed competition, from the admin page's list of closed competitions. Its results are withdrawn and timing reopens, so records still on an official's phone (one closed while offline) can be sent and records corrected; closing it again makes the results anew. Reopening is logged in the event's history with the results it withdrew.
- A gate or competition with timing records can't be removed: the course and event saves refuse it, and the database refuses it too.
- Signing in returns to the page that asked for it (`?next=`, paths on this site only); `?method=phone` opens sign-in on the texted code.
- The organiser area in v1: create an event with competitions, loops and gates; import the entry list; invite officials by phone and assign them to gates; correct entries and gate records (logged with who changed what).
- Seed data reuses the prototype's sample set (the Tozeur ride, 17 riders, 20 horses, the La Soukra show-jumping class, the Ksar Saïd race), labelled as sample data.

## Packages (added when first used)

- Web: `next-intl`, `@tanstack/react-query`, `nuqs`, `react-hook-form`, `zod`, `next-themes`, `serwist`, `dexie`, `maplibre-gl` (v2).
- API: `better-auth`, `nestjs-zod`, `@nestjs/swagger`, `@nestjs/throttler`, `helmet`, `nestjs-pino`, `@nestjs/schedule`.
- Tests: Vitest, Supertest, Playwright, Lighthouse CI (`@lhci/cli`).
- Prisma is pinned to 7.10.1: npm's `latest` tag points to a Prisma 8 release candidate whose client package is not yet released as stable.

## Build stages

1. **Foundations:** database, sign-in, three languages, themes, shadcn styled to the design.
2. **Data:** calendar, rider and horse profiles, organiser area, CSV import.
3. **Live endurance:** officials' offline app with timers, the timing engine, live updates, the live event page with the carpet track.
4. **Results:** show-jumping and racing results, follows, in-app notifications.
5. **Hardening:** end-to-end tests, performance, accessibility, launch checklist.

## Workflow

- Private repository `NadimJebali/galopia`. Work goes on branches with pull requests; CI runs format, lint, typecheck, tests and build on each.
