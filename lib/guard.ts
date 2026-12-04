import "server-only";

// Basic protection for the API routes: only accept requests made by this
// app's own pages (same origin), so others cannot spend the API key.
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function bad(status: number, msg: string) {
  return Response.json({ error: msg }, { status });
}
