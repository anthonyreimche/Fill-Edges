// Fill Edges, a Safelight extension (GPL-3.0-or-later).
// Maximum flow, and the minimum cut it leaves, on a small sparse graph
// (Dinic's algorithm).

/** A capacity below this is spent. */
const SPENT = 1e-5;

export class Flow {
  private readonly to: Int32Array;
  private readonly next: Int32Array;
  private readonly cap: Float32Array;
  private readonly first: Int32Array;
  private readonly level: Int32Array;
  private readonly at: Int32Array;
  private readonly queue: Int32Array;
  private readonly path: Int32Array;
  private edges = 0;
  private nodes = 0;

  constructor(maxNodes: number, maxEdges: number) {
    this.to = new Int32Array(maxEdges * 2);
    this.next = new Int32Array(maxEdges * 2);
    this.cap = new Float32Array(maxEdges * 2);
    this.first = new Int32Array(maxNodes);
    this.level = new Int32Array(maxNodes);
    this.at = new Int32Array(maxNodes);
    this.queue = new Int32Array(maxNodes);
    this.path = new Int32Array(maxNodes);
  }

  /** Starts over with `nodes` nodes and no edges. */
  reset(nodes: number): void {
    this.nodes = nodes;
    this.edges = 0;
    this.first.fill(-1, 0, nodes);
  }

  /** Lets `forth` run from `a` to `b` and `back` the other way. */
  edge(a: number, b: number, forth: number, back: number): void {
    const e = this.edges;
    this.to[e] = b;
    this.next[e] = this.first[a];
    this.cap[e] = forth;
    this.first[a] = e;
    this.to[e + 1] = a;
    this.next[e + 1] = this.first[b];
    this.cap[e + 1] = back;
    this.first[b] = e + 1;
    this.edges += 2;
  }

  /** Runs the most flow it can from `s` to `t`; returns, by node, whether it
   *  is on `s`'s side of the cut. */
  cut(s: number, t: number): (node: number) => boolean {
    const { to, next, cap, level, at, path } = this;
    while (this.spread(s, t)) {
      at.set(this.first.subarray(0, this.nodes));
      let depth = 0;
      let v = s;
      for (;;) {
        if (v === t) {
          let narrow = 0;
          for (let i = 1; i < depth; i++) if (cap[path[i]] < cap[path[narrow]]) narrow = i;
          const run = cap[path[narrow]];
          for (let i = 0; i < depth; i++) {
            cap[path[i]] -= run;
            cap[path[i] ^ 1] += run;
          }
          v = to[path[narrow] ^ 1];
          depth = narrow;
        }
        let e = at[v];
        while (e !== -1 && !(cap[e] > SPENT && level[to[e]] === level[v] + 1)) e = next[e];
        at[v] = e;
        if (e !== -1) {
          path[depth++] = e;
          v = to[e];
        } else if (v === s) {
          break;
        } else {
          level[v] = -1;
          v = to[path[--depth] ^ 1];
        }
      }
    }
    return (node) => level[node] >= 0;
  }

  /** Levels every node by its steps from `s` through edges with room left;
   *  whether that reaches `t`. */
  private spread(s: number, t: number): boolean {
    const { to, next, cap, level, queue } = this;
    level.fill(-1, 0, this.nodes);
    level[s] = 0;
    queue[0] = s;
    for (let head = 0, tail = 1; head < tail; head++) {
      const v = queue[head];
      for (let e = this.first[v]; e !== -1; e = next[e]) {
        const u = to[e];
        if (cap[e] <= SPENT || level[u] >= 0) continue;
        level[u] = level[v] + 1;
        if (u === t) return true;
        queue[tail++] = u;
      }
    }
    return false;
  }
}
