import {translationTools} from '/translate.js'
const $=id=>document.getElementById(id)
const paths={
 home:'M3 10Q3 9 4 8.3L10.8 3a2 2 0 0 1 2.4 0L20 8.3Q21 9 21 10v9a2 2 0 0 1-2 2h-4v-6a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v6H5a2 2 0 0 1-2-2Z',
 pad:'M5 3.5h14a2.5 2.5 0 0 1 2.5 2.5v12a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 18V6A2.5 2.5 0 0 1 5 3.5ZM3 15h18m-9 0v5',
 type:'M4 4.5h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM6 9h.2M10 9h.2M14 9h.2M18 9h.2M6 12h.2M10 12h.2M14 12h.2M18 12h.2M8 15.5h8',
 slides:'M2 4h20M4 4v12h16V4M12 16v5m-4 0h8M10 8l4 2-4 2Z',
 files:'M4 4h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM2 10h20',
 left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
 cursor:'M5 3l14 10h-7l-4 7Z',send:'M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6'
}
const svg=k=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
// On iOS the visual viewport shrinks when the keyboard opens. Keep controls clear of it.
function watchKeyboard(page){
 const viewport=window.visualViewport
 if(!viewport)return
 const sync=()=>{
  if(!page.isConnected){
   viewport.removeEventListener('resize',sync)
   return
  }
  const typing=page.contains(document.activeElement)&&document.activeElement.matches('textarea,input:not([type=range],[type=file])')
  page.classList.toggle('keyboard-visible',typing&&innerHeight-viewport.height>125&&viewport.scale<=1.05)
 }
 viewport.addEventListener('resize',sync)
 page.addEventListener('focusin',sync)
 page.addEventListener('focusout',()=>requestAnimationFrame(sync))
}
const tabs={home:'首页',pad:'触控板',type:'键盘',slides:'翻页',files:'文件'}
const keys={esc:'Esc',tab:'Tab',up:'↑',backspace:'退格',left:'←',down:'↓',right:'→',enter:'回车',space:'空格'}
const action=(op,label)=>'<button type="button" data-input="'+op+'">'+label+'</button>'
const fileBox=admin=>`<section class="card xfer">
 <div class="between"><h3>文件互传</h3><small>保留 10 分钟</small></div>
 <label class="filepick">${svg('send')}<strong>选文件发到${admin?'手机':' Mac'}</strong><small>单个文件最大 100 MB</small><input id="chooseFile" aria-label="选择文件" type="file" multiple></label>
 <div role="status" id="progress"></div><div id="filesList"></div></section>`
