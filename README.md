# Nexora — Multi-Tenant Enterprise Management Platform (SaaS)

Nexora is a modular, multi-tenant Enterprise Management & HRMS SaaS platform built with **Java 21 + Spring Boot 4.2.0**, **PostgreSQL 16 + Flyway**, **Kong API Gateway 3.8**, and **React 18 + TypeScript + Vite + Tailwind CSS**.

---

## Architecture & Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Java 21, Spring Boot 4.2.0, Spring Security, Spring Data JPA, AspectJ (`@RequiresModule`), OpenAPI / Swagger (`springdoc-openapi` 2.8.5) |
| **Database & Migrations** | PostgreSQL 16 (H2 in-memory for tests), Flyway (`V1`–`V45`) |
| **Authentication** | JWT (`jjwt` 0.12.6) access tokens + SHA-256 refresh token rotation with reuse detection |
| **API Gateway** | Kong 3.8 (declarative config in `kong/kong.yml`) |
| **Frontend** | React 18, TypeScript, React Router 7, Tailwind CSS 3, Axios, Lucide Icons, Vite 6 |
| **Infrastructure** | Docker & Docker Compose (`postgres`, `backend`, `kong`, `frontend`) |

---

## Core Platform Capabilities

### 1. Multi-Tenancy & Authentication
- Unified authentication for **Super Admin**, **Company Users** (Company Admin, HR, Employees), and **Candidates**.
- Multi-company membership support with company selection and tenant-scoped JWT context (`TenantContext`).
- `SuperAdminBootstrap` for initial platform administrator provisioning.

### 2. Role-Based Access Control (RBAC) & Module Management
- Platform-wide module registry (`HIRING`, `ONBOARDING`, `OFFBOARDING`, `WORKFORCE`, `ASSET_MANAGEMENT`, `TRAINING`).
- Super Admin assigns modules to companies; Company Admins enable/disable modules, manage departments, create custom roles, and assign granular permissions (`hiring.*`, `onboarding.*`, `offboarding.*`, `workforce.*`, `assets.*`, `company.*`).
- Backend enforcement via `@PreAuthorize` and `@RequiresModule` AOP aspect.

### 3. HR Hiring & Recruitment Module (`HIRING`)
- **Job Openings:**
  - Compact horizontal job listing with status filters (`All`, `Published`, `Draft`, `Closed`), search by Job ID / Title / Location, and `+ Create Job Opening`.
  - Dedicated **Job Details** page (`/dashboard/hr/jobs/:jobId`) displaying complete job metadata, skills, qualifications, application statistics by stage, and configured application form fields, plus **Update**, **Publish**, and **Close** actions.
  - Dedicated **Create / Update Job Opening** pages (`/dashboard/hr/jobs/new`, `/dashboard/hr/jobs/:jobId/edit`) with:
    - **Job Information:** Title, location, employment type, department, salary range, vacancies, deadline, experience, education, required skills tags, description, and responsibilities.
    - **Candidate Application Form Builder:** Configurable standard fields (Full Name, Email, Phone, Resume Upload, Education, Work Experience, Technical Skills, Previous Role, Current CTC, Expected CTC, Notice Period, LinkedIn, GitHub, Portfolio) and custom questions (`text`, `textarea`, `email`, `number`, `file`, `select`, `url`, `date`).
    - **Flexible Selection Process Pipeline Builder:** Pre-loaded basic pipeline (`Applied → Screening → Interview → Selected → Offered → Hired`) with support for adding/removing/reordering custom rounds (e.g., Aptitude Test, Coding Round, multiple Technical/HR interviews).
- **Application Tracking System (ATS):**
  - Single-row horizontal scrollable role filter cards with live application counts, stage filter tabs, and search by Candidate ID (`CAN-...`), Name, Email, or Job ID (`JOB-...`).
  - Compact horizontal candidate rows with **View** and **Delete** (with confirmation modal).
  - Dedicated **Candidate Details** page (`/dashboard/hr/applications/:applicationId`) featuring:
    - Linked `CAN-...` and `JOB-...` identifiers, contact & profile details, form responses, cover letter, and HR evaluation notes.
    - **Resume View & Download:** Blurred-backdrop modal PDF preview viewer using authenticated blob streaming alongside original file download.
    - **Flexible Selection Pipeline:** Live pipeline customization, step-by-step advancement, direct stage jumping, and interview scheduling.
- **Interview Management:**
  - Tabbed dashboard (`All`, `Scheduled`, `Rescheduled`, `Completed`, `Cancelled`) with live counts, search, and horizontal rows (`INT-...`, `CAN-...`, `JOB-...`).
  - Supports **Online** (meeting link) and **Offline** (physical location) interview modes, interviewer details, and instructions.
  - Dedicated **Interview Details** page (`/dashboard/hr/interviews/:interviewId`) with **Mark as Completed** (rating & feedback), **Reschedule** (updates existing record), **Cancel**, and **Delete** (with confirmation modal), synchronized with ATS.
