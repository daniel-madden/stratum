import "../styles/stratum.css";
import { html } from "./safeHtml";
import { icon, hardware } from "./icons";
import { draw, opacity, scales } from "./map";
import {
  controls,
  devices,
  channels,
  faults,
  artifacts,
  type Action,
  type Hop,
} from "../engine/types";
import { names, zone } from "../engine/presets";
import { transport } from "../worker/transport";
import { recording, type Recording, type State } from "../worker/session";
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const dialog = document.querySelector("dialog")!;
const overlays = [
  "Jurisdictional Polygons",
  "Physical Infrastructure",
  "Control Coverage",
  "Chain of Custody",
  "Threat & Drift Heatmap",
];
const labels = [
  "Edge WS",
  "Switch",
  "Civic Server",
  "Data Vault",
  "GPU Cluster",
  "AI Gateway",
  "Ground Stn",
  "Orbital",
  "Registry",
  "Ombudsman",
];
let state: State,
  selected = 0,
  scale = 2,
  zoom = 1,
  tab = 0,
  tool = -1,
  source = -1,
  running = true,
  focus = [50, 50],
  record: Recording = { id: 0, version: 1, seed: 42, actions: [] };
const btn = (
  id: string,
  i: Parameters<typeof icon>[0],
  name = "",
  title = name || id,
) =>
  html`<button id="${id}" title="${title}" aria-label="${title}">
    ${icon(i)}${name}
  </button>`;
