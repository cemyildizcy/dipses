// The only place that talks to Kandilli's server. At most one request per station per minute, whatever the visitors do.
import type { StationCode } from "./stations";

const BASE = process.env.DIPSES_FDSN_BASE ?? "http://eida.koeri.boun.edu.tr/fdsnws/dataselect/1/query";
const KEEP = 60_000, STALE = 30 * 60_000, TIMEOUT = Number(process.env.DIPSES_TIMEOUT_MS ?? 12_500), MAX = 4_000_000, MINUTES = 16;

export type Answer = { state: "ok" | "stale"; body: ArrayBuffer } | { state: "empty" | "down" };
type Entry = { at: number; answer: Answer; good?: { at: number; body: ArrayBuffer }; flying?: Promise<Answer> };
const memory = new Map<string, Entry>();

async function ask(code: StationCode, now: number): Promise<Answer> {
  const minute = Math.floor(now / 60_000) * 60_000, iso = (t: number) => new Date(t).toISOString().slice(0, 19);
  // the address changes once a minute, so Next's own data cache can share the answer between server instances
  const url = `${BASE}?net=KO&sta=${code}&cha=HHZ,HHN,HHE&start=${iso(minute - MINUTES * 60_000)}&end=${iso(minute + 60_000)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), next: { revalidate: 60 } } as RequestInit);
  if (r.status === 204 || r.status === 404) return { state: "empty" };
  if (!r.ok) throw new Error(`status ${r.status}`);
  const body = await r.arrayBuffer();
  if (body.byteLength > MAX) throw new Error("answer too large");
  return body.byteLength ? { state: "ok", body } : { state: "empty" };
}

export async function latest(code: StationCode, now = Date.now()): Promise<Answer> {
  const e = memory.get(code);
  if (e?.flying) return e.flying;
  if (e && now - e.at < KEEP) return e.answer;          // failures wait a minute too
  const good = e?.good && now - e.good.at < STALE ? e.good : undefined;
  const flying = ask(code, now).catch((): Answer => (good ? { state: "stale", body: good.body } : { state: "down" }));
  memory.set(code, { at: now, answer: { state: "down" }, good, flying });
  const answer = await flying;
  memory.set(code, { at: now, answer, good: answer.state === "ok" ? { at: now, body: answer.body } : good });
  return answer;
}
export const forget = () => memory.clear();             // for the tests
