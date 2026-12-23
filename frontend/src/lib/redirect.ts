/**
 * Where to go after signing in. Only same-site paths are honoured, so a crafted
 * `?next=https://evil.example` or `//evil.example` link cannot send a freshly
 * signed-in user to another site.
 */
export function safeNextPath(next: string | null | undefined, fallback = '/dashboard'): string {
  if (!next) return fallback
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  if (next.startsWith('/login')) return fallback
  return next
}

/** Paths served by Django rather than the single-page app */
export function isServerPath(path: string) {
  return path === '/admin' || path.startsWith('/admin/')
}
