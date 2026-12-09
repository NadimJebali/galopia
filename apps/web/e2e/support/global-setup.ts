import { execFileSync } from 'node:child_process';
import { E2E_DATABASE_URL } from './env';

/**
 * Creates and migrates galopia_e2e, then loads the sample events. What earlier runs made is
 * cleared, so tests that count or describe the samples see only them, as are code requests:
 * they all come from this machine's address, which allows ten an hour.
 */
export default function setup() {
  const env = { ...process.env, DATABASE_URL: E2E_DATABASE_URL };
  execFileSync('pnpm', ['--filter', '@galopia/db', 'exec', 'prisma', 'migrate', 'deploy'], {
    env,
    stdio: 'ignore',
  });
  execFileSync('pnpm', ['--filter', '@galopia/db', 'seed'], { env, stdio: 'ignore' });
  execFileSync('pnpm', ['--filter', '@galopia/db', 'exec', 'prisma', 'db', 'execute', '--stdin'], {
    env,
    input: [
      'DELETE FROM "PhoneCodeRequest";',
      // Timing records hold on to their competitions, so they go first.
      'DELETE FROM "GateRecord" WHERE "competitionId" IN (SELECT c.id FROM "Competition" c JOIN "Event" e ON e.id = c."eventId" WHERE NOT e."isSample");',
      'DELETE FROM "Event" WHERE NOT "isSample";', // with their competitions and entries
      'DELETE FROM "Horse" WHERE NOT "isSample";',
      'DELETE FROM "Rider" WHERE NOT "isSample";',
      'DELETE FROM "Club" WHERE NOT "isSample";',
    ].join('\n'),
    stdio: ['pipe', 'ignore', 'ignore'],
  });
}
