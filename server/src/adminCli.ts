// Usage on the VPS (env from /etc/pocketbarrel.env, run as the pocketbarrel user from /opt/pocketbarrel/current):
//   node --import tsx server/src/adminCli.ts set-password <username>     (the new password on stdin)
//   node --import tsx server/src/adminCli.ts ban <username> <days> <reason...>
//   node --import tsx server/src/adminCli.ts unban <username>
//   node --import tsx server/src/adminCli.ts delete-user <username> --yes
//   node --import tsx server/src/adminCli.ts cleanup-guests [days] [--dry-run]   (L8: guests without play for `days` days, default PB_GUEST_INACTIVE_DAYS)
//   node --import tsx server/src/adminCli.ts tester <username> on|off        (S0 online test: the tester gate; 'testers' lists them)
//   node --import tsx server/src/adminCli.ts flag <PB_WS|PB_PRESENCE|PB_CHAT|PB_POUCH|PB_TRADE> on|off|env   (runtime switch; env = drop the row)
//   node --import tsx server/src/adminCli.ts flags                            (every flag: env, table, effective)
// A password is read from stdin (one line, never from argv, so it stays out of the process list and shell history).
import { createInterface } from 'node:readline';
import { deleteAccount, setBan, setPassword } from './admin.ts';
import { loadConfig } from './config.ts';
import { openDb } from './db.ts';
import { isServerFlag } from './flagNames.ts';
import { listFlags, setFlag } from './flags.ts';
import { cleanupGuests, countGuests, expiredGuests } from './guests.ts';
import { listTesters, setTester } from './testers.ts';

const [cmd, username, ...rest] = process.argv.slice(2);
const usage = (): never => {
  console.error('usage: adminCli.ts set-password <username> | ban <username> <days> <reason> | unban <username> | delete-user <username> --yes | cleanup-guests [days] [--dry-run] | tester <username> on|off | testers | flag <name> on|off|env | flags');
  process.exit(2);
};
const config = loadConfig();

if (cmd === 'cleanup-guests') {
  const args = [username, ...rest].filter((a): a is string => typeof a === 'string');
  const dry = args.includes('--dry-run');
  const dayArg = args.find((a) => a !== '--dry-run');
  const days = dayArg === undefined ? config.guestInactiveDays : Number(dayArg);
  if (!Number.isInteger(days) || days < 1 || days > 3650) usage();
  const db = openDb(config.dbPath);
  const now = Date.now();
  const total = countGuests(db);
  const n = dry ? expiredGuests(db, now, days).length : cleanupGuests(db, now, days);
  db.close();
  console.log(dry ? `${n} of ${total} guests have not played for ${days} days (dry run, nothing removed)` : `${n} of ${total} guests removed with their saves (no play for ${days} days)`);
  process.exit(0);
}
if (cmd === 'flags' || cmd === 'testers') {
  const db = openDb(config.dbPath);
  if (cmd === 'flags') for (const f of listFlags(db, config.flagEnv)) console.log(`${f.name.padEnd(12)} ${f.on ? 'ON ' : 'off'}  (env ${f.env ? 'on' : 'off'}, table ${f.table === null ? '-' : f.table ? 'on' : 'off'})`);
  else console.log(listTesters(db).join(String.fromCharCode(10)) || '(no testers)');
  db.close();
  process.exit(0);
}
if (cmd === 'flag') {
  const value = rest[0];
  const name = isServerFlag(username) ? username : usage();
  if (value !== 'on' && value !== 'off' && value !== 'env') usage();
  const db = openDb(config.dbPath);
  setFlag(db, name, value === 'env' ? null : value === 'on', 'adminCli', Date.now());
  const now = listFlags(db, config.flagEnv).find((f) => f.name === username);
  db.close();
  console.log(`${username} is now ${now?.on ? 'ON' : 'off'}`);
  process.exit(0);
}
if (!username) usage();

const fail = (error: string): never => {
  console.error(`failed: ${error}`);
  process.exit(1);
};

if (cmd === 'set-password') {
  const rl = createInterface({ input: process.stdin });
  const line = await new Promise<string>((res) => {
    rl.once('line', res);
    rl.once('close', () => res(''));
  });
  rl.close();
  const db = openDb(config.dbPath);
  const r = await setPassword(db, username, line, config.bcryptCost);
  db.close();
  if (!r.ok) fail(r.error);
  console.log(`password set for ${username}; all sessions ended`);
} else if (cmd === 'ban' || cmd === 'unban') {
  const days = cmd === 'unban' ? 0 : Number(rest[0]);
  const db = openDb(config.dbPath);
  const r = setBan(db, username, days, rest.slice(1).join(' '), Date.now());
  db.close();
  if (!r.ok) fail(r.error);
  else console.log(r.until === null ? `${username} unbanned` : `${username} banned until ${new Date(r.until).toISOString()}; all sessions ended`);
} else if (cmd === 'delete-user') {
  if (rest[0] !== '--yes') usage();
  const db = openDb(config.dbPath);
  const r = deleteAccount(db, username);
  db.close();
  if (!r.ok) fail(r.error);
  console.log(`${username} deleted with its save, backups and shared rooms`);
} else if (cmd === 'tester') {
  if (rest[0] !== 'on' && rest[0] !== 'off') usage();
  const db = openDb(config.dbPath);
  const r = setTester(db, username, rest[0] === 'on');
  db.close();
  if (!r.ok) fail(r.error);
  console.log(`${username} tester ${rest[0]}`);
} else usage();
