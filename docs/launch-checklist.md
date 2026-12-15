# Launch checklist

What has to be chosen and done before Galopia's first real event. Each item gives the options and a recommendation; **every choice is still open**. Record each decision here, then in `docs/decisions.md`, and tick the steps as they're done.

The launch is the demo for the Tunisian equestrian federation: one organiser running live timing at one real endurance event (see `docs/decisions.md`, Product and scope).

## 1. Hosting

**Why:** Galopia runs locally only (`docker compose`). It needs a host for the web app, the API, Postgres 16 and photo storage.

**What the app needs from any host:**

- Node 22 or later for the web app (`next start`) and the API (`node dist/main.js`).
- **Exactly one API instance.** Live updates are shared in memory inside the API (`LiveStandings.changes` in `apps/api/src/timing/live-standings.ts`), so a record received by one instance would never reach viewers connected to another. To run several, the updates would first need to go through Postgres (`LISTEN`/`NOTIFY`).
- Long-lived streaming responses: the live tab keeps a server-sent events stream open (`/api/competitions/:id/stream`). The host's proxy must not buffer it or cut it after a minute.
- HTTPS everywhere: the officials' offline app needs it for its service worker.
- S3-compatible storage for photos (our `Storage` module speaks the S3 API) and outbound SMTP for email.
- A way to run one-off commands against production (`pnpm db:migrate`, `pnpm db:grant-admin`).

**Options:**

| Host                     | Pieces                                                                | For                                                                         | Against                                                                                   |
| ------------------------ | --------------------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| DigitalOcean (Frankfurt) | App Platform, Managed PostgreSQL, Spaces                              | The fewest moving parts; flat, predictable prices; Spaces is S3-compatible  | Fewer regions and services if Galopia grows                                               |
| AWS (Paris or Milan)     | App Runner or ECS Fargate, RDS for PostgreSQL, S3                     | Closest regions to Tunis; every service available; longest backup retention | The most setup and the hardest bill to predict                                            |
| Azure (France Central)   | Container Apps, Database for PostgreSQL Flexible Server, Blob Storage | Close region; strong managed Postgres                                       | Blob Storage has no S3 API: photos would need another store or a second `Storage` adapter |

