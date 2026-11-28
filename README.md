# Nihal Portfolio — web

The public site and the private dashboard for **Md. Nihal Uddin Bijoy**, built as a real
full stack application: every section is rendered from MongoDB content, and everything on the
page can be changed from the private dashboard without a deploy.

- Public site — gradient dark/light theme, 9 project case studies, an AI assistant that answers
  for Nihal.
- Dashboard — hidden route (`/control-centre`), Better Auth sign-in with email/password, Google or
  GitHub plus a role check against MongoDB, generic CRUD for 14 content types, a contact inbox,
  an ImgBB media library, a "Fill with AI" button that drafts any form with Gemini, and a Site
  settings page for theme-aware logos, the favicon and per-section visibility.

## Stack

| Concern | Choice |
|---------|--------|
| Framework | Next.js 16 (App Router, Turbopack) with `output: "standalone"` |
| UI runtime | React 19 |
| Styling | Tailwind CSS 4 (`@theme inline` tokens, no config file) |
| Components | HeroUI v3 (`@heroui/react` + `@heroui/styles`) |
| Theming | `next-themes` with `class` + `data-theme`, dark by default |
| Motion | Lenis smooth scroll, IntersectionObserver reveals, CSS gradients |
| Auth | Better Auth (MongoDB adapter, sessions + optional JWT) |
| Data | `lib/api.ts` (server reads) and `lib/admin.ts` (authenticated dashboard) |

## Design system

The palette is sampled from the reference screenshots and lives in `app/globals.css`:

- dark theme `#030A12` / light theme `#EEF4FA`
- accent gradient `#22D3EE → #38BDF8 → #0EA5E9` exposed as `.grad-accent`, `.text-gradient`,
  `.rule-grad`, `.border-grad`
- surface, border and text tokens are bridged into Tailwind with `@theme inline`, and into
  HeroUI through the same CSS variables — so plain Tailwind classes and HeroUI components
  share one palette
- page background is a fixed radial + linear gradient (`.panel`, `.panel-alt`, `.grid-backdrop`,
  `.glow-soft`, `.reveal` are the shared building blocks)

Both themes are driven by the same tokens, so a component never needs a `dark:` variant for
colour, only for the few cases where contrast demands it.

## Routes

| Route | Type | Notes |
|-------|------|-------|
| `/` | server, ISR | assembles every visible section from `/api/v1/portfolio` |
| `/projects/[slug]` | server, ISR | case study: gallery, features, challenges, stack, related work |
| `/blog/[slug]` | server, ISR | post body rendered from a small block parser |
| `/robots.txt`, `/sitemap.xml` | server | disallow the dashboard, add projects and posts |
| `/control-centre/login` | client | sign in with email/password, Google or GitHub |
| `/control-centre/register` | client | create an account; verified allowlisted emails become admin |
| `/control-centre` | client, gated | overview: counts, latest messages, recent projects |
| `/control-centre/site-settings` | client, gated | brand logos per theme, favicon, component visibility |
| `/control-centre/[entity]` | client, gated | generic CRUD (table + drawer, or one form for singletons) |
| `/control-centre/messages` | client, gated | inbox with status workflow |
| `/control-centre/media` | client, gated | upload, import from URL, copy URL, delete |

The dashboard base path lives in `lib/admin-routes.ts` (`ADMIN_BASE`). It is deliberately not
`/admin`, so scanning for the conventional path finds nothing — renaming it means renaming
`app/control-centre` and the constant together.

Section visibility comes from the `sections` collection, so hiding a component in the dashboard
removes it from the page (and the numbering closes the gap automatically).

## Structure

```
app/
├── page.tsx                  public home: fetch once, render visible sections
├── projects/[slug]/          case study page
├── blog/[slug]/              post page
├── control-centre/           private dashboard (auth, gate, entity CRUD, site settings,
│                             inbox, media)
├── robots.ts / sitemap.ts    SEO routes
└── globals.css               tokens, gradients, utilities, keyframes
components/
├── site/                     navbar, hero, about, stats, skills, services, projects,
│                             showcase, journey, education, testimonials, blog, contact,
│                             footer, chat widget
├── admin/                    auth provider, data provider, shell, field editor,
│                             auth card, ai fill panel, entity manager
└── ui/                       icon registry, reveal, theme toggle, back to top, ...
lib/
├── api.ts                    public reads (server), overridable via API_URL_INTERNAL
├── admin.ts                  authenticated admin client
├── admin-routes.ts           ADMIN_BASE + adminHref()
├── auth.ts                   Better Auth server (MongoDB, email, OAuth)
├── auth-client.ts            Better Auth browser client
├── core/                     role + session helpers
├── types.ts                  API types
└── utils.ts                  cn, dates, slugify, bytes, ...
```

## Environment

Create `portfolio/.env.local` (template: `.env.example`):

