import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Readable} from 'node:stream'
import {command} from '../controls.mjs'
import {trustedDevice} from '../secure.mjs'
import {safeName,createTransfers,limit} from '../transfers.mjs'
import {webClip} from '../mac/iphone.mjs'
function temp(t){
 const dir=fs.mkdtempSync(join(tmpdir(),'pinchy-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 return dir
}
test('native input permits only defined commands and small relative deltas',()=>{
 assert.deepEqual(command({op:'move',x:-22,y:3,key:'extra'}),{op:'move',x:-22,y:3})
 for(const op of ['click','rightClick','double','hold','release'])assert.deepEqual(command({op}),{op})
 for(const key of ['next','prev','exit'])assert.deepEqual(command({op:'slide',key}),{op:'slide',key})
 assert.deepEqual(command({op:'text',text:'你好 🦞'}),{op:'text',text:'你好 🦞'})
 for(const cmd of [{op:'request'},{op:'key',key:'unknown'},{op:'text',text:'ok\n'},{op:'move',x:700,y:0},{op:'scroll',x:null,y:0},{op:'text',text:'A'.repeat(501)}])assert.equal(command(cmd),null)
})
test('relaunch remembers only the issued browser, revoke clears trust',t=>{
 const dir=temp(t),device=trustedDevice(dir,8911)
 const header=device.issue('iPhone')
 assert.match(header,/Secure; HttpOnly; SameSite=Strict/)
 const token=header.split(';')[0]
 assert.equal(device.accepts(token),true)
 assert.equal(device.accepts(''),false)
 const record=join(dir,'phone-8911.json')
 assert.equal(fs.readFileSync(record,'utf8').includes(token.split('=')[1]),false)
 const after=trustedDevice(dir,8911)
 assert.equal(after.accepts(token),true)
 after.revoke()
 assert.equal(after.accepts(token),false)
 assert.equal(trustedDevice(dir,8911).info(),null)
})
test('expiry and device replacement invalidate saved cookies',t=>{
 const dir=temp(t),device=trustedDevice(dir,8911)
 const old=device.issue('iPhone'),next=device.issue('iPhone')
 assert.equal(device.accepts(old),false)
 const path=join(dir,'phone-8911.json'),data=JSON.parse(fs.readFileSync(path))
 fs.writeFileSync(path,JSON.stringify({...data,until:Date.now()-1}))
 assert.equal(trustedDevice(dir,8911).accepts(next),false)
})
test('file storage uses generated ids, limits size and clears pending files',async t=>{
 const dir=temp(t),files=createTransfers(dir,8911)
 assert.equal(safeName('/tmp/../demo.pdf'),'demo.pdf')
 const make=n=>Object.assign(Readable.from([Buffer.from('abc')]),{headers:{'content-length':String(n)}})
 await assert.rejects(files.upload(make(limit+1),true,'large'))
 await assert.rejects(files.upload(make(2),true,'bad'))
 const file=await files.upload(make(3),false,'../内容.txt')
 assert.equal(file.name,'内容.txt')
 assert.equal(files.download(file.id,false,{}),false)
 assert.equal(fs.readFileSync(join(dir,'transfer-8911',file.id),'utf8'),'abc')
 files.clear()
 assert.deepEqual(files.list(),[])
 assert.equal(fs.readdirSync(join(dir,'transfer-8911')).length,0)
})
test('iPhone icon targets HTTPS only',()=>assert.ok(webClip('192.168.1.2',8766).includes('https://192.168.1.2:8766/')))
