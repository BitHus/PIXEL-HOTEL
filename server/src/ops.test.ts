// The server scripts of tools/ops, run for real in a temp folder: backup (row check, disk, temp files), restore (check first, swap, way
// back), needs-server and the health check of deploy.sh. sqlite3, systemctl, curl, df, chown and sleep are small stand-ins on the PATH.
import Database from 'better-sqlite3';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDb } from './db.ts';

const slash = (p: string): string => p.replaceAll('\\', '/');
const REPO = slash(resolve(import.meta.dirname, '../..'));
// On Windows plain `bash` may be the one of WSL: only the one of Git counts.
const BASH = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : '/bin/bash';

let dir = '';
let dbFile = '';
let backups = '';

const SQLITE = `import { createRequire } from 'node:module';
const Database = createRequire(${JSON.stringify(`${REPO}/server/src/x.ts`)})('better-sqlite3');
const a = process.argv.slice(2);
const sep = a[0] === '-separator' ? a.splice(0, 2)[1] : '|';
try {
  const db = new Database(a[0]);
  const to = /^\\.backup '(.*)'$/.exec(a[1]);
  if (to) await db.backup(to[1]);
  else { const q = db.prepare(a[1]); if (q.reader) for (const r of q.raw().all()) console.log(r.join(sep)); else q.run(); }
  db.close();
} catch (e) { console.error('Error: ' + e.message); process.exit(1); }
`;

beforeEach(() => {
  dir = slash(mkdtempSync(join(tmpdir(), 'pb-ops-')));
  dbFile = `${dir}/data/pb.sqlite`;
  backups = `${dir}/backups`;
  mkdirSync(`${dir}/bin`);
  mkdirSync(backups);
  writeFileSync(`${dir}/sqlite.mjs`, SQLITE);
  const tool = (name: string, body: string): void => writeFileSync(`${dir}/bin/${name}`, `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 });
  tool('sqlite3', `exec "${slash(process.execPath)}" "${dir}/sqlite.mjs" "$@"`);
  // FAKE_STUCK: the server never stops; FAKE_STUCK_LATER: not after its first start. FAKE_SAVE: a player saves right after a start.
  tool('systemctl', `L="${dir}/systemctl.log"
case "$*" in
  is-active*) if [ -n "\${FAKE_STUCK:-}" ] || { [ -n "\${FAKE_STUCK_LATER:-}" ] && grep -q '^start' "$L"; }; then echo deactivating; else echo inactive; exit 3; fi ;;
  'start pocketbarrel-backup') echo backup >> "$L"; [ -z "\${FAKE_NO_BACKUP:-}" ] ;;
  *) echo "$*" >> "$L"; if [ "$1" = start ] && [ -n "\${FAKE_SAVE:-}" ]; then sqlite3 "$PB_DB" "UPDATE saves SET revision = 77 WHERE account_id = 1"; fi ;;
esac`);
  tool('flock', `[ -z "\${FAKE_LOCKED:-}" ]`);
  // At the moment of the swap there must be a database at the live path.
  tool('mv', `if [ "\${@: -1}" = "$PB_DB" ]; then [ -z "\${FAKE_NO_MV:-}" ] || exit 1; if [ -s "$PB_DB" ]; then echo whole >> "${dir}/swap.log"; else echo gap >> "${dir}/swap.log"; fi; [ ! -e "$PB_DB.swapping" ] || echo marked >> "${dir}/swap.log"; fi
