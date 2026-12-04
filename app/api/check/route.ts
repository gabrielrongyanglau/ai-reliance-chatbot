import { getProblem } from "@/lib/problems";
import { checkAnswer } from "@/lib/fraction";
import { bad, sameOrigin } from "@/lib/guard";

// Scores a submitted practice answer and returns the worked solution.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return bad(403, "forbidden");
  const body = await req.json().catch(() => null);
  const p = getProblem(Number(body?.problemId));
  const resp = typeof body?.resp === "string" ? body.resp : "";
  if (!p) return bad(400, "unknown problem");

  const result = checkAnswer(resp, p.answer);
  if (!result.valid) return Response.json({ valid: false });
  return Response.json({
    valid: true,
    correct: result.correct,
    simplest: result.simplest,
    answerDisplay: p.answerDisplay,
    solution: p.solution,
  });
}
