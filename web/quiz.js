'use strict';
(() => {
  const icons = {
    picture:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-4 4 3 4-5 5 6"/>',
    brush:'<path d="m9 14 8-10a2 2 0 0 1 3 3l-8 10M9 14c-5-1-6 3-6 6 4 1 8-1 9-3Z"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01"/>',
    heart:'<path d="M12 20 4.9 13a5 5 0 0 1 7.1-7 5 5 0 0 1 7.1 7Z"/>',
    family:'<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20v-3a6 6 0 0 1 12 0v3m1-6a5 5 0 0 1 7 4v2"/>',
    pet:'<circle cx="5" cy="9" r="2"/><circle cx="10" cy="5.5" r="2"/><circle cx="16" cy="6" r="2"/><circle cx="20" cy="10" r="2"/><path d="M5 17c0-3 4-7 7-7s7 4 7 7c0 4-4 4-7 2-3 2-7 2-7-2Z"/>',
    home:'<path d="m3 11 9-8 9 8v10H3Zm6 10v-7h6v7"/>',
    star:'<path d="m12 3 2.7 5.8 6.3.8-4.5 4.5 1.1 6.4L12 17.4l-5.6 3.1 1.1-6.4L3 9.6l6.3-.8Z"/>',
    price:'<path d="M3 4h10l8 8-9 9-9-9Z"/><circle cx="8" cy="9" r="1.5"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>'
  };
  const questions = [
    {key:'product',title:'Що хочете створити зі свого фото?',subtitle:'Оберіть те, що найбільше відгукується.',options:[
      ['paint_by_numbers','Картина за номерами з фото','Ваші спогади, які можна намалювати власноруч','brush'],
      ['photo_canvas','Готова фотокартина на полотні','Важливий момент, готовий прикрасити оселю','picture'],
      ['help_choose','Допоможіть обрати','Підкажіть, який варіант підійде краще','help']]},
    {key:'occasion',title:'Для кого готуєте цей особливий подарунок?',subtitle:'Так буде легше запропонувати доречний варіант.',options:[
      ['partner','Кохана людина','Спільний спогад, який хочеться зберегти','heart'],
      ['family','Родина або батьки','Тепло сімейних моментів','family'],
      ['friends','Друзям','Спільні пригоди та незабутні моменти','family'],
      ['pet','Улюбленець','Маленький друг із великим місцем у серці','pet'],
      ['self','Для себе або інтер’єру','Картина з особливим значенням','home']]},
    {key:'priority',title:'Що для вас найважливіше перед замовленням?',subtitle:'Врахуємо це, коли будемо підбирати картину.',options:[
      ['quality','Схожість та якість','Щоб були впізнавані обличчя й важливі деталі','star'],
      ['price','Ціна','Підібрати формат під мій бюджет','price'],
      ['deadline','Встигнути до свята','Заздалегідь узгодити терміни','clock'],
      ['photo','Чи підходить моє фото','Дізнатися, чи достатньо його якості','picture']]}
  ];
  const productCopy = {
    photo_canvas:'Радимо готову фотокартину на полотні.',
    paint_by_numbers:'Радимо персональний набір для малювання за номерами.',
    help_choose:'Порівняймо готову фотокартину та набір за номерами.'
  };
  const occasionCopy = {
    partner:'Для близької людини',family:'Для родини',friends:'Для друзів',pet:'Для портрета улюбленця',self:'Для вашої оселі'
  };
  const priorityCopy = {
    quality:'Почнемо з оцінки фото та підберемо формат, щоб зберегти важливі деталі.',
    price:'Уточнимо бюджет і запропонуємо доступні формати з актуальними цінами.',
    deadline:'Уточнимо дату свята й можливі терміни виготовлення та доставки до замовлення.',
    photo:'Пояснимо, які фото підійдуть, і узгодимо наступний крок.'
  };
  const content = document.querySelector('#quiz-content');
  const status = document.querySelector('#step-status');
  const progress = document.querySelector('.progress');
  const fill = document.querySelector('#progress-fill');
  const back = document.querySelector('#back');
  const hint = document.querySelector('.hint');
  const announce = document.querySelector('#announce');
  const answers = {};
  const details = {name:'',phone:'',contactMethod:'viber'};
  let step=0, busy=false, requestId = null;
  const makeRequestId = () => globalThis.crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(Number(c)^globalThis.crypto.getRandomValues(new Uint8Array(1))[0]&15>>Number(c)/4).toString(16));
  function heading(title,subtitle,questionCue=false){
    const h=document.createElement('h2'); h.className='step-heading';h.id='step-heading';h.tabIndex=-1;h.textContent=title;
    content.append(h);
    const p=document.createElement('p');p.className='step-subtitle'+(questionCue?' question-cue':'');p.textContent=subtitle;content.append(p);
  }
  function render(focus=false) {
    content.replaceChildren();
    document.body.classList.toggle('result-mode',step===3);
    status.textContent=step===3?'Ваш підбір готовий':'Запитання '+(step+1)+' з 3';
    progress.setAttribute('aria-valuenow',String(Math.min(3,step+1)));
    fill.style.width= ((step===3?3:step+1)/3*100)+'%';
    back.disabled=step===0||busy;
    hint.textContent=step===3?'Ваші відповіді враховані':'Оберіть один варіант';
    if(step===3){ renderForm(); } else {
      const question=questions[step];
      heading(question.title,question.subtitle,true);
      const list=document.createElement('div');list.className='answers';
      for (const [value,label,desc,icon] of question.options){
        const button=document.createElement('button');button.className='option';button.type='button';
        button.setAttribute('aria-pressed',String(answers[question.key]===value));button.dataset.value=value;
        const glyph=document.createElement('span');glyph.className='icon';glyph.setAttribute('aria-hidden','true');glyph.innerHTML='<svg viewBox="0 0 24 24">'+icons[icon]+'</svg>';
        const words=document.createElement('span');let strong=document.createElement('strong');strong.textContent=label;let small=document.createElement('small');small.textContent=desc;words.append(strong,small);
        const arrow=document.createElement('span');arrow.className='arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='›';
        button.append(glyph,words,arrow);
        button.addEventListener('click',()=>{if(busy || step===3 || questions[step]!==question)return; if(answers[question.key]!==value){requestId=null;} answers[question.key]=value;step++;render(true);});
        list.append(button);
      }
      content.append(list);
    }
    if(focus){ document.querySelector('#step-heading').focus({preventScroll:true}); announce.textContent=status.textContent; if(window.matchMedia('(max-width: 850px)').matches) document.querySelector('.card').scrollIntoView({block:'nearest',behavior:'instant'}); }
  }
  function renderForm(){
    heading('Залишився один крок','Залиште контакт, щоб обговорити вашу майбутню картину.');
    const result=document.createElement('div'); result.className='result';
    const title=document.createElement('strong');title.textContent=productCopy[answers.product];
    result.append(title,occasionCopy[answers.occasion]+'. '+priorityCopy[answers.priority]);content.append(result);
    const form=document.createElement('form');form.className='form';
    form.innerHTML='<div class="field"><label for="name">Ваше ім’я</label><input id="name" name="name" autocomplete="given-name" maxlength="80" required placeholder="Наприклад, Олена"></div><div class="field"><label for="phone">Номер телефону</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="32" required placeholder="+380"></div><div class="field"><label for="contactMethod">Як зручніше зв’язатися?</label><select name="contactMethod" id="contactMethod"><option value="viber">Viber</option><option value="telegram">Telegram</option><option value="phone">Телефон</option></select></div><button class="submit" type="submit">Отримати підбір картини</button><p class="error" role="alert"></p><p class="privacy-note">Надсилаючи заявку, ви погоджуєтеся, щоб Art Podarunok використав зазначені дані для відповіді на неї. <a href="/privacy">Умови обробки даних</a>.</p>';
    for (const key of Object.keys(details)){ const el=form.elements[key];el.value=details[key];el.addEventListener('input',()=>{details[key]=el.value;requestId=null;form.querySelector('.error').textContent='';if(key==='phone')el.setCustomValidity('');}); }
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(busy)return;
      const inputPhone=details.phone.trim(); const compact=inputPhone.replace(/[ ()-]/g,'');
      if(!/^\+?[\d ()-]+$/.test(inputPhone)||!/^((\+?380)|0)[1-9]\d{8}$/.test(compact)){form.elements.phone.setCustomValidity('Вкажіть український номер телефону, наприклад +380 XX XXX XX XX.');form.elements.phone.reportValidity();return;}
      const phone=compact.startsWith('+')?compact:compact.startsWith('0')?'+38'+compact:'+'+compact;
      const name=details.name.normalize('NFC').trim();
      if([...name].length<2||!/[\p{L}]/u.test(name)||!/^([\p{L}\p{M} .’\x27ʼ\u2010\u2011-])+$/u.test(name)){form.querySelector('.error').textContent='Вкажіть ваше ім’я літерами (щонайменше 2).';form.elements.name.focus();return;}
      requestId ||=makeRequestId();busy=true;back.disabled=true;
      const submit=form.querySelector('.submit');const error=form.querySelector('.error'); submit.disabled=true;submit.textContent='Надсилаємо…';error.textContent='';
      Array.from(form.elements).forEach(el=>{el.disabled=true;});
      try {
        const response=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...answers,name,phone,contactMethod:details.contactMethod,consent:true,requestId})});
        const receipt=await response.json();
        if(receipt?.ok!==true || !((response.status===201 && receipt.duplicate===false)||(response.status===200 && receipt.duplicate===true)))throw new Error('not saved');
        location.assign('/thank-you');
      } catch {
        busy=false;back.disabled=false;Array.from(form.elements).forEach(el=>{el.disabled=false;});submit.disabled=false;submit.textContent='Спробувати ще раз';
        error.textContent='Не вдалося підтвердити збереження заявки. Ваші дані залишилися у формі. Спробуйте ще раз.';
      }
    });
    content.append(form);
  }
  back.addEventListener('click',()=>{if(!busy && step>0){step--;render(true);}});
  render();
})();
