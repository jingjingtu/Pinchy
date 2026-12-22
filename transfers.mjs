import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {Transform} from 'node:stream'

export const limit=100*1024*1024
export function safeName(s){
 return Array.from(String(s).split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069:]/g,'').trim().replace(/^\.+/,'')).slice(-100).join('')||'download'
}
export function createTransfers(dir,port){
 const folder=join(dir,'transfer-'+port)
 fs.mkdirSync(folder,{recursive:true,mode:0o700})
 for(const file of fs.readdirSync(folder))if(/^[a-f0-9-]{36}$/.test(file))fs.rmSync(join(folder,file),{force:true})
 const files=new Map(),uploads=new Set()
 let epoch=0
 function remove(id){
  if(files.delete(id))fs.rmSync(join(folder,id),{force:true})
 }
 function clear(){epoch++;for(const id of files.keys())remove(id);for(const req of uploads)req.destroy()}
 function prune(){for(const f of files.values())if(f.until<=Date.now())remove(f.id)}
 setInterval(prune,30000).unref()
 return {
  clear,remove,list(){prune();return [...files.values()].reverse()},
  download(id,admin,res){
   prune()
   const f=files.get(id)
   if(!f||f.fromMac===admin)return false
   res.writeHead(200,{'Content-Disposition':"attachment; filename=\"Pinchy-file\"; filename*=UTF-8''"+encodeURIComponent(f.name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16)),
    'Content-Type':'application/octet-stream','Content-Length':f.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"})
   const stream=fs.createReadStream(join(folder,id))
   stream.on('error',()=>res.destroy()).pipe(res)
   res.on('close',()=>stream.destroy())
   return true
  },
  async upload(req,admin,name){
   prune()
   if(uploads.size>=2||uploads.size+files.size>=8)throw Error('最多暂存 8 个文件，请先清除旧文件。')
   const size=Number(req.headers['content-length'])
   if(!Number.isSafeInteger(size)||size<0||size>limit)throw Error('单个文件最大 100 MB')
   const id=randomUUID(),generation=epoch,path=join(folder,id)
   let count=0
   const meter=new Transform({transform(chunk,_,cb){count+=chunk.length;cb(count>size?Error('内容超长'):null,chunk)}})
   uploads.add(req)
   try{
    await pipeline(req,meter,fs.createWriteStream(path,{flags:'wx',mode:0o600}))
    if(epoch!==generation||count!==size)throw Error()
    const file={id,name:safeName(name),fromMac:admin,size,until:Date.now()+600000}
    files.set(id,file)
    return file
   }catch{fs.rmSync(path,{force:true});throw Error('传输中断，请重新发送')}
   finally{uploads.delete(req)}
  }
 }
}
