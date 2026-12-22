import recordings from "./recordings.json";
import { toRecording, type Recording } from "./miniseed";

export type Name = keyof typeof recordings;
export type Info = { station: string; start: string; analystP?: number[]; analystS?: number[]; stalta?: number[]; distanceKm?: number; group?: number; snr?: number };
export const info = (n: Name) => recordings[n] as Info;
const kept = new Map<string, Promise<Recording>>();
export function stored(n: Name): Promise<Recording> {
  let p = kept.get(n);
  if (!p) {
    p = fetch(`/recordings/${n}.mseed`).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return toRecording(await r.arrayBuffer(), info(n).station); });
    kept.set(n, p); p.catch(() => kept.delete(n));
  }
  return p;
}
