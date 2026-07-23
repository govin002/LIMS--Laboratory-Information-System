# System Comparison: Our LIMS vs. HMIS

> **Our LIMS** — Running at `localhost:5173` (NestJS + React + PostgreSQL)
>
> **HMIS** — Running at `172.31.2.33:3300` (Hospital Management Information System, observed via browser)

---

## 1. Module Comparison

| Module | Our LIMS | HMIS |
|--------|----------|------|
| **Login** | JWT auth + CSRF, login images carousel | Basic username/password login |
| **Dashboard** | Stats (pending/collected/verified counts) | Dashboard with summary |
| **Patient Registration** | Full form: title, firstName, lastName, age/DOB, sex, bloodGroup, mobile, email, address, refDoctor, agent, source, photo | Patient List + registration form |
| **Billing** | Full billing with test/package selection, discounts, payment modes, invoice print | — |
| **Sample Collection** | Collect/Undo per item, sticker printing with CODE128 barcode | Sample Collection tab |
| **Lab Receive** | (Specimen auto-created on collection — no separate Receive step) | **Lab Receive tab** (formal receive step) |
| **Result Entry** | Grid-based parameter entry, auto-flagging, keyboard nav, save & next, culture/AST | Findings Entry tab with modal dialog (filters: date, dept, test, OP/IP/ER patient type) |
| **Verification** | Batch verify/authorize, status history timeline, multi-select | Verification tab |
| **Dispatch** | Status transition to dispatched | Dispatch tab |
| **Reports** | Visual template builder, A4/A5/half page, letterhead toggle, dept signatures | Reports tab |
| **Investigation** | Single integrated lab workflow | **Pathology** + **Histology** as separate sub-modules |
| **Setup** | Settings page with 11 tabs (branding, catalog, staff, roles, signatures, templates, audit, etc.) | Lab Setup → Department + Lab Template |
| **User Management** | Staff tab: create/edit users with role assignment | User Setup (under Setup) |
| **Organization** | Branding tab: org name, address, logo, letterhead upload | Organization Setup |
| **Audit** | Audit Logs tab: user actions, resource, timestamp, IP | Audit section |
| **Printing** | Sticker (70×40mm), Report (A4/A5), Invoice, Barcode | — |

---

## 2. Detailed HMIS Module Breakdown

### 2.1 Investigation Module

```
Investigation
├── Pathology
│   ├── Patient List
│   ├── Sample Collection
│   ├── Lab Receive      ← Formal step: mark specimen as received in lab
│   ├── Findings Entry (Result Entry)
│   │   └── Filters: Date, Department, Test, Patient Type (OP/IP/ER)
│   │   └── Modal dialog with test details when clicking an item
│   ├── Verification
│   ├── Dispatch
│   └── Reports
└── Histology
    └── (Same workflow tabs as Pathology)
```

**Key observations about Investigation:**
- Pathology and Histology are **completely separate** with their own workflow pipelines
- Each sub-module has a **consistent set of workflow tabs** (Patient List → Collection → Receive → Entry → Verify → Dispatch)
- The Findings Entry page has a **tabbed interface** for different lab workflows
- **Patient type filtering**: OP (Out Patient), IP (In Patient), ER (Emergency Room)
- Result entry opens in a **modal dialog** (popup) rather than inline grid

### 2.2 Setup Module

```
Setup (Located under Investigation → Lab Setup)
├── Department           ← Manage lab departments
├── Lab Template         ← Manage report/label templates
├── User Setup           ← User accounts & management
├── Organization Setup   ← Org name, address, branding
├── Audit                ← Activity log
└── (Other setup items)
```

**User Setup observations:**
- User table with management capabilities
- Create/edit users with credentials

**Organization Setup observations:**
- Organization configuration (name, address, phone, etc.)
- Logo/branding upload capabilities

**Audit observations:**
- System activity tracking
- User action logs

---

## 3. Feature Comparison Matrix

### 3.1 Patient & Registration

| Feature | Our LIMS | HMIS | Notes |
|---------|----------|------|-------|
| Patient ID generation | ✅ Auto (YY + prefix + seq) | ? | |
| Title (Mr/Mrs/Dr) | ✅ Yes | ? | |
| First, Middle, Last Name | ✅ Yes | ? | |
| Age + DOB (auto-convert) | ✅ Yes | ? | |
| Blood Group | ✅ Yes | ? | |
| Mobile | ✅ Yes | ? | |
| Email | ✅ Yes | ? | |
| Address | ✅ Yes | ? | |
| Referring Doctor | ✅ Yes (with report template) | ? | |
| Agent / Source | ✅ Yes | ? | |
| Patient Photo | ✅ Yes | ? | |
| Nepali Date | ✅ Yes | ? | |

