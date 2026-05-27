import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

const jsonHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store'
};

let sqlClient;
let schemaReady = false;

export function response(statusCode, body) {
  return { statusCode, headers: jsonHeaders, body: JSON.stringify(body) };
}

export async function readJson(event) {
  if (!event.body) return {};
  try {
    return JSON.parse(event.body);
  } catch {
    throw Object.assign(new Error('JSON invalido.'), { statusCode: 400 });
  }
}

export function getSql() {
  if (!process.env.DATABASE_URL) {
    throw Object.assign(new Error('DATABASE_URL nao configurado nas variaveis de ambiente.'), { statusCode: 500 });
  }
  if (!sqlClient) sqlClient = neon(process.env.DATABASE_URL);
  return sqlClient;
}

export async function ensureSchema() {
  if (schemaReady) return;
  const sql = getSql();

  await sql`
    create table if not exists app_categories (
      id text primary key,
      user_id text not null,
      name text not null,
      color text default '#64748b',
      created_at timestamptz not null default now(),
      unique(user_id, name)
    )
  `;

  await sql`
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
    )
  `;

  await sql`create index if not exists idx_app_expenses_user_date on app_expenses(user_id, spent_at desc)`;
  await seedCategories('Douglas');
  schemaReady = true;
}

async function seedCategories(userId) {
  const sql = getSql();
  const defaults = [
    ['cat-alimentacao', 'Alimentacao', '#ef4444'],
    ['cat-mercado', 'Mercado', '#f97316'],
    ['cat-transporte', 'Transporte', '#3b82f6'],
    ['cat-moradia', 'Moradia', '#8b5cf6'],
    ['cat-saude', 'Saude', '#14b8a6'],
    ['cat-lazer', 'Lazer', '#ec4899'],
    ['cat-educacao', 'Educacao', '#22c55e'],
    ['cat-assinaturas', 'Assinaturas', '#06b6d4'],
    ['cat-outros', 'Outros', '#64748b']
  ];
  for (const [id, name, color] of defaults) {
    await sql`
      insert into app_categories (id, user_id, name, color)
      values (${id}, ${userId}, ${name}, ${color})
      on conflict (id) do nothing
    `;
  }
}

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

export function signSession(userId) {
  const secret = process.env.SESSION_SECRET || 'troque-este-segredo-em-producao';
  const payload = {
    sub: userId,
    exp: Date.now() + 1000 * 60 * 60 * 12
  };
  const payloadText = JSON.stringify(payload);
  const signature = crypto.createHmac('sha256', secret).update(payloadText).digest('base64url');
  return `${base64url(payloadText)}.${signature}`;
}

export function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const secret = process.env.SESSION_SECRET || 'troque-este-segredo-em-producao';
  const [payload64, signature] = token.split('.');
  let payloadText;
  try {
    payloadText = Buffer.from(payload64, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const expected = crypto.createHmac('sha256', secret).update(payloadText).digest('base64url');
  const safeA = Buffer.from(signature || '');
  const safeB = Buffer.from(expected);
  if (safeA.length !== safeB.length || !crypto.timingSafeEqual(safeA, safeB)) return null;
  try {
    const payload = JSON.parse(payloadText);
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export function requireAuth(event) {
  const header = event.headers.authorization || event.headers.Authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const userId = verifySession(token);
  if (!userId) throw Object.assign(new Error('Sessao expirada ou invalida.'), { statusCode: 401 });
  return userId;
}

export async function checkLogin(username, password) {
  const configuredUser = process.env.APP_USERNAME || 'Douglas';
  if ((username || '').trim().toLowerCase() !== configuredUser.toLowerCase()) return false;

  const hash = process.env.APP_PASSWORD_HASH_BCRYPT;
  if (hash) return bcrypt.compare(password || '', hash);

  const configuredPassword = process.env.APP_PASSWORD || '021292';
  const a = Buffer.from(password || '');
  const b = Buffer.from(configuredPassword);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function normalizeMonth(month) {
  const now = new Date();
  const value = month && /^\d{4}-\d{2}$/.test(month) ? month : now.toISOString().slice(0, 7);
  return value;
}

export function monthRange(month) {
  const normalized = normalizeMonth(month);
  const [year, mon] = normalized.split('-').map(Number);
  const start = `${normalized}-01`;
  const next = new Date(Date.UTC(year, mon, 1));
  const nextMonth = next.toISOString().slice(0, 10);
  return { month: normalized, start, endExclusive: nextMonth };
}

export function handleError(error) {
  const status = error.statusCode || 500;
  return response(status, { error: error.message || 'Erro inesperado.' });
}
