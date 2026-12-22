import {webClip} from './mac/iphone.mjs'
import http from 'node:http'
import https from 'node:https'
import {identity,trustedDevice} from './secure.mjs'
import {createTransfers} from './transfers.mjs'
import {controller,command} from './controls.mjs'
process.umask(0o077)
import {randomBytes,randomInt,randomUUID} from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import {join} from 'node:path'
import {makeRelay,launchLink,sharedLink,audioControl} from './relay.mjs'
const dataDir=process.env.PINCHY_DATA||'private'
fs.mkdirSync(dataDir,{recursive:true,mode:0o700})
const relay=makeRelay()
let validUntil=0
let audioBusy=false
import QR from 'qrcode'
import {meetingCode} from './join.mjs'
import {Hint,parse,movie,regularChrome,meeting,joinMeeting,refresh,sample,media,control,access,shutdown} from './actions.mjs'
const port=Number(process.env.PORT||8765), local='127.0.0.1:'+port
const token=()=>randomBytes(24).toString('hex')
function ip(){
 const n=os.networkInterfaces()
 const ifaces=['en0','en1',...Object.keys(n).filter(x=>/^en[0-9]+$/.test(x))]
 return ifaces.flatMap(x=>n[x]||[]).find(a=>a.family==='IPv4'&&!a.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))?.address||''
}
let address,code,secret,qr,installQR,paired='',lastSeen=0,bad=0,lock=0
const device='Mac',phonePort=port+1
const trust=trustedDevice(dataDir,port),transfers=createTransfers(dataDir,port)
paired=!!trust.info()
const input=controller()
let inputState=await input({op:'status'}),fingerprint='',mobile
const refreshInput=async()=>{inputState=await input({op:'status'})}
setInterval(refreshInput,2000).unref()
function rotate(){
 validUntil=Date.now()+300000
 code=String(randomInt(100000,1000000));secret=token();bad=0;lock=0
 const link='https://'+address+':'+phonePort+'/#'+secret
 installQR=QR.toDataURL('https://'+address+':'+phonePort+'/',{margin:4,width:480,errorCorrectionLevel:'M'})
 qr=QR.toDataURL(link,{margin:2,width:440,color:{dark:'#15221e',light:'#ffffff'}})
}
address=ip();rotate();if(paired){secret='';code=''}

