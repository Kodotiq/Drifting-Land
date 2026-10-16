import { mkdirSync, closeSync, openSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

function initialize() {
  const { AUTH_SECRET, AUTH_URL, DATABASE_URL, SEED_ADMIN_PHONE, SEED_ADMIN_PASSWORD } = process.env;
  if (!AUTH_SECRET || AUTH_SECRET.length < 32 || AUTH_SECRET.startsWith('replace-')) {
    throw new Error('Set AUTH_SECRET to a generated random secret of at least 32 characters.');
  }
  const url = AUTH_URL ? new URL(AUTH_URL) : null;
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Set AUTH_URL to the public http(s) URL configured in Dokploy Domains.');
  }
  const databasePath = DATABASE_URL?.startsWith('file:') ? DATABASE_URL.slice(5) : '';
  if (!isAbsolute(databasePath) || databasePath.includes('?')) {
    throw new Error('Container DATABASE_URL must be an absolute SQLite path, e.g. file:/data/drifting-land.db.');
  }
  if (!!SEED_ADMIN_PHONE !== !!SEED_ADMIN_PASSWORD) {
    throw new Error('Set both SEED_ADMIN_PHONE and SEED_ADMIN_PASSWORD, or leave both empty.');
  }
  if (SEED_ADMIN_PHONE && !/^\+?\d{9,15}$/.test(SEED_ADMIN_PHONE)) {
    throw new Error('SEED_ADMIN_PHONE must contain 9–15 digits, optionally prefixed with +.');
  }
  if (SEED_ADMIN_PASSWORD && (SEED_ADMIN_PASSWORD.length < 12 || SEED_ADMIN_PASSWORD.startsWith('replace-'))) {
    throw new Error('Use your own SEED_ADMIN_PASSWORD of at least 12 characters.');
  }

  mkdirSync(dirname(databasePath), { recursive: true });
  // Some Prisma/SQLite versions require an empty file to exist before the
  // first migration. Append mode preserves an existing production database.
  closeSync(openSync(databasePath, 'a', 0o600));
  console.log('Applying database migrations…');
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { stdio: 'inherit' });
  execFileSync(process.execPath, ['--import', 'tsx', 'prisma/seed.ts'], { stdio: 'inherit' });
}

try {
  initialize();
  // Do not pass bootstrap credentials into the long-lived web server.
  const serverEnvironment = { ...process.env };
  delete serverEnvironment.SEED_ADMIN_PHONE;
  delete serverEnvironment.SEED_ADMIN_PASSWORD;
  const server = spawn(process.execPath, ['server.js'], { stdio: 'inherit', env: serverEnvironment });
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, () => server.kill(signal));
  }
  server.on('error', error => { console.error(error.message); process.exit(1); });
  server.on('exit', code => process.exit(code ?? 1));
} catch (error) {
  console.error('Startup failed:', error instanceof Error ? error.message : error);
  process.exit(1);
}
