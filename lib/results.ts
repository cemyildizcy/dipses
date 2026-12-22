// Numbers on the pages come straight from the result files of the one-time test.
import test from "@/ml/results/turkiye-test.json";
import fails from "@/ml/results/failures.json";
export const A = test.parts.reviewed, B = test.parts.test, QUIET = test.quiet;
export const METHODS = ["dipses", "phasenet_instance", "phasenet_original", "phasenet_stead", "stalta"] as const;
export const RECORDINGS = A.event_windows + B.event_windows;
/** both parts of the test together */
export const STRENGTH = fails.parts.test.by_strength.map((b, i) => {
  const a = fails.parts.reviewed.by_strength[i], n = a.recordings + b.recordings, both = (k: "dipses" | "stalta") => (a[k] * a.recordings + b[k] * b.recordings) / n;
  return { snr: b.snr, recordings: n, dipses: both("dipses"), stalta: both("stalta") };
});
export const GROUPS = fails.examples;
export const FOUND = { a: fails.parts.reviewed.outcome, b: fails.parts.test.outcome };
