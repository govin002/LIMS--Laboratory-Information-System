# Query Profiling & Index Verification Guide

Run these `EXPLAIN ANALYZE` queries against your PostgreSQL database to verify the new indexes are being used effectively. Each query corresponds to a critical application code path.

> **How to use:** Connect to your database via `psql` or your SQL client and execute each query. Look for `Seq Scan` (bad — full table scan) vs `Index Scan` / `Bitmap Heap Scan` (good — index usage). The `Execution Time` value shows actual runtime in milliseconds.
>
> ⚠️ **IMPORTANT:** Some queries below use placeholder UUIDs like `'00000000-0000-0000-0000-000000000000'`. **Replace these with actual UUIDs from your database** before running. Running `EXPLAIN ANALYZE` with IDs that don't exist in the table produces misleading query plans (PostgreSQL will do a cheap PK scan knowing no rows match).

---

## 1. Dashboard — Aggregate Stats

**Source:** `backend/src/dashboard/dashboard.service.ts`

### 1a. Samples collected today
```sql
EXPLAIN ANALYZE
SELECT COUNT(*)
FROM "bill_items"
WHERE "collectedAt" >= '2026-07-11 00:00:00+05:45'
  AND "collectedAt" <= '2026-07-11 23:59:59+05:45';
```
**Expected:** `Index Scan using bill_items_collectedAt_idx`

### 1b. Today's revenue
```sql
EXPLAIN ANALYZE
SELECT SUM("totalAmount")
FROM "bills"
WHERE "billedAt" >= '2026-07-11 00:00:00+05:45'
  AND "billedAt" <= '2026-07-11 23:59:59+05:45';
```
**Expected:** `Index Scan using bills_status_billedAt_idx`

### 1c. Pending reports count
```sql
EXPLAIN ANALYZE
SELECT COUNT(*)
FROM "bill_items"
WHERE "status" IN ('collected', 'result_entered');
```
**Expected:** `Index Scan using bill_items_status_idx`

---

## 2. Patient Entry — Latest Patient ID Generation

**Source:** `backend/src/patients/patients.service.ts`

```sql
EXPLAIN ANALYZE
SELECT "patientId"
FROM "patients"
WHERE "patientId" LIKE '26%'
ORDER BY "patientId" DESC
LIMIT 1;
```
**Expected:** `Index Scan using patients_patientId_key` (unique index)

---

## 3. Patient Search — By Name/Mobile/Date

**Source:** `backend/src/patients/patients.service.ts`

### 3a. By date range (new patients today)
```sql
EXPLAIN ANALYZE
SELECT COUNT(*)
FROM "patients"
WHERE "createdAt" >= '2026-07-11 00:00:00+05:45'
  AND "createdAt" <= '2026-07-11 23:59:59+05:45';
```
**Expected:** `Index Scan using patients_createdAt_idx`

### 3b. By mobile number
```sql
EXPLAIN ANALYZE
SELECT "id", "patientId", "firstName", "lastName"
FROM "patients"
WHERE "mobile" = '9841234567';
```
**Expected:** `Index Scan using patients_mobile_idx`

### 3c. Sorted list (most recent first)
```sql
EXPLAIN ANALYZE
SELECT "id", "patientId", "firstName", "lastName", "createdAt"
FROM "patients"
ORDER BY "createdAt" DESC
LIMIT 20;
```
**Expected:** `Index Scan Backward using patients_createdAt_idx`

---

## 4. Patient History — Bills with Items

**Source:** `backend/src/patients/patients.service.ts` → `findOne(id)` with `include: { bills: { orderBy: { billedAt: 'desc' } } }`

```sql
EXPLAIN ANALYZE
SELECT "id", "billNo", "billedAt", "status", "totalAmount"
FROM "bills"
WHERE "patientId" = 'some-uuid-here'
ORDER BY "billedAt" DESC;
```
**Expected:** `Index Scan using bills_patientId_billedAt_idx` (note: satisfies both WHERE and ORDER BY in one pass)

---

## 5. Bills List (Light Mode — Most Used)

