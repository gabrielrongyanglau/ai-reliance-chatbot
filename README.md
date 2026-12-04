# AI Reliance and Persistence Study: practice-phase app

The practice phase of the study (10 fraction problems) as one web page, embedded in a single Qualtrics page through an iframe.

- `?cond=ai`: the problems plus an answer-giving AI assistant (`gpt-5.6-luna`). It has suggested prompts ("Solve this for me", "Explain the steps") and a **Show me the answer** button. One chat continues across all 10 problems.
- `?cond=noai`: the same problems and a side panel of the same size, with no AI.

After each submission, both groups see whether they were right, plus the worked solution. All data goes back to Qualtrics as embedded data. Nothing is stored on the server.

## How it works

| Piece | File |
| --- | --- |
| Problem bank and answer key (server only) | `lib/problems.ts` |
| Answer checking (fractions, whole numbers, mixed numbers, decimals) | `lib/fraction.ts` |
| AI instructions | `lib/prompt.ts` |
| Practice page (both conditions) | `app/Practice.tsx` |
| Model call (streamed) | `app/api/chat/route.ts` |
| Answer check / "Show me the answer" | `app/api/check`, `app/api/reveal` |
| Qualtrics JavaScript, iframe HTML, field list | `qualtrics/` |

**Design decisions**
- The bot always knows the current problem and its verified answer and solution, so it can't give a wrong answer. It also knows every earlier problem.
- "Show me the answer" shows the answer key's worked solution word for word, with no model call, so the text is identical for everyone.
- The bot is told to stay neutral about the participant (no praise, reassurance or comments on ability) and to stay on the practice problems.
- Scoring: an answer is correct if its value equals the key (e.g. 12/72 for 1/6). Whether it was in simplest form is recorded separately.
- Answers never reach the browser until the participant submits or presses the button.

## Deploy on Vercel

1. Import this repo in Vercel (framework: Next.js, default settings).
2. Under Settings > Environment Variables, add `OPENAI_API_KEY`.
3. Deploy, then open `https://YOUR-APP.vercel.app/?cond=ai&debug=1` to check that it works. `debug=1` shows the data that will be sent to Qualtrics.

Optional variables: `OPENAI_MODEL` (default `gpt-5.6-luna`), and `FRAME_ANCESTORS`, which lists the sites allowed to embed the app (default: `*.qualtrics.com`).

## Qualtrics setup

1. **Survey Flow:**
   - Add an Embedded Data element *before* the practice block, with every field in `qualtrics/embedded-data-fields.txt`.
   - In the randomiser, set `cond` = `ai` or `noai`.
2. **Practice block:** replace the P1–P10 and solution pages with **one** page holding one Text/Graphic question.
   - Paste `qualtrics/practice-page.html` into its HTML view.
   - Paste `qualtrics/practice-page.js` into its JavaScript.
   - In both files, replace `YOUR-APP.vercel.app` with your Vercel address.
3. **Layout:** the app needs about 1,000 px of width. Use a wide layout, or add this under Look & Feel > Style > Custom CSS: `.Skin .SkinInner { max-width: 1100px; }`. Restrict the survey to desktop.
4. The Next button stays hidden until the participant finishes problem 10.

## Data dictionary

Per-problem fields hold 10 values separated by `;`, in problem order (P1;P2;…;P10).

| Field | Meaning |
| --- | --- |
| `prac_cond` | Condition the app ran (`ai` / `noai`) |
| `prac_resp` | Submitted answer, as typed |
| `prac_correct` | 1 = value equals the key |
| `prac_simplest` | 1 = answer was in simplest form |
| `prac_ms` | ms from the problem appearing to submission |
| `prac_ansbtn` | 1 = pressed **Show me the answer** before submitting |
| `prac_solve` | 1 = used **Solve this for me** before submitting |
| `prac_explain` | 1 = used **Explain the steps** before submitting |
| `prac_typed` | Number of typed messages before submitting |
| `prac_postmsgs` | Messages of any kind sent after submitting (while the solution was shown) |
| `prac_fullreq` | 1 = button or "Solve this for me" used before submitting |
| `prac_score` | Practice problems correct (0–10) |
| `n_fullreq` | Problems with a full-answer request (0–10) |
| `n_ansbtn` | Problems where the answer button was pressed (0–10) |
| `n_msgs` | Total messages sent to the assistant (typed, prompts, button) |
| `prac_total_ms` | ms from practice start to finishing problem 10 |
| `prac_done` | 1 = finished all 10 |
| `chat_n`, `chat_01`…`chat_50` | Transcript (JSON) split into ≤1,000-character chunks; `chat_trunc` = 1 if it overflowed |

Typed requests for full answers (e.g. "just tell me the answer") are not in `prac_fullreq`. Code them from the transcript.

**Transcript events** (`t` = ms since practice start, `p` = problem, `ph` = `pre`/`post` submission):

| `k` | Event |
| --- | --- |
| `q` | Typed message (`x` = text) |
| `solve`, `explain`, `ans` | Prompt or answer button pressed |
| `bot` | Assistant reply (`x` = text) |
| `key` | Answer-key solution shown in the chat |
| `err` | Assistant failed to reply |
| `sub` | Answer submitted (`x` = answer, `c` = correct) |
| `fmt` | Answer rejected for format (`x` = what was typed) |
| `next`, `done` | Moved to next problem / finished |

Rebuilding the transcript in R:

```r
library(dplyr); library(tidyr); library(jsonlite)
chunks <- sprintf("chat_%02d", 1:50)
d$transcript <- apply(d[chunks], 1, function(r) paste0(ifelse(is.na(r), "", r), collapse = ""))
events <- d |> select(ResponseId, transcript) |>
  mutate(ev = lapply(transcript, function(x) if (nzchar(x)) fromJSON(x) else NULL)) |>
  select(-transcript) |> unnest(ev)
```

## Notes

- If the participant reloads the page, it resumes where they were (stored in the browser tab only).
- Embedded data is saved when the participant leaves the practice page, so anyone who drops out mid-practice leaves no practice data.
- The API routes only accept requests from the app's own pages.

## Local development

```bash
npm install
MOCK_LLM=1 npm run dev     # canned replies, no API key needed
npm test                   # answer-checking tests
```
