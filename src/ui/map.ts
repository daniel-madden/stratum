import { html } from "./safeHtml";

import { tiers } from "../engine/types";
import type { State } from "../worker/session";
import { contains, zone } from "../engine/presets";
import { illustration } from "./illustrations";
export const scales = ["Home", "City", "Region", "Country", "Orbit"];
export const opacity = [0, 100, 0, 100, 0];
const colors = ["#64748b", "#059669", "#2563eb", "#64748b", "#7c3aed"];
export function draw(
  state: State,
  selected: number,
  scale: number,
  source: number,
  width: number,
  height: number,
  speed: number,
) {
  const g = state.graph,
    last = state.events.at(-1);
  const clusters = scale >= 3 && g.id !== 4 && (scale === 4 || g.id !== 1);
  const groups =
    scale === 4
      ? [g.nodes.flatMap((n, i) => (n.kind === "orbital_node" ? [] : [i]))]
      : g.zones.map((z) =>
          g.nodes.flatMap((n, i) =>
            contains(z.points, n.x, n.y) &&
            !g.zones
              .slice(0, g.zones.indexOf(z))
              .some((q) => contains(q.points, n.x, n.y))
              ? [i]
              : [],
          ),
        );
  const rep = (i: number) =>
    clusters ? (groups.find((a) => a.includes(i))?.[0] ?? i) : i;
  const crowd = g.nodes.length > 10 && !clusters;
  return html`
    <svg
      class="areas"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style="opacity:${opacity[0]! / 100}"
    >
      ${g.zones.map((z) => html`<polygon points="${z.points.join(" ")}" fill="${colors[tiers.indexOf(z.tier)]}" fill-opacity=".055" stroke="${colors[tiers.indexOf(z.tier)]}" stroke-width="${tiers.indexOf(z.tier) === scale ? 2.3 : 1.4}" stroke-dasharray="6 5" vector-effect="non-scaling-stroke" />`)}
    </svg>
    ${g.zones.map((z, i) => (z.points.length && i < 3 && g.id !== 1 ? html`<small class="zone" style="opacity:${opacity[0]! / 100};left:${z.points[0]![0] + 1}%;top:${z.points[0]![1] + 1}%;color:${colors[i]}">${z.name}</small>` : ""))}
    <svg
      class="lines"
      viewBox="0 0 ${width} ${height}"
      preserveAspectRatio="none"
      style="opacity:${opacity[3]! / 100}"
    >
      ${g.links.map((l, index) => {
        const a = g.nodes[rep(l.src)]!,
          b = g.nodes[rep(l.dst)]!;
        if (a === b) return "";
        const x = (a.x * width) / 100,
          y = (a.y * height) / 100,
          X = (b.x * width) / 100,
          Y = (b.y * height) / 100;
        const bend = x === X ? 50 : 0,
          rise = y === Y ? -Math.min(25, height * 0.036) : 0;
        const path = `M${x} ${y} C${x + (X - x) * 0.55 + bend} ${y + rise} ${X - (X - x) * 0.55 + bend} ${Y + rise} ${X} ${Y}`;
        const live = last?.src === l.src && last.dst === l.dst;
        const color =
          l.kind === "air_gapped" ||
          state.severed ||
          (live && last.status === "Blocked")
            ? "var(--red)"
            : l.kind === "attested_fiber"
              ? "var(--green)"
              : "var(--amber)";
        const stroke = color === "var(--green)" ? "var(--blue)" : color;
        return html`<g fill="none"
          ><path
            d="${path}"
            stroke="${stroke}"
            opacity="${crowd ? 0.35 : 0.65}"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-dasharray="${l.kind === "attested_fiber" ? "none" : "6 6"}"
          />
          ${l.kind !== "air_gapped" && !state.severed ? html`<g class="packet" fill="${stroke}"><circle r="10" opacity=".13" /><circle r="5" stroke="white" stroke-width="1.5" /><animateMotion dur="${4 / speed}s" path="${path}" begin="-${1 + index * 1.36}s" repeatCount="indefinite" /></g>` : ""}</g
        >`;
      })}
    </svg>
    ${g.nodes.map((n, i) => {
      if (rep(i) !== i) return "";
      const count = g.nodes.filter((_, j) => rep(j) === i).length;
      const h = state.events.findLast((h) => h.dst === i);
      const color =
        h?.status === "Blocked"
          ? "var(--red)"
          : n.slots.includes(false) || h?.status === "Warning"
            ? "var(--amber)"
            : "var(--green)";
      return html`<div
        class="location"
        style="left:${n.x}%;top:${n.y}%;--led:${color}"
      >
        <div
          class="heat"
          style="opacity:${(opacity[4]! / 100) * (color === "var(--green)" ? 0.1 : 1)}"
        ></div>
        <button
          data-node="${i}"
          data-group="${count}"
          class="node ${selected === i || source === i ? "selected" : ""} ${crowd ? "compact" : ""}"
          style="opacity:${opacity[1]! / 100};visibility:${opacity[1] ? "visible" : "hidden"}"
          title="${count > 1 ? "Inspect cluster" : n.name}"
        >
          ${illustration(n.name === "Clinic" ? "municipal_server" : n.kind, count > 1)}<i
            >${color === "var(--green)" ? "✓" : "!"}</i
          ><b style="opacity:${opacity[2]! / 100}"
            >${count > 1 ? count : n.slots.filter(Boolean).length + "/9"}</b
          ><span
            >${count > 1 ? (scale === 4 ? "Ground" : zone(g, n).name) + " · " + count : n.name}</span
          >
        </button>
      </div>`;
    })}
  `;
}
