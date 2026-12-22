import { latest } from "@/lib/koeri";
import { isStation } from "@/lib/stations";

export const runtime = "nodejs";
export const preferredRegion = "fra1";       // one region near Türkiye, so the cache is shared
export const maxDuration = 20;

export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!isStation(code)) return Response.json({ error: "unknown station" }, { status: 404, headers: { "cache-control": "public, max-age=3600" } });
  const a = await latest(code);
  const cache = "public, max-age=30, s-maxage=60, stale-while-revalidate=120";
  if (a.state === "ok" || a.state === "stale") return new Response(a.body, { headers: { "content-type": "application/octet-stream", "cache-control": cache, "x-dipses-state": a.state } });
  if (a.state === "empty") return new Response(null, { status: 204, headers: { "cache-control": cache } });
  return Response.json({ error: "Kandilli did not answer" }, { status: 503, headers: { "cache-control": "no-store", "retry-after": "60" } });
}
