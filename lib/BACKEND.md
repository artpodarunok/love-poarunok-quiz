# Podarunok quiz backend

The Vercel Node functions are independent of SolarHub and of the existing two picture websites.

## Deployment
- Node 20+ (Node 24 tested locally), module package type and runtime dependency `@neondatabase/serverless`.
- Set `PODARUNOK_DATABASE_URL` (Vercel integration prefix) or `DATABASE_URL` to a separate production PostgreSQL database connection string. Apply `migrations/001_podarunok_quiz_leads.sql` to that database once. The schema is isolated by table name and migration does not remove or alter existing records. Avoid using another product's database.
- Set a random, server-only `ADMIN_TOKEN` of at least 32 bytes; never store these values in the repository, Vercel client-visible variables, local storage, or frontend bundles.
- Keep `/api/*` handled by Vercel functions, not a SPA rewrite. No automatic migration or notification side effects.
- Successful storage has not been verified on a live database by local mock tests.

## Public API
POST `/api/leads` with Content-Type application/json (limit 8 KiB), valid form data and UUIDv4 requestId generated in browser once per submission intent. Phone is normalized to +380 followed by 9 digits. Required keys: product, occasion, priority, name, phone, contactMethod, consent=true, requestId. The successful response intentionally contains no customer data: `{ok:true,duplicate:false}` first submission (201), same normalized retry `duplicate:true` (200). Reusing ID with changed content returns HTTP409. A storage failure or missing database returns HTTP503; the frontend must not show a thank-you success screen for failures. Retain the same ID for unchanged retries.

## Owner access
GET `/api/admin/leads`, Authorization: Bearer <server-secret> or a signed HttpOnly Secure SameSite=Strict 30-day session cookie issued by POST /api/admin/session. DELETE /api/admin/session clears the cookie. Rotating ADMIN_TOKEN invalidates sessions. Returns up to the newest 200 lead records, non-cacheable. Do not include authorization or customer details in URLs or analytics. The /leads page contains no embedded credential or lead data, which is fetched only on authorization. Until configured securely this endpoint rejects all access. Treat returned data as confidential and follow applicable retention requirements.

Local tests: `node --test tests/backend.test.mjs`. No live lead is created.
