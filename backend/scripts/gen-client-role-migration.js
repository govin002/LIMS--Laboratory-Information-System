// 2026-09-27-0001-add-client-role.js -- add client-level role scoping
const { execFileSync } = require('child_process');
const path = require('path');

const migrationsDir = path.join(__dirname, '../prisma/migrations');
const schema = path.join(__dirname, '../prisma/schema.prisma');
const prismaBin = process.platform === 'win32' ? path.join(__dirname, '../node_modules/.bin/prisma.cmd') : path.join(__dirname, '../node_modules/.bin/prisma');
const shadowUrl = 'postgresql://lims:lims@127.0.0.1:5432/lims_db';

function sh(args, options = {}) {
  return execFileSync(prismaBin, args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], cwd: process.cwd(), ...options });
}

const script = `migrate diff --from-migrations ${migrationsDir} --to-schema-datasource ${schema} --shadow-database-url ${shadowUrl} --script`;
sh(['cmd', '/c', prismaBin, ...['migrate', 'diff', '--from-migrations', migrationsDir, '--to-schema-datasource', schema, '--shadow-database-url', shadowUrl, '--script']]);
console.log('Migration generated');
