class Markup {
  constructor(readonly html: string) {}
  toString() {
    return this.html;
  }
}
const entities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
function escape(value: unknown): string {
  // Only code-created SVG icons and composed templates pass through as markup.
  if (typeof SVGSVGElement !== "undefined" && value instanceof SVGSVGElement)
    return value.outerHTML;
  if (value instanceof Markup) return value.html;
  if (Array.isArray(value)) return value.map(escape).join("");
  return String(value ?? "").replace(/[&<>"']/g, (v) => entities[v]!);
}
export function html(parts: TemplateStringsArray, ...values: unknown[]) {
  return new Markup(
    parts.reduce((s, p, i) => s + escape(values[i - 1]) + p, ""),
  );
}
