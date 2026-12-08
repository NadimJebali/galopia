// Writes the API's OpenAPI description to apps/api/openapi.json (committed), which the web
// app's typed client is generated from. Run with `pnpm api:generate` at the repo root.
import './load-env.js';
import { writeFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildOpenApiDocument, configureApp } from './configure-app.js';

const app = configureApp(
  await NestFactory.create(AppModule, { logger: ['error'], bodyParser: false }),
);
const file = new URL('../openapi.json', import.meta.url);
writeFileSync(file, `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`);
await app.close();
console.log(`Wrote ${file.pathname}`);
