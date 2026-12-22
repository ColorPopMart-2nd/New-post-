import pg from "pg";
const { Pool } = pg;

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30_000
});

export async function initDb() {
  await pool.query(`
    create table if not exists shops (
      shop text primary key,
      access_token text not null,
      scopes text not null,
      installed_at timestamptz not null default now()
    );
    create table if not exists agents (
      id bigserial primary key,
      shop text not null references shops(shop) on delete cascade,
      name text not null,
      role text not null,
      status text not null default 'paused' check (status in ('active','paused')),
      created_at timestamptz not null default now()
    );
    create table if not exists approvals (
      id bigserial primary key,
      shop text not null references shops(shop) on delete cascade,
      title text not null,
      action_type text not null,
      payload jsonb not null default '{}',
      risk text not null default 'medium',
      status text not null default 'pending',
      created_at timestamptz not null default now(),
      decided_at timestamptz
    );
    create table if not exists audit_log (
      id bigserial primary key,
      shop text not null,
      actor text not null,
      action text not null,
      details jsonb not null default '{}',
      created_at timestamptz not null default now()
    );
    create table if not exists agent_jobs (
      id bigserial primary key,
      shop text not null,
      job_type text not null,
      payload jsonb not null default '{}',
      status text not null default 'queued',
      attempts int not null default 0,
      run_at timestamptz not null default now(),
      created_at timestamptz not null default now()
    );
  `);
}