**Source:** `backend/src/bills/bills.service.ts` → `findAll(page, limit, light=true)`

```sql
EXPLAIN ANALYZE
SELECT "id", "billNo", "labNo", "patientId", "billedAt", "status"
FROM "bills"
ORDER BY "billedAt" DESC
LIMIT 50
OFFSET 0;
```
**Expected:** `Index Scan Backward using bills_status_billedAt_idx` (can also use the composite for sorting on prefix column)

---

## 6. Active Test Catalog

**Source:** `backend/src/tests/tests.service.ts` → `findActive()`

```sql
EXPLAIN ANALYZE
SELECT "id", "code", "name", "price", "departmentId"
FROM "laboratory_tests"
WHERE "isActive" = true
ORDER BY "name" ASC;
```
**Expected:** `Index Scan using laboratory_tests_isActive_name_idx` (satisfies both WHERE and ORDER BY in one pass)

---

## 7. Test Parameters for a Test

**Source:** `backend/src/tests/tests.service.ts` → `findAllParameters(testId)`

```sql
EXPLAIN ANALYZE
SELECT "id", "name", "unitId", "referenceRange", "sortOrder", "inputType"
FROM "test_parameters"
WHERE "testId" = 'some-test-uuid'
ORDER BY "sortOrder" ASC;
```
**Expected:** `Index Scan using test_parameters_testId_sortOrder_idx`

---

## 8. Staff List (Active Users)

**Source:** `backend/src/results/results.service.ts` → staff fetch

```sql
EXPLAIN ANALYZE
SELECT "id", "name", "username"
FROM "users"
WHERE "isActive" = true
ORDER BY "name" ASC;
```
**Expected:** `Index Scan using users_isActive_idx`

---

## 9. Result History for a Bill Item

**Source:** `backend/src/results/results.service.ts` → `getHistory(billItemId)`

```sql
EXPLAIN ANALYZE
SELECT "id", "fromStatus", "toStatus", "changedBy", "createdAt"
FROM "result_status_history"
WHERE "billItemId" = 'some-billitem-uuid'
ORDER BY "createdAt" ASC;
```
**Expected:** `Index Scan using result_status_history_billItemId_createdAt_idx`

---

## 10. Results by Patient (Latest Bills)

**Source:** `backend/src/results/results.service.ts` → `findByPatient(patientId)`

```sql
EXPLAIN ANALYZE
SELECT "b"."id", "b"."billNo", "b"."billedAt"
FROM "bills" "b"
WHERE "b"."patientId" = 'some-uuid'
ORDER BY "b"."billedAt" DESC
LIMIT 20;
```
**Expected:** `Index Scan using bills_patientId_billedAt_idx`

---

## Verifying Index Usage

### Check which indexes exist
```sql
SELECT
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;
```

### Check index size (disk usage)
```sql
SELECT
    relname AS index_name,
    pg_size_pretty(pg_relation_size(relid)) AS index_size
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY pg_relation_size(relid) DESC;
```

### Check if indexes are actually being used
```sql
SELECT
    schemaname,
    tablename,
    indexname,
    idx_scan AS number_of_scans,
    idx_tup_read AS tuples_read,
    idx_tup_fetch AS tuples_fetched
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;
```

### Find unused indexes (low scan count)
```sql
SELECT
    schemaname,
    tablename,
    indexname,
    idx_scan
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND idx_scan < 10
ORDER BY idx_scan ASC;
```

---

## Troubleshooting

**If an EXPLAIN shows `Seq Scan` instead of `Index Scan`:**
1. The table might be too small for PostgreSQL to bother with an index (typical for < 1000 rows).
2. Run `ANALYZE;` first to update table statistics: `ANALYZE table_name;`
3. Check if the query's WHERE clause matches the index column order exactly.
4. For composite indexes, the leading column must be in the WHERE clause.

**If the query still uses `Seq Scan` on a large table:**
```sql
-- Force index usage (temporary test only!)
SET enable_seqscan = OFF;
-- Then re-run your EXPLAIN ANALYZE
```
