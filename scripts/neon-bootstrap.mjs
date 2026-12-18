// Print a transaction for the Neon SQL editor when direct PostgreSQL is blocked.
// Only for a fresh database. Use prisma migrate deploy for subsequent releases.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'

const root = new URL('../apps/api/prisma/migrations/', import.meta.url)
const dirs = readdirSync(root, { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
if (!dirs.length || dirs.some(name => !/^\d+_\w+$/.test(name))) throw Error('Unexpected migrations')
const steps = dirs.map(name => {
  const sql = readFileSync(new URL(name + '/migration.sql', root), 'utf8')
  if (/^\s*(?:BEGIN|COMMIT|ROLLBACK)\s*;/im.test(sql)) throw Error('Nested transaction in ' + name)
  const checksum = createHash('sha256').update(sql).digest('hex')
  return `${sql}
INSERT INTO public._prisma_migrations
(id,checksum,migration_name,finished_at,applied_steps_count)
VALUES (gen_random_uuid()::text,'${checksum}','${name}',clock_timestamp(),1);`
})
console.log(`BEGIN;
SET LOCAL search_path = public;
DO $guard$
BEGIN
 IF current_database() <> 'neondb' OR EXISTS (SELECT FROM pg_tables WHERE schemaname='public')
 THEN RAISE EXCEPTION 'Expected an empty neondb'; END IF;
END $guard$;
CREATE TABLE public._prisma_migrations (
 id varchar(36) PRIMARY KEY, checksum varchar(64) NOT NULL, finished_at timestamptz,
 migration_name varchar(255) NOT NULL, logs text, rolled_back_at timestamptz,
 started_at timestamptz NOT NULL DEFAULT now(), applied_steps_count integer NOT NULL DEFAULT 0
);
${steps.join('\n')}
COMMIT;
SELECT count(*) AS completed_migrations,
 (SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations') AS app_tables
FROM public._prisma_migrations WHERE finished_at IS NOT NULL;`)