const store=join(dataDir,port===8765?'events.json':'events-'+port+'.json')
const events=fs.existsSync(store)?JSON.parse(fs.readFileSync(store)):[]
let current=null, demo=null
function demoNumber(){
 if(demo&&Date.now()>=demo.until)demo=null
 return demo?.target||''
}
const lastCall=()=>tasks.find(t=>['join','meeting'].includes(t.kind)&&t.sent)
function needsCheck(){
 const last=lastCall()
 return last?.status==='verify'&&Date.now()-last.end<90000
}
function requestCode(t){
 t.status='needcode'
 t.steps.push({name:t.short?'已识别演示短码 1234':'需要补充会议号',at:Date.now()})
 t.note=t.short?'1234 是 Pinchy 小钳 演示短码。输入真实会议号，绑定后 30 分钟内可用 1234 加入该会议。':'请输入一个 9 位普通会议号或 10 位个人会议号。'
}
const tasks=[],requests=new Map()
let permission=await access()
refresh().catch(()=>{})
setInterval(()=>{refresh().catch(()=>{}); access().then(x=>permission=x)},1800000)
function save(task){
 const {id,kind,start,end,status,assisted}=task
 const row={id,kind,start,end,status,assisted:!!assisted,steps:task.steps.map(s=>({at:s.at,name:s.name.startsWith('选中')?'已选择电影':s.name})),reason:status!=='success'?task.note:''}
 const old=events.findIndex(x=>x.id===id)
 if(old>=0)events[old]=row;else events.unshift(row)
 events.splice(300)
 fs.writeFileSync(store+'.tmp',JSON.stringify(events),{mode:0o600})
 fs.renameSync(store+'.tmp',store)
}
async function run(t){
 current=t;t.status='running';t.note='';t.end=null
 const log=name=>t.steps.push({name,at:Date.now()})
 try{
 if(!t.steps.length)log('Mac 已接收指令')
 if(t.kind==='clarify')throw new Hint('请明确说“创建一个腾讯会议”，或“加入腾讯会议”并附上会议号。')
 if(t.kind==='other')throw new Hint('可以发送支持的网页链接、播放电影、电影预告、创建或加入腾讯会议。请换一种说法。')
 const result=t.kind==='link'?await launchLink(t.link):['movie','film'].includes(t.kind)?await movie(t,log):t.kind==='join'?await joinMeeting(t,log):await meeting(t,log)
 if(t.bindOnSuccess&&tasks.includes(t)){demo={target:t.target,until:Date.now()+30*60*1000};delete t.bindOnSuccess;log('演示短码 1234 已绑定 30 分钟')}
 t.result=result;t.status=result.manual?'manual':'success';log(result.message)
 }catch(e){
 t.status=(e.recheck||t.sent)?'verify':'failed'
 t.note=e instanceof Hint?e.message:t.sent?'尚未核实会议，请查看 Mac 后重新核对。':'运行中断，请检查 Chrome 或腾讯会议窗口后重试。'
 if(!(e instanceof Hint))console.error(t.kind,e.name)
 }finally{
 t.end=Date.now();current=null;save(t)
 }
}
const pub=t=>{
 const {sent,query,target,link,...obj}=t
 if(t.result?.number&&Date.now()-t.end>900000)obj.result={message:t.result.message,title:'号码已过期，请在 Mac 查看'}
 return obj
}
function stats(){
 const today=new Date().setHours(0,0,0,0),rows=events.filter(t=>t.start>=today)
 const supported=rows.filter(t=>["link","film","movie","meeting","join"].includes(t.kind))
 const done=supported.filter(t=>t.status==='success'),times=done.map(x=>(x.end-x.start)/1000).sort((a,b)=>a-b),n=times.length
 return {total:supported.length,done:n,auto:done.filter(t=>!t.assisted).length,median:n?((times[(n-1)>>1]+times[n>>1])/2).toFixed(1):'—',rows:events.slice(0,40)}
}
const files={'/translate.js':'translate.js','/remote.js':'remote.js','/remote.css':'remote.css','/companion.js':'companion.js','/companion.css':'companion.css','/companion.webp':'companion.webp','/manifest.webmanifest':'manifest.webmanifest','/icon-180.png':'icon-180.png','/icon-192.png':'icon-192.png','/icon-512.png':'icon-512.png','/':'index.html','/admin':'index.html','/app.js':'app.js','/style.css':'style.css','/logo.svg':'logo.svg'}
const mimes={webp:'image/webp',webmanifest:'application/manifest+json',png:'image/png',html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}
async function handler(req,res){
 const reply=(data,status=200,type='application/json')=>{res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"});res.end(type==='application/json'?JSON.stringify(data):data)}
 const fail=(error,status=400)=>reply({error},status)
 try{
 const host=req.headers.host,admin=!req.socket.encrypted&&req.socket.remoteAddress==='127.0.0.1'&&[local,'localhost:'+port].includes(host)
 if(!admin&&(!req.socket.encrypted||!address||host!==address+':'+phonePort))return fail('地址无效',403)
 const path=req.url.split('?')[0]
 if(req.method==='GET'&&path==='/ready'&&admin)return reply({app:'Pinchy 小钳',pid:process.pid})
 if(req.method==='GET'&&path==='/iphone.mobileconfig'&&admin&&address){
   res.setHeader('Content-Disposition','attachment; filename="Pinchy-iPhone.mobileconfig"')
   return reply(webClip(address,phonePort),200,'application/x-apple-aspen-config')
 }
 if(req.method==='GET'&&Object.hasOwn(files,path)){
 if(path==='/admin'&&!admin)return fail('请在 Mac 上查看后台',403)
 const f=files[path];return reply(fs.readFileSync('public/'+f),200,mimes[f.split('.').pop()])
 }
 const phone=!admin&&trust.accepts(req.headers.cookie)
 const origin=(admin?'http://':'https://')+host
 if(req.headers.origin&&req.headers.origin!==origin)return fail('请求无效',403)
 if(!admin&&!phone&&path!=='/api/pair')return fail('请在 Mac 上扫码配对',401)
 if(phone)lastSeen=Date.now()
 if(req.method==='GET'&&path.startsWith('/receive/')){
  if(!transfers.download(path.slice(9),admin,res))return fail('文件不可用或已过期',404)
  return
 }
 if(req.method!=='POST')return fail('请求无效',403)
 if(path==='/api/upload'){
  if(!paired||!trust.info())return fail('请先连接手机')
  if(req.headers['content-type']!=='application/octet-stream'||!req.headers['x-file-name'])return fail('无效文件')
  try{return reply(await transfers.upload(req,admin,decodeURIComponent(req.headers['x-file-name'])))}
  catch(e){return fail(e.message)}
 }
 if(req.headers['content-type']!=='application/json')return fail('请求无效',403)
 req.setEncoding('utf8');let s='';for await(const chunk of req){s+=chunk;if(s.length>10000)return fail('内容太长')}
 const data=JSON.parse(s||'{}')
 if(path==='/api/pair'){
 if(admin)return fail('请从手机配对',403)
 if(current)return fail('请等待旧任务结束后重新配对')
 if(paired)return fail('已有配对设备，请在电脑上断开并重新配对')
 if(Date.now()<lock)return fail('尝试过于频繁，请稍后再试')
 if(Date.now()>=validUntil||!secret||(!data.key||data.key!==secret)&&(!data.code||data.code!==code)){if(++bad>=6){lock=Date.now()+30000;bad=0}return fail('配对已失效，请在 Mac 刷新二维码')}
 res.setHeader('Set-Cookie',trust.issue(req.headers['user-agent']));paired=true;secret='';code='';lastSeen=Date.now();return reply({ok:true})
 }
 if(!admin&&!trust.accepts(req.headers.cookie))return fail('请重新配对',401)
 if(path==='/api/input'){
  const cmd=command(data)
  if(!cmd)return fail('操作不支持')
  const result=await input(cmd)
  if(result==='ok')return reply({ok:true})
  return fail(result==='ax'?'请在 Mac 上允许小钳使用辅助功能':result==='locked'?'请先解锁 Mac':'输入控制暂不可用，请检查 Mac')
 }
 if(path==='/api/request-access'&&admin){await input({op:'request'});await refreshInput();return reply({ok:true})}
 if(path==='/api/clear-file'){transfers.remove(data.id);return reply({ok:true})}
 if(path==='/api/state'){
 const state={device,files:transfers.list(),inputState,inbox:relay.read(),shortTail:demoNumber().slice(-4),active:current?.id,history:tasks.slice(0,16).map(pub),media,sample:sample()}
 if(admin&&data.iphone)return reply({qr:address?await installQR:'',code,paired:!!paired,online:Date.now()-lastSeen<8000,address,port:phonePort,fingerprint})
 if(admin&&data.admin)Object.assign(state,{qr:secret&&address?await qr:'',code,address,port:phonePort,fingerprint,trusted:trust.info(),paired:!!paired,online:Date.now()-lastSeen<8000,permission,stats:stats()})
 return reply(state)
 }
 if(path==='/api/reset'&&admin){disconnect();permission=await access();return reply({ok:true})}
 if(path==='/api/relay'&&admin){
  if(!paired)return fail('先连接手机')
  if(typeof data.text!=='string'||!data.text.trim()||data.text.length>2048)return fail('请输入 1 到 2048 个字')
  return reply({id:relay.send(data.text).id})
 }
 if(path==='/api/relay-seen'&&phone){relay.mark(data.id);return reply({ok:true})}
 if(path==='/api/relay-clear'){if(relay.read()?.id===data.id)relay.clear();return reply({ok:true})}
 if(path==='/api/audio'){
  if(audioBusy)return fail('请稍候')
  audioBusy=true
  try{return reply(await audioControl(data.action))}
  catch{return fail('此 Mac 当前无法调节输出音量')}
  finally{audioBusy=false}
 }
 if(path==='/api/submit'){
 if(typeof data.id!=='string'||!/^[a-zA-Z0-9-]{8,80}$/.test(data.id))return fail('请求编号无效')
 if(requests.has(data.id))return reply({id:requests.get(data.id)})
 if(current)return fail('Mac 正在处理上一条任务，请稍候')
 const text=typeof data.text==='string'?data.text.trim():''
 if(!text||text.length>2048)return fail('内容为空或超过 2048 字')
 const isLink=/[a-z][a-z0-9+.-]*:\/\//i.test(text)
 const url=isLink?sharedLink(text):null
 if(isLink&&!url?.launch)return fail('请只粘贴一条受支持的 HTTPS 链接，如 B 站、YouTube、GitHub 或 Apple。')
 if(!url&&text.length>120)return fail('普通指令最多 120 字')
 const intent=url?{kind:'link',link:url.url}:parse(text)
 if(['meeting','join'].includes(intent.kind)&&needsCheck())return fail('上次会议尚未核实，请先点“重新核对”')
 if(intent.short)intent.target=demoNumber()
 const display=url?'打开 '+url.host:intent.kind==='join'?'加入腾讯会议'+(intent.short?' · 短码 1234':''):intent.kind==='movie'?text:text.replace(/[0-9０-９][0-9０-９ —-]{3,}/g,'••••')
 const t={...intent,text:display,id:randomUUID(),start:Date.now(),steps:[]}
 tasks.unshift(t);tasks.splice(40)
 requests.set(data.id,t.id);if(requests.size>2000)requests.delete(requests.keys().next().value)
 if(t.kind==='join'&&!t.target)requestCode(t)
 else run(t)
 return reply({id:t.id})
 }
 if(path==='/api/join-code'){
 const t=tasks.find(t=>t.id===data.id)
 if(current||t?.kind!=='join'||t.status!=='needcode')return fail('当前任务已变更，请刷新查看')
 if(needsCheck())return fail('请先核对上一场会议')
 const target=typeof data.number==='string'?meetingCode(data.number):''
 if(!target)return fail('请填写 9 位或 10 位真实会议号')
 if(t.short)t.bindOnSuccess=true
 t.target=target
 t.steps.push({name:t.short?'已收到短码对应的会议号':'已收到会议号',at:Date.now()})
 run(t)
 return reply({id:t.id})
 }
 if(path==='/api/forget-code'){
 for(const t of tasks)delete t.bindOnSuccess
 demo=null;return reply({ok:true})
 }
 if(path==='/api/verify'){
 const t=tasks.find(t=>t.id===data.id)
 if(current||!t||t.status!=='verify'||lastCall()!==t)return fail('该任务无法继续核对')
 t.assisted=true;run(t);return reply({id:t.id})
 }
 if(path==='/api/film-open'){
 const t=tasks.find(x=>x.id===data.id)
 if(current||t?.kind!=='film'||!t.result?.manual)return fail('请重新选择影片')
 try{await regularChrome(t.result.link)}catch{return fail('无法打开 Chrome，请在 Mac 检查浏览器。')}
 t.result.message='已交给常用 Chrome'
 t.result.source='请在 Mac 上查看 B 站播放页。登录、会员和播放控制由 B 站处理。'
 t.steps.push({name:'已请求常用 Chrome 打开影片，播放待确认',at:Date.now()})
 save(t)
 return reply({ok:true})
 }
 if(path==='/api/control'&&['play','pause','sound','close'].includes(data.action)){
 if(!media||current)return fail('播放状态已变化，请稍候')
 await control(data.action);return reply({ok:true})
 }
 fail('没有这个操作',404)
 }catch(e){console.error(e.name);if(!res.headersSent)fail('请求失败，请刷新后再试',500)}
}
function disconnect(){
 trust.revoke()
 paired=false;lastSeen=0;demo=null;tasks.length=0;requests.clear()
 relay.clear();transfers.clear();input({op:'release'});rotate()
}
function listenPhone(){
 if(mobile){mobile.close();mobile.closeAllConnections();mobile=null}
 fingerprint=''
 if(!address)return
 const options=identity(dataDir,address)
 fingerprint=options.fingerprint
 mobile=https.createServer(options,handler)
 mobile.listen(phonePort,address)
}
const srv=http.createServer(handler)
listenPhone()
setInterval(()=>{
 if(paired&&!trust.info())disconnect()
 const next=ip()
 if(next!==address){
  address=next;listenPhone();rotate();if(paired){secret='';code=''}
 }else if(!paired&&Date.now()>=validUntil)rotate()
},5000)
srv.listen(port,'127.0.0.1',()=>{if(port===8765)fs.writeFileSync(join(dataDir,'pid'),String(process.pid));console.log('http://'+local+'/admin','mobile',address)})
async function stop(){srv.close();mobile?.close();transfers.clear();await shutdown();process.exit(0)}
process.on('SIGINT',stop);process.on('SIGTERM',stop)
if(process.env.PINCHY_PARENT){
 const parent=Number(process.env.PINCHY_PARENT)
 setInterval(()=>{if(process.ppid!==parent)stop()},2500).unref()
}
