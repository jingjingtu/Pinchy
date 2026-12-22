// Tencent meeting numbers remain strings so leading zeroes are never lost.
const digits='零一二三四五六七八九'
const normalize=text=>text.normalize('NFKC').replace(/[零〇一二两三四五六七八九幺]/g,c=>({幺:'1',两:'2',〇:'0'}[c]??String(digits.indexOf(c))))
export function meetingCode(value){
 const digits=normalize(String(value??'')).replace(/[\s‐‑–—-]/g,'')
 return /^\d{9,10}$/.test(digits)?digits:''
}
export function parseJoin(text){
 if(!/(?:加入|参加|进入|接入|进一下|进|入会|参会|连入|会议(?:号|码)|腾讯会议\s*[:：#]?\s*\d)/.test(text))return null
 if(!/(会议|腾讯会|入会|参会|进会)/.test(text))return null
 if(/(?:创建|新建|发起|怎么|如何|能否|能不能|是否|可以吗|[?？]|吗[。！!]?\s*$|退出|离开|不.{0,4}(?:加入|参加|入会|进会)|拒绝|取消)/.test(text))return {kind:'clarify'}
 // Never substitute a PIN or password for a meeting number.
 const cleaned=normalize(text.split(/密码|口令|密钥|验证码/)[0])
 const part=cleaned.split(/会议(?:号(?:码)?|码|ID)\s*[:：#]?/i)
 const tail=part.length===2?part[1]:cleaned
 const candidates=tail.match(/\d(?:[\s‐‑–—-]*\d)*/g)||[]
 const only=part.length<=2&&candidates.length===1?candidates[0].replace(/\D/g,''):''
 if(only==='1234')return {kind:'join',short:true}
 const target=meetingCode(only)
 return target?{kind:'join',target}:{kind:'join'}
}
export function joinOutcome(state,target){
 if(!/^\d{9,10}$/.test(target))return 'invalid'
 const code=state.match(/^(?:live|busy):(\d{9,10})$/)?.[1]
 if(code)return code===target?'matched':'different'
 if(['invalid','denied','waiting','password'].includes(state))return state
 return 'pending'
}
