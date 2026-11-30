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

export interface LandingCopy {
  banner: string;
  nav: { how: string; why: string; langs: string; open: string };
  hero: { title: string; sub: string; open: string; read: string; strip: string };
  what: { kicker: string; title: string; body: string; steps: { title: string; body: string }[] };
  stats: { title: string; note: string; short: string; orders: string; days: string };
  why: { kicker: string; title: string; intro: string; cards: { title: string; body: string }[]; honesty: string };
  langs: { kicker: string; title: string; intro: string; roles: Record<Phrase["role"], string>; after: string;
    outcomes: Record<Outcome, string> };
  voice: { kicker: string; title: string; body: string };
  read: { start: string; stop: string; progress: string; missing: string; listen: string; unsupported: string };
  try: { title: string; steps: string[]; open: string };
  footer: string;
}

export const COPY: Record<ReplyLanguage, LandingCopy> = {
  en: {
    banner: "India Runs on Voice · Scaler × Wispr Flow · Track 04: Livelihoods and small business",
    nav: { how: "How it works", why: "Why Wispr Flow", langs: "Languages", open: "Open the desk" },
    hero: {
      title: "Hear the delay before the line stops.",
      sub: "Say a supplier or stock update in Tamil, Hindi, English or a mix. SupplyGuard confirms it, then shows which customer orders are at risk and what you can do.",
      open: "Open the production desk", read: "Read this page aloud", strip: "Speak in",
    },
    what: {
      kicker: "What it is",
      title: "A decision tool, not a recording tool.",
      body: "Small factories hear about supplier slips by phone or WhatsApp, and the plan doesn't change until the line runs out. SupplyGuard turns one spoken sentence into a confirmed update and reruns the schedule.",
      steps: [
        { title: "Speak", body: "Tap record and say what arrived, what was used, or which delivery is late." },
        { title: "Confirm", body: "Quantities are read back in words. Nothing is saved until you say yes." },
        { title: "Decide", body: "A scheduling engine, not AI, recalculates shortfalls and finish dates and gives the owner recovery options." },
      ],
    },
    stats: { title: "In the demo factory", note: "Illustrative data, computed by the engine", short: "kg of cement short", orders: "orders at risk", days: "days of warning before the line stalls" },
    why: {
      kicker: "Why Wispr Flow",
      title: "The transcript has to be right first.",
      intro: "Factory speech is noisy, fast and mixes languages. Every number and name that follows depends on what was heard.",
      cards: [
        { title: "Mixed languages in one sentence", body: "We send Tamil, Hindi and English hints together, so a worker can switch languages mid-sentence." },
        { title: "Our words, spelled right", body: "Material, supplier and order names go to Wispr as a custom dictionary, so Bay Cement Supply and ORD-241 come back the way the system knows them." },
        { title: "Clean text, raw text kept", body: "Wispr removes fillers and adds punctuation. We still keep its raw transcript, unchanged, in the activity log." },
        { title: "The key stays on the server", body: "The browser only gets a short-lived token. Without a key, the app switches to browser speech or typing and says so." },
      ],
      honesty: "Every transcript is labelled with the engine that produced it. We have not yet measured Wispr's accuracy on factory phrases; those phone tests come next.",
    },
    langs: {
      kicker: "Languages",
      title: "Say it your way.",
      intro: "Try these on the production desk. Deliveries are logged in the Warehouse role; delays and questions need the Owner role.",
      roles: { staff: "Warehouse", owner: "Owner" }, after: "Answer to",
      outcomes: {
        receipt: "Reads the quantity back and asks before saving",
        receiptTomorrow: "Logs it as a delivery expected tomorrow",
        delay: "Shows 5,040 kg short and two orders at risk",
        query: "Says which orders are at risk",
        confirm: "Saves the update",
        correct: "Changes the quantity and asks again",
      },
    },
    voice: {
      kicker: "Read aloud",
      title: "It talks back in your language.",
      body: "Every reply can be read aloud in English, Tamil or Hindi with your phone's own voices, in short parts of at most 35 words. If your phone has no Tamil or Hindi voice, the reply stays on screen.",
    },
    read: {
      start: "Read this page aloud", stop: "Stop reading", progress: "Reading part {n} of {m}",
      missing: "This device has no {lang} voice. The text stays on screen.", listen: "Listen",
      unsupported: "This browser cannot read text aloud.",
    },
    try: { title: "Try it in a minute.", steps: ["Open the production desk.", "Press Run offline demo. No keys or internet needed.", "Then type or say one of the phrases above."], open: "Open the production desk" },
    footer: "All factory data is fictional and illustrative. Nothing is sent to suppliers. Built for India Runs on Voice by Scaler × Wispr Flow.",
  },
  ta: {
    banner: "India Runs on Voice · Scaler × Wispr Flow · டிராக் 04: வாழ்வாதாரம் மற்றும் சிறு தொழில்",
    nav: { how: "எப்படி வேலை செய்கிறது", why: "ஏன் Wispr Flow", langs: "மொழிகள்", open: "டெஸ்க்கைத் திற" },
    hero: {
      title: "உற்பத்தி நிற்கும் முன்பே தாமதத்தை அறியுங்கள்.",
      sub: "சப்ளையர் அல்லது ஸ்டாக் தகவலைத் தமிழ், இந்தி, ஆங்கிலம் அல்லது கலந்து சொல்லுங்கள். SupplyGuard அதை உறுதிசெய்து, எந்த ஆர்டர்கள் ஆபத்தில் உள்ளன, என்ன செய்யலாம் என்று காட்டும்.",
      open: "உற்பத்தி டெஸ்க்கைத் திற", read: "இந்தப் பக்கத்தை வாசித்துக் காட்டு", strip: "பேசும் மொழிகள்",
    },
    what: {
      kicker: "இது என்ன",
      title: "இது பதிவு செய்யும் கருவி அல்ல, முடிவெடுக்கும் கருவி.",
      body: "சிறு தொழிற்சாலைகள் சப்ளையர் தாமதத்தை போன் அல்லது WhatsApp மூலம் கேட்கின்றன. ஆனால் உற்பத்தி நிற்கும் வரை திட்டம் மாறுவதில்லை. SupplyGuard ஒரு வாக்கியத்தை உறுதிசெய்யப்பட்ட பதிவாக மாற்றி, அட்டவணையை மீண்டும் கணக்கிடுகிறது.",
      steps: [
        { title: "சொல்லுங்கள்", body: "ரெக்கார்டைத் தட்டி, என்ன வந்தது, எவ்வளவு பயன்பட்டது, எந்த விநியோகம் தாமதம் என்று சொல்லுங்கள்." },
        { title: "உறுதிசெய்யுங்கள்", body: "அளவு சொற்களாகத் திரும்ப வாசிக்கப்படும். நீங்கள் ஆம் என்று சொல்லும் வரை எதுவும் சேமிக்கப்படாது." },
        { title: "முடிவெடுங்கள்", body: "AI அல்ல, ஒரு அட்டவணை இயந்திரம் பற்றாக்குறையையும் முடியும் தேதிகளையும் கணக்கிட்டு, உரிமையாளருக்குத் தீர்வுகளைக் காட்டும்." },
      ],
    },
    stats: { title: "டெமோ தொழிற்சாலையில்", note: "மாதிரித் தரவு, இயந்திரம் கணக்கிட்டது", short: "கிலோ சிமெண்ட் குறைவு", orders: "ஆர்டர்கள் ஆபத்தில்", days: "நாட்கள் முன்பே எச்சரிக்கை" },
    why: {
      kicker: "ஏன் Wispr Flow",
      title: "முதலில் பேச்சு சரியாக எழுத்தாக வேண்டும்.",
      intro: "தொழிற்சாலைப் பேச்சு சத்தமானது, வேகமானது, மொழிகள் கலந்தது. அடுத்து வரும் ஒவ்வொரு எண்ணும் பெயரும் கேட்டதைப் பொறுத்தது.",
      cards: [
        { title: "ஒரே வாக்கியத்தில் பல மொழிகள்", body: "தமிழ், இந்தி, ஆங்கிலம் மூன்றின் குறிப்புகளையும் ஒன்றாக அனுப்புகிறோம். பேசும்போதே மொழியை மாற்றலாம்." },
        { title: "எங்கள் சொற்கள், சரியான எழுத்தில்", body: "பொருள், சப்ளையர், ஆர்டர் பெயர்கள் தனி அகராதியாக Wispr-க்குச் செல்கின்றன. Bay Cement Supply, ORD-241 போன்றவை சரியாக வரும்." },
        { title: "சுத்தமான உரை, மூல உரையும் பாதுகாப்பு", body: "Wispr தேவையற்ற சொற்களை நீக்கி நிறுத்தக்குறிகளைச் சேர்க்கிறது. அதன் மூல உரையை மாற்றாமல் பதிவில் வைக்கிறோம்." },
        { title: "சாவி சர்வரில் மட்டும்", body: "உலாவிக்குக் குறுகிய கால டோக்கன் மட்டுமே கிடைக்கும். சாவி இல்லையெனில் உலாவிப் பேச்சு அல்லது தட்டச்சுக்கு மாறி, அதைத் திரையில் சொல்லும்." },
      ],
      honesty: "ஒவ்வொரு உரையிலும் அதை உருவாக்கிய இயந்திரத்தின் பெயர் இருக்கும். தொழிற்சாலை வாக்கியங்களில் Wispr துல்லியத்தை இன்னும் அளவிடவில்லை; போன் சோதனைகள் அடுத்து.",
    },
    langs: {
      kicker: "மொழிகள்",
      title: "உங்கள் முறையில் சொல்லுங்கள்.",
      intro: "இவற்றை உற்பத்தி டெஸ்க்கில் முயற்சிக்கவும். வரவுகளை Warehouse பங்கில் பதியலாம்; தாமதங்களுக்கும் கேள்விகளுக்கும் Owner பங்கு தேவை.",
      roles: { staff: "Warehouse", owner: "Owner" }, after: "இதற்குப் பதில்",
      outcomes: {
        receipt: "அளவைத் திரும்ப வாசித்து, சேமிக்கலாமா என்று கேட்கும்",
        receiptTomorrow: "நாளை வரும் விநியோகமாகப் பதியும்",
        delay: "5,040 கிலோ குறைவு, இரண்டு ஆர்டர்கள் ஆபத்தில் என்று காட்டும்",
        query: "எந்த ஆர்டர்கள் ஆபத்தில் உள்ளன என்று சொல்லும்",
        confirm: "பதிவைச் சேமிக்கும்",
        correct: "அளவை மாற்றி மீண்டும் கேட்கும்",
      },
    },
    voice: {
      kicker: "வாசித்துக் காட்டும்",
      title: "உங்கள் மொழியிலேயே பதில் சொல்லும்.",
      body: "ஒவ்வொரு பதிலையும் உங்கள் போனின் குரலில் தமிழ், இந்தி அல்லது ஆங்கிலத்தில் கேட்கலாம். 35 சொற்களுக்குள் சிறு பகுதிகளாக வாசிக்கும். தமிழ் அல்லது இந்தி குரல் இல்லையெனில், பதில் திரையிலேயே இருக்கும்.",
    },
    read: {
      start: "இந்தப் பக்கத்தை வாசித்துக் காட்டு", stop: "நிறுத்து", progress: "பகுதி {n} / {m} வாசிக்கிறது",
      missing: "இந்தச் சாதனத்தில் {lang} குரல் இல்லை. உரை திரையிலேயே இருக்கும்.", listen: "கேட்க",
      unsupported: "இந்த உலாவியால் உரையை வாசிக்க முடியாது.",
    },
    try: { title: "ஒரு நிமிடத்தில் முயற்சிக்கவும்.", steps: ["உற்பத்தி டெஸ்க்கைத் திறக்கவும்.", "Run offline demo-வை அழுத்தவும். சாவியோ இணையமோ தேவையில்லை.", "பிறகு மேலே உள்ள ஒரு வாக்கியத்தைத் தட்டச்சு செய்யவும் அல்லது சொல்லவும்."], open: "உற்பத்தி டெஸ்க்கைத் திற" },
    footer: "அனைத்துத் தொழிற்சாலைத் தரவும் கற்பனையானது, விளக்கத்துக்கானது. சப்ளையர்களுக்கு எதுவும் அனுப்பப்படாது. Scaler × Wispr Flow நடத்தும் India Runs on Voice-க்காக உருவாக்கப்பட்டது.",
  },
  hi: {
    banner: "India Runs on Voice · Scaler × Wispr Flow · ट्रैक 04: आजीविका और छोटे व्यापार",
    nav: { how: "यह कैसे काम करता है", why: "Wispr Flow क्यों", langs: "भाषाएँ", open: "डेस्क खोलें" },
    hero: {
      title: "लाइन रुकने से पहले देरी की खबर पाएँ।",
      sub: "सप्लायर या स्टॉक की खबर तमिल, हिंदी, अंग्रेज़ी या मिली-जुली भाषा में बोलें। SupplyGuard उसकी पुष्टि करता है और बताता है कि कौन से ऑर्डर खतरे में हैं और आप क्या कर सकते हैं।",
      open: "प्रोडक्शन डेस्क खोलें", read: "यह पेज पढ़कर सुनाएँ", strip: "इन भाषाओं में बोलें",
    },
    what: {
      kicker: "यह क्या है",
      title: "रिकॉर्ड रखने का नहीं, फ़ैसला लेने का टूल।",
      body: "छोटी फ़ैक्टरियों को सप्लायर की देरी फ़ोन या WhatsApp पर पता चलती है, पर लाइन रुकने तक योजना नहीं बदलती। SupplyGuard एक बोले गए वाक्य को पुष्टि किए गए अपडेट में बदलकर शेड्यूल फिर से गिनता है।",
      steps: [
        { title: "बोलें", body: "रिकॉर्ड दबाएँ और बताएँ क्या आया, कितना इस्तेमाल हुआ, या कौन सी डिलीवरी देर से है।" },
        { title: "पुष्टि करें", body: "मात्रा शब्दों में पढ़कर सुनाई जाती है। आपके हाँ कहे बिना कुछ सेव नहीं होता।" },
        { title: "फ़ैसला करें", body: "AI नहीं, एक शेड्यूलिंग इंजन कमी और पूरा होने की तारीखें गिनता है और मालिक को विकल्प देता है।" },
      ],
    },
    stats: { title: "डेमो फ़ैक्टरी में", note: "उदाहरण डेटा, इंजन द्वारा गणना", short: "किलो सीमेंट कम", orders: "ऑर्डर खतरे में", days: "दिन पहले चेतावनी, लाइन रुकने से पहले" },
    why: {
      kicker: "Wispr Flow क्यों",
      title: "सबसे पहले ट्रांसक्रिप्ट सही होना चाहिए।",
      intro: "फ़ैक्टरी की बोली शोर भरी, तेज़ और मिली-जुली होती है। आगे का हर नंबर और नाम इसी पर निर्भर है कि क्या सुना गया।",
      cards: [
        { title: "एक वाक्य में कई भाषाएँ", body: "हम तमिल, हिंदी और अंग्रेज़ी के संकेत एक साथ भेजते हैं, ताकि कर्मचारी बोलते-बोलते भाषा बदल सके।" },
        { title: "हमारे शब्द, सही वर्तनी में", body: "सामान, सप्लायर और ऑर्डर के नाम Wispr को कस्टम डिक्शनरी के रूप में जाते हैं, इसलिए Bay Cement Supply और ORD-241 सही लिखे आते हैं।" },
        { title: "साफ़ टेक्स्ट, मूल टेक्स्ट भी सुरक्षित", body: "Wispr फ़ालतू शब्द हटाकर विराम चिह्न जोड़ता है। उसका मूल ट्रांसक्रिप्ट हम लॉग में बिना बदले रखते हैं।" },
        { title: "चाबी सिर्फ़ सर्वर पर", body: "ब्राउज़र को सिर्फ़ थोड़ी देर का टोकन मिलता है। चाबी न हो तो ऐप ब्राउज़र स्पीच या टाइपिंग पर चला जाता है और यह बताता है।" },
      ],
      honesty: "हर ट्रांसक्रिप्ट पर लिखा होता है कि उसे किस इंजन ने बनाया। फ़ैक्टरी वाक्यों पर Wispr की सटीकता हमने अभी नहीं मापी है; फ़ोन टेस्ट अगले हैं।",
    },
    langs: {
      kicker: "भाषाएँ",
      title: "अपने तरीके से बोलें।",
      intro: "इन्हें प्रोडक्शन डेस्क पर आज़माएँ। माल आने की खबर Warehouse भूमिका में दर्ज होती है; देरी और सवालों के लिए Owner भूमिका चाहिए।",
      roles: { staff: "Warehouse", owner: "Owner" }, after: "इसके जवाब में",
      outcomes: {
        receipt: "मात्रा पढ़कर सुनाता है और सेव करने से पहले पूछता है",
        receiptTomorrow: "कल आने वाली डिलीवरी के रूप में दर्ज करता है",
        delay: "5,040 किलो कमी और दो ऑर्डर खतरे में दिखाता है",
        query: "बताता है कि कौन से ऑर्डर खतरे में हैं",
        confirm: "अपडेट सेव करता है",
        correct: "मात्रा बदलकर फिर पूछता है",
      },
    },
    voice: {
      kicker: "पढ़कर सुनाना",
      title: "आपकी भाषा में जवाब देता है।",
      body: "हर जवाब आपके फ़ोन की आवाज़ में अंग्रेज़ी, तमिल या हिंदी में सुना जा सकता है, 35 शब्दों तक के छोटे हिस्सों में। फ़ोन में तमिल या हिंदी आवाज़ न हो तो जवाब स्क्रीन पर रहता है।",
    },
    read: {
      start: "यह पेज पढ़कर सुनाएँ", stop: "रोकें", progress: "हिस्सा {n} / {m} पढ़ा जा रहा है",
      missing: "इस डिवाइस पर {lang} आवाज़ नहीं है। टेक्स्ट स्क्रीन पर रहेगा।", listen: "सुनें",
      unsupported: "यह ब्राउज़र टेक्स्ट पढ़कर नहीं सुना सकता।",
    },
    try: { title: "एक मिनट में आज़माएँ।", steps: ["प्रोडक्शन डेस्क खोलें।", "Run offline demo दबाएँ। कोई चाबी या इंटरनेट नहीं चाहिए।", "फिर ऊपर दिया कोई वाक्य टाइप करें या बोलें।"], open: "प्रोडक्शन डेस्क खोलें" },
    footer: "सारा फ़ैक्टरी डेटा काल्पनिक और उदाहरण के लिए है। सप्लायरों को कुछ नहीं भेजा जाता। Scaler × Wispr Flow के India Runs on Voice के लिए बनाया गया।",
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
    c.what.title, c.what.body, ...c.what.steps.map((s) => `${s.title}. ${s.body}`),
    c.why.title, c.why.intro, ...c.why.cards.map((s) => `${s.title}. ${s.body}`), c.why.honesty,
    c.langs.title, c.langs.intro,
    c.voice.title, c.voice.body,
    c.try.title, ...c.try.steps,
  ];
}
