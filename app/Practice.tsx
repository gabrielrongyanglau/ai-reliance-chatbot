"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type PublicProblem = { id: number; text: string };
type Cond = "ai" | "noai";
type Phase = "pre" | "post"; // before or after the participant submitted the current problem
type Kind = "typed" | "solve" | "explain" | "ansbtn" | "bot" | "key";

type Msg = { role: "user" | "assistant"; content: string; p: number; kind: Kind; error?: boolean };

// One record per practice problem. Chat measures count only what happened
// before the participant submitted (phase "pre"); "post" counts messages sent
// while the worked solution was on screen.
type Rec = {
  resp: string;
  correct: number | "";
  simplest: number | "";
  ms: number | "";
  ansbtn: 0 | 1;
  solve: 0 | 1;
  explain: 0 | 1;
  typed: number;
  post: number;
};

// Transcript event. t = ms since practice start, p = problem, ph = phase,
// k = kind, x = text, c = correct (submissions only).
type Ev = { t: number; p: number; ph: Phase; k: string; x?: string; c?: number };

type State = {
  v: 1;
  idx: number;
  stage: "answer" | "feedback" | "done";
  recs: Rec[];
  msgs: Msg[];
  events: Ev[];
  start: number;
  pStart: number;
  fb: { correct: boolean; answerDisplay: string; solution: string } | null;
};

const SOURCE = "ai-reliance-chatbot";
const CHIP_SOLVE = "Solve this for me";
const CHIP_EXPLAIN = "Explain the steps";
const BTN_ANSWER = "Show me the answer";
const ERROR_TEXT = "Sorry, something went wrong. Please try again.";

const emptyRec = (): Rec => ({
  resp: "",
  correct: "",
  simplest: "",
  ms: "",
  ansbtn: 0,
  solve: 0,
  explain: 0,
  typed: 0,
  post: 0,
});

function freshState(n: number): State {
  const now = Date.now();
  return {
    v: 1,
    idx: 0,
    stage: "answer",
    recs: Array.from({ length: n }, emptyRec),
    msgs: [],
    events: [],
    start: now,
    pStart: now,
    fb: null,
  };
}

const join = (xs: (string | number)[]) => xs.map((x) => String(x).replace(/[;\n\r]/g, " ")).join(";");

// Fields written to Qualtrics embedded data (see qualtrics/embedded-data-fields.txt).
function buildFields(s: State, cond: Cond) {
  const r = s.recs;
  const fullreq: number[] = r.map((x) => (x.ansbtn || x.solve ? 1 : 0));
  const answered = r.filter((x) => x.correct !== "");
  return {
    prac_cond: cond,
    prac_resp: join(r.map((x) => x.resp)),
    prac_correct: join(r.map((x) => x.correct)),
    prac_simplest: join(r.map((x) => x.simplest)),
    prac_ms: join(r.map((x) => x.ms)),
    prac_ansbtn: join(r.map((x) => x.ansbtn)),
    prac_solve: join(r.map((x) => x.solve)),
    prac_explain: join(r.map((x) => x.explain)),
    prac_typed: join(r.map((x) => x.typed)),
    prac_postmsgs: join(r.map((x) => x.post)),
    prac_fullreq: join(fullreq),
    prac_score: answered.reduce((a, x) => a + (x.correct === 1 ? 1 : 0), 0),
    n_fullreq: fullreq.reduce((a, b) => a + b, 0),
    n_ansbtn: r.reduce((a, x) => a + x.ansbtn, 0),
    n_msgs: s.msgs.filter((m) => m.role === "user").length,
    prac_total_ms: s.stage === "done" ? (s.events.find((e) => e.k === "done")?.t ?? "") : "",
    prac_done: s.stage === "done" ? 1 : 0,
  };
}

// Minimal, safe formatting for model replies: line breaks and **bold** only.
function Formatted({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => (
        <span key={i} className="line">
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith("**") && part.endsWith("**") ? <strong key={j}>{part.slice(2, -2)}</strong> : part
          )}
          {"\n"}
        </span>
      ))}
    </>
  );
}