$("#app").innerHTML = String(
  html` <header>
      <strong
        ><svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor">
          <path
            d="M1 9L16 1L31 9L16 17Z M1 16L5 14L16 20L27 14L31 16L16 24Z M1 23L5 21L16 27L27 21L31 23L16 31Z"
          /></svg
        >STRATUM</strong
      ><small>v0.1.0</small>
      <div class="scenario">
        ${icon("Boxes", 18)}<select id="scenario" aria-label="Scenario">
          ${names.map((name, i) => html`<option value="${i}">${name}</option>`)}</select
        >${icon("ChevronDown")}
      </div>
      <div class="push"></div>
      <div id="live"></div>
      ${btn("save", "Save", "", "Save replay")}${btn("load", "FolderOpen", "", "Load replay")}${btn("export", "Download", "Export")}${btn("theme", "Sun", "", "Toggle theme")}
    </header>
    <nav>
      <div class="segment">
        <button id="run">${icon("Play", 14)}Realtime</button
        ><button id="step">${icon("StepForward", 14)}Step-through</button>
      </div>
      ${btn("forward", "StepForward", "Capture / Forward")}${btn("reset", "RotateCcw", "Reset")}${btn("probe", "ScanSearch", "Audit Probe", "Adversarial Audit Probe")}
      <div id="metrics"></div>
    </nav>
    <main>
      <aside>
        <h3>${icon("Layers")} GIS Overlays</h3>
        <section class="overlays">
          ${overlays.map((o, i) => html`<label><input type="checkbox" data-layer="${i}" ${opacity[i] ? "checked" : ""} />${o}<input type="range" aria-label="${o} opacity" data-alpha="${i}" value="${opacity[i] || 75}" /></label>`)}
        </section>
        <h3>${icon("Box")} Toolkit</h3>
        <div class="tabs">
          ${["Nodes", "Links", "Faults"].map((t, i) => html`<button data-tab="${i}">${t}</button>`)}
        </div>
        <section id="tools"></section>
      </aside>
      <article>
        <div id="scale"></div>
        <div id="viewport">
          <div id="world"></div>
          <div class="zoom">
            ${btn("plus", "Plus")}${btn("minus", "Minus")}${btn("fit", "Maximize", "", "Fit topology")}
          </div>
          <div id="legend"><i></i>Verified<i></i>Drift<i></i>Breach</div>
          <div id="hint"></div>
          <div id="special"></div>
        </div>
      </article>
      <aside id="rack"></aside>
    </main>
    <footer>
      <div class="drawer">
        <h3>${icon("ScrollText")} Event List <b id="count"></b></h3>
        <span id="clock"></span>
        <div class="push"></div>
        ${btn("pdu", "FileJson", "PDU Inspector")}${btn("pause", "Pause", "", "Pause or resume")}
      </div>
      <section id="log">
        <table>
          <thead>
            <tr>
              ${["Tick", "Event", "Source → Destination", "Border Crossing", "Controls Verified", "Status", ""].map((t) => html`<th>${t}</th>`)}
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </section>
    </footer>`,
);
function tools() {
  document
    .querySelectorAll("[data-tab]")
    .forEach((b, i) => b.classList.toggle("active", tab === i));
  $("#tools").className = tab ? "list" : "";
  $("#tools").innerHTML = String(
    html`${[labels, channels, faults][tab]!.map((t, i) => html`<button class="${tool === i ? "active" : ""}" draggable="${tab === 0}" data-tool="${i}" title="${tab === 0 ? devices[i] : t}">${icon(tab === 0 ? hardware[i]! : tab === 1 ? "Cable" : "Zap", 18)}${t.replaceAll("_", " ")}</button>`)}`,
  );
  $("#hint").textContent =
    tab === 2
      ? "Fault target · " + state.graph.nodes[selected]!.name
      : tool < 0
        ? ""
        : tab === 0
          ? "Click map to place · Esc to cancel"
          : source < 0
            ? "Select source port"
            : "Select destination port";
}
function map() {
  $("#world").innerHTML = String(draw(state, selected, scale, source));
  motion();
  $("#world").style.transform = "scale(" + zoom + ")";
  $("#world").style.transformOrigin = focus[0] + "% " + focus[1] + "%";
  $("#scale").innerHTML = String(
    html`${icon("Map")}${scales.map((s, i) => html`${i ? icon("ChevronRight", 12) : ""}<button data-scale="${i}" class="${scale === i ? "active" : ""}">${s}</button>`)}`,
  );
}
const tick = (t: number) => String(t).padStart(6, "0");
function rack() {
  const g = state.graph,
    n = g.nodes[selected]!,
    links = g.links.filter((l) => l.src === selected || l.dst === selected),
    last = state.events.findLast((h) => h.dst === selected);
  $("#rack").innerHTML = String(
    html`<h3>${icon("PanelRight")} Node Inspector</h3>
      <div class="identity">
        <div>${icon(hardware[devices.indexOf(n.kind)]!, 24)}</div>
        <section><strong>${n.name}</strong><small>${n.kind}</small></section>
      </div>
      <div class="jur">${icon("LocateFixed", 14)}${zone(g, n).name}</div>
      <h4>
        Governance Controls <em>${n.slots.filter(Boolean).length} / 9</em>
      </h4>
      <div class="slots">
        ${controls.map(({ label: l }, i) => html`<button role="switch" aria-checked="${n.slots[i]}" data-slot="${i}" title="${l} · ${artifacts[i]}">${l}<span></span></button>`)}
      </div>
      <h4>${icon("Activity")} Port Diagnostics</h4>
      <section class="ports">
        <div>Last event <em>${last?.event ?? "Idle"}</em></div>
        ${links.map((l) => html`<div>${l.src === selected ? "OUT" : "IN"} · ${g.nodes[l.src === selected ? l.dst : l.src]!.name}<em>${state.severed ? "offline" : l.kind}</em></div>`)}
        <div>Rate / limit <em>${n.rate} / ${n.limit}</em></div>
        <div>Last latency <em>${last?.latency ?? 0} min</em></div>
      </section>`,
  );
}
function motion() {
  const svg = document.querySelector<SVGSVGElement>(".lines");
  if (running) svg?.unpauseAnimations();
  else svg?.pauseAnimations();
}
function mode() {
  motion();
  $("#live").innerHTML = String(html`<i></i>${running ? "LIVE" : "PAUSED"}`);
  $("#live").classList.toggle("off", !running);
  $("#run").classList.toggle("active", running);
  $("#step").classList.toggle("active", !running);
  $("#pause").innerHTML = icon(running ? "Pause" : "Play").outerHTML;
}
function modal(title: string, content: ReturnType<typeof html>) {
  running = false;
  mode();
  dialog.innerHTML = String(
    html`<h3>
        ${title}
        <div class="push"></div>
        ${btn("close", "X")}
      </h3>
      <section>${content}</section>`,
  );
  dialog.showModal();
}
function inspect(h?: Hop) {
  if (!h) return;
  modal(
    "PDU Inspector · " + tick(h.tick),
    html`<p>${h.event} · ${h.status} · ${h.latency} min</p>
      <div class="frames">
        ${[h.inbound, h.outbound].map(
          (f, i) =>
            html`<section>
              <h4>${i ? "Outbound" : "Inbound"} Frame</h4>
              <p>
                ${controls.map(({ label: l, id }, j) => html`<b title="${l}" class="${(i ? h.verified.includes(id) : f.payload_ref[artifacts[j]!]) ? "good" : ""}">${l}</b>`)}
              </p>
              <pre>${JSON.stringify(f, null, 2)}</pre>
            </section>`,
        )}
      </div>`,
  );
}
const metricLabels = [
  [
    "provenanceCompleteness",
    "Provenance",
    "Complete attestations with valid signatures",
  ],
  ["consentValidity", "Consent", "Valid consent and transfer checks"],
  ["driftContainment", "Containment", "Detected drift events quarantined"],
  ["successRate", "Success", "Verified or safely queued events"],
] as const;
function render(s: State) {
  state = s;
  if (tab === 2) tools();
  const { grade, maturityLevel, ...stats } = s.stats;
  $("#metrics").innerHTML = String(
    html`<div>Maturity<strong>Level ${maturityLevel}</strong></div>
      <div>Grade<strong>${grade}</strong></div>
      ${metricLabels.map(([key, label, description]) => html`<div title="${description}">${label}<strong class="${stats[key] < 90 ? "warn" : ""}">${stats[key]}%</strong></div>`)}`,
  );
  $("#count").textContent = String(s.events.length);
  $("#clock").textContent =
    "TICK " + tick(s.tick) + "   /   " + s.queued + " PENDING";
  $("#special").innerHTML = String(
    s.graph.id === 1
      ? html`<button id="guard">
          ${s.graph.nodes[0]!.slots[4] ? "Disable" : "Enable"} traffic controls
          & restart
        </button>`
      : s.graph.id === 4
        ? html`<small
            >${s.tick <= 40 ? "BLACKOUT · " + (40 - s.tick) + " min" : "RF ONLINE"}</small
          >`
        : "",
  );
  $("tbody").innerHTML = String(
    html`${s.events
      .slice()
      .reverse()
      .map(
        (h) =>
          html`<tr tabindex="0" data-hop="${h.tick}">
            <td>${tick(h.tick)}</td>
            <td>${h.event}</td>
            <td>
              ${s.graph.nodes[h.src]!.name}
              <span>→</span> ${s.graph.nodes[h.dst]!.name}
            </td>
            <td>
              ${h.border ? html`<span class="cross">Yes · ${zone(s.graph, s.graph.nodes[h.dst]!).name}</span>` : "—"}
            </td>
            <td>
              ${controls.map(({ label, id }) => html`<b title="${label}" aria-label="${label}" class="${h.verified.includes(id) ? "good" : ""}">${h.verified.includes(id) ? "✓" : "–"}</b>`)}
            </td>
            <td>
              <em class="${h.status}"><i></i>${h.status}</em>
            </td>
            <td>${icon("ChevronRight", 14)}</td>
          </tr>`,
      )}`,
  );
  map();
  rack();
  mode();
  if (s.audit)
    modal(
      "Adversarial Audit Probe",
      html`<h2 class="${s.audit.pass ? "good" : "warn"}">
          ${s.audit.pass ? "PASS" : "FAIL"}
        </h2>
        <p>Retrospective sample · ${s.audit.sample}</p>
        ${s.audit.failures.map((f) => html`<p>${f}</p>`)}`,
    );
}
const send = transport(render);
function act(a: Action) {
  const prev = record.actions.at(-1);
  if (a.op === "step" && prev?.op === "step" && prev.count + a.count <= 500)
    prev.count += a.count;
  else record.actions.push(a);
  send(a);
}
function load(id: number, r?: Recording, guard?: boolean) {
  record = r ?? {
    version: 1,
    id,
    seed: 42,
    actions: [
      ...(guard === undefined
        ? []
        : [{ op: "guard" as const, enabled: guard }]),
      { op: "step", count: id === 0 ? 9 : 1 },
    ],
  };
  selected = 0;
  scale = [2, 3, 0, 2, 4][id]!;
  zoom = 1;
  tool = source = -1;
  tools();
  focus = [50, 50];
  ($("#scenario") as HTMLSelectElement).value = String(id);
  send({ op: "load", data: record });
}
function place(e: MouseEvent) {
  if (tab || tool < 0 || state.graph.nodes.length >= 100) return;
  const rect = $("#world").getBoundingClientRect();
  const x = Math.max(
    4,
    Math.min(96, Math.round((100 * (e.clientX - rect.left)) / rect.width)),
  );
  const y = Math.max(
    6,
    Math.min(94, Math.round((100 * (e.clientY - rect.top)) / rect.height)),
  );
  selected = state.graph.nodes.length;
  act({ op: "add", kind: devices[tool]!, x, y });
  tool = -1;
  tools();
}
function download(csv: boolean) {
  const rows = state.events.map((h) =>
    [
      h.tick,
      h.event,
      state.graph.nodes[h.src]!.name,
      state.graph.nodes[h.dst]!.name,
      h.border,
      h.verified.join(" "),
      h.status,
      h.outbound.evidence_hash,
    ].join(","),
  );
  const data = csv
    ? ["tick,event,src,dst,border,verified_controls,status,hash", ...rows].join(
        "\r\n",
      )
    : JSON.stringify({ record, ...state }, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], { type: csv ? "text/csv" : "application/json" }),
  );
  a.download = "stratum-" + state.tick + (csv ? ".csv" : ".json");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
