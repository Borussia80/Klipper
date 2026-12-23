import { createServer, request } from 'node:http'
import { readFileSync, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { createHash } from 'node:crypto'
// Reuse the existing synthetic e2e fixture, never real records.
const fixtureCode = readFileSync('base/e2e/mobile-touch.mjs','utf8').split('// ── Dados fictícios')[1].split('// ── Checagens')[0].split('\n').slice(1).join('\n')
const { fixtureFor, accounts, transactions, today } = new Function(fixtureCode+'\nreturn { fixtureFor, accounts, transactions, today }')()
let validToken = 'not-signed-in', refreshes=0, events=[], refuseRefresh=false, mutationFails=false, version=1
const json=(res,status,value,headers={})=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'private, no-store',...headers});res.end(JSON.stringify(value))}
const api=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost:4010'), p=url.pathname
 if(p==='/__test/reset'){validToken='not-signed-in';refreshes=0;events=[];refuseRefresh=false;mutationFails=false;version=1;return json(res,200,{ok:true})}
 if(p==='/__test/expire'){validToken='expired';return json(res,200,{ok:true})}
 if(p==='/__test/refuse'){refuseRefresh=true;return json(res,200,{ok:true})}
 if(p==='/__test/fail-mutation'){mutationFails=true;return json(res,200,{ok:true})}
 if(p==='/__test/switch'){version=2;return json(res,200,{ok:true})}
 if(p==='/__test/events')return json(res,200,{refreshes,events})
 const hasRefresh=(req.headers.cookie||'').includes('klipper_refresh=synthetic')
 events.push({p,method:req.method,query:url.search,search:req.headers['x-search']||null,hasRefresh,authorized:req.headers.authorization===('Bearer '+validToken)})
 if(!p.startsWith('/api/v1/'))return json(res,404,{error:'not found'})
 if(p.endsWith('/auth/sign_in')){
  validToken='synthetic-access-0'
  return json(res,200,{token:validToken,user:fixtureFor('/users/me')},{'Set-Cookie':'klipper_refresh=synthetic; Path=/api/v1/auth; HttpOnly; SameSite=Lax; Max-Age=2592000'})
 }
 if(p.endsWith('/auth/refresh')){
  ++refreshes
  if(!hasRefresh||refuseRefresh)return setTimeout(()=>json(res,401,{error:'invalid refresh'},{'Set-Cookie':'klipper_refresh=; Path=/api/v1/auth; HttpOnly; SameSite=Lax; Max-Age=0'}),150)
  // Delay only the synthetic refresh, allowing simultaneous 401s to arrive.
  return setTimeout(()=>{validToken='synthetic-access-'+refreshes;json(res,200,{token:validToken,user:fixtureFor('/users/me')})},150)
 }
 if(req.headers.authorization!=='Bearer '+validToken)return json(res,401,{error:'unauthorized'})
 if(mutationFails && p.endsWith('/accounts/1') && req.method==='PATCH')return json(res,503,{error:'synthetic unavailable'})
 if(p.endsWith('/users/logout')){
  validToken='not-signed-in'
  return json(res,200,{ok:true},{'Set-Cookie':'klipper_refresh=; Path=/api/v1/auth; HttpOnly; SameSite=Lax; Max-Age=0'})
 }
 if(p.endsWith('/accounts/1/balance-history'))return json(res,200,{account:accounts[0],opening_balance:'1000.00',closing_balance:'1300.00',entries:[{id:1,occurred_on:today,description:'Movimento sintético',delta:'300.00',balance:'1300.00'}]})
 if(p.endsWith('/budgets/summary'))return json(res,200,{rows:[],totals:{amount_limit:0,spent:0}})
 if(p.endsWith('/investments/portfolio'))return json(res,200,{total_invested:0,allocation:[],investments:[]})
 if(p.endsWith('/transactions')){
   if(req.headers['x-search'])return json(res,200,transactions.filter(t=>t.description.includes(decodeURIComponent(req.headers['x-search']))))
   if(url.searchParams.get('cursor'))return json(res,200,transactions.slice(6))
   if(url.searchParams.get('per_page')==='1')return json(res,200,transactions.slice(0,1))
   return json(res,200,transactions.slice(0,6),{'X-Next-Cursor':'synthetic-next','X-Per-Page':'50'})
 }
 return json(res,200,fixtureFor(p))
}).listen(4010,'127.0.0.1')
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'}
function staticHost(port,folder,fallback) {
 createServer((req,res)=>{
   const root=resolve(port===4104&&version===2?'dist-b':folder)
   const u=new URL(req.url,'http://localhost'),path=u.pathname
   if(path.startsWith('/api/')){
    const proxy=request({host:'127.0.0.1',port:4010,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:4010','x-forwarded-host':req.headers.host,'x-forwarded-proto':'http'}},up=>{res.writeHead(up.statusCode,up.headers);up.pipe(res)})
    proxy.on('error',()=>json(res,502,{error:'mock down'}));req.pipe(proxy);return
   }
   let f=resolve(root,'.'+decodeURIComponent(path))
   if(f!==root&&!f.startsWith(root+sep))return json(res,400,{error:'invalid'})
   try{if(statSync(f).isDirectory())f=resolve(f,'index.html');if(!statSync(f).isFile())throw Error()}catch{if(extname(path))return json(res,404,{});f=resolve(root,fallback)}
   let body=readFileSync(f);const ext=extname(f)
   const h={'Content-Type':types[ext]||'application/octet-stream','Cache-Control':'no-store'}
   if(ext==='.html'){
    // Test-only static CSP: hash executable inline scripts; never reuse a static nonce.
    const html=port===4104?body.toString():body.toString().replace(/ nonce="[^"]*"/g,'')
    const hashes=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(m=>!/(\bsrc\s*=|type=["']application\/json)/.test(m[1])).map(m=>"'sha256-"+createHash('sha256').update(m[2]).digest('base64')+"'")
    h['Content-Security-Policy']=`default-src 'self'; script-src 'self'${port===4104?'':' '+hashes.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
    body=Buffer.from(html)
   }
   res.writeHead(200,h);res.end(body)
 }).listen(port,'127.0.0.1')
}
if(process.env.NUXT4_STATIC==='1')staticHost(4103,'nuxt4/.output/public','200.html')
staticHost(4104,'vite/dist','index.html')
console.log('Synthetic API 4010; static Vite host 4104')
