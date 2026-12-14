import { expect, it, describe } from "vitest";
import { Runtime } from "../src/engine/runtime";
import { mulberry32, streams } from "../src/engine/prng";
import { artifacts, faults, type Device } from "../src/engine/types";
import { zone, contains } from "../src/engine/presets";
import { metrics } from "../src/engine/metrics";

function run(id: number, count: number) {
  const r = new Runtime(id);
  r.apply({ op: "step", count });
  return r;
}
it("uses independent, repeatable streams", () => {
  expect(mulberry32(1)()).toBe(0.6270739405881613);
  const a = streams(10),
    b = streams(10);
  a.drift();
  a.audit_probe();
  a.fault_injection();
  expect(a.traffic()).toBe(b.traffic());
  expect(a.traffic()).not.toBe(streams(9).traffic());
});
it.each([0, 1, 2, 3, 4])("replays preset %i bit for bit", (id) => {
  const a = run(id, 45),
    b = run(id, 45);
  a.audit();
  expect(JSON.stringify(a.step())).toEqual(JSON.stringify(b.step()));
  expect(a.snapshot()).toEqual(b.snapshot());
});
describe("presets", () => {
  it("delivers both reference branches with complete evidence", () => {
    const r = run(0, 8);
    expect(r.events.filter((h) => h.dst === 6)).toHaveLength(2);
    expect(r.snapshot().stats).toMatchObject({
      provenanceCompleteness: 100,
      consentValidity: 100,
      driftContainment: 100,
      successRate: 100,
      maturityLevel: 4,
      grade: "A",
    });
    expect(r.audit().pass).toBe(true);
    r.events[2]!.inbound.custodian_id = "forged";
    expect(r.audit().failures).toContain("Evidence mismatch");
  });
  it("keeps thirteen healthy states connected", () => {
    const r = run(1, 30);
    expect(
      r.events.filter((h) => h.event === "Flood quarantined"),
    ).toHaveLength(4);
    expect(
      r.events.filter((h) => h.dst === 17 && h.status === "Verified"),
    ).toHaveLength(13);
    expect(r.severed).toBe(false);
  });
  it("severs federal routes without both guards", () => {
    const r = new Runtime(1);
    r.apply({ op: "guard", enabled: false });
    r.apply({ op: "step", count: 33 });
    expect(r.severed).toBe(true);
    expect(r.events.some((h) => h.dst === 17 && h.status === "Verified")).toBe(
      false,
    );
    expect(r.events.some((h) => h.event === "Link severed")).toBe(true);
  });
  it("requires source consent and an import mapping at a crossing", () => {
    const r = run(2, 2);
    expect(r.events[1]).toMatchObject({
      border: true,
      status: "Blocked",
      event: "Border violation",
    });
    expect(r.snapshot().stats.consentValidity).toBeLessThan(100);
    const [a, b] = r.graph.nodes;
    a!.slots[2] = b!.slots[2] = true;
    r.step();
    expect(r.step().status).toBe("Blocked");
    zone(r.graph, b!).imports.push(zone(r.graph, a!).name);
    r.step();
    expect(r.step().status).toBe("Verified");
  });
  it("detects missing access control and output validation", () => {
    const r = run(3, 2);
    expect(r.events[1]!.verified).toEqual([
      "policy_authorization",
      "hardware_attestation",
      "data_governance",
      "model_integrity",
      "configuration_integrity",
      "audit_reporting",
      "complaint_handling",
    ]);
    expect(r.audit().pass).toBe(false);
  });
  it("queues forty sealed outputs, drains over RF, respects expiry", () => {
    const r = run(4, 40);
    expect(r.buffer).toHaveLength(40);
    expect(
      r.events.every(
        (h) =>
          h.outbound.payload_ref.hardware_attestation &&
          h.outbound.payload_ref.access_log,
      ),
    ).toBe(true);
    expect(r.step()).toMatchObject({
      event: "Queue reconciled",
      latency: 5,
      tick: 45,
    });
    r.apply({ op: "step", count: 39 });
    expect(r.pending).toHaveLength(0);
    expect(
      r.events.slice(40).every((h) => h.event === "Queue reconciled"),
    ).toBe(true);
    r.step();
    expect(r.step().status).toBe("Verified");
    const expired = new Runtime(4);
    expired.graph.nodes[0]!.ttl = 10;
    expired.apply({ op: "step", count: 40 });
    expect(expired.step().event).toBe("Output validation failed");
    const denied = new Runtime(4);
    denied.graph.nodes[0]!.delegation = 0;
    expect(denied.step().event).toBe("Autonomy denied");
  });
});
it("selects the innermost polygon", () => {
  const { graph: g } = new Runtime();
  expect(zone(g, g.nodes[0]!).tier).toBe("local_edge");
  expect(
    contains(
      [
        [0, 0],
        [1, 0],
        [1, 1],
      ],
      0.1,
      0.7,
    ),
  ).toBe(false);
});
const failures: [number, Partial<Device>, string][] = [
  [
    0,
    {
      authorization: {
        active: true,
        expires: 1,
        jurisdiction: "Local facility",
      },
    },
    "Authorization invalid",
  ],
  [1, { thermal: false }, "Hardware anomaly"],
  [1, { hardware: false }, "Hardware anomaly"],
  [2, { lineage: false }, "Lineage rejected"],
  [2, { consent: false }, "Lineage rejected"],
  [3, { modelSigned: false }, "Model quarantined"],
  [3, { weights: "swap" }, "Model quarantined"],
  [4, { roleAuthorized: false }, "Instruction denied"],
  [4, { authenticated: false }, "Instruction denied"],
  [4, { override: true }, "Instruction denied"],
  [5, { ttl: 0 }, "Output validation failed"],
  [6, { config: "unknown" }, "Config / vendor breach"],
];
it.each(failures)(
  "enforces control at index %i for %j",
  (slot, change, event) => {
    const r = new Runtime(),
      n = r.graph.nodes[0]!;
    Object.assign(n, change);
    expect(r.step()).toMatchObject({ status: "Blocked", event });
    expect(r.incidents[0]?.due).toBe(1441);
    n.slots[slot] = false;
    expect(r.step().status).toBe("Warning");
  },
);
it.each(artifacts.slice(0, 9))("controls %s independently", (artifact) => {
  const r = new Runtime();
  r.apply({ op: "toggle", node: 0, slot: artifacts.indexOf(artifact) });
  const h = r.step();
  expect(h.outbound.payload_ref[artifact]).toBeUndefined();
  expect(h.verified).toHaveLength(8);
});
it("publishes a disclosure and handles a grievance", () => {
  const r = new Runtime();
  r.graph.nodes[0]!.kind = "ombudsman_portal";
  const f = r.step().outbound;
  expect(JSON.parse(f.payload_ref.audit_report!).asOf).toBe(1);
  expect(r.ledger[0]!.due).toBe(86401);
  r.apply({ op: "step", count: 8 });
  expect(r.ledger[0]!.resolved).toBe(9);
});
it.each(faults)("injects %s", (kind) => {
  const r = new Runtime();
  r.apply({ op: "fault", node: 0, kind });
  r.step();
  r.step();
  expect(r.audit().pass).toBe(false);
  expect(r.events.some((h) => h.status !== "Verified")).toBe(true);
});
it("scores undetected drift separately", () => {
  const r = new Runtime();
  r.graph.nodes[0]!.slots[3] = false;
  r.apply({ op: "fault", node: 0, kind: "Semantic Drift" });
  expect(metrics([r.step()]).driftContainment).toBe(0);
});
it("requires both API wrappers", () => {
  for (const slot of [-1, 5, 6]) {
    const r = new Runtime();
    r.apply({ op: "wire", src: 0, dst: 1, kind: "unverified_api" });
    if (slot >= 0) r.graph.nodes[0]!.slots[slot] = false;
    r.step();
    expect(r.step().outbound.attestation_signature).toBe(
      slot < 0 ? "valid" : "unsigned",
    );
  }
});
