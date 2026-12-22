"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Credit from "./Credit";
import Sheet, { certaintyText, type Mark } from "./Sheet";
import { clock, day, percent, type Lang } from "@/lib/format";
import { stored } from "@/lib/load";
import { RecordingError, toRecording, type Recording } from "@/lib/miniseed";
import { STATIONS, type StationCode } from "@/lib/stations";
import { AT, TEXT } from "@/lib/text";
import { useModel } from "@/lib/use-model";

type Shown = { rec: Recording; kind: "live" | "down" | "empty" | "slow"; code: StationCode };
const PATIENCE = 4500, AGAIN = 120_000, GIVE_UP = 16_000, LINES = 10;
const endOf = (r: Recording) => r.start + r.n * 10;

export default function Live({ lang }: { lang: Lang }) {
  const t = TEXT[lang], [code, setCode] = useState<StationCode>("SVRH"), [shown, setShown] = useState<Shown | null>(null), [dead, setDead] = useState(false), [needle, setNeedle] = useState<number | null>(null), [round, setRound] = useState(0);
  const [read, setRead] = useState<Recording | null>(null), [now, setNow] = useState(0), [stuck, setStuck] = useState(false);
  const current = useRef<Shown | null>(null);

  const show = useCallback((s: Shown) => {
    const old = current.current; current.current = s; setShown(s); setDead(false); setNow(Date.now());
    // a visitor who is looking at a moment stays at that moment when newer minutes arrive
    setNeedle((n) => { if (n === null || !old || old.kind !== s.kind || old.code !== s.code) return null; const at = Math.round(n + (old.rec.start - s.rec.start) / 10); return at >= 0 && at < s.rec.n ? at : null; });
  }, []);

  useEffect(() => {
    let off = false, asked = 0, busy = false; const c = new AbortController();
    if (current.current?.code !== code) { current.current = null; setShown(null); setNeedle(null); } setStuck(false);
    const fallback = (kind: "down" | "empty" | "slow") => stored("stored-SVRH").then(
      (rec) => { const k = current.current?.kind; if (!off && k !== "live" && !(kind === "slow" && k)) show({ rec, kind, code }); }, () => { if (!off && !current.current) setDead(true); });
    const ask = async () => {
      if (busy) return; busy = true; asked = Date.now(); const slow = current.current ? undefined : setTimeout(() => fallback("slow"), PATIENCE);
      try {
        const r = await fetch(`/api/station/${code}`, { cache: "no-store", signal: AbortSignal.any([c.signal, AbortSignal.timeout(GIVE_UP)]) });
        if (r.status === 204) throw new RecordingError("empty"); if (!r.ok) throw new Error(String(r.status));
        const rec = toRecording(await r.arrayBuffer(), code, 60 * (LINES + 1)); if (off) return;
        const old = current.current; setStuck(r.headers.get("x-dipses-state") === "stale");
        if (old?.kind !== "live" || endOf(old.rec) !== endOf(rec)) show({ rec, kind: "live", code });
      } catch (e) { if (off) return; if (current.current?.kind === "live") setStuck(true); else await fallback(e instanceof RecordingError ? "empty" : "down"); }
      finally { clearTimeout(slow); busy = false; if (!off) setNow(Date.now()); }
    };
    ask();
    const beat = setInterval(() => { if (document.hidden) return; setNow(Date.now()); if (Date.now() - asked >= AGAIN) ask(); }, 10_000);
    const back = () => { if (document.hidden) return; setNow(Date.now()); if (Date.now() - asked >= 60_000) ask(); };
    document.addEventListener("visibilitychange", back);
    return () => { off = true; c.abort(); clearInterval(beat); document.removeEventListener("visibilitychange", back); };
  }, [code, round, show]);

  const rec = shown?.rec ?? null, reading = useModel(rec);
  // lines start at whole minutes; the last one is where the stylus is now
  const first = useMemo(() => { if (!rec) return 0; const top = Math.floor((endOf(rec) - 1) / 60_000) * 60_000 - (LINES - 1) * 60_000; return Math.round((top - rec.start) / 10); }, [rec]);
  const marks: Mark[] = reading.state === "done" ? [...reading.P.map((k) => ({ at: k.at, kind: "p" as const, label: `P ${percent(k.sure, lang)}` })), ...reading.S.map((k) => ({ at: k.at, kind: "s" as const, label: `S ${percent(k.sure, lang)}` }))].filter((m) => m.at >= first) : [];
  const hole = useMemo(() => { if (!rec) return false; let n = 0; for (let i = Math.max(0, first); i < rec.n; i++) if (!rec.ok[i]) n++; return n > 100; }, [rec, first]);

  const name = STATIONS.find((s) => s.code === code)!, place = lang === "tr" ? AT[code] : name.en, end = rec ? endOf(rec) : 0, when = rec ? day(end, lang) : "", age = Math.max(1, Math.round((now - end) / 60_000));
  const status = !shown ? (dead ? t.noData : t.asking(place)) : shown.kind === "live" ? `${age <= 30 ? t.ago(place, age) : t.old(place, `${when}, ${clock(end, lang, false)}`)}${stuck ? ` ${t.stuck}` : ""}` : shown.kind === "down" ? t.storedDown(when) : shown.kind === "empty" ? t.storedEmpty(name[lang], when) : t.storedSlow(when);
  const finished = !!rec && (reading.state === "failed" || (reading.state === "done" && read === rec));
  const model = !rec ? "" : reading.state === "failed" ? t.modelFailed : !finished ? (reading.version > 1 ? t.modelReading : t.modelLoading) : marks.length ? t.modelSome(marks.length) : t.modelNone;

  // screen readers hear one sentence when something is settled, not every refresh
  const news = `${code} ${shown?.kind} ${dead} ${stuck} ${marks.length}`, told = useRef(""), [said, setSaid] = useState("");
  useEffect(() => { if ((finished || dead) && told.current !== news) { told.current = news; setSaid(`${status} ${model}`); } }, [finished, dead, news, status, model]);

  return (
    <section className="live" aria-labelledby="h1">
      <div className="stations" role="group" aria-label={t.stations}>
        {STATIONS.map((s) => <button key={s.code} type="button" aria-pressed={s.code === code} onClick={() => setCode(s.code)}>{s[lang]}</button>)}
      </div>
      <Sheet className="big" lang={lang} rec={rec} reading={reading} name={`${t.liveName}, ${rec && shown!.kind !== "live" ? "Sivrihisar" : name[lang]}`} first={first} perLine={6000} lines={LINES} scale="quiet" marks={marks}
        needle={needle} onNeedle={setNeedle} needleText={(at) => `${clock(rec!.start + at * 10, lang)}. ${certaintyText(lang, reading, at)}`} play={!shown ? "" : shown.kind === "live" ? code : "stored"} onRead={() => setRead(rec)} />
      <div className="under">
        <h1 id="h1">{t.heading}</h1>
        <div className="say">
          <p className="state" data-kind={shown?.kind ?? "wait"}>{status} {model}{hole && ` ${t.gap}`}</p>
          <p role="status" className="hidden">{said}</p>
          <noscript><p>{t.noScript}</p></noscript>
          {dead && <button type="button" className="quiet" onClick={() => setRound((r) => r + 1)}>{t.retry}</button>}
          <p className="read" aria-hidden>{needle !== null && rec ? `${clock(rec.start + needle * 10, lang)}  ${certaintyText(lang, reading, needle)}` : `${t.legend} ${t.drawn}`}</p>
        </div>
        <div className="go">
          <a className="button" href="#find">{t.try}</a>
          <p className="notice">{t.notice} <a href="https://deprem.afad.gov.tr">{t.afad}</a>, <a href="http://www.koeri.boun.edu.tr/scripts/lst0.asp">{t.koeri}</a>.</p>
          <Credit lang={lang} />
        </div>
      </div>
    </section>
  );
}
