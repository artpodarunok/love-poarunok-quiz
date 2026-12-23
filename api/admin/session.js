import { isAdminAuthorized, jsonResponse, methodNotAllowed } from '../../lib/leads.js';
import { issueSession, sessionCookie, sameOriginMutation } from '../../lib/admin-session.js';
export function createSessionHandler({env=process.env}={}){
  return async function handler(req,res){
    if(!['POST','DELETE'].includes(req.method))return methodNotAllowed(res,'POST, DELETE');
    if(!sameOriginMutation(req))return jsonResponse(res,403,{ok:false,error:'forbidden'});
    if(req.method==='DELETE'){
      res.setHeader('Set-Cookie',sessionCookie('',0));
      return jsonResponse(res,200,{ok:true});
    }
    if(!isAdminAuthorized(req.headers?.authorization,env.ADMIN_TOKEN)){
      return jsonResponse(res,401,{ok:false,error:'unauthorized'});
    }
    res.setHeader('Set-Cookie',sessionCookie(issueSession(env.ADMIN_TOKEN)));
    return jsonResponse(res,200,{ok:true});
  };
}
export default createSessionHandler();
