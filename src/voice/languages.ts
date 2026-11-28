export const REPLY_LANGUAGES = {
  en: { label: "English (India)", locale: "en-IN" },
  ta: { label: "தமிழ்", locale: "ta-IN" },
  hi: { label: "हिन्दी", locale: "hi-IN" },
} as const;

export type ReplyLanguage = keyof typeof REPLY_LANGUAGES;

export const INPUT_LANGUAGES = {
  en: { ...REPLY_LANGUAGES.en, hints: ["en"] },
  ta: { ...REPLY_LANGUAGES.ta, hints: ["ta"] },
  hi: { ...REPLY_LANGUAGES.hi, hints: ["hi"] },
  tanglish: { label: "Tamil + English", locale: "ta-IN", hints: ["ta", "en"] },
  hinglish: { label: "Hindi + English", locale: "hi-IN", hints: ["hi", "en"] },
} as const;

export type InputLanguage = keyof typeof INPUT_LANGUAGES;

export function matchingVoice(voices: SpeechSynthesisVoice[], language: ReplyLanguage) {
  const locale = REPLY_LANGUAGES[language].locale.toLowerCase();
  const tag = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replaceAll("_", "-");
  return voices.find((voice) => tag(voice) === locale)
    ?? voices.find((voice) => tag(voice).split("-")[0] === language);
}
