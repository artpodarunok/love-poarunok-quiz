import { RequestError, isAdminAuthorized, jsonResponse, methodNotAllowed } from '../../lib/leads.js';
import { createPersistence } from '../../lib/persistence.js';
import { sessionAuthorized } from '../../lib/admin-session.js';

export function createAdminHandler({ persistence = createPersistence(), env = process.env } = {}) {
  return async function handler(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET');
    // The owner may use the original bearer credential or a server-signed, HttpOnly session.
    if (!isAdminAuthorized(req.headers?.authorization, env.ADMIN_TOKEN) && !sessionAuthorized(req.headers?.cookie, env.ADMIN_TOKEN)) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="Podarunok quiz leads"');
      return jsonResponse(res, 401, { ok: false, error: 'unauthorized' });
    }
    try {
      const leads = await persistence.list();
      if (!Array.isArray(leads)) throw new RequestError(503, 'storage_unavailable');
      return jsonResponse(res, 200, { ok: true, leads });
    } catch {
      return jsonResponse(res, 503, { ok: false, error: 'storage_unavailable' });
    }
  };
}
export default createAdminHandler();
