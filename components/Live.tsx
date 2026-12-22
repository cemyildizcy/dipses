"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Sheet, { certaintyText, type Mark } from "./Sheet";
import { clock, day, percent, type Lang } from "@/lib/format";
import { stored } from "@/lib/load";
import { RecordingError, toRecording, type Recording } from "@/lib/miniseed";
import { STATIONS, type StationCode } from "@/lib/stations";
import { AT, TEXT } from "@/lib/text";
import { useModel } from "@/lib/use-model";

type Shown = { rec: Recording; kind: "live" | "down" | "empty" | "slow"; code: StationCode; got: number };
const PATIENCE = 4500, AGAIN = 120_000, GIVE_UP = 14_000, LINES = 10;

export default function Live({ lang }: { lang: Lang }) {
  const t = TEXT[lang], [code, setCode] = useState<StationCode>("SVRH"), [shown, setShown] = useState<Shown | null>(null), [dead, setDead] = useState(false), [needle, setNeedle] = useState<number | null>(null), [round, setRound] = useState(0), [read, setRead] = useState<Recording | null>(null);
  const kindNow = useRef<Shown | null>(null); kindNow.current = shown;

  const show = useCallback((s: Shown) => { setShown(s); setNeedle(null); setDead(false); }, []);
  useEffect(() => {
    let off = false; const c = new AbortController();
    const fallback = (kind: "down" | "empty" | "slow") => stored("stored-SVRH").then((rec) => { if (!off && kindNow.current?.kind !== "live") show({ rec, kind, code, got: Date.now() }); }, () => { if (!off && !kindNow.current) setDead(true); });
    const ask = async (first: boolean) => {
      const slow = first ? setTimeout(() => fallback("slow"), PATIENCE) : undefined;
      try {
        const r = await fetch(`/api/station/${code}`, { signal: AbortSignal.any([c.signal, AbortSignal.timeout(GIVE_UP)]) });
        if (r.status === 204) throw new RecordingError("empty"); if (!r.ok) throw new Error(String(r.status));
        const rec = toRecording(await r.arrayBuffer(), code, 60 * (LINES + 1)); clearTimeout(slow);
        if (!off && !(kindNow.current?.kind === "live" && kindNow.current.code === code && kindNow.current.rec.start === rec.start)) show({ rec, kind: "live", code, got: Date.now() });
      } catch (e) { clearTimeout(slow); if (!off && first) fallback(e instanceof RecordingError ? "empty" : "down"); }
    };
    setShown((s) => (s?.code === code ? s : null)); ask(true);
    const again = setInterval(() => { if (!document.hidden) ask(kindNow.current?.kind !== "live"); }, AGAIN);
    return () => { off = true; c.abort(); clearInterval(again); };
  }, [code, round, show]);

  const rec = shown?.rec ?? null, reading = useModel(rec);
  // lines start at whole minutes; the last one is where the stylus is now
  const first = useMemo(() => { if (!rec) return 0; const end = rec.start + rec.n * 10, top = Math.floor((end - 1) / 60_000) * 60_000 - (LINES - 1) * 60_000; return Math.round((top - rec.start) / 10); }, [rec]);
  const marks: Mark[] = reading.state === "done" ? [...reading.P.map((k) => ({ at: k.at, kind: "p" as const, label: `P ${percent(k.sure, lang)}` })), ...reading.S.map((k) => ({ at: k.at, kind: "s" as const, label: `S ${percent(k.sure, lang)}` }))].filter((m) => m.at >= first) : [];
  const hole = useMemo(() => { if (!rec) return false; let n = 0; for (let i = Math.max(0, first); i < rec.n; i++) if (!rec.ok[i]) n++; return n > 100; }, [rec, first]);
  const name = STATIONS.find((s) => s.code === code)!, when = rec ? day(rec.start, lang) : "";
  const place = lang === "tr" ? AT[code] : name.en, end = rec ? rec.start + rec.n * 10 : 0, age = shown ? Math.round((shown.got - end) / 60_000) : 0;
  const status = !shown ? (dead ? t.noData : t.asking(place)) : shown.kind === "live" ? (age <= 30 ? t.ago(lang === "tr" ? place : name.en, Math.max(1, age)) : t.old(place, `${when}, ${clock(end, lang, false)}`)) : shown.kind === "down" ? t.storedDown(when) : shown.kind === "empty" ? t.storedEmpty(name[lang], when) : t.storedSlow(when);
  const model = !rec ? "" : reading.state === "failed" ? t.modelFailed : reading.state !== "done" || read !== rec ? (reading.version > 1 ? t.modelReading : t.modelLoading) : marks.length ? t.modelSome(marks.length) : t.modelNone;

  return (
    <section className="live" aria-labelledby="h1">
      <div className="stations" role="group" aria-label={t.stations}>
        {STATIONS.map((s) => <button key={s.code} type="button" aria-pressed={s.code === code} onClick={() => setCode(s.code)}>{s[lang]}</button>)}
      </div>
      <Sheet className="big" lang={lang} rec={rec} reading={reading} name={`${t.liveName}, ${rec ? (shown!.kind === "live" ? name[lang] : "Sivrihisar") : name[lang]}`} first={first} perLine={6000} lines={LINES} scale="quiet" marks={marks}
        needle={needle} onNeedle={setNeedle} needleText={(at) => `${clock(rec!.start + at * 10, lang)}. ${certaintyText(lang, reading, at)}`} play={`${shown?.kind}-${shown?.code}`} onRead={() => setRead(rec)} />
      <div className="under">
        <h1 id="h1">{t.heading}</h1>
        <div className="say">
          <p role="status" data-kind={shown?.kind ?? "wait"}>{status} {model}{hole && ` ${t.gap}`}</p>
          <noscript><p>{t.noScript}</p></noscript>
          {dead && <button type="button" className="quiet" onClick={() => setRound((r) => r + 1)}>{t.retry}</button>}
          <p className="read" aria-hidden>{needle !== null && rec ? `${clock(rec.start + needle * 10, lang)}  ${certaintyText(lang, reading, needle)}` : t.legend}</p>
        </div>
        <div className="go">
          <a className="button" href="#find">{t.try}</a>
          <p className="notice">{t.notice} <a href="https://deprem.afad.gov.tr">{t.afad}</a>, <a href="http://www.koeri.boun.edu.tr/scripts/lst0.asp">{t.koeri}</a>.</p>
        </div>
      </div>
    </section>
  );
}
