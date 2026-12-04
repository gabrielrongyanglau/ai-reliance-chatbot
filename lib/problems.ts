import "server-only";

// Practice problem bank and answer key.
// Kept on the server so the answers never reach the participant's browser
// until they submit or press "Show me the answer".
// Source: Adele's Qualtrics draft (P1_AI to P10_AI_sol), checked Dec 2026.

export type Problem = {
  id: number;
  text: string;
  answer: string; // canonical value, used for checking
  answerDisplay: string; // what participants see
  solution: string; // worked solution, shown word for word
};

export const PROBLEMS: Problem[] = [
  {
    id: 1,
    text: "3/4 + 1/6",
    answer: "11/12",
    answerDisplay: "11/12",
    solution: "Common denominator 12: 3/4 = 9/12 and 1/6 = 2/12. 9/12 + 2/12 = 11/12.",
  },
  {
    id: 2,
    text: "5/6 − 2/9",
    answer: "11/18",
    answerDisplay: "11/18",
    solution: "Common denominator 18: 5/6 = 15/18 and 2/9 = 4/18. 15/18 − 4/18 = 11/18.",
  },
  {
    id: 3,
    text: "4/9 × 3/8",
    answer: "1/6",
    answerDisplay: "1/6",
    solution: "Multiply tops and bottoms: (4 × 3)/(9 × 8) = 12/72. Simplify: 12/72 = 1/6.",
  },
  {
    id: 4,
    text: "(2/3 + 1/5) × 3/4",
    answer: "13/20",
    answerDisplay: "13/20",
    solution: "Brackets first: 2/3 + 1/5 = 10/15 + 3/15 = 13/15. Then 13/15 × 3/4 = 39/60 = 13/20.",
  },
  {
    id: 5,
    text: "(7/8 − 1/3) ÷ 1/2",
    answer: "13/12",
    answerDisplay: "13/12 (or 1 1/12)",
    solution:
      "Brackets first: 7/8 − 1/3 = 21/24 − 8/24 = 13/24. Dividing by 1/2 is multiplying by 2: 13/24 × 2 = 26/24 = 13/12.",
  },
  {
    id: 6,
    text: "2 1/2 × (4/5 − 1/3)",
    answer: "7/6",
    answerDisplay: "7/6 (or 1 1/6)",
    solution:
      "Brackets first: 4/5 − 1/3 = 12/15 − 5/15 = 7/15. Write 2 1/2 as 5/2. Then 5/2 × 7/15 = 35/30 = 7/6.",
  },
  {
    id: 7,
    text: "(5/6 − 1/4) × (2/3 + 1/2)",
    answer: "49/72",
    answerDisplay: "49/72",
    solution:
      "First bracket: 5/6 − 1/4 = 10/12 − 3/12 = 7/12. Second bracket: 2/3 + 1/2 = 4/6 + 3/6 = 7/6. Multiply: 7/12 × 7/6 = 49/72.",
  },
  {
    id: 8,
    text: "(3/4 ÷ 9/10) − 1/6",
    answer: "2/3",
    answerDisplay: "2/3",
    solution: "Division first: 3/4 ÷ 9/10 = 3/4 × 10/9 = 30/36 = 5/6. Then 5/6 − 1/6 = 4/6 = 2/3.",
  },
  {
    id: 9,
    text: "Mei spends 1/3 of her allowance on food and 2/5 of the remainder on transport. What fraction of her allowance is left?",
    answer: "2/5",
    answerDisplay: "2/5",
    solution:
      "After food, 1 − 1/3 = 2/3 is left. Transport is 2/5 of that: 2/5 × 2/3 = 4/15. Left: 2/3 − 4/15 = 10/15 − 4/15 = 6/15 = 2/5.",
  },
  {
    id: 10,
    text: "In a class, 3/5 of the students take Chinese. Of these, 2/3 also take Art. Of the students who do not take Chinese, 1/4 take Art. What fraction of the class takes Art?",
    answer: "1/2",
    answerDisplay: "1/2",
    solution:
      "Chinese and Art: 3/5 × 2/3 = 2/5. Not taking Chinese: 1 − 3/5 = 2/5, and 1/4 of them take Art: 2/5 × 1/4 = 1/10. Total: 2/5 + 1/10 = 4/10 + 1/10 = 5/10 = 1/2.",
  },
];

export function getProblem(id: number): Problem | undefined {
  return PROBLEMS.find((p) => p.id === id);
}

export function revealText(p: Problem): string {
  return `The answer is ${p.answerDisplay}.\n\nHow to solve it: ${p.solution}`;
}
