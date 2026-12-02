// REALM MESH WORKER (OW1): meshes realm column chunks off the main thread. Only glue: the protocol and the meshing are the pure
// realmMeshCore.ts (handleMeshMessage, tested there); the packed vertex buffers are TRANSFERRED back (no copy). Started by realmMeshPool.ts.
import { handleMeshMessage, meshWorkerState, type ToWorker } from './realmMeshCore.ts';

const tables = meshWorkerState();
const scope = self as unknown as { onmessage: ((e: MessageEvent<ToWorker>) => void) | null; postMessage(m: unknown, transfer: Transferable[]): void };
scope.onmessage = (e) => {
  const out = handleMeshMessage(tables, e.data, () => performance.now());
  if (out) scope.postMessage(out.reply, out.transfer);
};
