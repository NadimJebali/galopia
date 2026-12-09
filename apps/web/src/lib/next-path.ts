/**
 * Where to go after signing in: a path on this site from the address (`?next=/officials`),
 * or the home page. Anything else, such as another site's address, is ignored.
 */
export const nextPath = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : '/');
