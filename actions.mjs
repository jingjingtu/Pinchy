import {parseJoin,joinOutcome,meetingCode} from './join.mjs'
import fs from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {chromium} from 'playwright-core'
import {findFilms,startFilm,filmLink} from './cinema.mjs'
const invoke=promisify(execFile)
export class Hint extends Error{constructor(msg,recheck=false){super(msg);this.recheck=recheck}}
const aliases={'沙丘2':'沙丘第二部','沙丘二':'沙丘第二部','dune2':'沙丘第二部','教父':'thegodfather','雨人':'rainman','奥德赛':'奧德賽','星际穿越':'interstellar','让子弹飞':'讓子彈飛','十二怒汉':'12angrymen','绿里奇迹':'thegreenmile','肖申克的救赎':'刺激','美丽心灵':'abeautifulmind','旺卡':'旺卡','洛奇':'rocky','飞越疯人院':'飛越杜鵑窩','楚门的世界':'thetrumanshow','盗梦空间':'inception','阿凡达':'avatar','泰坦尼克号':'titanic','蜘蛛侠':'蜘蛛人'}
const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'')
export function parse(s){
 const text=s.trim()
 if(/(不要|不用|不想|别|禁止|取消|停止|明天|后天|下午|上午|晚上|预约|预定|预订|点钟|[0-9]点|删除|删掉|执行命令|结束会议)/.test(text))return {kind:'other'}
 const join=parseJoin(text)
 if(join)return join
 if(/加入|参加|入会|参会/.test(text))return {kind:"other"}
 const m=text.match(/[《“「"]([^》”」"]+)[》”」"]/)
 if(/会议|开个?会|腾讯会|开场会|开一下会/.test(text)&&!m){
  if(/建|发起|马上开|现在开|开(个|一|场|腾讯|会)|来个/.test(text)&&!/打开腾讯会议|怎么|如何|能否|可以吗|吗[?？]?$/.test(text))return {kind:'meeting'}
  return {kind:'clarify'}
 }
 if(/(开会|腾讯会议)/.test(text)&&m)return {kind:'other'}
 if(!m&&!/电影|视频|预告|片子|影片|大片|放一部|播放|想看|搜一下|热门片|热映|正片|完整版|哔哩哔哩|b站|bilibili/i.test(text))return {kind:'other'}
 const preview=/预告|宣传片|相关视频|片段|花絮/.test(text)
 if(preview&&/正片|完整版/.test(text))return {kind:'other'}
 const kind=preview?'movie':'film'
 if(m)return {kind,query:m[1].trim()}
 if(kind==='film'&&/如何|怎么|为什么|能否|吗[?？]?$/.test(text))return {kind:'other'}
 let q=text.replace(/并播放相关视频|相关视频|官方预告片?|先导预告片?|预告片?|宣传片|播放|最近|现在|今天|当前|给我|帮我|麻烦|请|在电脑上|在大屏上|搜索|搜一下|找一下|搜一搜|找一找|找个|搜个|我想看|我要看|想看|打开|放一下|放一放|推荐|一部|一个|个视频|视频|电影|影片|片子|大片|相关|一下|看看|来看|看个|来个|来一|来部|来点|帮忙|热门|热播|热映|最火|很火|火爆|高分|好看|随便|随机|的|[，。！？!?,、]/g,'').trim().replace(/^[帮我搜放找来看个一部并播挑]+/,'').replace(/[好嘛吧啊呢]+$/,'').trim()
 if(kind==='movie'&&/热门|最火|热映|推荐|随便|随机|很火|热播/.test(text))q=''
 if(kind==='film'){
  q=q.replace(/\s+/g,'').replace(/(?:用|在|去|上|从|通过)?(?:bilibili|哔哩哔哩|b站)(?:上)?|完整版本?|正片|全片|完整|免费|长片|一整部|整部|观看|放个|[。！]/gi,'').replace(/^[帮我搜放找来看个一部并播挑]+/,'').trim()
  if(!q&&!/热门|电影|推荐|一部|随便|随机|大片|影片|片子|热映|热播/.test(text))return {kind:'other'}
 }
 return {kind,query:q}
}
export function feedRows(data,region){
 const {entry,updated}=data.feed
 return entry.map((movie,i)=>{
 const links=Array.isArray(movie.link)?movie.link:[movie.link]
 const url=links.find(l=>l?.attributes?.['im:assetType']==='preview')?.attributes.href
 return {region,rank:i+1,title:movie['im:name'].label,date:updated.label.slice(0,10),url,source:links.find(l=>l?.attributes?.rel==='alternate')?.attributes.href}
 }).filter(row=>/^https:\/\/video-ssl\.itunes\.apple\.com\//.test(row.url)&&/^https:\/\/itunes\.apple\.com\//.test(row.source))
}
let rows=JSON.parse(fs.readFileSync('catalog.json'))
export async function refresh(){
 await Promise.allSettled(['tw','hk','us'].map(async region=>{
 const {stdout}=await invoke('/usr/bin/curl',['-fsSL','--max-time','12','--retry','1','https://itunes.apple.com/'+region+'/rss/topmovies/limit=100/json'],{maxBuffer:3e6,timeout:27000})
 const fresh=feedRows(JSON.parse(stdout),region)
 if(fresh.length){rows=rows.filter(r=>r.region!==region).concat(fresh)}
 }))
}
export function select(query){
 const key=clean(query),term=aliases[key]||key
 const list=['tw','hk','us'].flatMap(region=>rows.filter(r=>r.region===region))
 if(!term)return list.slice(0,3)
 const exact=list.filter(x=>clean(x.title)===term)
 return exact.length?exact:list.filter(x=>clean(x.title).includes(term)).slice(0,4)
}
export function sample(){return select('').map(x=>x.title)}
let player, browser
export let media=null
export async function control(action){
 if(!player||player.isClosed()){media=null;return}
 if(action==='close'){await player.close();media=null;return}
 await player.evaluate(async action=>{const v=document.querySelector('video');if(!v)return
 if(action==='pause')v.pause();if(action==='play')await v.play()
 if(action==='sound')v.muted=!v.muted},action)
 await readPlayer()
}
async function readPlayer(){
 if(!media||!player||player.isClosed())return
 const info=await player.evaluate(()=>{const v=document.querySelector('video');return v&&{paused:v.paused,muted:v.muted,position:Math.floor(v.currentTime),duration:Math.floor(v.duration)||0}}).catch(()=>null)
 if(info&&media)Object.assign(media,info)
}
setInterval(()=>readPlayer().catch(()=>{}),1100).unref()
async function launch(){
 if(!browser?.isConnected()){
  browser=await chromium.launch({channel:'chrome',headless:false,args:['--window-size=1140,785','--no-first-run'],timeout:12000})
 }
 const page=await browser.newPage({viewport:null,locale:'zh-CN'})
 if(player&&!player.isClosed())await player.close().catch(()=>{})
 player=page
 page.on('close',()=>{if(player===page){media=null;player=null}})
 await page.setContent(fs.readFileSync('public/player.html','utf8').replace('__COMPANION__',fs.readFileSync('public/companion.webp').toString('base64')),{waitUntil:'domcontentloaded'})
 return page
}
export async function movie(intent,log){
 if(intent.kind==='film')return fullMovie(intent,log)
 log('正在检索 Apple 热门电影榜')
 const choices=select(intent.query)
 if(!choices.length)throw new Hint('当前电影榜里没有匹配的预告片。试试《'+sample()[0]+'》，或者说“换一部热门电影”。')
 const p=await launch()
 for(const x of choices.slice(0,3)){
 const source='Apple 电影榜 · '+({tw:'台湾地区',hk:'香港地区',us:'美国'}[x.region])+'第 '+x.rank+' 名 · '+x.date
 log('选中《'+x.title+'》')
 await p.evaluate(({title,url,source})=>{
   document.title=title+' · Pinchy 小钳'
   document.querySelector('h1').textContent=title
   document.querySelector('p').textContent=source
   document.querySelector('#start').hidden=false;document.querySelector('aside').hidden=true;const video=document.querySelector('video')
   video.muted=true;video.src=url; video.load()
 },{...x,source})
 log('Mac 正在加载官方预览')
 try{
 await p.bringToFront()
 await p.locator('#start').click({timeout:3200})
 await p.waitForFunction(()=>{const v=document.querySelector('video');return !!v.error||(!v.paused&&v.currentTime>.2&&v.videoWidth>0)},null,{timeout:25000})
 const first=await p.evaluate(()=>{let v=document.querySelector('video');return v.error?-1:v.currentTime})
 if(first<0)throw Error('media')
 log('已看到画面，正在核对播放进度')
 await p.waitForFunction(t=>{const v=document.querySelector('video');return v.currentTime>t+1&&!v.paused&&!v.seeking&&v.readyState>=2},first,{timeout:7500})
 media={title:x.title,source,mode:'preview',paused:false,muted:true}
 await readPlayer()
 return {title:x.title,source,link:x.source,message:'预告片已开始播放'}
 }catch{
 if(p.isClosed())throw new Hint('播放窗口已关闭，请重新发送指令。')
 if(x!==choices.slice(0,3).at(-1))log('预览暂不可用，正在尝试其他来源或候选')
 }
 }
 await p.close().catch(()=>{})
 throw new Hint('未检测到播放进度。请检查 Mac 网络，或换一部榜单电影。')
}
export async function regularChrome(link){
 const target=filmLink(link)
 if(!target)throw new Hint('影片地址已失效，请重新搜索。')
 await invoke('/usr/bin/open',['-a','Google Chrome',target],{timeout:6000})
}
async function fullMovie({query},log){
 log(query?'正在 B 站影视区匹配片名':'正在 B 站查找免费热门电影')
 const p=await launch()
 try{
  await p.addInitScript(()=>{
   document.addEventListener('play',e=>{
    if(e.target instanceof HTMLVideoElement&&!e.target.dataset.pinchyStarted){
     e.target.muted=true
     e.target.dataset.pinchyStarted='1'
    }
   },true)
  })
  const choices=await findFilms(p,query)
  if(!choices.length)throw new Hint(query?'没有找到同名的 B 站电影。请检查片名，或用书名号写出完整片名。':'B 站免费电影列表暂不可用，请稍后再试。')
  if(query&&choices.length>1)throw new Hint('B 站有多部同名电影，请在 Mac 搜索结果中选择。')
  for(const x of choices.slice(0,3)){
   log('选中《'+x.title+'》')
   log('正在核对影片时长和播放进度')
   const state=await startFilm(p,x).catch(()=>'unknown')
   if(p.isClosed())throw new Hint('电影窗口已关闭。')
   if(state==='playing'){
    media={title:x.title,mode:'film',source:'哔哩哔哩',muted:true,paused:false}
    await readPlayer()
    return {...x,source:'哔哩哔哩 · 可用手机控制播放',message:'B 站电影已开始播放'}
   }
   if(query){
    const seconds=await p.evaluate(()=>Math.floor(document.querySelector('video')?.duration||0)).catch(()=>0)
    const length=seconds>0&&seconds<2400?Math.floor(seconds/60)+' 分 '+seconds%60+' 秒':'短视频'
    await p.close().catch(()=>{})
    const message=state==='short'?'可能是试看或短片':'尚未确认播放'
    const source=state==='short'?'当前只加载到 '+length+'，可能需要登录或大会员。':'未检测到长片播放进度，请检查网络和观看权限。'
    return {...x,manual:true,message,source:source+'可在常用 Chrome 里查看，播放由 B 站控制。'}
   }
   log(state==='short'?'跳过短片或试看':'加载失败，尝试下一部')
  }
  throw new Hint('暂时没找到可以播放的免费长片，请换个片名试试。')
 }catch(e){
  if(!p.isClosed()&&!(e instanceof Hint&&query))await p.close().catch(()=>{})
  if(e instanceof Hint)throw e
  throw new Hint('无法加载 B 站，请检查 Mac 的网络后重试。')
 }
}
export async function shutdown(){await browser?.close().catch(()=>{})}
async function bridge(mode,code){
 const proc=invoke(process.env.PINCHY_BRIDGE||'./mac/bridge',[mode],{timeout:9000})
 if(code){
  proc.child.stdin.on('error',()=>{})
  proc.child.stdin.end(code+'\n')
 }
 const result=await proc
 return result.stdout.trim()
}
export async function access(){return bridge('access').catch(()=>'error')}
const help={ax:'请在 Mac 的「隐私与安全性 → 辅助功能」中允许启动服务的应用。',screen:'请在 Mac 的「隐私与安全性 → 屏幕与系统录音」中允许启动服务的应用。',dialog:'请先在 Mac 上处理腾讯会议弹窗，或退出已有会议，再重新发送。',closed:'无法启动腾讯会议，请先在 Mac 上打开并登录客户端。',unavailable:'没找到快速会议按钮。请在 Mac 上登录腾讯会议，展开主窗口。',focus:'腾讯会议窗口被遮挡或焦点已变，请在 Mac 上切回主页后重试。'}
function ensure(state,ok){
 if(state===ok)return
 if(/^(live:|busy)/.test(state))throw new Hint('Mac 已有进行中的会议，未重复创建。请先在电脑上结束原会议。')
 throw new Hint(help[state]||'无法确认腾讯会议状态，请在 Mac 查看。')
}
export async function meeting(task,log){
 if(!task.sent){
 log('正在检查 Mac 控制权限')
 ensure(await bridge('access'),'ok')
 await control('pause').catch(()=>{})
 log('打开腾讯会议，检查现有会议')
 await invoke('/usr/bin/open',['-a','TencentMeeting'])
 await wait(950)
 const current=await bridge('status')
 ensure(current,'ready')
 log('定位「快速会议」按钮')
 task.sent=true
 const r=await bridge('create')
 if(r!=='sent'){task.sent=false;ensure(r,'sent')}
 log('已点击创建，等待腾讯会议返回号码')
 }else log('重新核对原会议，不会再次创建')
 for(let i=0;i<46;i++){
 if(i===11)log("会议正在连接，等待客户端同步")
 if(i===26)log("仍在核对号码，请留意 Mac 上的弹窗")
 await wait(850)
 const s=await bridge('status')
 if(/^live:\d{9,10}$/.test(s)){
   await wait(550)
   if(await bridge('status')===s){
    const number=s.split(':')[1]
    return {message:'腾讯会议已创建',number,title:'会议号 '+number.replace(/(\d{3})(?=\d)/g,'$1 ').trim(),source:'在 Mac 上选择是否接入音频'}
   }
 }
 }
 throw new Hint('还没读到新会议号。请查看 Mac 的会前提示，处理后点“重新核对”。不会再次点击创建。',true)
}

const joinHelp={
 changed:'窗口或会议号有变化，已停止。请关闭入会弹窗后重试。',
 field:'会议号未正确填入，请在 Mac 检查入会窗口。',
 disabled:'腾讯会议没有启用入会按钮，请检查会议号和昵称。',
 privacy:'无法确认摄像头和麦克风已关闭，已停止，请在 Mac 检查。',
 form:'无法识别入会表单，请检查 Mac 的腾讯会议版本。',
 unavailable:'没找到「加入会议」。请登录腾讯会议并展开主窗口。',
 invalid:'会议号无效或会议已结束，请确认后重新输入。',
 denied:'腾讯会议拒绝了入会请求，请联系主持人。',
 password:'会议需要密码，请在 Mac 端输入密码后重新核对。',
 waiting:'目前在等候室，请等主持人允许入会后重新核对。',
 different:'Mac 在另一场会议中，没有切换会议。请先在电脑上处理。'
}
export async function joinMeeting(task,log){
 const target=task.target
 if(!target||meetingCode(target)!==target)throw new Hint('请提供正确的 9 位或 10 位会议号。')
 const confirmed=async state=>{
  if(joinOutcome(state,target)!=='matched')return false
  await wait(550)
  return joinOutcome(await bridge('joinStatus'),target)==='matched'
 }
 const result=message=>({message,number:target,title:'会议号 '+target.replace(/^(\d{3})(\d{3,4})(\d{3})$/,'$1 $2 $3'),source:'已核对 Mac 客户端中的会议号'})
 if(!task.sent){
  log('检查腾讯会议与当前会话')
  ensure(await bridge('access'),'ok')
  await invoke('/usr/bin/open',['-a','TencentMeeting'])
  await wait(950)
  const current=await bridge('status')
  if(await confirmed(current))return result('已在目标会议中，无需重复加入')
  if(/^(live:|busy)/.test(current))throw new Hint(joinHelp.different)
  ensure(current,'ready')
  await control('pause').catch(()=>{})
  log('打开「加入会议」')
  const open=await bridge('joinOpen')
  if(open!=='sent')throw new Hint(joinHelp[open]||help[open]||'请在 Mac 检查入会窗口。')
  await wait(650)
  log('填写会议号，关闭麦克风和摄像头')
  task.sent=true
  const submission=await bridge('joinSubmit',target)
  if(submission!=='sent'){
   if(submission==='uncertain')throw new Hint('入会请求状态待确认，请先在 Mac 查看。',true)
   task.sent=false
   throw new Hint(joinHelp[submission]||help[submission]||'提交前检查未通过，请在 Mac 查看。')
  }
  log('已提交入会请求，等待客户端确认')
 }else log('核对原会议状态，不重复加入')
 for(let i=0;i<46;i++){
  await wait(850)
  const s=await bridge('joinStatus')
  if(await confirmed(s))return result('已加入腾讯会议')
  const outcome=joinOutcome(s,target)
  if(['waiting','password'].includes(outcome))throw new Hint(joinHelp[outcome],true)
  if(['invalid','denied','different'].includes(outcome)){task.sent=false;throw new Hint(joinHelp[outcome])}
  if(i===10)log('正在连接，请留意 Mac 上的入会提示')
 }
 throw new Hint('尚未核实入会。请在 Mac 检查密码、等候室或错误提示，再点“重新核对”。',true)
}
