# stratum

v0.1.0

A browser-based governance topology and spatial simulation studio for testing AI infrastructure across scales—from a local workstation to hyperscale data centers, sovereign jurisdictions, and orbital relays.

![Connected community map showing a laptop and home Wi-Fi connected to a clinic, data vault, data center, cloud service, and public registry](docs/connected-community.png)

*Connected community. Follow the two routes from a home laptop to the public registry.*

## Reading the map

Moving dots show the direction of data flow. Green checks indicate verified devices, amber badges flag warnings, and red badges indicate blocked traffic. Select a device to inspect its controls, or open **Activity** for the event history and packet details.

Choose a playback speed from 0.5× to 4×. When your system requests reduced motion, Stratum hides the moving dots and keeps the simulation running.

## Run locally

Use Node.js 22.12+ or 24 with npm. Run these commands at the repository root.

```sh
npm ci
npm run dev
```

Open the local address Vite prints in a browser. The app runs entirely in the browser. It uses a dedicated module worker and replays commands locally if the worker fails. No account, API key, backend, map server, or AI service is required. The production build in `dist/` runs on a static HTTP server at the host root. Its HTML includes a Content Security Policy. Vite's development server uses its own live reload connection.

## Try a capture

1. **Connected community** starts with seven devices. The playback controls below the map reset, pause, resume, or advance one hop. At normal speed a hop takes 1.4 seconds.
2. Select a device to inspect connections and toggle its nine controls. Use the plus icon to add a device, then click the map. Use the link icon to choose a connection type and select the source and destination. Connecting the same pair again replaces the channel. Escape cancels placement.
3. Select a device and use the lightning icon to simulate a fault. Channel faults use the first outbound connection, falling back to the first inbound connection. Reset clears edits and faults.
4. Open **Activity** to see metrics and inspect packets. **Run audit** pauses playback, verifies the hash chain and coverage, and tests a sampled port with a forged signature in a separate simulation.
5. Open **Map layers** to adjust overlays or change scale. Select a cluster to inspect its devices. Zoom follows the selected device. Fit restores the full extent.
6. The three-dot menu contains replay storage and export options. Save stores one replay in browser storage. Load regenerates the results. JSON includes the topology and recent frames. CSV includes the current event list.

## Presets

| Scenario | Experiment |
| --- | --- |
| Connected community | Two branches converge at a public registry. Inspect grade A and run a passing probe. |
| Benefits portal outage | Compare four quarantined states and thirteen healthy routes with the unguarded federal disconnect. Use the map's restart control to switch protections. |
| Cross-border data transfer | Advance from the clinic to the cloud. The destination checks both the consent manifest and its import mapping. |
| Skipped security checks | A direct path skips access control and output validation. Run the probe to see the coverage failure. |
| Satellite blackout | Queue forty decisions under temporary authority. Watch RF delivery and the pending count after reconnection. |

## Scenario screenshots

![Seventeen state portals connected to a federal portal, with red badges on states 1, 6, 11, and 16](docs/benefits-portal.png)

*Benefits portal outage. Traffic controls isolate four affected states while the other thirteen keep sending data to the federal portal.*

![Satellite and ground station with the relay’s nine control switches and connection details open](docs/satellite-controls.png)

*Satellite blackout. With 39 minutes of the outage remaining, the relay records an offline attestation and queues the result for delivery.*

![Activity panel showing a coverage warning at the clinic followed by a blocked transfer to the cloud](docs/border-check.png)

*Cross-border data transfer. The clinic sends a packet without a consent record. The cloud service blocks it at the jurisdiction boundary.*

![Failed audit listing incomplete attestation, bypassed controls, and an admitted tampered probe](docs/audit-results.png)

*Skipped security checks. The audit identifies a route that bypasses access control and output validation. A simulated tampered packet gets through.*

## Governance controls and exports

Each node independently checks policy authorization, hardware attestation, data governance, model integrity, access control, output validation, configuration integrity, audit reporting, and complaint handling. The event list marks successful checks. Open a frame to see the control names and supporting evidence.

JSON events identify successful checks by name in `verified`. CSV uses the same identifiers in `verified_controls`. Existing browser replays retain their control settings and action order. Replaying generates the updated field names and new evidence hashes. Consumers of earlier JSON or CSV exports need to update their field mappings.

## Simulation conventions

The model uses synthetic polygons, devices, rules, and fault signals. Coordinates are normalized to a 100 × 100 plane. The first containing polygon defines jurisdiction. Neither boundary data nor conformance labels establish real-world compliance.

One tick represents a simulated minute starting at 2026-01-01 UTC. Ordinary processing takes one tick and RF takes five, including the modeled delivery delay. A source event creates an audit frame. The FIFO scheduler fans out copies along directed links and avoids repeated nodes within a path. It rotates through source nodes between decisions. The default seed is 42. Hardware and model checks use simulated state. Evidence uses SHA-256 over the previous log digest, inbound frame and outbound fields. Signature states and delegated authority are simulated without private keys.

Configuration monitoring emits incident reports immediately with a 24-hour deadline. Audit reporting summarizes retained telemetry within 90 days. An ombudsman visit opens a grievance with a 60-day deadline and the next authenticated visit resolves a prior one. The retrospective audit checks overdue entries.

Metrics use up to 500 recent events. Provenance completeness counts attestations covering all nine controls with valid signatures. Consent validity counts valid consent and transfer checks. Drift containment counts quarantined model drift among drift events. The success rate counts verified or safely queued events. Empty denominators score 100%. The lowest percentage sets the grade. A requires 100, B starts at 90, C starts at 50, and N covers lower scores. Maturity levels 1–4 start at 50, 70, 90, and 100 respectively. Level 5 requires a perfect retained window of at least 100 events. Lower scores start at level 0.

The Activity panel and exports contain the latest 100 events. The model supports 100 devices and caps ordinary pending work at 500 hops. Local replay validation limits recordings to 5,000 actions and 50,000 hop advances. Full captures can be regenerated by replaying the actions through `Runtime` in `src/engine/runtime.ts`.

## Verify

```sh
npm run typecheck
npm test
npm run build
npm run smoke
```

The optional smoke test runs the built app in headless Chromium with workers enabled and disabled. Set `CHROMIUM_PATH` if the executable is outside `/usr/bin/chromium`. To inspect the build manually, run `npm run preview`.

Licensed under [Apache 2.0](LICENSE).
