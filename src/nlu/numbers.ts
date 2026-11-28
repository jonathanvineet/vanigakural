// English number phrases and common Hindi/Tamil quantities used in shop-floor updates.

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = { hundred: 100, thousand: 1000 };
const LOCAL: Record<string, number> = {
  "do sau": 200, "ek sau": 100, "teen sau": 300, "दो सौ": 200, "एक सौ": 100, "तीन सौ": 300,
  "pachaas": 50, "pachas": 50, "पचास": 50, "sau": 100, "सौ": 100,
  "irupathu": 20, "irubathu": 20, "இருபது": 20, "nooru": 100, "நூறு": 100,
  "aimbathu": 50, "ஐம்பது": 50,
  "ஒன்று": 1, "ஒரு": 1, "இரண்டு": 2, "இரு": 2, "மூன்று": 3, "நான்கு": 4, "ஐந்து": 5,
  "ஆறு": 6, "ஏழு": 7, "எட்டு": 8, "ஒன்பது": 9, "பத்து": 10, "பதினைந்து": 15,
  "முப்பது": 30, "நாற்பது": 40, "இருநூறு": 200, "முந்நூறு": 300, "ஐந்நூறு": 500,
  "இரண்டு நூறு": 200, "மூன்று நூறு": 300, "ஐந்து நூறு": 500,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पाँच": 5, "पांच": 5, "छह": 6,
  "सात": 7, "आठ": 8, "नौ": 9, "दस": 10, "पंद्रह": 15, "बीस": 20, "तीस": 30, "चालीस": 40,
  "पांच सौ": 500, "पाँच सौ": 500, "paanch sau": 500,
  "oru": 1, "rendu": 2, "moondru": 3, "naalu": 4, "anju": 5, "moonru": 3,
  "ek": 1, "teen": 3, "chaar": 4, "paanch": 5, "pandrah": 15, "bees": 20,
};

export interface NumberSpan { value: number; start: number; end: number } // token indices [start, end)

export const normalizeDigits = (text: string) => text.normalize("NFC")
  .replace(/[०-९௦-௯]/g, (digit) => String(digit.charCodeAt(0) - (digit >= "௦" ? 0x0be6 : 0x0966)));

export const tokenize = (text: string): string[] =>
  normalizeDigits(text).toLowerCase().replace(/(\d),(?=\d{2,3}(?:\D|$))/g, "$1")
    .match(/[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*|\d+/gu) ?? [];

/** Find every number (digits or words) in a token list. "one fifty" = 150, "a hundred" = 100. */
export function findNumbers(tokens: string[]): NumberSpan[] {
  const out: NumberSpan[] = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    const pair = `${t} ${tokens[i + 1] ?? ""}`;
    const width = Object.hasOwn(LOCAL, pair) ? 2 : 1;
    const local = LOCAL[width === 2 ? pair : t];
    if (typeof local === "number") {
      out.push({ value: local, start: i, end: i + width });
      i += width;
      continue;
    }
    if (/^\d+$/.test(t)) {
      out.push({ value: Number(t), start: i, end: i + 1 });
      i++;
      continue;
    }
    const isWord = (w: string | undefined) => !!w && (w in UNITS || w in TENS || w in SCALES);
    const startsHere = isWord(t) || (t === "a" && tokens[i + 1] in SCALES);
    if (!startsHere) { i++; continue; }

    let total = 0, current = 0, j = i, prev: "unit" | "tens" | "scale" | null = null, sawHundred = false;
    while (j < tokens.length) {
      const w = tokens[j];
      if (w === "a" && j === i && tokens[j + 1] in SCALES) { current = 1; prev = "unit"; j++; continue; }
      if (w === "and" && prev && isWord(tokens[j + 1])) { j++; continue; }
      if (w in UNITS) {
        if (prev === "unit" && current >= 10) break; // "twelve three" → stop
        if (prev === "tens") current += UNITS[w];
        else if (prev === "unit") break;
        else current += UNITS[w];
        prev = "unit";
      } else if (w in TENS) {
        // "one fifty" = 150 (unit directly followed by tens, no hundred said)
        if (prev === "unit" && current > 0 && current < 10 && !sawHundred) current = current * 100 + TENS[w];
        else if (prev === "unit" || prev === "tens") break;
        else current += TENS[w];
        prev = "tens";
      } else if (w in SCALES) {
        if (w === "hundred") { current = (current || 1) * 100; sawHundred = true; }
        else { total += (current || 1) * 1000; current = 0; sawHundred = false; }
        prev = "scale";
      } else break;
      j++;
    }
    out.push({ value: total + current, start: i, end: j });
    i = j;
  }
  return out;
}

export const parseFirstNumber = (text: string): number | null => findNumbers(tokenize(text))[0]?.value ?? null;

const ONES = Object.keys(UNITS);
const TEN_WORDS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function under1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) { parts.push(`${ONES[Math.floor(n / 100)]} hundred`); n %= 100; }
  if (n >= 20) { parts.push(TEN_WORDS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : "")); }
  else if (n > 0) parts.push(ONES[n]);
  return parts.join(" ");
}
/** 320 → "three hundred twenty" (Indian-English readback style, no "and"). */
export function numberToWords(n: number): string {
  n = Math.round(n);
  if (n === 0) return "zero";
  if (n < 0) return `minus ${numberToWords(-n)}`;
  const parts: string[] = [];
  if (n >= 1000) { parts.push(`${under1000(Math.floor(n / 1000))} thousand`); n %= 1000; }
  if (n > 0) parts.push(under1000(n));
  return parts.join(" ");
}
