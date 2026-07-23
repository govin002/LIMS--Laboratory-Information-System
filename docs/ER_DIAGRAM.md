# LIMS Database — Entity-Relationship Diagram

> Refactored Schema (2026-06-27) — 31 tables across 9 modules
> 
> **Changes applied:**
> 1. ✅ Specimen Tracking (new `specimens` table)
> 2. ✅ Normalized Test Results (new `test_parameter_results`, removed `values` JSON)
> 3. ✅ Connected Microbiology (new `culture_findings`, `ast_results` tables)
> 4. ✅ Financial Ledger (new `payments` table, removed `paidAmount`/`balanceAmount`)
> 5. ✅ Redundancy Cleanup (removed `department` text field from `laboratory_tests`)

---

## Mermaid ER Diagram

```mermaid
erDiagram
    %% ════════════════════════════════════════════════════════════════════════
    %% MODULE 1: AUTH & RBAC  (6 tables)
    %% ════════════════════════════════════════════════════════════════════════

    users ||--o{ user_roles : "has"
    roles ||--o{ user_roles : "assigned_to"
    roles ||--o{ role_permissions : "has"
    permissions ||--o{ role_permissions : "assigned_to"
    users ||--o{ audit_logs : "creates"

    users {
        uuid id PK
        string name
        string username UK
        string email UK
        string password
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    roles {
        uuid id PK
        string name UK
        string description
        boolean isSystem
        datetime createdAt
        datetime updatedAt
    }

    permissions {
        uuid id PK
        string resource
        string action
        string description
        datetime createdAt
        UK(resource, action)
    }

    user_roles {
        uuid id PK
        uuid userId FK
        uuid roleId FK
        datetime assignedAt
        string assignedBy
        UK(userId, roleId)
    }

    role_permissions {
        uuid id PK
        uuid roleId FK
        uuid permissionId FK
        datetime grantedAt
        string grantedBy
        UK(roleId, permissionId)
    }

    audit_logs {
        uuid id PK
        uuid userId FK
        string action
        string resource
        string resourceId
        json details
        string ipAddress
        datetime createdAt
    }

    %% ════════════════════════════════════════════════════════════════════════
    %% MODULE 2: SETTINGS & BRANDING  (4 tables)
    %% ════════════════════════════════════════════════════════════════════════
    doctors ||--o{ report_templates : "uses"

    site_settings {
        string key PK
        string value
    }

    login_images {
        uuid id PK
        string filename
        string title
        string subtitle
        int sortOrder
        datetime createdAt
    }

    report_templates {
        uuid id PK
        string type
        string category
        string name
        json content
        boolean isDefault
        string pageSize
        datetime createdAt
        datetime updatedAt
        UK(type, category)
    }

    counters {
        string id PK
        int value
    }

    %% ════════════════════════════════════════════════════════════════════════
    %% MODULE 3: DOCTORS & PATIENTS  (2 tables)
    %% ════════════════════════════════════════════════════════════════════════

    patients ||--o{ bills : "has"
    doctors ||--o{ patients : "refers"

    patients {
        uuid id PK
        string patientId UK
        string title
        string firstName
        string middleName
        string lastName
        int age
        string ageUnit
        string sex
        datetime dob
        string bloodGroup
        string mobile
        string email
        string address
        string agent
        string source
        uuid refDoctorId FK
        string photo
        datetime createdAt
        datetime updatedAt
        INDEX(mobile)
        INDEX(firstName, lastName)
    }

    doctors {
        uuid id PK
        string name
        string specialization
        string mobile
        string email
        string address
        uuid reportTemplateId FK
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    %% ════════════════════════════════════════════════════════════════════════
    %% MODULE 4: TEST CATALOG  (6 tables — department text REMOVED)
    %% ════════════════════════════════════════════════════════════════════════

    departments ||--o{ laboratory_tests : "has"
    test_methods  ||--o{ laboratory_tests : "uses_method"
    test_sources  ||--o{ laboratory_tests : "uses_source"
    laboratory_tests ||--o{ test_parameters : "has"
    test_units ||--o{ test_parameters : "measures_in"

    departments {
        uuid id PK
        string code UK
        string name UK
        string description
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    laboratory_tests {
        uuid id PK
        string code UK
        string name
        uuid departmentId FK
        uuid methodId FK
        uuid sourceId FK
        string prefix
        string sufix
        string category
        float price
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    test_parameters {
        uuid id PK
        uuid testId FK
        string name
        uuid unitId FK
        string defaultValue
        string inputType
        string options
        string gender
        string referenceRange
        int sortOrder
        boolean isHeading
        datetime createdAt
        datetime updatedAt
    }

    test_units {
        uuid id PK
        string code UK
        string name UK
        datetime createdAt
    }

    test_methods {
        uuid id PK
        string code UK
        string name UK
        datetime createdAt
    }

    test_sources {
        uuid id PK
        string code UK
        string name UK
        datetime createdAt
    }

    test_organisms {
        uuid id PK
        string code UK
        string name UK
        string prefix
        datetime createdAt
    }

    test_antibiotics {
        uuid id PK
        string code UK
        string name UK
        datetime createdAt
    }

    %% ════════════════════════════════════════════════════════════════════════
    %% MODULE 5: TEST PACKAGES  (2 tables)
    %% ════════════════════════════════════════════════════════════════════════

    test_packages ||--o{ test_package_items : "groups"
    laboratory_tests ||--o{ test_package_items : "included_in"

    test_packages {
        uuid id PK
        string code UK
        string name
        string description
        float price
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    test_package_items {
        uuid id PK
        uuid packageId FK
        uuid testId FK
        UK(packageId, testId)
    }

    %% ════════════════════════════════════════════════════════════════════════
    %% MODULE 6: BILLING & PAYMENTS  (3 tables — paidAmount/balanceAmount REMOVED)
    %% ════════════════════════════════════════════════════════════════════════

    patients ||--o{ bills : "has"
    bills ||--o{ bill_items : "contains"
    laboratory_tests ||--o{ bill_items : "references"
    bills ||--o{ payments : "records"

    bills {
        uuid id PK
        string billNo UK
        string labNo UK
        uuid patientId FK
        float subTotal
        float discount
        float totalAmount
        string status
        datetime billedAt INDEX
        datetime updatedAt
        datetime deletedAt
    }

    bill_items {
        uuid id PK
        uuid billId FK
        uuid testId FK
        float price
        float discount
        float netAmount
        string status
        datetime collectedAt
        string collectedBy
        INDEX(status)
    }

    payments {
        uuid id PK "NEW"
        uuid billId FK
        float amount
        string paymentMode
        string transactionId
        string collectedBy
        datetime createdAt
        INDEX(billId)
    }

    %% ════════════════════════════════════════════════════════════════════════
    %% MODULE 7: SPECIMEN TRACKING  (1 table — NEW)
    %% ════════════════════════════════════════════════════════════════════════

    bill_items ||--o| specimens : "requires"
    specimens ||--o{ test_results : "analyzed_in"

    specimens {
        uuid id PK "NEW"
        uuid billItemId FK
        string barcode UK INDEX
        string specimenType
        enum status
        datetime collectedAt
        string collectedBy
        datetime receivedAt
        string rejectionReason
        datetime createdAt
    }

    %% ════════════════════════════════════════════════════════════════════════
    %% MODULE 8: RESULTS  (5 tables — values JSON REMOVED)
    %% ════════════════════════════════════════════════════════════════════════

    test_results ||--o{ test_parameter_results : "contains"
    test_parameters ||--o{ test_parameter_results : "defines"
    test_results ||--o{ culture_findings : "isolates"
    test_organisms ||--|| culture_findings : "identifies"
    culture_findings ||--o{ ast_results : "tested_against"
    test_antibiotics ||--|| ast_results : "uses"
    test_results ||--o{ result_status_history : "tracks"

    test_results {
        uuid id PK
        uuid specimenId FK "replaces billItemId"
        string status
        string remarks
        string performedBy
        string verifiedBy
        datetime verifiedAt
        string authorizedBy
        datetime authorizedAt
        string dispatchedBy
        datetime dispatchedAt
        datetime createdAt
        datetime updatedAt
        INDEX(specimenId)
    }

    test_parameter_results {
        uuid id PK "NEW — breaks JSON blob"
        uuid testResultId FK
        uuid parameterId FK
        string value
        boolean isAbnormal
        string remarks
        UK(testResultId, parameterId)
        INDEX(testResultId)
    }

    culture_findings {
        uuid id PK "NEW"
        uuid testResultId FK
        uuid organismId FK
        string growth
        string colonyCount
        string remarks
        INDEX(testResultId)
    }

    ast_results {
        uuid id PK "NEW"
        uuid cultureFindingId FK
        uuid antibioticId FK
        enum susceptibility
        string micValue
        string remarks
        INDEX(cultureFindingId)
    }

    result_status_history {
        uuid id PK
        uuid billItemId FK
        uuid testResultId FK
        string fromStatus
        string toStatus
        string changedBy
        string reason
        datetime createdAt
        INDEX(billItemId)
        INDEX(createdAt)
    }
```

