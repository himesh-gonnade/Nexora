# Nexora Onboarding Module — Complete Reference & Step-by-Step Guide

> **For Reference:** This guide explains the refactored Onboarding Module architecture, the 4 main HR sections, the full-page **Employee Onboarding Profile**, and step-by-step workflows for **HR/Admin**, **Candidates / New Employees**, and **Reporting Managers**.

---

## 1. End-to-End Lifecycle Overview

**Core Principle:** *One Employee = One Onboarding Profile = One Centralized Onboarding Checklist.*

```
Offer Sent (HR)
  → Offer Accepted (Candidate)
  → Employee Account Conversion (HR assigns official company email, role, reporting manager & template)
  → Account Activation (Employee sets password via activation link & logs in with official email)
  → Stage 1: Pre-Joining
  → Stage 2: Joining & Setup
  → Stage 3: Post-Joining
  → Onboarding Completed & Active Employee
```

### Key Concepts
- **Automatic Onboarding Statuses:**
  - `Not Started`, `Pending Employee`, `Pending HR`, `Pending Manager`, `In Progress`, `Completed`, `On Hold`
  - Automatically calculated from outstanding mandatory tasks/documents and their assigned owners.
- **Ready to Start vs. Onboarding Completed:**
  - **Ready to Start** means all mandatory **Pre-Joining** requirements and account activation/joining readiness are satisfied so the employee can begin work.
  - **Onboarding Completed** occurs only when all mandatory requirements across all configured stages are completed (optional tasks never block readiness or completion).
- **Parallel & Sequential Tasks:**
  - Independent activities run simultaneously by default (e.g., IT provisioning while HR verifies documents). Sequential prerequisite tasks remain locked until their prerequisite task is completed.

---

## 2. Simplified Navigation (4 HR Sections + Employee Portal)

| Section | Route / Tab | Purpose |
|---|---|---|
| **Dashboard** | `onboarding.dashboard` | 5 KPI cards (**Total New Hires**, **In Progress**, **Pending Employee**, **Pending HR**, **Completed**), searchable/filterable table, **Employees Requiring Attention**, and **Upcoming Joining Dates**. Clicking any employee opens their full-page profile. |
| **Employees / New Hires** | `onboarding.hires` | Two tabs: **Onboarding Employees** (search, department/status filters, progress bars, **View Profile**) and **Awaiting Conversion** (accepted offers ready to initialize onboarding). |
| **Onboarding Settings** | `onboarding.settings` | 5 configuration tabs: **Stages**, **Required Documents**, **Tasks & Responsibilities**, **Custom Fields** (`Text`, `Number`, `Date`, `Dropdown`, `Radio`, `Checkbox`, `File Upload`), and **Templates** (*Full-Time*, *Intern*, *Contract*, *Remote*, etc.). |
| **Reports** | `onboarding.reports` | Completion metrics, delayed onboarding, pending employee/HR actions, department progress, and CSV export. |
| **My Onboarding (Employee)** | `onboarding.my` | Employee self-service portal accessible after logging in with official company email. |

---

## 3. Full-Page Employee Onboarding Profile (`/dashboard/hr/onboarding/employees/:id`)

Clicking any employee in **Dashboard** or **Employees / New Hires** opens their dedicated full-page workspace with breadcrumb navigation (`Onboarding / Employees / {Name}`), **Back to Employees**, header identity, 3 summary cards (**Employee Information**, **Onboarding Progress**, **Reporting Manager**), and 7 sections:

1. **Overview:**
   - **Stage Progression** across the 3 default stages (*Pre-Joining*, *Joining & Setup*, *Post-Joining*).
   - **Next Required Actions** highlighting items needing immediate attention with 1-click Approve/Complete actions.
   - **Recent Activity** feed with **View All** link.
2. **Unified Checklist:**
   - Expandable/collapsible stage groups combining documents and tasks with completion %, owner, due date, status badge, and permission-aware actions.
