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
  "Boundaries",
  "Devices",
  "Control Coverage",
  "Data flow",
  "Risk heatmap",
];
const labels = [
  "Laptop",
  "Home Wi-Fi",
  "Clinic",
  "Data Vault",
  "Data center",
  "Cloud service",
  "Ground station",
  "Satellite",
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
        ><img src="/icon.svg" alt="" width="33" height="33" />Stratum</strong
      >
      <hr />
      <div class="scenario">
        <select id="scenario" aria-label="Scenario">
          ${names.map((name, i) => html`<option value="${i}">${name}</option>`)}</select
        >${icon("ChevronDown")}
      </div>
      <div class="push"></div>
      <div id="live"></div>
      ${btn("activity", "Activity", "Activity")}${btn("probe", "ShieldCheck", "Run audit")}${btn("more", "Ellipsis", "", "File options")}
    </header>
    <main id="viewport">
      <div id="world"></div>
      <div id="hint"></div>
      <div id="special"></div>
      <nav class="float" aria-label="Map tools">
        ${btn("pointer", "MousePointer2", "", "Select")}
        ${btn("add", "Plus", "", "Add a device")}
        ${btn("links", "Link2", "", "Connect devices")}
        ${btn("faults", "Zap", "", "Simulate a fault")}
        <hr />
        ${btn("layers", "Layers", "", "Map layers")}
      </nav>
      <div id="legend"><i></i>Verified<i></i>Warning<i></i>Blocked</div>
      <div class="playback float">
        ${btn("reset", "RotateCcw", "", "Reset scenario")}${btn("pause", "Pause", "", "Pause simulation")}${btn("forward", "StepForward", "", "Advance one step")}
        <hr />
        <select id="speed" aria-label="Playback speed">
          <option value="0.5">0.5×</option>
          <option selected value="1">1×</option>
          <option value="2">2×</option>
          <option value="4">4×</option>
        </select>
      </div>
      <div class="zoom float">
        ${btn("minus", "Minus", "", "Zoom out")}<span id="percent"></span
        >${btn("plus", "Plus", "", "Zoom in")}
        <hr />
        ${btn("fit", "Maximize", "", "Fit map")}
      </div>
      <aside id="palette" class="float panel" hidden>
        <h3>Edit network ${btn("dismissTools", "X", "", "Close")}</h3>
        <div class="tabs">
          ${["Devices", "Connections", "Faults"].map((t, i) => html`<button data-tab="${i}">${t}</button>`)}
        </div>
        <section id="tools"></section>
      </aside>
      <aside id="settings" class="panel float" hidden>
        <h3>Map layers ${btn("dismissSettings", "X", "", "Close")}</h3>
        ${overlays.map((o, i) => html`<label><input type="checkbox" data-layer="${i}" ${opacity[i] ? "checked" : ""} />${o}<input type="range" aria-label="${o} opacity" data-alpha="${i}" value="${opacity[i] || 75}" /></label>`)}
        <h4>Map scale</h4>
        <div id="scale"></div>
      </aside>
      <aside id="details" class="panel float" hidden>
        <h3>Device details ${btn("dismissDetails", "X", "", "Close")}</h3>
        <div id="rack"></div>
      </aside>
      <aside id="files" class="panel float" hidden>
        ${btn("save", "Save", "Save replay")}${btn("load", "FolderOpen", "Load replay")}${btn("export", "Download", "Export")}
      </aside>
      <footer class="panel float" hidden>
        <h3>
          Activity <span id="count"></span
          ><span id="clock"></span>${btn("dismissActivity", "X", "", "Close")}
        </h3>
        <div id="metrics"></div>
        ${btn("pdu", "FileJson", "Inspect latest packet")}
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
      </footer>
    </main>`,
);
let panel = "";
function show(id = "") {
  panel = panel === id ? "" : id;
  document
    .querySelectorAll<HTMLElement>(".panel")
    .forEach((el) => (el.hidden = !el.matches(panel || ".none")));
  if (panel !== "#palette" && tool < 0) {
    tab = 0;
    $("#hint").textContent = "";
  }
  $("#pointer").classList.toggle("active", !panel && tool < 0);
  $("#layers").classList.toggle("active", panel === "#settings");
  $("#activity").classList.toggle("active", panel === "footer");
}
function cancel() {
  tool = source = -1;
  tab = 0;
  show();
  tools();
  map();
}
function tools() {
  document
    .querySelectorAll("[data-tab]")
    .forEach((b, i) => b.classList.toggle("active", tab === i));
  $("#pointer").classList.toggle("active", !panel && tool < 0);
  ["add", "links", "faults"].forEach((name, index) =>
    $("#" + name).classList.toggle(
      "active",
      (panel === "#palette" || tool >= 0) && tab === index,
    ),
  );
  $("#tools").className = tab ? "list" : "";
  $("#tools").innerHTML = String(
    html`${[labels, channels, faults][tab]!.map((t, i) => html`<button class="${tool === i ? "active" : ""}" draggable="${tab === 0}" data-tool="${i}" title="${tab === 0 ? devices[i] : t}">${icon(tab === 0 ? hardware[i]! : tab === 1 ? "Cable" : "Zap", 18)}${t.replaceAll("_", " ")}</button>`)}`,
  );
  $("#hint").textContent =
    tab === 2 && panel === "#palette"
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
  const world = $("#world");
  const elapsed =
    world.querySelector<SVGSVGElement>(".lines")?.getCurrentTime() ?? 0;
  world.innerHTML = String(
    draw(
      state,
      panel === "#details" ? selected : -1,
      scale,
      source,
      world.clientWidth,
      world.clientHeight,
      Number(($("#speed") as HTMLSelectElement).value),
    ),
  );
  world.querySelector<SVGSVGElement>(".lines")?.setCurrentTime(elapsed);
  $("#percent").textContent = Math.round(zoom * 100) + "%";
  motion();
  $("#world").style.transform = "scale(" + zoom + ")";
  $("#world").style.transformOrigin = focus[0] + "% " + focus[1] + "%";
  $("#scale").innerHTML = String(
    html`${scales.map((s, i) => html`<button data-scale="${i}" class="${scale === i ? "active" : ""}">${s}</button>`)}`,
  );
}
const tick = (t: number) => String(t).padStart(6, "0");
function rack() {
  const g = state.graph,
    n = g.nodes[selected]!,
    links = g.links.filter((l) => l.src === selected || l.dst === selected),
    last = state.events.findLast((h) => h.dst === selected);
  $("#rack").innerHTML = String(
    html` <div class="identity">
        <div>${icon(hardware[devices.indexOf(n.kind)]!, 24)}</div>
        <section>
          <strong>${n.name}</strong
          ><small>${n.kind.replaceAll("_", " ")}</small>
        </section>
      </div>
      <div class="jur">${icon("LocateFixed", 14)}${zone(g, n).name}</div>
      <h4>
        Governance Controls <em>${n.slots.filter(Boolean).length} / 9</em>
      </h4>
      <div class="slots">
        ${controls.map(({ label: l }, i) => html`<button role="switch" aria-checked="${n.slots[i]}" data-slot="${i}" title="${l} · ${artifacts[i]}">${l}<span></span></button>`)}
      </div>
      <h4>${icon("Activity")} Connections</h4>
      <section class="ports">
        <div>Last event <em>${last?.event ?? "Idle"}</em></div>
        ${links.map((l) => html`<div>${l.src === selected ? "OUT" : "IN"} · ${g.nodes[l.src === selected ? l.dst : l.src]!.name}<em>${state.severed ? "offline" : l.kind.replaceAll("_", " ")}</em></div>`)}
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
  $("#live").innerHTML = String(html`<i></i>${running ? "Live" : "Paused"}`);
  $("#live").classList.toggle("off", !running);
  const label = running ? "Pause simulation" : "Resume simulation";
  $("#pause").title = label;
  $("#pause").setAttribute("aria-label", label);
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
    "Packet details · " + tick(h.tick),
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
      "Audit results",
      html`<h2 class="${s.audit.pass ? "good" : "warn"}">
          ${s.audit.pass ? "PASS" : "FAIL"}
        </h2>
        <p>Sample packet · ${s.audit.sample}</p>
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
  if (guard === undefined) show();
  tab = 0;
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
    if (
      !dialog.open &&
      (e.target === $("#viewport") || $("#world").contains(e.target as Node))
    ) {
      if (tool >= 0) place(e);
      else cancel();
    }
    return;
  }
  const d = b.dataset;
  if (b.id.startsWith("dismiss") || b.id === "pointer") {
    cancel();
    return;
  }
  const category = ["add", "links", "faults"].indexOf(b.id);
  if (category >= 0) {
    if (panel === "#palette" && category === tab) {
      cancel();
      return;
    }
    tool = source = -1;
    if (panel !== "#palette") show("#palette");
    tab = category;
    tools();
    map();
    return;
  }
  if (["layers", "more", "activity"].includes(b.id)) {
    tool = source = -1;
    show(
      b.id === "layers" ? "#settings" : b.id === "more" ? "#files" : "footer",
    );
    tools();
    map();
    return;
  }
  if (panel === "#files") show();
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
    show();
    tools();
  }
  if (d.scale) {
    show();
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
    } else if (panel !== "#details") show("#details");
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

    case "pause":
      running = !running;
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
  if (el.id === "speed") {
    schedule();
    map();
  }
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
  if (el && tab === 0) {
    tool = Number(el.dataset.tool);
    e.dataTransfer?.setData("text/plain", String(tool));
  }
};
$("#viewport").ondragover = (e) => e.preventDefault();
$("#viewport").ondrop = (e) => {
  e.preventDefault();
  if (tool >= 0 && !tab) {
    show();
    place(e);
  }
};
document.onkeydown = (e) => {
  if (e.key === "Escape" && !dialog.open) cancel();
  if (e.key === "Enter" && (e.target as HTMLElement).dataset.hop)
    (e.target as HTMLElement).click();
};
let timer: number;
function schedule() {
  window.clearInterval(timer);
  timer = window.setInterval(
    () => {
      if (running && state) act({ op: "step", count: 1 });
    },
    1400 / Number(($("#speed") as HTMLSelectElement).value),
  );
}
load(0);
schedule();
new ResizeObserver(() => {
  if (state) map();
}).observe($("#world"));
