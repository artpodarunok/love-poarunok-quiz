import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createLeadsHandler } from '../api/leads.js';
import { createAdminHandler } from '../api/admin/leads.js';
import { createPersistence } from '../lib/persistence.js';
import { normalizeUaPhone, RequestError, MAX_BODY_BYTES } from '../lib/leads.js';

const token = 'A'.repeat(48);
const input = Object.freeze({
  product: 'paint_by_numbers', occasion: 'family', priority: 'quality',
  name: 'Ірина О’Коннор', phone: '+380 (67) 123-45-67', contactMethod: 'telegram',
  consent: true, requestId: 'e1379ab2-7690-4a24-bb84-b5af3e3d964e',
});
const json = {'content-type': 'application/json'};
const fake = () => {
  const rows = new Map();
  return {
    rows,
    async insert(lead) {
      if (rows.has(lead.requestId)) {
        if (JSON.stringify(rows.get(lead.requestId)) !== JSON.stringify(lead)) {
          throw new RequestError(409, 'request_conflict');
        }
        return { duplicate: true };
      }
      rows.set(lead.requestId, lead);
      return { duplicate: false };
    },
    async list() { return [...rows.values()]; },
  };
};
async function call(handler, { method = 'POST', headers = json, body, raw, url = '/api/leads' } = {}) {
  const req = raw === undefined ? {body} : Readable.from([raw]);
  Object.assign(req, { method, headers, url });
  const responseHeaders = {};
  const res = { statusCode: 0, setHeader(k,v) {responseHeaders[k.toLowerCase()] = v;},
    end(s) {this.json = JSON.parse(s);} };
  await handler(req, res);
  return { status: res.statusCode, headers: responseHeaders, body: res.json };
}

test('valid lead saves once, normalizes phone, returns no PII and no-store', async () => {
  const persistence = fake(), handler = createLeadsHandler({persistence});
  const first = await call(handler, {body: input});
  assert.equal(first.status, 201);
  assert.deepEqual(first.body, {ok:true, duplicate:false});
  assert.match(first.headers['cache-control'], /no-store/);
  assert.equal(persistence.rows.get(input.requestId).phone, '+380671234567');
  assert.equal(persistence.rows.get(input.requestId).name, input.name);
  const retry = await call(handler, {body:{...input,phone:'0671234567'}});
  assert.equal(retry.status, 200);
  assert.deepEqual(retry.body, {ok:true,duplicate:true});
  assert.equal(persistence.rows.size, 1);
  const conflict = await call(handler, {body:{...input,priority:'price'}});
  assert.equal(conflict.status, 409);
  assert.deepEqual(conflict.body,{ok:false,error:'request_conflict'});
  assert.equal(persistence.rows.size,1);
});
test('all enumerated choices accepted', async () => {
  const h = createLeadsHandler({persistence:fake()});
  for (const choices of [
    {product:'photo_canvas',occur:'partner',p:'price',c:'viber'},
    {product:'help_choose',occur:'pet',p:'deadline',c:'phone'},
    {product:'paint_by_numbers',occur:'self',p:'photo',c:'telegram'},
    {product:'paint_by_numbers',occur:'friends',p:'quality',c:'viber'}
  ]) {
    const r = await call(h,{body:{...input,product:choices.product,occasion:choices.occur,priority:choices.p,contactMethod:choices.c,
      requestId: crypto.randomUUID()}});
    assert.equal(r.status,201);
  }
});
test('invalid fields, malformed phone and Unicode names rejected before storage', async () => {
  const persistence = fake(), h = createLeadsHandler({persistence});
  const malformed = [
    {...input,product:'unknown'}, {...input,occasion:'gift'}, {...input,priority:'other'},
    {...input,contactMethod:'email'}, {...input,consent:false}, {...input,consent:'true'},
    {...input,name:'И'}, {...input,name:'А'.repeat(81)}, {...input,name:'<script>'},
    {...input,name:'Name\nName'}, {...input,name:'12'}, {...input,phone:'+48123456789'},
    {...input,phone:'abc'}, {...input,phone:'123'}, {...input,phone:'+380067123456'},
    {...input,phone:'+380671234567ext9'}, {...input,requestId:'anything'},
    {...input,requestId:'e1379ab2-7690-1a24-bb84-b5af3e3d964e'},
    {...input,extra:'unexpected'}, null, [], {product:input.product},
  ];
  for (const body of malformed) {
    const r = await call(h,{body});
    assert.equal(r.status,400);
    assert.deepEqual(r.body,{ok:false,error:'invalid_input'});
  }
  assert.equal(persistence.rows.size,0);
  assert.equal(normalizeUaPhone('380671234567'),'+380671234567');
  assert.equal(normalizeUaPhone('067 123-45-67'),'+380671234567');
});
test('raw JSON, invalid JSON, media and oversized body', async () => {
  const h = createLeadsHandler({persistence:fake()});
  assert.equal((await call(h,{raw:JSON.stringify(input)})).status,201);
  assert.equal((await call(h,{raw:'{'})).status,400);
  assert.equal((await call(h,{headers:{'content-type':'text/plain'},body:input})).status,415);
  assert.equal((await call(h,{headers:{...json,'content-length':String(MAX_BODY_BYTES+1)},body:input})).status,413);
  assert.equal((await call(h,{raw:' '.repeat(MAX_BODY_BYTES+1)})).status,413);
  assert.equal((await call(h,{body:{...input,name:'A'.repeat(MAX_BODY_BYTES)}})).status,413);
  const get = await call(h,{method:'GET'}); assert.equal(get.status,405); assert.equal(get.headers.allow,'POST');
});
test('missing storage, generic storage failures, invalid persistence result fail closed', async () => {
  for (const persistence of [
    createPersistence({}), {async insert(){throw new Error('secret db error '+input.phone);}},
    {async insert(){return null;}},
  ]) {
    const r = await call(createLeadsHandler({persistence}),{body:input});
    assert.equal(r.status,503);
    assert.deepEqual(r.body,{ok:false,error:'storage_unavailable'});
  }
});
test('admin uses bearer header only and returns limited read-only response without cache', async () => {
  const persistence = fake();
  await call(createLeadsHandler({persistence}),{body:input});
  const h = createAdminHandler({persistence,env:{ADMIN_TOKEN:token}});
  for (const headers of [{},{authorization:'Bearer wrong'},{authorization:'Basic '+token}]) {
    const r = await call(h,{method:'GET',headers,url:'/api/admin/leads?token='+token});
    assert.equal(r.status,401);
    assert.deepEqual(r.body,{ok:false,error:'unauthorized'});
    assert.match(r.headers['cache-control'],/no-store/);
  }
  const r = await call(h,{method:'GET',headers:{authorization:'Bearer '+token}});
  assert.equal(r.status,200); assert.equal(r.body.leads.length,1);
  assert.equal(r.body.leads[0].phone,'+380671234567');
  assert.match(r.headers['cache-control'],/no-store/);
  assert.equal((await call(h,{method:'DELETE',headers:{authorization:'Bearer '+token}})).status,405);
  for (const env of [{},{ADMIN_TOKEN:'short'}]) {
    assert.equal((await call(createAdminHandler({persistence,env}),{method:'GET',headers:{authorization:'Bearer '+(env.ADMIN_TOKEN||'undefined')}})).status,401);
  }
  const noDb = await call(createAdminHandler({persistence:createPersistence({}),env:{ADMIN_TOKEN:token}}),
    {method:'GET',headers:{authorization:'Bearer '+token}});
  assert.equal(noDb.status,503);
  assert.deepEqual(noDb.body,{ok:false,error:'storage_unavailable'});
});
