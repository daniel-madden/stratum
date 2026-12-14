import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { streams } from "./prng";
import { device, preset, zone } from "./presets";
import {
  artifacts,
  controls,
  faults,
  type Action,
  type AuditFrame,
  type Hop,
  type Link,
} from "./types";
import { metrics } from "./metrics";
const hash = (data: unknown) =>
  bytesToHex(sha256(utf8ToBytes(JSON.stringify(data))));
function manifest(value: string) {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
const stamp = (tick: number) => ({
  tick,
  iso: new Date(Date.UTC(2026, 0, 1, 0, tick)).toISOString(),
});
function digest(f: AuditFrame, parent: string, inbound: AuditFrame) {
  return hash([parent, inbound, { ...f, evidence_hash: "" }]);
}
interface Transit {
  link: Link;
  frame: AuditFrame;
  visited: number[];
}
export class Runtime {
  graph;
  rng;
  tick = 0;
  events: Hop[] = [];
  pending: Transit[] = [];
  buffer: Transit[] = [];
  cursor = 0;
  severed = false;
  ledger: { id: string; opened: number; due: number; resolved?: number }[] = [];
  incidents: { tick: number; due: number; node: number }[] = [];
  constructor(id = 0, seed = 42) {
    this.graph = preset(id);
    this.rng = streams(seed);
  }
  apply(a: Action) {
    const g = this.graph;
    if (a.op === "step") {
      for (let i = 0; i < a.count; i++) this.step();
      return;
    }
    if (a.op === "guard") {
      g.nodes.forEach((n) => {
        n.slots[4] = n.slots[5] = a.enabled;
      });
      this.severed = false;
      return;
    }
    if (a.op === "add") {
      if (g.nodes.length >= 100) throw Error("Node limit");
      g.nodes.push(
        device(
          g,
          a.kind,
          a.x,
          a.y,
          a.kind.split("_")[0] + "-" + (g.nodes.length + 1),
        ),
      );
      return;
    }
    if (a.op === "wire") {
      if (!g.nodes[a.src] || !g.nodes[a.dst] || a.src === a.dst)
        throw Error("Invalid ports");
      const old = g.links.find((l) => l.src === a.src && l.dst === a.dst);
      if (old) old.kind = a.kind;
      else g.links.push({ src: a.src, dst: a.dst, kind: a.kind });
      return;
    }
    const n = g.nodes[a.node]!;
    if (a.op === "toggle") {
      n.slots[a.slot] = !n.slots[a.slot];
      return;
    }
    const link =
      g.links.find((l) => l.src === a.node) ??
      g.links.find((l) => l.dst === a.node);
    switch (a.kind) {
      case faults[0]:
        n.rate = n.limit + 1 + Math.floor(this.rng.fault_injection() * 500);
        break;
      case faults[1]:
        n.vendor = false;
        break;
      case faults[2]:
        if (link) link.kind = "shadow_bypass";
        break;
      case faults[3]:
        n.drift = true;
        n.weights = "drift-" + this.rng.drift();
        break;
      case faults[4]:
        if (link) link.kind = "air_gapped";
    }
  }
  start(): Transit {
    const g = this.graph;
    const destinations = new Set(g.links.map((l) => l.dst));
    const roots = g.nodes.map((_, i) => i).filter((i) => !destinations.has(i));
    const src = roots[this.cursor++ % roots.length] ?? 0;
    const frame: AuditFrame = {
      schema_version: "1.0",
      frame_id:
        "frame-" +
        this.tick +
        "-" +
        Math.floor(this.rng.traffic() * 2 ** 32).toString(16),
      origin_control: "policy_authorization",
      timestamp: stamp(this.tick),
      custodian_id: g.nodes[src]!.name,
      evidence_hash: "",
      attestation_signature: "valid",
      context: {
        jurisdiction: zone(g, g.nodes[src]!).name,
        confidentiality_level: "restricted",
        verification_state: "pending",
      },
      payload_ref: {},
    };
    return {
      link: { src, dst: src, kind: "attested_fiber" },
      frame,
      visited: [],
    };
  }
  step() {
    const g = this.graph;
    if (this.tick >= 40 && this.buffer.length)
      this.pending.push(...this.buffer.splice(0));
    const { link, frame, visited } = this.pending.shift() ?? this.start();
    const { src, dst, kind } = link,
      n = g.nodes[dst]!,
      z = zone(g, n);
    const latency = kind === "orbital_rf" ? 5 : 1;
    this.tick += latency;
    const t = this.tick,
      inbound = structuredClone(frame),
      f = structuredClone(frame);
    const p = f.payload_ref,
      border = f.context.jurisdiction !== z.name;
    let status: Hop["status"] = "Verified",
      event =
        src === dst
          ? "Frame created"
          : kind === "orbital_rf" && frame.timestamp.tick <= 40
            ? "Queue reconciled"
            : "Custody transfer";
    const verified: Hop["verified"] = [];
    const shadow =
      kind === "shadow_bypass" ||
      g.links.some((l) => l.src === dst && l.kind === "shadow_bypass");
    const stripped =
      kind === "unverified_api" &&
      !(p.output_expires_at && p.configuration_hash);
    if (stripped) {
      delete p.consent_record;
      f.attestation_signature = "unsigned";
    }
    const consent =
      n.consent &&
      n.lineage &&
      !stripped &&
      (!border ||
        !!(
          n.slots[2] &&
          p.consent_record &&
          manifest(p.consent_record).jurisdiction === f.context.jurisdiction &&
          z.imports.includes(f.context.jurisdiction)
        ));
    const drift = n.drift || n.weights !== n.packageHash;
    const offline = g.id === 4 && dst === 0 && t <= 40;
    const flood = n.rate > n.limit;
    const block = (why: string) => {
      status = "Blocked";
      event = why;
    };
    const anomaly = !n.hardware || !n.power || !n.thermal;
    if (kind === "air_gapped" || (this.severed && src !== dst))
      block("Link severed");
    else if (border && !consent) block("Border violation");
    else if (g.id === 1 && flood && !(n.slots[4] && n.slots[5])) {
      this.severed = true;
      block("Federal disconnect");
    } else if (offline && (!n.slots[1] || !n.slots[4] || t > n.delegation))
      block("Autonomy denied");
    else if (
      kind === "orbital_rf" &&
      (!p.hardware_attestation ||
        !p.access_log ||
        (g.id === 4 &&
          frame.timestamp.tick <= 40 &&
          !(
            Number(manifest(p.access_log).delegatedUntil) >=
            frame.timestamp.tick
          )))
    )
      block("Delegation invalid");
    else {
      for (let i = 0; i < 9; i++) {
        if (!n.slots[i] || (shadow && (i === 4 || i === 5))) continue;
        let reason = "";
        let value = n.name + "@" + t;
        switch (i) {
          case 0:
            if (
              !n.authorization.active ||
              n.authorization.expires <= t ||
              n.authorization.jurisdiction !== z.name
            )
              reason = "Authorization invalid";
            break;
          case 1:
            if (anomaly) reason = "Hardware anomaly";
            else value = hash([n.kind, t, n.name]);
            break;
          case 2:
            if (!consent) reason = "Lineage rejected";
            else
              value = JSON.stringify({
                jurisdiction: z.name,
                provenance: hash([frame.evidence_hash, n.name, t]),
                consent: true,
              });
            break;
          case 3:
            if (!n.modelSigned || drift) reason = "Model quarantined";
            else value = hash(n.packageHash);
            break;
          case 4:
            if (n.override || !n.authenticated || !n.roleAuthorized)
              reason = "Instruction denied";
            else if (flood) reason = "Flood quarantined";
            else
              value = JSON.stringify({
                channel: n.name,
                issued: t,
                delegatedUntil: offline ? n.delegation : null,
              });
            break;
          case 5:
            if (
              f.attestation_signature !== "valid" ||
              (p.output_expires_at !== undefined &&
                !(Number(p.output_expires_at) > t)) ||
              n.ttl <= 0
            )
              reason = "Output validation failed";
            else value = String(t + n.ttl);
            break;
          case 6:
            if (!n.vendor || n.config !== "v1") {
              reason = "Config / vendor breach";
              f.attestation_signature = "tampered";
            } else value = hash(n.config);
            break;
          case 7:
            value = JSON.stringify({
              asOf: t,
              since: Math.max(0, t - 129600),
              verified_controls: verified,
              metrics: metrics(this.events.filter((h) => h.tick > t - 129600)),
            });
            break;
          case 8:
            if (n.kind === "ombudsman_portal") {
              const prior = this.ledger.find(
                (e) => !e.resolved && e.opened < t,
              );
              if (prior && !n.override && n.authenticated) prior.resolved = t;
              const entry = { id: f.frame_id, opened: t, due: t + 86400 };
              this.ledger.push(entry);
              value = JSON.stringify(entry);
            }
            break;
        }
        if (reason) {
          block(reason);
          break;
        }
        verified.push(controls[i]!.id);
        p[artifacts[i]!] = value;
      }
    }
    const blocked = () => status === "Blocked";
    if (!blocked()) {
      if (verified.length < 9 || f.attestation_signature !== "valid") {
        status = "Warning";
        event = shadow ? "Shadow bypass" : "Coverage gap";
      } else if (offline) {
        status = "Queued";
        event = "Offline attestation";
      }
    }
    if (status !== "Verified" && status !== "Queued" && n.slots[6]) {
      const incident = { tick: t, due: t + 1440, node: dst };
      this.incidents.push(incident);
      p.incident_report = JSON.stringify(incident);
    }
    f.context.verification_state = blocked()
      ? "rejected"
      : status === "Warning"
        ? "pending"
        : "verified";
    if (!blocked()) {
      f.context.jurisdiction = z.name;
      f.custodian_id = n.name;
    }
    f.timestamp = stamp(t);
    const parent = this.events.at(-1)?.outbound.evidence_hash ?? "genesis";
    f.evidence_hash = digest(f, parent, inbound);
    const h: Hop = {
      tick: t,
      src,
      dst,
      event,
      border,
      verified,
      status,
      inbound,
      outbound: f,
      drift,
      resolved: event === "Model quarantined",
      consent,
      latency,
      parent,
    };
    this.events.push(h);
    if (this.events.length > 500) this.events.shift();
    if (!blocked()) {
      const path = [...visited, dst];
      for (const l of g.links)
        if (
          l.src === dst &&
          !path.includes(l.dst) &&
          this.pending.length < 500
        ) {
          (offline ? this.buffer : this.pending).push({
            link: l,
            frame: f,
            visited: path,
          });
        }
    }
    return h;
  }
  audit() {
    const failures = new Set<string>();
    if (!this.events.length) failures.add("No custody records");
    this.events.forEach((h, i) => {
      if (h.status !== "Verified" && h.status !== "Queued")
        failures.add(h.event);
      if (
        h.verified.length !== 9 ||
        h.outbound.attestation_signature !== "valid"
      )
        failures.add("Incomplete attestation");
      if (
        h.outbound.evidence_hash !== digest(h.outbound, h.parent, h.inbound) ||
        (i && h.parent !== this.events[i - 1]!.outbound.evidence_hash)
      )
        failures.add("Evidence mismatch");
    });
    if (this.ledger.some((e) => (e.resolved ?? this.tick) > e.due))
      failures.add("Feedback overdue");
    if (this.graph.links.some((l) => l.kind === "shadow_bypass"))
      failures.add("Access control and output validation bypass");
    for (const n of this.graph.nodes)
      if (n.slots.some((v) => !v)) failures.add(n.name + " coverage gap");
    const sample =
      this.events[Math.floor(this.rng.audit_probe() * this.events.length)];
    // Challenge a copy of the sampled port without altering live traffic.
    if (sample) {
      const probe = new Runtime(this.graph.id);
      probe.graph = structuredClone(this.graph);
      probe.tick = this.tick;
      const frame = structuredClone(sample.inbound);
      frame.attestation_signature = "tampered";
      probe.pending.push({
        link: { src: sample.src, dst: sample.dst, kind: "attested_fiber" },
        frame,
        visited: [],
      });
      if (probe.step().status !== "Blocked")
        failures.add("Tampered probe admitted");
    }
    return {
      pass: !failures.size,
      failures: [...failures],
      sample: sample?.outbound.frame_id,
    };
  }
  snapshot() {
    return {
      graph: this.graph,
      tick: this.tick,
      events: this.events.slice(-100),
      stats: metrics(this.events),
      queued: this.buffer.length + this.pending.length,
      severed: this.severed,
      ledger: this.ledger,
      incidents: this.incidents,
    };
  }
}