**Recommended:** kept for later (the product owner's choice, 15 December 2026). Things to weigh:

- what one person can run comfortably;
- the monthly cost at one event a month;
- latency from Tunisia (all three are in Europe, a few tens of milliseconds away);
- whether Tunisian law on personal data (Organic Law 2004-63) needs an authorisation from the INPDP to hold users' names, emails and phone numbers outside Tunisia. Ask before choosing.

**Decision:** open.

**Steps:**

- [ ] Choose the host and region.
- [ ] Create a production environment, and a separate staging one if the budget allows.
- [ ] Deploy the API (one instance) and the web app; run `pnpm db:migrate` against the production database.
- [ ] Check that the live tab's stream stays open for 10 minutes through the host's proxy.
- [ ] Check that the officials' app installs and works offline from the production address.

## 2. The API behind the web app

**Why:** this is a requirement already on record (`docs/decisions.md`, Sign-in). The per-address limit on phone codes trusts the last `X-Forwarded-For` entry the web app receives. If the API can be reached directly, or the proxy doesn't set that header, anyone can dodge the limit and run up the SMS bill.

**Options:**

- The API on a private network that only the web app can reach. App Platform internal routes, a private VPC service, or Container Apps internal ingress all do this.
- A public API locked by a firewall rule to the web app's addresses. This is more fragile.

**Recommended:** a private network, whichever host is chosen.

**Decision:** open, with the host.

**Steps:**

- [ ] Make the API unreachable from the internet: a request to its address from outside must fail.
- [ ] Check that the load balancer in front of the web app sets or appends `X-Forwarded-For`.
- [ ] From two different networks, ask for codes until the limit answers: the per-number limit after 3, and the per-address limit after 10.

## 3. Postgres backups

**Why:** results and gate records are the product. A lost ride can't be re-ridden.

**What's needed:** daily backups; point-in-time recovery, to undo a bad migration or a mistaken delete to the minute; and a restore drill, because a backup that has never been restored isn't known to work.

**Options:**

- **The managed database's own backups.** DigitalOcean Managed PostgreSQL, RDS and Azure Flexible Server all take daily backups and offer point-in-time recovery within a retention window (7 days by default; up to 35 on RDS and Azure).
- **On top of that, a nightly `pg_dump` to storage at another provider.** This gives a copy that survives losing the hosting account itself.

**Recommended:** the managed backups with point-in-time recovery, plus the nightly dump to another provider, kept for 30 days.

**Decision:** open.

**Steps:**

- [ ] Turn on backups and point-in-time recovery, with the longest retention the plan allows.
- [ ] Set up the nightly `pg_dump` and its retention.
- [ ] **Restore drill**, before the first event and then every three months:
  1. Restore to a new database at a chosen minute.
  2. Point a staging API at it.
  3. Check that the latest event's results and gate records are there.
  4. Write down how long it took.
- [ ] Take a manual backup just before each event, and just after it closes.

## 4. SMS provider

**Why:** phone sign-in and officials' invitations are sent by text. Today `SmsService` (`apps/api/src/sms/sms.service.ts`) only writes each text to the API log. **In production that would put sign-in codes in the logs, so the API must not go live before this item is done.**

**Options:**

- **Twilio or Vonage:** worldwide, with good tools and per-message pricing.
- **Infobip:** strong coverage of North African carriers.
- **A Tunisian SMS aggregator:** local prices and sender names, but a less standard API.

For each candidate, check:

- delivery to all three Tunisian networks (Ooredoo, Orange, Tunisie Telecom);
- whether an alphanumeric sender name ("Galopia") must be registered first, and how long that takes;
- the price per text.

**Recommended:** the provider with the best measured delivery to the three Tunisian networks. Before choosing, test each candidate with a free trial on one phone per network. Twilio is the easiest to start with if delivery is equal.

**Decision:** open.

**Steps:**

- [ ] Test delivery on the three networks; choose the provider.
- [ ] Register the sender name if needed.
- [ ] Change `SmsService.send()` to call the provider, so it no longer logs the text.
- [ ] Set a monthly spending cap and a usage alert at the provider.

## 5. Error tracking

**Why:** decided earlier (`docs/decisions.md`, Hosting): error tracking arrives with the first deployment, before real users. Until then, errors only reach the logs (`nestjs-pino`).

**Options:**

- **Sentry, hosted:** has an EU data region and a free tier; nothing to run.
- **GlitchTip, self-hosted:** works with Sentry's SDKs and keeps the data on our own host, but it is one more service to run and back up.

**Recommended:** hosted Sentry in its EU region. Its SDKs work with GlitchTip too, so moving later only changes the address.

**Decision:** open.

**Steps:**

- [ ] Add the SDK to the API and to the web app (server and browser), with source maps uploaded at build.
- [ ] Remove personal data from events: no emails, phone numbers or sign-in codes.
- [ ] Set up an alert by email for new errors.
- [ ] Trigger a test error in production and see it arrive.

## 6. Email

**Why:** password resets go out by email through our `Mailer` module (SMTP); Mailpit catches them locally. Without email, a user who forgets a password can't get back in.

**Options:**

- **Postmark:** made for transactional email, with strong delivery.
- **Brevo:** EU-based, with a free daily allowance.
- **Amazon SES:** the cheapest, and natural if AWS hosts Galopia, but it starts in a sandbox until AWS approves the account.

**Recommended:** Postmark, or SES if the host is AWS.

**Decision:** open.

**Steps:**

- [ ] Send from an address on Galopia's own domain (see item 7).
- [ ] Add the domain's SPF, DKIM and DMARC records, and check them with the provider's checker.
- [ ] Set `SMTP_*` and `MAIL_FROM` in production.
- [ ] Send a password reset to a Gmail and an Outlook address, in all three languages, and check that they arrive in the inbox, not in spam.
- [ ] Give the mail connection timeouts, so a stuck send is logged rather than silent (see Known risks).

## 7. Domain and TLS

**Why:** users, emails and the officials' installed app all need a stable address.

**Options:**

- **A `.tn` domain:** local and trusted in Tunisia. It is registered through a registrar accredited by the ATI; check the eligibility rules for the owner.
- **A `.com` or `.app` domain:** quick to register anywhere. `.app` requires HTTPS, which Galopia uses anyway.

**Recommended:** both, if the `.tn` is available. Use the `.tn` as the main address and redirect the other to it.

**TLS:** use the host's managed certificates (Let's Encrypt, renewed automatically), and turn on HSTS once HTTPS works everywhere.

