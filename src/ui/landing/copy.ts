// Landing page copy in English, Tamil and Hindi, plus example phrases that are verified
// against the real controller in copy.test.ts (the page must only promise what the app does).
import type { ReplyLanguage } from "@/voice/languages";

export type Outcome = "receipt" | "receiptTomorrow" | "delay" | "query" | "confirm" | "correct";

export interface Phrase {
  /** What the person says. */
  text: string;
  /** Role to select on the desk before saying it. */
  role: "staff" | "owner";
  /** A readback the phrase answers (for yes/no and corrections). */
  after?: string;
  outcome: Outcome;
}

export interface SpeechMode {
  id: "en" | "ta" | "hi" | "tanglish" | "hinglish";
  label: string;
  /** Voice used for the phrase's Listen button. Romanised Tamil/Hindi is read by an Indian-English voice. */
  voice: ReplyLanguage;
  lang: string;
  phrases: Phrase[];
}

export const SPEECH_MODES: SpeechMode[] = [
  { id: "en", label: "English", voice: "en", lang: "en-IN", phrases: [
    { text: "400 kg rebar received from Span Steel Trading", role: "staff", outcome: "receipt" },
    { text: "no, 350", role: "staff", after: "400 kg rebar received from Span Steel Trading", outcome: "correct" },
    { text: "Bay Cement Supply cement will arrive three days late", role: "owner", outcome: "delay" },
  ] },
  { id: "ta", label: "தமிழ்", voice: "ta", lang: "ta", phrases: [
    { text: "50 கிலோ சிமெண்ட் வந்தது", role: "staff", outcome: "receipt" },
    { text: "ஆம்", role: "staff", after: "50 கிலோ சிமெண்ட் வந்தது", outcome: "confirm" },
    { text: "நாளைக்கு 500 கிலோ சிமெண்ட் வரும்", role: "staff", outcome: "receiptTomorrow" },
    { text: "சிமெண்ட் 3 நாள் தாமதமாக வரும்", role: "owner", outcome: "delay" },
    { text: "எந்த ஆர்டர்கள் ஆபத்தில் உள்ளன?", role: "owner", outcome: "query" },
  ] },
  { id: "hi", label: "हिन्दी", voice: "hi", lang: "hi", phrases: [
    { text: "50 किलो सीमेंट आया", role: "staff", outcome: "receipt" },
    { text: "हाँ", role: "staff", after: "50 किलो सीमेंट आया", outcome: "confirm" },
    { text: "सीमेंट 3 दिन देर से आएगा", role: "owner", outcome: "delay" },
    { text: "कौन से ऑर्डर खतरे में हैं?", role: "owner", outcome: "query" },
  ] },
  { id: "tanglish", label: "Tanglish", voice: "en", lang: "en-IN", phrases: [
    { text: "500 kg cement vandhuchu", role: "staff", outcome: "receipt" },
    { text: "naalai 500 kg cement varum", role: "staff", outcome: "receiptTomorrow" },
    { text: "Bay Cement Supply cement 3 naal late", role: "owner", outcome: "delay" },
  ] },
  { id: "hinglish", label: "Hinglish", voice: "en", lang: "en-IN", phrases: [
    { text: "500 kg cement aaya", role: "staff", outcome: "receipt" },
    { text: "kal 500 kg cement aayega", role: "staff", outcome: "receiptTomorrow" },
    { text: "Bay Cement Supply cement teen din late aayega", role: "owner", outcome: "delay" },
  ] },
];

/** Text the app actually produces, shown on the page. copy.test.ts checks each against the controller. */
export const REAL_REPLIES = {
  /** Tamil readback for "50 கிலோ சிமெண்ட் வந்தது" (Warehouse, Tamil replies). */
  taReadback: "50 கிலோ சிமெண்ட் வந்தன. இந்தப் பதிவைச் சேமிக்கலாமா?",
  /** Risk reply after the cement delay, without the closing question, per reply language. */
  risk: {
    en: "Two orders are at risk: ORD-241, two days late, and ORD-242, one day late. OPC cement shortfall is five thousand forty kilograms.",
    ta: "ஆபத்தில் உள்ள ஆர்டர்கள்: ORD-241, ORD-242. 5040 கிலோ சிமெண்ட் குறைவாக உள்ளன.",
    hi: "खतरे में ऑर्डर: ORD-241, ORD-242। 5040 किलो सीमेंट कम हैं।",
  } satisfies Record<ReplyLanguage, string>,
};

