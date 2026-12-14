import { session } from "./session";
const run = session();
self.onmessage = (e) => self.postMessage(run(e.data));
self.postMessage("ready");
