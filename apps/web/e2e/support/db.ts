// Direct access to galopia_e2e, for arranging what the app has no screen for yet.
import { Pool } from 'pg';
import { E2E_DATABASE_URL } from './env';

export const db = new Pool({ connectionString: E2E_DATABASE_URL, max: 2 });
