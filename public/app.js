import {attachRemote} from '/remote.js'
let updateRemote
import {companion,updateCompanion} from '/companion.js?v=4'
const $=id=>document.getElementById(id), admin=location.pathname==='/admin',app=$('app')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const time=n=>new Date(n).toLocaleTimeString('zh-CN',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'})
const duration=n=>[...(n>=3600?[Math.floor(n/3600)]:[]),Math.floor(n/60)%60,n%60].map((x,i)=>i?String(x).padStart(2,'0'):x).join(':')
const icon=(name,size=21)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+({link:'M10 13a5 5 0 0 0 7 .2l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.2l-3 3a5 5 0 0 0 7 7l2-2',minus:'M5 12h14',plus:'M5 12h14M12 5v14',join:'M14 3h6v18h-6M3 12h13m-5-5 5 5-5 5',send:'M12 20V4m-7 7 7-7 7 7',pc:'M5 17V5h14v12M2 19h20',movie:'M3 9h18v11H3zM3 9l-1-4 18-3 1 4zM7 5l3 3m4-4 3 3',meeting:'M3 6h12v12H3zM15 10l6-4v12l-6-4',history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',play:'M6 4v16l14-8z',pause:'M8 5v14m8-14v14',sound:'M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8m4-11q6 7 0 14',close:'M6 6l12 12M18 6 6 18',ok:'M4 12l5 5L20 6',next:'m9 6 6 6-6 6',back:'m14 6-6 6 6 6',copy:'M9 9h11v11H9zM5 15H3V3h12v2',refresh:'M20 11a8 8 0 1 0-1 6M20 5v6h-6',phone:'M6 2h12v20H6zM11 19h2'}[name]||'')+'"/></svg>'
const brand='<div class="brand"><img src="/logo.svg?v=4" alt="">Pinchy 小钳</div>'
const device='<span class="pill">'+icon('pc',17)+' Mac <i></i></span>'
const status={manual:'请在 Mac 查看',needcode:'待填会议号',running:'执行中',success:'已完成',failed:'未完成',verify:'待核对'}
const nameOf=k=>({link:'打开网页',join:'加入腾讯会议',meeting:'创建腾讯会议',film:'B 站电影',movie:'电影预告',other:'未支持的指令',clarify:'需要明确指令'})[k]
let screen='',chosen='',state=null,busy=false,notice,loading=false,expanded='',requestId='',lastText='',isOnline=true
function toast(t){$('msg').textContent=t;$('msg').classList.add('show');clearTimeout(notice);notice=setTimeout(()=>$('msg').classList.remove('show'),3200)}
async function api(path,data={}){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(12000)})
 const result=await r.json()
 if(!r.ok){if(r.status===401&&!admin){pairForm()}throw Error(result.error)}
 return result
}
function patch(id,html){
 const el=$(id);if(!el||el.dataset.view===html)return
 el.innerHTML=html;el.dataset.view=html
}
function pairForm(){
 screen='pair'
 app.innerHTML='<div class="mobile connect"><header>'+brand+'</header><div class="pair">'+companion('pair-friend')+'<h1>连接你的 Mac</h1><p>输入 Pinchy 小钳 控制台上的 6 位配对码</p><form id="pair"><input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" required><button class="primary">连接 Mac</button></form><small>手机和 Mac 需连接同一个 Wi-Fi</small><small>如果电脑已配对，请在控制台点「撤销信任并重新配对」获取新码。</small></div></div>'
 updateCompanion({view:'pair'})
}
async function pair(data){
 try{await api('pair',data);screen='';await sync()}
 catch(e){pairForm();toast(e.message)}
}
function card(t){
 if(!t)return ''
 const success=t.status==='success',r=t.result
 return '<section class="card task"><div class="between"><span class="tag '+t.status+'">'+status[t.status]+'</span><small>'+time(t.start)+'</small></div><h3>'+esc(t.text)+'</h3><div class="steps">'+t.steps.map((s,i)=>'<div class="step '+(i===t.steps.length-1&&t.status==='running'?'pending':'')+'"><b>'+icon('ok',11)+'</b><div>'+esc(s.name)+'</div><time>'+time(s.at)+'</time></div>').join('')+'</div>'+
 (r?'<div class="result"><strong>'+esc(r.title)+'</strong><p>'+esc(r.source)+'</p>'+(t.kind==='film'?(r.manual?'<button class="minor" data-act="film-open" data-id="'+t.id+'">用常用 Chrome 打开 B 站 ↗</button>':''):r.link?'<a target="_blank" rel="noopener noreferrer" href="'+esc(r.link)+'">查看 Apple 影片页 ↗</a><button class="minor" data-act="feature" data-id="'+t.id+'">在 B 站找正片</button>':'')+(r.number?'<button class="minor" data-act="copy" data-id="'+t.id+'">'+icon('copy',15)+'复制会议号</button>':'')+'</div>':'')+
 (t.status==='needcode'?'<form id="joinForm" data-id="'+t.id+'"><p>'+esc(t.note)+'</p><input name="number" inputmode="numeric" autocomplete="off" placeholder="9 位或 10 位会议号" aria-label="真实会议号" maxlength="24" required><small>入会时将关闭麦克风和摄像头</small><button class="primary">'+(t.short?'绑定并加入':'加入会议')+'</button></form>':!success&&t.note?'<div class="note">'+esc(t.note)+'</div><button class="minor" data-act="'+(t.status==='verify'?'verify':'retry')+'" data-id="'+t.id+'">'+(t.status==='verify'?'重新核对':'修改指令')+'</button>':'')+'</section>'
}
function playback(m){
 if(!m)return ''
 return '<section class="media"><div class="between"><span>'+icon('movie',18)+'<b>'+(m.mode==='film'?'B 站 · ':'预告 · ')+esc(m.title)+'</b></span><small>'+duration(m.position||0)+' / '+duration(m.duration||0)+'</small></div><div class="track"><i style="width:'+Math.min(100,(m.position||0)/(m.duration||1)*100)+'%"></i></div><div class="controls">'+[['sound','sound',m.muted?'开声音':'静音'],[m.paused?'play':'pause',m.paused?'play':'pause',m.paused?'继续':'暂停'],['close','close','关闭']].map(([action,ic,label])=>'<button data-act="'+action+'">'+icon(ic,16)+label+'</button>').join('')+'</div></section>'
}
let sending=false,seen='',volumeLoaded=false
function renderInbox(item){
 patch('received',item?'<section class="card receive"><div class="between"><h3>来自 Mac</h3><button data-act="discard" data-id="'+item.id+'">清除</button></div><p>'+esc(item.text)+'</p><div>'+(item.url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(item.url)+'">打开 '+esc(item.host)+' ↗</a>':'')+'<button class="minor" data-act="copyText">复制内容</button></div></section>':'')
 if(item&&seen!==item.id&&location.hostname!== '127.0.0.1'&&location.hostname!=='localhost'&&!document.hidden){
  seen=item.id;api('relay-seen',{id:item.id}).catch(()=>{seen=''})
 }
}
async function audio(action){
 const panel=document.querySelector('.audio-panel')
 if(!panel||panel.hasAttribute('aria-busy'))return
 panel.setAttribute('aria-busy','true')
 try{
  const {volume,muted}=await api('audio',{action})
  panel.querySelector('span').textContent='Mac · '+(muted?'已静音 ':'音量 ')+volume+'%'
 }catch(e){if(action!=='read')toast(e.message)}
 finally{panel.removeAttribute('aria-busy')}
}
function phone(){
 if(screen!=='home'){
 screen='home'
 app.innerHTML='<div class="mobile"><header>'+brand+'<div id="device"></div></header><div id="received"></div><section class="welcome">'+companion('greeting')+'<h1>想让 Mac 做什么<span>？</span></h1></section><form class="compose" id="submit"><textarea id="text" placeholder="粘贴网页链接，或说一句指令" maxlength="2048" rows="2"></textarea><div class="between"><small id="ready">已连接到你的 Mac</small><button class="send" aria-label="发送指令" id="send">'+icon('send',24)+'</button></div></form><div class="audio-panel"><button data-act="audio" data-value="toggle" aria-label="切换 Mac 静音">'+icon('sound',17)+'<span id="soundText">Mac 音量</span></button><div><button aria-label="减小音量" data-act="audio" data-value="down">'+icon('minus',18)+'</button><button aria-label="增大音量" data-act="audio" data-value="up">'+icon('plus',18)+'</button></div></div><div class="quick"><button data-act="movie"><em>'+icon('movie')+'</em><div>热门电影<small>B 站免费长片</small></div></button><button data-act="meeting"><em>'+icon('meeting')+'</em><div>创建会议<small>腾讯会议</small></div></button><button data-act="join"><em>'+icon('join')+'</em><div>加入会议<small>输入会议号</small></div></button></div><div id="shortcut"></div><div id="tips"></div><div id="media"></div><div id="now"></div><div id="history"></div></div>'
 updateRemote=attachRemote({admin,api,toast,sync,esc})
 }
 updateRemote(state)
 if(!volumeLoaded){volumeLoaded=true;audio('read')}
 patch('device',isOnline?device:'<span class="pill err">连接中断</span>')
 $('send').disabled=!!state.active||busy||!isOnline
 $('ready').textContent=state.active?'上一条指令执行中':!isOnline?'正在重新连接…':'发送到 Mac'
 const t=state.history.find(x=>x.id===state.active)||state.history.find(x=>x.id===chosen)||state.history[0]
 renderInbox(state.inbox)
 const hero=document.querySelector('.welcome')
 hero.classList.toggle('compact',!!t||!isOnline||!!state.inbox)
 updateCompanion({view:'phone',state,t,online:isOnline})
 patch('shortcut',state.shortTail?'<div class="bound"><span>短码 1234 · 已绑定尾号 '+esc(state.shortTail)+'</span><button data-act="forget">解除绑定</button></div>':'')
 patch('tips',!t?'<p class="tip"><button data-act="paste">'+icon('link',15)+' 支持哪些链接</button>　·　<button data-act="sample">播放《'+esc(state.sample[0])+'》的预告</button></p>':'')
 patch('now',card(t));patch('media',playback(state.media))
 patch('history',state.history.length>1?'<h4>'+icon('history',17)+' 其他任务</h4>'+state.history.filter(x=>x!==t).map(x=>'<button class="history" data-act="show" data-id="'+x.id+'"><span>'+esc(x.text)+'</span><small>'+status[x.status]+'</small>'+icon('next',15)+'</button>').join(''):'')
}
const iphoneSetup=admin&&location.search==='?iphone'
function certificate(fp){
 return fp?'<details class="fingerprint"><summary>HTTPS · 查看本机证书指纹</summary>本机生成的证书可能触发 Safari 提醒。请核对网址和 SHA-256 指纹，不一致时不要连接。<code>'+esc(fp)+'</code></details>':''
}
function setup(){
 if(screen!=='setup'){
  screen='setup'
  app.innerHTML='<div class="walk"><header>'+brand+'<a href="/admin">返回控制台 ↗</a></header><div id="guide"></div></div>'
 }
 const {qr,address,port,code,paired,online}=state
 const message=!isOnline?'正在重新连接 Mac…':!address?'请先让 Mac 连接 Wi-Fi':paired?(online?'iPhone 已连接，可以发指令了':'已配对，点开手机桌面上的 Pinchy 小钳 即可使用'):''
 if(message){
   patch('guide','<div class="card finished">'+companion('paired-friend')+'<h1>'+message+'</h1>'+(paired&&isOnline?'<p>如果手机仍提示输入配对码，请重新配对。</p><button class="minor" data-act="reset">撤销信任并重新配对</button>':'')+'</div>')
   return
 }
 patch('guide','<div class="guide-top">'+companion('guide-friend')+'<h1>把 Pinchy 小钳 装到 iPhone 主屏幕</h1></div><p>先让手机和这台 Mac 连上同一个 Wi-Fi。全程用 Safari 即可。</p><div class="how"><div class="card scanner"><img alt="使用 iPhone 相机扫码" src="'+qr+'"><b>用 iPhone 相机扫码</b><p>也可以在 Safari 输入下面的网址</p><code>https://'+esc(address)+':'+port+'/</code>'+certificate(state.fingerprint)+'</div><div class="card instructions"><section><b>1</b><div><h3>用 Safari 打开</h3><p>扫码后轻点弹出的网址。看到「连接你的 Mac」时，先不用输配对码。</p></div></section><section><b>2</b><div><h3>轻点「共享」 '+'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9H4v13h16V9h-4M12 15V2m-4 4 4-4 4 4"/></svg>'+'</h3><p>找方框里有向上箭头的按钮。如果没有看到，先点「…」，再选「共享」。</p></div></section><section><b>3</b><div><h3>选「添加到主屏幕」</h3><p>在共享菜单里往下滑。若有「作为网页 App 打开」，请打开它，然后点「添加」。</p></div></section><section><b>4</b><div><h3>回主屏幕，点虾钳图标</h3><p>输入下面的 6 位数，点「连接 Mac」。</p><div class="pin"><img src="/logo.svg?v=4" width="44"><strong>'+code.slice(0,3)+' '+code.slice(3)+'</strong></div></div></section></div></div>')
}
function desktop(){
 if(iphoneSetup){setup();updateCompanion({view:'setup',state,online:isOnline});return}
 if(screen!=='admin'){
 screen='admin'
 app.innerHTML='<div class="dash"><header>'+brand+'<div class="right"><div id="net"></div><a href="/" target="_blank">打开遥控页 ↗</a></div></header><div class="titles"><div><h1>设备与任务</h1><p>用手机控制 Mac，也能把内容发回手机</p></div>'+companion('deskfriend')+'</div><div class="grid"><aside><section class="card" id="pairing"></section><details class="iphone card"><summary>安装到 iPhone</summary><a class="minor" href="/admin?iphone">打开扫码安装引导 ↗</a><p>用 Safari 打开上面的局域网地址，点「共享 → 添加到主屏幕」，再从图标打开并输入配对码。</p><p>也可以在 Mac 下载仅含网页图标的未签名描述文件，隔空投送给自己的 iPhone。安装前核对内容只含一个网页剪辑。</p><a href="/iphone.mobileconfig" download="Pinchy-iPhone.mobileconfig">下载 iPhone 主屏幕文件 ↓</a></details><div id="permission"></div></aside><article><div id="summary"></div><section class="card relay"><div class="between"><h3>'+icon('phone',18)+' 发到手机</h3><small id="receipt" aria-live="polite"></small></div><form id="sendBack"><textarea name="body" required rows="2" maxlength="2048" placeholder="粘贴一段文字或 HTTPS 链接"></textarea><button class="primary">发送到手机 '+icon('send',17)+'</button></form><div id="outbox"></div></section><div id="media"></div><div id="now"></div><section class="card list"><div class="between"><h3>任务记录</h3><small>最近 40 条 · 实时更新</small></div><div id="events"></div></section></article></div></div>'
 updateRemote=attachRemote({admin,api,toast,sync,esc})
 }
 updateRemote(state)
 const s=state,d=s.stats,stats=[['今日有效任务',d.total],['已完成',d.done],['自主完成率',d.total?Math.round(d.auto/d.total*100)+'%':'—'],['成功耗时中位数',d.median+(d.done?' s':'')]]
 const recent=s.history[0]
 const focus=s.active?s.history.find(x=>x.id===s.active):recent&&(['verify','needcode','manual'].includes(recent.status)||Date.now()-recent.end<14000)?recent:null
 updateCompanion({view:'admin',state:s,t:focus,online:isOnline})
 const sendBack=$('sendBack')
 sendBack.querySelector('button').disabled=!s.paired||!isOnline||sending
 $('receipt').textContent=!s.paired?'请先扫码配对':s.inbox?(s.inbox.seen?'手机已收到':'等待手机接收'):'仅保留 5 分钟'
 patch('outbox',s.inbox?'<div class="sent"><span>'+esc(s.inbox.text)+'</span><button data-act="discard" data-id="'+s.inbox.id+'">清除</button></div>':'')
 patch('net',isOnline?device:'<span class="pill err">服务已断开</span>')
 patch('pairing','<div class="between"><h3>手机遥控</h3><small class="'+(s.online?'green':'')+'">'+(s.online?'已连接':s.paired?'已配对':'待配对')+'</small></div>'+(s.qr?'<img class="qr" src="'+s.qr+'" alt="用手机相机扫描"><h3>扫码连接这台 Mac</h3><p>同一可信 Wi-Fi · 配对码 5 分钟有效<br>首次连接时请核对下方证书指纹</p><div class="manual">也可以访问 <b>https://'+esc(s.address)+':'+s.port+'</b><br>配对码 <strong>'+s.code.slice(0,3)+' '+s.code.slice(3)+'</strong></div>':!s.address?'<p>未检测到局域网，请在 Mac 上连接 Wi-Fi。</p>':'<div class="paired">'+icon('phone',58)+'<b>'+(s.online?'手机已连接':'已配对')+'</b><p>'+esc(s.trusted?.device)+' 已记住至 '+new Date(s.trusted?.until).toLocaleDateString('zh-CN')+'<br>同一地址和浏览器可直接重连。</p></div>')+'<button class="minor" data-act="reset">'+icon('refresh',15)+(s.paired?'撤销信任并重新配对':'刷新配对码')+'</button>'+certificate(s.fingerprint))
 patch('permission','<section class="card env"><h3>执行环境</h3><p>电影 <b>B 站 · Chrome</b></p><p>预告片 <b>Apple</b></p><p>创建与加入 <b>腾讯会议</b></p><p>会议控制权限 <b class="'+(s.permission==='ok'?'green':'red')+'">'+(s.permission==='ok'?'已就绪':'需要授权')+'</b></p>'+(s.permission!=='ok'?'<small>仅在控制腾讯会议时需要辅助功能和屏幕录制权限。授权后请重启应用。</small>':'')+'</section>')
 patch('summary','<div class="stats">'+stats.map(([name,n])=>'<div><small>'+name+'</small><strong>'+n+'</strong></div>').join('')+'</div>')
 patch('media',playback(s.media));patch('now',s.active?card(s.history[0]):'')
 patch('events',d.rows.length?'<div class="row head"><span>任务</span><span>开始时间</span><span>耗时</span><span>状态</span></div>'+d.rows.map(t=>'<button class="row" data-act="expand" data-id="'+t.id+'"><b>'+nameOf(t.kind)+'</b><span>'+time(t.start)+'</span><span>'+((t.end-t.start)/1000).toFixed(1)+' s</span><em class="tag '+t.status+'">'+status[t.status]+'</em></button>'+(expanded===t.id?'<div class="detail">'+t.steps.map(x=>time(x.at)+'　'+esc(x.name)).join('<br>')+(t.reason?'<p>'+esc(t.reason)+'</p>':'')+'</div>':'')).join(''):'<div class="empty">'+icon('history',34)+'<h3>还没有任务</h3><p>用手机发送第一条指令，<br>这里会显示执行步骤和结果。</p></div>')
}
async function sync(){
 if(loading||screen==='pair')return
 loading=true
 try{state=await api('state',{admin,iphone:iphoneSetup});isOnline=true;admin?desktop():phone()}
 catch(e){isOnline=false;if(state&&screen!=='pair')admin?desktop():phone();else if(screen!=='pair')app.innerHTML='<div class="loading">正在重新连接 Mac…</div>'}
 finally{loading=false}
}
function fill(value){const t=$('text');if(!t)return;t.value=value;t.focus();t.setSelectionRange(value.length,value.length);t.scrollIntoView({block:'center',behavior:'smooth'})}
app.addEventListener('submit',async e=>{
 e.preventDefault()
 if(e.target.id==='sendBack'){
  const form=e.target,input=form.elements.body
  if(sending||!input.value.trim())return
  sending=true;form.querySelector('button').disabled=true
  const text=input.value
  try{await api('relay',{text});if(input.value===text){input.value='';input.dispatchEvent(new Event('input'))};await sync()}
  catch(err){toast(err.message)}
  finally{sending=false;form.querySelector('button').disabled=!state.paired}
  return
 }
 if(e.target.id==='pair')return pair({code:$('code').value.trim()})
 if(e.target.id==='typing')return
 if(busy||!state||state.active)return
 if(e.target.id==='joinForm'){
  const form=e.target
  const number=form.elements.number.value
  busy=true;form.querySelector('button').disabled=true
  try{
    const r=await api('join-code',{id:form.dataset.id,number})
    chosen=r.id;form.elements.number.blur();await sync()
  }catch(err){toast(err.message)}
  finally{busy=false;form.querySelector('button').disabled=false}
  return
 }
 const text=$('text').value.trim()
 if(!text)return toast('请输入一句指令')
 clearTimeout(notice);$('msg').classList.remove('show')
 busy=true;$('send').disabled=true
 if(!requestId||lastText!==text){requestId=Date.now()+'-'+Math.random().toString(36).slice(2);lastText=text}
 try{
 const {id}=await api('submit',{id:requestId,text});chosen=id;requestId='';$('text').value='';$('text').blur()
 await sync();$('now')?.scrollIntoView({block:'nearest',behavior:'smooth'})
 }catch(e){toast(e.message)}
 finally{busy=false;if($('send'))$('send').disabled=!!state.active}
})
app.addEventListener('click',async e=>{
 const el=e.target.closest('[data-act]');if(!el)return
 const {act,id}=el.dataset,t=state?.history.find(x=>x.id===id)
 try{
 if(act==='grant'){await api('request-access');await sync();return toast('请在系统设置中允许 Pinchy 小钳使用辅助功能')}
 if(act==='audio')return audio(el.dataset.value)
 if(act==='paste'){toast('支持 B 站、YouTube、GitHub、Apple 和小红书的 HTTPS 链接');$('text').focus();return}
 if(act==='discard'){await api('relay-clear',{id});return sync()}
 if(act==='copyText'||act==='copy'){
  const field=document.createElement('textarea')
  field.value=act==='copyText'?state.inbox.text:t.result.number
  field.style.cssText='position:fixed;top:0;left:-9999px;font-size:16px'
  document.body.appendChild(field);field.focus();field.select();field.setSelectionRange(0,field.value.length)
  const ok=document.execCommand('copy');field.remove();return toast(ok?'已复制':'请长按内容复制')
 }
 if(act==='movie')return fill('在 B 站播放一部免费热门电影')
 if(act==='feature')return fill('在 B 站播放《'+t.result.title+'》的正片')
 if(act==='film-open'){
  el.disabled=true
  try{await api('film-open',{id});await sync();toast('请在 Mac 的 Chrome 中确认播放')}
  finally{el.disabled=false}
  return
 }
 if(act==='sample')return fill('播放《'+state.sample[0]+'》的预告')
 if(act==='join'){fill('加入腾讯会议，会议号');return toast('在末尾填入会议号，或发送后再补充')}
 if(act==='forget'){await api('forget-code');await sync();return toast('已解除短码绑定')}
 if(act==='meeting'){fill('帮我创建一个腾讯会议');return toast('将使用 Mac 端的音视频设置，请确认后发送')}
 if(act==='show'){chosen=id;phone();$('now').scrollIntoView({behavior:'smooth'});return}
 if(act==='expand'){expanded=expanded===id?'':id;return desktop()}
 if(act==='retry')return fill(t.kind==='link'?'':t.kind==='join'?'加入腾讯会议，会议号':t.text)

 if(act==='verify')await api('verify',{id})
 else if(act==='reset'){if(state.paired&&!confirm('断开当前手机并重新生成配对码？'))return;await api('reset')}
 else await api('control',{action:act})
 await sync()
 }catch(e){toast(e.message)}
})
const hash=location.hash.slice(1)
if(hash){history.replaceState(null,'',location.pathname);await pair({key:hash})}else await sync()
setInterval(sync,1100);document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();if(!admin&&screen==='home')audio('read')}})