**Decision:** open.

**Steps:**

- [ ] Register the domain or domains.
- [ ] Point DNS at the host; issue certificates.
- [ ] Set `WEB_URL` to the final address. Sign-in trusts only that origin, and the officials' app is installed from it, so change it before anyone installs.
- [ ] Add the email records of item 6.

## 8. Secrets

**Why:** production needs its own values for:

- `BETTER_AUTH_SECRET`;
- `DATABASE_URL`;
- `SMTP_*`;
- `S3_*`;
- the Google client (item 10);
- the SMS provider's keys;
- Sentry's DSN.

None of them may be in the repository; `.env` is gitignored.

**Options:**

- **The host's encrypted environment settings,** with a copy in a password manager that the product owner controls.
- **A secrets manager** (AWS Secrets Manager, Azure Key Vault, Doppler). Worth it with several people or services.

**Recommended:** the host's environment settings plus a password-manager copy. That's enough for one person.

**Decision:** open.

**Steps:**

- [ ] Generate a new `BETTER_AUTH_SECRET` for production (`openssl rand -base64 32`). Never reuse the local one.
- [ ] Use different values for staging and production.
- [ ] Write down where each secret comes from and how to replace it. Changing `BETTER_AUTH_SECRET` signs everyone out.

## 9. The first admin

**Why:** only an admin can grant roles in the app, so the first one is made from the command line (`docs/decisions.md`, Sign-in).

**Options:**

- The product owner's own account as the only admin.
- Also a second admin from the federation, after the demo.

**Recommended:** the product owner alone at launch, signed in by phone and email.

**Decision:** open.

**Steps:**

- [ ] Sign up in production.
- [ ] Run `pnpm db:grant-admin <email or +216 number>` against the production database, as a one-off job.
- [ ] From the admin page, give the organiser of the first event the organiser role.

## 10. Google sign-in

**Why:** Google is one of v1's sign-in methods, but it isn't built yet: ticket #7 waits for a Google sign-in client.

**Options:**

- Create the client in Google Cloud and build #7 before launch.
- Launch with email and phone only, and add Google after.

**Recommended:** build #7 before launch if the client can be created in time. It's the quickest way to sign up. Otherwise launch without it: phone sign-in covers officials.

**Decision:** open.

**Steps:**

