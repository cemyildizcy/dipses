# Dipses

A small neural network that finds the first arriving wave of an earthquake in recordings from stations in Türkiye, and a website that shows it working on recent data.

- Read `Requirements.md` and `Verification.md` before changing anything. The Türkiye test was run once and is not run again.
- Never claim more than `ml/results` shows: clearly better than STA/LTA, level with PhaseNet, about half of the marked waves found.
- The station data is for non-commercial use with the source named, see `docs/data-terms.md`. Do not add stations, shorten the cache or send more requests to Kandilli's server.
- This is not a warning system. No alarms, no notifications.
- Turkish first, with a full English version. It must work at 320 px, at 200% zoom, by keyboard and with reduced motion.
- Before finishing: `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`.
