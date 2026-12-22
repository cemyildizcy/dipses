import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { forget, latest } from "@/lib/koeri";

const T = Date.UTC(2026, 11, 22, 12); let calls: string[];
const serve = (f: () => Promise<Response>) => vi.stubGlobal("fetch", (u: string) => { calls.push(u); return f(); });
const data = () => Promise.resolve(new Response(new Uint8Array([1, 2, 3])));
beforeEach(() => { forget(); calls = []; }); afterEach(() => vi.unstubAllGlobals());

it("asks Kandilli once for many visitors at the same moment", async () => {
  serve(() => new Promise((r) => setTimeout(() => r(new Response(new Uint8Array([1]))), 20)));
  const a = await Promise.all(Array.from({ length: 50 }, () => latest("SVRH", T)));
  expect(calls.length).toBe(1); expect(a.every((x) => x.state === "ok")).toBe(true);
});
it("waits a full minute before asking again", async () => {
  serve(data); await latest("SVRH", T); await latest("SVRH", T + 59_000); expect(calls.length).toBe(1);
  await latest("SVRH", T + 60_000); expect(calls.length).toBe(2);
});
it("does not hammer a dead server", async () => {
  serve(() => Promise.reject(new Error("refused"))); expect((await latest("ISK", T)).state).toBe("down");
  await latest("ISK", T + 30_000); expect(calls.length).toBe(1);
});
it("keeps the last good answer for half an hour when the server dies", async () => {
  serve(data); await latest("VANB", T); serve(() => Promise.resolve(new Response("busy", { status: 503 })));
  expect((await latest("VANB", T + 61_000)).state).toBe("stale"); expect((await latest("VANB", T + 31 * 60_000)).state).toBe("down");
});
it("tells an empty answer from a dead server", async () => { serve(() => Promise.resolve(new Response(null, { status: 204 }))); expect((await latest("BODT", T)).state).toBe("empty"); });
it("asks for whole minutes and only for the KO network", async () => {
  serve(data); await latest("KMRS", T + 12_345); expect(calls[0]).toContain("net=KO&sta=KMRS&cha=HHZ,HHN,HHE&start=2026-12-22T11:44:00&end=2026-12-22T12:01:00");
});
