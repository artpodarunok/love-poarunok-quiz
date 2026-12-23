import { readFile, access } from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
for (const f of ['dist/index.html','dist/style.css','dist/quiz.js','dist/hero.webp','dist/privacy/index.html','dist/thank-you/index.html','dist/leads/index.html','dist/leads/leads.js','api/leads.js','api/admin/leads.js']) await access(new URL(f,root));
const html=await readFile(new URL('dist/index.html',root),'utf8');
assert.match(html,/<html[^>]+lang=["']uk["']/i);
const privacy=await readFile(new URL('dist/privacy/index.html',root),'utf8');
assert.match(privacy,/персональн/i);
const panel=await readFile(new URL('dist/leads/index.html',root),'utf8');
assert.match(panel,/noindex/);
assert.doesNotMatch(panel+await readFile(new URL('dist/leads/leads.js',root),'utf8'),/postgres(?:ql)?:\/\/|ADMIN_TOKEN=/i);
console.log('Verified static pages and API source, Ukrainian locale, private admin noindex, no credentials in client.');

const thanks=await readFile(new URL('dist/thank-you/index.html',root),'utf8');
for(const publicPage of [html,thanks]){
 assert.equal((publicPage.match(/GTM-TL99Q234/g)||[]).length,1);
 assert.match(publicPage,/event: 'gtm.js'/);
 assert.match(publicPage,/ad_user_data: 'denied'/);
}
assert.doesNotMatch(panel,/googletagmanager|GTM-TL99Q234/i);
console.log('Verified GTM on quiz and thank-you only, with restricted default consent.');