### 3.2 Billing & Payments

| Feature | Our LIMS | HMIS | Notes |
|---------|----------|------|-------|
| Test Selection | ✅ Search + dropdown | ? | |
| Package Selection | ✅ Yes | ? | |
| Per-test Discount | ✅ Yes | ? | |
| Bill-level Discount | ✅ Yes | ? | |
| Payment Modes | ✅ Cash, Card, QR, Bank, Cheque, Online | ? | |
| Payment Ledger | ✅ Normalized `payments` table | ? | |
| Balance Calc | ✅ Dynamic via SQL | ? | |
| Invoice Print | ✅ Template-based | ? | |
| Invoice Preview | ✅ Yes | ? | |

### 3.3 Sample Management

| Feature | Our LIMS | HMIS | Notes |
|---------|----------|------|-------|
| Collection | ✅ Collect button per item | ✅ Sample Collection tab | |
| Undo Collection | ✅ Yes | ? | |
| Lab Receive Step | ❌ Not separate (auto-created) | ✅ Formal Lab Receive tab | **Different approach** |
| Specimen Barcode | ✅ Auto-generated UUID barcode | ? | |
| Sticker Print | ✅ 70×40mm with patient + barcode | ? | |
| Sample ID | ✅ UUID fragment on sticker | ? | |

### 3.4 Result Entry

| Feature | Our LIMS | HMIS | Notes |
|---------|----------|------|-------|
| Entry Method | ✅ Inline grid | ✅ Modal dialog | **Different UI** |
| Parameter Types | ✅ number, text, select, textarea | ? | |
| Headings/Sections | ✅ Yes | ? | |
| Gender Filtering | ✅ Yes | ? | |
| Auto-flagging | ✅ Color-coded flags | ? | |
| Keyboard Navigation | ✅ Enter to next field | ? | |
| Culture / AST | ✅ Organisms + antibiotics grid | ? | |
| Save & Next | ✅ Yes | ? | |
| Patient Type Filter | ❌ No | ✅ OP/IP/ER filter | **HMIS has this** |
| Tabbed Depts | ✅ Item tabs per test | ✅ Tabbed workflow | |

### 3.5 Verification & Workflow

| Feature | Our LIMS | HMIS | Notes |
|---------|----------|------|-------|
| Batch Actions | ✅ Multi-select checkboxes | ? | |
| Verify | ✅ With permission check | ✅ Verification tab | |
| Authorize | ✅ With permission check | ? | |
| Dispatch | ✅ With permission check | ✅ Dispatch tab | |
| State Machine | ✅ Enforced at API level | ? | |
| Status History | ✅ Timeline popover | ? | |
| Retest | ✅ Parent-child chain | ? | |
| Reopen | ✅ Dispatched → completed | ? | |

### 3.6 Setup & Configuration

| Feature | Our LIMS | HMIS | Notes |
|---------|----------|------|-------|
| User Management | ✅ Staff tab (create/edit/roles) | ✅ User Setup | **Similar** |
| Roles & Permissions | ✅ Granular RBAC | ? | |
| Department Setup | ✅ CRUD with sort order | ✅ Dept under Lab Setup | **Similar** |
| Test Catalog | ✅ Full CRUD with parameters | ? | |
| Test Packages | ✅ Yes | ? | |
| Doctors | ✅ CRUD with template assignment | ? | |
| Organization Setup | ✅ Branding tab | ✅ Organization Setup | **Similar** |
| Logo Upload | ✅ Yes | ✅ Yes | |
| Letterhead Upload | ✅ Yes | ? | |
| Login Images | ✅ Carousel images | ? | |
| Templates | ✅ Visual drag-and-drop builder | ✅ Lab Template section | **Both have templates** |
| Signatures | ✅ Dept signatories with images | ? | |
| Audit Log | ✅ Audit Logs tab | ✅ Audit section | **Similar** |
| Test Methods | ✅ Yes | ? | |
| Test Units | ✅ Yes | ? | |
| Test Sources | ✅ Yes | ? | |
| Organisms | ✅ Yes | ? | |
| Antibiotics | ✅ Yes | ? | |

### 3.7 Reporting & Printing

