import {pair} from './link.js'
import QR from './qr.js'
const $=id=>document.getElementById(id), show=(id,v=true)=>$(id).hidden=!v, put=(id,t)=>$(id).textContent=t
const wait=t=>new Promise(r=>setTimeout(r,t)), rand=n=>crypto.getRandomValues(new Uint8Array(n))
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
const bytes=s=>Uint8Array.from(s.match(/../g),b=>parseInt(b,16))
const b64=b=>{let s='';for(let n=0;n<b.length;n+=8192)s+=String.fromCharCode(...b.subarray(n,n+8192));return btoa(s)}
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
let link
if(location.search.startsWith('?r='))history.replaceState(null,'',location.pathname+location.hash)
const home=location.origin+location.pathname, phone=location.hash.startsWith('#p=')
const secret=phone?location.hash.slice(3):hex(rand(32)), url=home+'#p='+secret
let peer,channel,ready=false,ended=false,fast=false,linked=false,until=0,tm
const limit=()=>fast?64*1024*1024:1024*1024
if(phone){
 history.replaceState(null,'',home)
 document.body.classList.add('phone')
 put('headline','正在连接电脑');put('hint','请保持电脑网页打开');put('count','配对成功后会自动进入');show('refresh',false)
 put('hello','已连接电脑');put('screenTitle','放映遥控');put('guide','请先在电脑网页中选择放映文件');show('open',false)
 put('note','遥控范围仅限已配对的电脑网页。')
}
function toast(s){clearTimeout(tm);put('toast',s);show('toast');tm=setTimeout(()=>show('toast',false),3200)}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('已复制')}catch{prompt('请手动复制',t)}}
$('copy').onclick=()=>copy(url)
$('help').onclick=()=>document.querySelector('dialog').showModal()
$('ok').onclick=()=>document.querySelector('dialog').close()
document.querySelectorAll('.pet').forEach(p=>p.onclick=()=>{
 p.classList.add('wave')
 if(ready)toast('小钳在！试试给另一台设备发张照片吧。')
 else{put('bubble','嗨，我是小钳！');show('bubble')}
 setTimeout(()=>{show('bubble',false);p.classList.remove('wave')},2200)
})
const narrow=matchMedia('(max-width:740px)')
let tab=false
function tabs(v){tab=v;show('transfer',!v||!(phone||narrow.matches));show('theater',v||!(phone||narrow.matches));$('chatTab').classList.toggle('active',!v);$('showTab').classList.toggle('active',v)}
$('chatTab').onclick=()=>tabs(false);$('showTab').onclick=()=>tabs(true);narrow.onchange=()=>tabs(tab)
const relay=obj=>link.send(obj)
async function send(obj,direct=fast){
 if(ended||!ready)throw Error('disconnected')
 if(!direct)return relay(obj)
 if(channel?.readyState!=='open')throw Error('closed')
 channel.send(JSON.stringify(obj))
}
function stop(why){
 if(ended)return
 ended=true;ready=false;peer?.close();setTimeout(()=>link?.finish(),1400)
 document.body.classList.remove('online')
 put('status','未连接');show('qr',false);show('hint');show('copy',false);show('refresh')
 put('refresh',phone?'返回首页':'重新生成二维码')
 put('headline','连接已结束');put('hint',why);put('count',phone?'请用手机相机重新扫码':'请重新配对')
 if(linked){
  put('hello','连接已断开');put('pipe','请先保存收到的文件');put('end',phone?'返回首页':'重新配对')
  for(const n of ['choose','text','send','prev','next','seek','toggle','mute'])$(n).disabled=true
  toast(why)
 }
}
function closeRoom(){
 if(ended)return
 if(fast&&channel?.readyState==='open')channel.send('{"t":"end"}')
 link?.close()
}
function reset(){closeRoom();ended=true;location.replace(home+'?r='+Date.now())}
$('refresh').onclick=reset
$('end').onclick=()=>{
 if(ended){reset();return}
 closeRoom();stop('连接已断开，收到的文件仍可保存')
}
window.addEventListener('pagehide',closeRoom)
window.addEventListener('pageshow',e=>{if(e.persisted)stop('请重新扫码')})
function label(){
 put('pipe',fast?'设备直连 · 已加密':'加密中转 · 已连接')
 put('limit',fast?'每个文件最大 64 MB · 可拖入文件':'公共测试服务加密中转 · 单个文件 ≤ 1 MB · 请勿传输敏感信息')
}
function connected(){
 if(ready||ended)return
 ready=linked=true;
 document.body.classList.add('online');put('status','已连接');show('start',false);show('desk');tabs(false);label()
 put('foot','请保持页面打开，离开前保存文件')
 if(!phone)setTimeout(()=>{if(ready)negotiate().catch(()=>{})},400)
}
function attach(dc){
 channel=dc;dc.binaryType='arraybuffer'
 dc.onmessage=e=>{try{if(typeof e.data==='string')receive(JSON.parse(e.data),1);else chunk(new Uint8Array(e.data))}catch{toast('未能读取消息')}}
 dc.onopen=async()=>{
  // Finish any file already being sent over the relay before changing paths.
  let pending
  do{pending=queue;await pending}while(pending!==queue)
  if(ended||dc.readyState!=='open')return
  fast=true;label();

  if(!phone)sync()
 }
 dc.onclose=()=>{if(fast&&!ended){fast=false;label();toast('直连中断，已切换到加密中转')}}
}
async function negotiate(offer){
 if(!window.RTCPeerConnection)return
 const pc=peer=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
 if(phone){pc.ondatachannel=e=>attach(e.channel);await pc.setRemoteDescription(offer)}
 else attach(pc.createDataChannel('pinchy',{ordered:true}))
 await pc.setLocalDescription(phone?await pc.createAnswer():await pc.createOffer())
 for(let i=0;i<16&&pc.iceGatheringState!=='complete';i++)await wait(100)
 await relay({t:'rtc',sdp:pc.localDescription})
}
function draw(){
 const q=QR.create(url,{errorCorrectionLevel:'M'}).modules,c=$('qr'),n=10
 c.width=c.height=(q.size+8)*n;const g=c.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='#191a27'
 for(let y=0;y<q.size;y++)for(let x=0;x<q.size;x++)if(q.get(y,x))g.fillRect((x+4)*n,(y+4)*n,n,n)
 show('hint',false);show('qr');$('copy').disabled=false;put('status','等待扫码')
 const tick=()=>{
  if(ended||linked)return
  const s=Math.ceil((until-Date.now())/1000)
  if(s<=0){stop('二维码已过期');return}
  put('count','配对码有效期 '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0'));setTimeout(tick,1000)
 };tick()
}
async function start(){
 if(!/^[a-f0-9]{64}$/.test(secret))return stop('配对链接不完整')
 link=await pair({secret:bytes(secret),phone,display:()=>{until=Date.now()+300000;draw()},open:connected,receive,stop,online:()=>fast})
}
function add(tag,el,txt){const n=document.createElement(tag);n.textContent=txt;el.append(n);return n}
function entry(mine,txt){
 show('empty',false);const log=$('log'),el=add('div',log,'');el.className='msg'+(mine?' mine':'')
 add('div',el,txt);log.scrollTop=log.scrollHeight
 if(!mine&&tab){tabs(false);toast('收到新内容')}
 return el
}
function message(s,mine){
 const el=entry(mine,s);add('button',el,'复制').onclick=()=>copy(s)
 try{const u=new URL(s);if(['https:','http:'].includes(u.protocol)){
 const a=add('a',el,'打开链接');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer'
 }}catch{}
 $('log').scrollTop=$('log').scrollHeight
}
$('send').onclick=async()=>{
 const s=$('text').value.trim()
 if(!s)return toast('先输入文字或链接')
 try{await send({t:'text',s});message(s,true);$('text').value=''}catch{toast('发送失败，请重试')}
}
$('text').onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter')$('send').click()}
const pending=new Map()
const inbox=[null,null];let queue=Promise.resolve()
function chunk(data,path=1){
 const incoming=inbox[path]
 if(!incoming)return
 incoming.got+=data.length
 if(incoming.got>incoming.size||!data.length){inbox[path]=null;return}
 incoming.parts.push(data);incoming.line.textContent='接收中 '+Math.round(incoming.got/incoming.size*100)+'%'
}
function files(list){
 for(const f of list)queue=queue.then(async()=>{
  if(!ready)return
  const direct=fast
  if(f.size>limit()){entry(true,f.name+' 超出大小限制，请选择更小的文件');return}
  const tag=hex(rand(10)),line=add('small',entry(true,f.name),'发送中…')
  pending.set(tag,line);$('log').scrollTop=$('log').scrollHeight
  try{
   await send({t:'file',name:f.name.slice(0,250),size:f.size,tag},direct)
   const step=direct?16384:24000
   for(let i=0;i<f.size;i+=step){
    const data=new Uint8Array(await f.slice(i,i+step).arrayBuffer())
    if(direct){
     let j=0;while(channel.bufferedAmount>512000){if(++j>1000||ended)throw Error();await wait(20)}
     channel.send(data)
    }else await relay({t:'chunk',s:b64(data)})
    line.textContent='发送中 '+Math.min(100,Math.floor(100*(i+step)/f.size))+'%'
   }
   line.textContent='等待接收';await send({t:'done',tag},direct)
   setTimeout(()=>{if(pending.delete(tag))line.textContent='未收到确认，请重试'},60000)
  }catch{line.textContent='发送失败，请重试';pending.delete(tag)}
 })
}
$('choose').onclick=()=>$('upload').click()
$('upload').onchange=e=>{files(e.target.files);e.target.value=''}
window.ondragover=e=>e.preventDefault()
window.ondrop=e=>{e.preventDefault();if(ready)files(e.dataTransfer.files)}
function receive(m,path=0){
 const incoming=inbox[path]
 

 if(m.t==='rtc'){
  if(phone&&!peer&&m.sdp.type==='offer')negotiate(m.sdp).catch(()=>{})
  if(!phone&&peer&&m.sdp.type==='answer')peer.setRemoteDescription(m.sdp).catch(()=>{})
 }
 if(m.t==='end')stop('另一台设备已离开')
 if(m.t==='text'&&typeof m.s==='string'&&m.s.length<=4000)message(m.s,false)
 if(m.t==='file'&&Number.isInteger(m.size)&&m.size>=0&&m.size<=limit()&&typeof m.name==='string'){
  const name=m.name.replace(/[\/\\\x00-\x1f\u202a-\u202e]/g,'_').slice(0,250)
  const el=entry(false,name),line=add('small',el,'接收中…')
  inbox[path]={name,size:m.size,tag:m.tag,el,line,got:0,parts:[]}
 }
 if(m.t==='chunk')chunk(un64(m.s),path)
 if(m.t==='done'&&incoming&&m.tag===incoming.tag){
  const f=incoming;inbox[path]=null
  if(f.got!==f.size){f.line.textContent='接收失败';return}
  f.line.textContent=f.size<1024?f.size+' B':(f.size/1024).toFixed(1)+' KB'
  const a=add('a',f.el,'保存文件');a.download=f.name;a.href=URL.createObjectURL(new Blob(f.parts,{type:'application/octet-stream'}))
  $('log').scrollTop=$('log').scrollHeight
  send({t:'ack',tag:m.tag}).catch(()=>{})
 }
 if(m.t==='ack'&&pending.has(m.tag)){pending.get(m.tag).textContent='对方已收到';pending.delete(m.tag)}
 if(m.t==='state'&&phone)paint(m)
 if(m.t==='cmd'&&!phone)command(m.cmd,m.value)
}
const video=$('movie')
let kind='',name='',pos=1,total=1,pdf,photos=[],mediaURL,renderId=0,drag=false
function clock(s){return Math.floor(s/60)+':'+String(Math.floor(s)%60).padStart(2,'0')}
function paint(m){
 const v=m.kind==='video';show('controls',!!m.kind);show('toggle',v);show('mute',v)
 put('prev',v?'退 10 秒':'上一页');put('next',v?'进 10 秒':'下一页')
 put('toggle',m.paused?'播放':'暂停');put('mute',m.muted?'取消静音':'静音')
 $('prev').disabled=!v&&m.pos<=1;$('next').disabled=!v&&m.pos>=m.total
 if(!drag){$('seek').min=v?0:1;$('seek').max=m.total;$('seek').value=m.pos}
 const readout=v?clock(m.pos)+' / '+clock(m.total):m.pos+' / '+m.total
 put('info',m.kind?m.name+'  ·  '+readout:'尚未打开内容')
 if(phone&&!m.kind)put('guide','请先在电脑网页中选择放映文件')
 if(phone&&m.kind)put('guide',v?'视频遥控 · '+(m.paused?'已暂停':'播放中'):'放映中 · 第 '+m.pos+' 页')
}
function sync(){
 if(phone||!ready||!kind)return
 const v=kind==='video'
 const m={t:'state',kind,name,pos:v?Math.floor(video.currentTime):pos,total:v?Math.floor(video.duration||0):total,muted:video.muted,paused:video.paused}
 paint(m);send(m).catch(()=>{})
}
setInterval(()=>{if(kind==='video'&&!video.paused)sync()},1600)
for(const event of ['play','pause','seeked','volumechange','loadedmetadata'])video.addEventListener(event,()=>{if(kind==='video')sync()})
function revoke(){if(mediaURL)URL.revokeObjectURL(mediaURL)}
async function render(){
 const seq=++renderId
 if(kind==='image'){revoke();$('picture').src=mediaURL=URL.createObjectURL(photos[pos-1]);name=photos[pos-1].name}
 if(kind==='pdf'){
  const page=await pdf.getPage(pos),base=page.getViewport({scale:1})
  const viewport=page.getViewport({scale:Math.min(2.5,2400/Math.max(base.width,base.height))})
  const tmp=document.createElement('canvas');tmp.width=viewport.width;tmp.height=viewport.height
  await page.render({canvas:tmp,canvasContext:tmp.getContext('2d'),viewport}).promise
  if(seq!==renderId)return
  const c=$('slide');c.width=tmp.width;c.height=tmp.height;c.getContext('2d').drawImage(tmp,0,0)
 }
 sync()
}
async function command(cmd,value){
 if(phone){try{await send({t:'cmd',cmd,value})}catch{toast('操作失败，请重试')}return}
 if(!kind||!ready)return
 const delta=cmd==='next'?1:cmd==='prev'?-1:0
 if(kind==='video'){
  if(cmd==='toggle'){
   if(video.paused){try{await video.play()}catch{toast('请先在电脑上点一次播放');send({t:'text',s:'浏览器限制了自动播放，请先在电脑点一次播放。'}).catch(()=>{})}}
   else video.pause()
  }
  if(cmd==='mute')video.muted=!video.muted
  if(delta||cmd==='seek')video.currentTime=Math.max(0,Math.min(video.duration||0,delta?video.currentTime+delta*10:Number(value)||0))
  sync()
 }else if(delta||cmd==='seek'){
  pos=Math.max(1,Math.min(total,delta?pos+delta:Math.round(Number(value))||1))
  render().catch(()=>toast('此页加载失败'))
 }
}
for(const cmd of ['toggle','prev','next','mute'])$(cmd).onclick=()=>command(cmd)
$('seek').oninput=()=>drag=true
$('seek').onchange=e=>{drag=false;command('seek',Number(e.target.value))}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen?.()
$('open').onclick=()=>$('media').click()
video.onerror=()=>{if(kind==='video')toast('此视频格式暂不支持，请尝试 MP4')}
$('media').onchange=async e=>{
 const list=Array.from(e.target.files),f=list[0];e.target.value='';if(!f||phone)return
 kind='';renderId++;video.pause();video.removeAttribute('src');video.load();revoke();pdf?.destroy();pdf=null
 show('blank');for(const n of ['movie','slide','picture','full','controls'])show(n,false)
 put('info','正在打开…')
 name=f.name;pos=1
 try{
  if(/\.pdf$/i.test(f.name)){
   for(let attempt=0;attempt<2;attempt++){
    try{
     const lib=attempt?await import('./pdf.min.mjs?retry=1'):await import('./pdf.min.mjs')
     lib.GlobalWorkerOptions.workerSrc=attempt?'./pdf.worker.min.mjs?retry=1':'./pdf.worker.min.mjs'
     pdf=await lib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise
     break
    }catch(error){
     if(attempt||error.name==='PasswordException')throw error
     put('info','正在重试加载 PDF…');await wait(750)
    }
   }
   total=pdf.numPages;kind='pdf';show('slide')
  }else if(f.type.startsWith('image/')){
   photos=list.filter(x=>x.type.startsWith('image/')).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}))
   total=photos.length;kind='image';show('picture')
  }else if(/^(video|audio)\//.test(f.type)){
   kind='video';video.src=mediaURL=URL.createObjectURL(f);show('movie')
  }else throw Error()
  show('blank',false);show('full',!!$('stage').requestFullscreen);put('open','更换放映文件');await render()
 }catch{kind='';put('info','无法打开，请尝试未加密的 PDF、图片或 MP4');show('blank');send({t:'state',kind:''}).catch(()=>{})}
}
start().catch(e=>stop(e.message==='410'?'配对码已使用或已过期':'暂时无法连接，请检查网络或使用新版浏览器'))
