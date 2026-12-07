// The real client IP (only ever used as a rate-limit key or a keyed hash, never stored raw). Behind nginx (PB_TRUST_PROXY=1) the
// address nginx saw is the LAST X-Forwarded-For entry: our site file overwrites the header with $remote_addr, and even if it ever
// appended ($proxy_add_x_forwarded_for) the entries before the last are the client's own words and can be forged.
import type { IncomingMessage } from 'node:http';

const plainIp = (ip: string): string => (ip.startsWith('::ffff:') ? ip.slice(7) : ip);

export function clientIp(req: IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    const parts = (Array.isArray(xff) ? xff.join(',') : (xff ?? '')).split(',').map((s) => s.trim()).filter(Boolean);
    const last = parts[parts.length - 1];
    if (last && last.length <= 64) return plainIp(last);
  }
  return plainIp(req.socket.remoteAddress ?? 'unknown');
}
