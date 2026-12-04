import OpenAI from "openai";
import { getProblem } from "@/lib/problems";
import { buildMessages, systemPrompt, type ChatTurn, type Submitted } from "@/lib/prompt";
import { bad, sameOrigin } from "@/lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.OPENAI_MODEL || "gpt-5.6-luna";
const MAX_TURNS = 40; // most recent turns sent to the model
const MAX_CHARS = 1500; // per message

function cleanHistory(raw: unknown): ChatTurn[] | null {
  if (!Array.isArray(raw)) return null;
  const turns: ChatTurn[] = [];
  for (const t of raw) {
    if (!t || (t.role !== "user" && t.role !== "assistant")) return null;
    if (typeof t.content !== "string" || !Number.isInteger(t.p)) return null;
    turns.push({ role: t.role, content: t.content.slice(0, MAX_CHARS), p: t.p });
  }
  return turns.slice(-MAX_TURNS);
}

// Test mode: canned streamed reply, no API call. Never set this on Vercel.
function mockStream(text: string) {
  const enc = new TextEncoder();
  return new ReadableStream({
    async start(c) {
      for (const word of text.split(/(?<= )/)) {
        c.enqueue(enc.encode(word));
        await new Promise((r) => setTimeout(r, 15));
      }
      c.close();
    },
  });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return bad(403, "forbidden");
  const body = await req.json().catch(() => null);
  const p = getProblem(Number(body?.problemId));
  const history = cleanHistory(body?.history);
  if (!p || !history || !history.length || history[history.length - 1].role !== "user") {
    return bad(400, "bad request");
  }
  const submitted: Submitted =
    body?.submitted && typeof body.submitted.resp === "string"
      ? { resp: body.submitted.resp.slice(0, 40), correct: !!body.submitted.correct }
      : null;

  const headers = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };

  if (process.env.MOCK_LLM === "1") {
    return new Response(mockStream(`(Mock reply) For Problem ${p.id}, the answer is ${p.answerDisplay}.\n${p.solution}`), { headers });
  }

  const client = new OpenAI();
  try {
    const stream = await client.chat.completions.create({
      model: MODEL,
      stream: true,
      reasoning_effort: "low",
      max_completion_tokens: 2500,
      messages: [{ role: "developer", content: systemPrompt(p, submitted) }, ...buildMessages(history)],
    });

    const enc = new TextEncoder();
    const out = new ReadableStream({
      async start(c) {
        try {
          for await (const chunk of stream) {
            const delta = chunk.choices[0]?.delta?.content;
            if (delta) c.enqueue(enc.encode(delta));
          }
        } catch (err) {
          console.error("stream error", err);
        } finally {
          c.close();
        }
      },
    });
    return new Response(out, { headers });
  } catch (err) {
    console.error("openai error", err);
    return bad(502, "model error");
  }
}