export interface LandingCopy {
  banner: string;
  nav: { how: string; langs: string; why: string; open: string };
  hero: { title: string; sub: string; open: string; listen: string; stop: string; speaks: string };
  how: { title: string; steps: { title: string; body: string }[] };
  langs: { title: string; intro: string; roles: Record<Phrase["role"], string>; after: string;
    outcomes: Record<Outcome, string>; listen: string; stop: string };
  why: { title: string; body: string; items: { title: string; body: string }[]; honesty: string; screenshot: string };
  figures: { title: string; note: string; short: string; orders: string; days: string; quoteLabel: string };
  listen: { progress: string; missing: string; unsupported: string };
  cta: { title: string; steps: string[]; open: string };
  footer: { note: string; builtFor: string };
}

export const COPY: Record<ReplyLanguage, LandingCopy> = {
  en: {
    banner: "Built for India Runs on Voice · Scaler × Wispr Flow · Track 04",
    nav: { how: "How it works", langs: "Languages", why: "Why Wispr Flow", open: "Open the desk" },
    hero: {
      title: "Supplier delay warnings for small factories, by voice.",
      sub: "Speak in Tamil, Hindi, English or a mix. In the demo plant, a three-day cement delay is flagged four days before the line stops.",
      open: "Open the production desk", listen: "Listen to this page", stop: "Stop reading", speaks: "Speaks",
    },
    how: {
      title: "Speak, confirm, decide.",
      steps: [
        { title: "Speak", body: "Tap record and say what arrived, what was used, or which delivery is late." },
        { title: "Confirm", body: "Quantities are read back in words. Nothing is saved until you say yes." },
        { title: "Decide", body: "A scheduling engine, not AI, reruns the plan and shows each recovery option's real finish dates." },
      ],
    },
    langs: {
      title: "Say it your way.",
      intro: "Every phrase below works on the production desk today. Deliveries use the Warehouse role; delays and questions need the Owner role.",
      roles: { staff: "Warehouse", owner: "Owner" }, after: "Answer to",
      outcomes: {
        receipt: "Reads the quantity back and asks before saving",
        receiptTomorrow: "Logs a delivery expected tomorrow",
        delay: "Shows 5,040 kg short and two orders at risk",
        query: "Says which orders are at risk",
        confirm: "Saves the update",
        correct: "Changes the quantity and asks again",
      },
      listen: "Listen", stop: "Stop",
    },
    why: {
      title: "Why Wispr Flow.",
      body: "Factory speech is noisy, fast and switches language mid-sentence. Every number and name after it depends on what was heard.",
      items: [
        { title: "Mixed languages", body: "Tamil, Hindi and English hints go together, so a worker can switch languages mid-sentence." },
        { title: "Our words", body: "Material, supplier and order names go to Wispr as a custom dictionary, so ORD-241 comes back as ORD-241." },
        { title: "Clean text", body: "Wispr removes fillers and adds punctuation. Its raw transcript is still kept, unchanged." },
        { title: "Key on the server", body: "The browser only gets a short-lived token. Without a key the app falls back to browser speech or typing, and says so." },
      ],
      honesty: "We have not yet measured Wispr's accuracy on factory phrases. Those phone tests come next.",
      screenshot: "The production desk after the cement delay (illustrative data)",
    },
    figures: {
      title: "In the demo plant.", note: "Illustrative data. Every figure is computed by the scheduling engine.",
      short: "kg of cement short", orders: "orders at risk", days: "days of warning", quoteLabel: "What the owner hears",
    },
    listen: { progress: "Reading part {n} of {m}", missing: "This device has no {lang} voice. The text stays on screen.", unsupported: "This browser cannot read text aloud." },
    cta: { title: "Try it in a minute.", steps: ["Open the production desk.", "Press Run offline demo. No keys or internet needed.", "Then say or type one of the phrases above."], open: "Open the production desk" },
    footer: { note: "All factory data is fictional and illustrative. Nothing is sent to suppliers.", builtFor: "Built for India Runs on Voice by Scaler × Wispr Flow." },
  },
  ta: {
    banner: "India Runs on Voice-க்காக உருவாக்கப்பட்டது · Scaler × Wispr Flow · டிராக் 04",
    nav: { how: "எப்படி வேலை செய்கிறது", langs: "மொழிகள்", why: "ஏன் Wispr Flow", open: "டெஸ்க்கைத் திற" },
    hero: {
      title: "சிறு தொழிற்சாலைகளுக்கு, குரல் வழி சப்ளையர் தாமத எச்சரிக்கை.",
      sub: "தமிழ், இந்தி, ஆங்கிலம் அல்லது கலந்து பேசுங்கள். டெமோ ஆலையில், மூன்று நாள் சிமெண்ட் தாமதம் உற்பத்தி நிற்பதற்கு நான்கு நாட்கள் முன்பே தெரிவிக்கப்படுகிறது.",
      open: "உற்பத்தி டெஸ்க்கைத் திற", listen: "இந்தப் பக்கத்தைக் கேளுங்கள்", stop: "நிறுத்து", speaks: "பேசும் மொழிகள்",
    },
    how: {
      title: "சொல்லுங்கள், உறுதிசெய்யுங்கள், முடிவெடுங்கள்.",
      steps: [
        { title: "சொல்லுங்கள்", body: "ரெக்கார்டைத் தட்டி, என்ன வந்தது, எவ்வளவு பயன்பட்டது, எந்த விநியோகம் தாமதம் என்று சொல்லுங்கள்." },
        { title: "உறுதிசெய்யுங்கள்", body: "அளவு சொற்களாகத் திரும்ப வாசிக்கப்படும். நீங்கள் ஆம் என்று சொல்லும் வரை எதுவும் சேமிக்கப்படாது." },
        { title: "முடிவெடுங்கள்", body: "AI அல்ல, ஒரு அட்டவணை இயந்திரம் திட்டத்தை மீண்டும் கணக்கிட்டு, ஒவ்வொரு தீர்வின் உண்மையான முடியும் தேதியைக் காட்டும்." },
      ],
    },
    langs: {
      title: "உங்கள் முறையில் சொல்லுங்கள்.",
      intro: "கீழே உள்ள ஒவ்வொரு வாக்கியமும் இன்றே உற்பத்தி டெஸ்க்கில் வேலை செய்கிறது. வரவுகளுக்கு Warehouse பங்கு; தாமதங்களுக்கும் கேள்விகளுக்கும் Owner பங்கு.",
      roles: { staff: "Warehouse", owner: "Owner" }, after: "இதற்குப் பதில்",
      outcomes: {
        receipt: "அளவைத் திரும்ப வாசித்து, சேமிக்கலாமா என்று கேட்கும்",
        receiptTomorrow: "நாளை வரும் விநியோகமாகப் பதியும்",
        delay: "5,040 கிலோ குறைவு, இரண்டு ஆர்டர்கள் ஆபத்தில் என்று காட்டும்",
        query: "எந்த ஆர்டர்கள் ஆபத்தில் உள்ளன என்று சொல்லும்",
        confirm: "பதிவைச் சேமிக்கும்",
        correct: "அளவை மாற்றி மீண்டும் கேட்கும்",
      },
      listen: "கேட்க", stop: "நிறுத்து",
    },
    why: {
      title: "ஏன் Wispr Flow.",
      body: "தொழிற்சாலைப் பேச்சு சத்தமானது, வேகமானது, வாக்கியத்தின் நடுவே மொழி மாறும். அடுத்து வரும் ஒவ்வொரு எண்ணும் பெயரும் கேட்டதைப் பொறுத்தது.",
      items: [
        { title: "கலந்த மொழிகள்", body: "தமிழ், இந்தி, ஆங்கிலம் குறிப்புகள் ஒன்றாகச் செல்கின்றன. பேசும்போதே மொழியை மாற்றலாம்." },
        { title: "எங்கள் சொற்கள்", body: "பொருள், சப்ளையர், ஆர்டர் பெயர்கள் தனி அகராதியாக Wispr-க்குச் செல்கின்றன. ORD-241 சரியாக ORD-241 என்றே வரும்." },
        { title: "சுத்தமான உரை", body: "Wispr தேவையற்ற சொற்களை நீக்கி நிறுத்தக்குறிகளைச் சேர்க்கிறது. மூல உரை மாற்றமின்றி வைக்கப்படும்." },
        { title: "சாவி சர்வரில்", body: "உலாவிக்குக் குறுகிய கால டோக்கன் மட்டுமே. சாவி இல்லையெனில் உலாவிப் பேச்சு அல்லது தட்டச்சுக்கு மாறி, அதைச் சொல்லும்." },
      ],
      honesty: "தொழிற்சாலை வாக்கியங்களில் Wispr துல்லியத்தை இன்னும் அளவிடவில்லை. போன் சோதனைகள் அடுத்து.",
      screenshot: "சிமெண்ட் தாமதத்துக்குப் பிறகு உற்பத்தி டெஸ்க் (மாதிரித் தரவு)",
    },
    figures: {
      title: "டெமோ ஆலையில்.", note: "மாதிரித் தரவு. ஒவ்வொரு எண்ணையும் அட்டவணை இயந்திரம் கணக்கிட்டது.",
      short: "கிலோ சிமெண்ட் குறைவு", orders: "ஆர்டர்கள் ஆபத்தில்", days: "நாட்கள் முன்பே எச்சரிக்கை", quoteLabel: "உரிமையாளர் கேட்பது",
    },
    listen: { progress: "பகுதி {n} / {m} வாசிக்கிறது", missing: "இந்தச் சாதனத்தில் {lang} குரல் இல்லை. உரை திரையிலேயே இருக்கும்.", unsupported: "இந்த உலாவியால் உரையை வாசிக்க முடியாது." },
    cta: { title: "ஒரு நிமிடத்தில் முயற்சிக்கவும்.", steps: ["உற்பத்தி டெஸ்க்கைத் திறக்கவும்.", "Run offline demo-வை அழுத்தவும். சாவியோ இணையமோ தேவையில்லை.", "பிறகு மேலே உள்ள ஒரு வாக்கியத்தைச் சொல்லவும் அல்லது தட்டச்சு செய்யவும்."], open: "உற்பத்தி டெஸ்க்கைத் திற" },
    footer: { note: "அனைத்துத் தொழிற்சாலைத் தரவும் கற்பனையானது, விளக்கத்துக்கானது. சப்ளையர்களுக்கு எதுவும் அனுப்பப்படாது.", builtFor: "Scaler × Wispr Flow நடத்தும் India Runs on Voice-க்காக உருவாக்கப்பட்டது." },
  },
  hi: {
    banner: "India Runs on Voice के लिए बनाया गया · Scaler × Wispr Flow · ट्रैक 04",
    nav: { how: "यह कैसे काम करता है", langs: "भाषाएँ", why: "Wispr Flow क्यों", open: "डेस्क खोलें" },
    hero: {
      title: "छोटी फ़ैक्टरियों के लिए, आवाज़ से सप्लायर देरी की चेतावनी।",
      sub: "तमिल, हिंदी, अंग्रेज़ी या मिली-जुली भाषा में बोलें। डेमो प्लांट में सीमेंट की तीन दिन की देरी लाइन रुकने से चार दिन पहले बता दी जाती है।",
      open: "प्रोडक्शन डेस्क खोलें", listen: "यह पेज सुनें", stop: "पढ़ना रोकें", speaks: "भाषाएँ",
    },
    how: {
      title: "बोलें, पुष्टि करें, फ़ैसला करें।",
      steps: [
        { title: "बोलें", body: "रिकॉर्ड दबाएँ और बताएँ क्या आया, कितना इस्तेमाल हुआ, या कौन सी डिलीवरी देर से है।" },
        { title: "पुष्टि करें", body: "मात्रा शब्दों में पढ़कर सुनाई जाती है। आपके हाँ कहे बिना कुछ सेव नहीं होता।" },
        { title: "फ़ैसला करें", body: "AI नहीं, एक शेड्यूलिंग इंजन योजना फिर से गिनता है और हर विकल्प की असली पूरा होने की तारीख दिखाता है।" },
      ],
    },
    langs: {
      title: "अपने तरीके से बोलें।",
      intro: "नीचे दिया हर वाक्य आज प्रोडक्शन डेस्क पर काम करता है। माल आने के लिए Warehouse भूमिका; देरी और सवालों के लिए Owner भूमिका।",
      roles: { staff: "Warehouse", owner: "Owner" }, after: "इसके जवाब में",
      outcomes: {
        receipt: "मात्रा पढ़कर सुनाता है और सेव करने से पहले पूछता है",
        receiptTomorrow: "कल आने वाली डिलीवरी दर्ज करता है",
        delay: "5,040 किलो कमी और दो ऑर्डर खतरे में दिखाता है",
        query: "बताता है कि कौन से ऑर्डर खतरे में हैं",
        confirm: "अपडेट सेव करता है",
        correct: "मात्रा बदलकर फिर पूछता है",
      },
      listen: "सुनें", stop: "रोकें",
    },
    why: {
      title: "Wispr Flow क्यों।",
      body: "फ़ैक्टरी की बोली शोर भरी और तेज़ होती है, और वाक्य के बीच भाषा बदलती है। आगे का हर नंबर और नाम इसी पर निर्भर है कि क्या सुना गया।",
      items: [
        { title: "मिली-जुली भाषाएँ", body: "तमिल, हिंदी और अंग्रेज़ी के संकेत एक साथ जाते हैं, ताकि कर्मचारी बोलते-बोलते भाषा बदल सके।" },
        { title: "हमारे शब्द", body: "सामान, सप्लायर और ऑर्डर के नाम Wispr को कस्टम डिक्शनरी के रूप में जाते हैं, इसलिए ORD-241 सही ORD-241 ही आता है।" },
        { title: "साफ़ टेक्स्ट", body: "Wispr फ़ालतू शब्द हटाकर विराम चिह्न जोड़ता है। उसका मूल ट्रांसक्रिप्ट बिना बदले रखा जाता है।" },
        { title: "चाबी सर्वर पर", body: "ब्राउज़र को सिर्फ़ थोड़ी देर का टोकन मिलता है। चाबी न हो तो ऐप ब्राउज़र स्पीच या टाइपिंग पर चला जाता है और यह बताता है।" },
      ],
      honesty: "फ़ैक्टरी वाक्यों पर Wispr की सटीकता हमने अभी नहीं मापी है। फ़ोन टेस्ट अगले हैं।",
      screenshot: "सीमेंट की देरी के बाद प्रोडक्शन डेस्क (उदाहरण डेटा)",
    },
    figures: {
      title: "डेमो प्लांट में।", note: "उदाहरण डेटा। हर आँकड़ा शेड्यूलिंग इंजन ने गिना है।",
      short: "किलो सीमेंट कम", orders: "ऑर्डर खतरे में", days: "दिन पहले चेतावनी", quoteLabel: "मालिक जो सुनता है",
    },
    listen: { progress: "हिस्सा {n} / {m} पढ़ा जा रहा है", missing: "इस डिवाइस पर {lang} आवाज़ नहीं है। टेक्स्ट स्क्रीन पर रहेगा।", unsupported: "यह ब्राउज़र टेक्स्ट पढ़कर नहीं सुना सकता।" },
    cta: { title: "एक मिनट में आज़माएँ।", steps: ["प्रोडक्शन डेस्क खोलें।", "Run offline demo दबाएँ। कोई चाबी या इंटरनेट नहीं चाहिए।", "फिर ऊपर दिया कोई वाक्य बोलें या टाइप करें।"], open: "प्रोडक्शन डेस्क खोलें" },
    footer: { note: "सारा फ़ैक्टरी डेटा काल्पनिक और उदाहरण के लिए है। सप्लायरों को कुछ नहीं भेजा जाता।", builtFor: "Scaler × Wispr Flow के India Runs on Voice के लिए बनाया गया।" },
  },
};

export const LANGUAGE_NAMES: Record<ReplyLanguage, Record<ReplyLanguage, string>> = {
  en: { en: "English", ta: "Tamil", hi: "Hindi" },
  ta: { en: "ஆங்கில", ta: "தமிழ்", hi: "இந்தி" },
  hi: { en: "अंग्रेज़ी", ta: "तमिल", hi: "हिंदी" },
};

/** The page, as sentences, in reading order. Split into ≤35-word utterances by the reader. */
export function readingScript(c: LandingCopy): string[] {
  return [
    c.hero.title, c.hero.sub,
    c.how.title, ...c.how.steps.map((s) => `${s.title}. ${s.body}`),
    c.langs.title, c.langs.intro,
    c.why.title, c.why.body, ...c.why.items.map((s) => `${s.title}. ${s.body}`), c.why.honesty,
    c.figures.title, c.figures.note,
    c.cta.title, ...c.cta.steps,
  ];
}