| Feature | Our LIMS | HMIS | Notes |
|---------|----------|------|-------|
| Visual Template Builder | ✅ Drag-and-drop mm-precision | ✅ Lab Template | **Both have** |
| A4 Print | ✅ Yes | ? | |
| A5 Print | ✅ Yes | ? | |
| With/Without Header | ✅ Toggle option | ? | |
| Letterhead Image | ✅ Yes | ? | |
| Department Signatures | ✅ Yes | ? | |
| Barcode on Report | ✅ Yes | ? | |
| Sticker Print | ✅ 70×40mm thermal label | ? | |
| Invoice Print | ✅ Template-based | ? | |

---

## 4. UI/UX Comparison

### Our LIMS Approach
- **Single-page workspace** for result entry (left panel: patient list, right: entry grid)
- **Item tabs** across the top to switch between tests for the same patient
- **Inline grid editing** — parameter values entered directly in spreadsheet-like grid
- **Live preview** — report updates as values change
- **Action footer** — all actions at the bottom (Save, Save & Next, Verify, Print, Clear)
- **Dark mode support** — full MUI theme with dark/light mode
- **Setting page tabs** — 11 configuration sections in one page

### HMIS Approach
- **Module-based sidebar navigation** with Investigation as main module
- **Separate sub-modules** for Pathology and Histology
- **Tabbed workflow navigation** at the page level (Patient List → Collection → Receive → Entry → Verify → Dispatch)
- **Modal dialog** for result entry (popup instead of inline)
- **Filter-based** — date range, department, test name, patient type (OP/IP/ER) filters
- **Patient type distinction**: OP (Out Patient) / IP (In Patient) / ER (Emergency) filtering
- **Setup under Investigation** — Lab Setup as a sub-section of Investigation

---

## 5. Key Differences

### What HMIS has that we don't:

| # | Feature | Our Benefit |
|---|---------|-------------|
| 1 | **Lab Receive Step** — Formal "specimen received in lab" status between collection and result entry | Better sample tracking, ability to record receipt time, enable rejection with reason |
| 2 | **OP/IP/ER Patient Type Filter** — Filter patients by Out Patient, In Patient, or Emergency | Useful for hospitals with different patient categories |
| 3 | **Pathology / Histology split** — Separate workflow pipelines for different investigation types | Could help if the lab has distinct departments with different parameter sets |
| 4 | **Module-based sidebar** — Investigation as a collapsible module with sub-modules | Cleaner navigation as the system expands |

### What we have that HMIS doesn't appear to have:

| # | Feature | Why It Matters |
|---|---------|---------------|
| 1 | **Visual template builder** with drag-and-drop mm-precision | Non-developers can design report layouts |
| 2 | **Granular RBAC** with per-action permissions | Regulatory compliance, audit requirements |
| 3 | **Normalized results schema** with parameter-level values | Better query performance, data integrity |
| 4 | **Payment ledger** (separate payments table) | Proper financial tracking and audit |
| 5 | **Retest / Reopen workflow** | Full audit trail for corrections |
| 6 | **Barcode sticker printing** (70×40mm) | Reduces sample labeling errors |
| 7 | **Status history timeline** | Clear visibility into who approved what and when |
| 8 | **Gender-based parameter filtering** | Correct reference ranges per gender |
| 9 | **Auto-flagging of abnormal values** | Immediate visual alert for critical values |
| 10 | **Billing with discounts** | Flexible pricing for patients |
| 11 | **Culture / AST microbiology** | Full microbiology workflow |

---

## 6. Suggested Improvements for Our LIMS (from HMIS)

### High Priority
1. **Add Lab Receive status** — Insert a "Received in Lab" step between collection and result entry. This enables:
   - Tracking sample transit time (collection → receive → entry)
   - Rejection workflow with reason
   - Compliance with laboratory accreditation standards

### Medium Priority
2. **Add Patient Type filter** (OP/IP/ER) — Simple field on the patient/bill to categorize patients, with filter options in the Result Entry and Verification pages

### Low Priority
3. **Module-based sidebar** — Group pages under collapsible modules when the page count grows
4. **Investigation type subgroups** — If the lab has very distinct departments (e.g., Pathology, Histology, Microbiology), consider splitting into sub-modules with their own workflow tabs

---

> **Summary:** Our LIMS is significantly more feature-rich in most areas — especially billing, payments, templates, permissions, microbiology, and result management. The main ideas worth adopting from HMIS are the **Lab Receive workflow step** and **patient type filtering**.
