# Frontend ↔ Backend Field Name Mismatches

## 1. Patient: `referredBy` → `refDoctor` ✅ FIXED
- **File:** `frontend/src/pages/PatientEntryPage.tsx`
- **Fix:** Added `refDoctor: formValues.referredBy || undefined` to patientData

## 2. Doctor: `contact` → `mobile` ✅ RESOLVED
- **Frontend field:** `mobile` ✅ (DoctorSettings.tsx form already uses `mobile`)
- **Backend DTO:** `mobile?: string` ✅
- **Backend Prisma model:** `mobile String?` ✅
- **Status:** No `contact` references remain across the full stack. Already fixed — no action needed.

## 3. Doctor: `address` ⚠️ PARTIALLY FIXED
- **Frontend field:** `address` (DoctorSettings.tsx form has an address TextArea)
- **Backend:** Prisma model had no `address` field → **I added `address String?` to the Prisma schema**
- **Backend service** already has `address?: string` in its type signature (correct)
- **Consequence:** Was being silently dropped; now fixed after adding the field to schema
- **Remaining:** Prisma migration needs to be generated

## All other endpoints checked — no mismatches found
- Tests (TestsPage.tsx) ✓
- Departments (DeptSettings.tsx) ✓
- Metadata (units, methods, sources, organisms, antibiotics) ✓
- Bills (CreateBillDto) ✓
- Results ✓
- Site settings ✓
- Users ✓
- RBAC ✓
