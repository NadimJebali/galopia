import { execFileSync } from 'node:child_process';
import { E2E_DATABASE_URL } from './env';

/** Creates and migrates galopia_e2e, then loads the sample events. */
export default function setup() {
  const env = { ...process.env, DATABASE_URL: E2E_DATABASE_URL };
  execFileSync('pnpm', ['--filter', '@galopia/db', 'exec', 'prisma', 'migrate', 'deploy'], {
    env,
    stdio: 'ignore',
  });
  execFileSync('pnpm', ['--filter', '@galopia/db', 'seed'], { env, stdio: 'ignore' });
}
