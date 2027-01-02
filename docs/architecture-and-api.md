# Architecture & REST API Reference

## 1. High-Level Architecture

CivicPulse is split cleanly into two independent tiers:

```text
Angular SPA (http://localhost:4200)
   ├── Core: Auth/Role Guards, JWT Interceptor, Typed Services & Models
   ├── Shared: Navbar, IssueCard, SlaBadge, StatusTimeline, MapPicker, PhotoCompare, UpvoteButton
   └── Features: Public Feed/Map & Detail, Auth (/login, /register), Citizen Report & My Issues
                 (with Notification Feed), Officer Queue, Admin Triage/Analytics/Export
            │
            ▼  HTTP/HTTPS + JSON / multipart/form-data + Bearer JWT
ASP.NET Core Web API (http://localhost:5000)
   ├── Middleware: GlobalExceptionMiddleware (consistent JSON error payloads)
   ├── Controllers: Auth, Wards, Categories, Issues, Votes, Comments, Officer, Notifications, AdminAnalytics
   ├── Services: AuthService, IssueWorkflowService, SlaService, DuplicateFinderService,
   │             FileStorageService, NotificationService, CsvExportService
   └── Data: AppDbContext (Pomelo.EntityFrameworkCore.MySql), Transactional Writes, Migrations, DbSeeder
            │
            ▼
MySQL 8.x (civic_portal_db) + wwwroot/uploads/{evidence,resolution}
```

---

## 2. Database Schema & Entities

| Table | Purpose | Key Constraints / Indexes |
| :--- | :--- | :--- |
| `Users` | Citizens, FieldOfficers, Admins | Unique `Email`, optional FK `WardId` |
| `Wards` | Municipal wards & map centers | Unique `WardNumber`, decimal(9,6) coords |
| `IssueCategories` | Categories, departments, base SLA hours | Unique `Name` |
| `CivicIssues` | Core ticket entity with SLA, geo, photos | Unique `TicketCode`, composite index `(WardId, CategoryId, Status)`, `SlaDueAt`, self-FK `ParentIssueId` |
| `IssueStatusHistory` | Immutable audit trail of transitions | FK `IssueId` (Cascade), `ChangedByUserId` |
| `IssueVotes` | One upvote per user per issue | Composite PK `(IssueId, UserId)` |
| `IssueComments` | Public comments & staff internal notes | FK `IssueId` (Cascade) |
| `FeedbackRatings` | Citizen 1–5 star post-resolution ratings | Unique `IssueId` |
| `Notifications` | Per-user alert feed | Composite index `(UserId, IsRead, CreatedAt)` |

---

## 3. SLA Calculation & Evaluation Rules (FR-09, FR-14)

- `SlaDueAt = CreatedAt.AddHours(Category.SlaHours)`
- Evaluation states:
  - **Cancelled:** Status is `Duplicate` or `Rejected`
  - **SLA Met / Breached:** Status is `Resolved` or `Closed` (checked via `ResolvedAt <= SlaDueAt`)
  - **Overdue:** Active issue with `UtcNow > SlaDueAt`
  - **Due Soon (`AtRisk`):** Active issue with remaining time <= `min(6h, 25% of SLA window)`
  - **On Track:** Active issue within healthy SLA window

---

## 4. Workflow State Machine & Transactional Rules

| Current Status | Admin | FieldOfficer (assigned) | Citizen (reporter) |
| :--- | :--- | :--- | :--- |
| `Submitted` | `Triaged`, `Assigned`, `InProgress`, `Duplicate`, `Rejected` | — | — |
| `Triaged` | `Assigned`, `InProgress`, `Duplicate`, `Rejected` | — | — |
| `Assigned` | `InProgress`, `Resolved`, `Duplicate`, `Rejected` | `InProgress`, `Resolved` | — |
| `InProgress` | `Resolved`, `Assigned`, `Rejected` | `Resolved` | — |
| `Resolved` | `Closed`, `Reopened` | — | `Closed` (via feedback rating), `Reopened` (within 7 days w/ reason) |
| `Reopened` | `Assigned`, `InProgress`, `Resolved`, `Rejected` | `InProgress`, `Resolved` | — |
| `Closed` | `Reopened` | — | — |
| `Duplicate` / `Rejected` | `Reopened` | — | — |

