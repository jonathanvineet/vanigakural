import { z } from "zod";
import { DICTIONARY_CONTEXT } from "@/nlu/catalog";
import { tokenize } from "@/nlu/numbers";
import { INPUT_LANGUAGES, type InputLanguage } from "./languages";

const input = z.enum(["en", "ta", "hi", "tanglish", "hinglish"]);
const reply = z.enum(["en", "ta", "hi"]);
const profilesSchema = z.object({
  active: z.string(),
  profiles: z.array(z.object({
    id: z.string(),
    name: z.string().trim().min(1).max(40),
    input: z.union([z.literal("auto"), input]),
    usual: input.optional(),
    reply,
    samples: z.array(input).max(5),
  })).min(1),
}).refine(({ active, profiles }) => profiles.some((profile) => profile.id === active) &&
  new Set(profiles.map((profile) => profile.id)).size === profiles.length);

export type SpeakerProfiles = z.infer<typeof profilesSchema>;
export type SpeakerProfile = SpeakerProfiles["profiles"][number];
export const PROFILE_STORAGE_KEY = "supplyguard.speech.profiles.v1";

export function newSpeaker(id: string, name: string): SpeakerProfile {
  return { id, name, input: "auto", reply: "en", samples: [] };
}

export function loadSpeakerProfiles(storage?: Pick<Storage, "getItem">): SpeakerProfiles {
  const profile = newSpeaker("default", "Default speaker");
  try {
    const saved = storage?.getItem(PROFILE_STORAGE_KEY);
    if (saved) {
      const result = profilesSchema.safeParse(JSON.parse(saved));
      if (result.success) return result.data;
    }
    const previousInput = input.safeParse(storage?.getItem("supplyguard.speech.input"));
    const previousReply = reply.safeParse(storage?.getItem("supplyguard.speech.reply"));
    if (previousInput.success) profile.usual = previousInput.data;
    if (previousReply.success) profile.reply = previousReply.data;
  } catch { /* Storage is optional. */ }
  return { active: profile.id, profiles: [profile] };
}

const catalogWords = new Set(DICTIONARY_CONTEXT.flatMap(tokenize));
const tamilLatin = /^(naalai|naalaiku|indru|inniki|innaiki|naal|naatkal|varum|vandhuchu|vanthuchu|vandhathu|vanthathu|irupathu|aimbathu|nooru|rendu|moondru|thamadham|thaamatham)$/;
const hindiLatin = /^(kal|aaj|parso|aaya|aaye|aayi|aayenge|aayega|sau|pachaas|pandrah|istemal|lagaya|deri|kitna|kitne)$/;
const englishWords = /^(arrive|arrived|received|late|delayed|delivery|used|missing|need|tomorrow|today|days?|will|from|on|are|which|risk)$/;

/** Language evidence comes from the raw utterance. Catalog words and IDs carry no language evidence. */
export function detectSpeechMode(text: string, providerLanguage?: string | null): InputLanguage | null {
  const words = tokenize(text).filter((word) => !catalogWords.has(word) && /\p{L}/u.test(word));
  if (words.length < 2) return null;
  const counts = (pattern: RegExp) => words.filter((word) => pattern.test(word)).length;
  const hint = providerLanguage?.toLowerCase().split(/[-_]/)[0];
  const ta = counts(/\p{Script=Tamil}/u) + counts(tamilLatin);
  const hi = counts(/\p{Script=Devanagari}/u) + counts(hindiLatin);
  const en = counts(englishWords);
  if (ta && hi) return null;
  if (ta || hi) {
    const primary = ta ? "ta" : "hi";
    if (hint && hint !== primary && hint !== "en" && hint !== "mixed") return null;
    const clearMixed = en >= 2 && (ta > 0 || words.some((word) => word !== "kal" && hindiLatin.test(word)));
    if (ta + hi < 2 && hint !== primary && !clearMixed) return null;
    return en ? (ta ? "tanglish" : "hinglish") : primary;
  }
  return en >= 2 || (en >= 1 && hint === "en") ? "en" : null;
}

export function suggestedInput(profile: SpeakerProfile): InputLanguage | undefined {
  return (Object.keys(INPUT_LANGUAGES) as InputLanguage[]).find((language) =>
    language !== profile.usual && profile.samples.filter((sample) => sample === language).length >= 3);
}

export function learnFrom(profile: SpeakerProfile, sample: InputLanguage): SpeakerProfile {
  if (profile.input !== "auto") return profile;
  const next = { ...profile, samples: [...profile.samples, sample].slice(-5) };
  const suggestion = suggestedInput(next);
  return !profile.usual && suggestion ? { ...next, usual: suggestion } : next;
}
