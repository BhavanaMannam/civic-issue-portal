# Civic Issue Reporting & Resolution Portal (CivicPulse)

A full-stack municipal e-governance platform built with **ASP.NET Core Web API (.NET / EF Core + Pomelo MySQL 8.x)** and **Angular 21 Standalone SPA (Bootstrap 5, Bootstrap Icons, Leaflet, Chart.js)**.

Citizens can report neighborhood issues with GPS pins and evidence photos, detect duplicate nearby reports automatically, upvote priorities, and rate resolution quality. Field officers manage SLA-sorted queues with proof-of-resolution photo uploads. Municipal administrators monitor live KPI dashboards, ward/category analytics, officer performance, master data, and CSV exports.

---

## Repository Structure

```text
civic-issue-portal/
├── README.md
├── docs/
│   └── architecture-and-api.md
├── backend/
│   └── CivicPortal.API/        # ASP.NET Core Web API, EF Core (MySQL), Services, Controllers
└── frontend/
    └── civic-portal-ui/        # Angular standalone SPA (Citizen, Officer, Admin portals)
```

---

## Prerequisites

- **.NET SDK 8.0 or 10.0** (this workspace currently targets `net10.0` to match the locally installed .NET 10.0.405 SDK; EF Core, Pomelo MySQL, and JwtBearer remain on the 8.x line)
- **MySQL 8.x** running locally on `localhost:3306`
- **Node.js 20+** and **npm 10+**

---

## Quick Start

### 1. Start the Backend API

1. Update the MySQL connection string credentials in [`backend/CivicPortal.API/appsettings.json`](backend/CivicPortal.API/appsettings.json) if your local MySQL root password differs from `root`:
   ```json
   "ConnectionStrings": {
     "DefaultConnection": "server=localhost;port=3306;database=civic_portal_db;user=root;password=YOUR_PASSWORD;TreatTinyAsBoolean=true;AllowUserVariables=true;"
   }
   ```
2. Restore, build, and run:
   ```powershell
   cd backend/CivicPortal.API
   dotnet restore
   dotnet build
   dotnet run --urls "http://localhost:5000"
   ```
3. On startup, the API automatically:
   - Creates `civic_portal_db` and applies EF Core migrations (`context.Database.MigrateAsync()`)
   - Seeds 5 wards, 6 categories, 6 demo accounts, 12 civic issues, status histories, votes, comments, feedback ratings, and notifications (`DbSeeder.SeedAsync()`)
   - Ensures `wwwroot/uploads/evidence` and `wwwroot/uploads/resolution` exist
   - Exposes the OpenAPI specification at `http://localhost:5000/openapi/v1.json` (Development mode)

### 2. Start the Angular Frontend

```powershell
cd frontend/civic-portal-ui
npm install
npm start
```

Open `http://localhost:4200` in your browser.

> **Windows PowerShell tip:** If execution policies block `npm` or `ng`, run `npm.cmd` and `ng.cmd` instead.

---

## Pre-Seeded Test Accounts

| Role | Email | Password | Department / Ward |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@civic.gov` | `Admin@123` | Municipal Commissioner Office |
| **Field Officer** | `officer1@civic.gov` | `Officer@123` | Roads & Highways |
| **Field Officer** | `officer2@civic.gov` | `Officer@123` | Water Supply Board |
| **Citizen** | `citizen1@civic.com` | `Citizen@123` | W-01 Central Market & Clock Tower |
| **Citizen** | `citizen2@civic.com` | `Citizen@123` | W-02 Greenwood Avenue |
| **Citizen** | `citizen3@civic.com` | `Citizen@123` | W-03 Lakeside Colony |

---

## Key Features

- **Public Transparency Feed:** Paginated card grid and interactive Leaflet spatial map with search, ward/category/status filters, sorting (newest, top voted, SLA urgent, priority), and overdue SLA toggle.
- **Smart Issue Reporting:** GPS map pin picker, browser geolocation lookup, validated image upload (magic-byte + extension + 5 MB size check), SLA deadline preview, and real-time duplicate detection (Haversine distance + Jaccard title similarity).
- **Workflow & SLA State Machine:** Role-gated transitions (`Submitted -> Assigned -> InProgress -> Resolved -> Closed/Reopened/Rejected`), immutable status history audit trail, internal staff-only comments, and resolution before/after comparison slider.
- **Citizen Engagement:** Toggleable community upvotes, notifications bell with unread counter and mark-as-read actions, and 1–5 star post-resolution ratings.
- **Officer Dispatch Queue:** SLA-sorted work queue with overdue row highlighting, inline officer assignment (Admin), status transitions, and resolution proof uploads.
- **Admin Analytics Dashboard:** Live KPI tiles, Chart.js visualizations (14-day trend, status breakdown, category volume vs overdue, ward throughput), officer performance table, RFC-4180 CSV export, and ward/category management.

---

## Documentation

See [`docs/architecture-and-api.md`](docs/architecture-and-api.md) for the full architecture overview, database schema, SLA rules, workflow transition matrix, and REST API reference.
