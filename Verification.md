# Verification

Write the result of each gate here, with numbers and dates. A failed gate is a valid result: stop there, write down why, and report it.

## Gate 1: may we?
- [x] Terms of the station data and of each training set read and quoted with links. Showing recent waveforms with citation on a free, non-commercial page is allowed, or nothing in the terms forbids it.
- [x] Data arrives reliably: five stations polled every minute for 20 minutes, delay and gaps recorded.

### Result (22 December 2026): passed

- **Terms.** Quoted with links in `docs/data-terms.md`. Showing recent waveforms with the source named is allowed on a free, non-commercial page; commercial use needs written permission of the university.
- **Clean poll**, 13:15 to 13:34 UTC, stations SVRH, ISK, BODT, KMRS and VANB, once a minute (`ml/results/gate1-polling.csv`): 100 of 100 requests answered, all three components every time, no gaps. The newest sample was 295 to 310 s old (station medians 297 to 298 s). A request took 3 to 4 s in the median, 11.4 s at worst.
- **Earlier poll on a busy line**, 11:05 to 11:24 UTC (`ml/results/gate1-polling-busy-line.csv`): 94 of 100 answered, 6 connection errors, up to 31.7 s for a request, 3 gaps (15 s at most in one answer), all at VANB. Our own downloads were running during part of it, so it does not measure the server fairly, but the website must survive days like that.
- **Limit of this test.** Two 20-minute polls on one day say nothing about nights, weeks or a large earthquake, when the server may be busiest.

## Gate 2: is it good enough?
- [x] Test protocol written down before the final run: tolerance for a correct P pick is 0.5 s, thresholds chosen on validation data.
- [x] The final test is run once.
- [x] On the Türkiye test set the model has a clearly higher F1 for P picks than STA/LTA (the 95% interval of the difference, resampled by earthquake, stays above zero).
- [x] False picks per hour on quiet station data are reported for all three methods.
- [x] PhaseNet's result is reported even though it may well be better than ours.

### Test protocol (written 22 December 2026, before any result on Turkish recordings)

- **Test recordings, part A (reviewed).** 300 earthquakes drawn at random from the ISC-reviewed bulletin, 1 December 2023 to 30 November 2024, 34-43 N, 24-47 E. P arrivals reported by ISK, which is Kandilli, at KO stations with open HHZ/HHN/HHE channels at 100 Hz, used by the ISC for the location and within 1.0 s of the time computed from it. At most 4 stations per earthquake.
- **Test recordings, part B (everyday).** 30 days drawn at random (seed 2026) from 1 July 2025 to 30 June 2026, 400 earthquakes from the ISC Bulletin of those days, mostly small and not yet reviewed. Same reporter, same stations, no check of the arrival times.
- A recording is 120 s long and starts 30 to 60 s before the P arrival (random). Recordings with a gap in any component are dropped and counted.
- **Quiet data.** 120 random station quarter-hours (30 hours) from the days of part B, with no catalogued earthquake of any agency within 300 km (from 5 minutes before the piece to its end) and no reported arrival at that station.
- **Correct pick.** Within 0.5 s of the analyst's P. Each arrival can be matched once.
- **Main measure.** F1 for P over the earthquake recordings plus one 120 s quiet piece for every two of them. From 0.5 s after the last labelled P, extra picks are not counted as false: STA/LTA cannot tell S or coda from P, and counting them would only make it look worse. The strict count, where everything counts, is also reported.
- **S picks** are reported too, only on recordings where the analyst marked an S (and on quiet pieces). They do not decide the gate.
- **Settings.** All thresholds, and for STA/LTA also the band, both window lengths, the off-threshold and a constant time shift, maximise the same measure on INSTANCE dev earthquakes. The checkpoint of our model is chosen by dev loss. Nothing is chosen on Turkish data.
- **PhaseNet.** SeisBench weights `instance`, `original` and `stead`, run through SeisBench's own `annotate`. All three are reported.
- **Uncertainty.** 5,000 bootstrap samples; earthquakes are resampled, not recordings.
- **Pass.** The 95% interval of F1(ours) - F1(STA/LTA) lies above zero in part A **and** in part B.
- **Why two parts.** At first there was only part B. The trial day (see below) gave low scores for every method, PhaseNet too. Looking at those 46 recordings showed why: routine picks of very small earthquakes are sometimes 1 to 2 s off, or lie where no wave is visible. Part A was added for trustworthy labels. We had seen the trial-day scores when we decided this, so the pass rule was made harder, not easier.
- **What arrived.** Part A: 990 of 1,093 requested recordings, 300 earthquakes, 113 stations. Part B: 1,221 of 1,518 recordings, 395 earthquakes, 125 stations. Quiet: 98 of the 120 quarter-hours had no gap, so 24.5 hours, not 30. The rest was missing or had a gap.
- **Frozen settings.** `checkpoints/run2` (dev loss 0.01884; `run1` had 0.01898) and `ml/results/tuned.json`, committed before the test was run.
- `ml/turkiye_final.py` refuses to run a second time. One other day (12 March 2024, outside the test period) is used only to see that the code runs. That trial showed whole hours without a gap are rare, so "60 station-hours" became quarter-hours; and after the server began to refuse our connections, 60 hours became 30. Both changes were made before any result was seen.

