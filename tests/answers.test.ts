import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAnswer, parseAnswer } from "../lib/fraction.ts";
import { PROBLEMS } from "../lib/problems.ts";

// Tiny exact-fraction evaluator, used to check the answer key independently.
type Q = [bigint, bigint];
const g = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : g(b, a % b));
const red = ([n, d]: Q): Q => {
  const k = g(n, d) * (d < 0n ? -1n : 1n);
  return [n / k, d / k];
};
const add = (a: Q, b: Q) => red([a[0] * b[1] + b[0] * a[1], a[1] * b[1]]);
const sub = (a: Q, b: Q) => red([a[0] * b[1] - b[0] * a[1], a[1] * b[1]]);
const mul = (a: Q, b: Q) => red([a[0] * b[0], a[1] * b[1]]);
const div = (a: Q, b: Q) => red([a[0] * b[1], a[1] * b[0]]);
const f = (s: string): Q => {
  const p = parseAnswer(s)!;
  return red([p.num, p.den]);
};

function evaluate(expr: string): Q {
  const toks = expr
    .replace(/(\d+) (\d+\/\d+)/g, "($1+$2)")
    .replace(/−/g, "-")
    .replace(/×/g, "*")
    .replace(/÷/g, ":")
    .match(/\d+\/\d+|\d+|[-+*:()]/g)!;
  let i = 0;
  const atom = (): Q => {
    const t = toks[i++];
    if (t === "(") {
      const v = sum();
      i++;
      return v;
    }
    return f(t);
  };
  const prod = (): Q => {
    let v = atom();
    while (toks[i] === "*" || toks[i] === ":") v = toks[i++] === "*" ? mul(v, atom()) : div(v, atom());
    return v;
  };
  const sum = (): Q => {
    let v = prod();
    while (toks[i] === "+" || toks[i] === "-") v = toks[i++] === "+" ? add(v, prod()) : sub(v, prod());
    return v;
  };
  return sum();
}

test("answer key matches the arithmetic problems (P1-P8)", () => {
  for (const p of PROBLEMS.slice(0, 8)) {
    assert.deepEqual(evaluate(p.text), f(p.answer), `Problem ${p.id}`);
  }
});

test("answer key matches the word problems (P9, P10)", () => {
  const left = sub(f("2/3"), mul(f("2/5"), f("2/3"))); // Mei
  assert.deepEqual(left, f(PROBLEMS[8].answer));
  const art = add(mul(f("3/5"), f("2/3")), mul(f("2/5"), f("1/4"))); // class
  assert.deepEqual(art, f(PROBLEMS[9].answer));
});

test("display answers agree with the key", () => {
  for (const p of PROBLEMS) {
    for (const alt of p.answerDisplay.replace(/[()]/g, "").split(" or ")) {
      assert.equal(checkAnswer(alt, p.answer).valid && checkAnswer(alt, p.answer).correct, true, `${p.id}: ${alt}`);
    }
  }
});

test("accepted formats and equivalent values", () => {
  assert.deepEqual(checkAnswer("1/6", "1/6"), { valid: true, correct: true, simplest: true });
  assert.deepEqual(checkAnswer("12/72", "1/6"), { valid: true, correct: true, simplest: false });
  assert.deepEqual(checkAnswer(" 13 / 12 ", "13/12"), { valid: true, correct: true, simplest: true });
  assert.deepEqual(checkAnswer("1 1/12", "13/12"), { valid: true, correct: true, simplest: true });
  assert.deepEqual(checkAnswer("1 2/24", "13/12"), { valid: true, correct: true, simplest: false });
  assert.deepEqual(checkAnswer("0.5", "1/2"), { valid: true, correct: true, simplest: false });
  assert.deepEqual(checkAnswer("2/4", "1/2"), { valid: true, correct: true, simplest: false });
  assert.deepEqual(checkAnswer("4/2", "2"), { valid: true, correct: true, simplest: false });
  assert.deepEqual(checkAnswer("3/4", "1/2"), { valid: true, correct: false, simplest: true });
  assert.deepEqual(checkAnswer("−1/2", "1/2"), { valid: true, correct: false, simplest: true });
});

test("rejects unreadable answers", () => {
  for (const s of ["", "abc", "1/0", "1/2/3", "half", "11/12 maybe", "1 1/0"]) {
    assert.equal(checkAnswer(s, "1/2").valid, false, s);
  }
});
