// Stands in for Kandilli's server. Each station has its own trouble.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const file = readFileSync("public/recordings/stored-SVRH.mseed");
/** the stored recording, moved so that it ends five minutes ago */
function live() {
  const b = Buffer.from(file), t = (p) => Date.UTC(b.readUInt16BE(p + 20), 0, b.readUInt16BE(p + 22), b[p + 24], b[p + 25], b[p + 26]);
  let end = 0; for (let p = 0; p < b.length; p += 512) end = Math.max(end, t(p));
  const move = Math.round((Date.now() - 5 * 60_000 - end) / 1000) * 1000;
  for (let p = 0; p < b.length; p += 512) {
    const d = new Date(t(p) + move), day = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1;
    b.writeUInt16BE(d.getUTCFullYear(), p + 20); b.writeUInt16BE(day, p + 22); b[p + 24] = d.getUTCHours(); b[p + 25] = d.getUTCMinutes(); b[p + 26] = d.getUTCSeconds();
  }
  return b;
}
createServer((q, r) => {
  const sta = new URL(q.url, "http://x").searchParams.get("sta");
  if (sta === "SVRH") return r.end(live());
  if (sta === "KMRS") { r.statusCode = 204; return r.end(); }
  if (sta === "VANB") { r.statusCode = 503; return r.end("busy"); }
  if (sta === "ISK") return r.end("<html>maintenance</html>".repeat(50));
  if (sta === "BODT") return;                       // never answers
  r.end("ready");
}).listen(32110, "127.0.0.1");