if [ "\${@: -1}" = "$PB_DB-wal" ]; then [ -e "$PB_DB.swapping" ] && echo wal-marked >> "${dir}/swap.log"; fi
exec /usr/bin/mv "$@"`);
  tool('chown', 'exit 0');
  tool('sleep', 'exit 0');
  tool('df', 'echo Avail; echo "${FAKE_FREE_KB:-9000000}"');
  // Healthy from the FAKE_HEALTHY_FROMth start on.
  tool('curl', `case " $* " in *' -m '*) ;; *) exit 99 ;; esac; n=$(grep -cE '^(re)?start' "${dir}/systemctl.log" 2>/dev/null); [ "\${n:-0}" -ge "\${FAKE_HEALTHY_FROM:-1}" ] || exit 22; echo "\${FAKE_HEALTH:-}"`);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function run(script: string, args: string[] = [], env: Record<string, string> = {}): { code: number | null; out: string } {
  const r = spawnSync(BASH, ['-c', `export PATH="$(cd "${dir}/bin" && pwd):$PATH"; exec bash "$@"`, '_', script, ...args], {
    encoding: 'utf8',
    env: { ...process.env, PB_DB: dbFile, PB_BACKUP_DIR: backups, PB_BACKUP_REMOTE: '', PB_ENV_FILE: `${dir}/none`, PB_HEALTH_TRIES: '1', ...env },
  });
  return { code: r.status, out: r.stdout + r.stderr };
}
const backup = (env?: Record<string, string>): ReturnType<typeof run> => run(`${REPO}/tools/ops/backup-db.sh`, [], env);
const restore = (args: string[], env?: Record<string, string>): ReturnType<typeof run> => run(`${REPO}/tools/ops/restore-db.sh`, args, env);

/** Adds accounts with a save (guests without the name counting). */
function fill(file: string, n: number, guest = 0): void {
  const db = openDb(file);
  for (let i = 0; i < n; i++) {
    const id = db.prepare('INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at, is_guest) VALUES (?, ?, 1, 1, 1, ?)').run(`p${guest}-${i}`, 'x', guest).lastInsertRowid;
    db.prepare('INSERT INTO saves (account_id, revision, version, saved_at, blob) VALUES (?, 1, 1, 1000, ?)').run(id, Buffer.from('s'));
  }
  db.close();
}
const sql = (file: string, q: string): void => {
  const db = new Database(file);
  db.pragma('foreign_keys = ON');
  db.exec(q);
  db.close();
};
const count = (file: string): number => {
  const db = new Database(file);
  const n = (db.prepare('SELECT count(*) AS n FROM accounts').get() as { n: number }).n;
  db.close();
  return n;
};
const list = (re: RegExp): string[] => readdirSync(backups).filter((f) => re.test(f)).sort();
/** A backup file by hand; `days` old. */
function put(name: string, bytes: Buffer, days = 0): string {
  const f = `${backups}/${name}`;
  writeFileSync(f, bytes);
  const t = Date.now() / 1000 - days * 86_400;
  utimesSync(f, t, t);
  return f;
}
const archive = (accounts: number): Buffer => {
  const f = `${dir}/make.sqlite`;
  fill(f, accounts);
  const b = gzipSync(readFileSync(f));
  rmSync(f);
  return b;
};

describe.skipIf(!existsSync(BASH))('tools/ops', { timeout: 120_000 }, () => {
  it('a backup is whole, notes its counts and leaves no temp file, also not one of a broken run', () => {
    fill(dbFile, 5);
    fill(dbFile, 4, 1); // guests do not count
    writeFileSync(`${backups}/.tmp-pb-20260101-000000.sqlite`, 'half');
    const r = backup();
    expect(r).toMatchObject({ code: 0 });
    expect(list(/^\.tmp/)).toEqual([]);
    const [f] = list(/^pb-\d.*\.gz$/);
    expect(readFileSync(`${backups}/.last-good`, 'utf8').trim()).toBe('5 5');
    writeFileSync(`${dir}/copy.sqlite`, gunzipSync(readFileSync(`${backups}/${f}`)));
    expect(count(`${dir}/copy.sqlite`)).toBe(9);
  });

  it('a collapsed or emptied database fails, is kept apart and pushes no good backup out; a meant drop passes', () => {
    fill(dbFile, 10);
    expect(backup().code).toBe(0);
    const old = list(/^pb-\d/);
    const noted = statSync(`${backups}/.last-good`).mtimeMs;
    sql(dbFile, 'DELETE FROM accounts WHERE id > 7'); // 30% gone
    const r = backup();
    expect(r.code).toBe(1);
    expect(r.out).toContain('collapsed');
    expect(list(/^pb-\d/)).toEqual(old);
    expect(list(/^pb-suspect-/)).toHaveLength(1);
    expect(statSync(`${backups}/.last-good`).mtimeMs).toBe(noted); // so /api/health goes 'old'
    put('pb-suspect-20261101-030000.sqlite.gz', Buffer.from('x'), 20);
    expect(backup({ PB_BACKUP_ACCEPT_DROP: '1' }).code).toBe(0);
    expect(list(/^pb-suspect-/)).toHaveLength(1); // the 20 days old one went
    expect(readFileSync(`${backups}/.last-good`, 'utf8').trim()).toBe('7 7');
    sql(dbFile, 'DELETE FROM accounts WHERE id = 1'); // one player who left is nothing
    expect(backup().code).toBe(0);
    sql(dbFile, 'DELETE FROM saves');
    expect(backup().out).toContain('collapsed');
  });

  it('without a note the newest backup itself is counted: a new empty database is caught on the first run too', () => {
    put('pb-20261201-030000.sqlite.gz', archive(4));
    openDb(dbFile).close();
    expect(backup().out).toContain('collapsed');
    expect(list(/^\.tmp/)).toEqual([]);
  });

  it('no baseline is never zero: a broken note falls back on the newest whole backup, and with none left the run fails', () => {
    put('pb-20261201-030000.sqlite.gz', archive(4));
    put('pb-20261202-030000.sqlite.gz', Buffer.from('damaged'));
    writeFileSync(`${backups}/.last-good`, '4');
    openDb(dbFile).close();
    expect(backup().out).toContain("'4 4' in the last good backup, '0 0' now");
    rmSync(`${backups}/pb-20261201-030000.sqlite.gz`);
    fill(dbFile, 2);
    expect(backup()).toMatchObject({ code: 1, out: expect.stringContaining('no earlier backup can be read') as unknown });
    expect(readFileSync(`${backups}/.last-good`, 'utf8')).toBe('4');
    expect(backup({ PB_BACKUP_ACCEPT_DROP: '1' }).code).toBe(0);
    expect(readFileSync(`${backups}/.last-good`, 'utf8').trim()).toBe('2 2');
    // An empty folder: the first backup of a database without players is not good either.
    openDb(`${dir}/empty.sqlite`).close();
    expect(backup({ PB_DB: `${dir}/empty.sqlite`, PB_BACKUP_DIR: `${dir}/other` }).code).toBe(1);
  });

  it('too little disk: nothing is written and nothing goes; after a good backup old ones go, but the newest 7 always stay', () => {
    fill(dbFile, 3);
    for (let i = 1; i <= 9; i++) put(`pb-2026110${i}-030000.sqlite.gz`, archive(3), 40);
    const before = list(/.*/);
    const r = backup({ FAKE_FREE_KB: '150000' });
    expect(r.code).toBe(1);
    expect(r.out).toContain('disk too full: 146 MB free');
    expect(list(/.*/)).toEqual(before);
    expect(backup().code).toBe(0);
    expect(list(/^pb-202611/)).toEqual([4, 5, 6, 7, 8, 9].map((i) => `pb-2026110${i}-030000.sqlite.gz`)); // and the new one
  });

  it('a second backup or restore at the same time does nothing, not even clean up', () => {
    fill(dbFile, 3);
    writeFileSync(`${backups}/.tmp-pb-20260101-000000.sqlite`, 'of the other one');
    const f = put('pb-20261201-030000.sqlite.gz', archive(3));
    expect(backup({ FAKE_LOCKED: '1' })).toMatchObject({ code: 1, out: expect.stringContaining('another backup or restore') as unknown });
    expect(restore([f, '--swap'], { FAKE_LOCKED: '1' }).code).toBe(1);
    expect(list(/.*/)).toEqual(['.tmp-pb-20260101-000000.sqlite', 'pb-20261201-030000.sqlite.gz']);
    expect(existsSync(`${dir}/systemctl.log`)).toBe(false);
  });

  it('restore without --swap only checks: a good one, a cut-off one, one of something else', () => {
    fill(dbFile, 5);
    const good = put('pb-20261201-030000.sqlite.gz', archive(5));
    expect(restore([good])).toMatchObject({ code: 0, out: expect.stringContaining('nothing was changed') as unknown });
    const cut = put('pb-cut.sqlite.gz', readFileSync(good).subarray(0, 900));
    expect(restore([cut, '--swap'])).toMatchObject({ code: 1, out: expect.stringContaining('damaged') as unknown });
    const other = put('pb-other.sqlite.gz', gzipSync(Buffer.from('not a database at all')));
    expect(restore([other, '--swap'])).toMatchObject({ code: 1, out: expect.stringContaining('not good') as unknown });
    expect(restore([put('pb-few.sqlite.gz', archive(1)), '--swap'])).toMatchObject({ code: 1, out: expect.stringContaining('far fewer') as unknown });
    expect(count(dbFile)).toBe(5);
    expect(existsSync(`${dir}/systemctl.log`)).toBe(false); // the server was never stopped
    expect(readdirSync(`${dir}/data`)).toEqual(['pb.sqlite']);
  });

  it('restore --swap puts the backup in place and keeps the old database whole', () => {
    fill(dbFile, 5);
    const r = restore([put('pb-20261201-030000.sqlite.gz', archive(6)), '--swap']);
    expect(r).toMatchObject({ code: 0 });
    expect(count(dbFile)).toBe(6);
    expect(readFileSync(`${dir}/swap.log`, 'utf8').trim()).toBe('whole'); // one rename over a database that was there: no gap for a power cut
    const kept = readdirSync(`${dir}/data`).filter((f) => f.startsWith('before-restore-'));
    expect(kept).toHaveLength(1);
    expect(count(`${dir}/data/${kept[0]}/pb.sqlite`)).toBe(5);
    expect(readdirSync(`${dir}/data`).filter((f) => f.startsWith('.restore'))).toEqual([]);
  });

  /** The database in the folder that starts with `name`. */
  const aside = (name: string): string => `${dir}/data/${readdirSync(`${dir}/data`).find((f) => f.startsWith(name))}/pb.sqlite`;

  it('a server that does not answer on the restored database gets the old one back; what was saved meanwhile is kept', () => {
    fill(dbFile, 5);
    const r = restore([put('pb-20261201-030000.sqlite.gz', archive(6)), '--swap'], { FAKE_HEALTHY_FROM: '2', FAKE_SAVE: '1' });
    expect(r.code).toBe(1);
    expect(r.out).toContain('runs on the old database again');
    expect(count(dbFile)).toBe(5);
    expect(count(aside('restore-failed-'))).toBe(6);
    const db = new Database(aside('restore-failed-'));
    expect(db.prepare('SELECT revision FROM saves WHERE account_id = 1').get()).toEqual({ revision: 77 });
    db.close();
    expect(readFileSync(`${dir}/swap.log`, 'utf8').trim()).toBe('whole\nwhole');
    expect(readdirSync(`${dir}/data`)).toHaveLength(2);
  });

  it('a server that does not stop, or a rename that fails: both databases are still there', () => {
    fill(dbFile, 5);
    const f = put('pb-20261201-030000.sqlite.gz', archive(6));
    expect(restore([f, '--swap'], { FAKE_STUCK: '1' })).toMatchObject({ code: 1, out: expect.stringContaining('no database was touched') as unknown });
    expect(readdirSync(`${dir}/data`)).toEqual(['pb.sqlite']);
    expect(restore([f, '--swap'], { FAKE_NO_MV: '1' })).toMatchObject({ code: 1, out: expect.stringContaining('still in place') as unknown });
    expect(count(dbFile)).toBe(5);
    rmSync(`${dir}/systemctl.log`);
    rmSync(aside('before-restore-'));
    const r = restore([f, '--swap'], { FAKE_HEALTHY_FROM: '9', FAKE_STUCK_LATER: '1' });
    expect(r).toMatchObject({ code: 1, out: expect.stringContaining('nothing moved') as unknown });
    expect(count(dbFile)).toBe(6);
    const kept = readdirSync(`${dir}/data`).filter((x) => x.startsWith('before-restore-')).map((x) => `${dir}/data/${x}/pb.sqlite`).filter((x) => existsSync(x));
    expect(kept.map(count)).toEqual([5]);
  });

  it('a live database that cannot be counted needs --accept-drop, and is kept', () => {
    mkdirSync(`${dir}/data`);
    writeFileSync(dbFile, 'garbage');
    const f = put('pb-20261201-030000.sqlite.gz', archive(2));
    expect(restore([f]).code).toBe(0); // only looking is fine
    expect(restore([f, '--swap'])).toMatchObject({ code: 1, out: expect.stringContaining('nobody can say') as unknown });
    expect(existsSync(`${dir}/systemctl.log`)).toBe(false);
    expect(restore([f, '--swap', '--accept-drop'])).toMatchObject({ code: 0 });
    expect(count(dbFile)).toBe(2);
    expect(readFileSync(aside('before-restore-'), 'utf8')).toBe('garbage');
  });

  it('746: no database before and the swap fails: the server is not started, also later, so nobody gets an empty one', () => {
    mkdirSync(`${dir}/data`);
    const f = put('pb-20261201-030000.sqlite.gz', archive(2));
    const r = restore([f, '--swap', '--accept-drop'], { FAKE_NO_MV: '1' });
    expect(r).toMatchObject({ code: 1, out: expect.stringContaining('left stopped') as unknown });
    expect(existsSync(`${dir}/systemctl.log`) && readFileSync(`${dir}/systemctl.log`, 'utf8')).not.toContain('start');
    expect(() => openDb(dbFile)).toThrow('restore was cut off');
    expect(existsSync(dbFile)).toBe(false);
    expect(restore([f, '--swap', '--accept-drop'])).toMatchObject({ code: 0 });
    expect(count(dbFile)).toBe(2);
    openDb(dbFile).close();
  });

  it('saves that are still in a -wal count: of a plain backup file, and of the live database that is put aside', () => {
    /** A database as a power cut leaves it: `n` accounts, the last 2 only in the -wal. */
    const cut = (to: string, n: number): void => {
      const f = `${dir}/cut.sqlite`;
      fill(f, n - 2);
      const db = openDb(f);
      for (let i = 0; i < 2; i++) db.prepare('INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES (?, ?, 1, 1, 1)').run(`w${i}`, 'x');
      for (const x of ['', '-wal']) writeFileSync(to + x, readFileSync(f + x));
      db.close();
      rmSync(f);
      expect(statSync(`${to}-wal`).size).toBeGreaterThan(0);
    };
    mkdirSync(`${dir}/data`);
    cut(dbFile, 6);
    cut(`${backups}/plain.sqlite`, 8);
    expect(restore([`${backups}/plain.sqlite`, '--swap'])).toMatchObject({ code: 0, out: expect.stringContaining('backup: 8 accounts') as unknown });
    expect(count(dbFile)).toBe(8);
    expect(count(aside('before-restore-'))).toBe(6);
    expect(existsSync(`${backups}/plain.sqlite-wal`)).toBe(true); // the backup itself is only read
  });

  it('a broken database and its -wal are never apart without the mark that keeps the server from starting', () => {
    mkdirSync(`${dir}/data`);
    writeFileSync(dbFile, 'garbage');
    writeFileSync(`${dbFile}-wal`, 'its wal');
    const f = put('pb-20261201-030000.sqlite.gz', archive(2));
    const r = restore([f, '--swap', '--accept-drop'], { FAKE_HEALTHY_FROM: '2' }); // there and back again
    expect(r.out).toContain('runs on the old database again');
    expect(readFileSync(`${dir}/swap.log`, 'utf8').trim().split('\n')).toEqual(['whole', 'marked', 'whole', 'marked', 'wal-marked']);
    expect([readFileSync(dbFile, 'utf8'), readFileSync(`${dbFile}-wal`, 'utf8')]).toEqual(['garbage', 'its wal']);
    expect(existsSync(`${dbFile}.swapping`)).toBe(false);
    // The power went in between: the server and the backup refuse, a new restore needs --accept-drop and clears the mark.
    writeFileSync(`${dbFile}.swapping`, '/kept/here');
    expect(() => openDb(dbFile)).toThrow('restore was cut off');
    expect(backup().out).toContain('/kept/here');
    expect(restore([f, '--swap'])).toMatchObject({ code: 1, out: expect.stringContaining('/kept/here') as unknown });
    expect(restore([f, '--swap', '--accept-drop'], { FAKE_NO_MV: '1' }).out).toContain('left stopped');
    expect(readFileSync(`${dbFile}.swapping`, 'utf8')).toBe('/kept/here');
    expect(restore([f, '--swap', '--accept-drop'], { FAKE_HEALTHY_FROM: '99' }).out).toContain('restored one stays in place'); // never back to half a database
    expect(count(dbFile)).toBe(2);
    expect(existsSync(`${dbFile}.swapping`)).toBe(false);
  });

  it('needs-server: a change in tools/ops alone deploys the server, a client change does not', () => {
    const git = (...a: string[]): string => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).stdout.trim();
    const commit = (f: string): string => {
      mkdirSync(join(dir, f, '..'), { recursive: true });
      writeFileSync(join(dir, f), String(Math.random()));
      git('add', f);
      git('commit', '-qm', f);
      return git('rev-parse', 'HEAD');
    };
    git('init', '-q');
    const a = commit('server/a.ts');
    const b = commit('client/a.ts');
    const c = commit('tools/ops/backup-db.sh');
    const need = (from: string, to: string): string => spawnSync(BASH, [`${REPO}/tools/ops/needs-server.sh`, from, to], { cwd: dir, encoding: 'utf8' }).stdout.trim();
    expect([need(a, b), need(b, c), need('', c)]).toEqual(['0', '1', '1']);
  });

  it('deploy.sh: only the new commit on /api/health is a good server step', () => {
    const remote = /<<'REMOTE'\n([\s\S]*?)\nREMOTE\n/.exec(readFileSync(`${REPO}/tools/deploy.sh`, 'utf8').replaceAll('\r\n', '\n'))![1]!;
    mkdirSync(`${dir}/data`);
    writeFileSync(`${dir}/remote.sh`, remote.replaceAll('/opt/pocketbarrel', `${dir}/opt`).replaceAll('/etc/pocketbarrel.env', `${dir}/none`).replaceAll('/var/lib/pocketbarrel', `${dir}/data`));
    mkdirSync(`${dir}/opt/releases/r1`, { recursive: true });
    const step = (build: string, env = {}): ReturnType<typeof run> => run(`${dir}/remote.sh`, [`${dir}/opt/releases/r1`, 'a'.repeat(40)], { FAKE_HEALTH: JSON.stringify({ ok: true, build }), ...env });
    // A release is there already and the backup fails: nothing is switched. (readlink stands in: Windows makes no real links here.)
    const readlink = `${dir}/bin/readlink`;
    writeFileSync(readlink, `#!/usr/bin/env bash\necho "${dir}/opt/releases/r1"\n`, { mode: 0o755 });
    expect(step('a'.repeat(40), { FAKE_NO_BACKUP: '1' })).toMatchObject({ code: 1, out: expect.stringContaining('NOT switched') as unknown });
    expect(readFileSync(`${dir}/systemctl.log`, 'utf8').trim()).toBe('backup');
    // A restore runs: the backup may be made, the server is not touched.
    rmSync(`${dir}/systemctl.log`);
    expect(step('a'.repeat(40), { FAKE_LOCKED: '1' })).toMatchObject({ code: 1, out: expect.stringContaining('NOT switched') as unknown });
    expect(readFileSync(`${dir}/systemctl.log`, 'utf8').trim()).toBe('backup');
    expect(step('b'.repeat(40))).toMatchObject({ code: 1, out: expect.stringContaining('the previous release answers again') as unknown });
    rmSync(readlink);
    expect(step('a'.repeat(40)).code).toBe(0);
    expect(step('b'.repeat(40))).toMatchObject({ code: 1, out: expect.stringContaining('does not answer with build') as unknown });
  });
});
