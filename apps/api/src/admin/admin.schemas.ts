import { z } from 'zod';
import { ROLES } from '../auth/roles.js';

export const UserSearch = z.object({ q: z.string().trim().min(2).max(100) });
export type UserSearch = z.infer<typeof UserSearch>;

/** Roles an admin hands out; everyone is a fan already. */
export const GrantableRole = z.enum(ROLES.filter((r) => r !== 'fan') as ['rider', ...string[]]);

export const AdminUser = z
  .object({
    id: z.string(),
    name: z.string(),
    /** The email, or the phone number for accounts made with one. */
    contact: z.string(),
    roles: z.array(z.enum(ROLES)),
  })
  .meta({ id: 'AdminUser' });
export const AdminUserList = z.array(AdminUser);
export type AdminUser = z.infer<typeof AdminUser>;
