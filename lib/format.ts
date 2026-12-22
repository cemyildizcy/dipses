export type Lang = "tr" | "en";
const loc = { tr: "tr-TR", en: "en-GB" };
/** All times on the site are Türkiye time. */
export const clock = (ms: number, lang: Lang, seconds = true) => new Intl.DateTimeFormat(loc[lang], { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}), hour12: false }).format(ms);
export const day = (ms: number, lang: Lang) => new Intl.DateTimeFormat(loc[lang], { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric" }).format(ms);
export const percent = (v: number, lang: Lang) => { const n = Math.round(v * 100); return lang === "tr" ? `%${n}` : `${n}%`; };
export const num = (v: number, lang: Lang, digits = 1) => v.toLocaleString(loc[lang], { minimumFractionDigits: digits, maximumFractionDigits: digits });
