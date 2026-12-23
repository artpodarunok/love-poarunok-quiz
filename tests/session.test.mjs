import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionHandler } from '../api/admin/session.js';
import { createAdminHandler } from '../api/admin/leads.js';
import { COOKIE_NAME, MAX_AGE, issueSession, sessionAuthorized } from '../lib/admin-session.js';
const secret='secret-'.repeat(8),env={ADMIN_TOKEN:secret};
const call=async(handler,method,headers={})=>{const h={};let body;const res={setHeader(k,v){h[k.toLowerCase()]=v},end(x){body=JSON.parse(x)}};await handler({method,headers},res);return {headers:h,body,status:res.statusCode}};
test('session issue, cookie flags, owner reload, invalid token and logout',async()=>{
  const s=createSessionHandler({env}),admin=createAdminHandler({env,persistence:{async list(){return []}}});
  assert.equal((await call(s,'POST',{authorization:'Bearer wrong'})).status,401);
  assert.equal((await call(s,'POST',{authorization:'Bearer '+secret,origin:'https://evil.example',host:'quiz.example','sec-fetch-site':'cross-site'})).status,403);
  const r=await call(s,'POST',{authorization:'Bearer '+secret,origin:'https://quiz.example',host:'quiz.example','sec-fetch-site':'same-origin'});
  assert.equal(r.status,200);let raw=r.headers['set-cookie'];assert.match(raw,/HttpOnly; SameSite=Strict$/);assert.match(raw,/Secure/);assert.match(raw,/Max-Age=2592000/);assert(!raw.includes(secret));
  const cookie=raw.split(';')[0];assert.equal((await call(admin,'GET',{cookie})).status,200);assert.equal((await call(admin,'GET',{cookie:cookie+'x'})).status,401);assert.equal((await call(admin,'GET',{})).status,401);
  const logout=await call(s,'DELETE',{origin:'https://quiz.example',host:'quiz.example','sec-fetch-site':'same-origin'});assert.equal(logout.status,200);assert.match(logout.headers['set-cookie'],/Max-Age=0/);
});
test('signed session expires, rejects duplicate/tampered cookies and rotated keys',()=>{const now=Date.now(),s=issueSession(secret,now),cookie=COOKIE_NAME+'='+s;assert(sessionAuthorized(cookie,secret,now));assert(!sessionAuthorized(cookie,secret,now+MAX_AGE*1000));assert(!sessionAuthorized(cookie,'another-secret-'.repeat(5),now));assert(!sessionAuthorized(cookie+'; '+cookie,secret,now));assert(!sessionAuthorized(cookie,undefined,now));});
