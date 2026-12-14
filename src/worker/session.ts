import { z } from "zod";
import { action, type Action } from "../engine/types";
import { Runtime } from "../engine/runtime";
export const recording = z
  .strictObject({
    version: z.literal(1),
    id: z.int().min(0).max(4),
    seed: z.int().min(0).max(4294967295),
    actions: z.array(action).max(5000),
  })
  .superRefine((r, c) => {
    let size = [7, 18, 2, 2, 2][r.id]!,
      ticks = 0;
    for (const a of r.actions) {
      if (a.op === "add") size++;
      if (a.op === "step") ticks += a.count;
      if (
        size > 100 ||
        ticks > 50000 ||
        ("node" in a && a.node >= size) ||
        (a.op === "wire" && (a.src >= size || a.dst >= size || a.src === a.dst))
      ) {
        c.addIssue({ code: "custom", message: "Invalid replay" });
        break;
      }
    }
  });
export type Recording = z.infer<typeof recording>;
export type Command =
  Action | { op: "load"; data: Recording } | { op: "audit" };
export type State = ReturnType<Runtime["snapshot"]> & {
  audit?: ReturnType<Runtime["audit"]>;
};
export function session() {
  let sim = new Runtime();
  return (cmd: Command): State => {
    if (cmd.op === "load") {
      const r = recording.parse(cmd.data);
      sim = new Runtime(r.id, r.seed);
      r.actions.forEach((a) => sim.apply(a));
    } else if (cmd.op === "audit")
      return { ...sim.snapshot(), audit: sim.audit() };
    else sim.apply(cmd);
    return sim.snapshot();
  };
}
