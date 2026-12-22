// One companion per visible screen. The server owns task state. Taps only affect this view.
const star='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10.8 2.2q1.2-4.2 2.4 0C15 8.5 15.5 9 21.8 10.8q4.2 1.2 0 2.4C15.5 15 15 15.5 13.2 21.8q-1.2 4.2-2.4 0C9 15.5 8.5 15 2.2 13.2q-4.2-1.2 0-2.4C8.5 9 9 8.5 10.8 2.2Z"/></svg>'
export function companion(place){
 return '<section class="companion '+place+'" data-pose="idle"><div class="friend"><i class="shadow"></i><button class="pet" type="button" aria-label="点点小钳，听听它的提示"><span class="bounce"><span class="sprite"></span></span><i class="sp s1">'+star+'</i><i class="sp s2">'+star+'</i><i class="sp s3">'+star+'</i></button></div><div class="reply" aria-live="polite" aria-atomic="true"></div></section>'
}
const lines={
 manual:['请在常用 Chrome 里确认观看权限。'],
 idle:['试试说「帮我找一部热门电影」','我能帮你开会，也能找电影。','点「加入会议」，再填会议号就好。','给你一颗小星星！'],
 pair:['在 Mac 控制台找 6 位配对码。','记得跟 Mac 连同一个 Wi-Fi 哦。'],
 unpaired:['用手机相机扫一下二维码。','iPhone 可以把我加到主屏幕。'],
 ready:['点一下手机上的「热门电影」试试。','我在这儿等你发指令。','星星送给你！'],
 away:['打开手机上的 Pinchy 小钳 就能回来。','手机和 Mac 要连同一个 Wi-Fi 哦。'],
 running:['我在盯着进度，稍等一下。','还在处理，不用重复发送。'],
 needcode:['普通会议号 9 位，个人会议号 10 位。','不用填密码，只要会议号。'],
 verify:['请先看看 Mac 上的提示，再点重新核对。'],
 failed:['先看看任务卡里的原因吧。','可以改一下指令再试。'],
 success:['搞定！送你一颗星星。','下一件事，交给我吧。'],
 offline:['先检查一下 Mac 和手机的网络。'],
 connected:['回到手机就能发指令啦。']
}
let index=0,timer,phase='',root,phrase='',basePose='idle',stateKey=''
function display(el,pose,say){
 el.dataset.pose=pose
 const bubble=el.querySelector('.reply')
 if(bubble.textContent!==say)bubble.textContent=say
}
export function updateCompanion({view,t,online=true,state}){
 const el=document.querySelector('.companion')
 if(!el)return
 const isDesk=view==='admin',guide=view==='setup'
 let key='idle',pose='idle',say=''
 if(!online){key='offline';pose='think';say='连接断开了，我在等 Mac 回来。'}
 else if(view==='pair'){key='pair'}
 else if(guide){
   key=state.paired?(state.online?'connected':'away'):'unpaired'
   pose=state.online?'wave':'idle'
   say=''
 }
 else if(!isDesk&&state.inbox&&t?.status!=='running'){key='connected';pose='wave';say='Mac 发来的内容收到了！'}
 else if(t){
   key=t.status
   if(key==='running'){pose='work';say=t.steps.at(-1)?.name||'正在处理你的指令'}
   else if(key==='needcode'){pose='think';say='还差一个会议号。'}
   else if(key==='manual'){pose='think';say=t.result.message}
   else if(key==='verify'){pose='think';say='请看一下 Mac 上的提示。'}
   else if(key==='failed'){pose='think';say='这次没办成，看看提示。'}
   else if(key==='success'){pose='wave';say=t.result?.message||'任务完成啦！'}
 }
 else if(isDesk){
   key=state.paired?(state.online?'ready':'away'):'unpaired'
   say=key==='ready'?'手机连好啦，等你发指令。':key==='away'?'打开手机，我就回来。':'扫一下码，我们就连上啦！'
 }
 const nextPhase=[key,t?.id,say].join('|')
 if(el===root&&phase===nextPhase)return
 clearTimeout(timer)
 root=el;phase=nextPhase;basePose=pose;phrase=say;stateKey=key;index=0
 el.classList.remove('poked')
 el.dataset.mood=key
 display(el,pose,say)
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('.pet')
 if(!btn)return
 const el=btn.closest('.companion')
 if(el!==root)return
 clearTimeout(timer)
 const pool=lines[stateKey]||lines.idle
 const reaction=['manual','running','failed','needcode','verify','offline'].includes(stateKey)?basePose:['wave','think','work','idle'][index%4]
 display(el,reaction,pool[index%pool.length])
 index++
 el.classList.remove('poked')
 void el.offsetHeight
 el.classList.add('poked')
 timer=setTimeout(()=>{
  el.classList.remove('poked')
  if(root===el)display(el,basePose,phrase)
 },3400)
})
document.addEventListener('visibilitychange',()=>{
 document.documentElement.classList.toggle('paused',document.hidden)
})
