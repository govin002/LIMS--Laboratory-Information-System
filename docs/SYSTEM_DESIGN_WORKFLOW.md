# LIMS System Design & Workflow

This document provides a comprehensive overview of the Laboratory Information Management System (LIMS) architecture, data models, and core business workflows.

---

## 1. System Architecture

The LIMS is built using a modern full-stack architecture designed for scalability, data integrity, and a premium user experience.

- **Backend**: [NestJS](https://nestjs.com/) (Node.js framework) providing a modular, type-safe REST API.
- **Frontend**: [React](https://reactjs.org/) with [Vite](https://vitejs.dev/) and [Ant Design](https://ant.design/) for a responsive and feature-rich UI.
- **Database**: [PostgreSQL](https://www.postgresql.org/) managed via [Prisma ORM](https://www.prisma.io/).
- **API Documentation**: [Swagger / OpenAPI](https://swagger.io/) available at `/api` on the backend.
- **Security**: JWT-based authentication with granular Role-Based Access Control (RBAC).

---

## 2. Core Modules

| Module | Purpose | Key Entities |
| :--- | :--- | :--- |
| **Auth & RBAC** | User management, roles, and permissions. | `User`, `Role`, `Permission`, `AuditLog` |
| **Patient Mgmt** | Demographic data and patient history. | `Patient`, `Doctor` (Referral) |
| **Billing** | Invoicing, payment tracking, and test ordering. | `Bill`, `BillItem` |
| **Test Catalog** | Master list of laboratory tests, packages, and parameters. | `LaboratoryTest`, `TestParameter`, `TestPackage` |
| **Results** | Capturing and verifying test results through a dedicated workflow. | `TestResult` |
| **Settings** | System-wide configuration and branding. | `SiteSettings` |

---

## 3. Business Workflows

### 3.1 Patient Registration & Billing (The "Entry" Flow)
The entry flow is unified to ensure speed and accuracy.

```mermaid
graph TD
    A[Start: Patient Arrival] --> B{Existing Patient?}
    B -- Yes --> C[Search by Name/Mobile/ID]
    B -- No --> D[New Registration]
    C --> E[Load Patient Data]
    D --> E
    E --> F[Select Tests / Packages]
    F --> G[Apply Discounts / Payment]
    G --> H[Save Bill & Print Invoice]
    H --> I[End: Ready for Collection]
```

- **Logic**: Handled in `PatientEntryPage.tsx`. Saving a bill triggers the creation of `BillItem` records for each test.
- **Key Feature**: Real-time age-to-DOB conversion and camera integration for patient photos.

### 3.2 Sample Collection
After billing, samples must be collected to generate a unique Lab Number.

```mermaid
graph LR
    A[Bill Created] --> B[Sample Collection Page]
    B --> C[Select Patient/Bill]
    C --> D[Mark Tests as 'Collected']
    D --> E[Assign Lab No & Print Barcode]
```

- **Logic**: Handled in `SampleCollectionPage.tsx`.
- **Lab Numbering**: Usually follows a daily or global sequence, linking multiple tests from the same visit.

### 3.3 Result Entry Workflow (Progressive Stages)
The system employs a multi-stage workflow to ensure clinical accuracy.

```mermaid
stateDiagram-v2
    [*] --> Collected: Sample Received
    Collected --> Entered: Technician Inputs Values
    Entered --> Verified: Senior Review (First Level)
    Verified --> Authorized: Pathologist Approval (Final)
    Authorized --> Dispatched: Ready for Patient
    Dispatched --> [*]
```

- **Calculations**: The system supports **Calculated Parameters** (e.g., eGFR, Lipid Ratios) using custom formulas defined in the Test Catalog.
- **RBAC Enforcement**: Each stage (Verify, Authorize) requires specific permissions, preventing unauthorized reporting.

---

## 4. Technical Design Highlights

### 4.1 Database Normalization
The system has been recently normalized to replace string-based mappings with proper Relational Foreign Keys. This ensures:
- **Referential Integrity**: Deleting a department is restricted if it contains tests.
- **Performance**: Indexed lookups on Foreign Keys.
- **Consistency**: Centralized management of referring doctors and departments.

### 4.2 Dynamic Reporting
Reports are generated as PDFs using high-fidelity templates.
- **Hook**: `useBilling` and `printReport.ts`.
- **Logic**: Pulls patient demographics, test results, reference ranges, and digital signatures based on the "Authorized" status.

### 4.3 Audit Trails
Every sensitive action (patient update, result change, deletion) is logged in the `AuditLog` table, capturing:
- **Who**: The authenticated User ID.
- **What**: The action (e.g., UPDATE_RESULT).
- **When**: Precise timestamp and IP Address.

---

## 5. Developer Guide
- **Backend**: Controllers in `backend/src` use DTOs for validation and Services for business logic.
- **Frontend**: Pages in `frontend/src/pages` use custom hooks (`usePatient`, `useBilling`) to manage state.
- **Constants**: Theming and department-specific styling are centralized in `frontend/src/constants`.
