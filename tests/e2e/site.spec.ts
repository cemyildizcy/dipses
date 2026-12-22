import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import recordings from "../../lib/recordings.json" with { type: "json" };
import parity from "../fixtures/parity.json" with { type: "json" };
import { toRecording } from "../../lib/miniseed";

const status = (p: Page) => p.locator(".live .state");
const read = (p: Page) => expect(status(p)).toContainText(/Model bu dakikalara baktı|Model \d+ yerde/, { timeout: 20_000 });

test("first screen: the latest minutes of Sivrihisar, read by the model", async ({ page }) => {
  const outside: string[] = [], bad: string[] = [];
  page.on("request", (r) => { if (!/^(http:\/\/localhost:3210|blob:|data:)/.test(r.url())) outside.push(r.url()); });
  page.on("console", (m) => m.type() === "error" && bad.push(m.text())); page.on("pageerror", (e) => bad.push(String(e)));
  await page.goto("/"); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Yer hiç susmaz.");
  await expect(status(page)).toContainText(/Sivrihisar'da yer, [56] dakika önce/); await read(page);
  await expect(page.locator(".live .notice")).toContainText("uyarı sistemi değildir");
  expect(outside).toEqual([]); expect(bad).toEqual([]);
});

test("the recording can be read moment by moment with the keyboard", async ({ page }) => {
  await page.goto("/"); await read(page);
  const s = page.getByRole("slider", { name: /Son dakikaların kaydı/ }); await s.focus();
  await page.keyboard.press("ArrowDown"); await page.keyboard.press("Shift+ArrowRight");
  await expect(s).toHaveAttribute("aria-valuetext", /\d\d:\d\d:\d\d\. P %\d+, S %\d+, gürültü %\d+/);
  const a = Number(await s.getAttribute("aria-valuenow")); await page.keyboard.press("ArrowDown"); expect(Number(await s.getAttribute("aria-valuenow")) - a).toBe(60);
});

for (const [name, words] of [["Kahramanmaraş", "Kahramanmaraş istasyonundan şu an veri gelmiyor"], ["Van", "Kandilli'nin sunucusu şu an yanıt vermiyor"], ["İstanbul", "sakladığımız gerçek bir kayıt"]] as const)
  test(`trouble at ${name}: a stored recording that says so`, async ({ page }) => {
    await page.goto("/"); await read(page); await page.getByRole("button", { name }).click();
    await expect(status(page)).toContainText(words); await expect(status(page)).toContainText("1 Nisan 2026"); await read(page);
  });

test("a server that never answers: stored recording within seconds", async ({ page }) => {
  await page.goto("/"); await read(page); await page.getByRole("button", { name: "Bodrum" }).click();
  await expect(status(page)).toContainText(/Canlı kayıt henüz gelmedi|yanıt vermiyor/, { timeout: 6_000 }); await read(page);     // the second visitor hears at once that it is down
  await expect(status(page)).toContainText("yanıt vermiyor", { timeout: 9_000 });
});

test("a slow answer replaces the stored recording when it arrives", async ({ page }) => {
  await page.route("**/api/station/SVRH", async (r) => { await new Promise((ok) => setTimeout(ok, 7_000)); await r.continue(); }); await page.goto("/");
  await expect(status(page)).toContainText("Canlı kayıt henüz gelmedi", { timeout: 6_000 }); await expect(status(page)).toHaveAttribute("data-kind", "live", { timeout: 6_000 }); await read(page);
});

test("no connection at all: says so and recovers", async ({ page }) => {
  await page.route(/api\/station|recordings/, (r) => r.abort()); await page.goto("/");
  await expect(status(page)).toContainText("Kayıt yüklenemedi"); await page.unroute(/api\/station|recordings/);
  await page.locator(".live").getByRole("button", { name: "Yeniden dene" }).click(); await read(page);
});

test("the model cannot start: the recording stays", async ({ page }) => {
  await page.route("**/model/dipses.onnx", (r) => r.abort()); await page.goto("/");
  await expect(status(page)).toContainText("Model bu tarayıcıda çalışamadı", { timeout: 20_000 });
});

test("find the first wave: all four rounds by keyboard", async ({ page }) => {
  await page.goto("/"); await page.locator("#find").scrollIntoViewIfNeeded();
  const s = page.getByRole("slider", { name: /ilk dalganın yerini seç/ }), go = page.locator(".turn .button"), out = page.locator(".result[data-done]");
  for (const [i, P] of [39.0, 52.6, 47.4, 54.4].entries()) {
    await expect(go).toBeDisabled(); await expect(s).toHaveAttribute("tabindex", "0"); await s.focus();
    const rows = Math.floor(P / 30), tenths = Math.round((P - rows * 30) * 10);
    for (let k = 0; k < rows; k++) await page.keyboard.press("ArrowDown");
    for (let k = 0; k < Math.floor(tenths / 10); k++) await page.keyboard.press("Shift+ArrowRight");
    for (let k = 0; k < tenths % 10; k++) await page.keyboard.press("ArrowRight");
    await go.focus(); await page.keyboard.press("Enter"); await expect(out).toBeVisible();
    await expect(out.locator(".you dd")).toHaveText(/tam üstünde|0,[01] sn/);
    await expect(out.locator(".p dd")).toHaveText(i === 3 ? "bulamadı" : /tam üstünde|0,[0-3] sn/);
    if (i < 3) await out.getByRole("button", { name: "Sıradaki kayıt" }).click();
  }
  await expect(out).toContainText("4 kaydın 4 tanesinde"); await expect(out).toContainText("Modelde bu sayı 3");
  await out.getByRole("button", { name: "Baştan başla" }).click(); await expect(page.locator(".turn")).toContainText("4 kayıttan 1.");
});

test("find the first wave: by tapping", async ({ page }) => {
  await page.goto("/"); await page.locator("#find").scrollIntoViewIfNeeded(); const s = page.locator(".find .touch"); await expect(s).toHaveAttribute("tabindex", "0");
  const b = (await s.boundingBox())!; await s.click({ position: { x: b.width * 0.5, y: b.height * 0.375 } });       // second line, middle: 45 s, the S wave
  await page.getByRole("button", { name: "Burası" }).click(); await expect(page.locator(".result .you dd")).toHaveText(/[56],\d sn geç/);
});

test("a hole in the data is hatched and explained", async ({ page }) => {
  await page.goto("/"); await page.locator("#replay").scrollIntoViewIfNeeded(); await expect(page.locator(".replay > .read")).toContainText("Taralı yerlerde veri gelmedi", { timeout: 20_000 });
});

test("replays: 6 February and the Marmara aftershocks", async ({ page }) => {
  await page.goto("/"); await page.locator("#replay").scrollIntoViewIfNeeded(); const box = page.locator(".replay");
  await expect(box).toContainText("50.000'den fazla insan öldü"); await expect(box.locator(".mark.p b").first()).toHaveText("P %29", { timeout: 20_000 });
  await box.getByRole("button", { name: "23 Nisan 2025" }).click(); await expect(box.locator(".mark.p").nth(5)).toBeVisible({ timeout: 20_000 });
  await box.getByRole("button", { name: "10 Ağustos 2025" }).click(); await expect(box).toContainText("301 km");
});

test("the browser gives the PyTorch result", async ({ page }) => {
  const w = page.waitForEvent("worker"); await page.goto("/"); const url = (await w).url();
  for (const [name, want] of Object.entries(parity)) {
    const b = readFileSync(`public/recordings/${name}.mseed`), r = toRecording(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, recordings[name as keyof typeof recordings].station);
    const got = await page.evaluate(async ({ url, z, h1, h2, every }) => {
      const n = z.length, p = new Float32Array(n), s = new Float32Array(n), w = new Worker(url);
      await new Promise<void>((ok, no) => { w.onerror = (e) => no(new Error(e.message)); w.onmessage = (e) => { const m = e.data; if (m.error) no(new Error(m.error)); else if (m.done) ok(); else { p.set(m.p, m.from); s.set(m.s, m.from); } };
        w.postMessage({ id: 1, rec: { station: "", start: 0, n, z: new Float32Array(z), h1: new Float32Array(h1), h2: new Float32Array(h2), ok: new Uint8Array(n).fill(1), damaged: false } }); });
      w.terminate(); const pick = (c: Float32Array) => Array.from(c).filter((_, i) => i % every === 0); return { p: pick(p), s: pick(s) };
    }, { url, z: [...r.z], h1: [...r.h1], h2: [...r.h2], every: want.every });
    const worst = Math.max(...want.p.map((v, i) => Math.max(Math.abs(v - got.p[i]), Math.abs(want.s[i] - got.s[i])))); expect(worst, name).toBeLessThan(1e-3);
  }
});

test("the age of the data grows while the page stays open, and a broken refresh is admitted", async ({ page }) => {
  await page.clock.install(); await page.goto("/"); await read(page); await expect(status(page)).toContainText(/[56] dakika önce/);
  await page.route("**/api/station/*", (r) => r.fulfill({ status: 503 })); await page.clock.runFor(130_000);
  await expect(status(page)).toContainText(/[78] dakika önce/); await expect(status(page)).toContainText("Yeni veri gelmiyor");
  await page.clock.fastForward(3 * 3600_000); await page.clock.runFor(11_000); await expect(status(page)).toContainText("son gelen kayıt");
});

test("a refresh keeps the visitor at the same moment", async ({ page }) => {
  await page.clock.install(); await page.goto("/"); await read(page);
  const s = page.getByRole("slider", { name: /Son dakikaların kaydı/ }); await s.focus(); await page.keyboard.press("End"); const before = (await s.getAttribute("aria-valuetext"))!.slice(0, 8), said = await page.locator("[role=status]").textContent();
  const got = page.waitForResponse("**/api/station/SVRH"); await page.clock.runFor(125_000); await got; await read(page);
  expect((await s.getAttribute("aria-valuetext"))!.slice(0, 8)).toBe(before); expect(await page.locator("[role=status]").textContent()).toBe(said);
});

test("a server that stays dead does not make the page flip", async ({ page }) => {
  await page.clock.install(); await page.route("**/api/station/*", async (r) => { await new Promise((ok) => setTimeout(ok, 6_000)); await r.fulfill({ status: 503 }).catch(() => {}); });
  await page.goto("/"); await expect(status(page)).toHaveAttribute("data-kind", "down", { timeout: 15_000 });
  await page.evaluate(() => { const e = document.querySelector(".live .state")!, w = window as unknown as { kinds: string[] }; w.kinds = []; new MutationObserver(() => w.kinds.push(e.getAttribute("data-kind")!)).observe(e, { attributes: true }); });
  await page.clock.runFor(125_000); await page.waitForTimeout(7_000); await page.clock.runFor(6_000); expect(await page.evaluate(() => (window as unknown as { kinds: string[] }).kinds)).toEqual([]);
});

test("chart bars are as long as their numbers say", async ({ page }) => {
  await page.goto("/"); const r = await page.locator(".chart tbody td").evaluateAll((c) => c.map((e) => [e.querySelector("i")!.getBoundingClientRect().width, Number(e.textContent!.replace("%", ""))]));
  const seen = r.filter((x) => x[1] > 10), big = Math.max(...seen.map((x) => x[0] / x[1])); expect(seen.length).toBeGreaterThan(6); for (const [w, v] of seen) expect(w / v / big).toBeGreaterThan(0.93);
});

test("labels do not cover each other or the times", async ({ page }) => {
  await page.goto("/"); await page.locator("#replay").scrollIntoViewIfNeeded(); await page.getByRole("button", { name: "23 Nisan 2025" }).click(); await expect(page.locator(".replay .mark").nth(8)).toBeVisible({ timeout: 20_000 });
  const hits = await page.evaluate(() => { const b = [...document.querySelectorAll(".replay .mark b, .replay .time")].map((e) => [e.textContent!, e.getBoundingClientRect()] as const), out: string[] = [];
    b.forEach(([n, p], i) => b.slice(i + 1).forEach(([m, q]) => { if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) out.push(`${n} / ${m}`); })); return out; });
  expect(hits).toEqual([]);
});

