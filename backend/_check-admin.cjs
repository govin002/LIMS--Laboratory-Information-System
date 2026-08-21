const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.user.findMany({
  select: { username: true, email: true, name: true, userRoles: { select: { role: { select: { name: true } } } } }
}).then(u => {
  console.log(JSON.stringify(u, null, 2));
  return p.$disconnect();
}).catch(e => { console.error(e.message); process.exit(1); });
