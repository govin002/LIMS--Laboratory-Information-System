-- DropForeignKey
ALTER TABLE "department_signatories" DROP CONSTRAINT "department_signatories_userId_fkey";

-- DropForeignKey
ALTER TABLE "department_signatories" DROP CONSTRAINT "department_signatories_departmentId_fkey";

-- DropTable
DROP TABLE "department_signatories";