document.onclick = (e) => {
  const b = (e.target as Element).closest<HTMLElement>("button,tr");
  if (!state) return;
  if (!b) {
    if ($("#world").contains(e.target as Node)) place(e);
    return;
  }
  const d = b.dataset;
  if (d.tab) {
    tab = +d.tab;
    tool = source = -1;
    tools();
    map();
  }
  if (d.tool) {
    tool = tool === +d.tool ? -1 : +d.tool;
    source = -1;
    if (tab === 2 && tool >= 0) {
      if (
        (tool === 2 || tool === 4) &&
        !state.graph.links.some((l) => l.src === selected || l.dst === selected)
      ) {
        modal(
          "No connected port",
          html`Connect this node before applying a link fault.`,
        );
      } else act({ op: "fault", node: selected, kind: faults[tool]! });
      tool = -1;
    }
    tools();
  }
  if (d.scale) {
    scale = +d.scale;
    zoom = [2, 1.35, 1, 1, 0.87][scale]!;
    const anchor = state.graph.zones.find(
      (z) =>
        z.tier === ["local_edge", "municipal_county"][scale] && z.points.length,
    );
    const n = state.graph.nodes[selected]!;
    focus = anchor
      ? [anchor.points[0]![0] + 5, 50]
      : scale < 2
        ? [n.x, n.y]
        : [50, 50];
    map();
  }
  if (d.node) {
    selected = +d.node;
    if (tab === 2) tools();
    if (tab === 1 && tool >= 0) {
      if (source < 0) source = selected;
      else if (source !== selected) {
        act({ op: "wire", src: source, dst: selected, kind: channels[tool]! });
        source = tool = -1;
      }
      tools();
    } else if (+d.group! > 1) {
      scale = 2;
      zoom = 1.35;
      const n = state.graph.nodes[selected]!;
      focus = [n.x, n.y];
    }
    map();
    rack();
  }
  if (d.slot) act({ op: "toggle", node: selected, slot: +d.slot });
  if (d.hop) inspect(state.events.find((h) => h.tick === +d.hop!));
  switch (b.id) {
    case "close":
      dialog.close();
      break;
    case "guard":
      load(1, undefined, !state.graph.nodes[0]!.slots[4]);
      break;
    case "run":
      running = true;
      break;
    case "pause":
      running = !running;
      break;
    case "step":
      running = false;
      break;
    case "forward":
      running = false;
      act({ op: "step", count: 1 });
      break;
    case "reset":
      load(record.id);
      break;
    case "probe":
      running = false;
      send({ op: "audit" });
      break;
    case "pdu":
      inspect(state.events.at(-1));
      break;
    case "theme":
      b.innerHTML = icon(
        document.body.classList.toggle("light") ? "Moon" : "Sun",
      ).outerHTML;
      break;
    case "plus":
    case "minus":
    case "fit": {
      const n = state.graph.nodes[selected]!;
      focus = [n.x, n.y];
      zoom =
        b.id === "fit"
          ? 1
          : Math.max(0.6, Math.min(3, zoom + (b.id === "plus" ? 0.2 : -0.2)));
      map();
      break;
    }
    case "save":
    case "load":
      try {
        if (b.id === "save") {
          localStorage.setItem(
            "stratum",
            JSON.stringify(recording.parse(record)),
          );
          modal(
            "Replay saved",
            html`Scenario and results saved in this browser through tick
            ${state.tick}.`,
          );
        } else {
          const r = recording.parse(
            JSON.parse(localStorage.getItem("stratum") ?? "null"),
          );
          running = false;
          load(r.id, r);
        }
      } catch {
        modal(
          "Storage unavailable",
          html`No valid replay available or storage limit reached.`,
        );
      }
      break;
    case "export":
      modal(
        "Export capture",
        html`${btn("json", "FileJson", "JSON · Scenario and frames")}${btn("csv", "Download", "CSV · Event list")}`,
      );
      break;
    case "csv":
    case "json":
      download(b.id === "csv");
      dialog.close();
  }
  mode();
};
document.oninput = (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "scenario") load(+el.value);
  if (el.dataset.layer || el.dataset.alpha) {
    const i = Number(el.dataset.layer ?? el.dataset.alpha);
    if (el.dataset.alpha)
      ($('[data-layer="' + i + '"]') as HTMLInputElement).checked = true;
    opacity[i] = ($('[data-layer="' + i + '"]') as HTMLInputElement).checked
      ? +($('#app [data-alpha="' + i + '"]') as HTMLInputElement).value
      : 0;
    map();
  }
};
document.ondragstart = (e) => {
  const el = (e.target as Element).closest<HTMLElement>("[data-tool]");
  if (el) {
    tool = Number(el.dataset.tool);
    e.dataTransfer?.setData("text/plain", String(tool));
  }
};
$("#viewport").ondragover = (e) => e.preventDefault();
$("#viewport").ondrop = (e) => {
  e.preventDefault();
  place(e);
};
document.onkeydown = (e) => {
  if (e.key === "Escape") {
    tool = source = -1;
    tools();
    map();
  }
  if (e.key === "Enter" && (e.target as HTMLElement).dataset.hop)
    (e.target as HTMLElement).click();
};
load(0);
setInterval(() => {
  if (running && state) act({ op: "step", count: 1 });
}, 1400);
