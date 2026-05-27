import { ensureSchema, getSql, handleError, monthRange, requireAuth, response } from './_utils.js';

export async function handler(event) {
  try {
    await ensureSchema();
    const userId = requireAuth(event);
    const params = event.queryStringParameters || {};
    const { month, start, endExclusive } = monthRange(params.month);
    const sql = getSql();

    const [summary] = await sql`
      select coalesce(sum(amount), 0)::float as total,
             count(*)::int as count,
             coalesce(max(amount), 0)::float as max_expense,
             coalesce(avg(amount), 0)::float as avg_expense
      from app_expenses
      where user_id = ${userId}
        and spent_at >= ${start}::date
        and spent_at < ${endExclusive}::date
    `;

    const byCategory = await sql`
      select c.id, c.name, c.color, coalesce(sum(e.amount), 0)::float as total, count(e.id)::int as count
      from app_categories c
      left join app_expenses e on e.category_id = c.id
        and e.user_id = ${userId}
        and e.spent_at >= ${start}::date
        and e.spent_at < ${endExclusive}::date
      where c.user_id = ${userId}
      group by c.id, c.name, c.color
      having coalesce(sum(e.amount), 0) > 0
      order by total desc
    `;

    const byDay = await sql`
      select spent_at, sum(amount)::float as total, count(*)::int as count
      from app_expenses
      where user_id = ${userId}
        and spent_at >= ${start}::date
        and spent_at < ${endExclusive}::date
      group by spent_at
      order by spent_at asc
    `;

    const byPayment = await sql`
      select payment_method, sum(amount)::float as total, count(*)::int as count
      from app_expenses
      where user_id = ${userId}
        and spent_at >= ${start}::date
        and spent_at < ${endExclusive}::date
      group by payment_method
      order by total desc
    `;

    const topExpenses = await sql`
      select e.id, e.establishment, e.amount::float as amount, e.spent_at, c.name as category_name
      from app_expenses e
      join app_categories c on c.id = e.category_id
      where e.user_id = ${userId}
        and e.spent_at >= ${start}::date
        and e.spent_at < ${endExclusive}::date
      order by e.amount desc
      limit 5
    `;

    return response(200, { month, summary, byCategory, byDay, byPayment, topExpenses });
  } catch (error) {
    return handleError(error);
  }
}
