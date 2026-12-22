"use client";
import { useEffect, useMemo, useState } from "react";
import Credit from "./Credit";
import Sheet, { certaintyText, type Mark } from "./Sheet";
import { clock, percent, type Lang } from "@/lib/format";
import { stored, type Name } from "@/lib/load";
import type { Recording } from "@/lib/miniseed";
import { TEXT } from "@/lib/text";
import { useModel } from "@/lib/use-model";
import { useNear } from "@/lib/use-near";

const LIST: Name[] = ["feb06-SVRH", "marmara-ISK", "sindirgi-SVRH"];

export default function Replay({ lang }: { lang: Lang }) {
  const t = TEXT[lang], [box, near] = useNear<HTMLElement>("0px"), [name, setName] = useState<Name>(LIST[0]), [rec, setRec] = useState<Recording | null>(null), [failed, setFailed] = useState(false), [needle, setNeedle] = useState<number | null>(null), [tries, setTries] = useState(0);
  useEffect(() => { if (!near) return; let off = false; setRec(null); setNeedle(null); setFailed(false); stored(name).then((r) => !off && setRec(r), () => !off && setFailed(true)); return () => { off = true; }; }, [name, near, tries]);
  const reading = useModel(rec), r = t.replays[name], first = useMemo(() => (rec ? Math.round((Math.ceil(rec.start / 60_000) * 60_000 - rec.start) / 10) % 6000 : 0), [rec]);
  const marks: Mark[] = reading.state === "done" ? [...reading.P.map((k): Mark => ({ at: k.at, kind: "p", label: `P ${percent(k.sure, lang)}` })), ...reading.S.map((k): Mark => ({ at: k.at, kind: "s", label: `S ${percent(k.sure, lang)}` }))] : [];
  return (
    <section className="replay" id="replay" ref={box} aria-labelledby="replay-h">
      <div className="head">
        <div>
          <h2 id="replay-h">{t.replayTitle}</h2>
          <div className="stations" role="group" aria-label={t.replayPick}>{LIST.map((n) => <button key={n} type="button" aria-pressed={n === name} onClick={() => setName(n)}>{t.replays[n].button}</button>)}</div>
        </div>
        <div className="tell"><h3>{r.head}</h3><p>{r.body}</p></div>
      </div>
      <Sheet className="big" lang={lang} rec={rec} reading={reading} name={`${t.replayName}, ${r.button}`} first={first} perLine={6000} lines={10} raw scale="peak" marks={marks}
        needle={needle} onNeedle={setNeedle} needleText={(at) => `${clock(rec!.start + at * 10, lang)}. ${certaintyText(lang, reading, at)}`} play={name} />
      <p className="read" role={failed ? "alert" : undefined}>{failed ? t.noData : !rec ? t.replayLoading : needle !== null ? `${clock(rec.start + needle * 10, lang)}  ${certaintyText(lang, reading, needle)}` : reading.state === "failed" ? t.modelFailed : reading.state === "done" ? `${t.legend} ${t.drawnRaw} ${rec.ok.includes(0) ? t.gap : ""}` : reading.version > 1 ? t.modelReading : t.modelLoading}
        {failed && <> <button type="button" className="quiet" onClick={() => setTries((v) => v + 1)}>{t.retry}</button></>}</p>
      <Credit lang={lang} />
    </section>
  );
}
