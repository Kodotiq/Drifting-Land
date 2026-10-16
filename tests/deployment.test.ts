import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, closeSync, openSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { compare } from 'bcryptjs';

test('deployment migrations and seeding preserve users and fleet settings across restarts', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'drifting-land-deploy-'));
  const databasePath = join(directory, 'test.db');
  closeSync(openSync(databasePath, 'a'));
  const env = {
    ...process.env,
    DATABASE_URL: `file:${databasePath}`,
    SEED_ADMIN_PHONE: '0919999999',
    SEED_ADMIN_PASSWORD: 'Disposable-test-only-2026!',
  };
  const db = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
  function initialize() {
    execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env, stdio: 'pipe' });
    execFileSync(process.execPath, ['--import', 'tsx', 'prisma/seed.ts'], { env, stdio: 'pipe' });
  }
  try {
    initialize();
    assert.equal(await db.kart.count(), 10);
    const admin = await db.user.findUniqueOrThrow({ where: { phone: env.SEED_ADMIN_PHONE } });
    assert.equal(admin.role, 'ADMIN');
    assert.ok(await compare(env.SEED_ADMIN_PASSWORD, admin.password!));
    await db.kart.update({ where: { kartNumber: 1 }, data: { isOperational: false, notes: 'Keep maintenance state across restart' } });
    await db.racePackage.update({where:{id:'sprint'},data:{price:47,isActive:false}});
    await db.operatingHours.update({where:{weekday:0},data:{opensAt:'12:00',closesAt:'18:00'}});
    await db.user.create({ data: { fullName: 'Persistence test customer', phone: '0919999998' } });
    initialize();
    assert.equal(await db.user.count(), 2);
    assert.equal(await db.kart.count(), 10);
    assert.equal((await db.kart.findUniqueOrThrow({ where: { kartNumber: 1 } })).isOperational, false);
    assert.equal(await db.user.count({ where: { id: admin.id, role: 'ADMIN' } }), 1);
    assert.equal((await db.racePackage.findUniqueOrThrow({where:{id:'sprint'}})).price,47);
    assert.equal((await db.racePackage.findUniqueOrThrow({where:{id:'sprint'}})).isActive,false);
    assert.equal((await db.operatingHours.findUniqueOrThrow({where:{weekday:0}})).opensAt,'12:00');
  } finally {
    await db.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('container startup rejects placeholder credentials before touching its database', () => {
  const directory = mkdtempSync(join(tmpdir(), 'drifting-land-invalid-'));
  const databasePath = join(directory, 'must-not-create.db');
  try {
    const result = spawnSync(process.execPath, [resolve('scripts/docker-start.mjs')], {
      env: { ...process.env, AUTH_SECRET: 'replace-with-a-placeholder-secret-at-least-32-chars', DATABASE_URL: `file:${databasePath}` },
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Set AUTH_SECRET/);
    assert.equal(existsSync(databasePath), false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
