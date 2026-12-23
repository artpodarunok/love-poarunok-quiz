import { RequestError, parseJson, validateLead, jsonResponse, methodNotAllowed } from '../lib/leads.js';
import { createPersistence } from '../lib/persistence.js';

export function createLeadsHandler({ persistence = createPersistence() } = {}) {
  return async function handler(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST');
    try {
      const lead = validateLead(await parseJson(req));
      const result = await persistence.insert(lead);
      if (!result || typeof result.duplicate !== 'boolean') throw new RequestError(503, 'storage_unavailable');
      return jsonResponse(res, result.duplicate ? 200 : 201, { ok: true, duplicate: result.duplicate });
    } catch (error) {
      // Do not expose driver errors, credentials, full payloads, or personal data.
      if (error instanceof RequestError) return jsonResponse(res, error.status, { ok: false, error: error.code });
      return jsonResponse(res, 503, { ok: false, error: 'storage_unavailable' });
    }
  };
}
export default createLeadsHandler();
