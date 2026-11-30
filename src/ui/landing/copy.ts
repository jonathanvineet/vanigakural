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
  nav: { how: string; why: string; langs: string; open: string };
  hero: { title: string; sub: string; open: string; listen: string; strip: string };
  meet: {
    title: string; body: string; cta: string; link: string;
    cards: { name: string; role: string; body: string }[];
    chips: { listening: string; wispr: string; yes: string; no: string; late: string; atRisk: string; optionA: string; optionB: string };
  };
  how: { title: string; body: string; steps: { title: string; body: string }[]; demo: { speaking: string; save: string; dueBy: string } };
  why: { kicker: string; title: string; body: string; cta: string; tag: string; cardTitle: string; cardBody: string;
    tabs: { title: string; body: string }[]; honesty: string; screenshot: string; builtFor: string };
  listen: { title: string; body: string; play: string; stop: string; progress: string; missing: string; unsupported: string; readIn: string };
  langs: { kicker: string; title: string; intro: string; roles: Record<Phrase["role"], string>; after: string;
    outcomes: Record<Outcome, string>; listen: string; stop: string };
  impact: { tag: string; title: string; note: string; short: string; orders: string; days: string; quoteLabel: string;
    optionA: string; optionANote: string; engine: string; engineNote: string };
  cta: { title: string; steps: string[]; open: string };
  footer: { product: string; landing: string; desk: string; field: string; controller: string; speaks: string; note: string; builtFor: string };
}

