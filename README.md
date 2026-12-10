# LoopVet &#x1F43E;

<p align="center"><picture><source srcset="site/assets/loopvet-sign.svg" media="(prefers-reduced-motion: reduce)"><img src="site/assets/loopvet-sign-animated.svg" alt="LoopVet station sign" width="600"></picture></p>

[![Build check](https://github.com/goedi-mach/loopvet/actions/workflows/build-check.yml/badge.svg)](https://github.com/goedi-mach/loopvet/actions/workflows/build-check.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

**Project site and product tour: [goedi-mach.github.io/loopvet](https://goedi-mach.github.io/loopvet/)** (also [en español](https://goedi-mach.github.io/loopvet/es/)).

Open-source clinic management web app for community vaccine clinics, shelters and nonprofits. Built for and used by [People Helping Pets](https://peoplehelpingpets.org), a Chicago nonprofit that runs free bilingual (English/Spanish) vaccine clinics for cats and dogs in underserved neighborhoods.

Each organization sets itself up in the app: name, logo, colors, time zone, veterinarians, vaccines, waiver wording and email settings all live on the admin **Settings** page, not in the code.

LoopVet covers the whole clinic day and what comes after: client and pet registration, vaccine and microchip logging, rabies certificates, event close-out, follow-up and reminder emails, and reporting.

---

## Tech stack

| Layer                   | Tool                                                                        |
| ----------------------- | --------------------------------------------------------------------------- |
| Frontend                | React 19 + TypeScript, built with Vite (`clinic-web/`)                      |
| Routing                 | React Router                                                                |
| Database, auth, storage | [Supabase](https://supabase.com) (Postgres + RLS, Auth, Storage)            |
| Hosting + backend       | [Vercel](https://vercel.com) (static site + serverless functions in `api/`) |
| Email                   | [Resend](https://resend.com), with signed webhooks verified by `svix`       |
| Translation             | Built-in Spanish → English word list for breeds and colors at registration  |
| PDFs                    | `pdf-lib` (certificates and waivers, generated in the browser)              |
| Signatures              | `signature_pad` (waiver capture)                                            |

---

## Repository layout

```
clinic-web/          React app (src/, public/, Vite config)
api/                 Vercel serverless functions
  _auth.js             shared login/role check for protected endpoints
  admin-users.js       invite, list, and set roles for users (admin only)
  send-postclinic.js   post-clinic follow-up emails
  send-reminders.js    daily reminder run (cron)
  send-reminder-manual.js  manual reminder sends from the Reminders tool
  webhooks/resend.js   Resend delivery/bounce/complaint events
supabase/
  migrations/          the full database, built up in order (see Database)
docs/                  architecture notes
site/                  project website (GitHub Pages), English and Spanish
.github/workflows/     build check, Supabase keep-alive, project site publishing
vercel.json            build settings, redirects, SPA rewrite, cron
package.json           root dependencies for the serverless functions (svix)
```

---

## Pages and roles

Sign-in uses Supabase Auth. Each user has a role in their JWT (`app_metadata.role`): **volunteer**, **staff**, or **admin**.

| Route                      | Who          | Purpose                                                                                                           |
| -------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------- |
| `/`                        | everyone     | Landing page                                                                                                      |
| `/registration`            | public       | Bilingual client and pet registration with waiver signature                                                       |
| `/login`, `/set-password`  | everyone     | Sign-in and invite password setup                                                                                 |
| `/clinic`                  | signed in    | Single clinic-day page: walk-ins, check-in, vaccine and microchip logging, print-record links, attendance history |
| `/client/:id`              | signed in    | Client profile: inline editing, vaccination history, waiver PDF, certificates                                     |
| `/client/:id/print/:petId` | signed in    | Printable pet record                                                                                              |
| `/records`                 | signed in    | Searchable client and pet database                                                                                |
| `/reports`                 | staff, admin | Analytics (vaccines, species, ZIP demographics, return rates, waste)                                              |
| `/staff-home`              | staff, admin | Events, vaccine lot inventory, clinic stats                                                                       |
| `/tools/reminders`         | staff, admin | Email templates, triggers, manual sends, failures and bounces                                                     |
| `/tools/batch-certs`       | staff, admin | Generate rabies certificates in bulk                                                                              |
| `/tools/merge-clients`     | staff, admin | Merge duplicate client records                                                                                    |
| `/tools/user-management`   | admin        | Invite users and set roles                                                                                        |

`/intake` and `/discharge` redirect to `/clinic`. The old `/volunteer-home` page was removed; volunteers now land on `/clinic` after signing in, and old links redirect there. Old `.html` URLs (for example `/records.html`) redirect to their React routes.

---

## Key features

- **Public registration** through the `register_visit` database function, so the public form needs no direct table access.
- **Duplicate-aware client handling**, with accent-insensitive search (`unaccent`) and a merge tool.
- **Rabies certificates** (NASPHV Form 51) generated in the browser from a template in Supabase Storage.
- **Event close-out** that prompts for vaccine waste before an event is finalized.
- **Vaccine lot inventory** with expiration tracking.
- **Email system**: post-clinic follow-ups and reminders sent in batches through Resend, with per-send failure logging, bounce/complaint tracking from webhooks, and a dynamic trigger system (microchip status, intact pets, ZIP code, upcoming due dates).
- **Reminder cron** runs daily at 10:00 UTC (see `vercel.json`).

---

## Database

The whole database lives in `supabase/migrations/`. Run in filename order on an empty Supabase project, the files build every table, access rule, function and storage bucket the app needs, plus starter vaccine types and email templates. Apply new migrations to your **live** project deliberately; keep a separate dev project for testing them first.

### Setting up a new database

1. Create a Supabase project.
2. Run every file in `supabase/migrations/` in filename order, starting with `20260101000000_baseline.sql`. Either use the Supabase CLI (`supabase link --project-ref <your-ref>`, then `supabase db push`) or paste each file into the SQL Editor, one at a time, in order.
3. Upload the fillable NASPHV Form 51 rabies certificate PDF to the `templates` bucket as `RabiesVacCert.pdf`. The app fills in its form fields by name; when a certificate is generated, the browser console lists the field names it found.
4. Create your first user under **Authentication → Users**, then make them an admin in the SQL Editor:

   ```sql
   update auth.users
   set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'
   where email = 'you@example.org';
   ```

   From then on, admins invite and manage everyone else from inside the app.

5. Sign in, open **Settings** (`/tools/settings`) and fill in your organization, vets, vaccines, waiver and email details.

### Row Level Security

RLS is enabled on every table.

- **Anonymous visitors** can only call `register_visit` (the public registration form) and read `events`. They have no direct access to `clients`, `pets`, `vaccinations`, or any email table.
- **Signed-in users** read and write clinic data according to their role. Deleting clients and pets is admin-only.
- **Email and trigger tables** (`email_events`, `email_send_failures`, `postclinic_email_log`, `reminder_email_log`, `triggers`) are readable only by signed-in users. Writes come from serverless functions using the service-role key, which bypasses RLS.
- The `pet_next_due` view runs with the caller's permissions (`security_invoker`).

### Storage

A public bucket named `templates` holds the NASPHV Form 51 certificate template and the assets used in emails (logo and take-home sheets). The browser fetches the template when a certificate is generated. A separate **private** bucket named `signatures` holds veterinarian signature images; signed-in users can read them, and only admins can upload (see `supabase/migrations/20261026000000_private_signatures_bucket.sql` and `20261122000000_vets.sql`). A public `branding` bucket holds the logo uploaded on the Settings page. Signed-in users can also upload client files to the private `attachments` bucket and pet photos to `pet-photos`.

### Organization settings and vets

The organization's name, contact details, logo, home page picture, colors and default language live in the one-row `org_settings` table. Veterinarians live in the `vets` table: active vets are listed under "Administered By", and the primary vet's name, license number and signature go on rabies certificates. Admins edit both on the Settings page (`/tools/settings`); nothing about a specific clinic is built into the code. The optional income and population figures behind the ZIP demographics table on Reports live in `zip_demographics`; admins upload them as a CSV under Settings → Reports.

---

## Local development

Requires Node 20+.

```
cd clinic-web
npm install
npm run dev
```

Copy `clinic-web/.env.example` to `clinic-web/.env.local` (gitignored) and fill it in:

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>
```

Use the **dev** Supabase project's values for local work. Other scripts: `npm run build` (type-check and build), `npm run lint`, `npm run preview`.

The `api/` functions only run on Vercel (or with `vercel dev`).

---

## Deployment

Pushing to `main` deploys through Vercel. `vercel.json` installs and builds `clinic-web/`, serves `clinic-web/dist`, rewrites every non-`/api` path to the SPA, and registers the daily reminder cron.

GitHub Actions run a build check on every pull request and push to `main`, plus a twice-weekly keep-alive ping so the free-tier Supabase project doesn't pause.

### Environment variables (Vercel)

See [`.env.example`](.env.example) for a copy-paste template.

| Variable                                      | Used by                                            |
| --------------------------------------------- | -------------------------------------------------- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | React app (public by design; protected by RLS)     |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`   | Serverless functions (never expose to the browser) |
| `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`     | Email sending and webhook verification             |
| `CRON_SECRET`                                 | Authorizes the scheduled reminder run              |     |
| `SITE_URL`                                    | Where invite links land                            |

---

## Previous version

LoopVet began as a vanilla HTML/CSS/JavaScript site (one page per tool, `config.js` generated at build time). It was replaced by the React app in October 2026. The last version of that site is preserved in the Git tag **`live-before-migration`**.

To use it as a fallback you would need more than the code. The old pages talked to the database as the anonymous role, and that access was closed on Oct 24, 2026. A rollback means re-creating the old anonymous policies on `clients`, `pets`, and `vaccinations`, and restoring the old build variables (`SUPABASE_ANON_KEY`, `VET_LICENSE_VALBUENA`). Only do that deliberately, since it reopens public read access to client data.

---

## Known limitations

- Registration allows up to 3 pets per visit.
- Validation is mostly client-side; the database and `register_visit` enforce the essentials.
- Barcode scanning for vaccine vials, annual renewal reminders, and spay clinic support are planned but not built yet.

---

## Architecture

A short diagram of how the browser, Supabase, the serverless functions and Resend fit together is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## License

LoopVet is licensed under the [GNU Affero General Public License v3.0](LICENSE). In short: you can use and modify it, but if you run a modified version as a network service, you must offer its source code to the people using that service.

## Security

Please report vulnerabilities privately; see [SECURITY.md](SECURITY.md). Don't open a public issue for security problems.
