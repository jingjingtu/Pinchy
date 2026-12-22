import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parse} from '../actions.mjs'
import {picks,filmLink,checkLength} from '../cinema.mjs'

test('正片和预告分开，相关视频仍播放预告',()=>{
 for(const s of ['在 B 站播放一部免费热门电影','帮我找一部热门电影','播放一部完整的电影'])assert.deepEqual(parse(s),{kind:'film',query:''},s)
 for(const s of ['在 B 站播放《沙丘2》正片','用bilibili播放沙丘2完整版','播放《沙丘2》'])assert.deepEqual(parse(s),{kind:'film',query:'沙丘2'},s)
 assert.deepEqual(parse('搜索一部热门电影并播放相关视频'),{kind:'movie',query:''})
 assert.deepEqual(parse('播放《沙丘2》的预告片'),{kind:'movie',query:'沙丘2'})
 assert.equal(parse('不要播放电影').kind,'other')
})
test('只接受 B 站正式影视页，精确匹配片名和电影分类',()=>{
 const base='https://www.bilibili.com/bangumi/play/'
 for(const u of [base+'ss12/foo','https://www.bilibili.com.other.test/bangumi/play/ep5','https://www.bilibili.com/video/BV1','file:///etc/passwd','https://www.bilibili.com@other.test/bangumi/play/ss12'])assert.equal(filmLink(u),'')
 const good={title:'沙丘2',link:base+'ss45140',movie:true}
 assert.deepEqual(picks([{...good,movie:false,link:base+'ep99'},{...good,title:'沙丘2花絮',link:base+'ep100'},good,{...good,link:good.link+'?x=1'}],'沙丘：第二部'),[{title:'沙丘2',link:good.link}])
 assert.deepEqual(picks([good],'流浪地球'),[])
})
test('时长未知、PV、6 分钟试看均不能算成长片',()=>{
 for(const duration of [0,NaN,Infinity])assert.equal(checkLength({duration}),'unknown')
 for(const duration of [93,360.193,931])assert.equal(checkLength({duration}),'short')
 assert.equal(checkLength({duration:5324,preview:true}),'short')
 assert.equal(checkLength({duration:5324}),'feature')
})