test("shared links have a picture", async ({ page, request }) => {
  await page.goto("/"); const u = await page.locator('meta[property="og:image"]').getAttribute("content"); expect((await request.get(new URL(u!).pathname)).headers()["content-type"]).toBe("image/png");
});

for (const path of ["/", "/en", "/nasil-yapildi", "/en/how-it-was-made"]) {
  test(`no Axe violations and nothing wider than the screen: ${path}`, async ({ page }, info) => {
    await page.goto(path); if (path.length < 4) { await expect(status(page)).toContainText(/Model bu dakikalara|The model has looked|Model \d|The model saw/, { timeout: 20_000 }); await page.locator("#replay").scrollIntoViewIfNeeded(); await expect(page.locator(".replay .mark").first()).toBeVisible({ timeout: 20_000 }); }
    else { await page.locator(".failure").last().scrollIntoViewIfNeeded(); await expect(page.locator(".failure .mark").last()).toBeVisible({ timeout: 20_000 }); }
    const r = await new AxeBuilder({ page }).analyze(); expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    for (const width of info.project.name === "phone" ? [320, 390] : [720, 1440, 1920]) {                              // 720 is 1440 at 200% zoom
      await page.setViewportSize({ width, height: 800 }); await page.waitForTimeout(150);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `at ${width}`).toBeLessThanOrEqual(0);
    }
  });
}

