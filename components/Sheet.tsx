"use client";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { baseline, certainty, gain, gaps, layout, place, scratch, soot, tags, type Layout } from "@/lib/draw";
import type { Recording } from "@/lib/miniseed";
import { highpass } from "@/lib/picker";
import type { Reading } from "@/lib/use-model";
import { clock, percent, type Lang } from "@/lib/format";
import { TEXT } from "@/lib/text";

export type Mark = { at: number; kind: "p" | "s" | "you" | "analyst" | "stalta"; label: string };
type Props = {
  lang: Lang; rec: Recording | null; reading?: Reading; name: string; className?: string;
  /** first sample on the sheet, samples per line, number of lines */
  first: number; perLine: number; lines: number; top?: number;
  raw?: boolean; scale: "quiet" | "peak"; marks: Mark[];
  needle: number | null; onNeedle: (at: number) => void; needleText: (at: number) => string; needleKind?: "you" | "probe";
  /** a new value draws the record again with the stylus */
  play: string | number;
  /** called when the model has been seen to read the whole sheet */
  onRead?: () => void;
};
const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function Sheet({ lang, rec, reading, name, className, first, perLine, lines, top = 0, raw, scale, marks, needle, onNeedle, needleText, needleKind = "probe", play, onRead }: Props) {
  const box = useRef<HTMLDivElement>(null), ground = useRef<HTMLCanvasElement>(null), trace = useRef<HTMLCanvasElement>(null), curve = useRef<HTMLCanvasElement>(null), arm = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 }), hint = useId(), t = TEXT[lang], played = useRef<string | number | null>(null), drag = useRef(false);
  const upTo = useRef(Infinity), swept = useRef<string | number | null>(null), live = useRef({ reading, marks, onRead }), [passed, setPassed] = useState(0);
  live.current = { reading, marks, onRead };

  useIsoLayout(() => {
    const el = box.current!, read = () => setSize((o) => (o.w === el.clientWidth && o.h === el.clientHeight ? o : { w: el.clientWidth, h: el.clientHeight }));
    read(); const ro = new ResizeObserver(read); ro.observe(el); return () => ro.disconnect();
  }, []);

  const l: Layout = useMemo(() => layout(size.w, size.h, first, perLine, lines, top), [size, first, perLine, lines, top]);
  const wave = useMemo(() => {
    if (!rec) return null;
    if (!raw) return highpass(rec.z, rec.ok);
    let m = 0, n = 0; for (let i = 0; i < rec.n; i++) if (rec.ok[i]) { m += rec.z[i]; n++; }
    return rec.z.map((v) => v - m / Math.max(1, n));
  }, [rec, raw]);
  const unit = useMemo(() => (rec && wave ? gain(wave, rec.ok, scale) : 1), [rec, wave, scale]);

  const prepare = (c: HTMLCanvasElement | null) => {
    if (!c || !size.w) return null;
    const d = Math.min(2, window.devicePixelRatio || 1), W = Math.round(size.w * d), H = Math.round(size.h * d);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext("2d")!; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, size.w, size.h); return g;
  };

  useEffect(() => { const g = prepare(ground.current); if (g) soot(g, size.w, size.h); }, [size]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const g = prepare(trace.current); if (!g) return;
    const last = rec ? Math.min(rec.n, l.lines[lines - 1].to) : 0, svg = arm.current!;
    const stylus = (at: number | null) => {
      const p = at === null ? null : place(l, Math.min(at, l.lines[lines - 1].to - 1)); if (!p || !wave || !rec) { svg.style.opacity = "0"; return; }
      const i = Math.min(rec.n - 1, Math.max(0, Math.floor(at!))), y = p.y - Math.max(-1.6, Math.min(1.6, wave[i] / unit)) * l.rowH * 0.46;
      const ex = size.w + 40, ey = p.y - Math.min(l.rowH * 2.2, (ex - p.x) * 0.3), L = Math.hypot(ex - p.x, ey - y), nx = ((ey - y) / L) * 3.2, ny = (-(ex - p.x) / L) * 3.2;
      svg.style.opacity = "1";
      svg.querySelector("[data-arm]")!.setAttribute("points", `${p.x},${y} ${ex + nx},${ey + ny} ${ex - nx},${ey - ny}`);
      svg.querySelector("[data-shadow]")!.setAttribute("points", `${p.x + 1},${y + 2} ${ex + nx + 5},${ey + ny + 16} ${ex - nx + 5},${ey - ny + 16}`);
      svg.querySelector("[data-tip]")!.setAttribute("transform", `translate(${p.x} ${y})`);
    };
    if (!rec || !wave) { stylus(null); return; }
    gaps(g, l, rec);
    const whole = () => { l.lines.forEach((_, r) => scratch(g, l, r, wave, rec.ok, unit, 0, rec.n)); stylus(scale === "quiet" && last < l.lines[lines - 1].to ? last - 1 : null); };
    if (played.current === play || matchMedia("(prefers-reduced-motion: reduce)").matches) { played.current = play; whole(); return; }
    const a = Math.max(0, first), T = 2600; let at = a, t0 = 0, raf = 0;
    const step = (now: number) => {
      t0 ||= now; const u = Math.min(1, (now - t0) / T), to = a + (last - a) * (1 - (1 - u) ** 1.7);
      l.lines.forEach((q, r) => { if (q.to > at && q.from < to) scratch(g, l, r, wave, rec.ok, unit, Math.max(at, q.from) - perLine / size.w, to); });
      at = to; stylus(Math.max(a, to - 1));
      if (u < 1) raf = requestAnimationFrame(step); else { played.current = play; prepare(trace.current); gaps(g, l, rec); whole(); }
    };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [rec, wave, unit, l, play]);   // eslint-disable-line react-hooks/exhaustive-deps

  const version = reading?.version;
  useEffect(() => { const g = prepare(curve.current); if (g && reading && rec) certainty(g, l, reading.p, reading.s, reading.seen, upTo.current); }, [version, reading, rec, l]);   // eslint-disable-line react-hooks/exhaustive-deps

  // The model reads behind the stylus. The bar never runs ahead of what has really been computed.
  const on = !!reading && !!rec;
  useEffect(() => {
    if (!on || !size.w) return;
    const a = Math.max(0, first), z = Math.min(rec!.n, l.lines[lines - 1].to), fresh = swept.current !== play, T = fresh ? 2800 : 1100, wait = fresh && played.current !== play ? 700 : 0;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches; let raf = 0, t0 = 0, told = false; upTo.current = still ? Infinity : a; setPassed(still ? Infinity : a);
    const step = (now: number) => {
      t0 ||= now; const u = still ? 1 : Math.min(1, Math.max(0, now - t0 - wait) / T), r = live.current.reading; if (!r) return;
      const to = a + (z - a) * u, over = u === 1 && (r.state === "done" || r.state === "failed");
      upTo.current = over ? Infinity : to; const g = prepare(curve.current); if (g) certainty(g, l, r.p, r.s, r.seen, upTo.current);
      setPassed((o) => (over ? Infinity : live.current.marks.some((m) => m.at > o && m.at <= to) ? to : o));
      if (over) { if (!told) { told = true; swept.current = play; live.current.onRead?.(); } } else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step); return () => { cancelAnimationFrame(raf); upTo.current = Infinity; };
  }, [on, rec, play, size.w > 0]);   // eslint-disable-line react-hooks/exhaustive-deps

  const min = Math.max(0, first), max = rec ? Math.min(rec.n, l.lines[lines - 1].to) - 1 : 0, clamp = (v: number) => Math.round(Math.min(max, Math.max(min, v)));
  const point = (e: PointerEvent) => {
    if (!rec) return; const b = box.current!.getBoundingClientRect(), row = Math.min(lines - 1, Math.max(0, Math.floor((e.clientY - b.top - top) / l.rowH)));
    onNeedle(clamp(l.lines[row].from + ((e.clientX - b.left) / b.width) * perLine));
  };
  const key = (e: KeyboardEvent) => {
    const now = needle ?? min, by: Record<string, number> = { ArrowLeft: -10, ArrowRight: 10, ArrowUp: -perLine, ArrowDown: perLine, PageUp: -500, PageDown: 500 };
    let to = e.key === "Home" ? min : e.key === "End" ? max : by[e.key] === undefined ? null : now + by[e.key] * (e.shiftKey && Math.abs(by[e.key]) === 10 ? 10 : 1);
    if (to === null || !rec) return; e.preventDefault(); onNeedle(clamp(to));
  };
  const at = needle === null ? null : place(l, needle), tag = tags(l, marks, perLine < 6000 ? 76 : 56);

  return (
    <div ref={box} className={`sheet ${className ?? ""}`}>
      <canvas ref={ground} aria-hidden /><canvas ref={trace} aria-hidden data-trace /><canvas ref={curve} aria-hidden />
      {rec && l.rowH > 0 && l.lines.map((q, i) => q.from < rec.n && <span key={i} className="time" style={{ top: baseline(l, i) - l.rowH * 0.5 }}>{clock(rec.start + q.from * 10, lang, perLine < 6000)}</span>)}
      {marks.map((m, i) => { const p = (m.kind === "p" || m.kind === "s") && m.at > passed ? null : place(l, m.at); return p && (
        <span key={m.kind + m.at + i} className={`mark ${m.kind} ${tag[i].left ? "left" : ""} level${tag[i].level}`} style={{ left: p.x, top: p.y - l.rowH * 0.5, height: l.rowH * 0.98 }}><b style={{ marginLeft: tag[i].push }}>{m.label}</b></span>); })}
      {at && <span aria-hidden className={`needle ${needleKind}`} style={{ left: at.x, top: at.y - l.rowH * 0.5, height: l.rowH }} />}
      <svg ref={arm} className="arm" aria-hidden><polygon data-shadow /><polygon data-arm /><g data-tip><circle r="2.4" /></g></svg>
      <div className="touch" role="slider" tabIndex={rec ? 0 : -1} aria-label={name} aria-describedby={hint} aria-disabled={!rec} aria-valuemin={0} aria-valuemax={Math.max(1, Math.round(max / 100))} aria-valuenow={Math.round((needle ?? min) / 100)}
        aria-valuetext={rec ? needleText(needle ?? min) : t.waiting} onKeyDown={key}
        onPointerDown={(e) => { drag.current = true; point(e); }} onPointerMove={(e) => { if (drag.current || (e.pointerType === "mouse" && needleKind === "probe")) point(e); }}
        onPointerUp={() => (drag.current = false)} onPointerCancel={() => (drag.current = false)} onPointerLeave={() => (drag.current = false)} />
      <span id={hint} className="hidden">{t.sliderHint}</span>
    </div>
  );
}
export const certaintyText = (lang: Lang, r: Reading | undefined, at: number) => {
  if (!r || !r.seen[at]) return TEXT[lang].notRead;
  return `P ${percent(r.p[at], lang)}, S ${percent(r.s[at], lang)}, ${TEXT[lang].noise} ${percent(Math.max(0, 1 - r.p[at] - r.s[at]), lang)}`;
};
