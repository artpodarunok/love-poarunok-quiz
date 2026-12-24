// Server-only Telegram Bot API client, never expose token/chat id in browser or logs.
const LABELS = Object.freeze({
  product:{photo_canvas:'Фотокартина на полотні',paint_by_numbers:'Картина за номерами з фото',help_choose:'Потрібна порада'},
  occasion:{partner:'Кохана людина',family:'Родина',friends:'Друзі',pet:'Улюбленець',self:'Для себе'},
  priority:{quality:'Схожість / якість',price:'Вартість',deadline:'Термін',photo:'Якість фото'},
  contactMethod:{viber:'Viber',telegram:'Telegram',phone:'Дзвінок'}
});
class TelegramError extends Error {
  constructor(code){super(code);this.code=code}
}
const safeCode=error=>error instanceof TelegramError?error.code:'telegram_unavailable';
export function formatLead(lead){
  return ['🎨 Нова заявка Art Podarunok (квіз)',
    'Ім’я: '+lead.name,'Телефон: '+lead.phone,'Зв’язок: '+LABELS.contactMethod[lead.contactMethod],
    'Картина: '+LABELS.product[lead.product],'Для кого: '+LABELS.occasion[lead.occasion],
    'Найважливіше: '+LABELS.priority[lead.priority],
    'Кабінет: https://love-poarunok-quiz.vercel.app/leads'].join('\n');
}
export function createTelegram({env=process.env, fetchImpl=globalThis.fetch}={}){
  const configured=()=>env.VERCEL_ENV==='production' &&
    /^\d{5,20}:[A-Za-z0-9_-]{20,}$/.test(env.PODARUNOK_TELEGRAM_BOT_TOKEN||'') &&
    /^[1-9]\d{3,15}$/.test(env.PODARUNOK_TELEGRAM_CHAT_ID||'') &&
    /^[A-Za-z0-9_]{5,32}$/.test((env.PODARUNOK_TELEGRAM_OWNER_USERNAME||'').replace(/^@/,''));
  const enabled=()=>configured() && env.PODARUNOK_TELEGRAM_ENABLED==='1';
  const username=()=>env.PODARUNOK_TELEGRAM_OWNER_USERNAME.replace(/^@/,'').toLowerCase();
  const chatId=()=>env.PODARUNOK_TELEGRAM_CHAT_ID;
  async function api(method,body){
    if(!configured())throw new TelegramError('telegram_not_configured');
    let response,result;
    try{
      response=await fetchImpl('https://api.telegram.org/bot'+env.PODARUNOK_TELEGRAM_BOT_TOKEN+'/'+method,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
        redirect:'error',signal:AbortSignal.timeout(3500)
      });
      result=await response.json();
    }catch{throw new TelegramError('telegram_unavailable')}
    if(!response.ok||result?.ok!==true)throw new TelegramError('telegram_rejected');
    return result.result;
  }
  async function verifyChat(){
    const chat=await api('getChat',{chat_id:chatId()});
    if(chat?.type!=='private'||String(chat.id)!==chatId()||typeof chat.username!=='string'||chat.username.toLowerCase()!==username()){
      throw new TelegramError('telegram_recipient_mismatch');
    }
    return chat;
  }
  async function send(text){
    // A positive numeric ID alone is insufficient: verify the intended owner's private chat.
    await verifyChat();
    const result=await api('sendMessage',{chat_id:chatId(),text,protect_content:true,link_preview_options:{is_disabled:true}});
    if(String(result?.chat?.id)!==chatId()||result?.chat?.type!=='private'||!Number.isInteger(result?.message_id)){
      throw new TelegramError('telegram_unverified');
    }
    return true;
  }
  return {
    async notify(lead){
      if(env.VERCEL_ENV!=='production'||env.PODARUNOK_TELEGRAM_ENABLED!=='1')return {sent:false,code:'telegram_disabled'};
      if(!configured())return {sent:false,code:'telegram_not_configured'};
      try{await send(formatLead(lead));return {sent:true}}
      catch(error){return {sent:false,code:safeCode(error)}}
    },
    async test(){
      if(!configured())return {ok:false,code:'telegram_not_configured'};
      try{
        const bot=await api('getMe',{});
        if(bot?.is_bot!==true||typeof bot.username!=='string')throw new TelegramError('telegram_unverified');
        await send('✅ Тест Art Podarunok: повідомлення з квізу. Це тест, не заявка клієнта.');
        return {ok:true,botUsername:bot.username,enabled:enabled()};
      }catch(error){return {ok:false,code:safeCode(error)}}
    },
  };
}
