# Civic Issue Reporting & Resolution Portal

A full-stack municipal e-governance platform built with **ASP.NET Core 8 Web API**, **Entity Framework Core (Pomelo MySQL)**, and **Angular 17+ / Bootstrap 5 / Leaflet**.

## Folder Structure
- `CivicPortal.Api/` - ASP.NET Core 8 REST API, EF Core models, MySQL seeder, SLA calculator, photo upload, CSV export
- `civic-portal-ui/` - Angular standalone SPA with role-based dashboards (Citizen, FieldOfficer, Admin), Leaflet maps, and status timelines

## Quick Start

### 1. Backend (`CivicPortal.Api`)
1. Ensure MySQL 8.x is running locally (`localhost:3306`).
2. Update your MySQL password in `CivicPortal.Api/appsettings.json`.
3. Run:
   ```cmd
   cd CivicPortal.Api
   dotnet restore
   dotnet run --urls "http://localhost:5000"
   ```
   *(The app automatically creates `civic_portal_db`, applies schema, and seeds 5 wards, 6 categories, 6 users, and 12 realistic civic issues on startup.)*
4. Open Swagger UI: `http://localhost:5000/swagger`

### 2. Frontend (`civic-portal-ui`)
1. Run:
   ```cmd
   cd civic-portal-ui
   npm install
   ng serve --open
   ```
2. Open `http://localhost:4200`

## Demo Credentials (Pre-Seeded)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@civic.gov` | `Admin@123` |
| **Field Officer (Roads)** | `officer1@civic.gov` | `Officer@123` |
| **Field Officer (Water/Sanitation)** | `officer2@civic.gov` | `Officer@123` |
| **Citizen** | `citizen1@civic.com` | `Citizen@123` |
| **Citizen** | `citizen2@civic.com` | `Citizen@123` |
