import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
export const COOKIE_NAME='__Host-podarunok_admin';
export const MAX_AGE=30*24*60*60;
const validSecret=token=>typeof token==='string'&&Buffer.byteLength(token,'utf8')>=32&&!/\s/.test(token);
const signature=(payload,secret)=>createHmac('sha256',secret).update('podarunok-admin-v1:'+payload).digest('base64url');
export function issueSession(secret,now=Date.now()){
  if(!validSecret(secret))throw new Error('missing_admin_secret');
  const expires=Math.floor(now/1000)+MAX_AGE;
  const payload=expires+'.'+randomBytes(24).toString('base64url');
  return payload+'.'+signature(payload,secret);
}
export function sessionAuthorized(header,secret,now=Date.now()){
  if(!validSecret(secret)||typeof header!=='string'||header.length>8192)return false;
  const matches=header.split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE_NAME+'='));
  if(matches.length!==1)return false;
  const value=matches[0].slice(COOKIE_NAME.length+1);
  const m=/^(\d{10})\.([A-Za-z0-9_-]{32})\.([A-Za-z0-9_-]{43})$/.exec(value);
  if(!m)return false;
  const expiry=Number(m[1]),current=Math.floor(now/1000);
  if(expiry<=current||expiry>current+MAX_AGE)return false;
  const actual=Buffer.from(m[3]),expected=Buffer.from(signature(m[1]+'.'+m[2],secret));
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
export function sessionCookie(value,age=MAX_AGE){
  return COOKIE_NAME+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Strict';
}
export function sameOriginMutation(req){
  const origin=req.headers?.origin,site=req.headers?.['sec-fetch-site'],host=req.headers?.host;
  if(site&&site!=='same-origin')return false;
  if(origin&&(!host||origin!=='https://'+host))return false;
  return true;
}
