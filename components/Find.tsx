"use client";
import { useEffect, useRef, useState } from "react";
import Credit from "./Credit";
import Lens from "./Lens";
import Sheet, { type Mark } from "./Sheet";
import { clock, day, num, percent, type Lang } from "@/lib/format";
import { info, stored, type Name } from "@/lib/load";
import type { Recording } from "@/lib/miniseed";
import { PLACES, TEXT } from "@/lib/text";
import { useModel } from "@/lib/use-model";
import { useNear } from "@/lib/use-near";

const ROUNDS: Name[] = ["round1", "round2", "round3", "round4"];

export default function Find({ lang }: { lang: Lang }) {
  const t = TEXT[lang], [box, near] = useNear<HTMLElement>(), [i, setI] = useState(0), [rec, setRec] = useState<Recording | null>(null), [failed, setFailed] = useState(false), [tries, setTries] = useState(0);
  const [guess, setGuess] = useState<number | null>(null), [open, setOpen] = useState(false), [score, setScore] = useState<{ you: boolean; model: boolean }[]>([]), result = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const r = info(ROUNDS[i]), P = Math.round(r.analystP![0] * 100), S = r.analystS?.[0];

  useEffect(() => { if (!near) return; let off = false; setRec(null); setFailed(false); stored(ROUNDS[i]).then((x) => !off && setRec(x), () => !off && setFailed(true)); return () => { off = true; }; }, [i, near, tries]);
  const reading = useModel(rec, open), [read, setRead] = useState<Recording | null>(null), done = open && read === rec && (reading.state === "done" || reading.state === "failed");
  const nearest = (list: number[]) => list.length ? list.reduce((a, b) => (Math.abs(b - P) < Math.abs(a - P) ? b : a)) : null;
  const model = nearest(reading.P.map((p) => p.at)), classic = nearest((r.stalta ?? []).map((v) => Math.round(v * 100)));
  const off = (at: number | null) => { if (at === null) return t.none; const d = (at - P) / 100; return Math.abs(d) < 0.05 ? t.exact : d > 0 ? t.late(num(d, lang)) : t.early(num(-d, lang)); };

  useEffect(() => { if (done && score.length === i) setScore((s) => [...s, { you: Math.abs(guess! - P) <= 50, model: model !== null && Math.abs(model - P) <= 50 }]); }, [done]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (open) result.current?.focus({ preventScroll: true }); }, [open]);

  const marks: Mark[] = !open ? [] : [{ at: guess!, kind: "you", label: t.you }, ...reading.P.map((k): Mark => ({ at: k.at, kind: "p", label: `P ${percent(k.sure, lang)}` })), ...reading.S.map((k): Mark => ({ at: k.at, kind: "s", label: `S ${percent(k.sure, lang)}` })), ...(done ? [{ at: P, kind: "analyst", label: t.analyst } as Mark] : [])];
  const move = (to: number) => { setI(to); setGuess(null); setOpen(false); setRead(null); if (!to) setScore([]); title.current?.focus({ preventScroll: true }); };
  const last = i === ROUNDS.length - 1, needleText = (at: number) => (rec ? clock(rec.start + at * 10, lang) : "");

  return (
    <section className="find" id="find" ref={box} aria-labelledby="find-h">
      <div className="intro">
        <h2 id="find-h" ref={title} tabIndex={-1}>{t.findTitle}</h2>
        <p className="ask">{t.findAsk}</p>
      </div>
      <Sheet className="mid" lang={lang} rec={rec} reading={open ? reading : undefined} name={t.findName} first={0} perLine={3000} lines={4} scale="peak" marks={marks}
        needle={open ? null : guess} onNeedle={(at) => !open && setGuess(at)} needleText={needleText} needleKind="you" play={i} onRead={() => setRead(rec)} />
      <div className="answer">
        <Lens lang={lang} rec={rec} at={done ? P : guess} marks={done ? marks : []} empty={failed ? t.noData : t.lensEmpty} label={t.lens} />
        {!open ? (
          <div className="turn">
            <p>{t.findOf(i + 1, ROUNDS.length)} {t.findKm(PLACES[r.station], num(r.distanceKm!, lang, 0), day(Date.parse(r.start), lang))}</p>
            {failed ? <button type="button" className="button" onClick={() => setTries((v) => v + 1)}>{t.retry}</button>
              : <button type="button" className="button" disabled={guess === null || !rec} onClick={() => setOpen(true)}>{guess === null ? t.pickFirst : t.here}</button>}
          </div>
        ) : (
          <div className="result" ref={result} tabIndex={-1} role="group" aria-label={t.resultLabel} aria-live="polite" data-done={done || undefined}>
            {!done && <p>{t.modelReading}</p>}
            {done && <>
              <p>{t.resultIntro}</p>
              <dl>
                <div className="you"><dt>{t.resultNames.you}</dt><dd>{off(guess)}</dd></div>
                <div className="p"><dt>{t.resultNames.model}</dt><dd>{reading.state === "failed" ? t.modelFailed : off(model)}</dd></div>
                <div className="stalta"><dt>{t.resultNames.classic}</dt><dd>{off(classic)}</dd></div>
              </dl>
              <p className="why">{t.rounds[i]}</p>
              {last && <p className="why">{t.findEnd(score.filter((s) => s.you).length, score.filter((s) => s.model).length, ROUNDS.length)}</p>}
              <button type="button" className="button" onClick={() => move(last ? 0 : i + 1)}>{last ? t.again : t.nextRound}</button>
            </>}
          </div>
        )}
      </div>
      <Credit lang={lang} />
    </section>
  );
}
