import { RequestError, parseJson, validateLead, jsonResponse, methodNotAllowed } from '../lib/leads.js';
import { createPersistence } from '../lib/persistence.js';
import { createTelegram } from '../lib/telegram.js';

export function createLeadsHandler({ persistence = createPersistence(), telegram = createTelegram(), onNotificationFailure = code => console.warn('quiz_telegram_notification:',code) } = {}) {
  return async function handler(req, res) {
    if (req.method !== 'POST') return methodNotAllowed(res, 'POST');
    try {
      const lead = validateLead(await parseJson(req));
      const result = await persistence.insert(lead);
      if (!result || typeof result.duplicate !== 'boolean') throw new RequestError(503, 'storage_unavailable');
      // Save first. Telegram is secondary: delivery trouble must never lose a saved lead,
      // and a normalized retry must not generate a second message for the same request.
      if (!result.duplicate) {
        try {
          const notification = await telegram.notify(lead);
          if (notification?.sent !== true && notification?.code !== 'telegram_disabled')
            onNotificationFailure('delivery_failed');
        } catch { try { onNotificationFailure('delivery_failed'); } catch {} }
      }
      return jsonResponse(res, result.duplicate ? 200 : 201, { ok: true, duplicate: result.duplicate });
    } catch (error) {
      // Do not expose driver errors, credentials, full payloads, or personal data.
      if (error instanceof RequestError) return jsonResponse(res, error.status, { ok: false, error: error.code });
      return jsonResponse(res, 503, { ok: false, error: 'storage_unavailable' });
    }
  };
}
export default createLeadsHandler();
