// Numbers on the pages come straight from the result files of the one-time test.
import test from "@/ml/results/turkiye-test.json";
import fails from "@/ml/results/failures.json";
export const A = test.parts.reviewed, B = test.parts.test, QUIET = test.quiet;
export const METHODS = ["dipses", "phasenet_instance", "phasenet_original", "phasenet_stead", "stalta"] as const;
export const RECORDINGS = A.event_windows + B.event_windows;
export const STRENGTH = fails.parts.test.by_strength;
export const GROUPS = fails.examples;
export const FOUND = { a: fails.parts.reviewed.outcome, b: fails.parts.test.outcome };
