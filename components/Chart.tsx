import type { CSSProperties } from "react";
import type { Lang } from "@/lib/format";
import { percent } from "@/lib/format";
import { STRENGTH } from "@/lib/results";
import { TEXT } from "@/lib/text";

export default function Chart({ lang }: { lang: Lang }) {
  const t = TEXT[lang];
  return (
    <figure className="chart">
      <table>
        <caption>{t.chartTitle}</caption>
        <thead><tr><td /><th scope="col" className="k-p">Dipses</th><th scope="col" className="k-c">STA/LTA</th></tr></thead>
        <tbody>{STRENGTH.map((r) => (
          <tr key={r.snr[0]}>
            <th scope="row">{t.chartRow(r.snr[0]!, r.snr[1])}<small>{t.chartCount(r.recordings)}</small></th>
            <td><i style={{ "--v": r.dipses } as CSSProperties} className="k-p" /><span>{percent(r.dipses, lang)}</span></td>
            <td><i style={{ "--v": r.stalta } as CSSProperties} className="k-c" /><span>{percent(r.stalta, lang)}</span></td>
          </tr>))}</tbody>
      </table>
      <figcaption>{t.chartNote}</figcaption>
    </figure>
  );
}
