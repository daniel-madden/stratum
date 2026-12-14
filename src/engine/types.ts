import { z } from "zod";
export const tiers = [
  "local_edge",
  "municipal_county",
  "enterprise_dc",
  "national_sovereign",
  "orbital_space",
] as const;
export const devices = [
  "edge_workstation",
  "network_switch",
  "municipal_server",
  "data_vault",
  "gpu_cluster",
  "inference_gateway",
  "ground_station",
  "orbital_node",
  "public_registry",
  "ombudsman_portal",
] as const;
export const channels = [
  "attested_fiber",
  "unverified_api",
  "shadow_bypass",
  "orbital_rf",
  "air_gapped",
] as const;
export const faults = [
  "AI Spoofing Flood",
  "Compromised Vendor Key",
  "Shadow Bypass",
  "Semantic Drift",
  "Sever Link",
] as const;
export const controls = [
  { id: "policy_authorization", label: "Policy Authorization" },
  { id: "hardware_attestation", label: "Hardware Attestation" },
  { id: "data_governance", label: "Data Governance" },
  { id: "model_integrity", label: "Model Integrity" },
  { id: "access_control", label: "Access Control" },
  { id: "output_validation", label: "Output Validation" },
  { id: "configuration_integrity", label: "Configuration Integrity" },
  { id: "audit_reporting", label: "Audit Reporting" },
  { id: "complaint_handling", label: "Complaint Handling" },
] as const;
export const artifacts = [
  "authorization_record",
  "hardware_attestation",
  "consent_record",
  "model_card",
  "access_log",
  "output_expires_at",
  "configuration_hash",
  "audit_report",
  "complaint_record",
  "incident_report",
] as const;
export type ControlId = (typeof controls)[number]["id"];
export interface AuditFrame {
  schema_version: "1.0";
  frame_id: string;
  origin_control: ControlId;
  timestamp: { tick: number; iso: string };
  custodian_id: string;
  evidence_hash: string;
  attestation_signature: "valid" | "unsigned" | "tampered";
  context: {
    jurisdiction: string;
    confidentiality_level: "restricted" | "public";
    verification_state: "verified" | "pending" | "rejected";
  };
  payload_ref: Partial<Record<(typeof artifacts)[number], string>>;
}
export type Point = [number, number];
export interface Polygon {
  name: string;
  tier: (typeof tiers)[number];
  points: Point[];
  imports: string[];
}
export const index = z.int().min(0).max(99);
export const action = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("step"), count: z.int().min(1).max(500) }),
  z.strictObject({ op: z.literal("toggle"), node: index, slot: index.max(8) }),
  z.strictObject({ op: z.literal("fault"), node: index, kind: z.enum(faults) }),
  z.strictObject({
    op: z.literal("add"),
    kind: z.enum(devices),
    x: index.min(4).max(96),
    y: index.min(6).max(94),
  }),
  z.strictObject({
    op: z.literal("wire"),
    src: index,
    dst: index,
    kind: z.enum(channels),
  }),
  z.strictObject({ op: z.literal("guard"), enabled: z.boolean() }),
]);
export type Action = z.infer<typeof action>;
export interface Device {
  name: string;
  kind: (typeof devices)[number];
  x: number;
  y: number;
  slots: boolean[];
  authorization: { jurisdiction: string; expires: number; active: boolean };
  hardware: boolean;
  power: boolean;
  thermal: boolean;
  consent: boolean;
  lineage: boolean;
  modelSigned: boolean;
  weights: string;
  packageHash: string;
  authenticated: boolean;
  roleAuthorized: boolean;
  rate: number;
  limit: number;
  override: boolean;
  ttl: number;
  config: string;
  vendor: boolean;
  drift: boolean;
  delegation: number;
}
export interface Link {
  src: number;
  dst: number;
  kind: (typeof channels)[number];
}
export interface Scenario {
  id: number;
  nodes: Device[];
  links: Link[];
  zones: Polygon[];
}
export interface Hop {
  tick: number;
  src: number;
  dst: number;
  event: string;
  border: boolean;
  verified: ControlId[];
  status: "Verified" | "Blocked" | "Warning" | "Queued";
  inbound: AuditFrame;
  outbound: AuditFrame;
  drift: boolean;
  resolved: boolean;
  consent: boolean;
  latency: number;
  parent: string;
}
