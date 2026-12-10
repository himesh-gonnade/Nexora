# Nexora — Multi-Tenant Enterprise Management Platform (SaaS)

Nexora is a modular, multi-tenant Enterprise Management & HRMS SaaS platform built with **Java 21 + Spring Boot 4.2.0**, **PostgreSQL 16 + Flyway**, **Kong API Gateway 3.8**, and **React 18 + TypeScript + Vite + Tailwind CSS**.

---

## Architecture & Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Java 21, Spring Boot 4.2.0, Spring Security, Spring Data JPA, AspectJ (`@RequiresModule`), OpenAPI / Swagger (`springdoc-openapi` 2.8.5) |
| **Database & Migrations** | PostgreSQL 16 (H2 in-memory for tests), Flyway (`V1`–`V15`) |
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
- Platform-wide module registry (`HIRING`, `ONBOARDING`, `FINANCE`, `HARDWARE`).
- Super Admin assigns modules to companies; Company Admins enable/disable modules, manage departments, create custom roles, and assign granular permissions (`hiring.*`, `onboarding.*`, `company.*`).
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

---

## Project Structure

```text
Nexora/
├── src/main/java/com/enterprise/platform/
│   ├── audit/              # Audit logging controller, entity, service
│   ├── authentication/     # Login, candidate registration, JWT refresh/logout
│   ├── common/             # BaseEntity, ApiResponse, PageResponse
│   ├── company/            # Companies, memberships, departments, company admin APIs
│   ├── config/             # Security, JWT, OpenAPI, SuperAdminBootstrap
│   ├── exception/          # ApiException, ErrorCode, GlobalExceptionHandler
│   ├── hiring/             # JobOpening, JobApplication, Interview, OfferLetter, CandidateProfile,
│   │                       # candidates/ (centralized candidates, talent pools, import), matching/ (AI matching)
│   ├── modulemanagement/   # Platform modules & @RequiresModule AOP enforcement
│   ├── onboarding/         # Onboarding lifecycle, templates, tasks, docs, agreements, IT, payroll, orientation
│   ├── permission/         # Granular permission entities & repositories
│   ├── role/               # Company-scoped dynamic roles
│   ├── security/           # JwtAuthenticationFilter, JwtTokenProvider, UserPrincipal
│   ├── tenant/             # TenantContext
│   └── user/               # User entity & status/type enums
├── src/main/resources/db/migration/
│   ├── V1__init_schema.sql
│   ├── V2__seed_core_data.sql
│   ├── V3__hiring_and_onboarding_schema.sql
│   ├── V4__candidate_resume_and_ats_enhancements.sql
│   ├── V5__job_application_dynamic_form.sql
│   ├── V6__job_opening_details_fields.sql
│   ├── V7__interview_mode_location_instructions.sql
│   ├── V8__flexible_selection_pipeline.sql
│   ├── V9__pipeline_enforcement_and_offer_workflow.sql
│   ├── V10__candidate_profile_advanced_fields.sql
│   ├── V11__onboarding_module_full_schema.sql
│   ├── V12__grant_hr_manager_onboarding_perms.sql
│   ├── V13__ai_candidate_matching_schema.sql
│   ├── V14__candidates_submodule_schema.sql
│   └── V15__candidate_projects_table.sql
├── frontend/src/
│   ├── api/                # Axios client & platform/auth API modules
│   ├── components/         # AppShell, JobOpeningsList, HiringAtsPanel, InterviewsPanel,
│   │                       # OfferLettersPanel, CandidatesSubmodulePanel, AiCandidateMatchingPanel,
│   │                       # onboarding/*, JobFormBuilder, PipelineBuilder, ConfirmDeleteModal
│   ├── context/            # AuthContext
│   ├── pages/              # SuperAdminDashboard, CompanyAdminDashboard, HrDashboard,
│   │                       # CandidateDashboard, JobDetailsPage, CreateJobOpeningPage,
│   │                       # CandidateDetailsPage, InterviewDetailsPage, Login/Register pages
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
