> Arquitectura del sistema completo (panel de administración y sitio público): quién es dueño de qué, cómo fluye el contenido, identidades, datos, ciclos de vida, entornos y CI, con diagramas. Para el detalle de cada parte, lea la [referencia técnica](REFERENCIA.md) y la [guía de despliegue](DEPLOY.md); para empezar, el [README](../README.md).

# ASO Computación — System architecture

ASO Computación runs as **two repositories and one data flow**. The **admin** (`aso-computacion-admin`, this repository) is a Next.js app with the only database: the board edits content there, and it also hosts the student forum and the event registration pages. The **landing** (`aso-computacion-landing`) is a static Astro site with no server: at build time it reads the admin's public JSON and bakes it into pages. Anything the board publishes reaches the public site through a rebuild, not instantly.

| Diagram | Section |
|---|---|
| Who uses the system and what it depends on | [System context](#system-context) |
| Deployables and how they talk | [Containers](#containers) |
| From an edit to the public site | [How content flows](#how-content-flows) |
| Admin request guards and sign-in paths | [Identities](#identities) |
| Tables and relations | [Data model](#data-model) |
| A registration's states and the sign-up | [Event registration lifecycle](#event-registration-lifecycle) |
| Sign-in, posting, reporting, moderation | [Forum flows](#forum-flows) |

Every diagram is drawn from the code on `main`; the files it comes from are named under it. Where a diagram and [REFERENCIA.md](REFERENCIA.md) differ, the code decides and both documents should be fixed.

## System context

```mermaid
flowchart TB
    board(["Board<br/>Admin and Editor users"])
    students(["Students<br/>UNL Google accounts"])
    people(["External people<br/>open registration form"])
    visitors(["Visitors"])

    subgraph platform["ASO Computación platform"]
        admin["Admin app<br/>panel, forum, registration pages, public API"]
        landing["Landing<br/>static public site"]
    end

    google["Google OAuth"]
    cloudinary["Cloudinary<br/>image storage"]
    gmail["Gmail SMTP<br/>association account"]
    turnstile["Cloudflare Turnstile"]
    sentry["Sentry<br/>optional"]

    board -->|"edits content, moderates"| admin
    students -->|"forum, UNL registration"| admin
    people -->|"open registration"| admin
    visitors --> landing
    landing -->|"content at build time, live seats"| admin
    admin -->|"sign-in of board and students"| google
    admin -->|"upload, destroy"| cloudinary
    admin -->|"confirmation and reminder emails"| gmail
    admin -->|"verify form token"| turnstile
    admin -.->|"errors"| sentry
```

Sources: `src/infrastructure/auth/google-oauth.ts`, `src/infrastructure/storage/`, `src/infrastructure/mail/gmail-smtp-transport.ts`, `src/infrastructure/http/turnstile.ts`, `sentry.server.config.ts`. Sentry only runs when `SENTRY_DSN` or `NEXT_PUBLIC_SENTRY_DSN` is set.

## Containers

```mermaid
flowchart LR
    board["Board<br/>(Google, Admin / Editor)"] -->|edits| admin
    students["Students<br/>(@unl.edu.ec Google)"] -->|forum, event registration| admin
    people["External people"] -->|open form| admin

    subgraph admin["Admin · Next.js on Vercel"]
        direction TB
        ui["/admin (panel)<br/>/foro (forum)<br/>/inscripciones (registration pages)"]
        api["/api/public/content<br/>/api/public/preview<br/>/api/public/events/*"]
        cron["/api/cron/scheduled-rebuild<br/>(Vercel Cron, daily)"]
    end

    admin --- db[("Neon Postgres")]
    admin --- img[("Cloudinary<br/>images")]
    admin -->|"SMTP"| mail["Gmail"]

    ui -->|"deploy hook, 8 s after the last edit"| cf
    cron -->|"hook, only if a window opened/closed"| cf
    gha["GitHub Actions<br/>daily rebuild 05:15 UTC"] -->|hook| cf

    cf["Landing · Astro build on Cloudflare Pages"] -->|"build-time GET"| api
    cf --> site(["Static public site"])
    site -->|"browser GET (live seats)"| api
    site -.->|"links: registration page, forum"| ui
    editor["Editor's machine or<br/>access-protected project"] -.->|"preview build + token"| api
    migrate["GitHub Actions<br/>Migrate production database"] -->|"prisma migrate deploy"| db
```

Sources: `vercel.json` (the cron), `src/infrastructure/deploy/deploy-hook.ts`, `.github/workflows/migrate.yml`, `app/api/**/route.ts`, and the landing's `.github/workflows/daily-rebuild.yml`.

## What each repository owns

| | Admin (`aso-computacion-admin`) | Landing (`aso-computacion-landing`) |
|---|---|---|
| Kind | Next.js 16 App Router, server actions, Prisma 7 | Astro 7, static output, Tailwind, GSAP |
| Hosting | Vercel (Production; previews should get no production variables) | Cloudflare Pages (`dist/`) |
| Data | Postgres on Neon (all content, users, sessions, audit log, forum, registrations, the mail budget) and images on Cloudinary | None. Content comes from the admin at build time; `src/data/fallback.json` is a committed snapshot used when the admin is unavailable |
| Owns | Content model and rules (events, news, FAQ, free terminal commands, board, pillars, socials, sponsors, site texts), publication windows, trash, audit log, forum, event registration and its emails, the public JSON contract | Design, fixed copy (Spanish and `/en/`), the build-time validation of the JSON, the production content gate, preview builds, the live-seats widget |
| Runs at request time | Everything (pages, actions, API) | Nothing, except one browser `GET` for seats |
| Package manager | npm (`package-lock.json`) | pnpm only |

The contract between them is **`GET /api/public/content`**: one JSON snapshot of published, non-trashed content (`src/interface/public/public-content.mapper.ts`, documented in [Public read API](REFERENCIA.md#public-read-api)). Fields are only ever added; `schemaVersion` moves on a breaking change. The landing validates the payload on every build and rejects any `version` it does not know (`src/lib/admin-content/validate.ts` in the landing), so a contract change is a coordinated PR in both repositories.

## How content flows

1. **Edit.** A board member changes content in the admin. Each mutation is a server action that checks the session and role first, writes to Postgres, writes an audit entry and calls `requestSiteRebuild()` (`src/infrastructure/deploy/deploy-hook.ts`). Nothing is public until an item is published; events and news may also carry a publish window. Saving a draft that stays a draft asks for no rebuild (`shouldRebuildSite`, `src/interface/admin/site-rebuild-policy.ts`).
2. **Rebuild request.** The admin POSTs the Cloudflare Pages **deploy hook** 8 s after the last edit of a burst (15 s at most), so several quick edits make one build. Best effort: a failed call never fails the edit. The home shows the last attempt («La página»); OK means Cloudflare accepted the request, not that the build finished.
3. **Build.** Cloudflare runs `pnpm build`. The landing fetches `ADMIN_CONTENT_URL` (10 s timeout), validates it and renders static pages. On the production branch a build that would fall back to the committed snapshot **fails** and the previous deployment stays live (the content gate, landing `docs/DEPLOY.md`); other builds fall back with a warning.
4. **Other triggers.** Three safety nets exist, each for a different reason:

   | Trigger | Where | When | Why |
   |---|---|---|---|
   | Admin cron | `vercel.json` → `/api/cron/scheduled-rebuild` | 11:00 UTC daily (06:00 Ecuador), Bearer `CRON_SECRET` | Rebuild only if a published event or news item opened or closed its publish window since the last accepted hook; the same run also does the registration retention purge and sends the registration reminders, each step independent of the others |
   | Landing daily rebuild | `.github/workflows/daily-rebuild.yml` in the landing | 05:15 UTC daily | Moves "today" forward (upcoming vs. past is fixed at build time, Ecuador time) and repairs lost hook calls |
   | Manual | Cloudflare "retry deployment", the hook URL, or GitHub "Run workflow" | On demand | Emergencies, after seeding |

5. **Previews.** The admin has no screen to generate preview codes any more (`app/admin/vista-previa/page.tsx` redirects to `/admin`); a code is a stateless token signed with `PREVIEW_TOKEN_SECRET`. A **preview build** of the landing (`PREVIEW_BUILD=1`) fetches `GET /api/public/preview` with the header `X-Preview-Token` and shows drafts and scheduled items with a banner and `noindex`. It runs locally or in a separate Cloudflare Pages project behind Cloudflare Access, and the build refuses to run on the public project. Tokens are stateless: rotate `PREVIEW_TOKEN_SECRET` to revoke them all.
6. **Live seats.** Registration seats change faster than a build, so the landing's page makes one browser `GET <admin>/api/public/events/seats` (no credentials, 4 s timeout) and shows seats left. If it fails, tickets keep the capacity they were built with and the admin stays the authority.

### From an edit to the public site

```mermaid
sequenceDiagram
    autonumber
    actor Ed as Editor
    participant SA as Server action
    participant DB as Postgres
    participant CDN as Cloudinary
    participant Hook as requestSiteRebuild
    participant CF as Cloudflare Pages
    participant API as GET /api/public/content

    Ed->>SA: save, publish, upload or remove an image
    SA->>SA: requireSession or requireRole ADMIN
    opt upload
        SA->>CDN: upload, check the real width
    end
    SA->>DB: write the row
    SA->>DB: AuditLog entry, ids and a short summary only
    alt the public site may have changed
        SA->>Hook: schedule, never awaited
        Hook->>Hook: wait 8 s of quiet, 15 s at most
        Hook->>CF: POST deploy hook, 5 s timeout
        Hook->>DB: DeployStatus row, last attempt
        CF->>API: build-time GET
        API->>DB: published, live-window, non-trashed rows
        API-->>CF: JSON, s-maxage 5 below the 8 s debounce
        CF-->>CF: validate, render, publish dist
    else a draft saved as a draft
        SA-->>Ed: saved, no rebuild
    end
```

Sources: `src/interface/admin/*/actions.ts`, `src/interface/audit/record-audit.ts`, `src/infrastructure/deploy/deploy-hook.ts`, `app/api/public/content/route.ts`.

**What removing an image does.** Every removal is an ordinary mutation: it is audited and asks for a rebuild, so the landing stops showing the image after the next build.

| Action | Row after it | Stored file | Effect on the public JSON |
|---|---|---|---|
| «Quitar» an event photo (`deactivateEventPhoto`) | `EventPhoto.isActive = false` | Kept | The photo leaves `events[].photos`; the next active one becomes `photos[0]` |
| Remove a news cover (`removeNewsCover`) | Five cover columns `NULL` | Destroyed, best effort | `news[].cover` is `null` |
| Remove a pillar image (`removePillarImage`) | Five image columns `NULL` | Destroyed, best effort | `pillars[].image` is `null` |
| Remove a board photo or a sponsor logo | Columns `NULL`, and a published item is unpublished | Destroyed, best effort | The member or sponsor leaves the JSON (neither is published without its image) |
| Replace any single image | New image stored | Previous one destroyed, best effort | New URL |
| Move to the trash | `deletedAt` set, unpublished | Kept until «Eliminar definitivamente» | The item leaves the JSON |

Sources: in `src/application/use-cases/`, `deactivate-event-photo`, `remove-news-cover`, `remove-pillar-image`, `remove-board-member-photo`, `remove-sponsor-logo`, the matching `set-…` use cases and `purge-content` (each `*.use-case.ts`); `src/domain/board-member.ts` and `src/domain/sponsor.ts` (removing the image unpublishes). What the landing shows when an item has no image is the landing's decision (its own docs).

## Identities

Three unrelated ways in, each with its own cookie, secret and guard. A cookie of one kind never passes the guard of another (both directions are tested in `src/tests/unit/interface/forum/require-forum-member.test.ts`).

| Identity | Who | Sign-in | Cookie and store | Guard |
|---|---|---|---|---|
| **Admin user** | The board, role `ADMIN` or `EDITOR` | Google (authorization code + PKCE), only emails on the Equipo list, added by single-use invitation link (7 days) or `ADMIN_BOOTSTRAP_EMAILS` for the first admin | `admin_session`, 24 h, signed with `ADMIN_SECRET`; each login is a revocable `Session` row; the role is read from the `User` row on every request | `requireSession()` / `requireRole("ADMIN")` on every action; `requirePageSession()` on pages; the proxy (`proxy.ts`, Node runtime; cookie signature only) on `/` and `/admin/*`; the proxy also answers `400` for any matched path with a malformed percent escape, without touching the session |
| **Break-glass** | Anyone with the shared emergency password | `/login` with `ADMIN_PASSWORD`, available only while Google is not configured or when `BREAK_GLASS_PASSWORD_LOGIN=1`; throttled in Postgres | Same cookie, session `kind` `break_glass`, acts as a synthetic admin, banner on every page, audited | Same guards; switching it off rejects open emergency sessions |
| **Forum member** | Students with an `@unl.edu.ec` Google account (email verified, `hd` matching `FORUM_ALLOWED_EMAIL_DOMAIN`) | Google at `/foro/auth/google/start`; the first valid login creates the member | `forum_sid` (path `/`, 30 days, signed with `FORUM_SESSION_SECRET`); `ForumMember` / `ForumSession` tables, not `User` | `requireForumMember()` / `requireForumPageMember()` |

Anonymous callers use the public API only: no session, rate limited per client (best effort per instance), CORS allowlist `PUBLIC_CORS_ORIGINS` for the content API (the seats endpoint answers any origin).

### How an admin request is guarded

The proxy is a coarse first filter; the real decision is made again in every page read and every server action, because a server action can be POSTed to any page that bundles it.

```mermaid
flowchart TD
    req["Request"] --> bad{"Malformed percent escape<br/>in a matched path?"}
    bad -->|yes| r400["400 Bad request"]
    bad -->|no| zone{"Path is / or /admin/*?"}
    zone -->|no| other["Forum, registration pages, public API:<br/>their own guards or none"]
    zone -->|yes| sig{"admin_session signature valid?<br/>proxy.ts"}
    sig -->|no| login["Redirect to /login"]
    sig -->|yes| kind{"Page or server action?"}
    kind -->|page| pg["requirePageSession()"]
    kind -->|action| act["requireSession() or requireRole ADMIN<br/>first statement of the action"]
    pg --> row{"Session row live?<br/>not revoked, not expired, user active,<br/>break-glass still enabled"}
    act --> row
    row -->|no| deny["Page: /login<br/>Action: error, nothing written"]
    row -->|yes| role{"Role from the User row<br/>allows it?"}
    role -->|no| forb["Page: /admin?acceso=restringido<br/>Action: forbidden, nothing written"]
    role -->|yes| run["Run the use case"]
    run --> audit["AuditLog entry after success<br/>a failed write never fails the action"]
```

Sources: `proxy.ts` (`isProtectedPath`, `config.matcher`), `src/interface/auth/require-session.ts`, `require-page-session.ts`, `src/interface/audit/record-audit.ts`, `src/tests/support/action-policy.ts` (the role of every action; `action-policy-coverage.test.ts` fails when an action has no row).

**Roles.** `EDITOR` and `ADMIN` both manage content, the trash (restore), bulk actions, reordering, forum moderation and the registration lists. Only `ADMIN` may change site settings, delete for good (and clean unused images), manage users and invitations, manage forum categories, export or delete registrations, read the audit log and close other people's sessions. The table that decides it is `ACTION_POLICY` in `src/tests/support/action-policy.ts`; the full list is in [Users, sessions, roles and audit](REFERENCIA.md#users-sessions-roles-and-audit).

### How an admin signs in

```mermaid
flowchart TD
    start["/login"] --> g{"Google configured?<br/>GOOGLE_CLIENT_ID, SECRET, AUTH_URL"}
    g -->|yes| oauth["/auth/google/start<br/>PKCE, state, nonce"]
    oauth --> cb["/auth/google/callback"]
    cb --> thrg{"Throttle allows it?<br/>spent before anything else"}
    thrg -->|no| throttled["/login?error=throttled"]
    thrg -->|yes| inv{"Invite link in the flow?"}
    inv -->|yes| redeem["RedeemAdminInviteUseCase<br/>verified email equals the invited one,<br/>not used, not revoked, under 7 days"]
    inv -->|no| resolve["ResolveGoogleLoginUseCase<br/>email verified, ALLOWED_EMAIL_DOMAIN if set"]
    resolve --> known{"Active User row?<br/>or listed in ADMIN_BOOTSTRAP_EMAILS"}
    known -->|no| refuse["/login?error=..., login.failure audited"]
    known -->|yes| open
    redeem -->|refused| refuse
    redeem -->|ok| open["openSession: new Session row,<br/>admin_session cookie 24 h,<br/>the browser's previous session revoked"]
    g -->|"not set at all, or BREAK_GLASS_PASSWORD_LOGIN=1"| pw["Emergency password form"]
    g -->|"half set"| cfg["Configuration error with the missing names,<br/>no password form unless BREAK_GLASS_PASSWORD_LOGIN=1"]
    pw --> thr{"Throttle allows it?<br/>LoginAttempt, IP or known-device bucket"}
    thr -->|no| wait["Wait: 30 s doubling to 5 min"]
    thr -->|yes| cmp{"ADMIN_PASSWORD matches?"}
    cmp -->|no| refuse
    cmp -->|yes| bg["Session kind break_glass,<br/>admin_device cookie 180 days"]
```

Sources: `src/interface/auth/google-login.ts` (`finishGoogleLogin`), `src/application/auth/resolve-google-login.use-case.ts`, `src/application/auth/admin-invite.use-cases.ts`, `src/interface/auth/actions.ts` (`login`), `src/interface/auth/login-throttle.ts`, `src/infrastructure/auth/login-rate-limiter.ts`. Both doors spend one throttle attempt first (the Google callback too, so garbage callbacks count), and both fail closed when the throttle store cannot be read. When Google itself is unreachable the callback answers `/login?error=verification` and writes no `login.failure`. The rules are in [Login throttle](REFERENCIA.md#login-throttle).

## Where the forum and registration live

Both live **in the admin app**, on the admin's origin, not in the landing. The landing links to the forum (`<admin>/foro`) and, for every event that takes registrations (`unl` and `open` alike), to the admin's registration page `<admin>/inscripciones/<slug>`; it reads the admin's origin from the public API's `registration.url` or `registration.endpoint` and refuses links to any other origin. The landing has no registration form of its own: the open form, with its Turnstile widget, is on the admin's page.

- **Forum** (`app/foro/**`): categories, threads, replies, reactions, best answer, reports. Moderation is in the panel (`/admin/foro/reportes` and `/admin/foro/miembros`, Editor level). Forum categories are managed by admins at `/admin/foro/categorias` (Admin only). Flows: [Forum flows](#forum-flows).
- **Event registration** (`app/inscripciones/**`): each event is created either as an announcement (`none`, forever) or with registration, `unl` (a signed-in forum member, no data taken from the caller) or `open` (a form on the admin's event page, with Cloudflare Turnstile, that POSTs to `/api/public/events/<slug>/registrations` and confirms the email). Seats and deadline are enforced atomically in the database. Registrations are personal data: Admin-only export and delete, deleted automatically 90 days after the event by the daily cron. Flows: [Event registration lifecycle](#event-registration-lifecycle).

## Data model

Prisma schema: `prisma/schema.prisma`; the migrations in `prisma/migrations/` add `CHECK`s and partial unique indexes Prisma cannot express (the comments in the schema name them). Three groups, one diagram each; attributes are the ones that carry a rule, not every column.

### Content and registrations

```mermaid
erDiagram
    Event ||--o{ EventPhoto : "gallery"
    Event ||--o{ EventRegistration : "takes"
    Event {
        string slug "unique among live rows"
        bool isPublished
        datetime publishAt "window, inclusive"
        datetime unpublishAt "window, exclusive"
        enum registrationMode "none, unl, open"
        int registrationCapacity "null is unlimited"
        datetime registrationDeadline
        datetime deletedAt "trash, null is live"
    }
    EventPhoto {
        string publicId UK "Cloudinary asset"
        int sortOrder
        bool isActive "removed photos stay as false"
    }
    EventRegistration {
        string email "lower-cased, unique per event"
        enum mode "unl or open"
        datetime confirmedAt "null is pending, no seat"
        string confirmNonce "only the latest link confirms"
        datetime reminderSentAt "confirmed rows only"
    }
    NewsItem {
        string slug "unique among live rows"
        date publishedAt "date shown on the landing"
        string coverPublicId UK "optional cover"
        datetime publishAt
        datetime unpublishAt
        datetime deletedAt
    }
    OrderedContent {
        int sortOrder "Faq, TerminalCommand, SocialLink, Pillar, BoardMember, Sponsor"
        bool isPublished
        datetime deletedAt
    }
    SiteSettings {
        string id PK "singleton site"
    }
```

`OrderedContent` is not a table: it stands for the six ordered tables, which share those columns and have no relations. `ImpactStat` and `Testimonial` still exist with their rows but are no longer managed or published. **Trash** is not a table either: it is the `deletedAt` column of each content table ([Trash](REFERENCIA.md#trash-soft-delete)). An event's photos and registrations go with it only when it is deleted for good (`onDelete: Cascade`).

### Forum

```mermaid
erDiagram
    ForumMember ||--o{ ForumSession : "signs in"
    ForumCategory ||--o{ ForumThread : "groups"
    ForumMember ||--o{ ForumThread : "writes"
    ForumThread ||--o{ ForumReply : "has"
    ForumMember ||--o{ ForumReply : "writes"
    ForumThread |o--o| ForumReply : "best answer"
    ForumMember ||--o{ ForumReaction : "me sirvio"
    ForumThread |o--o{ ForumReaction : "on"
    ForumReply |o--o{ ForumReaction : "on"
    ForumMember ||--o{ ForumReport : "reports"
    ForumThread |o--o{ ForumReport : "about"
    ForumReply |o--o{ ForumReport : "about"
    ForumMember {
        string email UK "never shown to students"
        string googleSub UK
        enum status "ACTIVE, SUSPENDED"
    }
    ForumSession {
        datetime expiresAt "30 days"
        datetime revokedAt
    }
    ForumThread {
        datetime lockedAt "no replies, no edits"
        datetime hiddenAt "invisible to students"
        string bestReplyId UK
    }
    ForumReply {
        datetime hiddenAt
        datetime editedAt
    }
    ForumReport {
        enum status "OPEN, RESOLVED, DISMISSED"
        string resolutionNote
    }
```

A reaction and a report each point at exactly one target, a thread or a reply (`CHECK`). One open report per member per post (partial unique indexes from the `forum_moderation_rules` migration). Moderator ids (`hiddenBy`, `lockedBy`, `suspendedBy`, `resolvedBy`) are admin `User` ids with no foreign key; the moderation trail is the audit log. Forum members are not `User` rows.

### Admin identity and operations

```mermaid
erDiagram
    User |o--o{ Session : "logs in"
    User {
        string email UK "lower-cased"
        enum role "ADMIN, EDITOR"
        bool active "deactivated, never deleted"
    }
    Session {
        enum kind "user or break_glass"
        datetime expiresAt
        datetime revokedAt
        string ipHash "keyed hash, never the address"
    }
    AdminInvite {
        string tokenHash UK "SHA-256, the token is never stored"
        enum role
        datetime expiresAt "7 days"
        datetime usedAt
        datetime revokedAt
    }
    AuditLog {
        enum actorKind "user, break_glass, system"
        string actorUserId "no foreign key"
        string action
        string entityType
        string summary "ids and names only"
    }
    LoginAttempt {
        string key PK "IP, IPv6 slash 64 or device"
        int attempts
    }
    MailDailyCounter {
        string day PK "Ecuador day"
        int sent
    }
    DeployStatus {
        string id PK "singleton landing"
        bool ok
        datetime lastSuccessAt
    }
```

A break-glass `Session` has no user (`CHECK`). `AuditLog` and `AdminInvite` keep user ids without a foreign key so they outlive the user.

## Event registration lifecycle

Two lifecycles meet here: the **event's** registration state, which everyone sees, and each **registration row**. Both are decided in `src/domain/event-registration.ts`; the Prisma adapter runs the same decision again inside the transaction that holds the event row (`SELECT … FOR UPDATE`), so two people racing for the last seat cannot both get in.

### The event: open, full, closed

```mermaid
stateDiagram-v2
    [*] --> NoRegistration: created as an announcement
    [*] --> Open: created as an event with registration
    NoRegistration --> NoRegistration: kind is fixed
    Open --> Full: confirmed registrations reach the seats
    Full --> Open: a seat is freed or the seats are raised
    Open --> Closed: deadline passed or event day over in Ecuador
    Full --> Closed: deadline passed or event day over in Ecuador
    Closed --> Open: an admin moves the deadline later, while the event day has not passed
    Open --> Open: switch between unl and open
```

- `registrationState` returns `closed` before `full`: a closed event never says "full". A month-only or undated event never closes by date.
- An event that is not public now (draft, scheduled, withdrawn, trashed) refuses everything with `not_found`, whatever its state.
- Every refusal of a sign-up, in order: `not_found`, `mode_mismatch`, `closed`, `duplicate` (this email is already confirmed), `full` (`registrationRefusal`).
- The kind is fixed at creation (`assertEventKindKept`), and settings cannot change once the event's last day has passed (`assertRegistrationDates`). Lowering the seats below the confirmed count only makes the event full; the admin is asked first (D14, [JOURNEYS.md](JOURNEYS.md#r8-an-admin-sets-up-registration-on-an-event)).

### A registration row

```mermaid
stateDiagram-v2
    [*] --> Pending: open form accepted, email sent
    [*] --> Confirmed: UNL member reserves, born confirmed
    Pending --> Pending: same email again, new link and new 48 h window
    Pending --> Pending: confirm refused as full or closed
    Pending --> Confirmed: confirm button within 48 h, seat free, not closed
    Pending --> Deleted: 48 h passed, daily cron
    Pending --> Deleted: person cancels by email link, before registration closes
    Confirmed --> Confirmed: one reminder, 1 to 3 days before
    Confirmed --> Deleted: person cancels, before registration closes
    Confirmed --> Deleted: an ADMIN deletes it
    Confirmed --> Deleted: 90 days after the event, daily cron
    Confirmed --> Deleted: event deleted for good
    Deleted --> [*]
```

- A pending row takes no seat and is not counted, listed, exported or reminded (`EventRegistrationRepository` reads `confirmedAt IS NOT NULL`).
- There is no "cancelled" state: cancelling deletes the row and frees the seat at once (D7). Each cancellation is audited without personal data (`event.registration_cancel`).
- Each retention run that deletes rows writes one `event.registration_purge` entry with the count only. An undated event never reaches the 90-day purge, but its unconfirmed rows still go after 48 hours.

Sources: `src/domain/event-registration.ts`, `src/domain/event-registration-retention.ts`, `src/infrastructure/registration/registration-confirm-token.ts`, `registration-cancel-token.ts`, `app/api/cron/scheduled-rebuild/route.ts`. Rules and answers: [Event registration](REFERENCIA.md#event-registration).

### Signing up with the open form

```mermaid
sequenceDiagram
    autonumber
    actor P as Person
    participant Page as /inscripciones/slug
    participant Reg as POST .../registrations
    participant TS as Turnstile
    participant DB as Postgres
    participant Mail as BudgetedMailSender, Gmail
    participant Conf as POST .../registrations/confirm

    P->>Page: open the event page
    Page-->>P: ticket, seats and the form with the widget
    P->>Reg: name, email, institution, token
    Reg->>Reg: rate limit 5 per 10 min, JSON up to 4 KB
    Reg->>TS: verify the token
    TS-->>Reg: ok
    Reg->>Reg: validate fields, check an email can go out
    Reg->>DB: lock the event row, registrationRefusal, store pending
    Reg->>Mail: reserve one unit of the daily budget, send the link
    Mail-->>P: email with confirm link, 48 h, and cancel link, 1 year
    Reg-->>Page: 201, check your email
    P->>Page: open /inscripciones/slug/confirmar?token=...
    Page-->>P: event and the Confirmar mi entrada button, never confirms on GET
    P->>Conf: token
    Conf->>DB: lock the event row, check nonce and 48 h, seats, deadline
    alt seat free and open
        DB-->>Conf: confirmed
        Conf-->>P: Ya tienes tu entrada, with the .ics
    else full or closed
        Conf-->>P: Entradas agotadas or Las inscripciones cerraron, row stays pending
    else expired or not the latest link
        Conf-->>P: Este enlace venció or Este enlace no sirve
    end
```

A refusal before storing answers at once: `429`, `400 captcha`, `400 validation`, `503 email_unavailable`, `503 email_budget`, `409 duplicate | full | closed`. The two email answers can also come **after** the pending row is stored (Gmail refused the message, or a concurrent request took the last unit of the budget): the row stays pending and trying again refreshes it with a new link. Sources: `app/api/public/events/[slug]/registrations/route.ts`, `.../confirm/route.ts`, `app/inscripciones/[slug]/`, `src/application/mail/`.

### Reserving with a UNL account

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant Page as /inscripciones/slug
    participant G as Forum Google sign-in
    participant Act as registerForEvent action
    participant DB as Postgres

    S->>Page: open the event page
    alt not signed in
        Page-->>S: Continuar con Google
        S->>G: /foro/auth/google/start?next=/inscripciones/slug
        G-->>S: forum_sid cookie, back to the event page
    end
    S->>Act: Conseguir entrada, no form data
    Act->>Act: requireForumMember, email domain checked again
    Act->>DB: lock the event row, registrationRefusal, insert confirmed
    Act-->>S: Ya tienes tu entrada, .ics and Ya no puedo ir
```

Sources: `src/interface/forum/event-registration.ts`, `src/interface/forum/forum-google-login.ts`, `src/interface/forum/forum-return-path.ts`.

## Forum flows

### Signing in

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant Start as /foro/auth/google/start
    participant G as Google
    participant CB as /foro/auth/google/callback
    participant DB as Postgres

    S->>Start: Entrar con Google, optional next
    Start->>Start: forum enabled? domain and secret set
    Start-->>S: forum_oauth_state cookie, redirect
    S->>G: consent
    G-->>CB: code and state
    CB->>CB: state cookie matches, next validated again
    CB->>G: exchange the code, verify the ID token
    CB->>CB: email verified, domain and hd equal FORUM_ALLOWED_EMAIL_DOMAIN
    CB->>DB: find or create the member by googleSub
    alt active member
        CB->>DB: new ForumSession, 30 days, previous one revoked
        CB-->>S: forum_sid cookie, redirect to next or /foro
    else suspended
        CB-->>S: /foro?error=suspended, no session
    else refused or failed
        CB-->>S: /foro?error=denied, failed, verification or unavailable
    end
```

A sign-in that began on a registration page fails back to that page in registration words, and a suspension is reported there as the generic `denied`. Sources: `src/interface/forum/forum-google-login.ts`, `forum-return-path.ts`, `forum-login-errors.ts`.

### Posting, reporting and moderation

```mermaid
flowchart TD
    subgraph student["Student, forum_sid"]
        post["Create a thread, reply, edit own post"]
        react["Me sirvió, best answer"]
        rep["Report a thread or a reply"]
    end
    guard{"requireForumMember()<br/>valid cookie, live ForumSession,<br/>member ACTIVE"}
    post --> guard
    react --> guard
    rep --> guard
    guard -->|no| out["Inicia sesión... or suspension notice<br/>typed text is kept"]
    guard -->|yes| rules{"Thread locked? post hidden?<br/>own post? author of the thread?"}
    rules -->|refused| msg["Message under the control"]
    rules -->|edit| saved
    rules -->|new thread or reply| thr{"3 per minute, 30 per hour?"}
    thr -->|over| wait["Names the limit and the minutes left"]
    thr -->|ok| saved["Saved"]
    rules -->|report| one{"Already an open report<br/>by this member on this post?"}
    one -->|yes| already["Ya lo reportaste"]
    one -->|no| queue[("ForumReport OPEN")]
    rules -->|reaction or best answer| saved

    subgraph mod["Editor or Admin, admin_session"]
        q["/admin/foro/reportes"]
        m["/admin/foro/miembros"]
    end
    queue --> q
    q --> acts["Leave or hide, closing the reports shown,<br/>show, lock or unlock, suspend or reactivate"]
    acts -->|"undo: only while it is as the same person left it"| acts
    m --> react2["Reactivar"]
    acts --> audit["Admin guard first, then AuditLog with ids only"]
    react2 --> audit
    acts --> eff["Suspend revokes the member's sessions<br/>Hide clears a best answer"]
    cat["/admin/foro/categorias"] --> audit
    q -.- ed["requireSession: Editor or Admin"]
    cat -.- adm["requireRole ADMIN"]
```

Sources: `src/interface/forum/forum-posting.ts`, `forum-moderation.ts`, `forum-helpful.ts`, `forum-best-answer.ts`, `require-forum-member.ts`, `src/application/forum/posting-throttle.ts`, `src/interface/admin/forum/moderation-actions.ts`, `src/interface/admin/forum/actions.ts`. Journeys F1 to F12: [JOURNEYS.md](JOURNEYS.md#forum).

## Environments and deploy

| Environment | Admin | Landing |
|---|---|---|
| Production | Vercel project, Node 22, `npm ci` / `npm run build`, Neon + Cloudinary; migrations applied with `prisma migrate deploy` against the direct connection string by the `Migrate production database` workflow after CI passes on `main`, **before** merging code that needs them | Cloudflare Pages, production branch `main`, `pnpm build`, output `dist`; the admin's deploy hook and the daily workflow trigger builds |
| Preview deployments | Vercel previews should get **no** production variables (a preview sharing the database would let any branch edit live content; [DEPLOY.md](DEPLOY.md#3-vercel) step 5) | Pages preview branches build from the fallback snapshot with a warning; a separate access-protected project serves preview builds |
| Local | `npm run dev` with your own Postgres (`npm run db:dev`); Google optional (password login otherwise); `npm run seed:demo` for sample data | `pnpm dev`; without `ADMIN_CONTENT_URL` it uses the fallback snapshot |
| CI | Throwaway Postgres in Docker, test-only credentials, no secrets | Build from the fallback snapshot, no secrets |

Setup steps live in [DEPLOY.md](DEPLOY.md) here and in the landing's `docs/DEPLOY.md`. The landing's guide states that its Cloudflare and GitHub steps had not yet been exercised against the real accounts when it was written; treat the first deploy as the test.

## Environment variables and secrets

Names only. Mark every secret as Sensitive in the hosting dashboard; never commit a `.env` file. Full meaning, formats and failure behavior: [Environment variables](REFERENCIA.md#environment-variables) and the landing's `docs/DEPLOY.md`.

| Owner | Variable | Kind |
|---|---|---|
| Admin (Vercel) | `DATABASE_URL` (pooled, runtime) | secret |
| | `ADMIN_SECRET`, `ADMIN_PASSWORD` | secrets (cookie signing; emergency login) |
| | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_URL`, `ADMIN_BOOTSTRAP_EMAILS`, `ALLOWED_EMAIL_DOMAIN`, `BREAK_GLASS_PASSWORD_LOGIN` | admin Google sign-in (secret: `GOOGLE_CLIENT_SECRET`) |
| | `FORUM_ALLOWED_EMAIL_DOMAIN`, `FORUM_SESSION_SECRET`, `FORUM_GOOGLE_CLIENT_ID`, `FORUM_GOOGLE_CLIENT_SECRET` | forum identity (secrets: the session secret and the client secret) |
| | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` | images (secret: the API secret) |
| | `MAIL_GMAIL_USER`, `MAIL_GMAIL_APP_PASSWORD`, `MAIL_FROM_NAME`, `MAIL_DAILY_LIMIT` | registration emails (secret: the app password) |
| | `REGISTRATION_CONFIRM_SECRET` | secret (signs the confirmation and cancellation links) |
| | `CLOUDFLARE_DEPLOY_HOOK_URL` | secret (the token is part of the URL) |
| | `CRON_SECRET`, `PREVIEW_TOKEN_SECRET` | secrets |
| | `TURNSTILE_SECRET_KEY` (secret), `TURNSTILE_SITE_KEY` (public) | open registration form |
| | `PUBLIC_CORS_ORIGINS` | public config |
| | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_TRACES_SAMPLE_RATE`, `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | error tracking (secret: the auth token) |
| Admin (local / CI only) | `TEST_DATABASE_URL`; `MAIL_SMTP_HOST`, `MAIL_SMTP_PORT`, `MAIL_SMTP_SECURE` | disposable test database and the e2e mail sink, never on Vercel |
| Admin (GitHub environment `production-db`) | `MIGRATE_DATABASE_URL` | secret, direct Neon string for the migration workflow |
| Landing (Cloudflare Pages) | `ADMIN_CONTENT_URL`, `NODE_VERSION` | config |
| | `PRODUCTION_BRANCH`, `ALLOW_CONTENT_FALLBACK` | content gate (emergency flag, leave unset) |
| | `PUBLIC_CF_BEACON_TOKEN` | optional analytics |
| | `PREVIEW_BUILD`, `PREVIEW_TOKEN` (secret), `ADMIN_PREVIEW_URL`, `PUBLIC_PAGES_PROJECT` | preview builds, preview project only |
| Landing (GitHub Actions secret) | `CLOUDFLARE_DEPLOY_HOOK_URL` | secret, used by the daily rebuild workflow |

The landing carries no Turnstile key and no CORS setting. Rotating `ADMIN_PASSWORD` does not close sessions; rotating `ADMIN_SECRET` closes all of them.

## CI and quality gates

Both repositories run GitHub Actions on every pull request and on `main`, with no secrets. In the admin, `main` is protected by two GitHub rulesets: `main: checks` (required CI checks, no force push or deletion, no bypass) and `main: review` (pull request with the code owner's approval, squash only; the organization admin may bypass it), see `CONTRIBUTING.md`; the landing requires its `checks` job. Those settings live in GitHub, not in the repository, so this document cannot prove them.

| | Admin (`.github/workflows/ci.yml`) | Landing (`.github/workflows/ci.yml`) |
|---|---|---|
| `checks` | `npm audit --omit=dev --audit-level=high`, `npm run lint`, `npm run typecheck`, `npm run test:coverage` (thresholds in `vitest.config.ts`: lines 77, statements 76, branches 74, functions 71), `npm run build` | `pnpm audit --prod --audit-level high`, `pnpm lint`, `pnpm check` (Astro types), `pnpm format:check`, `pnpm test`, `pnpm build` |
| `integration` | Prisma tests against a disposable Postgres (`npm run test:integration`) | — |
| `e2e` | Playwright (Chromium) against `next start` and a disposable Postgres (`npm run e2e`) | Playwright with axe-core and motion checks against `astro preview` of the fallback build (`pnpm test:e2e`) |
| `lighthouse` | — | Lighthouse CI category budgets (performance ≥ 0.9, accessibility, best practices and SEO ≥ 0.95 on the home pages) |
| Other | Dependabot weekly (minor and patch grouped and auto-merged once required checks pass, majors separate and reviewed); SonarCloud analysis (`.sonarcloud.properties`); `docs.yml` lints `docs/openapi.yaml` and renders the Quarto portal on every PR, publishing it on GitHub Pages from `main` and every Monday | Dependabot weekly, same grouping; SonarCloud analysis (`.sonarcloud.properties`) |

Architecture rules that tests enforce in the admin: layer boundaries (`src/tests/unit/architecture-boundaries.test.ts`), every server action has a role row and a no-session test (`action-policy-coverage.test.ts`), every public route is listed (`route-protection.test.ts`), the public JSON keys are pinned (`public-content.mapper.test.ts`), and every stored-image column is a known media owner (`media-owner-coverage`).

## Known limits

- **Vercel Hobby allows one daily cron**, so scheduled content can appear up to about a day late unless an edit or a manual rebuild happens; on Pro the schedule can go back to every 15 minutes.
- **The preview document has no `sponsors` key** (only the normal content route appends it); the landing treats it as empty.
- **Rate limits are per serverless instance** (best effort); the real protection for the content API is the CDN cache (`s-maxage=5`), which must stay below the deploy-hook debounce.
- **The landing validates `version`, not `schemaVersion`**: the admin must keep emitting both.
