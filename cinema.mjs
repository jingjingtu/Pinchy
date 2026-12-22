// Read Bilibili's public movie catalogue and play only on its own movie pages.
const index='https://www.bilibili.com/movie/index/#area=-1&style_id=-1&release_date=-1&season_status=1&order=2&st=2&sort=0&page=1'
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'')
const aliases={'沙丘第二部':'沙丘2','沙丘二':'沙丘2','dune2':'沙丘2','星際效應':'星际穿越','刺激':'肖申克的救赎','讓子彈飛':'让子弹飞'}
export const filmName=s=>aliases[normalize(s)]||s.trim()
export function filmLink(link){
 try{
  const u=new URL(link)
  if(u.origin==='https://www.bilibili.com'&&/^\/bangumi\/play\/(ss|ep)\d+\/?$/.test(u.pathname))return u.origin+u.pathname.replace(/\/$/,'')
 }catch{}
 return ''
}
export function picks(rows,query){
 const found=new Map()
 for(const row of rows){
  const link=filmLink(row.link),title=row.title.trim()
  if(!link||!title||found.has(link))continue
  if(query&&(!row.movie||normalize(title)!==normalize(filmName(query))))continue
  found.set(link,{title,link})
 }
 return [...found.values()]
}
// Prioritize previously verified features only if still present in today's free bestsellers.
const tested=new Set(['ss3542','ss3901','ss26226'])
export async function findFilms(p,query){
 const url=query?'https://search.bilibili.com/pgc?keyword='+encodeURIComponent(filmName(query)):index
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:15000})
 const cards=p.locator(query?'.media-card-content-head-title a[href*="/bangumi/play/"]':'a.bangumi-title[href*="/bangumi/play/"]')
 await cards.first().waitFor({state:'attached',timeout:9000}).catch(()=>{})
 const rows=await cards.evaluateAll(links=>links.map(a=>({
   title:a.innerText,link:a.href,movie:a.parentElement.innerText.trim().split(/\s/)[0]==='电影'
 })))
 const results=picks(rows,query)
 if(!query){
  const verified=x=>Number(tested.has(x.link.split('/').pop()))
  results.sort((a,b)=>verified(b)-verified(a))
 }
 return results
}
export function checkLength(info){
 if(!info||!Number.isFinite(info.duration)||info.duration<=0)return 'unknown'
 if(info.preview||info.duration<40*60)return 'short'
 return 'feature'
}
export async function startFilm(p,film){
 await p.goto(film.link,{waitUntil:'domcontentloaded',timeout:14000})
 await p.bringToFront()
 await p.waitForFunction(()=>document.querySelector('video')?.duration>0,null,{timeout:11000})
 if(!filmLink(p.url()))return 'unknown'
 const info=await p.evaluate(()=>{
  const v=document.querySelector('video')
  const episode=document.querySelector('a[class*="activeItem"]')?.innerText||''
  const preview=/预告|花絮|^PV\d/i.test(episode)||/预告片|花絮/.test(document.title)
  v.muted=true
  if(preview||v.duration<2400)v.pause()
  return {duration:v.duration,preview}
 })
 const type=checkLength(info)
 if(type!=='feature')return type
 const start=await p.evaluate(()=>{
   const v=document.querySelector('video')
   if(v.paused)v.play().catch(()=>{})
   return v.currentTime
 })
 await p.waitForFunction(start=>{
  const v=document.querySelector('video')
  return v&&!v.paused&&!v.seeking&&v.readyState>=2&&v.videoWidth>0&&v.duration>=2400&&v.currentTime>start+1
 },start,{timeout:11000})
 tested.add(film.link.split('/').pop())
 return 'playing'
}
