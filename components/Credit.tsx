import type { Lang } from "@/lib/format";
import { TEXT } from "@/lib/text";
export default function Credit({ lang }: { lang: Lang }) { return <p className="credit">{TEXT[lang].credit} <a href="https://doi.org/10.7914/SN/KO">doi.org/10.7914/SN/KO</a></p>; }
