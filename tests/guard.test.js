import test from 'node:test';import assert from 'node:assert';import {spawn} from 'node:child_process';
import {evaluate,hashId} from '../src/guard.js';import {check} from '../src/t3-adapter.js';
const p={maxPerPurchase:50,dailyLimit:120,blockedCategories:['gambling'],allowedCategories:[],allowRecurring:false};
test('approves within limits',()=>assert.equal(evaluate(p,{amount:20,category:'books'}).approved,true));
test('blocks over per-purchase',()=>assert.equal(evaluate(p,{amount:80,category:'books'}).approved,false));
test('blocks over daily',()=>assert.equal(evaluate(p,{amount:30,category:'books'},100).approved,false));
test('blocks category',()=>assert.match(evaluate(p,{amount:5,category:'gambling'}).reasons.join(),/blocked/));
test('blocks recurring',()=>assert.equal(evaluate(p,{amount:5,category:'books',recurring:true}).approved,false));
test('rejects zero',()=>assert.equal(evaluate(p,{amount:0,category:'books'}).approved,false));
test('no profile',()=>assert.equal(evaluate(null,{amount:5}).approved,false));
test('allowlist',()=>assert.equal(evaluate({...p,allowedCategories:['books']},{amount:5,category:'games'}).approved,false));
test('hash stable, raw id absent',()=>{assert.equal(hashId('did:t3n:abc'),hashId('did:t3n:abc'));assert.ok(!hashId('did:t3n:abc').includes('abc'))});
test('reasons never echo limits',()=>assert.ok(!JSON.stringify(evaluate(p,{amount:999,category:'books'})).includes('50')));

// Boundary values: exactly at a limit fits, one cent past it does not.
test('exactly at per-purchase limit approves',()=>assert.equal(evaluate(p,{amount:50,category:'books'}).approved,true));
test('exactly at daily limit approves',()=>assert.equal(evaluate(p,{amount:20,category:'books'},100).approved,true));
test('one cent over daily limit blocks',()=>{const r=evaluate(p,{amount:20.01,category:'books'},100);assert.equal(r.approved,false);assert.deepEqual(r.reasons,['over daily limit'])});
test('negative amount blocks',()=>assert.equal(evaluate(p,{amount:-5,category:'books'}).approved,false));
test('non-numeric and non-finite amounts block',()=>{for(const amount of [NaN,Infinity,-Infinity,'20',null,undefined,true])assert.equal(evaluate(p,{amount,category:'books'}).approved,false,String(amount))});
test('missing request blocks instead of crashing',()=>{for(const req of [null,undefined,'books',[]])assert.equal(evaluate(p,req).approved,false)});
test('profile with malformed limits fails closed',()=>{for(const bad of [{},{...p,maxPerPurchase:0},{...p,dailyLimit:-1},{...p,maxPerPurchase:NaN},{...p,dailyLimit:'120'},[]]){const r=evaluate(bad,{amount:1,category:'books'});assert.equal(r.approved,false);assert.ok(r.reasons.length)}});
test('all applicable reasons accumulate without echoing limits',()=>{const r=evaluate(p,{amount:200,category:'gambling',recurring:true},50);assert.deepEqual(new Set(r.reasons),new Set(['over per-purchase limit','over daily limit','category blocked','recurring not allowed']));assert.ok(!JSON.stringify(r).includes('120'));assert.ok(!JSON.stringify(r).includes('50'))});
test('allowlist approves listed, blocklist overrides allowlist',()=>{const q={...p,allowedCategories:['books','gambling']};assert.equal(evaluate(q,{amount:5,category:'books'}).approved,true);const r=evaluate(q,{amount:5,category:'gambling'});assert.deepEqual(r.reasons,['category blocked'])});
test('recurring approves when profile allows it',()=>assert.equal(evaluate({...p,allowRecurring:true},{amount:5,category:'books',recurring:true}).approved,true));
test('already over daily limit blocks even a small purchase',()=>assert.equal(evaluate(p,{amount:1,category:'books'},500).approved,false));
test('invalid spent-today blocks',()=>{for(const spent of [-1,NaN,Infinity,'10'])assert.equal(evaluate(p,{amount:5,category:'books'},spent).approved,false,String(spent))});
test('hashId differs by id and is always 8 hex chars',()=>{assert.notEqual(hashId('did:example:one'),hashId('did:example:two'));for(const id of ['', 'x', 'did:example:'+'y'.repeat(200), 42])assert.match(hashId(id),/^[0-9a-f]{8}$/)});
test('adapter local mirror labels mode and passes spent through',async()=>{delete process.env.T3N_API_KEY;const ok=await check(p,{amount:20,category:'books'},0);assert.equal(ok.approved,true);assert.equal(ok.mode,'local-mirror');const over=await check(p,{amount:20,category:'books'},110);assert.equal(over.approved,false);assert.deepEqual(over.reasons,['over daily limit'])});
test('server check and stats endpoints count hashed users only',async()=>{
  const port=18000+Math.floor(Math.random()*10000);
  const child=spawn(process.execPath,['src/server.js'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port)},stdio:'ignore'});
  const base=`http://127.0.0.1:${port}`;
  try{
    let up=false;
    for(let i=0;i<50&&!up;i++){try{up=(await fetch(`${base}/api/stats`)).ok}catch{await new Promise(r=>setTimeout(r,100))}}
    assert.ok(up,'server did not start');
    const post=async body=>(await fetch(`${base}/api/check`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})).json();
    assert.equal((await post({amount:10,category:'books',did:'did:example:alice'})).approved,true);
    assert.equal((await post({amount:999,category:'books',did:'did:example:alice'})).approved,false);
    const stats=await (await fetch(`${base}/api/stats`)).json();
    assert.equal(stats.checks,2);assert.equal(stats.approved,1);assert.equal(stats.blocked,1);
    assert.equal(stats.uniqueUsers,1);
    assert.ok(!JSON.stringify(stats).includes('alice'));
  }finally{child.kill()}
});
