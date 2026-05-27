-- Este schema tambem e criado automaticamente pelas Netlify Functions.
-- Use manualmente no Postgres apenas se quiser conferir ou inicializar fora da aplicacao.

create table if not exists app_categories (
  id text primary key,
  user_id text not null,
  name text not null,
  color text default '#64748b',
  created_at timestamptz not null default now(),
  unique(user_id, name)
);

create table if not exists app_expenses (
  id text primary key,
  user_id text not null,
  establishment text not null,
  category_id text not null references app_categories(id) on delete restrict,
  amount numeric(12,2) not null check (amount >= 0),
  spent_at date not null,
  payment_method text default 'Outros',
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_app_expenses_user_date on app_expenses(user_id, spent_at desc);
