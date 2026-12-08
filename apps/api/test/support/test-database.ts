// The API tests use their own database, galopia_test, on the Docker Postgres.
import { config } from 'dotenv';

config({ path: new URL('../../../../.env', import.meta.url).pathname, quiet: true });

const base = process.env.DATABASE_URL;
if (!base) throw new Error('DATABASE_URL is not set: copy .env.example to .env');

const url = new URL(base);
url.pathname = '/galopia_test';
export const TEST_DATABASE_URL = url.toString();
