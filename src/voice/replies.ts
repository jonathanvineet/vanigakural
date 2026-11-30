import type { FactoryState, ExtractedEvent, MaterialId, RecoveryOption, RiskResult, SupplierId } from "@/contracts";
import { MATERIAL_NAMES, SUPPLIER_NAMES } from "@/nlu/catalog";
import { readback } from "@/nlu/readback";
import { riskSummary } from "@/engine/answers";
import { REPLY_LANGUAGES, type ReplyLanguage } from "./languages";

export function phrase(language: ReplyLanguage, en: string, ta: string, hi: string) {
  return { en, ta, hi }[language];
}

export function localDate(language: ReplyLanguage, date: string) {
  return new Intl.DateTimeFormat(REPLY_LANGUAGES[language].locale, {
    day: "numeric", month: "long", timeZone: "UTC",
  }).format(new Date(date + "T00:00:00Z"));
}

export function materialName(language: ReplyLanguage, state: FactoryState, id: MaterialId) {
  return (language === "en" ? undefined : MATERIAL_NAMES[id]?.[language]) ??
    state.materials.find((material) => material.id === id)?.name ?? id;
}

export function supplierName(language: ReplyLanguage, state: FactoryState, id: SupplierId) {
  return (language === "en" ? undefined : SUPPLIER_NAMES[id]?.[language]) ??
    state.suppliers.find((supplier) => supplier.id === id)?.name ?? id;
}

export function localizedReadback(language: ReplyLanguage, event: ExtractedEvent, state: FactoryState, today: string, includeStock = true) {
  if (language === "en" || !event.material || event.quantity == null) return readback(event, state, today, includeStock);
  const unit = event.unit === "kg" ? phrase(language, "", " கிலோ", " किलो") : "";
  const amount = `${event.quantity}${unit} ${materialName(language, state, event.material)}`;
  const supplier = event.supplier ? supplierName(language, state, event.supplier) : null;
  const from = supplier ? phrase(language, "", `${supplier} நிறுவனத்திடமிருந்து `, `${supplier} से `) : "";
  let description: string;
  if (event.event_type === "stock_shortage") {
    description = phrase(language, "", `${from}${amount} குறைவாக உள்ளது.`, `${from}${amount} कम है।`);
  } else if (event.event_type === "material_used") {
    description = phrase(language, "", `${amount} பயன்படுத்தப்பட்டன.`, `${amount} का इस्तेमाल हुआ।`);
  } else if (event.date && event.date > today) {
    const date = localDate(language, event.date);
    description = phrase(language, "", `${date} அன்று ${from}${amount} வரும்.`, `${date} को ${from}${amount} आने की उम्मीद है।`);
  } else {
    description = phrase(language, "", `${from}${amount} வந்தன.`, `${from}${amount} मिलीं।`);
  }
  return `${description} ${phrase(language, "", "இந்தப் பதிவைச் சேமிக்கலாமா?", "क्या यह अपडेट सहेज दूँ?")}`;
}

export function localizedRisk(language: ReplyLanguage, state: FactoryState, risk: RiskResult) {
  if (language === "en") return riskSummary(state, risk);
  const orders = risk.at_risk_order_ids.join(", ");
  if (!orders) return phrase(language, "", "எந்த ஆர்டரும் ஆபத்தில் இல்லை.", "कोई ऑर्डर खतरे में नहीं है।");
  const short = risk.materials.find((material) => material.shortfall > 0);
  const alert = phrase(language, "", `ஆபத்தில் உள்ள ஆர்டர்கள்: ${orders}.`, `खतरे में ऑर्डर: ${orders}।`);
  if (!short) return alert;
  const material = materialName(language, state, short.material_id);
  const unit = state.materials.find((item) => item.id === short.material_id)?.unit === "kg" ? phrase(language, "", " கிலோ", " किलो") : "";
  return alert + phrase(language, "", ` ${short.shortfall}${unit} ${material} குறைவாக உள்ளன.`, ` ${short.shortfall}${unit} ${material} कम हैं।`);
}

export function localizedOptions(language: ReplyLanguage, options: RecoveryOption[]) {
  return options.map((option) => {
    const count = option.result.at_risk_order_ids.length;
    const title = option.id === "A"
      ? phrase(language, "", "மாற்று சப்ளையரிடமிருந்து வாங்குதல்", "वैकल्पिक सप्लायर से खरीद")
      : phrase(language, "", "உற்பத்தி வரிசையை மாற்றுதல்", "उत्पादन क्रम बदलना");
    const outcome = phrase(language, "", `ஆபத்தில் உள்ள ஆர்டர்கள்: ${count}.`, `खतरे में ऑर्डर: ${count}।`);
    const caution = option.unverified_supplier
      ? phrase(language, "", " வாங்கும் முன் சப்ளையரிடம் உறுதிசெய்யவும்.", " खरीद से पहले सप्लायर से पुष्टि करें।") : "";
    return `${option.id}. ${title}. ${outcome}${caution}`;
  }).join(" ");
}
