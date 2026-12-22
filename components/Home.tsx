import Link from "next/link";
import Chart from "./Chart";
import Find from "./Find";
import Frame from "./Frame";
import Live from "./Live";
import Replay from "./Replay";
import { num, type Lang } from "@/lib/format";
import { A, B, RECORDINGS } from "@/lib/results";
import { TEXT } from "@/lib/text";

export default function Home({ lang }: { lang: Lang }) {
  const t = TEXT[lang], f = (v: number) => num(v, lang, 2);
  return (
    <Frame lang={lang} page="home">
      <Live lang={lang} />
      <Find lang={lang} />
      <Replay lang={lang} />
      <section className="score" aria-labelledby="score-h">
        <div>
          <h2 id="score-h">{t.scoreTitle}</h2>
          <p>{t.scoreBody(num(RECORDINGS, lang, 0), [f(A.methods.dipses.P.f1), f(B.methods.dipses.P.f1)], [f(A.methods.stalta.P.f1), f(B.methods.stalta.P.f1)])}</p>
          <Link className="button" href={lang === "tr" ? "/nasil-yapildi" : "/en/how-it-was-made"}>{t.more}</Link>
        </div>
        <Chart lang={lang} />
      </section>
    </Frame>
  );
}
