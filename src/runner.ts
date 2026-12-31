// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// Runs fills in workers: one at a time each, on as many as the computer can
// spare, started when first needed and let go when they have been idle a while.

import FillWorker from "./fill-worker?worker&inline";
import { makeFill, type Fill, type FillRequest } from "./fill/make";
import type { WorkerReply, WorkerRequest } from "./worker-protocol";

export interface FillRunner {
  /** `request`'s fill, or null when there is nothing to fill. Rejects with
   *  Dropped when `wanted` says no as its turn comes. */
  make(request: FillRequest, wanted: () => boolean): Promise<Fill | null>;
  dispose(): void;
}

interface Job {
  request: FillRequest;
  wanted(): boolean;
  resolve(fill: Fill | null): void;
  reject(error: Error): void;
}

const IDLE_MS = 20_000;

/** A quarter of the computer's threads, one to three. */
const spare = (): number => Math.min(3, Math.max(1, Math.floor((navigator.hardwareConcurrency || 4) / 4)));

export class Dropped extends Error {
  constructor() {
    super("No longer needed");
  }
}

export function workerRunner(most: number = spare()): FillRunner {
  const waiting: Job[] = [];
  const workers = new Map<Worker, Job | null>();
  let next = 1;
  let idle: ReturnType<typeof setTimeout> | undefined;

  const letGo = (worker: Worker): void => {
    worker.terminate();
    workers.delete(worker);
  };
  const start = (): Worker => {
    const worker = new FillWorker({ name: "Fill Edges" });
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      const job = workers.get(worker);
      workers.set(worker, null);
      if ("error" in data) job?.reject(new Error(data.error));
      else job?.resolve(data.fill);
      run();
    };
    worker.onerror = (e) => {
      const job = workers.get(worker);
      letGo(worker);
      job?.reject(new Error(e.message || "The fill stopped"));
      run();
    };
    workers.set(worker, null);
    return worker;
  };
  const run = (): void => {
    clearTimeout(idle);
    for (;;) {
      const job = waiting[0];
      if (!job) break;
      if (!job.wanted()) {
        waiting.shift();
        job.reject(new Dropped());
        continue;
      }
      const free = [...workers].find(([, busy]) => busy === null)?.[0] ?? (workers.size < most ? start() : null);
      if (!free) return;
      waiting.shift();
      workers.set(free, job);
      const message: WorkerRequest = { id: next++, request: job.request };
      free.postMessage(message, [job.request.picture.rgb.buffer]);
    }
    if ([...workers.values()].every((busy) => busy === null)) idle = setTimeout(() => [...workers.keys()].forEach(letGo), IDLE_MS);
  };

  return {
    make: (request, wanted) =>
      new Promise((resolve, reject) => {
        waiting.push({ request, wanted, resolve, reject });
        run();
      }),
    dispose() {
      clearTimeout(idle);
      for (const job of [...waiting.splice(0), ...workers.values()]) job?.reject(new Dropped());
      [...workers.keys()].forEach(letGo);
    },
  };
}

/** Fills worked out in this thread, where there are no workers. */
export function localRunner(): FillRunner {
  return {
    make: async (request) => makeFill(request),
    dispose() {},
  };
}
