import { ensureSchema, getSql, handleError, readJson, requireAuth, response } from './_utils.js';
import crypto from 'node:crypto';

export async function handler(event) {
  try {
    await ensureSchema();
    const userId = requireAuth(event);
    const sql = getSql();

    if (event.httpMethod === 'GET') {
      const rows = await sql`
        select id, name, color, created_at
        from app_categories
        where user_id = ${userId}
        order by name asc
      `;
      return response(200, { categories: rows });
    }

    if (event.httpMethod === 'POST') {
      const body = await readJson(event);
      const name = String(body.name || '').trim();
      if (!name) return response(400, { error: 'Informe o nome da categoria.' });
      const color = body.color || '#64748b';
      const id = crypto.randomUUID();
      const [category] = await sql`
        insert into app_categories (id, user_id, name, color)
        values (${id}, ${userId}, ${name}, ${color})
        returning id, name, color, created_at
      `;
      return response(201, { category });
    }

    return response(405, { error: 'Metodo nao permitido.' });
  } catch (error) {
    return handleError(error);
  }
}