| Variable | Required | Purpose |
|----------|----------|---------|
| `NEXT_PUBLIC_SITE_URL` | yes | canonical origin: metadata, sitemap, robots **and** Better Auth baseURL |
| `NEXT_PUBLIC_API_URL` | yes | public API origin, `http://localhost:5000/api/v1` |
| `BETTER_AUTH_SECRET` | yes | signs dashboard sessions (32+ random chars) |
| `ADMIN_EMAILS` | yes | comma-separated allowlist; a **verified** match becomes `admin` |
| `MONGODB_URI` / `MONGODB_DATABASE` | yes | same cluster/database the API uses |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | enables the Google button |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | no | enables the GitHub button |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM` | for signup | sends the verification link |
| `IMGBB_API_KEY` | no | media uploads from the dashboard |
| `API_URL_INTERNAL` | Docker only | server-side API origin inside the compose network |

There is a single public origin. Do not add `BETTER_AUTH_URL` or `NEXT_PUBLIC_APP_URL`: Better Auth
reads `NEXT_PUBLIC_SITE_URL`, and the API's `FRONTEND_URL` must be the same value (it is the CORS
origin and the JWT issuer). Never set `NODE_ENV` in `.env.local` — it breaks `next build`.

`API_URL_INTERNAL` exists because a container cannot reach `localhost:5000` of the host:
server rendering uses the compose service name (`http://api:5000/api/v1`) while the browser
keeps using the public `NEXT_PUBLIC_API_URL`.

### Admin access

1. Sign up at `/control-centre/register` (or sign in with Google/GitHub).
2. If the address is in `ADMIN_EMAILS` and it gets verified, `afterEmailVerification` promotes the
   account (`role: "admin"`, `roles: ["admin"]`, `activeRole: "admin"`).
3. The dashboard and every `/api/v1/admin/*` route authorize on that stored `role`. The email
   allowlist alone never grants access, and `role` is not user-writable.
4. OAuth callbacks to register in the provider consoles:
   `{NEXT_PUBLIC_SITE_URL}/api/auth/callback/google` and `.../github`.

> **Restart `npm run dev` after editing `.env.local`.** `NEXT_PUBLIC_*` values are inlined into the
> client bundle at server start, so the running dev server keeps the old (empty) config until you
> restart it. In a Docker/Vercel build the same rule applies: change the value, then rebuild.

## Local development

```bash
npm install
npm run dev        # http://localhost:3000 (API expected on :5000)
npm run typecheck
npm run build && npm start
```

The API must be running first (`portfolio-server`, `npm run dev`, then `npm run seed` once) or
the home page shows a styled "Content API unreachable" panel instead of failing.

## Docker

```bash
docker build -t nihalxofficial/portfolio-web:release-2 \
  --build-arg NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1 \
--build-arg NEXT_PUBLIC_SITE_URL=http://localhost:3000 \
  .
docker push nihalxofficial/portfolio-web:release-2
```

`NEXT_PUBLIC_*` values are inlined at build time, so changing them requires a rebuild. The
runtime image is the Next.js standalone output: `node server.js`, non-root user, no dev
dependencies.

Orchestration lives in the repository root:

```bash
docker compose --env-file portfolio/.env.local build
docker compose up -d
docker compose ps          # both services should report healthy
```

## Dashboard

1. Open `/control-centre/login` — email/password, Google or GitHub (OAuth only appears usable
   once the provider credentials are set).
2. No account yet? `/control-centre/register` creates one. A new account is always `user`; a
   verified allowlisted address is promoted to `admin` automatically.
3. The browser carries the Better Auth session; the API accepts that session token (or a JWT)
   and authorizes on the stored `role` (`GET /api/v1/auth/status`). `GET /api/v1/auth/session`
   requires `admin`.
4. Everything else follows the schema returned by `/api/v1/admin/content/describe`: the
   sidebar, the tables and the forms are generated from the registry, including nested
   objects, string lists and repeatable rows.
5. "Fill with AI" sends rough notes plus the current draft to Gemini and merges the result
   into the form — nothing is saved until you press Save.

### Site settings

`/control-centre/site-settings` holds what the generic form cannot express:

- **Brand logos** — separate navbar and footer images for the light and dark theme, plus the
  favicon and the logo `alt` text. Each slot uploads through the media API and stores only the
  URL; empty slots fall back to the gradient initials mark, and the navbar/footer text block
  hides itself as soon as a logo exists.
- **Homepage components** — one switch per row of the `sections` collection. Toggling writes
  `isVisible` immediately, so the hero, about, stats, skills, projects, showcase, journey,
  education, certifications, blog and contact blocks can be hidden without deleting content.

The base path is unlisted: it is not linked from the public site, excluded from `robots.txt`
and the sitemap, and `noindex` is set in `app/control-centre/layout.tsx`.

## Release tags

| Image | Contents |
|-------|----------|
| `nihalxofficial/portfolio:release-1` | original single page portfolio (frontend only) |
| `nihalxofficial/portfolio-api:release-2` | backend API |
| `nihalxofficial/portfolio-web:release-2` | this app (public site + dashboard) |
