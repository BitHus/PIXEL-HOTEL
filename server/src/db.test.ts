// A failed deploy runs the previous release on the newer database (tools/deploy.sh): every migration from 5 on may only add.
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { migrate, SCHEMA_VERSION, type Db } from './db.ts';

type Column = { name: string; type: string; notnull: number; dflt_value: string | null; pk: number };
function shape(db: Db): Map<string, Column> {
  const out = new Map<string, Column>();
  const tables = db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[];
  for (const t of tables) for (const c of db.prepare('SELECT name, type, "notnull", dflt_value, pk FROM pragma_table_info(?)').all(t.name) as Column[]) out.set(`${t.name}.${c.name}`, c);
  return out;
}

describe('migrations only add', () => {
  it('an older release finds every table and column as it was, and its inserts still fit', () => {
    const db = new Database(':memory:');
    migrate(db, 4);
    db.exec("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES ('Alice', 'x', 1, 1, 1); INSERT INTO saves VALUES (1, 1, 1, 1, x'00')");
    for (let v = 5; v <= SCHEMA_VERSION; v++) {
      const before = shape(db);
      migrate(db, v);
      const after = shape(db);
      const tables = new Set([...before.keys()].map((k) => k.split('.')[0]));
      for (const [k, c] of before) expect(after.get(k), `migration ${v}: ${k}`).toEqual(c);
      for (const [k, c] of after) if (!before.has(k) && tables.has(k.split('.')[0])) expect(c.notnull === 0 || c.dflt_value !== null, `migration ${v}: ${k} needs a default`).toBe(true);
    }
    expect(db.prepare('SELECT username FROM accounts JOIN saves ON account_id = id').all()).toEqual([{ username: 'Alice' }]);
    db.close();
  });
});