export function attachRemote({admin,api,toast,sync,esc}){
 const page=document.querySelector(admin?'.dash':'.mobile')
 if(admin){
  translationTools($('sendBack'))
  $('summary').insertAdjacentHTML('afterend','<div id="grant"></div>'+fileBox(true))
 }else{
  const wrap=document.createElement('div')
  wrap.id='homeView'
  while(page.children.length>1)wrap.append(page.children[1])
  page.append(wrap)
  wrap.insertAdjacentHTML('beforebegin',`
   <div id="warning" hidden></div>
   <section class="remote" id="padView" hidden>
     <div class="between"><h2>触控板</h2><small>轻点左键 · 双指滚动</small></div>
     <div id="surface"><div class="touchhint">${svg('cursor')}<strong>滑动控制鼠标</strong><small>长按拖动 · 双指轻点右键</small></div><i id="spot"></i></div>
     <div class="keybar">${action('click','左键')+action('double','双击')+action('rightClick','右键')}</div>
     <label class="pace">指针速度 <input id="pace" type="range" min="1" max="6" step=".5" value="3"><output id="factor">3×</output></label>
   </section>
   <section class="remote" id="typeView" hidden>
    <h2>键盘</h2><p>先在 Mac 上选中输入框，再发送文字。</p>
    <form class="typebox" id="typing"><textarea maxlength="500" rows="3" autocomplete="off" autocapitalize="off" placeholder="支持中文、英文和表情"></textarea>
    <div class="between"><small>单次最多 500 字</small><button type="submit" class="primary">输入到 Mac</button></div></form>
    <div class="keygrid">${Object.entries(keys).map(([k,v])=>action(k,v)).join('')}</div>
   </section>
   <section class="remote" id="slidesView" hidden>
    <div class="between"><h2>演示翻页</h2><button id="timer">开始计时</button></div>
    <p>先在 Mac 打开放映，保持演示窗口在最前。</p>
    <div class="slidekeys">${action('prev',svg('left')+'上一页')+action('next',svg('right')+'下一页')}</div>
    ${action('exit','退出放映 · Esc')}
    <small>适用于支持左右方向键的幻灯片和 PDF。</small>
   </section><section id="filesView" class="remote" hidden>${fileBox(false)}</section>`)

  translationTools($('typing'))
  page.insertAdjacentHTML('beforeend',`<nav class="switcher" aria-label="手机遥控">
   ${Object.entries(tabs).map(([k,v])=>'<button data-tab="'+k+'" aria-pressed="'+(k==='home')+'">'+svg(k)+v+'<i></i></button>').join('')}</nav>`)
  watchKeyboard(page)
  function switchTo(k){

   for(const tab of page.querySelectorAll('[data-tab]')){
    const name=tab.dataset.tab
    tab.setAttribute('aria-pressed',String(name===k))
    $(name+'View').hidden=name!==k
   }
   $('warning').hidden=['home','files'].includes(k)||!$('warning').textContent
   window.scrollTo(0,0)
   if(k==='type')$('typing').querySelector('textarea').focus()
  }
  for(const tab of page.querySelectorAll('[data-tab]'))tab.onclick=()=>switchTo(tab.dataset.tab)
  const input=commands(api,toast)
  touchSurface(input)
  $('pace').oninput=e=>$('factor').textContent=e.target.value+'×'
  for(const button of page.querySelectorAll('[data-input]'))button.onclick=()=>{
   const k=button.dataset.input
   input(k in keys?{op:'key',key:k}:['prev','next','exit'].includes(k)?{op:'slide',key:k}:{op:k})
  }
  $('typing').onsubmit=async e=>{
   const field=e.target.querySelector('textarea'),text=field.value
   if(!text)return
   if(/[\x00-\x1f\x7f]/.test(text))return toast('请分行发送，换行请单独点回车')
   const btn=e.target.querySelector('button')
   btn.disabled=true
   try{await api('input',{op:'text',text});if(text===field.value){field.value='';field.dispatchEvent(new Event('input'))};toast('文字已发送到 Mac')}
   catch(err){toast(err.message)}
   finally{btn.disabled=false}
  }
  let timer=null
  $('timer').onclick=e=>{
   const btn=e.currentTarget
   if(timer){clearInterval(timer);timer=null;btn.textContent='开始计时';return}
   const start=Date.now()
   const draw=()=>{
    if(!btn.isConnected)return clearInterval(timer)
    const sec=Math.floor((Date.now()-start)/1000)
    btn.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+' · 停止'
   }
   draw();timer=setInterval(draw,500)
  }
 }
 let last='',uploading=false
 $('chooseFile').onchange=async e=>{
  const el=e.target,files=[...el.files],status=$('progress')
  if(!files.length||uploading)return
  uploading=true;el.disabled=true
  let n=0
  try{
   for(const file of files){
    await upload(file,percent=>{status.textContent=(n+1)+' / '+files.length+'　'+percent+'%　'+file.name})
    n++;await sync()
   }
   status.textContent='已发送 '+n+' 个文件，请在另一端点保存。'
  }catch(err){status.textContent='已发送 '+n+' 个。'+err.message}
  finally{el.disabled=false;uploading=false;el.value=''}
 }
 $('filesList').onclick=async e=>{
  const btn=e.target.closest('[data-remove]')
  if(btn)try{await api('clear-file',{id:btn.dataset.remove});await sync()}catch(err){toast(err.message)}
 }
 return function update(s){
  const ok=s.inputState==='ok',files=s.files||[]
  if(admin){
   const grant=$('grant'),html='<div class="permissionbar"><div><strong>鼠标、键盘与翻页</strong><p>'+(ok?'辅助功能已开启':'在系统设置的「辅助功能」中打开 Pinchy 小钳。')+'</p></div>'+(ok?'<b class="green">已就绪</b>':'<button class="primary" data-act="grant">开启权限</button>')+'</div>'
   if(grant.dataset.value!==html){grant.innerHTML=html;grant.dataset.value=html}
   $('chooseFile').disabled=uploading||!s.paired
  }else{
   const msg=$('warning')
   msg.textContent=ok?'':'请先在 Mac 控制台点击「开启权限」，允许小钳使用辅助功能。'
   msg.hidden=ok||!$('homeView').hidden||!$('filesView').hidden
   page.querySelector('[data-tab=files] i').hidden=!files.some(f=>f.fromMac)
  }
  const key=JSON.stringify(files)
  if(last===key)return
  last=key
  $('filesList').innerHTML=files.map(f=>{
   const incoming=f.fromMac!==admin
   const size=f.size<1024?f.size+' B':f.size<1048576?Math.ceil(f.size/1024)+' KB':(f.size/1048576).toFixed(1)+' MB'
   return '<div class="xfile"><div><strong>'+esc(f.name)+'</strong><small>'+(incoming?'收到':'已发送')+' · '+size+'</small></div>'+(incoming?'<a href="/receive/'+f.id+'" download>保存</a>':'')+'<button data-remove="'+f.id+'">清除</button></div>'
  }).join('')||'<p class="blankfiles">双方发送的文件会显示在这里</p>'
 }
}
function upload(file,progress){
 return new Promise((resolve,reject)=>{
  if(file.size>100*1024*1024)return reject(Error('单个文件最大 100 MB'))
  const req=new XMLHttpRequest()
  req.open('POST','/api/upload');req.timeout=240000
  req.setRequestHeader('Content-Type','application/octet-stream')
  req.setRequestHeader('X-File-Name',encodeURIComponent(file.name))
  req.upload.onprogress=e=>{if(e.lengthComputable)progress(Math.floor(e.loaded/e.total*100))}
  req.onload=()=>{if(req.status===200)return resolve();try{reject(Error(JSON.parse(req.responseText).error))}catch{reject(Error('上传失败'))}}
  req.onerror=req.ontimeout=()=>reject(Error('网络中断，请重试'))
  progress(0);req.send(file)
 })
}
function commands(api,toast){
 const queue=[]
 let busy=false,lastError=0
 async function drain(){
  if(busy)return
  busy=true
  while(queue.length){
   try{await api('input',queue.shift())}
   catch(e){queue.length=0;if(Date.now()-lastError>1700){toast(e.message);lastError=Date.now()}}
  }
  busy=false
 }
 return data=>{
  if(data.op==='move'||data.op==='scroll'){
   const last=queue.at(-1)
   if(last?.op===data.op){data.x+=last.x;data.y+=last.y;queue.pop()}
   for(const key of ['x','y'])data[key]=Math.max(-600,Math.min(600,data[key]))
  }
  if(queue.length<12||data.op==='release')queue.push(data)
  drain()
 }
}
function touchSurface(send){
 const surface=$('surface'),points=new Map()
 let max=0,start=0,moved=false,held=false,timer
 const cancel=()=>{
  clearTimeout(timer);points.clear();max=0
  if(held)send({op:'release'})
  held=false;surface.classList.remove('holding','tracking')
 }
 const locate=e=>{
  const r=surface.getBoundingClientRect()
  surface.style.setProperty('--x',e.clientX-r.left+'px')
  surface.style.setProperty('--y',e.clientY-r.top+'px')
 }
 surface.oncontextmenu=e=>e.preventDefault()
 surface.onpointerdown=e=>{
  e.preventDefault();surface.setPointerCapture(e.pointerId)
  if(!points.size){
   start=Date.now();moved=false;max=0
   surface.classList.add('tracking');locate(e)
   timer=setTimeout(()=>{if(!moved&&max===1){held=true;surface.classList.add('holding');send({op:'hold'})}},440)
  }else clearTimeout(timer)
  points.set(e.pointerId,{x:e.clientX,y:e.clientY})
  max=Math.max(max,points.size)
 }
 surface.onpointermove=e=>{
  const pt=points.get(e.pointerId);if(!pt)return
  const dx=e.clientX-pt.x,dy=e.clientY-pt.y
  if(!moved&&Math.hypot(dx,dy)<4)return
  moved=true;clearTimeout(timer);locate(e)
  pt.x=e.clientX;pt.y=e.clientY
  if(max===1)send({op:'move',x:dx*Number($('pace').value),y:dy*Number($('pace').value)})
  else if(points.size===2)send({op:'scroll',x:Math.round(dx),y:Math.round(dy)})
 }
 surface.onpointerup=e=>{
  if(!points.delete(e.pointerId)||points.size)return
  if(!held&&!moved&&Date.now()-start<420)send({op:max===2?'rightClick':'click'})
  cancel()
 }
 surface.onpointercancel=cancel
 surface.onlostpointercapture=e=>{if(points.has(e.pointerId))cancel()}
 window.addEventListener('blur',cancel)
}
