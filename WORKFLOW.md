# LIMS — Complete System Workflow Guide

> **L**(aboratory) **I**(nformation) **M**(anagement) **S**(ystem)
>
> A full-stack application for managing laboratory operations: patient registration, billing, sample collection, result entry, verification, and reporting.

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Authentication & Authorization](#2-authentication--authorization)
3. [Patient Management](#3-patient-management)
4. [Billing & Test Ordering](#4-billing--test-ordering)
5. [Sample Collection & Stickers](#5-sample-collection--stickers)
6. [Result Entry](#6-result-entry)
7. [Result Verification & Workflow](#7-result-verification--workflow)
8. [Reporting & Dispatch](#8-reporting--dispatch)
9. [Settings & Configuration](#9-settings--configuration)
10. [Retest & Correction Workflow](#10-retest--correction-workflow)
11. [Data Flow Diagrams](#11-data-flow-diagrams)
12. [API Reference](#12-api-reference)

---

## 1. System Overview

### Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | NestJS (Node.js) |
| **Frontend** | React + Vite + MUI |
| **Database** | PostgreSQL via Prisma ORM |
| **Auth** | JWT (JSON Web Tokens) + CSRF |
| **API Docs** | Swagger / OpenAPI at `/api` |
| **Barcodes** | bwip-js (CODE128) |
| **Templates** | Visual template builder with mm-precision canvas |

### Modules

| Module | Purpose | Key Entities |
|--------|---------|-------------|
| **Auth & RBAC** | User auth, roles, permissions | `User`, `Role`, `Permission` |
| **Patients** | Patient demographics | `Patient`, `Doctor` |
| **Test Catalog** | Lab tests & parameters | `LaboratoryTest`, `TestParameter` |
| **Billing** | Invoicing & payments | `Bill`, `BillItem`, `Payment` |
| **Specimens** | Sample chain-of-custody | `Specimen` |
| **Results** | Test result workflow | `TestResult`, `TestParameterResult` |
| **Microbiology** | Culture/AST | `CultureFinding`, `AstResult` |
| **Settings** | Branding & templates | `SiteSetting`, `ReportTemplate` |
| **Audit** | Activity trail | `AuditLog`, `ResultStatusHistory` |

---

## 2. Authentication & Authorization

### 2.1 Login Flow

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant API
    participant DB

    User->>Browser: Enter username + password
    Browser->>API: POST /auth/login
    API->>DB: Validate credentials
    DB-->>API: User + roles + permissions
    API-->>Browser: JWT token + user profile
    Browser->>Browser: Store JWT in HTTP-only cookie
    Browser->>API: GET /auth/me (auto on page load)
    API-->>Browser: Current user with permissions
```

**Key points:**
- Login returns a JWT token stored in an HTTP-only cookie
- CSRF token is provided on login for state-changing requests
- `/auth/me` is called automatically on app load to restore session
- Session refresh: `POST /auth/refresh`

### 2.2 Role-Based Access Control (RBAC)

The system uses a hierarchical permission model:

```
User → Roles (many-to-many) → Permissions (many-to-many)
```

The **Superadmin** role is the superior system role and holds **every**
permission. It is allocated to the `admin` user by default (see
`backend/prisma/seed.ts`). To add it to an existing installation without
re-running the full seed, run `npm run seed:superadmin` in `backend/` — a
non-destructive script that only creates the role, grants all permissions,
and assigns it to the admin user.

**Core permissions:**

| Permission | Description |
|-----------|-------------|
| `results:entry` | Enter test results |
| `results:verify` | Verify entered results (step 2) |
| `results:authorize` | Authorize verified results (step 3) |
| `results:dispatch` | Dispatch authorized results (step 4) |
| `results:edit_locked` | Edit locked (verified/authorized/dispatched) reports directly (controller override) |
| `results:cancel` | Cancel test items |
| `tests:read` | View test catalog |
| `tests:create` | Create tests/parameters |
| `tests:update` | Edit tests/parameters |
| `tests:delete` | Delete tests/parameters |
| `reports:read` | View reports |
| `settings:read` | View settings |
| `settings:update` | Modify settings |
| `users:read` | View users |
| `users:create` | Create users |
| `users:update` | Edit users |
| `roles:read` | View roles |
| `roles:create` | Create roles |
| `roles:update` | Edit roles |
| `roles:delete` | Delete roles |
| `roles:assign_permissions` | Assign permissions to roles |
| `users:assign_roles` | Assign roles to users |

---

## 3. Patient Management

### 3.1 Registration Flow

```mermaid
flowchart TD
    A[Patient Arrives] --> B{Existing Patient?}
    B -- No --> C[Fill Registration Form]
    B -- Yes --> D[Search by Name / Mobile / ID]
    C --> E[Generate Patient ID]
    E --> F[Save to Database]
    D --> G[Select Patient Record]
    F --> H[Ready for Billing]
    G --> H
```

**API endpoints:**
- `POST /patients` — Register new patient
- `GET /patients?search=` — Search patients
- `GET /patients/:id` — Get patient details
- `PATCH /patients/:id` — Update patient

**Patient ID format:** `{YY}{prefix}{sequential}` (e.g., `2409HN00001`)

**Registration fields:**
- Title, First Name, Middle Name, Last Name
- Age + Age Unit (YRS/MON/DAY) or DOB (auto-converts)
- Sex, Blood Group
- Mobile, Email
- Address
- Referring Doctor
- Agent, Source

---

## 4. Billing & Test Ordering

### 4.1 Billing Flow

```mermaid
flowchart TD
    A[Select Patient] --> B[Search Tests / Packages]
    B --> C[Add Tests to Order]
    C --> D[Calculate Total]
    D --> E[Apply Discount]
    E --> F[Record Payment]
    F --> G[Generate Bill No]
    G --> H[Print Invoice]
    H --> I[Items Status: Pending]
    I --> J[Ready for Sample Collection]
```

**API endpoints:**
- `POST /bills` — Create invoice
- `GET /bills?page=&limit=&includeItems=true` — List bills
- `GET /bills/:id` — Get bill detail (with items, patient, parameters)
- `PATCH /bills/:id/status` — Update bill status
- `GET /bills/cancelled` — List cancelled items

**Bill structure:**
```
Bill (Bill-100005)
├── Patient: Deepak Gurung
├── SubTotal: 1200.00
├── Discount: 100.00
├── Total: 1100.00
├── Payment: Cash (1100.00)
└── Items:
    ├── Lipid Profile (600.00) — status: collected
    └── Urine Routine (500.00) — status: collected
```

**Payment modes:** Cash, Card, QR, Bank Transfer, Cheque, Online

**Balance calculation:**
```
Balance = Bill.totalAmount - SUM(Payments.amount)
Bill status is computed: UNPAID | PARTIAL | PAID
```

### 4.2 Test Packages

Tests can be grouped into packages:
- `POST /test-packages` — Create package
- `GET /test-packages` — List packages
- `PATCH /test-packages/:id` — Update package
- Package items are individual tests grouped together

---

## 5. Sample Collection & Stickers

### 5.1 Collection Flow

```mermaid
flowchart TD
    A[Bill Created: Pending] --> B[Sample Collection Page]
    B --> C[Select Patient / Item]
    C --> D[Click 'Collect']
    D --> E[Auto-create Specimen]
    E --> F[Generate Lab No]
    F --> G[Item Status: Collected]
    G --> H[Print Sticker with Barcode]
    H --> I[Print Report Label]
```

**API endpoints:**
- `POST /bills/collect/:itemId` — Mark item as collected
- `POST /bills/undo-collect/:itemId` — Revert collection
- `GET /bills?includeItems=true` — Load all bills for the collection page

**What happens on collection:**
1. `Specimen` record is auto-created with a unique barcode
2. `Lab No` is assigned from the counter sequence
3. `TestResult` record is created with status `pending`
4. `BillItem.status` changes to `collected`

### 5.2 Sticker Printing

Each collected item can print a sticker (70×40mm) containing:
- **Patient Name** — bold, large
- **Test Name** — right-aligned
- **Patient ID** — monospace
- **Age/Sex**
- **Barcode** — CODE128 encoding the Lab No
- **Lab No** — human-readable below barcode
- **Sample ID** — UUID fragment

The sticker can be printed via `StickerPreview` component which uses:
```css
@page { size: 70mm 40mm; margin: 0; }
```

### 5.3 Undo Collection

When a collection is undone:
1. BillItem status reverts to `pending`
2. The specimen and test result are cascade-deleted
3. The item becomes available for re-collection

---

## 6. Result Entry

### 6.1 Entry Flow

```mermaid
flowchart TD
    A[Laboratory Result Entry Page] --> B[Select Patient from Left Panel]
    B --> C[Select Test Item Tab]
    C --> D[Enter Parameter Values]
    D --> E[Click Save / Save & Next]
    E --> F{Build Results Table}
    F --> G[Upsert Test Result]
    G --> H[Status: result_entered]
    H --> I[Ready for Verification]
```

**API endpoint:**
- `POST /results/:itemId` — Upsert test result (normalized schema)

**Parameter input types:**
| Type | Input Control |
|------|---------------|
| `number` / `numeric` | Numeric text field |
| `text` | Text input |
| `select` | Dropdown from configured options |
| `textarea` | Multi-line text |
| `heading` | Section label (no input) |

**Features:**
- **Keyboard navigation:** Enter key moves to next parameter
- **Auto-flagging:** Values outside reference range get color-coded flags:
  - 🔴 CRITICAL HIGH / CRITICAL LOW
  - ↑ HIGH / ↓ LOW
  - ✓ NORMAL
- **Gender filtering:** Parameters marked for a specific gender are filtered out for opposite-sex patients
- **Live preview:** Report preview updates in real-time as values change
- **Status history:** Timeline of status changes accessible via History button

### 6.2 Results Table Build

The results table for the report is built as a tab-separated string:

```
Glucose Fasting	95	70-110	mg/dL	Default		← tab-separated values
HbA1c	5.4	<5.7	%	Default		
```

Each row = `{name}\t{value}\t{range}\t{unit}\t{method}\t{remark}`

---

## 7. Result Verification & Workflow

### 7.1 State Machine

This is the **core workflow** of the LIMS. All results flow through a strict state machine:

```mermaid
stateDiagram-v2
    [*] --> pending: Specimen Collected
    
    pending --> completed: Technician Enters Values
    
    completed --> completed: Re-save / Edit
    completed --> verified: Senior Tech Reviews
    
    verified --> verified: Re-verify
    verified --> authorized: Pathologist Approves
    
    authorized --> authorized: Re-authorize
    authorized --> dispatched: Ready for Patient
    
    dispatched --> dispatched: Re-dispatch
    dispatched --> completed: Reopen for Correction
```

**State machine rules (enforced by `WorkflowStateMachine` class):**

| From → To | Permission Required | User Field | Timestamp Field |
|-----------|-------------------|------------|-----------------|
| `pending` → `completed` | `results:entry` | `performedBy` | — |
| `completed` → `completed` | `results:entry` | `performedBy` | — |
| `completed` → `verified` | `results:verify` | `verifiedBy` | `verifiedAt` |
| `verified` → `verified` | `results:verify` | `verifiedBy` | — (preserves existing) |
| `verified` → `authorized` | `results:authorize` | `authorizedBy` | `authorizedAt` |
| `authorized` → `authorized` | `results:authorize` | `authorizedBy` | — (preserves existing) |
| `authorized` → `dispatched` | `results:dispatch` | `dispatchedBy` | `dispatchedAt` |
| `dispatched` → `dispatched` | `results:dispatch` | `dispatchedBy` | — (preserves existing) |
| `dispatched` → `completed` | `results:entry` | `performedBy` | — |

**Invalid transitions (blocked by API):**
- `pending` → `verified` (skip entry ❌)
- `pending` → `dispatched` (skip all ❌)
- `completed` → `authorized` (skip verify ❌)
- `verified` → `dispatched` (skip authorize ❌)
- `authorized` → `verified` (backward ❌)
- `verified` → `pending` (backward ❌)

### 7.2 Verification Page

The `ResultVerificationPage` provides batch operations:

```
┌─────────────────────────────────────────┐
│  [Preview] [Edit] [Verify] [Authorize]  │
│  [Dispatch] [Cancel] [PDF] [Email]      │
├─────────────────────────────────────────┤
│  Patient Table          Test Specs Table │
│  ┌──────────┐          ┌──────────────┐│
│  │ # ID Name │          │ ☐ Test Name  ││
│  │ 1 HN-001  │          │   Status     ││
│  │   Ram     │          │   Lab No     ││
│  │ 2 HN-002  │          │ ☐ Test 2     ││
│  └──────────┘          └──────────────┘│
└─────────────────────────────────────────┘
```

**Features:**
- Multi-select tests for batch status transitions
- Status filters (All, Pending, Findings Entered, Verified, Authorized, Dispatched)
- Date range filtering (Nepali date picker)
- Department filters
- Preview dialog with full report render

### 7.3 Status History

Every status transition is recorded in `result_status_history`:

| Field | Description |
|-------|-------------|
| `fromStatus` | Previous status (null for initial) |
| `toStatus` | New status after transition |
| `changedBy` | User who performed the action |
| `createdAt` | Timestamp of the change |
| `reason` | Optional reason (for cancellations) |

The history is displayed in the Result Entry and Verification pages as a timeline:

```
○ Admin — Start → Entered
  Aug 15, 2024, 10:30 AM
  ○ Admin — Entered → Verified
  Aug 15, 2024, 11:00 AM
  ○ Dr. Pathologist — Verified → Authorized
  Aug 15, 2024, 2:00 PM
```

---

## 8. Reporting & Dispatch

### 8.1 Report Generation

```mermaid
flowchart TD
    A[Authorized Result] --> B[Open Print Preview]
    B --> C{Load Template}
    C -- Doctor-specific --> D[Use Doctor's Template]
    C -- Department-specific --> E[Use Department Template]
    C -- Default --> F[Use Lab-wide Default]
    D --> G[Build Report Data]
    E --> G
    F --> G
    G --> H[Render Report Canvas]
    H --> I[Choose Print Option]
    I --> J[Print with Header - A4]
    I --> K[Print without Header - A4]
    I --> L[Print Half Page - A5]
```

**Template resolution order:**
1. Doctor-specific template (if patient has referring doctor with a template)
2. Department-specific template
3. Lab-wide default template
4. Hardcoded `DEFAULT_REPORT_TEMPLATE` (fallback)

**Report data fields:**

| Field | Source |
|-------|--------|
| `orgName` | Site settings |
| `orgAddress` | Site settings |
| `orgPhone` | Site settings |
| `orgEmail` | Site settings |
| `labLetterhead` | Branding upload |
| `patientName` | Patient record |
| `ageSex` | Patient age/unit/sex |
| `labNo` | Bill lab number |
| `billNo` | Bill number |
| `resultsTable` | Tab-separated parameter results |
| `cultureAst` | Culture/AST findings |
| `signature1-5` | Department signatures |
| `footer` | Standard disclaimer |

### 8.2 Print Options

| Option | Paper Size | Header | Use Case |
|--------|-----------|--------|----------|
| **Print with Header (A4)** | 210×297mm | Letterhead + org info | Standard reports |
| **Print w/o Header (A4)** | 210×297mm | Hidden | Compact reports |
| **Print Half Page (A5)** | 148×210mm | Letterhead + org info | Quick/small reports |

### 8.3 Dispatch

When a result is **dispatched**, it's marked as finalized:
- `dispatchedBy` and `dispatchedAt` are recorded
- The report is ready for delivery to patient
- Dispatched results can be **reopened** (→ `completed`) for corrections if needed

---

## 9. Settings & Configuration

### 9.1 Settings Page Tabs

| Tab | Features |
|-----|----------|
| **Test Catalog** | Manage tests, parameters, packages; add/remove parameters inline |
| **Departments** | Create/edit departments with sort order |
| **Doctors** | Manage referring doctors with report template assignment |
| **Staff** | Create/edit system users |
| **Roles & Permissions** | Define roles and assign granular permissions |
| **Branding** | Upload logo, letterhead, login images |
| **Templates** | Visual template builder for reports, bills, stickers |
| **Signatures** | Configure department signatories for reports |
| **Metadata** | Manage units, methods, sources, organisms, antibiotics |
| **Audit Logs** | View system activity trail |

### 9.2 Template Builder

The visual template builder provides a drag-and-drop canvas:

```
┌─────────────┬──────────────────────────┐
│  Sidebar    │  Canvas (mm-precision)   │
│  ─────────  │                          │
│  Elements   │  ┌──────────────────┐   │
│  ☑ Text     │  │ Hospital Name    │   │
│  ☑ Barcode  │  │ Address          │   │
│  ☑ Line     │  │                  │   │
│  ☑ Image    │  │ PATIENT INFO     │   │
│  ☑ Table    │  │ Name: {patient}  │   │
│  ─────────  │  │ Age/Sex: {age}   │   │
│  Properties │  │ {Barcode}        │   │
│  [Font]     │  │                  │   │
│  [Size]     │  │ RESULTS TABLE    │   │
│  [Color]    │  │ ┌─────┬─────┐   │   │
│  [Position] │  │ │Test │Result│   │   │
│  ─────────  │  │ ├─────┼─────┤   │   │
│  Dynamic    │  │ │     │     │   │   │
│  Fields ▼   │  │ └─────┴─────┘   │   │
└─────────────┴──────────────────────────┘
```

**Template types:**
- **Report** (A4: 210×297mm) — Full lab reports with sections
- **Bill** (A4) — Invoices
- **Sticker** (70×40mm) — Sample labels with barcodes

**Dynamic fields available per type:**

| Report | Sticker | Bill |
|--------|---------|------|
| `orgName`, `orgAddress` | `patientName` | `orgName`, `patientName` |
| `patientName`, `ageSex` | `patientId`, `ageSex` | `billNo`, `labNo` |
| `labNo`, `reportNo` | `labNo`, `sampleId` | `itemsTable`, `subTotal` |
| `resultsTable` | `testName` | `discount`, `netAmount` |
| `signature1-5`, etc. | `collectionDate` | `paymentMode`, `balance` |

### 9.3 Branding

Upload management:
- **Lab Logo** — displayed on reports
- **Letterhead** — full-width header image on reports
- **Login Images** — carousel images on login page

---

## 10. Retest & Correction Workflow

### 10.1 Retest Flow

```mermaid
flowchart TD
    A[Original Result: completed/verified/authorized/dispatched] --> B[Need to Retest?]
    B --> C[Create Retest Result]
    C --> D[Original preserved as parent]
    C --> E[New result starts at 'entered']
    E --> F[New result flows through standard workflow]
    F --> G[Both results coexist for audit]
```

**API endpoint:**
- `POST /results/:itemId/retest` — Create a retest on the same specimen

**Key behaviors:**
- Original `TestResult` is preserved (audit trail)
- New `TestResult` starts at `completed` status
- Retest must flow through the standard workflow (verify → authorize → dispatch)
- `isRetest` flag is set to `true` on the new result
- `parentResultId` links back to the original

### 10.2 Reopen (Correction)

Once a result is **verified, authorized, or dispatched**, direct editing (the Save
button) is disabled — the report must be reopened first:
- `POST /results/:itemId/reopen` — Reopens for editing
- Result goes back to `completed` status
- Must flow through verify → authorize → dispatch again

Permission gates:
- **Verified / Authorized** → supervisor override, requires `results:reopen`
- **Dispatched** → `results:entry` or `results:reopen`

**Controller override (`results:edit_locked`):** a role holding this permission
(e.g. a lab controller) can edit a locked report **directly** — the Save button is
re-enabled for verified/authorized/dispatched reports and the report is saved in
place at the same status (verification/authorization/dispatch stamps are kept).
It also unlocks the Reopen button. The override never grants a forward workflow
transition or a fresh verify/authorize/dispatch — those still require the
corresponding stage permission (`results:verify` / `results:authorize` /
`results:dispatch`), and `results:entry` is still required to open the editor.

---

## 11. Data Flow Diagrams

### 11.1 Complete End-to-End Flow

```mermaid
flowchart LR
    subgraph "Entry"
        A[Register Patient] --> B[Select Tests]
        B --> C[Record Payment]
        C --> D[Print Invoice]
    end
    
    subgraph "Collection"
        D --> E[Collect Sample]
        E --> F[Print Sticker]
    end
    
    subgraph "Results"
        F --> G[Enter Results]
        G --> H[Verify Results]
        H --> I[Authorize Results]
    end
    
    subgraph "Delivery"
        I --> J[Dispatch Report]
        J --> K[Print / Email / SMS]
    end
```

### 11.2 Database Entity Relationships

```
Patient ──→ Bill ──→ BillItem ──→ Specimen ──→ TestResult ──→ TestParameterResult
                │          │                                          │
                │          └── LaboratoryTest ──── TestParameter ──────┘
                │          
                └── Payment

TestResult ──→ CultureFinding ──→ AstResult
                                           
TestResult ──→ ResultStatusHistory
```

### 11.3 Frontend Routing

| Route | Page Component | Permission |
|-------|---------------|------------|
| `/login` | `LoginPage` | Public |
| `/dashboard` | `DashboardPage` | Authenticated |
| `/registration` | `PatientRegistrationPage` | — |
| `/billing` | `PatientBillingPage` | — |
| `/patients` | `PatientListPage` | — |
| `/collection` | `SampleCollectionPage` | — |
| `/results` | `ResultVerificationPage` | `results:entry` |
| `/settings` | `SettingsPage` | `settings:read` |
| `/cancelled` | `CancelledItemsPage` | — |

---

## 12. API Reference

### 12.1 Complete Endpoint Map

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/auth/login` | Authenticate user |
| `POST` | `/auth/logout` | End session |
| `GET` | `/auth/me` | Current user profile |
| `POST` | `/auth/change-password` | Change password |
| `GET` | `/patients` | List/search patients |
| `GET` | `/patients/:id` | Get patient |
| `POST` | `/patients` | Create patient |
| `PATCH` | `/patients/:id` | Update patient |
| `GET` | `/tests` | List tests (with parameters) |
| `GET` | `/tests/active` | List active tests |
| `POST` | `/tests` | Create test |
| `PATCH` | `/tests/:id` | Update test |
| `GET` | `/tests/:id/parameters` | Get test parameters |
| `POST` | `/tests/:id/parameters` | Add parameter |
| `PATCH` | `/tests/parameters/:paramId` | Update parameter |
| `DELETE` | `/tests/parameters/:paramId` | Delete parameter |
| `GET` | `/test-packages` | List packages |
| `POST` | `/test-packages` | Create package |
| `PATCH` | `/test-packages/:id` | Update package |
| `POST` | `/bills` | Create bill |
| `GET` | `/bills` | List bills |
| `GET` | `/bills/:id` | Get bill detail |
| `POST` | `/bills/collect/:itemId` | Collect sample |
| `POST` | `/bills/undo-collect/:itemId` | Undo collection |
| `POST` | `/bills/cancel-item/:itemId` | Cancel test item |
| `POST` | `/results/:itemId` | Upsert result (normalized) |
| `GET` | `/results/history/:billItemId` | Get status history |
| `POST` | `/results/:itemId/reopen` | Reopen dispatched result |
| `POST` | `/results/:itemId/retest` | Create retest |
| `GET` | `/templates` | List templates |
| `GET` | `/templates/:id` | Get template by ID |
| `GET` | `/templates/default/:type` | Get default template |
| `GET` | `/templates/:type/:category` | Get template by type+category |
| `POST` | `/templates` | Upsert template |
| `GET` | `/departments` | List departments |
| `POST` | `/departments` | Create department |
| `GET` | `/doctors` | List doctors |
| `POST` | `/doctors` | Create doctor |
| `GET` | `/users` | List users |
| `GET` | `/rbac/roles` | List roles |
| `GET` | `/rbac/permissions` | List permissions |
| `GET` | `/site-settings` | Get all settings |
| `PATCH` | `/site-settings` | Update settings |
| `GET` | `/signatures` | List signatures |
| `GET` | `/signatures?departmentId=` | Filter by department |
| `POST` | `/signatures` | Create signature |
| `GET` | `/dashboard/stats` | Dashboard statistics |
| `GET` | `/audit-logs` | View audit trail |

---

## Quick Reference: Status Values

| `bill_items.status` | Meaning | `test_result.status` | Tracking Fields |
|--------------------|---------|---------------------|-----------------|
| `pending` | Awaiting sample | `pending` | `performedBy` |
| `collected` | Sample taken | — | `collectedBy`, `collectedAt` |
| `result_entered` | Results entered | `completed` | `performedBy` |
| `verified` | Verified | `verified` | `verifiedBy`, `verifiedAt` |
| `authorized` | Authorized | `authorized` | `authorizedBy`, `authorizedAt` |
| `dispatched` | Dispatched | `dispatched` | `dispatchedBy`, `dispatchedAt` |
| `cancelled` | Cancelled | — | `cancelledBy`, `cancelledAt` |

---

> **Document Version:** 1.0
>
> **Last Updated:** July 2026
>
> **Generated from:** Codebase analysis of backend (NestJS), frontend (React), and database schema (Prisma/PostgreSQL).
