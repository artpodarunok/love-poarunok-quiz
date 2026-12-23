import { RequestError } from './leads.js';

export function createPersistence(env = process.env) {
  // Never instantiate the driver or attempt a connection until a validated request requires it.
  // No fallback store: an unavailable durable database must not become a successful lead.
  async function sqlClient() {
    const connection = env.PODARUNOK_DATABASE_URL || env.DATABASE_URL;
    if (!connection) throw new RequestError(503, 'storage_unavailable');
    const { neon } = await import('@neondatabase/serverless');
    return neon(connection);
  }
  return {
    async insert(lead) {
      const sql = await sqlClient();
      const rows = await sql`
        INSERT INTO podarunok_quiz_leads
          (request_id, product, occasion, priority, name, phone, contact_method, consent)
        VALUES (${lead.requestId}, ${lead.product}, ${lead.occasion}, ${lead.priority},
          ${lead.name}, ${lead.phone}, ${lead.contactMethod}, ${lead.consent})
        ON CONFLICT (request_id) DO NOTHING
        RETURNING request_id`;
      if (rows.length === 1) return { duplicate: false };
      // Separate statement sees a conflicting write after PostgreSQL waits for its transaction.
      const existing = await sql`
        SELECT product, occasion, priority, name, phone, contact_method, consent
        FROM podarunok_quiz_leads WHERE request_id = ${lead.requestId}`;
      if (existing.length !== 1) throw new RequestError(503, 'storage_unavailable');
      const row = existing[0];
      const same = ['product', 'occasion', 'priority', 'name', 'phone', 'consent']
        .every(key => row[key] === lead[key]) && row.contact_method === lead.contactMethod;
      if (!same) throw new RequestError(409, 'request_conflict');
      return { duplicate: true };
    },
    async list() {
      const sql = await sqlClient();
      return sql`
        SELECT request_id AS "requestId", created_at AS "createdAt", product, occasion,
          priority, name, phone, contact_method AS "contactMethod", consent
        FROM podarunok_quiz_leads
        ORDER BY created_at DESC, request_id DESC LIMIT 200`;
    },
  };
}