- **Offer Letters:**
  - Editable **Offer Letter Template Generator** pre-populated with Company Name, Candidate Name, Job Role, Salary, Start Date, Work Location, and Employment Type, with **Sync Fields to Letter**, **Preview Letter** mode, and expandable sent-letter viewer.
  - Enforces single active offer acceptance per candidate within a company.
- **Candidates & Talent Pools (`/dashboard/hr` → `Candidates`):**
  - Centralized tenant-scoped candidate database independent of job applications; one candidate profile can be associated with multiple job openings without duplicating profiles.
  - **All Candidates Listing:** Search, pagination, sorting, column visibility, advanced filters, bulk recruiter assignment, and CSV export.
  - **Manual Creation & Resume Parsing:** Upload PDF/DOCX resumes to auto-extract contact details, experience, skills, education, and projects for HR review, plus **Projects** and dynamic **Custom Fields** (`key`/`value` pairs) on both add and edit forms.
  - **Bulk Excel/CSV Import:** 5-step import workflow (downloadable `.xlsx`/`.csv` sample templates, upload, automatic/manual column mapping + custom fields, validation & duplicate detection, preview, partial import, downloadable error report, and import history).
  - **Candidate Profile Drawer:** 9 tabs (`Overview`, `Personal`, `Experience`, `Projects`, `Skills`, `Education`, `Resume`, `Applications`, `Activity`), plus notes, tags, recruiter assignment, talent pool membership, multi-job association, and archiving.
  - **Talent Pools & AI Pool Matching:** Create specialized talent pools (e.g., Java Developers, Immediate Joiners), view pool members, and run AI compatibility analysis against any job opening before explicitly creating ATS applications.
- **AI Candidate Matching:**
  - Weighted deterministic + semantic scoring engine across technical skills, relevant experience, education, projects, responsibilities, preferred skills, and notice period (with separate salary compatibility indicator).
  - Supports candidate ranking, detailed evidence-backed breakdown, multi-candidate comparison, analysis version history, and HR shortlisting/override actions with mandatory reason.

### 4. Candidate Portal & Employee Onboarding
- **Candidate Portal (`/dashboard/candidate`):** Profile & resume upload/management, job discovery, dynamic job application form submission, application status tracking, interview details, and offer acceptance/decline.
- **Employee Onboarding (`ONBOARDING`):** Full 10-submodule onboarding lifecycle (`Dashboard`, `New Hires`, `Document Verification`, `Agreements & E-Signatures`, `Onboarding Tasks`, `IT & Asset Allocation`, `Payroll & Bank Setup`, `Orientation & Training`, `Onboarding Settings`, `Onboarding Reports`) automatically triggered upon offer acceptance.

### 5. Workforce Management (`WORKFORCE`)
- **Projects, Tasks & Daily Work Reports:** Project/milestone/task management with multi-assignee tracking, daily work report submission, approval/amendment workflows, and automatic attendance derivation.
- **Attendance & Recurring/One-Time Holiday Management:**
  - Configurable attendance policies (full-day/half-day thresholds, weekly offs, below-threshold policies, timezone).
  - Supports **Every Year** (recurring annually with leap-year handling and duplicate prevention) and **Only This Year** (one-time) holidays, with single-year override/cancellation without affecting future occurrences.
  - Holiday calendars automatically sync with attendance and payroll working-day calculations.
- **Flexible Leave Quota Configuration:**
  - Per-leave-type policy configuration (`PAID`, `SICK`, `CASUAL`, etc.) supporting **Annual**, **Monthly**, and **Custom** allocation periods.
  - Duplicate-free leave credit ledger (`wf_leave_credits`) with proration on mid-period join/exit, carry-forward, max accumulation caps, expiry, and encashment rules.
  - Tracks credited, consumed, pending, and available balances, supports multi-month/cross-year leaves, and restores balances + recalculates attendance on rejection or cancellation.
- **Payroll & Compensation:** Configurable salary structures, formula engine (`SalaryFormulaEngine`), working-days preview, payroll period processing, payslip generation, and adjustments.

### 6. Asset Management (`ASSET_MANAGEMENT`)
- **Inventory & Categories:** Tenant-specific dynamic asset categories, invoice uploads, asset lifecycle tracking (`AVAILABLE`, `RESERVED`, `ALLOCATED`, `UNDER_MAINTENANCE`, `DAMAGED`, `MISSING`, `RETIRED`), and full asset audit history.
- **Employee-Wise Asset Management View:** Expandable employee cards grouped with a single `JOIN FETCH` query (zero N+1 queries), showing employee details, total assets, status breakdown pills (active, returned, damaged, under repair, missing), search, and department/employee/status filters.
- **Separated Damages & Repair/Vendor Workflow:**
  - Damaged assets identified during return or inspection are registered in **Damages** (`am_asset_damages`) with severity, inspection date, evidence photo/document upload, liability assessment, and employee recovery tracking.
  - **Send for Repair** transitions assessed damages to **Maintenance & Repairs** (`am_asset_maintenance`) with vendor name, contact details, repair description, estimated/final cost, expected completion date, repair status progression (`Pending Dispatch → Sent to Vendor → Under Repair → Repaired → Returned`), and vendor document uploads (quotations, invoices, repair reports).
  - Employee recovery amounts remain separate from vendor repair costs and integrate into Offboarding Full & Final Settlement when chargeable and unpaid.

