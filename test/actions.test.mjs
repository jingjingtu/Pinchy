import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parse,select} from '../actions.mjs'
test('电影预告和会议指令',()=>{
 for(const s of ['帮我创建一个腾讯会议','创建腾讯会议','开个腾讯会议','现在开会','开个会'])assert.equal(parse(s).kind,'meeting',s)
 for(const s of ['搜索一部热门电影并播放相关视频','来个热门电影预告片','帮我找一部热门电影，放个预告片'])assert.deepEqual(parse(s),{kind:'movie',query:''})
})
test('不把预约、否定、询问与入会变成开会操作',()=>{
 for(const s of ['不要开会','怎么创建腾讯会议','打开腾讯会议','帮我预约明天的会议','加入腾讯会议1234','删除会议','可以帮我开会吗','播放《开会》'])assert.notEqual(parse(s).kind,'meeting',s)
})
test('搜索有来源，找不到片名不擅自替换',()=>{
 const q=parse('请播放《沙丘2》的预告片')
 assert.equal(q.query,'沙丘2')
 assert.ok(select(q.query)[0].title.includes('沙丘'))
 assert.ok(select('').every(t=>t.url.startsWith('https://video-ssl.itunes.apple.com/')&&t.source.startsWith('https://itunes.apple.com/')))
 assert.equal(select('不存在的影片测试xx9999').length,0)
})
