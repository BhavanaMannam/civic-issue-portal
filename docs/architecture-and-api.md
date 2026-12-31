# Architecture & REST API Reference

## 1. High-Level Architecture

CivicPulse is split cleanly into two independent tiers:

```text
Angular SPA (http://localhost:4200)
   ├── Core: Auth/Role Guards, JWT Interceptor, Typed Services & Models
   ├── Shared: Navbar, IssueCard, SlaBadge, StatusTimeline, MapPicker, PhotoCompare, UpvoteButton
   └── Features: Public Feed/Detail, Auth, Citizen Report/My Issues, Officer Queue, Admin Analytics
            │
            ▼  HTTPS/HTTP + JSON / multipart/form-data + Bearer JWT
ASP.NET Core Web API (http://localhost:5000)
   ├── Middleware: GlobalExceptionMiddleware (consistent JSON error payloads)
   ├── Controllers: Auth, Wards, Categories, Issues, Votes, Comments, Officer, Notifications, AdminAnalytics
   ├── Services: AuthService, IssueWorkflowService, SlaService, DuplicateFinderService,
   │             FileStorageService, NotificationService, CsvExportService
   └── Data: AppDbContext (Pomelo.EntityFrameworkCore.MySql), Migrations, DbSeeder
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

## 3. SLA Calculation & Evaluation Rules

`SlaService` computes `SlaDueAt` from `IssueCategory.SlaHours` scaled by priority:

| Priority | Multiplier | Minimum |
| :--- | :--- | :--- |
| `Critical` | `0.5x` | 6 hours |
| `High` | `0.75x` | 8 hours |
| `Medium` | `1.0x` | 4 hours |
| `Low` | `1.25x` | 4 hours |

Evaluation states:
- **Cancelled:** Issue status is `Rejected`
- **Met / Breached:** Issue is `Resolved` or `Closed` (compared against `ResolvedAt <= SlaDueAt`)
- **Overdue:** Active issue with `SlaDueAt < UtcNow`
- **AtRisk:** Active issue with remaining time <= `min(4h, 25% of SLA window)`
- **OnTrack:** Active issue within healthy SLA window

---

## 4. Workflow State Transitions

| Current Status | Admin | FieldOfficer (assigned) | Citizen (reporter) |
| :--- | :--- | :--- | :--- |
| `Submitted` | `Assigned`, `InProgress`, `Rejected` | — | — |
| `Assigned` | `InProgress`, `Resolved`, `Rejected` | `InProgress`, `Resolved` | — |
| `InProgress` | `Resolved`, `Assigned`, `Rejected` | `Resolved` | — |
| `Resolved` | `Closed`, `Reopened` | — | `Closed`, `Reopened` |
| `Reopened` | `Assigned`, `InProgress`, `Resolved`, `Rejected` | `InProgress`, `Resolved` | — |
| `Closed` | `Reopened` | — | `Reopened` |
| `Rejected` | `Reopened` | — | — |

---

## 5. REST API Endpoints

### Auth (`/api/auth`)
- `POST /register` — Register a new citizen account (returns JWT + profile)
- `POST /login` — Authenticate with email/password (returns JWT + profile)
- `GET /me` `[Auth]` — Get current user profile
- `GET /officers` `[Admin, FieldOfficer]` — List active field officers with workload counts

### Master Data (`/api/wards`, `/api/categories`)
- `GET /api/wards?includeInactive=false` — List wards with open issue counts
- `POST /api/wards` `[Admin]` — Create a ward
- `DELETE /api/wards/{id}` `[Admin]` — Toggle ward active state
- `GET /api/categories?includeInactive=false` — List categories with SLA hours and open counts
- `POST /api/categories` `[Admin]` — Create category
- `PUT /api/categories/{id}` `[Admin]` — Update category

### Issues (`/api/issues`)
- `GET /` — Filtered, sorted, paginated public issue feed
- `GET /mine` `[Auth]` — Issues reported by the authenticated user
- `GET /{id}` — Full detail view including status history, comments, feedback, linked duplicates, and allowed transitions
- `POST /check-duplicates` `[Auth]` — Check nearby similar issues (Haversine + Jaccard)
- `POST /` `[Auth]` — Create issue (`multipart/form-data`, optional `evidencePhoto`)
- `PATCH /{id}/citizen-status` `[Citizen, Admin]` — Reporter closes or reopens a resolved issue
- `POST /{id}/feedback` `[Auth]` — Reporter submits 1–5 star rating after resolution

### Engagement
- `POST /api/issues/{issueId}/votes` `[Auth]` — Toggle upvote
- `GET /api/issues/{issueId}/comments` — List comments (internal notes filtered to staff)
- `POST /api/issues/{issueId}/comments` `[Auth]` — Post comment (`isInternalNote` respected for staff)

### Officer & Admin Workflow (`/api/officer`)
- `GET /queue` `[FieldOfficer, Admin]` — SLA-sorted dispatch queue
- `POST /issues/{issueId}/assign` `[Admin]` — Assign field officer and optionally update priority
- `PATCH /issues/{issueId}/status` `[FieldOfficer, Admin]` — Transition status (`multipart/form-data`, optional `resolutionPhoto`)
- `POST /issues/{issueId}/link-duplicate` `[Admin]` — Mark issue as duplicate of a parent ticket

### Notifications (`/api/notifications`)
- `GET /` `[Auth]` — Fetch recent notifications
- `GET /unread-count` `[Auth]` — Unread counter
- `PATCH /{id}/read` `[Auth]` — Mark single notification read
- `POST /read-all` `[Auth]` — Mark all notifications read

### Admin Analytics (`/api/admin/analytics`)
- `GET /` `[Admin]` — City-wide KPIs, status/category/ward/priority breakdowns, officer metrics, 14-day trend
- `GET /export-csv` `[Admin]` — Download UTF-8 BOM CSV export using `CsvHelper`

---

## 6. Security & Reliability Notes

- Passwords hashed using `BCrypt.Net-Next`
- JWT Bearer authentication validated with issuer, audience, signing key, and lifetime checks
- Image uploads validated by extension, file size (5 MB), and binary magic bytes (JPG/PNG/WEBP)
- Global exception middleware returns structured JSON `{ status, error, traceId, timestamp }` without leaking stack traces
- Note on MySQL server version: `Program.cs` uses an explicit `MySqlServerVersion(new Version(8, 0, 36))` so startup, compilation, and design-time EF Core tooling operate cleanly without requiring a live connection during build.
