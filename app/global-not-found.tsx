import { fonts } from "@/components/fonts";
import { TEXT } from "@/lib/text";
import "./globals.css";

export const metadata = { title: "Dipses, 404" };
export default function NotFound() {
  return (
    <html lang="tr" className={fonts}><body>
      <main className="lost">
        <h1>{TEXT.tr.lostTitle}</h1><p>{TEXT.tr.lostBody}</p><a className="button" href="/">{TEXT.tr.lostBack}</a>
        <div lang="en"><p>{TEXT.en.lostTitle} {TEXT.en.lostBody}</p><a href="/en">{TEXT.en.lostBack}</a></div>
      </main>
    </body></html>
  );
}
