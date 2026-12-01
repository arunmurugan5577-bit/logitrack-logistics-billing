-- LogiTrack database setup (example). Copy to setup-db.sql, choose a strong password, then run once:
--   psql -U postgres -h localhost -d postgres -f setup-db.sql
-- Put the same password in backend/application-local.yml (see application-local.example.yml).
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'logitrack') THEN
    CREATE ROLE logitrack LOGIN PASSWORD 'CHANGE_ME';
  END IF;
END
$$;
SELECT 'CREATE DATABASE logitrack OWNER logitrack ENCODING ''UTF8'''
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'logitrack')\gexec
GRANT ALL PRIVILEGES ON DATABASE logitrack TO logitrack;
