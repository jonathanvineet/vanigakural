// Production desk labels in English, Tamil and Hindi. The header language switch picks the set
// and also sets the speaker's reply language, so labels and spoken replies always match.
import type { ReplyLanguage } from "@/voice/languages";

export const DESK_LANGUAGES: { id: ReplyLanguage; label: string; lang: string }[] = [
  { id: "en", label: "EN", lang: "en-IN" },
  { id: "ta", label: "தமிழ்", lang: "ta" },
  { id: "hi", label: "हिन्दी", lang: "hi" },
];

export interface DeskCopy {
  nav: { menu: string; log: string; orders: string; materials: string; activity: string; controller: string };
  workingAs: string; theme: string; language: string; themes: Record<"system" | "light" | "dark" | "night", string>;
  demoYard: string; mockWorkspace: string;
  onboard: string; runDemo: string; stopDemo: string;
  onTrackTitle: string; attention: (n: number) => string;
  runsShort: (date: string) => string; impactToday: string; impactIn: (n: number) => string;
  allOnTime: string; checkBelow: string; short: string; seeRecovery: string;
  logTitle: string; speaker: string; record: string; stopRecording: string; cancel: string; voiceBy: string;
  typeUpdate: string; editTranscript: string; send: string; checkEdit: string;
  speechSettings: string; iSpeak: string; replyIn: string; newSpeaker: string; addSpeaker: string;
  recovery: string; approve: string; reject: string;
  orders: string; materials: string; onTrack: string; atRisk: string; due: string; finish: string;
  deliveries: string; activity: string; illustrative: string; footer: string; backToTop: string;
  plan: { production: string; pastDue: string; due: string; delivery: string; stalls: string; computed: string };
}

