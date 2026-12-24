const form=document.querySelector('#auth'),status=document.querySelector('#status'),rows=document.querySelector('#rows'),controls=document.querySelector('#session-controls');
const labels={photo_canvas:'Фотокартина на полотні',paint_by_numbers:'Картина за номерами',help_choose:'Потрібна порада',partner:'Кохана людина',family:'Родина',friends:'Друзям',pet:'Улюбленець',self:'Для себе',quality:'Схожість / якість',price:'Вартість',deadline:'Термін',photo:'Якість фото',viber:'Viber',telegram:'Telegram',phone:'Дзвінок'};
let busy=false;
function display(v){return labels[v]||String(v??'—')}
function lock(){form.hidden=false;controls.hidden=true;rows.replaceChildren()}
function render(leads){rows.replaceChildren();form.hidden=true;controls.hidden=false;status.textContent='Заявок: '+leads.length;for(const item of leads){const card=document.createElement('article');card.className='lead';const title=document.createElement('h2');title.textContent=String(item.name??'—');card.append(title);for(const [key,label] of [['phone','Телефон'],['contactMethod','Зв’язок'],['product','Картина'],['occasion','Для кого'],['priority','Найважливіше'],['createdAt','Дата']]){const line=document.createElement('p');const value=item[key]??item[key.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())];line.textContent=label+': '+display(value);card.append(line)}rows.append(card)}}
async function load(){status.textContent='Завантажуємо…';rows.replaceChildren();
const r=await fetch('/api/admin/leads',{credentials:'same-origin',cache:'no-store'});if(r.status===401){lock();status.textContent='Введіть ключ для входу один раз.';return}if(!r.ok)throw new Error('Не вдалося отримати заявки.');const payload=await r.json();if(!Array.isArray(payload.leads))throw new Error('Невірна відповідь сервера.');render(payload.leads)}
async function run(action){if(busy)return;busy=true;try{await action()}catch(err){lock();status.textContent=err.message||'Помилка з’єднання.'}finally{busy=false}}
form.addEventListener('submit',e=>{e.preventDefault();run(async()=>{const field=document.querySelector('#token');const token=field.value;field.value='';status.textContent='Перевіряємо доступ…';const r=await fetch('/api/admin/session',{method:'POST',headers:{Authorization:'Bearer '+token},credentials:'same-origin',cache:'no-store'});if(r.status===401)throw new Error('Невірний ключ доступу.');if(!r.ok)throw new Error('Не вдалося увійти.');await load()})});
document.querySelector('#refresh').addEventListener('click',()=>run(load));
document.querySelector('#telegram-test').addEventListener('click',()=>run(async()=>{
  status.textContent='Перевіряємо Telegram…';
  const r=await fetch('/api/admin/telegram-test',{method:'POST',credentials:'same-origin',cache:'no-store'});
  const p=await r.json().catch(()=>({}));
  if(r.status===401){lock();status.textContent='Увійдіть повторно.';return}
  if(!r.ok){status.textContent=p.error==='telegram_recipient_mismatch'?'Telegram: отримувач не збігається з особистим чатом власника.':p.error==='telegram_not_configured'?'Telegram: ще не налаштовано серверні змінні.':'Telegram: тест не доставлено. Перевірте налаштування бота.';return}
  status.textContent='Тест надіслано від @'+String(p.botUsername||'')+(p.enabled?' — сповіщення увімкнено.':' — сповіщення ще не увімкнено.');
}));
document.querySelector('#logout').addEventListener('click',()=>run(async()=>{const r=await fetch('/api/admin/session',{method:'DELETE',credentials:'same-origin',cache:'no-store'});if(!r.ok)throw new Error('Не вдалося завершити сеанс.');lock();status.textContent='Ви вийшли з кабінету.'}));
run(load);
