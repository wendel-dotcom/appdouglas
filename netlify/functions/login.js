import { checkLogin, ensureSchema, handleError, readJson, response, signSession } from './_utils.js';

export async function handler(event) {
  try {
    if (event.httpMethod !== 'POST') return response(405, { error: 'Metodo nao permitido.' });
    await ensureSchema();
    const { username, password } = await readJson(event);
    const ok = await checkLogin(username, password);
    if (!ok) return response(401, { error: 'Usuario ou senha invalidos.' });
    return response(200, {
      token: signSession('Douglas'),
      user: { name: 'Douglas' }
    });
  } catch (error) {
    return handleError(error);
  }
}
