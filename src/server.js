import http from 'node:http';import fs from 'node:fs';import {check} from './t3-adapter.js';import {hashId} from './guard.js';
let stats={checks:0,approved:0,blocked:0,users:new Set(),days:{}};
const demo={maxPerPurchase:50,dailyLimit:120,blockedCategories:['gambling'],allowedCategories:[],allowRecurring:false};
http.createServer(async(req,res)=>{
 if(req.url==='/api/check'&&req.method==='POST'){let b='';req.on('data',c=>b+=c);req.on('end',async()=>{
  const j=JSON.parse(b||'{}');const r=await check(j.profile||demo,j,Number(j.spentToday||0));
  stats.checks++;r.approved?stats.approved++:stats.blocked++;
  if(j.did)stats.users.add(hashId(j.did));
  const d=new Date().toISOString().slice(0,10);stats.days[d]=(stats.days[d]||0)+1;
  res.setHeader('content-type','application/json');res.end(JSON.stringify(r))});return}
 if(req.url==='/api/stats'){res.setHeader('content-type','application/json');
  res.end(JSON.stringify({checks:stats.checks,approved:stats.approved,blocked:stats.blocked,uniqueUsers:stats.users.size,days:stats.days,note:'Demo clicks are not counted as users; uniqueUsers counts hashed DIDs from check calls only.'}));return}
 res.setHeader('content-type','text/html');res.end(fs.readFileSync(new URL('../index.html',import.meta.url)))})
 .listen(process.env.PORT||8787,()=>console.log('Budget Guard on '+(process.env.PORT||8787)));
