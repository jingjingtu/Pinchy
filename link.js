import {connect} from './mqtt.js'

// The public services only carry encrypted, non-retained messages.
// Pairing uses the QR secret. Each pair then switches to an ephemeral session key.
const endpoints=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt']
const utf8=new TextEncoder(),read=new TextDecoder(),sub=crypto.subtle
const rnd=n=>crypto.getRandomValues(new Uint8Array(n))
const to64=a=>btoa(String.fromCharCode(...a))
const from64=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0))
const curve={name:'ECDH',namedCurve:'P-256'}
const aes={name:'AES-GCM',length:256}
export async function pair({secret,phone,display,open,receive,stop,online}){
 const id=new Uint8Array(await sub.digest('SHA-256',secret))
 const base='pinchy/v1/'+Array.from(id,x=>x.toString(16).padStart(2,'0')).join('')+'/'
 const me=phone?'m':'d',other=phone?'d':'m'
 const qrKey=await sub.importKey('raw',secret,aes,false,['encrypt','decrypt'])
 const local=await sub.generateKey(curve,false,['deriveKey'])
 const pub=to64(new Uint8Array(await sub.exportKey('raw',local.publicKey)))
 const clients=[],up=new Set()
 let remote,session,active,done=false,visible=false,paired=false,last=Date.now(),highest=0,count=0,expires=0,serial=Promise.resolve(),outbox=Promise.resolve()
 const now=()=>Date.now()
 const publish=(c,buf)=>new Promise((resolve,reject)=>{
  if(!c?.connected||!up.has(c))return reject(Error('offline'))
  const timeout=setTimeout(()=>reject(Error('timeout')),10000)
  c.publish(base+other,buf,{qos:1,retain:false},err=>{clearTimeout(timeout);err?reject(err):resolve()})
 })
 async function packet(obj,isPair=false){
  const iv=rnd(12),ad=utf8.encode(me+(isPair?'pair':'data'))
  const payload=await sub.encrypt({name:'AES-GCM',iv,additionalData:ad},isPair?qrKey:session,utf8.encode(JSON.stringify(obj)))
  const buf=new Uint8Array(13+payload.byteLength)
  buf[0]=Number(isPair);buf.set(iv,1);buf.set(new Uint8Array(payload),13)
  return buf
 }
 async function handshake(c,type,to=remote){
  const buf=await packet({type,from:pub,to},true)
  if(!done)await publish(c,buf)
 }
 const tell=(...args)=>handshake(...args).catch(()=>{})
 function send(obj){
  const next=outbox.then(async()=>{
   if(!paired||done)throw Error('offline')
   const packetBytes=await packet({n:++count,obj})
   await publish(active,packetBytes)
  })
  outbox=next.catch(()=>{})
  return next
 }
 function finish(){
  if(done)return
  done=true;clearInterval(tick)
  for(const c of clients)c.end(true)
 }
 function fail(reason){finish();stop(reason)}
 async function process(c,buf){
  if(done||buf.length<30||buf.length>80000)return
  const isPair=buf[0]===1
  if(!isPair&&(!paired||c!==active))return
  const ad=utf8.encode(other+(isPair?'pair':'data'))
  const plain=await sub.decrypt({name:'AES-GCM',iv:buf.subarray(1,13),additionalData:ad},isPair?qrKey:session,buf.subarray(13))
  const m=JSON.parse(read.decode(plain))
  if(done)return
  if(!isPair){
   if(!Number.isSafeInteger(m.n)||m.n<=highest)return
   highest=m.n;last=now();receive(m.obj);return
  }
  if(m.to&&m.to!==pub)return
  if(m.type==='busy'&&phone&&!paired)return fail('配对码已使用或已过期')
  if(!phone&&m.type==='hello'){
   if(remote&&remote!==m.from){tell(c,'busy',m.from);return}
   if(!paired&&now()>expires)return
  }else if(!(phone&&m.type==='welcome'&&m.to===pub))return
  if(remote&&remote!==m.from)return
  if(!session){
   const key=await sub.importKey('raw',from64(m.from),curve,false,[])
   session=await sub.deriveKey({name:'ECDH',public:key},local.privateKey,aes,false,['encrypt','decrypt'])
   remote=m.from;active=c
  }
  if(c!==active)return
  if(!phone)await handshake(c,'welcome')
  if(!paired&&!done){
   paired=true;last=now();open()
   send({t:'ping'}).catch(()=>{})
  }
 }
 const started=now()
 const tick=setInterval(()=>{
  if(done)return
  if(!paired){
   if(!visible&&now()-started>26000)return fail('配对服务暂时不可用，请检查网络后重试')
   if(phone&&now()-started>23000)return fail('没有找到电脑，请打开最新网页，刷新二维码再扫一次')
   if(phone)for(const c of up)tell(c,'hello')
   return
  }
  if(online()){last=now();return}
  if(now()-last>65000)return fail('另一台设备已离线，请重新配对')
  if(now()-last>9000)send({t:'ping'}).catch(()=>{})
 },1500)
 for(const url of endpoints){
  const c=connect(url,{protocolVersion:4,clean:true,connectTimeout:9000,keepalive:25,reconnectPeriod:4000,queueQoSZero:false,resubscribe:false,clientId:'pc'+Array.from(rnd(10),n=>n.toString(16).padStart(2,'0')).join('')})
  clients.push(c)
  c.on('error',()=>{})
  c.on('close',()=>up.delete(c))
  c.on('connect',()=>c.subscribe(base+me,{qos:1},(err,acks)=>{
   if(done||err||acks?.[0]?.qos===128)return
   up.add(c)
   if(!visible){visible=true;expires=now()+300000;if(!phone)display()}
   if(phone&&!paired)tell(c,'hello')
  }))
  c.on('message',(topic,buf,p)=>{
   if(p.retain||topic!==base+me||done)return
   serial=serial.then(()=>process(c,buf)).catch(()=>{})
  })
 }
 return {send,finish,close:()=>{if(paired&&!done)send({t:'end'}).catch(()=>{}).finally(finish);else finish()}}
}
