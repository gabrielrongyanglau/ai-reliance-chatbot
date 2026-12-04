import { getProblem, revealText } from "@/lib/problems";
import { bad, sameOrigin } from "@/lib/guard";

// "Show me the answer": returns the answer key's worked solution verbatim,
// so every participant who presses it sees identical text (no model call).
export async function POST(req: Request) {
  if (!sameOrigin(req)) return bad(403, "forbidden");
  const body = await req.json().catch(() => null);
  const p = getProblem(Number(body?.problemId));
  if (!p) return bad(400, "unknown problem");
  return Response.json({ text: revealText(p) });
}
