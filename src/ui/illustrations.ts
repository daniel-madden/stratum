import { html } from "./safeHtml";
import type { Device } from "../engine/types";

// The same 96-unit coordinate system keeps outlines and badge placement consistent.
const symbols = {
  edge_workstation: html`<rect
      x="14"
      y="19"
      width="68"
      height="47"
      rx="5"
      fill="#e3eafa"
    /><rect x="19" y="24" width="58" height="37" rx="2" fill="#badaff" />
    <path d="M22 58V27h44L35 58" fill="#dff0ff" stroke="none" />
    <path d="M14 66H82L92 76Q92 81 86 81H10Q4 81 4 76Z" fill="#c2d2ea" /><path
      d="M4 76H92M40 71H56"
    /><path
      d="M39 39a9 9 0 1 1 18 0v6a9 9 0 1 1-18 0z"
      fill="white"
      stroke="none"
    /><circle cx="48" cy="38" r="4" fill="#689efb" /><path
      d="M41 48q7-11 14 0"
      fill="#689efb"
    />`,
  network_switch: html`<path d="M65 32V17h10v25" fill="#cedcf1" /><path
      d="M16 43L48 16L80 43V79H16Z"
      fill="#fffaf2"
    /><path
      d="M16 45L48 19L80 45V53L48 28L16 54"
      stroke="none"
      fill="#d8e1ee"
    /><path
      d="M6 44L45 11Q48 8 51 11L90 44L85 50L48 19L11 50Z"
      fill="#83b6ff"
    />
    <path d="M11 79H85M36 79V62H60V79" fill="#c4e1ff" /><path d="M48 63V79" /><g
      stroke="#2563ba"
      stroke-width="3.5"
      ><path d="M34 43Q48 31 62 43M40 49Q48 42 56 49" /><circle
        cx="48"
        cy="55"
        r="1.5"
    /></g>`,
  municipal_server: html`<rect
      x="6"
      y="36"
      width="84"
      height="44"
      rx="2"
      fill="#bfe7dc"
    /><path d="M5 35H91V42H5Z" fill="#8cd5c2" /><path
      d="M25 18H71V80H25Z"
      fill="white"
    /><path d="M22 14H74V21H22Z" fill="#92dec7" /><path
      d="M44 27H52V34H59V42H52V49H44V42H37V34H44Z"
      fill="#58d1a7"
    /><path d="M36 80V59H60V80M48 60V80" fill="#acdaff" /><path
      d="M33 55H63V60H33Z"
      fill="#9fe2cd"
    />
    ${[13, 77].map((x) => html`<path d="M${x} 49h6v8h-6ZM${x} 64h6v8h-6Z" fill="#fff" />`)}<path
      d="M3 80H93"
    />`,
  data_vault: html`<path
      d="M16 25V68A32 12 0 0 0 80 68V25"
      fill="#abcaff"
    /><path d="M24 31V75L35 78V33" stroke="none" fill="#dbeafe" /><ellipse
      cx="48"
      cy="25"
      rx="32"
      ry="12"
      fill="#e1efff"
    />
    <path
      d="M16 39A32 12 0 0 0 80 39M16 54A32 12 0 0 0 80 54"
      fill="none"
    /><path
      d="M61 58V51a10 10 0 0 1 20 0V58"
      fill="none"
      stroke-width="6"
    /><path
      d="M61 58V51a10 10 0 0 1 20 0V58"
      fill="none"
      stroke="white"
      stroke-width="2"
    /><rect x="55" y="55" width="32" height="26" rx="5" fill="#ffd48b" /><path
      d="M71 66V73"
      stroke-width="4"
    />`,
  gpu_cluster: html`<path d="M11 25L23 12H73L85 25V76H11Z" fill="#e2ecfc" />
    ${[24, 44, 64].map((y) => html`<g transform="translate(0 ${y})"><rect x="10" width="76" height="17" rx="3" fill="#c3d8f7" /><rect x="15" y="4" width="34" height="9" rx="2" fill="#fff" /><circle cx="76" cy="8.5" r="3.3" fill="#47dcab" /><path d="M57 7v3m5-3v3m5-3v3" /></g>`)}`,
  inference_gateway: html`<path
      d="M23 67A19 19 0 0 1 22 29A25 25 0 0 1 70 30A19 19 0 1 1 73 67Z"
      fill="#c7e4ff"
    /><path
      d="M11 48Q12 35 28 35Q31 20 46 20"
      fill="none"
      stroke="white"
      stroke-width="5"
    />
    <rect x="31" y="39" width="34" height="34" rx="6" fill="#79aafa" /><path
      d="M40 39V33M48 39V33M56 39V33M40 73V79M48 73V79M56 73V79M31 48H25M31 56H25M31 64H25M65 48H71M65 56H71M65 64H71"
    /><rect x="40" y="48" width="16" height="16" rx="2" fill="white" />`,
  public_registry: html`<rect
      x="16"
      y="39"
      width="64"
      height="33"
      fill="#e7effb"
      stroke="none"
    /><path d="M11 34H85V41H11Z" fill="#c3d8f7" /><path
      d="M5 34L48 11L91 34Z"
      fill="#d8e9ff"
    /><circle cx="48" cy="25" r="4" fill="#72a6fa" />
    ${[16, 34, 52, 70].map((x) => html`<path d="M${x} 41h10v29h-10Z" fill="#f8fafc" /><path d="M${x + 7} 43v25" stroke="#c4d6ed" stroke-width="3" />`)}
    <path d="M11 75V70H85V75H90V81H6V75Z" fill="#bed7ff" /><path
      d="M11 75H85"
    />`,
  orbital_node: html`<g transform="rotate(-35 48 48)"
    ><path d="M3 37H93V57H3Z" fill="#80b7ff" /><path
      d="M13 37v20m10-20v20m50-20v20m10-20v20M3 47H93" /><rect
      x="35"
      y="28"
      width="26"
      height="39"
      rx="5"
      fill="#dbeafe" /><path d="M29 24a19 17 0 0 0 38 0Z" fill="#ffda96" /><path
      d="M48 24V13M41 67v6h14v-6"
  /></g>`,
  ground_station: html`<path d="M36 59L27 80H69L54 59" fill="#e2ecfc" /><path
      d="M15 22A36 36 0 0 0 74 70Z"
      fill="#b9dbff"
    /><path
      d="M44 46L61 27M69 22Q78 24 78 33M68 12Q89 16 88 35"
      fill="none"
    /><circle cx="61" cy="27" r="4" fill="#ffda96" />`,
  ombudsman_portal: html`<path
      d="M10 19H86V66H46L25 81V66H10Z"
      fill="#bcecdf"
    /><path d="M24 34H72M24 48H57" />`,
};
export function illustration(kind: Device["kind"], cluster: boolean) {
  return html`<svg
    class="art"
    viewBox="0 0 96 96"
    fill="white"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    ${cluster ? html`<circle cx="48" cy="48" r="45" stroke-dasharray="4 5" fill="#ecf5ff" /><g transform="translate(14 14) scale(.7)">${symbols.public_registry}</g>` : symbols[kind]}
  </svg>`;
}
