"use client";
import { useEffect, useState } from "react";
import Sheet, { certaintyText, type Mark } from "./Sheet";
import { clock, day, num, percent, type Lang } from "@/lib/format";
import { info, stored, type Name } from "@/lib/load";
import type { Recording } from "@/lib/miniseed";
import { PLACES, TEXT } from "@/lib/text";
import { useModel } from "@/lib/use-model";
import { useNear } from "@/lib/use-near";

/** One failed recording, read by the model in the visitor's browser like every other. */
export default function Failure({ lang, name, title, body }: { lang: Lang; name: Name; title: string; body: string }) {
  const t = TEXT[lang], [box, near] = useNear<HTMLElement>("100px"), [rec, setRec] = useState<Recording | null>(null), [failed, setFailed] = useState(false), [needle, setNeedle] = useState<number | null>(null), r = info(name);
  useEffect(() => { if (!near) return; let off = false; stored(name).then((x) => !off && setRec(x), () => !off && setFailed(true)); return () => { off = true; }; }, [near, name]);
  const reading = useModel(rec);
  const marks: Mark[] = [...(reading.state === "done" ? [...reading.P.map((k): Mark => ({ at: k.at, kind: "p", label: `P ${percent(k.sure, lang)}` })), ...reading.S.map((k): Mark => ({ at: k.at, kind: "s", label: `S ${percent(k.sure, lang)}` }))] : []), ...r.analystP!.map((s): Mark => ({ at: Math.round(s * 100), kind: "analyst", label: t.analyst }))];
  return (
    <article className="failure" ref={box}>
      <h3>{title}</h3>
      <p>{body}</p>
      <Sheet className="small" lang={lang} rec={rec} reading={reading} name={title} first={0} perLine={6000} lines={2} scale="peak" marks={marks} needle={needle} onNeedle={setNeedle} needleText={(at) => `${clock(rec!.start + at * 10, lang)}. ${certaintyText(lang, reading, at)}`} play={0} />
      <p className="read">{failed ? t.noData : needle !== null && rec ? `${clock(rec.start + needle * 10, lang)}  ${certaintyText(lang, reading, needle)}` : `${PLACES[r.station]}. ${day(Date.parse(r.start), lang)}${r.distanceKm ? `. ${num(r.distanceKm, lang, 0)} km` : ""}`}</p>
    </article>
  );
}
