// REALM MESH POOL (OW1): the ONE mesh worker of the page (realmMeshWorker.ts, a module worker started on first use and kept), shared by
// every chunk view (each has its own id). When workers are missing (tests, old browsers), the worker fails to load or stops answering,
// the pool FAILS ONCE for good and every view meshes on the main thread again (realmChunks.ts: the same core, the same packed output).
// ?mesh=main forces the main thread (a perf comparison).
import type { FromWorker, LookTable, ToWorker, ChunkSlab } from './realmMeshCore.ts';
import { pageSearch } from '../../api/pageQuery.ts';

type Listener = { done(r: FromWorker): void; failed(): void };

let worker: Worker | null = null;
let failed = false;
let nextView = 1;
const views = new Map<number, Listener>();

function forcedMain(): boolean {
  try {
    return new URLSearchParams(pageSearch()).get('mesh') === 'main';
  } catch {
    return false;
  }
}

function fail(): void {
  if (failed) return;
  failed = true;
  worker?.terminate();
  worker = null;
  for (const l of views.values()) l.failed();
}

function start(): Worker | null {
  if (failed) return null;
  if (worker) return worker;
  if (typeof Worker === 'undefined' || forcedMain()) {
    failed = true;
    return null;
  }
  try {
    worker = new Worker(new URL('./realmMeshWorker.ts', import.meta.url), { type: 'module', name: 'realm-mesh' });
  } catch {
    failed = true;
    return null;
  }
  worker.onmessage = (e: MessageEvent<FromWorker>) => views.get(e.data.view)?.done(e.data);
  worker.onerror = (e) => {
    e.preventDefault?.();
    fail();
  };
  worker.onmessageerror = () => fail();
  return worker;
}

export interface MeshClient {
  /** True while jobs go to the worker; false = mesh on the main thread. */
  readonly onWorker: boolean;
  look(table: LookTable): void;
  /** Sends a job (the slab's buffer is transferred). False = no worker: mesh it on the main thread. */
  mesh(k: number, seq: number, slab: ChunkSlab): boolean;
  /** The worker stopped answering (a time-out seen by the view). */
  fail(): void;
  dispose(): void;
}

export function meshClient(l: Listener): MeshClient {
  const view = nextView++;
  views.set(view, l);
  const post = (m: ToWorker, transfer: Transferable[] = []): boolean => {
    const w = start();
    if (!w) return false;
    try {
      w.postMessage(m, transfer);
      return true;
    } catch {
      fail();
      return false;
    }
  };
  return {
    get onWorker() {
      return !failed && start() !== null;
    },
    look(table) {
      post({ t: 'look', view, table });
    },
    mesh(k, seq, slab) {
      return post({ t: 'mesh', view, k, seq, slab }, [slab.cells.buffer as ArrayBuffer]);
    },
    fail,
    dispose() {
      views.delete(view);
      if (worker && !failed) post({ t: 'drop', view });
    },
  };
}
