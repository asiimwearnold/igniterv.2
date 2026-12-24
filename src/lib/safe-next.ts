/**
 * Validates a `?next=` redirect target. Returns it only when it is a plain
 * same-origin path ("/account", "/cart?x=1"), so `next` can never become an
 * open redirect. Rejects:
 *  - protocol-relative URLs  ("//evil.com")
 *  - backslash variants      ("/\evil.com", "/\\evil.com")
 *  - absolute URLs           ("https://evil.com")
 *  - control characters / backslashes anywhere in the value
 */
export function safeNextPath(
  next: string | null | undefined,
  fallback: string | null = null,
): string | null {
  if (!next) return fallback;
  const value = next.trim();
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return fallback;
  try {
    const parsed = new URL(value, "http://igniterv.local");
    if (parsed.origin !== "http://igniterv.local") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
