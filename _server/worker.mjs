const allowedOrigin = 'https://marti018298.github.io';
const maxBytes = 20000;
const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
function result(status, body, origin) {
  return new Response(body === null ? null : JSON.stringify(body), {status, headers: {...headers, ...(origin === allowedOrigin ? {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-AVA-Key'} : {})}});
}
function equal(a,b) {
  if(typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i); return diff===0;
}
async function readBody(request) {
  if(!request.body) throw new Error('body');
  const reader=request.body.getReader(); const decoder=new TextDecoder('utf-8',{fatal:true}); let bytes=0, value='';
  try {while(true){const {done,value:chunk}=await reader.read();if(done)break;bytes+=chunk.byteLength;if(bytes>maxBytes)throw new Error('size');value+=decoder.decode(chunk,{stream:true});}return JSON.parse(value+decoder.decode());}
  finally {await reader.cancel().catch(()=>{});}
}
export function validMessages(messages) {
  return Array.isArray(messages)&&messages.length>=1&&messages.length<=8&&messages.at(-1)?.role==='user'&&messages.every((m,i)=>m&&typeof m==='object'&&['user','assistant'].includes(m.role)&&typeof m.content==='string'&&m.content.trim().length>0&&m.content.length<=(m.role==='user'?500:1400)&&(i===0||m.role!==messages[i-1].role));
}
const instructions='Jesteś AVA, polskojęzycznym asystentem edukacyjnym bezpieczeństwa cyfrowego. Odpowiadaj zwięźle i jasno, maksymalnie około 1200 znaków. Nie twierdź, że skanujesz urządzenie, wykryłeś atak albo wykonałeś działanie. Pomagaj w obronie i prywatności, nie w kradzieży danych, szkodliwym kodzie, obchodzeniu kontroli lub nieautoryzowanym dostępie. Nie proś o hasła, tokeny ani dane prywatne. Nie pomagaj w działaniach niebezpiecznych lub nieodpowiednich dla niepełnoletnich. Przy niepewności zaznacz ograniczenia.';
export async function handle(request, env, upstream=globalThis.fetch) {
  const origin=request.headers.get('Origin'); const reply=(status,body)=>result(status,body,origin);
  if(origin!==allowedOrigin) return reply(403,{error:'Niedozwolone źródło.'});
  if(new URL(request.url).pathname!=='/chat')return reply(404,{error:'Nieznana ścieżka.'});
  if(request.method==='OPTIONS')return reply(204,null);
  if(request.method!=='POST')return reply(405,{error:'Niedozwolona metoda.'});
  if(!env.AVA_ACCESS_TOKEN||env.AVA_ACCESS_TOKEN.length<32||!env.OPENAI_API_KEY||!env.OPENAI_MODEL||!env.AVA_RATE_LIMITER)return reply(503,{error:'Serwer AI nie został skonfigurowany.'});
  if(!equal(request.headers.get('X-AVA-Key'),env.AVA_ACCESS_TOKEN))return reply(401,{error:'Nieprawidłowy klucz AVA.'});
  try {if(!(await env.AVA_RATE_LIMITER.limit({key:'ava-authorized'})).success)return reply(429,{error:'Limit zapytań. Spróbuj później.'});}catch{return reply(503,{error:'Limit zapytań niedostępny.'});}
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return reply(415,{error:'Wymagany JSON.'});
  let data;try{data=await readBody(request);}catch{return reply(400,{error:'Niepoprawne lub za duże dane.'});}
  if(!validMessages(data?.messages))return reply(400,{error:'Niepoprawna historia rozmowy.'});
  try{
    const response=await upstream('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:env.OPENAI_MODEL,instructions,input:data.messages.map(m=>({role:m.role,content:m.content})),max_output_tokens:600,store:false}),signal:AbortSignal.timeout(20000)});
    if(!response.ok)return reply(response.status===429?429:502,{error:'Dostawca AI chwilowo niedostępny.'});
    const json=await response.json();const text=(json.output||[]).filter(o=>o.type==='message').flatMap(o=>o.content||[]).filter(c=>c.type==='output_text'&&typeof c.text==='string').map(c=>c.text).join('\n').trim();
    if(!text)return reply(502,{error:'Brak tekstowej odpowiedzi AI.'});
    return reply(200,{reply:text.slice(0,1400)});
  }catch{return reply(502,{error:'Nie udało się połączyć z dostawcą AI.'});}
}
export default {fetch(request,env){return handle(request,env);}};
