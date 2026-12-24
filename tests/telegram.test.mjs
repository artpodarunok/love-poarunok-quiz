import test from 'node:test';
import assert from 'node:assert/strict';
import {createTelegram, formatLead} from '../lib/telegram.js';
import {createTelegramTestHandler} from '../api/admin/telegram-test.js';
import {createLeadsHandler} from '../api/leads.js';
const token='123456789:'+ 'a'.repeat(35);
const admin='V'.repeat(48);
const env={VERCEL_ENV:'production',PODARUNOK_TELEGRAM_BOT_TOKEN:token,PODARUNOK_TELEGRAM_CHAT_ID:'123456789',PODARUNOK_TELEGRAM_OWNER_USERNAME:'@owner_test',PODARUNOK_TELEGRAM_ENABLED:'1',ADMIN_TOKEN:admin};
const lead={product:'paint_by_numbers',occasion:'friends',priority:'price',name:'Тестова Особа',phone:'+380671234567',contactMethod:'telegram',consent:true,requestId:'e1379ab2-7690-4a24-bb84-b5af3e3d964e'};
function mock(chat={id:123456789,type:'private',username:'Owner_Test'},sendSuccess=true){
 const calls=[];
 return {calls,fetchImpl:async(url,options)=>{
   const method=url.split('/').at(-1),body=JSON.parse(options.body);
   assert.equal(options.redirect,'error');assert.equal(options.method,'POST');
   calls.push({method,body});
   const result=method==='getChat'?chat:method==='getMe'?{is_bot:true,username:'quiz_test_bot'}:{chat,message_id:12};
   return {ok:sendSuccess||method!=='sendMessage',json:async()=>({ok:sendSuccess||method!=='sendMessage',result})};
 }};
}
async function call(handler,req={}){
 const h={};let obj;
 const res={statusCode:0,setHeader(k,v){h[k.toLowerCase()]=v},end(s){obj=JSON.parse(s)}};
 await handler({method:'POST',headers:{'content-type':'application/json'},...req},res);
 return {status:res.statusCode,headers:h,body:obj};
}

test('new message is protected, direct private owner chat, form fields and own cabinet only',async()=>{
 const m=mock();const t=createTelegram({env,fetchImpl:m.fetchImpl});assert.deepEqual(await t.notify(lead),{sent:true});
 assert.deepEqual(m.calls.map(c=>c.method),['getChat','sendMessage']);
 const b=m.calls[1].body;assert.equal(b.chat_id,env.PODARUNOK_TELEGRAM_CHAT_ID);assert.equal(b.protect_content,true);
 assert.equal(b.link_preview_options.is_disabled,true);assert.equal(b.parse_mode,undefined);
 assert.match(b.text,/Тестова Особа/);assert.match(b.text,/\+380671234567/);assert.match(b.text,/Друзі/);
 assert.ok(!b.text.includes(token));assert.ok(!b.text.includes(lead.requestId));assert.match(formatLead(lead),/https:\/\/love-poarunok-quiz.vercel.app\/leads/);
});
test('no PII is sent for other chat, group, missing config, preview or disabled setup',async()=>{
 for(const chat of [{id:123456789,type:'group',username:'owner_test'},{id:123456789,type:'private',username:'not_owner'},{id:999999,type:'private',username:'owner_test'},{id:123456789,type:'private'}]){
   const m=mock(chat);assert.equal((await createTelegram({env,fetchImpl:m.fetchImpl}).notify(lead)).code,'telegram_recipient_mismatch');assert.deepEqual(m.calls.map(c=>c.method),['getChat']);
 }
 for(const change of [{VERCEL_ENV:'preview'},{PODARUNOK_TELEGRAM_ENABLED:'0'},{PODARUNOK_TELEGRAM_CHAT_ID:'-123456789'},{PODARUNOK_TELEGRAM_BOT_TOKEN:''}]){
   const m=mock();assert.equal((await createTelegram({env:{...env,...change},fetchImpl:m.fetchImpl}).notify(lead)).sent,false);assert.equal(m.calls.length,0);
 }
});
test('test sends fixed synthetic content even disabled, no real lead or data from request',async()=>{
 const m=mock();const e={...env,PODARUNOK_TELEGRAM_ENABLED:'0'};const telegram=createTelegram({env:e,fetchImpl:m.fetchImpl});
 const h=createTelegramTestHandler({env:e,telegram});
 assert.equal((await call(h)).status,401);assert.equal(m.calls.length,0);
 const wrongOrigin=await call(h,{headers:{authorization:'Bearer '+admin,origin:'https://evil.example',host:'love-poarunok-quiz.vercel.app'}});assert.equal(wrongOrigin.status,403);assert.equal(m.calls.length,0);
 const r=await call(h,{headers:{authorization:'Bearer '+admin},body:{chat_id:999, text:lead.phone}});
 assert.equal(r.status,200);assert.deepEqual(r.body,{ok:true,botUsername:'quiz_test_bot',enabled:false});
 assert.deepEqual(m.calls.map(c=>c.method),['getMe','getChat','sendMessage']);assert.doesNotMatch(m.calls[2].body.text,/380671234567|Тестова Особа/);
 assert.equal(m.calls[2].body.chat_id,env.PODARUNOK_TELEGRAM_CHAT_ID);
 assert.match(r.headers['cache-control'],/no-store/);
});
test('durable save before notify, duplicate and invalid requests not notified; notification failure never loses stored lead',async()=>{
 let inserted=0,notified=0,failures=0;
 const persistence={async insert(){inserted++;return {duplicate:inserted>1}}};
 const h=createLeadsHandler({persistence,telegram:{async notify(){assert.ok(inserted>0);notified++;throw new Error('private '+lead.phone)}},onNotificationFailure(code){assert.equal(code,'delivery_failed');failures++}});
 assert.equal((await call(h,{body:{...lead,phone:'bad'}})).status,400);assert.equal(inserted,0);
 const one=await call(h,{body:lead});assert.equal(one.status,201);assert.deepEqual(one.body,{ok:true,duplicate:false});
 const two=await call(h,{body:lead});assert.equal(two.status,200);assert.equal(notified,1);assert.equal(failures,1);
 const failStore=createLeadsHandler({persistence:{async insert(){throw new Error('DB error')}},telegram:{async notify(){assert.fail('should not send')}}});
 assert.equal((await call(failStore,{body:lead})).status,503);
});
test('Telegram transport failure is contained and never reveals token or private data',async()=>{
 const m=mock(undefined,false);assert.deepEqual(await createTelegram({env,fetchImpl:m.fetchImpl}).notify(lead),{sent:false,code:'telegram_rejected'});
 const t=createTelegram({env,fetchImpl:async()=>{throw new Error(token)}});
 assert.deepEqual(await t.notify(lead),{sent:false,code:'telegram_unavailable'});
});
