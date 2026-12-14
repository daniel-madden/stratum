import type { Hop } from "./types";
export type ConformanceClass = "A" | "B" | "C" | "N";
export function metrics(events: Hop[]) {
  const percent = (a: Hop[], ok: (h: Hop) => boolean) =>
    a.length ? Math.floor((100 * a.filter(ok).length) / a.length) : 100;
  const provenanceCompleteness = percent(
    events,
    (h) =>
      h.verified.length === 9 && h.outbound.attestation_signature === "valid",
  );
  const consentValidity = percent(events, (h) => h.consent);
  const driftContainment = percent(
    events.filter((h) => h.drift),
    (h) => h.resolved,
  );
  const successRate = percent(
    events,
    (h) => h.status === "Verified" || h.status === "Queued",
  );
  const score = Math.min(
    provenanceCompleteness,
    consentValidity,
    driftContainment,
    successRate,
  );
  const grade: ConformanceClass =
    score === 100 ? "A" : score >= 90 ? "B" : score >= 50 ? "C" : "N";
  return {
    provenanceCompleteness,
    consentValidity,
    driftContainment,
    successRate,
    grade,
    maturityLevel:
      score === 100
        ? events.length >= 100
          ? 5
          : 4
        : score >= 90
          ? 3
          : score >= 70
            ? 2
            : score >= 50
              ? 1
              : 0,
  };
}
