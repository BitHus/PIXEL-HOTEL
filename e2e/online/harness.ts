// The two-account harness every online step extends: start the real server (tsx server/src/index.ts) on a free port with a temp
// SQLite file, run adminCli against the same file, stop it. Node only, no browser (S0/S1 are server + protocol steps).
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const ORIGIN = 'http://localhost:5173';
export const INVITE = 'lantern-oak-test';
const ROOT = join(import.meta.dirname, '..', '..');
const TSX = join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');

export interface TestServer {
  base: string;
  port: number;
  env: Record<string, string>;
  admin: (...args: string[]) => { code: number; out: string };
  stop: () => Promise<void>;
}

function freePort(): Promise<number> {
  return new Promise((res) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => res(port));
    });
  });
}

export async function startServer(extra: Record<string, string> = {}): Promise<TestServer> {
  const dir = mkdtempSync(join(tmpdir(), 'pb-online-'));
  const port = await freePort();
  const env: Record<string, string> = {
    ...(process.env as Record<string, string>),
    PB_PORT: String(port),
    PB_DB: join(dir, 'pb.sqlite'),
    PB_ORIGINS: ORIGIN,
    PB_IP_KEY: 'e2e-online-key-0123456789abcdef0123456789',
    PB_BCRYPT_COST: '4',
    PB_INVITE: INVITE,
    ...extra,
  };
  const child: ChildProcess = spawn(process.execPath, [TSX, join(ROOT, 'server', 'src', 'index.ts')], { env, cwd: ROOT, stdio: 'pipe' });
  let log = '';
  child.stdout?.on('data', (d) => (log += d));
  child.stderr?.on('data', (d) => (log += d));
  const base = `http://127.0.0.1:${port}`;
  const until = Date.now() + 30_000;
  for (;;) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() > until || child.exitCode !== null) throw new Error(`server did not start: ${log}`);
    await new Promise((r) => setTimeout(r, 200));
  }
  return {
    base,
    port,
    env,
    admin: (...args) => {
      const r = spawnSync(process.execPath, [TSX, join(ROOT, 'server', 'src', 'adminCli.ts'), ...args], { env, cwd: ROOT, encoding: 'utf8' });
      return { code: r.status ?? -1, out: `${r.stdout}${r.stderr}` };
    },
    stop: async () => {
      child.kill();
      await new Promise((r) => (child.exitCode !== null ? r(null) : child.once('exit', r)));
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
