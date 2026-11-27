import { describe, expect, it } from "vitest";
import { findNumbers, numberToWords, parseFirstNumber, tokenize } from "./numbers";
import { jaroWinkler, isConfident } from "./fuzzy";
import { resolveDate } from "./dates";
import { extractLocal } from "./extractLocal";
import { readback } from "./readback";
import { createSeed } from "@/data/seed";
import { ExtractedEventSchema } from "@/contracts";

const T = "2026-11-26";

describe("numbers (English)", () => {
  it.each([
    ["two hundred", 200], ["one fifty", 150], ["one hundred eighty", 180], ["a hundred", 100],
    ["three hundred twenty", 320], ["one thousand", 1000], ["1,000", 1000], ["twenty five", 25], ["fifty", 50], ["zero", 0],
    ["nine hundred ninety nine", 999], ["one hundred and five", 105],
  ])("%s → %d", (text, n) => expect(parseFirstNumber(text)).toBe(n));
  it("verbs never fuzzy-match as materials", () => {
    expect(extractLocal("only 150 arrived, 50 missing", "2026-11-26").material).toBeNull();
  });
  it("finds two separate numbers", () => {
    expect(findNumbers(tokenize("only 150 arrived, 50 missing")).map((s) => s.value)).toEqual([150, 50]);
  });
  it.each([[320, "three hundred twenty"], [180, "one hundred eighty"], [1000, "one thousand"], [7, "seven"], [45, "forty five"]])(
    "%d → %s", (n, w) => expect(numberToWords(n)).toBe(w));
  it("round-trips 0–1000", () => {
    for (let n = 0; n <= 1000; n++) expect(parseFirstNumber(numberToWords(n))).toBe(n);
  });
});

describe("fuzzy", () => {
  it("aluminum vs aluminium is a confident match", () => {
    expect(isConfident(jaroWinkler("aluminum", "aluminium"))).toBe(true);
  });
  it("American spelling extracts the same material", () => {
    expect(extractLocal("200 aluminum sheets received", T).material).toBe("aluminium_sheet");
    expect(extractLocal("200 aluminium sheets received", T).material).toBe("aluminium_sheet");
  });
  it("below-threshold supplier match asks for confirmation", () => {
    const e = extractLocal("50 rivets received from komal traders", T);
    expect(e.supplier).toBe("kumar_traders");
    expect(e.needs_clarification).toContain("supplier");
    expect(readback(e, createSeed(), T)).toMatch(/^Did you mean Kumar Traders\?/);
  });
});

describe("dates", () => {
  it.each([
    ["tomorrow", "2026-11-27"], ["today", "2026-11-26"], ["yesterday", "2026-11-25"], ["naalai", "2026-11-27"],
    ["indru", "2026-11-26"], ["parso aayenge", "2026-11-28"], ["Friday", "2026-11-27"], ["next Monday", "2026-11-30"],
    ["kal 200 aayenge", "2026-11-27"], ["kal 200 aaya tha", "2026-11-25"], ["on 5 December", "2026-12-05"],
  ])("%s → %s", (text, iso) => expect(resolveDate(text, T)).toBe(iso));
  it("no date → null", () => expect(resolveDate("200 rivets received", T)).toBeNull());
});

describe("local extractor", () => {
  it("rivets received (demo step 1)", () => {
    const e = extractLocal("Two hundred M6 rivets received from Kumar Traders.", T);
    expect(e).toMatchObject({ event_type: "stock_received", material: "m6_rivet", quantity: 200, supplier: "kumar_traders", unit: "units", date: T });
    expect(e.confidence).toBeGreaterThanOrEqual(0.6);
    expect(ExtractedEventSchema.safeParse(e).success).toBe(true);
  });
  it("supplier delay (demo step 2)", () => {
    const e = extractLocal("Aluminium sheets will arrive three days late.", T);
    expect(e).toMatchObject({ event_type: "supplier_delay", material: "aluminium_sheet", delay_days: 3, quantity: null, date: null });
  });
  it("Kumar Traders sheets 3 days late", () => {
    expect(extractLocal("Kumar Traders sheets 3 days late", T)).toMatchObject({ event_type: "supplier_delay", supplier: "kumar_traders", delay_days: 3 });
  });
  it("only 150 arrived, 50 missing → shortage of 50", () => {
    expect(extractLocal("only 150 arrived, 50 missing", T)).toMatchObject({ event_type: "stock_shortage", quantity: 50 });
  });
  it("material used", () => {
    expect(extractLocal("used 40 aluminium sheets for ORD-104", T)).toMatchObject({ event_type: "material_used", quantity: 40, order_id: "ORD-104" });
  });
  it("query", () => {
    expect(extractLocal("Which orders are at risk this week?", T).event_type).toBe("query");
  });
  it.each([["yes", "yes"], ["haan", "yes"], ["no", "no"], ["sari", "yes"]])("confirmation %s", (t, c) => {
    expect(extractLocal(t, T)).toMatchObject({ event_type: "confirmation", confirmation: c });
  });
  it("correction: no, one fifty", () => {
    expect(extractLocal("no, one fifty", T)).toMatchObject({ event_type: "confirmation", confirmation: "correction", quantity: 150 });
  });
  it("kal 200 aayenge (Hinglish, digits)", () => {
    expect(extractLocal("kal 200 sheets aayenge", T)).toMatchObject({ event_type: "stock_received", quantity: 200, date: "2026-11-27", language_detected: "mixed" });
  });
  it("நாளைக்கு 50 sheets வரும் (Tanglish)", () => {
    expect(extractLocal("நாளைக்கு 50 sheets வரும்", T)).toMatchObject({ event_type: "stock_received", quantity: 50, date: "2026-11-27", material: "aluminium_sheet", language_detected: "mixed" });
  });
  it("missing quantity is low confidence", () => {
    const e = extractLocal("rivets received", T);
    expect(e.confidence).toBeLessThan(0.6);
    expect(e.needs_clarification).toContain("quantity");
  });
  it("garbled text is unknown and low confidence", () => {
    expect(extractLocal("hmm the blue thing", T)).toMatchObject({ event_type: "unknown" });
    expect(extractLocal("hmm the blue thing", T).confidence).toBeLessThan(0.6);
  });
});

describe("readback", () => {
  it("200 aluminium sheets received → stock 320", () => {
    const e = extractLocal("200 aluminium sheets received from Kumar Traders", T);
    expect(readback(e, createSeed(), T)).toBe("Two hundred aluminium sheets received from Kumar Traders. Stock will be three hundred twenty. Should I save this?");
  });
});
