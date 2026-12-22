import {test} from 'node:test'
import assert from 'node:assert/strict'
import {audioControl,sharedLink,launchLink,makeRelay} from '../relay.mjs'
test('link sharing parses a single HTTPS target and launches a fixed application',async()=>{
 const link=sharedLink('分享视频 https://b23.tv/abcd，看看吧')
 assert.equal(link.host,'b23.tv')
 let opened
 await launchLink(link.url,async (cmd,args)=>{opened=[cmd,...args]})
 assert.deepEqual(opened,['/usr/bin/open','-a','Google Chrome',link.url])
})
test('no arbitrary schemes, multiple destinations or lookalike domains',async()=>{
 for(const bad of ['file:///tmp/test','https://localhost/','https://127.0.0.1','https://github.com.attacker.example','https://github.com@apple.com','https://github.com:1234/','https://github.com/ https://www.apple.com/','http://github.com/','https://github.com@www.apple.com/']){
  assert.ok(!sharedLink(bad)?.launch,bad)
  await assert.rejects(launchLink(bad,()=>assert.fail('must not run')))
 }
})
test('only latest transfer is available and expires after five minutes',()=>{
 const box=makeRelay()
 const old=box.send('a'),now=Date.now(),item=box.send('手机接收',now)
 box.mark(old.id);assert.equal(box.read().seen,false)
 box.mark(item.id);assert.equal(box.read().seen,true)
 assert.equal(box.read(now+300000),null)
 assert.throws(()=>box.send('a'.repeat(2049)))
 box.send('b');box.clear();assert.equal(box.read(),null)
})
test('Mac volume actions are fixed and return system state',async()=>{
 for(const op of ['up','down','toggle','read']){
  assert.deepEqual(await audioControl(op,async (cmd,args)=>{
   assert.equal(cmd,'/usr/bin/osascript');assert.equal(args[0],'-e');return {stdout:'30, false'}
  }),{volume:30,muted:false})
 }
 await assert.rejects(audioControl('bad'))
})