---

## Entity Summary

| # | Table | Module | Type | Description |
|---|-------|--------|------|-------------|
| 1 | `users` | Auth & RBAC | Core | System user accounts |
| 2 | `roles` | Auth & RBAC | Core | Role definitions |
| 3 | `permissions` | Auth & RBAC | Core | Granular permission definitions |
| 4 | `user_roles` | Auth & RBAC | Junction | User-to-role assignments |
| 5 | `role_permissions` | Auth & RBAC | Junction | Role-to-permission assignments |
| 6 | `audit_logs` | Auth & RBAC | Transactional | Audit trail for user actions |
| 7 | `site_settings` | Settings | Reference | Key-value config store |
| 8 | `login_images` | Settings | Reference | Login page carousel images |
| 9 | `report_templates` | Settings | Reference | PDF report/sticker/bill templates |
| 10 | `counters` | Settings | Reference | Atomic sequence counters |
| 11 | `patients` | Patients | Core | Patient demographic records |
| 12 | `doctors` | Patients | Reference | Referring doctors |
| 13 | `departments` | Test Catalog | Reference | Laboratory departments |
| 14 | `laboratory_tests` | Test Catalog | Core | Lab test catalog |
| 15 | `test_parameters` | Test Catalog | Core | Individual test result fields |
| 16 | `test_units` | Test Catalog | Reference | Units of measure |
| 17 | `test_methods` | Test Catalog | Reference | Testing methodologies |
| 18 | `test_sources` | Test Catalog | Reference | Referral labs / sources |
| 19 | `test_organisms` | Test Catalog | Reference | Microbiology organisms |
| 20 | `test_antibiotics` | Test Catalog | Reference | AST antibiotics |
| 21 | `test_packages` | Test Packages | Core | Test panels / packages |
| 22 | `test_package_items` | Test Packages | Junction | Test-to-package membership |
| 23 | `bills` | Billing | Transactional | Invoice records |
| 24 | `bill_items` | Billing | Transactional | Bill line items |
| 25 | `payments` | Billing | Transactional **NEW** | Payment transactions ledger |
| 26 | `specimens` | Specimen Tracking | Transactional **NEW** | Specimen chain-of-custody |
| 27 | `test_results` | Results | Transactional | Master result record (normalized) |
| 28 | `test_parameter_results` | Results | Transactional **NEW** | Individual parameter values |
| 29 | `culture_findings` | Results | Transactional **NEW** | Microbiology culture isolates |
| 30 | `ast_results` | Results | Transactional **NEW** | Antibiotic susceptibility results |
| 31 | `result_status_history` | Results | Transactional | Status change audit trail |

