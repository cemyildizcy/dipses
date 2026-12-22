import type { Metadata } from "next";
import type { Lang } from "./format";
import { TEXT } from "./text";

const host = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3210");
export function meta(lang: Lang, tr: string, en: string, title = TEXT[lang].title, description = TEXT[lang].description): Metadata {
  const url = lang === "tr" ? tr : en;
  return { metadataBase: new URL(host), title, description, alternates: { canonical: url, languages: { tr, en, "x-default": tr } }, authors: [{ name: "Cem Yıldız", url: "https://cemyildiz.net" }],
    openGraph: { title, description, url, siteName: "Dipses", locale: lang === "tr" ? "tr_TR" : "en_GB", type: "website", images: [{ url: "/og.png", width: 1200, height: 630 }] }, twitter: { card: "summary_large_image" } };
}
