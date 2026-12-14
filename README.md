# stratum

v0.1.0

A browser-based governance topology and spatial simulation studio for testing AI infrastructure across scales—from a local workstation to hyperscale data centers, sovereign jurisdictions, and orbital relays.

## Run locally

Use Node.js 22.12+ or 24 with npm. Run these commands at the repository root.

```sh
npm ci
npm run dev
```

Open the local address Vite prints in a desktop browser. The app runs entirely in the browser. It uses a dedicated module worker and replays commands locally if the worker fails. No account, API key, backend, map server, or AI service is required. The production build in `dist/` runs on a static HTTP server at the host root. Its HTML includes a Content Security Policy. Vite's development server uses its own live reload connection.

## Try a capture

1. Open the reference stack. It starts with a short capture and advances one hop every 1.4 seconds. Select **Step-through** to pause. **Capture / Forward** advances one hop. Reset restores the preset and its initial capture.
2. Select a device to inspect ports and toggle its nine controls. Use **Nodes** to drag a device or click a stencil and then the map. In **Links**, select a channel, source device, and destination device. Wiring the same ordered pair replaces its channel. Escape cancels placement.
3. With a device selected, open **Faults** and click a fault. Channel faults target its first outbound link, falling back to its first inbound link. Advance until traffic reaches the affected port. Reset clears edits and injected faults.
4. Click a row for inbound and outbound frame data. **Audit Probe** pauses playback, verifies the recorded hash chain and coverage, and tests a sampled port with a forged signature in a separate simulation. Resume with **Realtime**.
5. Use the scale bar to focus a local area or aggregate the topology. Click a cluster to inspect its devices. Zoom follows the selected node. The fit button restores the full extent.
6. Save stores one validated replay in browser storage. Load regenerates results from its preset, seed, and action history. JSON exports the recording, topology, recent frames, and diagnostics. CSV exports the current event list.

## Presets

| Scenario | Experiment |
| --- | --- |
| Governance controls baseline | Two branches converge at a public registry. Inspect grade A and run a passing probe. |
| Benefits cascade | Compare four quarantined states and thirteen healthy routes with the unguarded federal disconnect. Use the map's restart control to switch protections. |
| Sovereignty leak | Advance from the clinic to the cloud. The destination checks both the consent manifest and its import mapping. |
| Shadow deployment | A direct path skips access control and output validation. Run the probe to see the coverage failure. |
| Orbital blackout | Queue forty decisions under temporary authority. Watch RF delivery and the pending count after reconnection. |

## Governance controls and exports

Each node independently checks policy authorization, hardware attestation, data governance, model integrity, access control, output validation, configuration integrity, audit reporting, and complaint handling. The event list marks successful checks. Open a frame to see the control names and supporting evidence.

JSON events identify successful checks by name in `verified`. CSV uses the same identifiers in `verified_controls`. Existing browser replays retain their control settings and action order. Replaying generates the updated field names and new evidence hashes. Consumers of earlier JSON or CSV exports need to update their field mappings.

## Simulation conventions

The model uses synthetic polygons, devices, rules, and fault signals. Coordinates are normalized to a 100 × 100 plane. The first containing polygon defines jurisdiction. The street backdrop is illustrative. Neither boundary data nor conformance labels establish real-world compliance.

One tick represents a simulated minute starting at 2026-01-01 UTC. Ordinary processing takes one tick and RF takes five, including the modeled delivery delay. A source event creates an audit frame. The FIFO scheduler fans out copies along directed links and avoids repeated nodes within a path. It rotates through source nodes between decisions. The default seed is 42. Hardware and model checks use simulated state. Evidence uses SHA-256 over the previous log digest, inbound frame and outbound fields. Signature states and delegated authority are simulated without private keys.

Configuration monitoring emits incident reports immediately with a 24-hour deadline. Audit reporting summarizes retained telemetry within 90 days. An ombudsman visit opens a grievance with a 60-day deadline and the next authenticated visit resolves a prior one. The retrospective audit checks overdue entries.

Metrics use up to 500 recent events. Provenance completeness counts attestations covering all nine controls with valid signatures. Consent validity counts valid consent and transfer checks. Drift containment counts quarantined model drift among drift events. The success rate counts verified or safely queued events. Empty denominators score 100%. The lowest percentage sets the grade. A requires 100, B starts at 90, C starts at 50, and N covers lower scores. Maturity levels 1–4 start at 50, 70, 90, and 100 respectively. Level 5 requires a perfect retained window of at least 100 events. Lower scores start at level 0.

The drawer and exports contain the latest 100 events. The model supports 100 devices and caps ordinary pending work at 500 hops. Local replay validation limits recordings to 5,000 actions and 50,000 hop advances. Full captures can be regenerated by replaying the actions through `Runtime` in `src/engine/runtime.ts`.

## Verify

```sh
npm run typecheck
npm test
npm run build
npm run smoke
```

The optional smoke test runs the built app in headless Chromium with workers enabled and disabled. Set `CHROMIUM_PATH` if the executable is outside `/usr/bin/chromium`. To inspect the build manually, run `npm run preview`.

Licensed under [Apache 2.0](LICENSE).