Key enforcement rules:
- All status updates + `IssueStatusHistory` entries, ticket creation + initial vote/history, upvote toggling + `UpvoteCount` updates, and feedback submission + auto-close execute inside explicit EF Core database transactions wrapped in `CreateExecutionStrategy()`.
- Transitioning to `Resolved` requires a non-empty closing/resolution note.
- Citizens may reopen a `Resolved` issue **only within 7 days** of `ResolvedAt` with a mandatory reason note.

---

## 5. REST API Endpoints

### Auth (`/api/auth`)
- `POST /register` — Register citizen account (returns JWT + profile)
- `POST /login` — Authenticate with email/password (returns JWT + profile)
- `GET /me` `[Auth]` — Get current user profile
- `GET /officers` `[Admin, FieldOfficer]` — List active field officers with workload counts

### Master Data (`/api/wards`, `/api/categories`)
- `GET /api/wards?includeInactive=false` — List wards with open issue counts
- `POST /api/wards` `[Admin]` — Create ward
- `DELETE /api/wards/{id}` `[Admin]` — Toggle ward active state
- `GET /api/categories?includeInactive=false` — List categories & SLA hours
- `POST /api/categories` `[Admin]` — Create category
- `PUT /api/categories/{id}` `[Admin]` — Update category & SLA hours

### Issues (`/api/issues`)
- `GET /` — Filtered, sorted, paginated public issue feed
- `GET /map` — Lightweight marker list for Leaflet map view (up to 500 pinned issues)
- `GET /duplicates` `[Auth]` — Query-param duplicate finder (same ward/category + Haversine/Jaccard)
- `POST /check-duplicates` `[Auth]` — JSON-body duplicate finder
- `GET /mine` `[Auth]` — Issues reported by authenticated user
- `GET /{id}` — Full issue detail, timeline, comments, feedback, duplicates, allowed next transitions
- `POST /` `[Auth]` — Create issue (`multipart/form-data`, optional `evidencePhoto`)
- `PATCH /{id}/assign` `[Admin]` — Triage priority & assign Field Officer
- `PATCH /{id}/duplicate` `[Admin]` — Mark issue as `Duplicate` referencing `ParentIssueId`
- `PATCH /{id}/status` `[FieldOfficer, Admin]` — Transition status (`multipart/form-data`, optional `resolutionPhoto`)
- `POST /{id}/feedback` `[Citizen]` — Rate 1–5 stars & atomically close resolved issue
- `POST /{id}/reopen` `[Citizen]` — Reopen resolved issue within 7 days with mandatory reason
- `PATCH /{id}/citizen-status` `[Citizen, Admin]` — Alternate citizen close/reopen endpoint

### Engagement
- `POST /api/issues/{id}/vote` (alias `/votes`) `[Auth]` — Transactional upvote toggle
- `GET /api/issues/{id}/comments` — List comments (internal staff notes filtered to staff)
- `POST /api/issues/{id}/comments` `[Auth]` — Post comment (officers/admins badged Official; optional internal note)

### Officer Queue (`/api/officer`)
- `GET /assigned` (alias `/queue`) `[FieldOfficer, Admin]` — SLA-ordered work queue
- `POST /issues/{id}/assign` `[Admin]` — Assign officer (alias of `PATCH /api/issues/{id}/assign`)
- `PATCH /issues/{id}/status` `[FieldOfficer, Admin]` — Status update (alias of `PATCH /api/issues/{id}/status`)
- `POST /issues/{id}/link-duplicate` `[Admin]` — Mark duplicate (alias of `PATCH /api/issues/{id}/duplicate`)

### Notifications (`/api/notifications`)
- `GET /` `[Auth]` — List user notifications
- `GET /unread-count` `[Auth]` — Unread counter
- `PATCH /{id}/read` `[Auth]` — Mark notification read
- `POST /read-all` `[Auth]` — Mark all notifications read

### Admin Analytics & Export
- `GET /api/admin/analytics` `[Admin]` — KPIs, status/category/ward/priority breakdowns, officer metrics, 14-day trend
- `GET /api/admin/export` (alias `/api/admin/analytics/export-csv`) `[Admin]` — Filtered CSV export (`wardId`, `categoryId`, `status`)