export const DESK_COPY: Record<ReplyLanguage, DeskCopy> = {
  en: {
    nav: { menu: "Production desk", log: "Log update", orders: "Orders", materials: "Materials", activity: "Activity", controller: "Shared controller" },
    workingAs: "Working as", theme: "Theme", language: "Language",
    themes: { system: "System", light: "Light", dark: "Dark", night: "Night" },
    demoYard: "Fictional precast yard", mockWorkspace: "Mock workspace",
    onboard: "Onboard", runDemo: "Run offline demo", stopDemo: "Stop demo",
    onTrackTitle: "Production is on track",
    attention: (n) => `${n} ${n === 1 ? "order needs" : "orders need"} attention`,
    runsShort: (d) => `Material runs short on ${d}.`, impactToday: "Production impact starts today.",
    impactIn: (n) => `${n} ${n === 1 ? "day" : "days"} before production impact.`,
    allOnTime: "All orders are projected to finish on time.", checkBelow: "Check the projected finish dates below.",
    short: "short", seeRecovery: "See recovery options",
    logTitle: "Log a factory update", speaker: "Speaker", record: "Record update", stopRecording: "Stop recording",
    cancel: "Cancel", voiceBy: "Voice by Wispr Flow",
    typeUpdate: "Or type your update", editTranscript: "Edit transcript", send: "Send", checkEdit: "Check edit",
    speechSettings: "Speech settings", iSpeak: "I speak", replyIn: "Reply in", newSpeaker: "New speaker name", addSpeaker: "Add speaker",
    recovery: "Recovery options", approve: "Approve", reject: "Reject",
    orders: "Customer orders", materials: "Material position", onTrack: "On track", atRisk: "At risk", due: "Due", finish: "Finish",
    deliveries: "Open supplier deliveries", activity: "Activity", illustrative: "Illustrative demo data",
    footer: "All figures are illustrative demo data for a fictional factory. Nothing is sent to suppliers.", backToTop: "Back to top",
    plan: { production: "Production", pastDue: "Past due date", due: "Due", delivery: "Delivery", stalls: "Line stalls", computed: "Illustrative demo data · computed by the engine" },
  },
  ta: {
    nav: { menu: "உற்பத்தி டெஸ்க்", log: "பதிவு", orders: "ஆர்டர்கள்", materials: "பொருட்கள்", activity: "செயல்பாடு", controller: "பகிர்ந்த கட்டுப்பாடு" },
    workingAs: "பங்கு", theme: "தோற்றம்", language: "மொழி",
    themes: { system: "சாதன அமைப்பு", light: "வெளிர்", dark: "இருள்", night: "இரவு" },
    demoYard: "கற்பனையான precast தளம்", mockWorkspace: "மாதிரிப் பணியிடம்",
    onboard: "புதிய பணியிடம்", runDemo: "ஆஃப்லைன் டெமோ", stopDemo: "டெமோவை நிறுத்து",
    onTrackTitle: "உற்பத்தி சரியான பாதையில் உள்ளது",
    attention: (n) => `${n} ஆர்டர்${n === 1 ? "" : "கள்"} கவனம் தேவை`,
    runsShort: (d) => `${d} அன்று பொருள் தீர்ந்துவிடும்.`, impactToday: "இன்றே உற்பத்தி பாதிக்கப்படும்.",
    impactIn: (n) => `உற்பத்தி பாதிக்க ${n} நாள் உள்ளது.`,
    allOnTime: "அனைத்து ஆர்டர்களும் நேரத்தில் முடியும்.", checkBelow: "கீழே உள்ள முடியும் தேதிகளைப் பாருங்கள்.",
    short: "குறைவு", seeRecovery: "தீர்வுகளைப் பாருங்கள்",
    logTitle: "தொழிற்சாலைத் தகவலைப் பதிவுசெய்யுங்கள்", speaker: "பேசுபவர்", record: "பதிவுசெய்", stopRecording: "பதிவை நிறுத்து",
    cancel: "ரத்து", voiceBy: "Wispr Flow குரல்",
    typeUpdate: "அல்லது தட்டச்சு செய்யுங்கள்", editTranscript: "உரையைத் திருத்து", send: "அனுப்பு", checkEdit: "சரிபார்",
    speechSettings: "பேச்சு அமைப்புகள்", iSpeak: "நான் பேசுவது", replyIn: "பதில் மொழி", newSpeaker: "புதிய பேசுபவர் பெயர்", addSpeaker: "சேர்",
    recovery: "தீர்வுகள்", approve: "ஏற்கவும்", reject: "நிராகரி",
    orders: "வாடிக்கையாளர் ஆர்டர்கள்", materials: "பொருள் நிலை", onTrack: "சரியான பாதையில்", atRisk: "ஆபத்தில்", due: "கெடு", finish: "முடிவு",
    deliveries: "வரவிருக்கும் விநியோகங்கள்", activity: "செயல்பாடு", illustrative: "மாதிரித் தரவு",
    footer: "அனைத்து எண்களும் கற்பனையான தொழிற்சாலைக்கான மாதிரித் தரவு. சப்ளையர்களுக்கு எதுவும் அனுப்பப்படாது.", backToTop: "மேலே செல்ல",
    plan: { production: "உற்பத்தி", pastDue: "கெடுவைத் தாண்டியது", due: "கெடு", delivery: "விநியோகம்", stalls: "உற்பத்தி நிற்கும்", computed: "மாதிரித் தரவு · இயந்திரம் கணக்கிட்டது" },
  },
  hi: {
    nav: { menu: "प्रोडक्शन डेस्क", log: "अपडेट दर्ज करें", orders: "ऑर्डर", materials: "सामान", activity: "गतिविधि", controller: "साझा कंट्रोलर" },
    workingAs: "भूमिका", theme: "थीम", language: "भाषा",
    themes: { system: "डिवाइस के अनुसार", light: "हल्की", dark: "गहरी", night: "रात" },
    demoYard: "काल्पनिक प्रीकास्ट यार्ड", mockWorkspace: "नमूना वर्कस्पेस",
    onboard: "नया वर्कस्पेस", runDemo: "ऑफ़लाइन डेमो चलाएँ", stopDemo: "डेमो रोकें",
    onTrackTitle: "उत्पादन सही रास्ते पर है",
    attention: (n) => `${n} ऑर्डर पर ध्यान चाहिए`,
    runsShort: (d) => `${d} को सामान कम पड़ जाएगा।`, impactToday: "उत्पादन पर असर आज से है।",
    impactIn: (n) => `उत्पादन पर असर से ${n} दिन पहले।`,
    allOnTime: "सभी ऑर्डर समय पर पूरे होंगे।", checkBelow: "नीचे पूरा होने की तारीखें देखें।",
    short: "कम", seeRecovery: "विकल्प देखें",
    logTitle: "फ़ैक्टरी अपडेट दर्ज करें", speaker: "बोलने वाले", record: "रिकॉर्ड करें", stopRecording: "रिकॉर्डिंग रोकें",
    cancel: "रद्द करें", voiceBy: "Wispr Flow की आवाज़",
    typeUpdate: "या टाइप करें", editTranscript: "टेक्स्ट बदलें", send: "भेजें", checkEdit: "जाँचें",
    speechSettings: "बोलने की सेटिंग", iSpeak: "मैं बोलता हूँ", replyIn: "जवाब की भाषा", newSpeaker: "नए बोलने वाले का नाम", addSpeaker: "जोड़ें",
    recovery: "विकल्प", approve: "मंज़ूर करें", reject: "अस्वीकार करें",
    orders: "ग्राहक ऑर्डर", materials: "सामान की स्थिति", onTrack: "समय पर", atRisk: "खतरे में", due: "समय सीमा", finish: "पूरा",
    deliveries: "आने वाली डिलीवरी", activity: "गतिविधि", illustrative: "उदाहरण डेटा",
    footer: "सभी आँकड़े काल्पनिक फ़ैक्टरी के उदाहरण डेटा हैं। सप्लायरों को कुछ नहीं भेजा जाता।", backToTop: "ऊपर जाएँ",
    plan: { production: "उत्पादन", pastDue: "समय सीमा के बाद", due: "समय सीमा", delivery: "डिलीवरी", stalls: "लाइन रुकेगी", computed: "उदाहरण डेटा · इंजन द्वारा गणना" },
  },
};
