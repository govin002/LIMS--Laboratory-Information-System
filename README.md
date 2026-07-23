# 🔬 LIMS — Laboratory Information Management System

A modern, full-stack Laboratory Information Management System built for clinical laboratories to manage patient registration, test ordering, billing, sample tracking, result entry, and reporting — with role-based access control and audit trails.

> **Tech Stack:** NestJS (backend) · React 19 + Ant Design (frontend) · PostgreSQL + Prisma ORM · JWT Auth + RBAC

---

## ✨ Key Features

### 🧬 Test Catalog
- Manage laboratory tests, parameters, packages, departments, units, methods, and sources
- Multi-parameter tests with reference ranges, input types (numeric, freetext, picklist, organism), and gender-specific ranges
- Test packages/panels for grouping related tests

### 👤 Patient Management
- Unified patient entry with real-time age-to-DOB conversion
- Patient search by name, mobile, or ID with returning patient support
- Photo capture via camera or upload
- Patient visit history tracking

### 💰 Billing & Payments
- Split payment modes (Cash/Online) with real-time balance calculations
- Per-item discounts and additional discounts
- Quick-amount buttons (½, ¾, Full)
- Bill preview and printing with multiple bill types (Invoice, Advance, Receipt, Proforma)
- Payment ledger replaces the old flat `paidAmount`/`balanceAmount` columns

### 📋 Sample Collection
- Barcode generation for specimen tracking
- Chain-of-custody tracking (collected → received → rejected)
- Barcode sticker printing

### 🔬 Result Entry Workflow
- Multi-stage state machine: `Collected → Entered → Verified → Authorized → Dispatched`
- RBAC enforcement at each stage (technician, senior reviewer, pathologist)
- Normalized parameter results (replaces old JSON blob)
- Microbiology support: culture findings with AST (Antibiotic Susceptibility Testing)

### 📄 Reporting
- Dynamic PDF report generation using pdfme templates
- Customizable report templates per department
- Sticker and bill templates

### 🔐 Auth & RBAC
- JWT-based authentication
- Granular role-based permissions (resource:action)
- Audit logging for all sensitive operations

---

## 🏗️ Architecture

```
lims/
├── backend/          # NestJS API server
│   ├── prisma/       # Database schema, migrations, seed
│   ├── src/          # Application source
│   │   ├── auth/     # JWT authentication
│   │   ├── rbac/     # Roles, permissions, guards
│   │   ├── patients/ # Patient CRUD
│   │   ├── doctors/  # Referring doctors
│   │   ├── bills/    # Billing & invoicing
│   │   ├── tests/    # Test catalog, parameters, packages
│   │   ├── results/  # Result entry & workflow state machine
│   │   ├── departments/
│   │   ├── dashboard/ # Analytics
│   │   ├── audit-logs/
│   │   └── ...
│   └── ...
├── frontend/         # React SPA
│   └── src/
│       ├── pages/    # Route pages (Entry, Billing, Results, Settings, etc.)
│       ├── components/ # Reusable UI components
│       ├── hooks/    # Custom React hooks
│       ├── services/ # API client services
│       └── utils/    # Utilities (calculations, printing, error handling)
├── docs/             # Documentation
│   ├── ER_DIAGRAM.md
│   ├── SYSTEM_DESIGN_WORKFLOW.md
│   └── DATA_MIGRATION_PLAN.md
└── DevOps_Guide.md   # CI/CD & testing guide
```

### Database (31 tables, 9 modules)

| Module | Tables | Description |
|--------|--------|-------------|
| Auth & RBAC | `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `audit_logs` | Authentication & authorization |
| Settings | `site_settings`, `login_images`, `report_templates`, `counters` | System configuration & branding |
| Patients | `patients`, `doctors` | Patient demographics & referring doctors |
| Test Catalog | `departments`, `laboratory_tests`, `test_parameters`, `test_units`, `test_methods`, `test_sources`, `test_organisms`, `test_antibiotics` | Lab test master data |
| Test Packages | `test_packages`, `test_package_items` | Test panels |
| Billing | `bills`, `bill_items`, `payments` | Invoicing & payment ledger |
| Specimen | `specimens` | Sample tracking (barcoded) |
| Results | `test_results`, `test_parameter_results`, `culture_findings`, `ast_results`, `result_status_history` | Normalized result entry |
| Microbiology | (via Culture/AST tables above) | Organism isolation & AST |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18+ (recommended: v20)
- **PostgreSQL** 14+
- **npm** or **pnpm**

### 1. Clone & Install

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Database Setup

```bash
# Create the database
createdb lims_db

