/**
 * Is this request arriving on the dedicated admin hostname?
 *
 * A server-side rewrite cannot solve this. Vercel can rewrite the *internal*
 * path, but the browser URL stays "/", and React Router routes on the browser
 * URL — so the shop renders no matter what the rewrite says. The split has to
 * happen in the client.
 */
export const isAdminHost = (): boolean =>
  typeof window !== 'undefined' && /^admin\./i.test(window.location.hostname)

/**
 * Prefix for every admin link.
 *   admin.example.com  -> ''        (panel lives at the root)
 *   example.com        -> '/admin'  (panel lives under a path)
 */
export const ADMIN_BASE = isAdminHost() ? '' : '/admin'

/** Build an admin URL that is correct on either hostname. */
export const adminPath = (p: string) => `${ADMIN_BASE}/${p.replace(/^\//, '')}`
