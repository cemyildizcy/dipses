# Dipses

A small neural network that finds the first arriving wave of an earthquake in real recordings from stations in Türkiye, and a website that shows it working on recent data. *Dip ses* is Turkish for the noise floor of a recording, which is where small earthquakes hide.

![The first screen: ten minutes of ground movement from Sivrihisar, drawn like a smoked-paper record](docs/screenshot-1920x1080.png)

**This is not a warning system.** The data arrives about five minutes late. Official information: [AFAD](https://deprem.afad.gov.tr) and [Kandilli Observatory](http://www.koeri.boun.edu.tr/scripts/lst0.asp).

## What it does

- Draws the latest minutes from five stations of the KO network, Sivrihisar first, and runs the model on them in the visitor's browser.
- Lets visitors find the first wave by eye in four recordings before the model, the classic method and Kandilli's analyst show their marks.
- Replays three earthquakes, among them 6 February 2023 as recorded 540 km away.
- Explains data, test and results, with real failed examples. Turkish and English.

## Results

The Türkiye test was run once, after rules, model and thresholds had been committed. 2,211 recordings, a pick counts within 0.5 s of the analyst's.

| Method | F1, reviewed (A) | F1, everyday (B) | P waves found (A, B) | False P per quiet hour |
| --- | --- | --- | --- | --- |
| Dipses, 564,547 parameters | 0.570 | 0.606 | 48%, 50% | 1.14 |
| PhaseNet `instance` | 0.560 | 0.593 | 48%, 49% | 1.84 |
| STA/LTA, tuned | 0.459 | 0.416 | 35%, 30% | 3.47 |

Clearly better than STA/LTA in both parts. Level with the best PhaseNet: both 95% intervals of the difference contain zero. It misses about half of the P waves that analysts marked; about two thirds of those are less than three times as strong as the noise. Extra marks after the last labelled P are not counted as false; if they are, F1 is 0.511 and 0.539 (STA/LTA 0.398 and 0.363). Rules, intervals and all methods: [Verification.md](Verification.md). Raw numbers: [turkiye-test.json](ml/results/turkiye-test.json).

## How it is built

- `ml/`: PyTorch. A 1-D U-Net trained only on Italian recordings (INSTANCE, 12,500 earthquakes, split by earthquake). See [ml/README.md](ml/README.md).
- `app/`, `components/`, `lib/`: Next.js. `lib/miniseed.ts` decodes the station data, `lib/model.worker.ts` runs the ONNX model with ONNX Runtime Web, `lib/draw.ts` draws the record.
- `app/api/station/[code]`: the only server code. Five fixed stations, at most one request a minute per station and server instance, the last good answer kept for half an hour. Visitors never connect to Kandilli.

## Run it

Tested with Node 26.

```
npm install
npm run dev        # http://localhost:3210
npm test           # decoder, cache, and the browser code against PyTorch
npm run build
npx playwright install chromium
npm run e2e        # desktop and phone, with a stand-in for Kandilli's server
```

## Data and terms

Ground movement: Boğaziçi University Kandilli Observatory and Earthquake Research Institute, Regional Earthquake-Tsunami Monitoring Center, KO network, https://doi.org/10.7914/SN/KO, through ORFEUS EIDA. **The data may be used when the source is named. Commercial use needs written permission from the Rectorate of Boğaziçi University, so a public copy of this site must stay non-commercial: no ads, no sponsors, no paid features.** Quotes and links: [docs/data-terms.md](docs/data-terms.md).

Training data: INSTANCE, CC BY 4.0, https://doi.org/10.13127/instance. Arrival times: International Seismological Centre (2026), On-line Bulletin, https://doi.org/10.31905/D808B830. Origin times and magnitudes: USGS; Marmara aftershocks: EMSC.

The code is under the [MIT licence](LICENSE). The recordings in `public/recordings` are not ours and are not covered by it.

Made by [Cem Yıldız](https://cemyildiz.net), with Claude Code.
