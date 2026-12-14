export function mulberry32(seed: number) {
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function streams(seed: number) {
  const child = (name: string) =>
    mulberry32(
      [...name].reduce(
        (s, c) => Math.imul(s ^ c.charCodeAt(0), 16777619),
        seed,
      ),
    );
  return {
    traffic: child("traffic"),
    fault_injection: child("fault_injection"),
    drift: child("drift"),
    audit_probe: child("audit_probe"),
  };
}
