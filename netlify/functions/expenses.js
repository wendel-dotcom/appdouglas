import { ensureSchema, getSql, handleError, monthRange, readJson, requireAuth, response } from './_utils.js';
import crypto from 'node:crypto';

function cleanExpense(body) {
  const establishment = String(body.establishment || '').trim();
  const categoryId = String(body.categoryId || body.category_id || '').trim();
  const amount = Number(body.amount);
  const spentAt = String(body.spentAt || body.spent_at || '').trim();
  const paymentMethod = String(body.paymentMethod || body.payment_method || 'Outros').trim();
  const notes = String(body.notes || '').trim();

  if (!establishment) throw Object.assign(new Error('Informe o estabelecimento.'), { statusCode: 400 });
  if (!categoryId) throw Object.assign(new Error('Informe a categoria.'), { statusCode: 400 });
  if (!Number.isFinite(amount) || amount < 0) throw Object.assign(new Error('Informe um valor valido.'), { statusCode: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(spentAt)) throw Object.assign(new Error('Informe uma data valida.'), { statusCode: 400 });

  return { establishment, categoryId, amount, spentAt, paymentMethod, notes };
}

export async function handler(event) {
  try {
    await ensureSchema();
    const userId = requireAuth(event);
    const sql = getSql();

    if (event.httpMethod === 'GET') {
      const params = event.queryStringParameters || {};
      const { start, endExclusive } = monthRange(params.month);
      const rows = await sql`
        select e.id, e.establishment, e.category_id, c.name as category_name, c.color as category_color,
               e.amount::float as amount, e.spent_at, e.payment_method, e.notes, e.created_at, e.updated_at
        from app_expenses e
        join app_categories c on c.id = e.category_id
        where e.user_id = ${userId}
          and e.spent_at >= ${start}::date
          and e.spent_at < ${endExclusive}::date
        order by e.spent_at desc, e.created_at desc
      `;
      return response(200, { expenses: rows });
    }

    if (event.httpMethod === 'POST') {
      const data = cleanExpense(await readJson(event));
      const id = crypto.randomUUID();
      const [expense] = await sql`
        insert into app_expenses (id, user_id, establishment, category_id, amount, spent_at, payment_method, notes)
        values (${id}, ${userId}, ${data.establishment}, ${data.categoryId}, ${data.amount}, ${data.spentAt}, ${data.paymentMethod}, ${data.notes})
        returning id, establishment, category_id, amount::float as amount, spent_at, payment_method, notes, created_at, updated_at
      `;
      return response(201, { expense });
    }

    if (event.httpMethod === 'PUT') {
      const body = await readJson(event);
      const id = String(body.id || '').trim();
      if (!id) return response(400, { error: 'ID do gasto nao informado.' });
      const data = cleanExpense(body);
      const [expense] = await sql`
        update app_expenses
        set establishment = ${data.establishment}, category_id = ${data.categoryId}, amount = ${data.amount},
            spent_at = ${data.spentAt}, payment_method = ${data.paymentMethod}, notes = ${data.notes}, updated_at = now()
        where id = ${id} and user_id = ${userId}
        returning id, establishment, category_id, amount::float as amount, spent_at, payment_method, notes, created_at, updated_at
      `;
      if (!expense) return response(404, { error: 'Gasto nao encontrado.' });
      return response(200, { expense });
    }

    if (event.httpMethod === 'DELETE') {
      const id = String((event.queryStringParameters || {}).id || '').trim();
      if (!id) return response(400, { error: 'ID do gasto nao informado.' });
      await sql`delete from app_expenses where id = ${id} and user_id = ${userId}`;
      return response(200, { ok: true });
    }

    return response(405, { error: 'Metodo nao permitido.' });
  } catch (error) {
    return handleError(error);
  }
}
