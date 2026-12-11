// One small database layer.
//
// Everything in the app talks to this interface instead of to a binding, so the
// storage can be swapped without touching routes or libraries:
//
//   const db = database(env);
//   await db.prepare("SELECT 1 AS x").first();
//   await db.prepare("UPDATE members SET stamps=stamps+1 WHERE id=?").bind(id).run();
//   await db.prepare("SELECT id FROM members").all();     // {results:[...]}
//   await db.prepare("SELECT id FROM members").raw();      // [[...]]
//   await db.batch([db.prepare(...).bind(...), db.prepare(...).bind(...)]);
//   await db.columns("members");                           // ["id","secret",...]
//   await db.exec("ALTER TABLE ...");                      // DDL, no rows
//
// Today the only driver wired is Cloudflare D1 (SQLite). postgresAdapter() is
// the seam for Postgres: pass it a query function from `pg` (or Hyperdrive) and
// it exposes the same interface. DEPLOY.md lists the SQL differences to check
// when moving: `?` vs `$1` placeholders, PRAGMA vs information_schema, and
// SQLite's permissive types.

function wrapD1(statement) {
  return {
    statement,
    bind: (...args) => wrapD1(statement.bind(...args)),
    first: () => statement.first(),
    all: () => statement.all(),
    run: () => statement.run(),
    raw: () => statement.raw(),
  };
}

function d1Adapter(binding) {
  return {
    driver: "d1",
    prepare: sql => wrapD1(binding.prepare(sql)),
    batch: statements => binding.batch(statements.map(item => item.statement ?? item)),
    async exec(sql) {
      await binding.prepare(sql).run();
    },
    async columns(table) {
      try {
        const result = await binding.prepare("PRAGMA table_info(" + table + ")").all();
        return (result?.results || []).map(row => row.name);
      } catch {
        return [];
      }
    },
  };
}

// Swap-in Postgres driver. `query(sql, params)` must resolve to
// { rows, rowCount } like node-postgres. Statements are rewritten from the
// SQLite `?` placeholder to `$1..$n`, which is safe for this app's SQL because
// no literal in it contains a question mark.
export function postgresAdapter(query) {
  const rewrite = sql => {
    let index = 0;
    return sql.replace(/\?/g, () => "$" + ++index);
  };
  const run = async (sql, args) => {
    const result = await query(rewrite(sql), args);
    return { success: true, meta: { changes: result.rowCount ?? 0 } };
  };
  const make = (sql, args) => ({
    statement: { sql, args },
    bind: (...next) => make(sql, next),
    first: async () => (await query(rewrite(sql), args)).rows[0] ?? null,
    all: async () => ({ results: (await query(rewrite(sql), args)).rows }),
    run: () => run(sql, args),
    raw: async () => (await query(rewrite(sql), args)).rows.map(row => Object.values(row)),
  });
  return {
    driver: "postgres",
    prepare: sql => make(sql, []),
    async batch(statements) {
      const results = [];
      for (const item of statements) {
        const { sql, args } = item.statement;
        results.push(await run(sql, args));
      }
      return results;
    },
    async exec(sql) {
      await query(sql, []);
    },
    async columns(table) {
      const result = await query(
        "SELECT column_name FROM information_schema.columns WHERE table_name=$1",
        [table]
      );
      return result.rows.map(row => row.column_name);
    },
  };
}

export function database(env) {
  if (env.DB) return d1Adapter(env.DB);
  if (env.PG_QUERY) return postgresAdapter(env.PG_QUERY);
  throw new Error("No database configured: bind DB (D1) or PG_QUERY (Postgres)");
}
