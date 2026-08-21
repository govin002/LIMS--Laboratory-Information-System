import { PrismaClient } from '@prisma/client';

/**
 * Targeted, non-destructive script that adds the superior **Superadmin** role
 * (all permissions) and allocates it to the admin user by default.
 *
 * Unlike the full `seed.ts`, this only touches RBAC — it does NOT touch
 * patients, bills, tests, or any other data, and it never deletes anything.
 * Safe to run on a live/production database.
 *
 * Run with: npm run seed:superadmin
 */
const prisma = new PrismaClient();

async function main() {
  console.log('🛡️  Adding Superadmin role...\n');

  // 1. Create/refresh the Superadmin role (system role — cannot be deleted/renamed)
  const role = await prisma.role.upsert({
    where: { name: 'Superadmin' },
    create: {
      name: 'Superadmin',
      description: 'Superior role — full system access (all permissions)',
      isSystem: true,
    },
    update: { description: 'Superior role — full system access (all permissions)' },
  });
  console.log(`  ✓ Role "Superadmin" (${role.id})`);

  // 2. Grant EVERY registered permission to Superadmin
  const allPermissions = await prisma.permission.findMany();
  let granted = 0;
  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
      create: { roleId: role.id, permissionId: perm.id },
      update: {},
    });
    granted++;
  }
  console.log(`  ✓ Granted ${granted} permissions to Superadmin`);

  // 3. Allocate Superadmin to the admin user by default (lookup by username)
  const adminUser = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (!adminUser) {
    throw new Error(
      'No user with username "admin" found. Create the admin user first (npm run seed) ' +
        'or pass a different username by editing this script.',
    );
  }
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: role.id } },
    create: { userId: adminUser.id, roleId: role.id },
    update: {},
  });
  console.log(`  ✓ Superadmin allocated to "${adminUser.username}" (${adminUser.email})`);

  console.log('\n✅ Done. Log in with the admin account — it now has the Superadmin role with every permission.');
}

main()
  .catch((e) => {
    console.error('❌ Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
