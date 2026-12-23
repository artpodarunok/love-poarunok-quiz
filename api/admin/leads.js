import { RequestError, isAdminAuthorized, jsonResponse, methodNotAllowed } from '../../lib/leads.js';
import { createPersistence } from '../../lib/persistence.js';

export function createAdminHandler({ persistence = createPersistence(), env = process.env } = {}) {
  return async function handler(req, res) {
    if (req.method !== 'GET') return methodNotAllowed(res, 'GET');
    // No query or cookie token: credentials stay in the Authorization header.
    if (!isAdminAuthorized(req.headers?.authorization, env.ADMIN_TOKEN)) {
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