test("with reduced motion everything is drawn at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await expect(status(page)).toHaveAttribute("data-kind", "live");
  const ink = () => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>(".live [data-trace]")!, d = c.getContext("2d")!.getImageData(0, 0, c.width, Math.floor(c.height * 0.9)).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
  await page.waitForTimeout(100); const a = await ink(); await page.waitForTimeout(3000); expect(a).toBeGreaterThan(1000); expect(await ink()).toBe(a);
});

test("the sheet keeps its size while the text under it changes", async ({ page }) => {
  await page.goto("/"); const h = () => page.locator(".live .sheet").evaluate((e) => e.clientHeight), a = await h(); await read(page); expect(await h()).toBe(a);
});

test("languages link to each other and unknown pages say so", async ({ page }) => {
  await page.goto("/nasil-yapildi"); await page.getByRole("link", { name: "English" }).click(); await expect(page).toHaveURL(/\/en\/how-it-was-made$/); await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const r = await page.goto("/yok"); expect(r!.status()).toBe(404); await expect(page.getByRole("heading")).toHaveText("Burada kayıt yok.");
});

test("the server fetches only its own stations", async ({ request }) => {
  for (const c of ["ANTO", "svrh", "SVRH%26net%3DIU", "..%2F"]) expect((await request.get(`/api/station/${c}`)).status(), c).toBe(404);
  const r = await request.get("/api/station/SVRH"); expect(r.status()).toBe(200); expect(r.headers()["cache-control"]).toContain("s-maxage=60"); expect(r.headers()["content-security-policy"]).toContain("default-src 'self'");
});

test("without JavaScript the page still explains itself", async ({ browser }) => {
  const c = await browser.newContext({ javaScriptEnabled: false }), p = await c.newPage(); await p.goto("http://localhost:3210/");
  await expect(p.locator("noscript")).toHaveCount(1); await expect(p.locator(".live .notice")).toContainText("uyarı sistemi değildir"); await c.close();
});
