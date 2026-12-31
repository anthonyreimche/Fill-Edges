// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// Where fills are worked out, off the window's thread. Built inline into the
// bundle, so it starts wherever the extension does.

import { makeFill } from "./fill/make";
import type { WorkerReply, WorkerRequest } from "./worker-protocol";

const reply = (message: WorkerReply, transfer: Transferable[] = []) => postMessage(message, { transfer });

onmessage = ({ data: { id, request } }: MessageEvent<WorkerRequest>) => {
  try {
    const fill = makeFill(request);
    reply({ id, fill }, fill ? [fill.known.buffer, fill.field.buffer, fill.gains.buffer] : []);
  } catch (e) {
    reply({ id, error: e instanceof Error ? e.message : String(e) });
  }
};
