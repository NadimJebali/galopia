// Loads the repo's one .env (see /.env.example) when it exists. Import this first.
// Variables already set (by CI or the tests) win over the file.
import { existsSync } from 'node:fs';

const file = new URL('../../../.env', import.meta.url); // from dist/ (or src/) up to the repo root
if (existsSync(file)) process.loadEnvFile(file);
