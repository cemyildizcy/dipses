# For the portfolio page

State on 22 December 2026. Published at https://dipses.cemyildiz.net.

## Facts, each with its proof

1. **Clearly better than the classic method on recordings it had never seen, from another country.** Trained only on Italian earthquakes, tested once on 2,211 recordings from Türkiye. F1 for the first wave 0.570 against 0.459 (reviewed arrivals) and 0.606 against 0.416 (everyday arrivals). The 95% intervals of the difference are 0.080 to 0.144 and 0.161 to 0.219. Proof: `ml/results/turkiye-test.json`, `Verification.md` (gate 2).
2. **Level with PhaseNet, a widely used network.** The best of three PhaseNet versions reached 0.560 and 0.593. Both intervals of the difference contain zero, so the page must not say "better than PhaseNet". Proof: the same two files.
3. **The rules came before the result.** Test rules, model and thresholds were committed first (`354209e`), the result after it (`164927a`), and the script refuses to run a second time. Proof: `git log`, `ml/turkiye_final.py`.
4. **Small enough for a browser.** 564,547 parameters, a 2.3 MB file, trained in 34 minutes on a laptop graphics card. It runs on the visitor's own device and gives the same picks as PyTorch on eight real recordings. Proof: `ml/model.py`, `public/model/dipses.onnx`, `tests/unit/parity.test.ts`, `tests/e2e/site.spec.ts`.
5. **Works on recent data.** Ten minutes of ground movement from five Kandilli stations, about five minutes old. In a 20-minute check all 100 requests were answered. If the server is silent, a stored recording takes over and says so. Proof: `ml/results/gate1-polling.csv`, `lib/koeri.ts`, `tests/e2e/site.spec.ts`.
6. **It shows its own failures.** It finds 80% of the waves that are at least ten times as strong as the noise, but 12% of those less than one and a half times as strong (both parts together). Proof: `ml/results/failures.json`, page "Nasıl yapıldı".

## What it cannot do

- It misses about half of the first waves that analysts marked (it found 48% and 50%).
- It is not a warning system. The data arrives about five minutes late.
- It gives no place and no magnitude, and looks at one station at a time.
- It never learned to tell a blast from an earthquake.
- Not tested: Safari, Firefox, a real phone, a real screen reader, many visitors at once, a day with a large earthquake, and Vercel itself.

## Screenshot

`docs/screenshot-1920x1080.png`, taken from the running site with live data from Sivrihisar.

## Publishing on Vercel

The free Hobby plan is enough. No key, no database, no paid service.

1. Put the repository on GitHub. `data/`, `checkpoints/`, `.venv/`, `node_modules/` and `public/ort/` are ignored and stay out.
2. In Vercel: Add New, Project, import the repository. Keep what it detects: framework Next.js, root directory `./`, build command `npm run build` (it also copies the WebAssembly runtime into `public/ort`), output and install commands at their defaults.
3. Node.js version: 26.x, read from `package.json`.
4. Region: `fra1` (Frankfurt), read from `vercel.json`. Leave it at one region; the cache that protects Kandilli's server is shared inside a region.
5. Environment variable, only for a custom domain: `NEXT_PUBLIC_SITE_URL`, for example `https://dipses.example`. Without it the site uses the address Vercel gives the project. Do not set `DIPSES_FDSN_BASE` or `DIPSES_TIMEOUT_MS`; they are for the tests.
6. Deploy, then check:
   - `/` shows Sivrihisar with "5 dakika önce" and the model finishes reading;
   - `/api/station/SVRH` answers 200 with `cache-control: ... s-maxage=60`, and `/api/station/ANTO` answers 404;
   - `/ort/ort-wasm-simd-threaded.wasm` arrives compressed (about 3 to 4 MB, not 15);
   - `/en`, `/nasil-yapildi`, and a wrong address.
7. If Kandilli's server refuses Vercel's addresses, the site shows the stored recording and says so. We could not test this from here.

## What the published page must respect

From `docs/data-terms.md`:

- **Non-commercial.** Kandilli's data may be used when the source is named; commercial use needs written permission from the Rectorate of Boğaziçi University. No ads, sponsors or paid features. Vercel's Hobby plan is for non-commercial use as well.
- **Name the source** next to the data, with https://doi.org/10.7914/SN/KO, and mention ORFEUS EIDA. The site does this under the recordings and in the footer; a portfolio page that shows the screenshot should do it too.
- **Do not present our marks as Kandilli's analysis**, and do not claim the data as ours.
- **Do not load the server more.** Keep the fixed list of five stations and the one-minute cache.
- **Offer no download** of the raw recordings.
- Cite INSTANCE (CC BY 4.0) and the ISC Bulletin; the page "Nasıl yapıldı" does.
