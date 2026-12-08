import type { components } from './api/schema';

export type Role = components['schemas']['AdminUser']['roles'][number];

/** Roles are one comma-separated string on the session, e.g. "fan,organiser". */
export const hasRole = (stored: string | null | undefined, role: Role) =>
  (stored ?? '').split(',').includes(role);
