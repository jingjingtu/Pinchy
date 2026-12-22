import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import fs from 'node:fs'

export function command({op,x,y,key,text}){
 if(op==='move'||op==='scroll'){
  if(![x,y].every(v=>Number.isFinite(v)&&Math.abs(v)<=600))return null
  return {op,x,y}
 }
 if(['click','rightClick','double','hold','release'].includes(op))return {op}
 if(op==='key'&&['enter','space','tab','backspace','esc','left','right','up','down'].includes(key))return {op,key}
 if(op==='slide'&&['prev','next','exit'].includes(key))return {op,key}
 if(op==='text'&&typeof text==='string'&&text.length&&text.length<=500&&!/[\x00-\x1f\x7f]/.test(text))return {op,text}
 return null
}
export function controller(){
 const embedded=process.env.PINCHY_PARENT
 const helper=!embedded&&fs.existsSync('./mac/input')?spawn('./mac/input',[],{stdio:['pipe','pipe','ignore']}):null
 const to=embedded?process.stdout:helper?.stdin,from=embedded?process.stdin:helper?.stdout
 let next=0,closed=!to
 const queue=new Map()
 function settle(id,result){
  const item=queue.get(id)
  if(item){clearTimeout(item.timer);queue.delete(id);item.resolve(result)}
 }
 function stop(){closed=true;for(const id of queue.keys())settle(id,'unavailable')}
 if(from){
  createInterface({input:from}).on('line',line=>{
   const [id,result]=line.split(' ')
   settle(Number(id),result)
  }).on('close',stop)
  to.on('error',stop)
  helper?.on('error',stop)
 }
 return function send(data){
  if(closed||queue.size>=12)return Promise.resolve('unavailable')
  return new Promise(resolve=>{
   const id=++next
   queue.set(id,{resolve,timer:setTimeout(()=>settle(id,'unavailable'),2500)})
   to.write(JSON.stringify({...data,pinch:id})+'\n')
  })
 }
}