- [ ] Create the OAuth client and its consent screen, with Galopia's name, logo, privacy page and domain.
- [ ] Add the production redirect address (and staging's).
- [ ] Put the client ID and secret in the production secrets (item 8); build #7.

## 11. Sample events in production

**Why:** the seed adds the prototype's sample events, riders and horses, each marked `isSample` and labelled as sample data in the app. Their Tozeur ride looks live only just after seeding: its records are timed back from when the seed runs.

**Options:**

- **None in production.** It starts empty apart from real events, and the demo runs on a separate demo site (`demo.<domain>`) that is reseeded just before each demo. This keeps production honest, at the cost of a second small deployment.
- **Seeded in production until the first real event,** then removed. The calendar isn't empty at launch, but there is no script to remove them yet (one would delete everything marked `isSample`), and real users see invented riders meanwhile.
- **Kept in production for good,** as labelled examples. This mixes invented horses into real search results and profiles.

**Recommended:** none in production, with a separate demo site.

**Decision:** open.

**Steps:**

- [ ] Make sure the production deployment never runs `pnpm db:seed`.
- [ ] If there's a demo site: seed it shortly before each demo (see item 13).

## 12. Uptime checks

**Why:** to know that Galopia is down before a rider or a federation member says so, above all during a live event.

**What to check:**

- the web app's home page;
- the API's `GET /health`;
- the live stream.

The API won't be public (item 2), so its check runs inside the host, or through a small health page on the web app that asks the API. That page doesn't exist yet.

**Options:**

- **Better Stack or UptimeRobot:** free plans, checks every minute or more, alerts by email, SMS or app, and a status page.
- **The host's own uptime alerts:** nothing extra to sign up for, but fewer kinds of check.

**Recommended:** Better Stack or UptimeRobot checking the home page and a web health page, plus the host's internal health check on the API's `/health`.

**Decision:** open.

**Steps:**

- [ ] Add a web health page that answers only when the API does.
- [ ] Set checks every minute during events and every five minutes otherwise, with alerts to the product owner's phone.
- [ ] Turn the API off for a minute on staging, and check that the alert arrives.

## 13. Federation demo script

**Why:** the launch is the demo to the federation. It needs a script that shows what matters to them in about 15 minutes, and a fallback if anything fails.

**Setup, the day before:**

- A laptop, and the projector if there is one.
- An Android phone, signed in as an official and invited to a vet gate. Install the officials' app from the address, and open its gate page once online.
- If the demo uses sample data: reseed the demo site just before, so the Tozeur ride is under way.
- Check every step below once, in the room's network if possible.

**Script:**

1. **The calendar** (2 min). Open the home page: the live ride leads. Then the calendar: filter by discipline and governorate. _Say:_ every Tunisian event, in one place, in three languages.
2. **Live timing** (4 min). Open the Tozeur ride's live tab: the carpet track, horses on course, at the vet gate and out. Select a horse: its gates, heart rates and speed. _Say:_ this is what spectators, owners and the press follow from anywhere.
3. **The official at the gate** (4 min). On the phone, turn on aeroplane mode, then record a horse: Arrived, its presentation and heart rate, Pass. Show the presentation and rest countdowns. Turn the network back on: the records are sent, and the laptop's live tab moves the horse. _Say:_ it works with no signal at the gate, and nothing is lost.
4. **A correction** (2 min). As the organiser, correct that horse's heart rate on the gate-records page. Show that the original is kept, and the change history with who and when. _Say:_ every result can be checked and every change is on record.
5. **Arabic** (1 min). Switch to ع: the whole site, and the track running right to left.
6. **Results and profiles** (2 min). Open the closed Kairouan ride's results, then a horse's profile with its history. _Say:_ every ride builds a horse's and rider's record.

**Fallback:** if the room has no network, run the demo against a local copy on the laptop (`pnpm services:up`, the apps and a fresh seed), with the phone on the laptop's hotspot. Rehearse this once.

## 14. Before each release

- [ ] **Performance:** run `pnpm test:perf` on a steady machine (no other heavy work running), and check that total blocking time is 300 ms or less on every page. CI only warns about it, because shared runners vary too much (`docs/decisions.md`, Performance).
- [ ] **Screen reader:** the check by hand with Orca in `docs/accessibility.md`, with the results recorded there.
- [ ] CI green on main, and a manual backup taken (item 3).

## Known risks before launch

These aren't decisions, just things to fix or watch:

- **The notifications page marks news as read while it renders.** If a link to it is ever prefetched, a fan's news would be marked read unseen. Fix: mark news read from the browser, once the page is shown.
- **The email connection has no timeouts.** Once, in a full test run, a French reset email never arrived, and nothing was logged. Fix: give the mail transport connection, greeting and socket timeouts, so a stuck send logs an error (item 6).
- **SMS texts, sign-in codes included, are written to the API log** until a provider replaces the logging (item 4).
- **One API instance only** (item 1). If the host restarts it during an event, viewers' live tabs reconnect on their own, and officials' phones keep their records and send them when it's back.
