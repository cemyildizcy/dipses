"use client";
import { useEffect, useRef, useState } from "react";
import type { Recording } from "./miniseed";
import { P_MIN, peaks, S_MIN, type Pick } from "./picker";

type Message = { id: number; from?: number; p?: Float32Array; s?: Float32Array; done?: boolean; error?: string };
let worker: Worker | null = null, next = 1;
const listeners = new Map<number, (m: Message) => void>();

function start(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./model.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (e: MessageEvent<Message>) => listeners.get(e.data.id)?.(e.data);
  worker.onerror = (e) => { e.preventDefault(); listeners.forEach((f, id) => f({ id, error: "worker" })); worker = null; };
  return worker;
}

export type Reading = { p: Float32Array; s: Float32Array; seen: Uint8Array; version: number; state: "waiting" | "reading" | "done" | "failed"; P: Pick[]; S: Pick[] };
const blank = (n: number): Reading => ({ p: new Float32Array(n), s: new Float32Array(n), seen: new Uint8Array(n), version: 0, state: "waiting", P: [], S: [] });

/** Reads a recording with the model as soon as `go` is true. Arrays are filled in place; `version` says when to redraw. */
export function useModel(rec: Recording | null, go = true): Reading {
  const [, tick] = useState(0), box = useRef<{ rec: Recording | null; r: Reading }>({ rec: null, r: blank(0) });
  if (box.current.rec !== rec) box.current = { rec, r: blank(rec?.n ?? 0) };
  useEffect(() => {
    if (!rec || !go || box.current.r.state === "done") return;
    const id = next++, r = box.current.r, update = () => { r.version++; tick((v) => v + 1); };
    let w: Worker; try { w = start(); } catch { r.state = "failed"; update(); return; }
    r.state = "reading"; update();
    listeners.set(id, (m) => {
      if (m.error) { r.state = "failed"; listeners.delete(id); }
      else if (m.done) { r.P = peaks(r.p, P_MIN); r.S = peaks(r.s, S_MIN); r.state = "done"; listeners.delete(id); }
      else { r.p.set(m.p!, m.from!); r.s.set(m.s!, m.from!); r.seen.fill(1, m.from!, m.from! + m.p!.length); }
      update();
    });
    w.postMessage({ id, rec });
    return () => { listeners.delete(id); w.postMessage({ id, cancel: true }); };
  }, [rec, go]);
  return box.current.r;
}
