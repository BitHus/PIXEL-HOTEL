// D4 (audit 27 Dec): how full is the disk the database stands on? Null = unknown (a database in memory, a system that does not say).
import { statfsSync } from 'node:fs';
import { dirname } from 'node:path';

export interface Disk {
  freeBytes: number;
  totalBytes: number;
}

/** From here on the server says so in its log (once an hour). */
export const DISK_WARN_USED = 0.8;

export function readDisk(dbPath: string): Disk | null {
  if (dbPath === ':memory:') return null;
  try {
    const s = statfsSync(dirname(dbPath));
    return { freeBytes: s.bavail * s.bsize, totalBytes: s.blocks * s.bsize };
  } catch {
    return null;
  }
}
