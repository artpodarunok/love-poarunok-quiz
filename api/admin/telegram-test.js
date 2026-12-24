import { isAdminAuthorized, jsonResponse, methodNotAllowed } from '../../lib/leads.js';
import { sessionAuthorized, sameOriginMutation } from '../../lib/admin-session.js';
import { createTelegram } from '../../lib/telegram.js';

export function createTelegramTestHandler({env=process.env,telegram=createTelegram({env})}={}){
  return async function handler(req,res){
    if(req.method!=='POST') return methodNotAllowed(res,'POST');
    if(!sameOriginMutation(req)) return jsonResponse(res,403,{ok:false,error:'forbidden'});
    if(!isAdminAuthorized(req.headers?.authorization,env.ADMIN_TOKEN)&&!sessionAuthorized(req.headers?.cookie,env.ADMIN_TOKEN)){
      return jsonResponse(res,401,{ok:false,error:'unauthorized'});
    }
    // Always fixed synthetic message. No lead data read and no destination parameter accepted.
    try{
      const r=await telegram.test();
      if(r?.ok===true)return jsonResponse(res,200,{ok:true,botUsername:r.botUsername,enabled:r.enabled===true});
      return jsonResponse(res,503,{ok:false,error: ['telegram_not_configured','telegram_recipient_mismatch','telegram_rejected','telegram_unavailable','telegram_unverified'].includes(r?.code)?r.code:'telegram_unavailable'});
    }catch{return jsonResponse(res,503,{ok:false,error:'telegram_unavailable'})}
  };
}
export default createTelegramTestHandler();
