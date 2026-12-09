# Nexora — Multi-Tenant Enterprise Management Platform (SaaS)

A production-oriented, modular, multi-tenant Enterprise Management Platform built with **Java 21 + Spring Boot**, **PostgreSQL + Flyway**, **Kong API Gateway**, and **React + TypeScript + Vite + Tailwind CSS**.

## Implemented Phases (1–8)

- **Phase 1 (Foundation)**: Modular Monolith (`com.enterprise.platform`), Flyway migrations (`V1`–`V3`), `ApiResponse<T>`/`PageResponse<T>`, `GlobalExceptionHandler`, `TenantContext`, Docker Compose + Kong API Gateway (`kong/kong.yml`).
- **Phase 2 (Authentication & Security)**: `SuperAdminBootstrap`, Candidate registration, unified login with multi-company selection, JWT access tokens, SHA-256 refresh token rotation with reuse detection, logout revocation, and `/api/v1/auth/me`.
- **Phase 3 (Multi-Tenancy)**: Company CRUD, status management (`ACTIVE`/`INACTIVE`/`SUSPENDED`), Company Admin assignment, strict `TenantContext` enforcement, and cross-tenant isolation integration tests.
- **Phase 4 (RBAC)**: Dynamic company-scoped roles & permissions (`company.roles.manage`, `company.users.create/manage`, `hiring.*`, `onboarding.*`), HR/employee invitations, and department management.
- **Phase 5 (Dashboards)**: Role-aware React SaaS dashboards for **Super Admin**, **Company Admin**, **HR**, and **Candidate** with responsive sidebar layout (`AppShell`) and toast notifications.
- **Phase 6 (Module Management)**: Platform module registry (`HIRING`, `ONBOARDING`, `FINANCE`, `HARDWARE`), Super Admin assignment, Company Admin enable/disable toggles, and `@RequiresModule` AOP access enforcement.
- **Phase 7 (Hiring & Recruitment)**: Job openings CRUD + Publish/Close, global Candidate job discovery & profile/resume management, application pipeline stages, interview scheduling & feedback, and offer letter generation/acceptance.
- **Phase 8 (Employee Onboarding)**: Automated onboarding record + checklist task creation triggered when a candidate accepts an offer letter, with task status tracking under `@RequiresModule("ONBOARDING")`.

## Environment Variables

Copy `.env.example` to `.env` and customize secrets before running in non-local environments.

## Running the Platform

### Option 1: Docker Compose (Full Stack)
```bash
cp .env.example .env
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Kong API Gateway: `http://localhost:8000`
- Swagger UI (via Kong): `http://localhost:8000/swagger-ui.html`

### Option 2: Local Development
**Backend (Java 21+ & PostgreSQL):**
```powershell
$env:JAVA_HOME='C:\Program Files\Java\jdk-23'
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```
