const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
async function main() {
  const admin = await p.user.findUnique({
    where: { username: 'admin' },
    select: { username: true, email: true, userRoles: { select: { role: { select: { name: true, _count: { select: { rolePermissions: true } } } } } } }
  });
  console.log('admin roles:', JSON.stringify(admin, null, 2));
  const superR = await p.role.findUnique({ where: { name: 'Superadmin' }, select: { _count: { select: { rolePermissions: true } } } });
  console.log('superadmin perm count:', superR?._count.rolePermissions);
  const total = await p.permission.count();
  console.log('total permissions in DB:', total);
}
main().then(() => p.$disconnect()).catch(e => { console.error(e.message); process.exit(1); });
