# Notes

Started 22 December 2026. Dated decisions and dead ends go here.

- 22 Dec, 14:44. While fetching the Türkiye test set with five parallel connections, the KOERI server began to refuse connections. It had worked with three. We stopped, waited, and went on with two and a pause. Lesson for the website: never more than one request in flight per station, a shared cache, and a page that works when the server does not.
- 22 Dec. CREW and ETHZ left out of training: no licence stated where we looked. INSTANCE alone (CC BY 4.0).
- 22 Dec, 16:16. Gate 2 passed. **State at this point:** the website has not been started.
  1. Gate 1 is open: the clean poll writes `ml/results/gate1-polling.csv` (100 rows when complete). Fill in delay, gaps and errors, next to the first poll on a busy line (`gate1-polling-busy-line.csv`), and tick the boxes.
  2. Export the model: `python ml/export_onnx.py checkpoints/run2/best.pt public/model/dipses.onnx`.
  3. Failure examples: per-recording picks are in `data/turkiye/{reviewed,test}/detail.json`. Do not tune anything on them.
  4. Then gate 3, the review by a fresh subagent, README, LICENSE and PORTFOLIO.md.
  The website must blend windows as `ml/pick.py` does (hop 1536, `window_weight`, `starts`).
