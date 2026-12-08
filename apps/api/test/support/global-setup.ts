// Runs once before the API tests: creates galopia_test if needed and applies the migrations.
import { execFileSync } from 'node:child_process';
import { TEST_DATABASE_URL } from './test-database.js';

export default function setup() {
  execFileSync('pnpm', ['--filter', '@galopia/db', 'exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'ignore',
  });
}
