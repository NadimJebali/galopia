/** Everyone is a fan; the other roles are added to it. */
export const ROLES = ['fan', 'rider', 'owner', 'organiser', 'official', 'admin'] as const;
export type Role = (typeof ROLES)[number];

/**
 * Roles are stored on the user as one comma-separated string ("fan,organiser"), the form
 * Better Auth's session carries and the @Roles() guard reads.
 */
export const parseRoles = (stored: string): Role[] =>
  ROLES.filter((role) => stored.split(',').includes(role));

export const withRole = (stored: string, role: Role) =>
  ROLES.filter((r) => r === role || parseRoles(stored).includes(r)).join(',');

export const withoutRole = (stored: string, role: Role) =>
  parseRoles(stored)
    .filter((r) => r !== role)
    .join(',') || 'fan';
