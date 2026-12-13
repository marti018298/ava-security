import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handle} from './worker.mjs';
const origin='https://marti018298.github.io', token='a'.repeat(64);
const env={AVA_ACCESS_TOKEN:token,OPENAI_API_KEY:'fake-test-key',OPENAI_MODEL:'test-model',AVA_RATE_LIMITER:{limit:async()=>({success:true})}};
const body={messages:[{role:'user',content:'Jak chronić iPhone?'}]};
function req({method='POST',host=origin,key=token,path='/chat',data=body,type='application/json'}={}) {return new Request('https://example.workers.dev'+path,{method,headers:{Origin:host,'X-AVA-Key':key,'Content-Type':type},...(method==='POST'?{body:JSON.stringify(data)}:{})});}
let calls=0;
const fake=async(url,opts)=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');const b=JSON.parse(opts.body);assert.equal(b.store,false);assert.equal(b.max_output_tokens,600);return Response.json({output:[{type:'message',content:[{type:'output_text',text:'Włącz aktualizacje.'}]}]});};
for(const [name,request,settings,status] of [
 ['wrong origin',req({host:'https://example.org'}),env,403],['wrong token',req({key:'wrong'}),env,401],['missing config',req(),{},503],['rate limit',req(),{...env,AVA_RATE_LIMITER:{limit:async()=>({success:false})}},429],['invalid role',req({data:{messages:[{role:'system',content:'x'}]}}),env,400],['oversized body',req({data:{messages:[{role:'user',content:'a'.repeat(25000)}]}}),env,400],['invalid type',req({type:'text/plain'}),env,415],['wrong method',req({method:'GET'}),env,405],['wrong path',req({path:'/'}),env,404],['preflight',req({method:'OPTIONS'}),env,204],['too many messages',req({data:{messages:Array(9).fill({role:'user',content:'a'})}}),env,400]
])test(name,async()=>{const before=calls;const r=await handle(request,settings,fake);assert.equal(r.status,status);assert.equal(calls,before);});
test('valid request returns text and CORS',async()=>{const r=await handle(req(),env,fake);assert.equal(r.status,200);assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);assert.deepEqual(await r.json(),{reply:'Włącz aktualizacje.'});});
test('upstream failure does not leak secrets',async()=>{const r=await handle(req(),env,async()=>{throw Error('fake-test-key');});assert.equal(r.status,502);assert.ok(!(await r.text()).includes('fake-test-key'));});