### Result (run once, 2026-12-22 16:16): passed

| Method | A: F1 (95% interval) | A: precision / recall | B: F1 (95% interval) | B: precision / recall | False P per quiet hour |
| --- | --- | --- | --- | --- | --- |
| Dipses (ours) | 0.570 (0.535 to 0.607) | 0.706 / 0.478 | 0.606 (0.577 to 0.634) | 0.777 / 0.497 | 1.14 |
| PhaseNet `instance` | 0.560 (0.525 to 0.595) | 0.664 / 0.484 | 0.593 (0.564 to 0.621) | 0.761 / 0.486 | 1.84 |
| PhaseNet `original` | 0.540 (0.504 to 0.575) | 0.696 / 0.441 | 0.518 (0.487 to 0.548) | 0.730 / 0.401 | 2.82 |
| PhaseNet `stead` | 0.449 (0.413 to 0.486) | 0.607 / 0.356 | 0.417 (0.386 to 0.447) | 0.653 / 0.306 | 2.82 |
| STA/LTA, tuned | 0.459 (0.424 to 0.494) | 0.664 / 0.351 | 0.416 (0.384 to 0.447) | 0.701 / 0.296 | 3.47 |

- **Ours minus STA/LTA:** A +0.111 (+0.080 to +0.144), B +0.190 (+0.161 to +0.219). Above zero in both parts, so the gate is passed.
- **Ours minus the best PhaseNet (`instance`):** A +0.010 (-0.007 to +0.027), B +0.013 (-0.002 to +0.027). Both intervals contain zero: we cannot say ours is better.
- **The weak side:** the model finds only about half of the analysts' P arrivals (recall 0.478 and 0.497). It is worse with distance; the numbers are in `by_distance`.
- Given the best trigger level for this very test, STA/LTA reaches 0.459 (A) and 0.427 (B), still below ours.
- Quiet data: 24.5 hours. Everything, with the strict count and S picks: `ml/results/turkiye-test.json`.

## Gate 3: does it work?
- [x] Browser result equals the PyTorch result on fixed inputs.
- [x] Unit tests for miniSEED decoding (gaps, empty answer, truncated file, wrong station), end-to-end tests on desktop and phone.
- [x] A slow or dead Kandilli server leaves a page that is still useful.
- [x] Independent review by a fresh subagent that has not seen the work; findings fixed.

### Result (22 December 2026)

- **Same result as PyTorch.** Eight real recordings of 120 s: the same picks to the sample, and P and S curves within 0.001 (largest difference 0.00024), once in Node (`tests/unit/parity.test.ts`) and once in Chromium with the published worker (`tests/e2e/site.spec.ts`).
- **Tests.** 28 unit tests, 8 Python tests, 58 end-to-end tests (29 on a 1440x900 desktop, 29 on an emulated 390x844 phone). They cover keyboard-only use, reduced motion, 320, 390, 720 (which is 1440 at 200% zoom), 1440 and 1920 px, and Axe on all four pages without a violation.
- **When Kandilli fails.** A stand-in server answers, stays silent, refuses, returns nothing, or sends a web page. In each case the page shows a stored recording that says it is stored, and the model reads it. The rest of the site does not need the server.
- **Independent review.** A fresh subagent read the code and used the site. It found no leakage and no tuning on Turkish data, and it re-checked the numbers against the result files. It also found eight things that had to be fixed:
  - the result files were hidden from a Vercel build;
  - the age of the data did not grow while the page stayed open;
  - refreshes returned old data from the browser cache;
  - chart bars were not proportional;
  - two sentences about failures contradicted our own data;
  - the README image and the share image were missing.

  All eight are fixed, most with a test. So are its smaller points: filtering and terms are explained, the source stands next to the data, labels no longer cover each other, the chart shows both parts of the test, and F1 with every mark counted is on the page. The fixes were checked by tests and by eye, not by a second review. One point is left to Cem: `AGENTS.md` holds working instructions that need not be public.
- **Clean build.** A copy without the folders Vercel ignores was installed with `npm ci` and built without errors.
- **Not tested.** Safari, Firefox, a real phone, a real screen reader, and Vercel itself.
