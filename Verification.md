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

## Gate 3: does it work?
- [ ] Browser result equals the PyTorch result on fixed inputs.
- [ ] Unit tests for miniSEED decoding (gaps, empty answer, truncated file, wrong station), end-to-end tests on desktop and phone.
- [ ] A slow or dead Kandilli server leaves a page that is still useful.
- [ ] Independent review by a fresh subagent that has not seen the work; findings fixed.
