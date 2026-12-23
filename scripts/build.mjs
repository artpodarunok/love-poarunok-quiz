import { cp, rm, mkdir, access } from 'node:fs/promises';
const root=new URL('../', import.meta.url);
for(const file of ['web/index.html','web/style.css','web/quiz.js','web/hero.webp','web/privacy/index.html','web/thank-you/index.html','web/leads/index.html','web/leads/leads.js']){
  await access(new URL(file,root));
}
await rm(new URL('dist',root),{recursive:true,force:true});
await mkdir(new URL('dist',root),{recursive:true});
await cp(new URL('web',root),new URL('dist',root),{recursive:true});
console.log('Built standalone Art Podarunok quiz and private admin entry.');
