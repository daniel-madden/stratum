import { html } from "./safeHtml";
import { icon, hardware } from "./icons";
import { devices, tiers, type Scenario } from "../engine/types";
import type { State } from "../worker/session";
import { contains, zone } from "../engine/presets";
export const scales = [
  "Edge/Home",
  "Municipal/County",
  "Enterprise DC",
  "National/Sovereign",
  "Orbital",
];
export const opacity = [85, 100, 100, 100, 0];
const colors = ["#ba9bff", "#47d9aa", "#609eff", "#97aacc", "#bb8bea"];
const streetMap = html`<svg
  class="streets"
  viewBox="0 0 1000 650"
  preserveAspectRatio="none"
>
  <defs>
    <pattern id="blocks" width="138" height="112" patternUnits="userSpaceOnUse">
      <path
        d="M0 0H138V112H0Z M0 22H138 M0 50H138 M0 82H138 M23 0V50 M44 22V112 M76 0V112 M103 22V82 M120 82V112"
        fill="none"
        stroke="currentColor"
        stroke-width="1.3"
      />
      <path
        d="M4 5h14v11H4zM30 26h10v17H30zM80 56h19v21H80zM50 85h20v20H50zM107 27h27v17h-27z"
        fill="currentColor"
        opacity=".45"
      />
    </pattern>
    <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
      <path
        d="M50 0H0V50"
        stroke="var(--grid)"
        fill="none"
        stroke-width="1.6"
      />
      <path
        d="M0 4V0H4M46 0H50V4M0 46V50H4M46 50H50V46"
        fill="none"
        stroke="var(--muted)"
        opacity=".5"
      />
    </pattern>
  </defs>
  <g opacity=".62">
    <path
      fill="url(#blocks)"
      transform="rotate(-18 300 325)"
      d="M-300 -400H570V1050H-300Z"
    />
    <path
      fill="url(#blocks)"
      transform="rotate(26 700 325)"
      d="M490 -500H1500V1200H490Z"
    />
    <g fill="none" stroke="currentColor" stroke-width="5">
      <path
        d="M0 460Q250 330 370 355T780 400L1000 240M0 120L280 260L630 0M270 650L240 395L70 0M620 650Q780 480 780 250L990 0M0 620L1000 135"
      />
    </g>
  </g>
  <path
    id="river"
    d="M790 -50C720 135 506 133 550 290S455 433 396 507S400 599 285 700"
    stroke="var(--bank)"
    stroke-width="40"
    fill="none"
  />
  <use href="#river" style="stroke:var(--water);stroke-width:35" />
  <path
    d="M490 260L620 220M407 432L494 503M620 85L678 165M319 563L433 609"
    fill="none"
    stroke="currentColor"
    stroke-width="7"
  />
  <rect width="100%" height="100%" fill="url(#grid)" />
</svg>`;
export function draw(
  state: State,
  selected: number,
  scale: number,
  source: number,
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
  return html`${streetMap}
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
      viewBox="0 0 1000 650"
      preserveAspectRatio="none"
      style="opacity:${opacity[3]! / 100}"
    >
      ${g.links.map((l) => {
        const a = g.nodes[rep(l.src)]!,
          b = g.nodes[rep(l.dst)]!;
        if (a === b) return "";
        const x = a.x * 10,
          y = a.y * 6.5,
          X = b.x * 10,
          Y = b.y * 6.5;
        const path = crowd
          ? `M${x} ${y}L${X} ${Y}`
          : `M${x} ${y}H${(x + X) / 2}V${Y}H${X}`;
        const live = last?.src === l.src && last.dst === l.dst;
        const color =
          l.kind === "air_gapped" ||
          state.severed ||
          (live && last.status === "Blocked")
            ? "var(--red)"
            : l.kind === "attested_fiber"
              ? "var(--green)"
              : "var(--amber)";
        return html`<g stroke="${color}" fill="none"
          ><path d="${path}" stroke-width="8" opacity=".1" /><path
            d="${path}"
            stroke-width="2"
            stroke-dasharray="${l.kind === "attested_fiber" ? "none" : "7 6"}"
          />${l.kind !== "air_gapped" && !state.severed ? html`<rect x="-6" y="-4" width="12" height="8" rx="2" fill="${color}" class="packet" opacity="${live ? 1 : 0.8}"><animateMotion dur="${live ? 0.85 : 4}s" path="${path}" begin="${live ? "0s" : "-" + (((x + y) % 3) + 0.5) + "s"}" rotate="auto" repeatCount="indefinite" /></rect>` : ""}</g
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
          style="opacity:${opacity[1]! / 100}"
          title="${count > 1 ? "Inspect cluster" : n.name}"
        >
          ${icon(count > 1 ? "Boxes" : hardware[devices.indexOf(n.kind)]!, crowd ? 19 : 26)}<i
          ></i
          ><b style="opacity:${opacity[2]! / 100}"
            >${count > 1 ? count : n.slots.filter(Boolean).length + "/9"}</b
          ><span
            >${count > 1 ? (scale === 4 ? "Ground" : zone(g, n).name) + " · " + count : n.name}</span
          >
        </button>
      </div>`;
    })} `;
}