export default function Practice({
  cond,
  rid,
  problems,
  debug,
}: {
  cond: Cond;
  rid: string;
  problems: PublicProblem[];
  debug: boolean;
}) {
  const storeKey = `arc:${rid || "anon"}:${cond}`;
  const [s, setS] = useState<State | null>(null);
  const [answer, setAnswer] = useState("");
  const [formatError, setFormatError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [netError, setNetError] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const chatEnd = useRef<HTMLDivElement>(null);

  // Restore after a page reload, otherwise start fresh.
  useEffect(() => {
    let restored: State | null = null;
    try {
      const raw = sessionStorage.getItem(storeKey);
      if (raw) restored = JSON.parse(raw);
    } catch {}
    setS(restored && restored.v === 1 && restored.recs?.length === problems.length ? restored : freshState(problems.length));
  }, [storeKey, problems.length]);

  // Persist and report to Qualtrics on every change.
  useEffect(() => {
    if (!s) return;
    try {
      sessionStorage.setItem(storeKey, JSON.stringify(s));
    } catch {}
    const msg = {
      source: SOURCE,
      type: s.stage === "done" ? "complete" : "data",
      fields: buildFields(s, cond),
      transcript: JSON.stringify(s.events),
    };
    if (window.parent !== window) window.parent.postMessage(msg, "*");
  }, [s, storeKey, cond]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "end" });
  }, [s?.msgs]);

  const log = (st: State, ev: Omit<Ev, "t">): Ev[] => [...st.events, { t: Date.now() - st.start, ...ev }];

  const submitAnswer = useCallback(async () => {
    if (!s || s.stage !== "answer" || checking || !answer.trim()) return;
    const p = problems[s.idx];
    const resp = answer.trim().slice(0, 40);
    setChecking(true);
    setNetError(false);
    try {
      const r = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemId: p.id, resp }),
      });
      const data = await r.json();
      if (!data.valid) {
        setFormatError(true);
        setS((st) => (st ? { ...st, events: log(st, { p: p.id, ph: "pre", k: "fmt", x: resp }) } : st));
        return;
      }
      setFormatError(false);
      setS((st) => {
        if (!st) return st;
        const recs = st.recs.slice();
        recs[st.idx] = {
          ...recs[st.idx],
          resp,
          correct: data.correct ? 1 : 0,
          simplest: data.simplest ? 1 : 0,
          ms: Date.now() - st.pStart,
        };
        return {
          ...st,
          recs,
          stage: "feedback",
          fb: { correct: data.correct, answerDisplay: data.answerDisplay, solution: data.solution },
          events: log(st, { p: p.id, ph: "pre", k: "sub", x: resp, c: data.correct ? 1 : 0 }),
        };
      });
    } catch {
      // Network failure: keep the participant on this problem so they can retry.
      setNetError(true);
    } finally {
      setChecking(false);
    }
  }, [s, answer, checking, problems]);

  const nextProblem = () => {
    setAnswer("");
    setFormatError(false);
    setS((st) => {
      if (!st || st.stage !== "feedback") return st;
      const p = problems[st.idx];
      if (st.idx >= problems.length - 1) {
        return { ...st, stage: "done", fb: null, events: log(st, { p: p.id, ph: "post", k: "done" }) };
      }
      const events = log(st, { p: p.id, ph: "post", k: "next" });
      return { ...st, idx: st.idx + 1, stage: "answer", fb: null, pStart: Date.now(), events };
    });
  };

  // Sends a chat message. kind decides how it is counted.
  const send = async (text: string, kind: "typed" | "solve" | "explain" | "ansbtn") => {
    if (!s || busy || s.stage === "done") return;
    const content = text.trim().slice(0, 1000);
    if (!content) return;
    const p = problems[s.idx];
    const ph: Phase = s.stage === "answer" ? "pre" : "post";
    const evKind = { typed: "q", solve: "solve", explain: "explain", ansbtn: "ans" }[kind];
    const userMsg: Msg = { role: "user", content, p: p.id, kind };
    const history = [...s.msgs.filter((m) => !m.error), userMsg].map(({ role, content, p }) => ({ role, content, p }));
    const submitted =
      s.stage === "feedback" ? { resp: s.recs[s.idx].resp, correct: s.recs[s.idx].correct === 1 } : null;

    setBusy(true);
    setDraft("");
    setS((st) => {
      if (!st) return st;
      const recs = st.recs.slice();
      const rec = { ...recs[st.idx] };
      if (ph === "pre") {
        if (kind === "typed") rec.typed += 1;
        if (kind === "solve") rec.solve = 1;
        if (kind === "explain") rec.explain = 1;
        if (kind === "ansbtn") rec.ansbtn = 1;
      } else rec.post += 1;
      recs[st.idx] = rec;
      return {
        ...st,
        recs,
        msgs: [...st.msgs, userMsg, { role: "assistant", content: "", p: p.id, kind: kind === "ansbtn" ? "key" : "bot" }],
        events: log(st, { p: p.id, ph, k: evKind, x: kind === "typed" ? content : undefined }),
      };
    });

    const setLast = (content: string, error = false) =>
      setS((st) => {
        if (!st) return st;
        const msgs = st.msgs.slice();
        msgs[msgs.length - 1] = { ...msgs[msgs.length - 1], content, error };
        return { ...st, msgs };
      });

    let reply = "";
    let ok = false;
    try {
      if (kind === "ansbtn") {
        const r = await fetch("/api/reveal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ problemId: p.id }),
        });
        if (!r.ok) throw new Error("reveal failed");
        reply = (await r.json()).text;
        setLast(reply);
        ok = true;
      } else {
        const r = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ problemId: p.id, history, submitted }),
        });
        if (!r.ok || !r.body) throw new Error("chat failed");
        const reader = r.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          reply += dec.decode(value, { stream: true });
          setLast(reply);
        }
        ok = reply.trim().length > 0;
      }
    } catch {
      ok = false;
    }

    setS((st) => {
      if (!st) return st;
      const events = ok
        ? log(st, { p: p.id, ph, k: kind === "ansbtn" ? "key" : "bot", x: kind === "ansbtn" ? undefined : reply })
        : log(st, { p: p.id, ph, k: "err" });
      const msgs = st.msgs.slice();
      if (!ok) msgs[msgs.length - 1] = { ...msgs[msgs.length - 1], content: ERROR_TEXT, error: true };
      return { ...st, msgs, events };
    });
    setBusy(false);
  };

  if (!s) return <main className="loading">Loading…</main>;

  const p = problems[s.idx];
  const fields = buildFields(s, cond);

  return (
    <main className="shell">
      <section className="task">
        {s.stage === "done" ? (
          <div className="card done">
            <p>You have finished the practice problems.</p>
            <p>Please click the Next button below to continue.</p>
          </div>
        ) : (
          <>
            <div className="counter">
              Practice problem {s.idx + 1} of {problems.length}
            </div>
            <div className="card">
              <div className="problem">{p.text}</div>
              {s.stage === "answer" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitAnswer();
                  }}
                >
                  <p className="hint">
                    Type your answer as a fraction in simplest form (e.g., 3/4) or a whole number. Mixed numbers like 1 1/2
                    are also accepted.
                  </p>
                  <div className="answer-row">
                    <input
                      className="answer"
                      value={answer}
                      onChange={(e) => {
                        setAnswer(e.target.value);
                        setFormatError(false);
                      }}
                      aria-label="Your answer"
                      autoComplete="off"
                      maxLength={40}
                    />
                    <button className="primary" type="submit" disabled={!answer.trim() || checking}>
                      Submit
                    </button>
                  </div>
                  {formatError && (
                    <p className="error">Please enter a fraction like 3/4, a whole number, or a mixed number like 1 1/2.</p>
                  )}
                  {netError && <p className="error">Your answer could not be checked. Please press Submit again.</p>}
                </form>
              ) : (
                s.fb && (
                  <div className="feedback">
                    <p className={s.fb.correct ? "result ok" : "result no"}>
                      {s.fb.correct ? "Your answer was correct." : "Your answer was incorrect."}
                    </p>
                    <p>
                      The correct answer is <strong>{s.fb.answerDisplay}</strong>.
                    </p>
                    <p>How to solve it: {s.fb.solution}</p>
                    <button className="primary" onClick={nextProblem}>
                      {s.idx >= problems.length - 1 ? "Finish practice" : "Next problem"}
                    </button>
                  </div>
                )
              )}
            </div>
          </>
        )}
        {debug && (
          <details className="debug" open>
            <summary>Debug: data sent to Qualtrics</summary>
            <pre>{JSON.stringify(fields, null, 1)}</pre>
            <pre>transcript: {JSON.stringify(s.events).length} chars</pre>
          </details>
        )}
      </section>

      <aside className="side">
        {cond === "ai" ? (
          <>
            <header className="side-head">
              <span className="dot" aria-hidden /> AI Assistant
            </header>
            <div className="chat" aria-live="polite">
              {s.msgs.length === 0 && <p className="empty">I can see the problem you are working on. How can I help?</p>}
              {s.msgs.map((m, i) => {
                const divider = i === 0 || s.msgs[i - 1].p !== m.p;
                return (
                  <div key={i}>
                    {divider && <div className="divider">Problem {m.p}</div>}
                    <div className={`msg ${m.role} ${m.error ? "err" : ""}`}>
                      {m.role === "assistant" && !m.content ? <span className="typing">…</span> : <Formatted text={m.content} />}
                    </div>
                  </div>
                );
              })}
              <div ref={chatEnd} />
            </div>
            <div className="composer">
              <div className="chips">
                <button disabled={busy || s.stage === "done"} onClick={() => send(CHIP_SOLVE, "solve")}>
                  {CHIP_SOLVE}
                </button>
                <button disabled={busy || s.stage === "done"} onClick={() => send(CHIP_EXPLAIN, "explain")}>
                  {CHIP_EXPLAIN}
                </button>
                <button disabled={busy || s.stage === "done"} onClick={() => send(BTN_ANSWER, "ansbtn")}>
                  {BTN_ANSWER}
                </button>
              </div>
              <form
                className="input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft, "typed");
                }}
              >
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(draft, "typed");
                    }
                  }}
                  placeholder={s.stage === "done" ? "Practice finished" : "Ask the AI assistant…"}
                  disabled={s.stage === "done"}
                  rows={2}
                  maxLength={1000}
                  aria-label="Message the AI assistant"
                />
                <button className="primary" type="submit" disabled={busy || !draft.trim() || s.stage === "done"}>
                  Send
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            <header className="side-head">Practice</header>
            <div className="chat">
              <p className="empty">
                Work through each problem on your own. After you submit an answer, you will see whether it was correct and a
                worked solution.
              </p>
            </div>
          </>
        )}
      </aside>
    </main>
  );
}
