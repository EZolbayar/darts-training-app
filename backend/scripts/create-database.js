// Creates the role and the database that DATABASE_URL (.env) names, on the
// PostgreSQL server it points to, by signing in as a superuser ("postgres" by
// default, or PG_ADMIN_USER). The superuser's password comes from PGPASSWORD
// or is asked for here; it is not stored. Safe to run again: an existing role
// gets the password from DATABASE_URL, an existing database is kept.
//
//   npm run db:create
import { env, exit, stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline';
import pg from 'pg';

try {
  process.loadEnvFile();
} catch {
  // No .env file: DATABASE_URL may come from the environment.
}

const url = URL.parse(env.DATABASE_URL ?? '');
if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.username || url.pathname.length < 2) {
  console.error('Set DATABASE_URL in .env first, e.g. postgres://darts:<password>@localhost:5432/darts');
  exit(1);
}
const role = decodeURIComponent(url.username);
const password = decodeURIComponent(url.password);
const database = decodeURIComponent(url.pathname.slice(1));
const admin = env.PG_ADMIN_USER ?? 'postgres';

const client = new pg.Client({
  host: url.hostname,
  port: Number(url.port || 5432),
  user: admin,
  password: env.PGPASSWORD ?? (await askHidden(`Password of the PostgreSQL user "${admin}": `)),
  database: 'postgres',
});

try {
  await client.connect();
  const roleId = client.escapeIdentifier(role);
  if (role !== admin) {
    const { rowCount } = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [role]);
    const verb = rowCount ? 'ALTER' : 'CREATE';
    await client.query(`${verb} ROLE ${roleId} LOGIN PASSWORD ${client.escapeLiteral(password)}`);
    console.log(rowCount ? `Role "${role}" exists: password updated.` : `Role "${role}" created.`);
  }
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
  if (rowCount) {
    console.log(`Database "${database}" exists: kept.`);
  } else {
    await client.query(`CREATE DATABASE ${client.escapeIdentifier(database)} OWNER ${roleId}`);
    console.log(`Database "${database}" created, owned by "${role}".`);
  }
  console.log('Done. Start the API with: npm run start:dev (it applies the migrations).');
} catch (error) {
  console.error(`Could not set up the database: ${error instanceof Error ? error.message : error}`);
  exit(1);
} finally {
  await client.end().catch(() => {});
}

/** Reads a line without echoing it: raw mode on a terminal, a plain line from a pipe. */
async function askHidden(question) {
  stdout.write(question);
  if (!stdin.isTTY) {
    const rl = createInterface({ input: stdin });
    try {
      for await (const line of rl) return line;
      return '';
    } finally {
      rl.close();
    }
  }
  stdin.setRawMode(true);
  stdin.setEncoding('utf8');
  stdin.resume();
  return new Promise((resolve) => {
    let value = '';
    const finish = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
    };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') {
          finish();
          return resolve(value);
        }
        if (ch === '\u0003') {
          finish();
          exit(130); // Ctrl+C
        }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    };
    stdin.on('data', onData);
  });
}
