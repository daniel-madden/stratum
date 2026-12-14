import { session, type State, type Command } from "./session";
export function transport(receive: (s: State) => void) {
  let worker: Worker | undefined,
    ready = false,
    local: ReturnType<typeof session> | undefined;
  let history: Command[] = [],
    waiting: Command[] = [];
  function fallback() {
    if (local) return;
    worker?.terminate();
    worker = undefined;
    local = session();
    let last: State | undefined;
    for (const cmd of history) last = local(cmd);
    if (last) receive(last);
    waiting = [];
    history = [];
  }
  try {
    worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onerror = (e) => {
      e.preventDefault();
      fallback();
    };
    worker.onmessageerror = fallback;
    worker.onmessage = (e) => {
      if (e.data === "ready") {
        ready = true;
        waiting.forEach((c) => worker?.postMessage(c));
        waiting = [];
      } else receive(e.data);
    };
    setTimeout(() => {
      if (!ready) fallback();
    }, 3000);
  } catch {
    fallback();
  }
  return (command: Command) => {
    const cmd = structuredClone(command);
    if (local) {
      receive(local(cmd));
      return;
    }
    if (cmd.op === "load") {
      history = [];
      waiting = [];
    }
    history.push(cmd);
    if (!ready) waiting.push(cmd);
    else worker!.postMessage(cmd);
  };
}