# Or via psql:
psql -U postgres -c "CREATE DATABASE lims_db;"
```

Configure the database URL in `backend/.env`:

```env
DATABASE_URL="postgresql://postgres:your_password@localhost:5432/lims_db"
JWT_SECRET="your-jwt-secret"
```

### 3. Run Migrations & Seed

```bash
cd backend

# Run Prisma migrations
npx prisma migrate dev

# Seed initial data (tests, departments, users, etc.)
npm run seed
```

The seed script creates:
- Initial admin user (check seed.ts for credentials)
- Sample departments, tests, parameters
- Sample doctors
- Initial role & permission setup

### 4. Start Development Servers

```bash
# Terminal 1: Backend (http://localhost:3000)
cd backend
npm run start:dev

# Terminal 2: Frontend (http://localhost:5173)
cd frontend
npm run dev
```

The backend also serves the Swagger API documentation at [http://localhost:3000/api](http://localhost:3000/api).

---

## 🧪 Testing

```bash
# Backend tests
cd backend
npm run test          # Unit tests
npm run test:e2e      # End-to-end tests

# Frontend tests
cd frontend
npx vitest run        # Run all tests
npx vitest run --coverage  # With coverage
```

---

## 🔄 Core Workflows

### Patient Entry → Billing
```
Patient Arrival → Search/Register → Select Tests → Apply Discounts → Payment → Print Invoice
```
Handled in `PatientEntryPage.tsx` using `useBilling` and `usePatient` hooks.

### Sample Collection
```
Bill Created → Select Bill → Mark Tests Collected → Generate Barcode → Print Sticker
```
Handled in `SampleCollectionPage.tsx`.

### Result Entry
```
Collected → Entered (Technician) → Verified (Senior) → Authorized (Pathologist) → Dispatched
```
State machine in `workflow-state-machine.ts`, UI in `ResultEntryPage.tsx`.

---

## 🛠️ Development Notes

### Frontend Theme System
The app supports multiple color themes defined in `ThemeContext.tsx`. Theme is switchable from the sidebar.

### Department Colors
Department-specific colors are centralized in `constants/departmentStyles.ts` using Ant Design color presets.

### Keyboard Shortcuts
- `F2` — Save bill
- `F3` — Search patients
- `F8` — Print bill
- `Ctrl+F` — Focus test search

### Error Handling
Frontend errors are handled through `errorHandler.ts` which provides consistent toast notifications via Ant Design's `message` API.

---

## 📚 Documentation

| Document | Description |
|----------|-------------|
| [ER Diagram](docs/ER_DIAGRAM.md) | Complete entity-relationship diagram with all 31 tables |
| [System Design & Workflow](docs/SYSTEM_DESIGN_WORKFLOW.md) | Architecture, module descriptions, and business workflows |
| [Data Migration Plan](docs/DATA_MIGRATION_PLAN.md) | Migration strategy for old schema → refactored schema |
| [DevOps Guide](DevOps_Guide.md) | CI/CD setup, testing strategy, deployment |

---

## 👥 Roles & Permissions

Default permission structure:

| Resource | Actions | Description |
|----------|---------|-------------|
| `dashboard` | `read` | View dashboard analytics |
| `patients` | `create`, `read`, `update`, `delete` | Patient management |
| `billing` | `create`, `read`, `update`, `delete`, `export`, `apply_discount` | Billing operations |
| `tests` | `create`, `read`, `update`, `delete` | Test catalog management |
| `samples` | `read`, `collect` | Sample collection |
| `results` | `enter`, `verify`, `authorize`, `dispatch` | Result entry workflow (staged) |
| `users` | `create`, `read`, `update`, `delete` | User management |
| `roles` | `create`, `read`, `update`, `delete` | Role & permission management |
| `settings` | `read`, `update` | System settings |
| `reports` | `read`, `print` | Report management |

---

## 📄 License

Proprietary — Internal use.
