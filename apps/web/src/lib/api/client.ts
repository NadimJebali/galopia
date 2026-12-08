import 'server-only';
import createClient from 'openapi-fetch';
import type { components, paths } from './schema';

/**
 * The one way the web app talks to the API: typed from the API's OpenAPI description
 * (regenerate with `pnpm api:generate` after changing an endpoint).
 */
export const api = createClient<paths>({ baseUrl: process.env.API_URL ?? 'http://localhost:3001' });

export type ApiEvent = components['schemas']['Event'];
