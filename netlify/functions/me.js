import { handleError, requireAuth, response } from './_utils.js';

export async function handler(event) {
  try {
    const userId = requireAuth(event);
    return response(200, { user: { name: userId } });
  } catch (error) {
    return handleError(error);
  }
}
