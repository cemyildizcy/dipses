# Verification

Write the result of each gate here, with numbers and dates. A failed gate is a valid result: stop there, write down why, and report it.

## Gate 1: may we?
- [ ] Terms of the station data and of each training set read and quoted with links. Showing recent waveforms with citation on a free, non-commercial page is allowed, or nothing in the terms forbids it.
- [ ] Data arrives reliably: five stations polled every minute for 20 minutes, delay and gaps recorded.

## Gate 2: is it good enough?
- [ ] Test protocol written down before the final run: tolerance for a correct P pick is 0.5 s, thresholds chosen on validation data.
- [ ] The final test is run once.
- [ ] On the Türkiye test set the model has a clearly higher F1 for P picks than STA/LTA (the 95% interval of the difference, resampled by earthquake, stays above zero).
- [ ] False picks per hour on quiet station data are reported for all three methods.
- [ ] PhaseNet's result is reported even though it may well be better than ours.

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

## Gate 3: does it work?
- [ ] Browser result equals the PyTorch result on fixed inputs.
- [ ] Unit tests for miniSEED decoding (gaps, empty answer, truncated file, wrong station), end-to-end tests on desktop and phone.
- [ ] A slow or dead Kandilli server leaves a page that is still useful.
- [ ] Independent review by a fresh subagent that has not seen the work; findings fixed.
