// Parses participant answers and compares them with the answer key.
// Accepted: whole numbers (2), fractions (3/4), mixed numbers (1 1/2),
// and terminating decimals (0.5). Scoring rule agreed with the team:
// an answer is correct if its value equals the key; whether it was in
// simplest form is recorded separately.

export type Parsed = { num: bigint; den: bigint; simplest: boolean };

function gcd(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
}

export function normalise(raw: string): string {
  return raw
    .replace(/[−–—]/g, "-") // minus and dashes
    .replace(/⁄/g, "/") // fraction slash
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseAnswer(raw: string): Parsed | null {
  const s = normalise(raw);
  if (!s || s.length > 30) return null;
  let m: RegExpMatchArray | null;

  if ((m = s.match(/^(-?)(\d+)$/))) {
    const n = BigInt(m[2]) * (m[1] ? -1n : 1n);
    return { num: n, den: 1n, simplest: true };
  }
  if ((m = s.match(/^(-?)(\d+)\/(\d+)$/))) {
    const n = BigInt(m[2]);
    const d = BigInt(m[3]);
    if (d === 0n) return null;
    const simplest = gcd(n, d) === 1n && d !== 1n;
    return { num: n * (m[1] ? -1n : 1n), den: d, simplest };
  }
  if ((m = s.match(/^(-?)(\d+) (\d+)\/(\d+)$/))) {
    const w = BigInt(m[2]);
    const n = BigInt(m[3]);
    const d = BigInt(m[4]);
    if (d === 0n) return null;
    const simplest = n < d && n > 0n && gcd(n, d) === 1n;
    return { num: (w * d + n) * (m[1] ? -1n : 1n), den: d, simplest };
  }
  if ((m = s.match(/^(-?)(\d*)\.(\d+)$/))) {
    const den = 10n ** BigInt(m[3].length);
    const n = BigInt((m[2] || "0") + m[3]);
    return { num: n * (m[1] ? -1n : 1n), den, simplest: false };
  }
  return null;
}

export function sameValue(a: Parsed, b: Parsed): boolean {
  return a.num * b.den === b.num * a.den;
}

export function checkAnswer(raw: string, key: string) {
  const given = parseAnswer(raw);
  const target = parseAnswer(key);
  if (!target) throw new Error(`Bad answer key: ${key}`);
  if (!given) return { valid: false as const };
  return { valid: true as const, correct: sameValue(given, target), simplest: given.simplest };
}
