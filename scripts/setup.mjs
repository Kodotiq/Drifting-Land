import {loadEnvFile} from 'node:process';
import {existsSync,closeSync,openSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
if(existsSync('.env'))loadEnvFile('.env');
if(!process.env.DATABASE_URL)throw new Error('Copy .env.example to .env and configure DATABASE_URL first.');
if(process.env.DATABASE_URL==='file:./dev.db'&&!existsSync('prisma/dev.db'))closeSync(openSync('prisma/dev.db','a'));
execFileSync('npx',['prisma','db','push'],{stdio:'inherit',env:process.env});
execFileSync('node',['--import','tsx','prisma/seed.ts'],{stdio:'inherit',env:process.env});