export const COPY: Record<ReplyLanguage, LandingCopy> = {
  en: {
    banner: "Built for India Runs on Voice · Scaler × Wispr Flow · Track 04",
    nav: { how: "How it works", why: "Why Wispr Flow", langs: "Languages", open: "Open the desk" },
    hero: {
      title: "Hear the delay before the line stops.",
      sub: "Voice-first supplier warnings for small Indian factories, in Tamil, Hindi, English or a mix.",
      open: "Open the production desk", listen: "Listen to this page", strip: "Speak in",
    },
    meet: {
      title: "One sentence in. A safer plan out.",
      body: "Staff say what happened in their own language. The owner sees which customer orders it puts at risk, with options, days before the line stops.",
      cta: "Open the production desk", link: "Open the desk",
      cards: [
        { name: "Warehouse", role: "logs by voice", body: "Says what arrived or what is short, hears it read back, and saves it with a yes. Nothing is saved without one." },
        { name: "Owner", role: "decides early", body: "Hears which orders are at risk and by how much, compares recovery options, and approves one. Nothing is sent to suppliers." },
      ],
      chips: { listening: "Listening", wispr: "Wispr Flow · Tamil", yes: "Yes, save", no: "No", late: "Bay Cement Supply · 3 days late", atRisk: "2 orders at risk", optionA: "Option A", optionB: "Option B" },
    },
    how: {
      title: "Speak, confirm, decide.",
      body: "Voice gets the fact in. A deterministic scheduling engine, not AI, does every calculation.",
      steps: [
        { title: "Speak", body: "Tap record and say what arrived, what was used, or which delivery is late." },
        { title: "Confirm", body: "Quantities are read back in words. You say yes, no, or a new number." },
        { title: "Decide", body: "The engine reruns the schedule and shows each recovery option's real finish dates." },
      ],
      demo: { speaking: "Speaking", save: "Save this?", dueBy: "due" },
    },
    why: {
      kicker: "Why Wispr Flow",
      title: "The transcript has to be right first.",
      body: "Factory speech is noisy, fast and switches language mid-sentence. Every number and name after it depends on what was heard.",
      cta: "See it on the desk", tag: "Wispr Flow inside SupplyGuard",
      cardTitle: "From a spoken sentence to a safe decision.",
      cardBody: "Each transcript is labelled with the engine that produced it, and the raw Wispr text is kept in the log.",
      tabs: [
        { title: "Mixed languages", body: "Tamil, Hindi and English hints go together, so a worker can switch languages mid-sentence." },
        { title: "Our words", body: "Material, supplier and order names go to Wispr as a custom dictionary, so ORD-241 comes back as ORD-241." },
        { title: "Clean text", body: "Wispr removes fillers and adds punctuation. Its raw transcript is still kept, unchanged." },
        { title: "Key on the server", body: "The browser only gets a short-lived token. Without a key the app falls back to browser speech or typing, and says so." },
      ],
      honesty: "We have not yet measured Wispr's accuracy on factory phrases. Those phone tests come next.",
      screenshot: "The production desk after the cement delay (illustrative data)",
      builtFor: "Built for",
    },
    listen: {
      title: "Listen to SupplyGuard.",
      body: "Every reply can be read aloud in English, Tamil or Hindi with your phone's own voices, in short parts of at most 35 words. Try it on this page.",
      play: "Play", stop: "Stop", progress: "Part {n} of {m}",
      missing: "This device has no {lang} voice. The text stays on screen.", unsupported: "This browser cannot read text aloud.",
      readIn: "Read in",
    },
    langs: {
      kicker: "Languages",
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
    impact: {
      tag: "In the demo factory", title: "Warned four days before the line stops.",
      note: "Illustrative data. Every figure is computed by the engine.",
      short: "kg of cement short", orders: "orders at risk", days: "days of warning",
      quoteLabel: "What the owner hears, word for word",
      optionA: "Option A", optionANote: "buys 5,040 kg from an unverified supplier and brings both orders back on time",
      engine: "0 AI", engineNote: "calculations. The language model only extracts; the scheduling engine does the maths.",
    },
    cta: { title: "Try it in a minute.", steps: ["Open the production desk.", "Press Run offline demo. No keys or internet needed.", "Then say or type one of the phrases above."], open: "Open the production desk" },
    footer: { product: "Product", landing: "Overview", desk: "Production desk", field: "Field recorder", controller: "Shared controller", speaks: "Speaks", note: "All factory data is fictional and illustrative. Nothing is sent to suppliers.", builtFor: "Built for India Runs on Voice by Scaler × Wispr Flow." },
  },
  ta: {
    banner: "India Runs on Voice-க்காக உருவாக்கப்பட்டது · Scaler × Wispr Flow · டிராக் 04",
    nav: { how: "எப்படி வேலை செய்கிறது", why: "ஏன் Wispr Flow", langs: "மொழிகள்", open: "டெஸ்க்கைத் திற" },
    hero: {
      title: "உற்பத்தி நிற்கும் முன்பே தாமதத்தை அறியுங்கள்.",
      sub: "சிறு இந்தியத் தொழிற்சாலைகளுக்கான குரல் வழி சப்ளையர் எச்சரிக்கை. தமிழ், இந்தி, ஆங்கிலம் அல்லது கலந்து பேசலாம்.",
      open: "உற்பத்தி டெஸ்க்கைத் திற", listen: "இந்தப் பக்கத்தைக் கேளுங்கள்", strip: "பேசும் மொழிகள்",
    },
    meet: {
      title: "ஒரு வாக்கியம் உள்ளே. பாதுகாப்பான திட்டம் வெளியே.",
      body: "பணியாளர்கள் நடந்ததைத் தங்கள் மொழியில் சொல்கிறார்கள். எந்த ஆர்டர்கள் ஆபத்தில் உள்ளன என்பதை உரிமையாளர் தீர்வுகளுடன், உற்பத்தி நிற்பதற்குப் பல நாட்கள் முன்பே பார்க்கிறார்.",
      cta: "உற்பத்தி டெஸ்க்கைத் திற", link: "டெஸ்க்கைத் திற",
      cards: [
        { name: "Warehouse", role: "குரலில் பதிவு", body: "என்ன வந்தது, எது குறைவு என்று சொல்லி, திரும்ப வாசிப்பதைக் கேட்டு, ஆம் என்று சேமிக்கிறார். ஆம் இல்லாமல் எதுவும் சேமிக்கப்படாது." },
        { name: "Owner", role: "முன்பே முடிவு", body: "எந்த ஆர்டர்கள் எவ்வளவு ஆபத்தில் உள்ளன என்று கேட்டு, தீர்வுகளை ஒப்பிட்டு, ஒன்றை ஏற்கிறார். சப்ளையர்களுக்கு எதுவும் அனுப்பப்படாது." },
      ],
      chips: { listening: "கேட்கிறது", wispr: "Wispr Flow · தமிழ்", yes: "ஆம், சேமி", no: "வேண்டாம்", late: "Bay Cement Supply · 3 நாள் தாமதம்", atRisk: "2 ஆர்டர்கள் ஆபத்தில்", optionA: "விருப்பம் A", optionB: "விருப்பம் B" },
    },
    how: {
      title: "சொல்லுங்கள், உறுதிசெய்யுங்கள், முடிவெடுங்கள்.",
      body: "குரல் தகவலை உள்ளே கொண்டுவருகிறது. ஒவ்வொரு கணக்கையும் AI அல்ல, ஒரு அட்டவணை இயந்திரம் செய்கிறது.",
      steps: [
        { title: "சொல்லுங்கள்", body: "ரெக்கார்டைத் தட்டி, என்ன வந்தது, எவ்வளவு பயன்பட்டது, எந்த விநியோகம் தாமதம் என்று சொல்லுங்கள்." },
        { title: "உறுதிசெய்யுங்கள்", body: "அளவு சொற்களாகத் திரும்ப வாசிக்கப்படும். ஆம், இல்லை அல்லது புதிய எண்ணைச் சொல்லுங்கள்." },
        { title: "முடிவெடுங்கள்", body: "இயந்திரம் அட்டவணையை மீண்டும் கணக்கிட்டு, ஒவ்வொரு தீர்வின் உண்மையான முடியும் தேதியைக் காட்டும்." },
      ],
      demo: { speaking: "பேசுகிறார்", save: "சேமிக்கலாமா?", dueBy: "கெடு" },
    },
    why: {
      kicker: "ஏன் Wispr Flow",
      title: "முதலில் பேச்சு சரியாக எழுத்தாக வேண்டும்.",
      body: "தொழிற்சாலைப் பேச்சு சத்தமானது, வேகமானது, வாக்கியத்தின் நடுவே மொழி மாறும். அடுத்து வரும் ஒவ்வொரு எண்ணும் பெயரும் கேட்டதைப் பொறுத்தது.",
      cta: "டெஸ்க்கில் பாருங்கள்", tag: "SupplyGuard-இல் Wispr Flow",
      cardTitle: "பேசிய வாக்கியத்திலிருந்து பாதுகாப்பான முடிவு வரை.",
      cardBody: "ஒவ்வொரு உரையிலும் அதை உருவாக்கிய இயந்திரத்தின் பெயர் இருக்கும். Wispr-இன் மூல உரை பதிவில் வைக்கப்படும்.",
      tabs: [
        { title: "கலந்த மொழிகள்", body: "தமிழ், இந்தி, ஆங்கிலம் குறிப்புகள் ஒன்றாகச் செல்கின்றன. பேசும்போதே மொழியை மாற்றலாம்." },
        { title: "எங்கள் சொற்கள்", body: "பொருள், சப்ளையர், ஆர்டர் பெயர்கள் தனி அகராதியாக Wispr-க்குச் செல்கின்றன. ORD-241 சரியாக ORD-241 என்றே வரும்." },
        { title: "சுத்தமான உரை", body: "Wispr தேவையற்ற சொற்களை நீக்கி நிறுத்தக்குறிகளைச் சேர்க்கிறது. மூல உரை மாற்றமின்றி வைக்கப்படும்." },
        { title: "சாவி சர்வரில்", body: "உலாவிக்குக் குறுகிய கால டோக்கன் மட்டுமே. சாவி இல்லையெனில் உலாவிப் பேச்சு அல்லது தட்டச்சுக்கு மாறி, அதைச் சொல்லும்." },
      ],
      honesty: "தொழிற்சாலை வாக்கியங்களில் Wispr துல்லியத்தை இன்னும் அளவிடவில்லை. போன் சோதனைகள் அடுத்து.",
      screenshot: "சிமெண்ட் தாமதத்துக்குப் பிறகு உற்பத்தி டெஸ்க் (மாதிரித் தரவு)",
      builtFor: "இதற்காக உருவாக்கப்பட்டது",
    },
    listen: {
      title: "SupplyGuard-ஐக் கேளுங்கள்.",
      body: "ஒவ்வொரு பதிலையும் உங்கள் போனின் குரலில் ஆங்கிலம், தமிழ் அல்லது இந்தியில், 35 சொற்களுக்குள் சிறு பகுதிகளாகக் கேட்கலாம். இந்தப் பக்கத்திலேயே முயற்சிக்கவும்.",
      play: "இயக்கு", stop: "நிறுத்து", progress: "பகுதி {n} / {m}",
      missing: "இந்தச் சாதனத்தில் {lang} குரல் இல்லை. உரை திரையிலேயே இருக்கும்.", unsupported: "இந்த உலாவியால் உரையை வாசிக்க முடியாது.",
      readIn: "வாசிக்கும் மொழி",
    },
    langs: {
      kicker: "மொழிகள்",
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
    impact: {
      tag: "டெமோ தொழிற்சாலையில்", title: "உற்பத்தி நிற்பதற்கு நான்கு நாட்கள் முன்பே எச்சரிக்கை.",
      note: "மாதிரித் தரவு. ஒவ்வொரு எண்ணையும் இயந்திரம் கணக்கிட்டது.",
      short: "கிலோ சிமெண்ட் குறைவு", orders: "ஆர்டர்கள் ஆபத்தில்", days: "நாட்கள் முன்பே எச்சரிக்கை",
      quoteLabel: "உரிமையாளர் கேட்பது, அப்படியே",
      optionA: "விருப்பம் A", optionANote: "சரிபார்க்கப்படாத சப்ளையரிடம் 5,040 கிலோ வாங்கி, இரண்டு ஆர்டர்களையும் நேரத்துக்குக் கொண்டுவரும்",
      engine: "0 AI", engineNote: "கணக்குகள். மொழி மாதிரி தகவலை மட்டும் பிரித்தெடுக்கும்; கணக்கை அட்டவணை இயந்திரம் செய்யும்.",
    },
    cta: { title: "ஒரு நிமிடத்தில் முயற்சிக்கவும்.", steps: ["உற்பத்தி டெஸ்க்கைத் திறக்கவும்.", "Run offline demo-வை அழுத்தவும். சாவியோ இணையமோ தேவையில்லை.", "பிறகு மேலே உள்ள ஒரு வாக்கியத்தைச் சொல்லவும் அல்லது தட்டச்சு செய்யவும்."], open: "உற்பத்தி டெஸ்க்கைத் திற" },
    footer: { product: "தயாரிப்பு", landing: "அறிமுகம்", desk: "உற்பத்தி டெஸ்க்", field: "களப் பதிவு", controller: "பகிர்ந்த கட்டுப்பாடு", speaks: "பேசும் மொழிகள்", note: "அனைத்துத் தொழிற்சாலைத் தரவும் கற்பனையானது, விளக்கத்துக்கானது. சப்ளையர்களுக்கு எதுவும் அனுப்பப்படாது.", builtFor: "Scaler × Wispr Flow நடத்தும் India Runs on Voice-க்காக உருவாக்கப்பட்டது." },
  },
  hi: {
    banner: "India Runs on Voice के लिए बनाया गया · Scaler × Wispr Flow · ट्रैक 04",
    nav: { how: "यह कैसे काम करता है", why: "Wispr Flow क्यों", langs: "भाषाएँ", open: "डेस्क खोलें" },
    hero: {
      title: "लाइन रुकने से पहले देरी की खबर पाएँ।",
      sub: "छोटी भारतीय फ़ैक्टरियों के लिए आवाज़ से चलने वाली सप्लायर चेतावनी। तमिल, हिंदी, अंग्रेज़ी या मिली-जुली भाषा में बोलें।",
      open: "प्रोडक्शन डेस्क खोलें", listen: "यह पेज सुनें", strip: "इन भाषाओं में बोलें",
    },
    meet: {
      title: "एक वाक्य अंदर। सुरक्षित योजना बाहर।",
      body: "कर्मचारी अपनी भाषा में बताते हैं कि क्या हुआ। मालिक देखता है कि इससे कौन से ऑर्डर खतरे में हैं, विकल्पों के साथ, लाइन रुकने से कई दिन पहले।",
      cta: "प्रोडक्शन डेस्क खोलें", link: "डेस्क खोलें",
      cards: [
        { name: "Warehouse", role: "आवाज़ से दर्ज", body: "बताता है क्या आया या क्या कम है, पढ़कर सुनता है, और हाँ कहकर सेव करता है। हाँ के बिना कुछ सेव नहीं होता।" },
        { name: "Owner", role: "पहले से फ़ैसला", body: "सुनता है कि कौन से ऑर्डर कितने खतरे में हैं, विकल्पों की तुलना करता है और एक को मंज़ूरी देता है। सप्लायरों को कुछ नहीं भेजा जाता।" },
      ],
      chips: { listening: "सुन रहा है", wispr: "Wispr Flow · तमिल", yes: "हाँ, सेव करें", no: "नहीं", late: "Bay Cement Supply · 3 दिन देर", atRisk: "2 ऑर्डर खतरे में", optionA: "विकल्प A", optionB: "विकल्प B" },
    },
    how: {
      title: "बोलें, पुष्टि करें, फ़ैसला करें।",
      body: "आवाज़ से जानकारी अंदर आती है। हर गणना AI नहीं, एक शेड्यूलिंग इंजन करता है।",
      steps: [
        { title: "बोलें", body: "रिकॉर्ड दबाएँ और बताएँ क्या आया, कितना इस्तेमाल हुआ, या कौन सी डिलीवरी देर से है।" },
        { title: "पुष्टि करें", body: "मात्रा शब्दों में पढ़कर सुनाई जाती है। आप हाँ, नहीं या नई संख्या बोलें।" },
        { title: "फ़ैसला करें", body: "इंजन शेड्यूल फिर से गिनता है और हर विकल्प की असली पूरा होने की तारीख दिखाता है।" },
      ],
      demo: { speaking: "बोल रहे हैं", save: "सेव करें?", dueBy: "समय सीमा" },
    },
    why: {
      kicker: "Wispr Flow क्यों",
      title: "सबसे पहले ट्रांसक्रिप्ट सही होना चाहिए।",
      body: "फ़ैक्टरी की बोली शोर भरी और तेज़ होती है, और वाक्य के बीच भाषा बदलती है। आगे का हर नंबर और नाम इसी पर निर्भर है कि क्या सुना गया।",
      cta: "डेस्क पर देखें", tag: "SupplyGuard में Wispr Flow",
      cardTitle: "बोले गए वाक्य से सुरक्षित फ़ैसले तक।",
      cardBody: "हर ट्रांसक्रिप्ट पर लिखा होता है कि उसे किस इंजन ने बनाया, और Wispr का मूल टेक्स्ट लॉग में रखा जाता है।",
      tabs: [
        { title: "मिली-जुली भाषाएँ", body: "तमिल, हिंदी और अंग्रेज़ी के संकेत एक साथ जाते हैं, ताकि कर्मचारी बोलते-बोलते भाषा बदल सके।" },
        { title: "हमारे शब्द", body: "सामान, सप्लायर और ऑर्डर के नाम Wispr को कस्टम डिक्शनरी के रूप में जाते हैं, इसलिए ORD-241 सही ORD-241 ही आता है।" },
        { title: "साफ़ टेक्स्ट", body: "Wispr फ़ालतू शब्द हटाकर विराम चिह्न जोड़ता है। उसका मूल ट्रांसक्रिप्ट बिना बदले रखा जाता है।" },
        { title: "चाबी सर्वर पर", body: "ब्राउज़र को सिर्फ़ थोड़ी देर का टोकन मिलता है। चाबी न हो तो ऐप ब्राउज़र स्पीच या टाइपिंग पर चला जाता है और यह बताता है।" },
      ],
      honesty: "फ़ैक्टरी वाक्यों पर Wispr की सटीकता हमने अभी नहीं मापी है। फ़ोन टेस्ट अगले हैं।",
      screenshot: "सीमेंट की देरी के बाद प्रोडक्शन डेस्क (उदाहरण डेटा)",
      builtFor: "इसके लिए बनाया गया",
    },
    listen: {
      title: "SupplyGuard को सुनें।",
      body: "हर जवाब आपके फ़ोन की आवाज़ में अंग्रेज़ी, तमिल या हिंदी में, 35 शब्दों तक के छोटे हिस्सों में सुना जा सकता है। इसी पेज पर आज़माएँ।",
      play: "चलाएँ", stop: "रोकें", progress: "हिस्सा {n} / {m}",
      missing: "इस डिवाइस पर {lang} आवाज़ नहीं है। टेक्स्ट स्क्रीन पर रहेगा।", unsupported: "यह ब्राउज़र टेक्स्ट पढ़कर नहीं सुना सकता।",
      readIn: "पढ़ने की भाषा",
    },
    langs: {
      kicker: "भाषाएँ",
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
    impact: {
      tag: "डेमो फ़ैक्टरी में", title: "लाइन रुकने से चार दिन पहले चेतावनी।",
      note: "उदाहरण डेटा। हर आँकड़ा इंजन ने गिना है।",
      short: "किलो सीमेंट कम", orders: "ऑर्डर खतरे में", days: "दिन पहले चेतावनी",
      quoteLabel: "मालिक जो सुनता है, शब्दशः",
      optionA: "विकल्प A", optionANote: "एक असत्यापित सप्लायर से 5,040 किलो खरीदकर दोनों ऑर्डर समय पर लाता है",
      engine: "0 AI", engineNote: "गणनाएँ। भाषा मॉडल सिर्फ़ जानकारी निकालता है; गणित शेड्यूलिंग इंजन करता है।",
    },
    cta: { title: "एक मिनट में आज़माएँ।", steps: ["प्रोडक्शन डेस्क खोलें।", "Run offline demo दबाएँ। कोई चाबी या इंटरनेट नहीं चाहिए।", "फिर ऊपर दिया कोई वाक्य बोलें या टाइप करें।"], open: "प्रोडक्शन डेस्क खोलें" },
    footer: { product: "प्रोडक्ट", landing: "परिचय", desk: "प्रोडक्शन डेस्क", field: "फ़ील्ड रिकॉर्डर", controller: "साझा कंट्रोलर", speaks: "भाषाएँ", note: "सारा फ़ैक्टरी डेटा काल्पनिक और उदाहरण के लिए है। सप्लायरों को कुछ नहीं भेजा जाता।", builtFor: "Scaler × Wispr Flow के India Runs on Voice के लिए बनाया गया।" },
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
    c.meet.title, c.meet.body, ...c.meet.cards.map((s) => `${s.name}. ${s.body}`),
    c.how.title, c.how.body, ...c.how.steps.map((s) => `${s.title}. ${s.body}`),
    c.why.title, c.why.body, ...c.why.tabs.map((s) => `${s.title}. ${s.body}`), c.why.honesty,
    c.impact.title, c.impact.note,
    c.langs.title, c.langs.intro,
    c.cta.title, ...c.cta.steps,
  ];
}
