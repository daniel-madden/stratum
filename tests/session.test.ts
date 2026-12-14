import { it, expect, vi, afterEach } from "vitest";
import { recording, session, type State } from "../src/worker/session";
import { transport } from "../src/worker/transport";
import { html } from "../src/ui/safeHtml";
const data = {
  version: 1,
  id: 0,
  seed: 31,
  actions: [
    { op: "step", count: 2 },
    { op: "toggle", node: 1, slot: 7 },
  ],
} as const;
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("round trips a validated result through replay", () => {
  const r = recording.parse(JSON.parse(JSON.stringify(data))),
    run = session();
  const before = run({ op: "load", data: r });
  expect(before.graph.nodes[1]!.slots[7]).toBe(false);
  expect(run({ op: "load", data: r })).toEqual(before);
});
it.each([
  { id: 5 },
  { actions: [{ op: "step", count: 1e9 }] },
  { actions: [{ op: "toggle", node: 9, slot: 2 }] },
  { actions: [{ op: "fault", node: 1, kind: "<script>" }] },
  { results: [] },
])("rejects corrupt storage %j", (bad) => {
  expect(recording.safeParse({ ...data, ...bad }).success).toBe(false);
});
it("escapes data while composing nested templates", () => {
  expect(String(html`<p>${[html`<b>${"<&\"'>"}</b>`]}</p>`)).toBe(
    "<p><b>&lt;&amp;&quot;&#39;&gt;</b></p>",
  );
});
it("runs without a worker", () => {
  vi.stubGlobal("Worker", undefined);
  const receive = vi.fn();
  transport(receive)({ op: "load", data: recording.parse(data) });
  expect(receive.mock.calls[0]![0].tick).toBe(2);
});
it("queues before ready and restores after worker loss", () => {
  vi.useFakeTimers();
  const post = vi.fn();
  class Fake {
    static instance: Fake;
    constructor() {
      Fake.instance = this;
    }
    onmessage!: (e: { data: string }) => void;
    onerror!: (e: { preventDefault: () => void }) => void;
    postMessage = post;
    terminate = vi.fn();
  }
  vi.stubGlobal("Worker", Fake);
  const log: State[] = [];
  const send = transport((s) => log.push(s));
  send({ op: "load", data: recording.parse(data) });
  send({ op: "step", count: 3 });
  expect(post).not.toHaveBeenCalled();
  Fake.instance.onmessage({ data: "ready" });
  expect(post).toHaveBeenCalledTimes(2);
  Fake.instance.onerror({ preventDefault() {} });
  expect(log[0]!.tick).toBe(5);
  send({ op: "step", count: 1 });
  expect(log[1]!.tick).toBe(6);
});
