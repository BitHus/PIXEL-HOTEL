// S1 (audit 27 Dec): a raw /ws upgrade without an account must never end the process, whatever its path or however it hangs up.
import { connect as tcp } from 'node:net';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../config.ts';
import { openDb } from '../db.ts';
import { createApiServer } from '../http.ts';

let close: (() => Promise<void>) | null = null;
let port = 0;
async function start(): Promise<void> {
  const server = createApiServer({ config: loadConfig({ PB_IP_KEY: 'k', PB_WS: '1', PB_ORIGINS: 'https://pocketbarrel.com' }), db: openDb(':memory:'), now: () => 1_800_000_000_000 });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
  close = () => new Promise<void>((r) => server.close(() => r()));
}
afterEach(async () => {
  await close?.();
  close = null;
});

/** The status line of a raw upgrade request ('' = the socket closed without an answer). */
const upgrade = (path: string): Promise<string> =>
  new Promise((resolve) => {
    let got = '';
    const s = tcp(port, '127.0.0.1', () =>
      s.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nOrigin: https://pocketbarrel.com\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`),
    );
    const done = (): void => {
      clearTimeout(timer);
      s.destroy();
      resolve(got.split('\r\n')[0] ?? '');
    };
    const timer = setTimeout(done, 1500);
    s.on('data', (d) => {
      got += d.toString('latin1');
      if (got.includes('\r\n')) done();
    });
    s.on('error', done);
    s.on('close', done);
  });

describe('S1: a malformed upgrade path', () => {
  it('is refused with 404 and the server lives on; /ws itself still opens', async () => {
    await start();
    for (const p of ['//', '//:/../ws', '//[/../ws', '/ws/../x', '*']) expect(await upgrade(p), p).toMatch(/ 404 /);
    expect((await fetch(`http://127.0.0.1:${port}/api/health`)).status).toBe(200);
    expect(await upgrade('/ws')).toMatch(/ 101 /);
    expect(await upgrade('/ws?v=1')).toMatch(/ 101 /);
  });
});
