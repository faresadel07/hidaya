export type Row = Record<string, unknown>
export interface Db {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>
}

/** Every statement is idempotent, so it can run on each cold start. */
export const SCHEMA: readonly string[] = [
  `create table if not exists users (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 1 and 24),
    hue int not null default 210,
    token_hash text not null unique,
    invite text not null unique,
    tz text not null default 'Asia/Amman',
    created_at timestamptz not null default now()
  )`,
  `create table if not exists friendships (
    a uuid not null references users(id) on delete cascade,
    b uuid not null references users(id) on delete cascade,
    tz text not null,
    created_at timestamptz not null default now(),
    primary key (a, b),
    check (a < b)
  )`,
  `create index if not exists friendships_b on friendships (b)`,
  `create table if not exists messages (
    id uuid primary key,
    sender uuid not null references users(id) on delete cascade,
    recipient uuid not null references users(id) on delete cascade,
    ref text not null,
    day text not null,
    reaction text,
    read_at timestamptz,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists messages_pair on messages (sender, recipient, created_at desc)`,
  `create index if not exists messages_unread on messages (recipient) where read_at is null`,
  `create table if not exists push_subscriptions (
    endpoint text primary key,
    user_id uuid not null references users(id) on delete cascade,
    p256dh text not null,
    auth text not null,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists push_user on push_subscriptions (user_id)`,
  `create table if not exists rate_limits (
    key text not null,
    bucket bigint not null,
    hits int not null default 1,
    primary key (key, bucket)
  )`,
]

export async function migrate(db: Db): Promise<void> {
  for (const statement of SCHEMA) await db.query(statement)
}
