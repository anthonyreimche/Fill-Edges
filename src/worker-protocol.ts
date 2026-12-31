// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// What the fill worker is asked, and what it answers.

import type { Fill, FillRequest } from "./fill/make";

export interface WorkerRequest {
  id: number;
  request: FillRequest;
}

export type WorkerReply = { id: number; fill: Fill | null } | { id: number; error: string };
