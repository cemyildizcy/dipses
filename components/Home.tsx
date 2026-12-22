import Link from "next/link";
import Chart from "./Chart";
import Find from "./Find";
import Frame from "./Frame";
import Live from "./Live";
import Replay from "./Replay";
import { num, percent, type Lang } from "@/lib/format";
import { A, B, QUIET, RECORDINGS } from "@/lib/results";
import { TEXT } from "@/lib/text";

export default function Home({ lang }: { lang: Lang }) {
  const t = TEXT[lang], f = (v: number) => percent(v, lang);
  return (
    <Frame lang={lang} page="home">
      <Live lang={lang} />
      <Find lang={lang} />
      <Replay lang={lang} />
      <section className="score" aria-labelledby="score-h">
        <div>
          <h2 id="score-h">{t.scoreTitle}</h2>
          <p>{t.scoreBody(num(RECORDINGS, lang, 0), [f(A.methods.dipses.P.recall), f(B.methods.dipses.P.recall)], [f(A.methods.stalta.P.recall), f(B.methods.stalta.P.recall)], [num(QUIET.dipses.P_per_hour, lang), num(QUIET.stalta.P_per_hour, lang)])}</p>
          <Link className="button" href={lang === "tr" ? "/nasil-yapildi" : "/en/how-it-was-made"}>{t.more}</Link>
        </div>
        <Chart lang={lang} />
      </section>
    </Frame>
  );
}
