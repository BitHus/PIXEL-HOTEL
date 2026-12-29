// D4 (audit 27 Dec): how full is the disk the database stands on? Null = unknown (a database in memory, a system that does not say).
import { statfsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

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

/** The daily backup may be this old (a day and the two hours a slow run may take). */
export const BACKUP_MAX_AGE_MS = 26 * 3_600_000;

/** When the last good backup was made (ms): the age of the note tools/ops/backup-db.sh leaves in its folder. 0 = none there. */
export function lastBackupAt(backupDir: string): number {
  try {
    return statSync(join(backupDir, '.last-good')).mtimeMs;
  } catch {
    return 0;
  }
}