3. **Documents & Agreements:**
   - Download, upload on behalf, approve, reject (mandatory reason), request re-upload, and **+ Add Required Document** to request extra documents directly from the employee.
   - Separated **Agreements & Policies** section to assign agreements and download signed receipts.
4. **Tasks:**
   - Filterable by Status, Stage, and Assignee, with **+ Add Task**, completion, approval, and deletion controls.
5. **IT & Payroll:**
   - **IT & Assets:** Corporate email, SSO/system access, ID card status, and asset allocation supporting standard items (*Laptop*, *Monitor*, *Access Card*, *Mobile*, *Headset*, *Welcome Kit*, *Hoodie*, *T-Shirt*) as well as **Other / Custom...** items.
   - **Payroll & Bank:** Protected in **read-only view by default**; click **Edit** to unlock fields and **Save** or **Cancel**, and click **Verify** to approve (restricted to authorized `onboarding.payroll.*` permissions).
6. **Manager & Training:**
   - Reporting manager onboarding activities alongside scheduled **Orientation Sessions** and **Training Assignments**.
7. **Activity History:**
   - Vertical audit timeline recording actor, action, details, and timestamps.

---

## 4. Step-by-Step Guide: HR / Admin Workflow

### Step 1: Configure Settings & Templates
1. Open **Onboarding → Onboarding Settings**.
2. Use **Templates** to create workflows for different employee types (*Full-Time*, *Intern*, *Contract*, *Remote*) and select any template from the top **Template** dropdown to customize it.
3. Configure **Stages** (default: *Pre-Joining*, *Joining & Setup*, *Post-Joining*), **Required Documents**, **Tasks & Responsibilities**, and **Custom Fields**.

### Step 2: Convert Accepted Candidate & Initialize Onboarding
1. After a candidate accepts their offer, go to **Onboarding → Employees / New Hires → Awaiting Conversion** (or **Hiring → Employee Conversion**).
2. Assign Official Company Email, Employee ID, Department, Designation, Role, Reporting Manager, and Onboarding Template, then create the employee account.
3. The system sends the **Account Activation Link** to the candidate's personal email and generates their onboarding checklist.

### Step 3: Manage Onboarding from the Full-Page Profile
1. Click any employee to open their full-page **Employee Onboarding Profile**.
2. Review **Overview → Next Required Actions** or **Unified Checklist**.
3. Under **Documents & Agreements**, verify uploaded files, reject with a reason if invalid, or click **+ Add Required Document** if extra documents are needed.
4. Under **IT & Payroll**, provision email/SSO/ID card, allocate laptops or custom welcome kit items (*Hoodie*, *T-Shirt*, etc.), and click **Edit** / **Verify** on Payroll & Bank details.
5. Track **Manager & Training** completion until all mandatory requirements across all stages are complete.

---

## 5. Step-by-Step Guide: Candidate / New Employee Workflow

1. **Accept Offer & Activate Account:** Accept the offer in your candidate account, open the activation link sent to your personal email, set your password, and log in with your **Official Company Email**.
2. **Pre-Joining (Stage 1):** Open **My Onboarding**, fill out personal/address/emergency forms, upload required documents (and any extra documents requested by HR), and sign company agreements. If a document is rejected, read the rejection reason and upload a corrected file.
3. **Joining & Setup / Post-Joining:** Submit bank/payroll details, acknowledge receipt of allocated IT assets & welcome kit items (laptop, hoodie, t-shirt, etc.), and complete assigned tasks, orientation, and training until onboarding reaches **100% Completed**.

---

## 6. Step-by-Step Guide: Reporting Manager Workflow
1. Open **Team & Approvals** (or authorized employee onboarding views) to monitor direct reports.
2. Complete **Manager Onboarding** activities (team introduction, role expectations, initial work assignment) and approve tasks requiring manager sign-off.
