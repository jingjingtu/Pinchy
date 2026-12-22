import {randomUUID} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const run=promisify(execFile)

// Only these public sites can be launched without a click on the receiving Mac.
const sites=new Set(['bilibili.com','www.bilibili.com','m.bilibili.com','b23.tv','www.youtube.com','youtube.com','youtu.be','github.com','www.apple.com','support.apple.com','www.xiaohongshu.com','xhslink.com'])
export function sharedLink(text){
 const matches=text.match(/https?:\/\/[^\s<>"“”【】《》，。！？、；]+/gi)||[]
 if(matches.length!==1)return null
 const raw=matches[0].replace(/[.,!;]+$/,'')
 try{
  const u=new URL(raw)
  if(u.protocol!=='https:'||u.port||u.username||u.password||!u.hostname.includes('.')||/^(?:\d+\.){3}\d+$|\.(?:local|internal|localhost|lan|home|test)$/i.test(u.hostname))return null
  return {url:u.href,host:u.hostname,launch:sites.has(u.hostname)}
 }catch{return null}
}
export function makeRelay(){
 let latest=null
 return {
  read(now=Date.now()){
   if(latest&&now>=latest.expires)latest=null
   return latest
  },
  send(text,now=Date.now()){
   if(typeof text!=='string'||!text.trim()||text.length>2048)throw Error('请输入 1 到 2048 个字')
   const link=sharedLink(text)
   latest={id:randomUUID(),text:text.trim(),url:link?.url,host:link?.host,expires:now+300000,seen:false}
   return latest
  },
  mark(id){if(this.read()?.id===id)latest.seen=true},
  clear(){latest=null}
 }
}
export async function launchLink(url,execute=run){
 const link=sharedLink(url)
 if(!link?.launch||url!==link.url)throw Error('不支持该网址')
 await execute('/usr/bin/open',['-a','Google Chrome',url],{timeout:8000})
 return {title:link.host,source:'已交给 Mac 上的 Chrome。网页内容和登录状态由网站决定。',message:'已发送到 Chrome'}
}
const audioScripts={
 read:'get volume settings',
 up:'set volume output volume (minVolume(100, (output volume of (get volume settings)) + 5))',
 down:'set volume output volume (maxVolume(0, (output volume of (get volume settings)) - 5))',
 toggle:'set volume output muted (not (output muted of (get volume settings)))'
}
const handlers=`on minVolume(a,b)
 if a < b then return a
 return b
end minVolume
on maxVolume(a,b)
 if a > b then return a
 return b
end maxVolume`
export async function audioControl(action,execute=run){
 if(!Object.hasOwn(audioScripts,action))throw Error('不支持的操作')
 const script=[handlers,audioScripts[action],'set info to get volume settings','return {output volume of info, output muted of info}'].join('\n')
 const {stdout}=await execute('/usr/bin/osascript',['-e',script],{timeout:4000})
 const result=stdout.trim().match(/^(\d+), (true|false)$/)
 if(!result)throw Error('音量不可用')
 return {volume:Number(result[1]),muted:result[2]==='true'}
}