---

## Cascade Behavior Summary

| Parent | Child | On Delete |
|--------|-------|-----------|
| `users` | `user_roles` | CASCADE |
| `roles` | `user_roles` | CASCADE |
| `roles` | `role_permissions` | CASCADE |
| `permissions` | `role_permissions` | CASCADE |
| `users` | `audit_logs` | RESTRICT |
| `patients` | `bills` | RESTRICT |
| `bills` | `bill_items` | CASCADE |
| `bills` | `payments` | CASCADE |
| `laboratory_tests` | `test_parameters` | CASCADE |
| `laboratory_tests` | `bill_items` | RESTRICT |
| `test_parameters` | `test_parameter_results` | RESTRICT |
| `test_organisms` | `culture_findings` | RESTRICT |
| `test_antibiotics` | `ast_results` | RESTRICT |
| `bill_items` | `specimens` | CASCADE |
| `specimens` | `test_results` | CASCADE |
| `test_results` | `test_parameter_results` | CASCADE |
| `test_results` | `culture_findings` | CASCADE |
| `culture_findings` | `ast_results` | CASCADE |
| `test_results` | `result_status_history` | SET NULL |
| `doctors` | `patients` | SET NULL |
| `departments` | `laboratory_tests` | SET NULL |
| `test_methods` | `laboratory_tests` | SET NULL |
| `test_sources` | `laboratory_tests` | SET NULL |
| `test_units` | `test_parameters` | SET NULL |

---

## Balance Calculation Logic

With `paidAmount` and `balanceAmount` removed from `bills`, the balance is computed dynamically:

```sql
SELECT 
  b.totalAmount,
  COALESCE(SUM(p.amount), 0) AS paidAmount,
  b.totalAmount - COALESCE(SUM(p.amount), 0) AS balanceAmount
FROM bills b
LEFT JOIN payments p ON p."billId" = b.id
WHERE b.id = :billId
GROUP BY b.id;
```

The `status` field (`UNPAID`, `PARTIAL`, `PAID`) is updated by the application layer based on this comparison.
