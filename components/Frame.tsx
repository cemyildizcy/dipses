import Link from "next/link";
import type { ReactNode } from "react";
import type { Lang } from "@/lib/format";
import { TEXT } from "@/lib/text";

const PATHS = { home: { tr: "/", en: "/en" }, about: { tr: "/nasil-yapildi", en: "/en/how-it-was-made" } };
export default function Frame({ lang, page, children }: { lang: Lang; page: "home" | "about"; children: ReactNode }) {
  const t = TEXT[lang], other = lang === "tr" ? "en" : "tr";
  return (
    <div className={`page ${page}`}>
      <a className="skip" href="#main">{t.skip}</a>
      <header>
        <Link className="word" href={PATHS.home[lang]} aria-current={page === "home" ? "page" : undefined}>Dipses</Link>
        <nav aria-label={t.nav}>
          <Link href={PATHS.about[lang]} aria-current={page === "about" ? "page" : undefined}>{t.about}</Link>
          <a href={PATHS[page][other]} hrefLang={other} lang={other}>{t.other}</a>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer>
        <p>{t.footSource} <a href="https://doi.org/10.7914/SN/KO">doi.org/10.7914/SN/KO</a>{t.footVia}</p>
        <p>{t.notice} <a href="https://deprem.afad.gov.tr">{t.afad}</a>, <a href="http://www.koeri.boun.edu.tr/scripts/lst0.asp">{t.koeri}</a>.</p>
        <p>{t.footTerms}</p>
        <p>{t.footBy} <a href="https://cemyildiz.net">Cem Yıldız</a>. {t.footMail} <a href="mailto:cemyildizcy@hotmail.com">cemyildizcy@hotmail.com</a></p>
      </footer>
    </div>
  );
}
