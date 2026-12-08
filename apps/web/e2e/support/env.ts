// Browser tests run the real API against their own database, galopia_e2e, seeded with the
// sample events (dates relative to today). The API tests use galopia_test, so the two never clash.
import path from 'node:path';
import { config } from 'dotenv';

config({ path: path.resolve(__dirname, '../../../../.env'), quiet: true });

const base = process.env.DATABASE_URL ?? 'postgresql://galopia:galopia@localhost:5432/galopia';
const url = new URL(base);
url.pathname = '/galopia_e2e';

export const E2E_DATABASE_URL = url.toString();
export const WEB_PORT = 3100;
export const API_PORT = 3102;
