# Unraveled Road: where it is deployed and how

Date: 2026-12-19. Companion to `BUILD_PLAN.md` (the order of work) and `design.md` (the founder's decisions).

Nothing in this file is set up yet. It describes the target. Plan limits, prices, dashboard labels and CLI commands were written from memory and not checked against the vendors' current documentation; check each before relying on it. Environment variable names are owned by `TRD.md` section 5.4, table names by `DATABASE_SCHEMA.md`. Labels used:

- **Decided** = the founder's call, or a shared architecture decision. Fixed.
- **Recommended** = the assistant's call. Can be changed.
- **Assumed** / **Open** = not confirmed. Listed again in section 13.

## 1. The answer in short

| Part | Where | Region |
|---|---|---|
| The website (Next.js app in `site/`) | Vercel | Server code pinned to Mumbai (`bom1`) |
| Database, sign-in, access rules | Supabase (Postgres) | Mumbai (`ap-south-1`) |
| Code and migration files | A private GitHub repository (assumed) | n/a |
| Domain | unraveledroad.com, pointed at Vercel | n/a |

There is no separate API server. The Next.js app talks to Supabase over HTTPS. Pages are served from Vercel's network close to the visitor; the server code that reads and writes data runs in Mumbai, next to the database.

## 2. Why this choice

| Reason | Detail |
|---|---|
| The users are in India | App and database both in Mumbai keeps every request short. |
| A past project in this group was slow | Its app server and database sat in different regions. Here they sit in the same city on purpose. |
| The group already deploys on Vercel | No new host to learn, one bill, one set of logins. |
| A preview link on every change | Vercel builds a private link for every branch. That link is the trial build. |
| Little to run | No server to patch, no HTTPS certificate to renew, no database to tune. The team is small. |
| Easy to leave | Supabase is ordinary Postgres and Next.js runs in Docker. Moving later is work, but nothing is locked in (section 4). |

## 3. What it costs to start

No prices are quoted here. They change. **Check current pricing** on both sites before committing.

| Stage | Vercel | Supabase |
|---|---|---|
| P0 and trial round 1 | The existing team, or the free tier | Not needed. There is no database yet. |
| P1 trial | Same | Free tier for the trial project |
| Launch (production) | A paid team plan | A paid plan for the production project |

What the tiers mean, in words:

- **Vercel free tier.** Enough to run the site technically. As far as the assistant knows, its terms limit it to personal, non-commercial use, which would put a business site on the paid team plan. Not checked: read the current terms. The paid plan is charged per team member, plus usage beyond what is included. If the group already has a paid team, one more project may add little or nothing fixed. Confirm on the group's bill.
- **Supabase free tier.** Fine for the trial. Its known limits: a small database, a cap on the number of free projects, the project is paused after a period with no activity, and no automatic backups. Check the current limits.
- **Supabase paid plan.** Charged per organisation, plus a charge for each running project and for usage. It includes daily automatic backups. Point-in-time recovery is an extra.
- **Plans attach to the organisation, not the project.** As far as the assistant knows, a free trial project and a paid production project cannot sit in the same organisation. Not checked. If it is so: two organisations, a free one for the trial and a paid one for production. This also keeps trial-only people out of production (section 12).

**Recommended:** move the production database to the paid plan on the day it starts holding real leads. A lead is a customer's phone number and the company's income. It should not sit in a database with no backup.

Costs that arrive later, each charged per use: OTP text messages (P2), ID checks by the KYC provider (P2), WhatsApp business messages, AI usage and payment gateway fees (P3). All are open until the vendors are chosen.

## 4. The alternative: the group's own office server with Docker

What it would be: the Next.js app built as a Docker image, a reverse proxy in front for HTTPS, and Supabase's self-hosted Docker stack (Postgres plus its sign-in and API services) on the same machine. The office also needs a fixed public address or a tunnel service so visitors can reach it.

| | Vercel + Supabase (recommended) | Office server with Docker |
|---|---|---|
| Monthly bill | Plan fees plus usage | No hosting fee. Power, internet and the machine are already paid for. |
| Real cost | The bill | Someone's time, every month |
| Setup effort | Small | Large: Docker images, proxy, HTTPS, the Supabase stack, public access |
| When it breaks at night | The vendor's engineers fix their side | Someone in the group must |
| What uptime depends on | Two large providers | One machine, the office power and the office internet line |
| Speed for Indian visitors | Pages served from points near the visitor; data in Mumbai | Depends on the office's upload line |
| A sudden rush of visitors | Scales by itself. The bill goes up. | The site slows or stops |
| HTTPS certificates | Automatic | Automatic with the right proxy, but the group owns it |
| Security patches | The vendor's job for the platform | The group's job: operating system, Docker, Postgres, every Supabase service |
| Backups | Daily on the paid plan, plus the group's own copy | Entirely the group's job |
| Preview link per change | Built in | Must be built |
| Where the data sits | Mumbai, in the provider's data centre | On the group's own hardware |
| Control | Limited to what the vendors offer | Full |

**When self-hosting would make sense:**

- The monthly bills are clearly higher than the cost of a person looking after a server.
- A lawyer or a corporate client requires the data to sit on hardware the group owns.
- The office has backup power, a second internet line and a named person on call.
- The site is stable and changes rarely, so preview links matter less.

None of these is true today. **Recommended:** do not self-host now. Use the office server for one thing: the group's own off-site copy of the database backup (section 10).

**The way out, if it is ever needed:** export the database with `pg_dump`, load it into self-hosted Supabase, build the app with Next.js's standalone output in Docker, and repoint the domain. The app code does not change.

## 5. The three environments

| | Local | Trial | Production |
|---|---|---|---|
| Purpose | A developer builds and tests | The founder and testers click through; every release is checked here first | The public site |
| App runs on | The developer's machine (`npm run dev`) | Vercel preview of the `trial` branch | Vercel production, from the `main` branch |
| Address | `http://localhost:3000` | `trial.unraveledroad.com` (recommended) | `unraveledroad.com` |
| Database | Supabase CLI, in Docker on the same machine | Its own Supabase project, Mumbai | Its own Supabase project, Mumbai |
| Data | Seed file with dummy trips | Dummy at first, then a copy of real trip content. Testers' leads, deleted after each round. | Real |
| Who can open it | Developers | Anyone given the link | Everyone |
| Seen by search engines | No | No | Yes |

**Decided:** trial and production never share a database.

## 6. How code, schema and data move

**Code** moves by branch:

```
work branch  ->  pull request  ->  trial          ->  main (production)
                 preview link      trial link         unraveledroad.com
```

**Schema** (tables, columns, access rules) moves only as SQL files in `supabase/migrations/`, in the same order: local, then trial, then production. The same file runs in all three. Nobody changes a table in the dashboard.

**Data** moves under three rules (recommended):

| Kind of data | Rule |
|---|---|
| Trip content: `cities`, `partners`, `trips`, `trip_cost_lines`, `trip_travel_fares` | Before launch it is entered in the trial project and copied once to production. After launch, production is the master and the trial gets a fresh copy when needed. |
| Personal data: `leads`, later `travellers` and verification records | Never leaves production. Never copied to trial or to a laptop. |
| Dummy data | Lives in `supabase/seed.sql`. Used by local and by the trial only. |

Editing a trip's rows in the dashboard is data, and is allowed. Adding a column is schema, and needs a migration.

## 7. First-time setup

Do these in order. Each step ends with a check.

### A. Repository

1. The project is not in git yet. Create a private GitHub repository with no space in the name, for example `unraveled-road`. Top level: `site/`, `supabase/`, `docs/`. Leave out working folders that are not part of the product (`.superpowers/`, `graft/`) unless the team wants them kept.
2. Create two long-lived branches: `main` (production) and `trial` (the trial build). The environment and its branch share one name on purpose.
3. Protect `main`: changes only by pull request, and only when the checks pass.
4. Turn on two-step login for every person, on GitHub, Vercel and Supabase.
5. Check: `git status` shows no `.env` file and no `node_modules` waiting to be committed.

### B. Supabase

1. Create two Supabase organisations, both owned by a company email, not a developer's personal one: one for the trial (free plan), one for production (paid plan from launch).
2. Create one project in each: `unraveled-road-trial` and `unraveled-road-prod`. Choose the Mumbai region (`ap-south-1`) for both. The region cannot be changed afterwards. Save each database password in the team's password manager.
3. On a developer machine, install Docker and the Supabase CLI. Then, at the project root:

   ```bash
   supabase init                       # once; creates supabase/config.toml
   supabase start                      # starts the local database
   supabase migration new p1_core      # creates an empty file in supabase/migrations/; paste DATABASE_SCHEMA.md section 7
   supabase db reset                   # rebuilds local from all migrations + seed.sql
   ```

4. Apply the migrations to the trial project:

   ```bash
   supabase login
   supabase link --project-ref <trial project ref>
   supabase db push --dry-run          # shows what would run
   supabase db push                    # runs it
   supabase migration list             # local and remote columns must match
   ```

5. Production gets the same migrations through the pipeline (section 9), not from a laptop.
6. In each project's dashboard: open the security advisor and confirm no table is listed without Row Level Security. Turn on "enforce SSL".
7. Check: with the anon key, a request for `leads` or `partners` returns nothing, a call to `create_lead` is refused, and a request for published trips returns rows.

### C. Vercel

1. In the group's Vercel team, add a new project and import the repository.
2. Set **Root Directory** to `site`.
3. Set the function region to Mumbai (`bom1`). Recommended: put it in code as `site/vercel.json` containing `{ "regions": ["bom1"] }`, so it cannot be changed by accident in settings.
4. Set the production branch to `main`.
5. Add the environment variables (section 8).
6. Push to `trial` and open the link Vercel gives.
7. Check: the page loads. Call an API route and look at the `x-vercel-id` response header; it should name `bom1`.

### D. Domain and HTTPS

1. Confirm who holds the login for unraveledroad.com and where it is registered (open).
2. In Vercel, project settings, Domains: add `unraveledroad.com` and `www.unraveledroad.com`. Recommended: the bare domain is the main one and `www` redirects to it.
3. At the domain registrar, add the DNS records Vercel shows on that screen (one for the bare domain, one for `www`). Use the values shown there, not values from an old guide.
4. If the domain already receives email, do not touch its mail (MX) records.
5. Wait until Vercel shows the domain as valid. Vercel then issues the HTTPS certificate and renews it by itself. Plain `http://` is redirected to `https://`.
6. Add `trial.unraveledroad.com` and assign it to the `trial` branch.
7. Vercel puts a login wall on preview links by default. Testers have no Vercel account. Either create a shareable link for them or switch the wall off for this project. Check which options the plan offers.
8. Turn on auto-renew at the registrar.
9. Check: `https://unraveledroad.com` and `https://www.unraveledroad.com` both open the site with a padlock. The trial address sends an `X-Robots-Tag: noindex` header.

**Recommended:** connect the main domain only after the go/no-go checklist in `BUILD_PLAN.md` section 6 passes.

## 8. Environment variables

Set by name in Vercel, project settings, Environment Variables. "Preview" values are used by the trial and by every pull-request preview. "Production" values are used only by `main`.

| Name | What it is | Secret? | Local | Preview (trial) | Production | From |
|---|---|---|---|---|---|---|
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | The number WhatsApp links open, with country code | No | Placeholder | Real, once known | Real | P0 |
| `CALLBACK_WEBHOOK_URL` | P0: where the call-back form forwards a request. From P1: only if the team is alerted by webhook (open). | Yes | Empty or a test URL | Trial destination | Real destination | P0 |
| `NEXT_PUBLIC_SUPABASE_URL` | Address of the Supabase project | No | From `supabase status` | Trial project | Production project | P1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The public key. Sees only what the access rules allow. Used on the server in P1, and in the browser from P2. | No | From `supabase status` | Trial project | Production project | P1 |
| `SUPABASE_SERVICE_ROLE_KEY` | The server's key. Bypasses the access rules. | **Yes** | From `supabase status` | Trial project | Production project | P1 |
| `LEAD_HASH_SECRET` | Key used to hash a caller's IP address for the call-back rate limit. A long random string. | **Yes** | Any test value | Its own value | Its own value, different from the trial's | P1 |

Rules:

- A name starting with `NEXT_PUBLIC_` is sent to the browser. `SUPABASE_SERVICE_ROLE_KEY` must never get that prefix. Mark it "Sensitive" in Vercel.
- Local values go in `site/.env.local`, which git already ignores.
- The Supabase dashboard may label the two keys "publishable" and "secret". They are the same two roles.
- If a secret is ever pasted into a chat, an email or a commit, replace it in Supabase and update Vercel the same day.
- Later variables (SMS, KYC, chatbot, AI, payments) get their final names when each vendor is chosen; `TRD.md` section 5.4 lists provisional ones. SMS settings for phone OTP are entered in the Supabase dashboard, not in Vercel.

The pipeline needs three secrets of its own in GitHub, one set per environment: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_ID`.

## 9. The release routine

### What runs automatically

| When | What runs | Where |
|---|---|---|
| A pull request is opened or updated | `npm ci`, `npm run lint`, `npm test`, `npm run build` in `site/` | GitHub Actions |
| Same | A preview link for that change, using the trial database | Vercel |
| Merge into `trial` | `supabase db push` to the trial project | GitHub Actions |
| Same | The trial link updates | Vercel |
| Merge into `main` | `supabase db push` to production, after a named person approves | GitHub Actions |
| Same | The public site updates | Vercel |

Until the pipeline exists, one named person runs `supabase db push` by hand from the checklist in section 7B. Pushing to production from a laptop means that laptop is linked to production; relink to the trial project straight after.

### Steps for every release

1. Branch from `trial`. Make the change. If it needs a schema change, add a migration file and run `supabase db reset` locally.
2. Open a pull request into `trial`. Wait for the checks. Open the preview link on a phone.
3. Merge. Look at the trial link. If the release changes anything a traveller sees, the founder looks too.
4. Open a pull request from `trial` into `main`. The approver merges it.
5. After the public site updates, check four things: the page loads, the filter works, a test call-back request arrives in `leads`, and `/api/health` answers OK. Delete the test lead.
6. Release when someone can watch for the next hour. Not just before a holiday weekend.

A pull-request preview uses the trial database, which does not have that pull request's new migration yet. Test schema changes locally, then on the trial link after merging.

### Rolling back the app

1. In Vercel, open Deployments, pick the last good production deployment, choose "Instant Rollback" (or run `vercel rollback`). It takes seconds. Nothing is rebuilt.
2. Confirm the public site shows the old version.
3. Fix the problem through the normal routine. After a rollback, check that new production builds are being promoted again; Vercel may hold them until one is promoted by hand.

A rollback only works if the old code still fits the database. That is the reason for the migration rules below.

### Migration rules

| Rule | Why |
|---|---|
| Add first, remove later. A new column or table goes in one release. Dropping or renaming goes in a later one, after no code uses the old name. | The old app keeps working, so the app can be rolled back. |
| Never edit a migration file that has already run anywhere. Write a new one. | Otherwise the environments drift apart. |
| Schema changes and data fixes go in separate files. | Each is easier to undo. |
| Every migration runs on the trial project before production. | The trial holds a copy of real trip content, so problems show there. |
| Take a fresh backup before any migration that deletes or rewrites data. | Section 10. |

### When a migration goes wrong

There is no "undo" button for a migration. The fix depends on what happened.

| What happened | What to do |
|---|---|
| It failed while running | Stop. Do not merge the app change. Run `supabase migration list` to see what was recorded. Fix it with a new migration. If the recorded history no longer matches the database, correct the record with `supabase migration repair`. |
| It ran, the site is broken, the data is intact | Roll back the app. Then write a new migration that reverses the change, and send it through trial first. |
| It ran and damaged or deleted data | Put up a short "back soon" notice if writes must stop. Restore the database from the latest backup or, if point-in-time recovery is on, to the minute before the migration. Everything saved after that point is lost, so re-enter leads from the team's alerts. Then find out why the trial did not catch it. |

## 10. Backups

| What | How | How often | Kept for |
|---|---|---|---|
| Production database, automatic | Supabase's own daily backup (paid plan) | Daily | As the plan allows; check |
| Production database, to the minute | Supabase point-in-time recovery (extra cost) | Continuous | Turn on before P2, when identity records exist |
| Production database, the group's own copy | A scheduled `pg_dump`, encrypted, stored on the office server | Nightly (recommended) | 30 days (recommended) |
| Trip content before a risky change | A manual dump of the content tables | Before the change | Until the change is proven |
| Code and migrations | GitHub | Every commit | Always |
| Trial database | None. It can be rebuilt from migrations and the seed file. | n/a | n/a |

Rules:

- The group's own copy contains phone numbers. Encrypt it. Only the people in section 12 with production database access may hold the key. Confirm with a lawyer how long leads may be kept.
- A backup that has never been restored is not a backup. **Restore drill:** load the latest dump into a local database before launch, then once a quarter. Write down how long it took.
- Second copy of leads: the alert sent to the team for each new lead (`BUILD_PLAN.md` P1 step 9) doubles as a record if a restore loses recent rows.

## 11. Monitoring and uptime

| What to watch | How | Who is told |
|---|---|---|
| Is the site up? | An outside uptime service calls `https://unraveledroad.com/api/health` every five minutes. The route also checks that the database answers. | Founder and lead developer, by phone alert |
| Can a lead be saved? | The health check proves only that the database answers; it does not save a lead. So: one test call-back request each week on the public site (delete the test lead after), and an alert when `lead_save_failed` appears in the logs. | Lead developer |
| Did a release fail to build? | Vercel and GitHub send the failure by email | Whoever made the change |
| Errors on the live site | Vercel's runtime logs in P1. Add an error-tracking service in P2, when sign-in exists. | Lead developer |
| Database health | Supabase dashboard reports: size, connections, failed requests | Lead developer, weekly look |
| OTP messages and ID checks failing | The SMS and KYC providers' dashboards (P2) | Lead developer |
| Spend | Usage alerts and spend limits on Vercel and Supabase | Founder |
| Certificate and domain expiry | The uptime service's certificate check; registrar auto-renew | Founder |

Notes:

- The uptime service must run outside Vercel, Supabase and the office. Which service is open.
- Logs must not contain phone numbers or any part of an ID number.
- `/api/health` does not exist yet. It is P1 step 11 in `BUILD_PLAN.md`, specified in `TRD.md` section 8.1.

## 12. Who needs access to what

Fewest people, lowest level that lets them do their job. Every account uses a company email. No shared logins. Remove access the day someone leaves.

| Role | GitHub | Vercel | Supabase trial | Supabase production | Domain and DNS | Backup key |
|---|---|---|---|---|---|---|
| Founder | Owner | Owner, billing | Owner | Owner, billing | Owner | Yes |
| Lead developer | Admin | Member | Admin | Admin | Can edit records | Yes |
| Other developers | Write | Member | Developer | None | None | No |
| Trip editor (one or two people) | None | None | Dashboard access | Dashboard access | None | No |
| People who call leads back | None | None | None | None (see below) | None | No |
| Testers | None | Trial link only | None | None | None | No |

Three limits to know:

- **Supabase access is per organisation** on its lower plans, as far as the assistant knows (not checked): a member sees every project in it. That is why the trial and production sit in separate organisations (section 3). Developers join the trial organisation only.
- **The Supabase dashboard is all or nothing.** Anyone who can edit trips there can also read every lead and every partner rate. So keep trip editors to one or two trusted people, and build a small admin screen when more people need to edit.
- **People who work leads should not use the Supabase dashboard**, for the same reason. Leads should reach them in the tool where leads are worked (open: a CRM or the group's own OS).

The service-role key lives in exactly two places: Vercel's environment variables and the pipeline's secrets. Not on laptops beyond the local-only key, not in chat.

**Confirm with a lawyer:** who may read leads and for how long (DPDP Act 2023), and whether keeping the data in Mumbai is required or only sensible. Vercel serves pages from many countries and its logs may be processed outside India. This file gives no legal conclusion.

## 13. Assumptions and open questions

Assumed, not confirmed:

| Assumption | If it is wrong |
|---|---|
| The code will live in a private GitHub repository | The pipeline steps change; the rest stands |
| `supabase/` sits at the repository root, next to `site/` | Vercel's root directory and the CLI commands change by one folder |
| The group has a Vercel team this project can join | A new team is needed, with its own bill |
| The office server can hold an encrypted nightly backup | Use a cloud storage bucket in India instead |
| Supabase plan and access rules as described in sections 3 and 12 | If Supabase allows a free and a paid project in one organisation with per-project access, one organisation is enough |

Open, for the founder. The single merged list for the whole project is in `MEMORY.md`.

1. Who holds unraveledroad.com, and where is it registered? Does it already receive email?
2. Which Vercel team and plan? Who pays?
3. Who is the named approver for production releases?
4. Which one or two people get Supabase dashboard access to edit trips?
5. Where are leads worked (PRD OQ-3)? This decides what `CALLBACK_WEBHOOK_URL` points to from P1.
6. Which uptime service, and whose phones get the alert?
7. P2: which SMS provider and which KYC provider (PRD OQ-6)?
