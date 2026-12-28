// The real client IP (only ever used as a rate-limit key or a keyed hash, never stored raw). Behind nginx (PB_TRUST_PROXY=1) the
// address nginx saw is the LAST X-Forwarded-For entry: our site file overwrites the header with $remote_addr, and even if it ever
// appended ($proxy_add_x_forwarded_for) the entries before the last are the client's own words and can be forged.
import type { IncomingMessage } from 'node:http';
import { isIPv6 } from 'node:net';

/**
 * The key of an address for the limits (S11, audit 27 Dec): an IPv4 address as it is (also written as ::ffff:1.2.3.4); of an IPv6 address
 * only the /64, because one connection has the whole range and could take a fresh address for every try.
 */
export function limitIp(raw: string): string {
  const ip = raw.split('%')[0]!; // fe80::1%eth0
  if (!isIPv6(ip)) return raw;
  const [head = '', tail] = ip.split('::');
  const parts = (s: string): string[] => (s === '' ? [] : s.split(':'));
  const h = parts(head);
  const t = parts(tail ?? '');
  const size = (l: string[]): number => l.length + (l.at(-1)?.includes('.') ? 1 : 0); // a dotted end counts for two groups
  const all = tail === undefined ? h : [...h, ...Array<string>(Math.max(0, 8 - size(h) - size(t))).fill('0'), ...t];
  if (all.slice(0, 5).every((g) => parseInt(g, 16) === 0) && all[5]?.toLowerCase() === 'ffff') {
    if (all[6]!.includes('.')) return all[6]!;
    return [all[6]!, all[7]!].flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255]).join('.');
  }
  return `${all.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

export function clientIp(req: IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const xff = req.headers['x-forwarded-for'];
    const parts = (Array.isArray(xff) ? xff.join(',') : (xff ?? '')).split(',').map((s) => s.trim()).filter(Boolean);
    const last = parts[parts.length - 1];
    if (last && last.length <= 64) return limitIp(last);
  }
  return limitIp(req.socket.remoteAddress ?? 'unknown');
}
