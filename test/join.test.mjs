import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parse} from '../actions.mjs'
import {meetingCode,joinOutcome} from '../join.mjs'
test('1234 仅作为短码，不当作完整会议号',()=>{
 for(const s of ['加入腾讯会议，会议码1234','加入腾讯会议，会议号１２３４','帮我加入腾讯会议一二三四','入会 1 2 3 4'])assert.deepEqual(parse(s),{kind:'join',short:true},s)
 for(const s of ['加入腾讯会议','加入腾讯会议，会议号123','参加会议，密码1234','加入腾讯会议，会议号123456789和987654321'])assert.deepEqual(parse(s),{kind:'join'},s)
})
test('语音、分隔符和个人会议号',()=>{
 for(const s of ['帮我加入腾讯会议，会议号 012-345-678','请帮我参加腾讯会议012345678','加入腾讯会议，会议码零一二三四五六七八','入会 012 345 678 密码1234','加入腾讯会议，会议号：０１２ ３４５ ６７８']) assert.deepEqual(parse(s),{kind:'join',target:'012345678'},s)
 assert.equal(parse('进入腾讯会议 123 4567 890').target,'1234567890')
 assert.equal(meetingCode('1234'),'')
 assert.equal(meetingCode('012-345-678'),'012345678')
 assert.equal(meetingCode('123456789 URL'),'')
})
test('拒绝否定、预约、冲突和询问，不误开会',()=>{
 for(const s of ['不要加入腾讯会议，会议号123456789','明天参加会议','如何加入腾讯会议','加入腾讯会议还是创建会议','取消加入会议','不想入会','加入腾讯会议吗？'])assert.ok(['other','clarify'].includes(parse(s).kind),s)
 assert.equal(parse('帮我创建腾讯会议').kind,'meeting')
})
test('号码一致才算成功，等候室、密码和其他会议不能误报',()=>{
 for(const status of ['live','busy'])assert.equal(joinOutcome(status+':012345678','012345678'),'matched')
 assert.equal(joinOutcome('live:123456789','012345678'),'different')
 for(const s of ['password','denied','waiting','invalid'])assert.equal(joinOutcome(s,'012345678'),s)
 for(const s of ['dialog','ready','busy','closed'])assert.equal(joinOutcome(s,'012345678'),'pending')
})
