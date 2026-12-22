"use client";
import { useEffect, useRef, useState } from "react";
import { gain, layout, place, scratch, soot, tags } from "@/lib/draw";
import type { Lang } from "@/lib/format";
import type { Recording } from "@/lib/miniseed";
import { highpass } from "@/lib/picker";
import type { Mark } from "./Sheet";

/** Eight seconds around one moment, enlarged. */
export default function Lens({ rec, at, marks, empty, label }: { lang: Lang; rec: Recording | null; at: number | null; marks: Mark[]; empty: string; label: string }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), wave = useRef<{ rec: Recording; x: Float32Array } | null>(null), [size, setSize] = useState({ w: 0, h: 0 }), HALF = 400;
  useEffect(() => { const el = box.current!, ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect(); }, []);
  const l = layout(size.w, size.h, (at ?? 0) - HALF, HALF * 2, 1), tag = tags(l, marks, 70);
  useEffect(() => {
    const c = canvas.current!; if (!size.w) return; const d = Math.min(2, devicePixelRatio || 1); c.width = size.w * d; c.height = size.h * d;
    const g = c.getContext("2d")!; g.scale(d, d); soot(g, size.w, size.h); if (!rec || at === null) return;
    if (wave.current?.rec !== rec) wave.current = { rec, x: highpass(rec.z, rec.ok) };
    const x = wave.current.x, a = Math.max(0, at - HALF), z = Math.min(rec.n, at + HALF);
    scratch(g, l, 0, x, rec.ok, gain(x.subarray(a, z), rec.ok.subarray(a, z), "peak") * 1.02, a, z, 0.5);
  }, [rec, at, size]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={box} className="lens" aria-hidden>
      <canvas ref={canvas} />
      {at === null ? <p>{empty}</p> : <span className="time" style={{ top: 0 }}>{label}</span>}
      {at !== null && !marks.length && <span className="needle you" style={{ left: "50%", top: 0, height: "100%" }} />}
      {at !== null && marks.map((m, i) => { const p = place(l, m.at); return p && <span key={i} className={`mark ${m.kind} ${tag[i].left ? "left" : ""} level${tag[i].level}`} style={{ left: p.x, top: 0, height: "100%" }}><b style={{ marginLeft: tag[i].push }}>{m.label}</b></span>; })}
    </div>
  );
}