### 7. Employee Off-Boarding & Full & Final Settlement (`OFFBOARDING`)
- **Corporate Resignation & Exit Cases:** Employee self-service resignation submission, reporting manager recommendation, HR review/clarifications/withdrawal, notice period & LWD adjustments, and configurable department clearance checklists.
- **Asset Clearance & Recovery Integration:** Exit asset return tracking, inspection records, recovery approval, direct/payroll recovery payments, and automatic synchronization of approved unpaid asset recoveries into **Full & Final Settlement** (excluding already paid or waived recoveries to prevent duplicate deductions) with per-asset breakdown and audit trail.
- **Dynamic Exit Documents:** Predefined exit document generation (`Exit Clearance Certificate`, `Final Settlement Statement`, `Relieving Letter`, `Experience Letter`) alongside dynamic document upload (`PDF`, `DOC`, `DOCX`, `JPG`, `JPEG`, `PNG`) with custom name, category, description, upload date, replace, download, delete confirmation, access control, and audit logging.

---

## Project Structure

```text
Nexora/
├── src/main/java/com/enterprise/platform/
│   ├── assets/             # Asset inventory, allocations, employee-wise view, damages, repairs & vendor docs
│   ├── audit/              # Audit logging controller, entity, service
│   ├── authentication/     # Login, candidate registration, JWT refresh/logout
│   ├── common/             # BaseEntity, ApiResponse, PageResponse
│   ├── company/            # Companies, memberships, departments, company admin APIs
│   ├── config/             # Security, JWT, OpenAPI, SuperAdminBootstrap
│   ├── exception/          # ApiException, ErrorCode, GlobalExceptionHandler
│   ├── hiring/             # JobOpening, JobApplication, Interview, OfferLetter, CandidateProfile,
│   │                       # candidates/ (centralized candidates, talent pools, import), matching/ (AI matching)
│   ├── modulemanagement/   # Platform modules & @RequiresModule AOP enforcement
│   ├── offboarding/        # Resignations, exit cases, asset clearance/recovery, F&F settlement, dynamic exit docs
│   ├── onboarding/         # Onboarding lifecycle, templates, tasks, docs, agreements, IT, payroll, orientation
│   ├── permission/         # Granular permission entities & repositories
│   ├── role/               # Company-scoped dynamic roles
│   ├── security/           # JwtAuthenticationFilter, JwtTokenProvider, UserPrincipal
│   ├── tenant/             # TenantContext
│   ├── training/           # Orientation & training management
│   ├── user/               # User entity & status/type enums
│   └── workforce/          # Projects, daily work reports, attendance, recurring holidays, flexible leave quotas, payroll
├── src/main/resources/db/migration/
│   └── V1__init_schema.sql ... V45__nexora_erp_enhancements_v3.sql
├── frontend/src/
│   ├── api/                # Axios client & domain API modules (auth, platform, assets, offboarding, workforce)
│   ├── components/         # AppShell, assets/*, offboarding/*, onboarding/*, workforce/*, hiring/*
│   ├── context/            # AuthContext
│   ├── pages/              # Dashboards, Job/Candidate/Interview/Project pages, HolidayManagementPage, LeaveManagementPage
│   ├── types/              # TypeScript interfaces & enums
│   └── utils/              # hrNavigation, jobFormatting
├── kong/kong.yml           # Kong API Gateway declarative routing
├── docker-compose.yml      # PostgreSQL, Backend, Kong, Frontend services
└── pom.xml                 # Maven build & dependencies
```

---

## Running the Platform

### Option 1: Docker Compose (Full Stack)
```bash
cp .env.example .env
docker compose up --build
```
- **Frontend:** `http://localhost:3000`
- **Kong API Gateway:** `http://localhost:8000`
- **Swagger UI (via Kong):** `http://localhost:8000/swagger-ui.html`

### Option 2: Local Development

**Backend (Java 21+ & PostgreSQL):**
```powershell
# Ensure JAVA_HOME points to JDK 21+
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

**Frontend (Node.js 18+):**
```bash
cd frontend
npm install
npm run dev
```

To create a production frontend bundle:
```bash
cd frontend
npm run build
```

---

## Environment Variables

Copy `.env.example` to `.env` and configure secrets (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `CORS_ALLOWED_ORIGINS`) before deploying outside local development.
