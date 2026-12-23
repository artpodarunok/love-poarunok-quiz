const {readFileSync}=require('fs');const {runInNewContext}=require('vm');const {webcrypto}=require('crypto');const assert=require('node:assert/strict');
class El{constructor(tag='div'){this.tagName=tag;this.children=[];this.listeners={};this.attrs={};this.style={};this.dataset={};this.textContent='';this.disabled=false;this.value='';this.classList={toggle(){}};}
append(...xs){this.children.push(...xs);}replaceChildren(){this.children=[];}setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,f){this.listeners[k]=f;}
async fire(k){await this.listeners[k]?.({preventDefault(){}});}focus(){this.focused=true;}scrollIntoView(){}setCustomValidity(x){this.validity=x;}reportValidity(){this.reported=true;}
set innerHTML(s){this.html=s;if(this.tagName==='form'){const elements=['name','phone','contactMethod'].map(x=>{let e=new El('input');e.id=x;return e;});const submit=new El('button');const error=new El('p');error.className='error';submit.className='submit';this.elements=[...elements,submit];for(const e of elements)this.elements[e.id]=e;this.append(...this.elements,error);}} 
querySelector(query){if(query==='.'+this.className||query==='#'+this.id)return this;for(const c of this.children){const match=c?.querySelector?.(query);if(match)return match;}}
}
const ids={};for(const id of ['quiz-content','step-status','progress-fill','back','announce']){ids['#'+id]=new El();ids['#'+id].id=id;}
ids['.progress']=new El();ids['.hint']=new El();ids['.card']=new El();
const body=new El('body'),content=ids['#quiz-content'];
let requests=[],responses=[],dest=null;
const ctx={document:{body,querySelector:s=>ids[s]||content.querySelector(s),createElement:t=>new El(t)},window:{matchMedia:()=>({matches:true})},crypto:webcrypto,location:{assign:s=>dest=s},fetch:async(url,o)=>{requests.push({url,...o,body:JSON.parse(o.body)});const result=responses.shift();if(result instanceof Error)throw result;return{status:result[0],json:async()=>result[1]}}};
runInNewContext(readFileSync('web/quiz.js','utf8'),ctx);
const getOptions=()=>content.querySelector('.answers').children;
async function pick(i){await getOptions()[i].fire('click');}
(async()=>{assert.equal(getOptions().length,3);assert.equal(ids['#back'].disabled,true);
assert.equal(getOptions()[0].dataset.value,'paint_by_numbers');await pick(0);assert.equal(getOptions().length,5);assert.equal(getOptions()[2].dataset.value,'friends');await pick(2);assert.equal(getOptions().length,4);await ids['#back'].fire('click');assert.equal(getOptions().length,5);assert.equal(getOptions()[2].attrs['aria-pressed'],'true');await pick(2);await pick(1);
let form=content.querySelector('.form');assert(form);form.elements.name.value='Олена';await form.elements.name.fire('input');form.elements.phone.value='123';await form.elements.phone.fire('input');await form.fire('submit');assert(form.elements.phone.reported);assert.equal(requests.length,0);
form.elements.phone.value='067 123 45 67';await form.elements.phone.fire('input');form.elements.contactMethod.value='telegram';await form.elements.contactMethod.fire('input');
responses.push(new Error('network'));await form.fire('submit');assert.equal(dest,null);assert.equal(requests[0].body.phone,'+380671234567');assert.equal(requests[0].body.product,'paint_by_numbers');assert.equal(requests[0].body.occasion,'friends');assert.equal(requests[0].body.priority,'price');assert.equal(requests[0].body.consent,true);assert.equal(requests[0].body.contactMethod,'telegram');assert.equal(form.elements.name.value,'Олена');assert.match(form.querySelector('.error').textContent,/Не вдалося/);
responses.push([200,{ok:true,duplicate:true}]);await form.fire('submit');assert.equal(dest,'/thank-you');assert.equal(requests[0].body.requestId,requests[1].body.requestId);assert.match(requests[0].body.requestId,/^[0-9a-f-]{36}$/);console.log('PASS: 3-question flow, back selection, input validation, normalized phone, exact lead fields, error input retention, same request UUID retry and confirmed duplicate redirect. No network calls.');})().catch(e=>{console.error(e);process.exit(1)})
